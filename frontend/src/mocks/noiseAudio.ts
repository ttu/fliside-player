/**
 * Mock playback audio.
 *
 * Mock mode has no real Spotify stream, so "playing" produces a quiet
 * generated noise bed instead of silence: filtered brown noise with sparse
 * crackle, roughly the sound of a needle in a groove between tracks. It gives
 * audible feedback that playback is running without pretending to be music.
 *
 * Every track gets its own bed. The character (tone pitch, crackle density,
 * filter colour, noise seed) is derived from the track's id, so a given track
 * always sounds the same and a track change is immediately audible.
 */

/** Loop length. Long enough that the repeat is not obvious. */
const BUFFER_SECONDS = 6;

/** Ceiling applied on top of the player volume — this is a background bed, not content. */
const MAX_GAIN = 0.12;

/** Fade applied when starting/stopping so playback does not click. */
const FADE_SECONDS = 0.08;

/**
 * Pitches the per-track drone can take, in Hz — a two-octave A minor pentatonic.
 * Neighbouring tracks land on clearly different notes, and every note sounds
 * intentional rather than like a fault.
 */
const TONE_PITCHES = [110, 130.81, 146.83, 164.81, 196, 220, 261.63, 293.66, 329.63, 392];

/** How many generated beds to keep around before regenerating on demand. */
const BUFFER_CACHE_LIMIT = 12;

/** The per-track sound of the bed. Same track id always yields the same profile. */
interface NoiseProfile {
  /** Rolls off the top end so the crackle stays audible but never harsh. */
  lowpassHz: number;
  /** Average crackle pops per second. */
  crackleRate: number;
  /** Pitch of the faint drone under the noise, in Hz. */
  toneHz: number;
  /** Level of the drone relative to the bed. */
  toneLevel: number;
  /** Seed for the noise itself, so the hiss differs too. */
  seed: number;
}

/** FNV-1a, so a track id maps to a stable 32-bit seed. */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Small seeded PRNG — deterministic replacement for Math.random(). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function profileFor(trackKey: string): NoiseProfile {
  const seed = hashString(trackKey);
  const random = mulberry32(seed);

  return {
    // Spread the profile knobs widely so two tracks in a row never sound alike.
    toneHz: TONE_PITCHES[Math.floor(random() * TONE_PITCHES.length)],
    toneLevel: 0.1 + random() * 0.12,
    lowpassHz: 1800 + random() * 5200,
    crackleRate: 3 + random() * 30,
    seed,
  };
}

function createNoiseBuffer(context: AudioContext, profile: NoiseProfile): AudioBuffer {
  const length = Math.floor(context.sampleRate * BUFFER_SECONDS);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  const random = mulberry32(profile.seed);

  // Brown noise: integrated white noise, leaky so it cannot drift away.
  let previous = 0;
  for (let i = 0; i < length; i += 1) {
    const white = random() * 2 - 1;
    previous = (previous + 0.02 * white) / 1.02;
    samples[i] = previous * 3.5;
  }

  // Sparse crackle: short decaying pops sprinkled over the bed.
  const popProbability = profile.crackleRate / context.sampleRate;
  for (let i = 0; i < length; i += 1) {
    if (random() >= popProbability) continue;

    const amplitude = 0.15 + random() * 0.35;
    const popLength = Math.floor(context.sampleRate * (0.001 + random() * 0.004));
    for (let j = 0; j < popLength && i + j < length; j += 1) {
      const decay = 1 - j / popLength;
      samples[i + j] += amplitude * decay * decay * (random() * 2 - 1);
    }
    i += popLength;
  }

  // Wrap the loop point smoothly so the seam is inaudible.
  const crossfade = Math.floor(context.sampleRate * 0.05);
  for (let i = 0; i < crossfade; i += 1) {
    const ratio = i / crossfade;
    samples[i] = samples[i] * ratio + samples[length - crossfade + i] * (1 - ratio);
  }

  return buffer;
}

export class MockNoiseAudio {
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private tone: OscillatorNode | null = null;
  private toneGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private gain: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private volume: number;
  private trackKey = 'default';
  private warnedAboutAutoplay = false;

  constructor(initialVolume = 0.5) {
    this.volume = initialVolume;
  }

  /**
   * Points the bed at a track. Anything stable per track works as the key —
   * the SDK mock passes the track uri. Restarts the bed if it is already
   * playing, so a track change is heard immediately.
   */
  setTrackKey(trackKey: string): void {
    const key = trackKey || 'default';
    if (key === this.trackKey) return;

    this.trackKey = key;
    if (this.source) {
      this.stop();
      void this.start();
    }
  }

  /** Starts the noise bed. Safe to call when already playing. */
  async start(): Promise<void> {
    if (this.source) return;

    try {
      const context = this.ensureContext();

      // Browsers start the context suspended until a user gesture; playback is
      // always triggered by one, so this normally resolves immediately.
      if (context.state === 'suspended') {
        await context.resume();
      }

      const profile = profileFor(this.trackKey);

      const source = context.createBufferSource();
      source.buffer = this.bufferFor(context, profile);
      source.loop = true;

      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = profile.lowpassHz;

      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(this.targetGain(), context.currentTime + FADE_SECONDS);

      source.connect(filter).connect(gain).connect(context.destination);
      source.start();

      // A faint drone at a track-specific pitch: the clearest cue that the
      // track changed, without turning the bed into something musical.
      const tone = context.createOscillator();
      tone.type = 'sine';
      tone.frequency.value = profile.toneHz;

      const toneGain = context.createGain();
      toneGain.gain.value = profile.toneLevel;

      tone.connect(toneGain).connect(gain);
      tone.start();

      this.source = source;
      this.tone = tone;
      this.toneGain = toneGain;
      this.filter = filter;
      this.gain = gain;
    } catch (error) {
      if (!this.warnedAboutAutoplay) {
        this.warnedAboutAutoplay = true;
        console.warn('🎭 Mock playback noise could not start:', error);
      }
    }
  }

  /** Fades out and tears down the noise bed. Safe to call when already stopped. */
  stop(): void {
    const { context, source, tone, toneGain, filter, gain } = this;
    if (!context || !source) return;

    this.source = null;
    this.tone = null;
    this.toneGain = null;
    this.filter = null;
    this.gain = null;

    if (gain) {
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, context.currentTime);
      gain.gain.linearRampToValueAtTime(0, context.currentTime + FADE_SECONDS);
    }

    // Stop after the fade, then drop the nodes.
    const stopAt = context.currentTime + FADE_SECONDS;
    source.stop(stopAt);
    tone?.stop(stopAt);
    source.onended = () => {
      source.disconnect();
      tone?.disconnect();
      toneGain?.disconnect();
      filter?.disconnect();
      gain?.disconnect();
    };
  }

  /** Tracks the player's volume (0..1). */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));

    if (this.gain && this.context) {
      this.gain.gain.linearRampToValueAtTime(this.targetGain(), this.context.currentTime + 0.05);
    }
  }

  /** Releases the audio context. */
  dispose(): void {
    this.stop();
    void this.context?.close();
    this.context = null;
    this.buffers.clear();
  }

  private targetGain(): number {
    return this.volume * MAX_GAIN;
  }

  /** Generating a bed takes a moment, so keep recent ones around. */
  private bufferFor(context: AudioContext, profile: NoiseProfile): AudioBuffer {
    const cached = this.buffers.get(this.trackKey);
    if (cached) return cached;

    const buffer = createNoiseBuffer(context, profile);
    this.buffers.set(this.trackKey, buffer);

    if (this.buffers.size > BUFFER_CACHE_LIMIT) {
      const oldest = this.buffers.keys().next().value;
      if (oldest !== undefined) this.buffers.delete(oldest);
    }

    return buffer;
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new AudioContextClass();
    }
    return this.context;
  }
}
