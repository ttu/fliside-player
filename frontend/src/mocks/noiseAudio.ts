/**
 * Mock playback audio.
 *
 * Mock mode has no real Spotify stream, so "playing" produces a quiet
 * generated noise bed instead of silence: filtered brown noise with sparse
 * crackle, roughly the sound of a needle in a groove between tracks. It gives
 * audible feedback that playback is running without pretending to be music.
 */

/** Loop length. Long enough that the repeat is not obvious. */
const BUFFER_SECONDS = 6;

/** Ceiling applied on top of the player volume — this is a background bed, not content. */
const MAX_GAIN = 0.12;

/** Rolls off the top end so the crackle stays audible but never harsh. */
const LOWPASS_HZ = 5000;

/** Average crackle pops per second. */
const CRACKLE_RATE = 12;

/** Fade applied when starting/stopping so playback does not click. */
const FADE_SECONDS = 0.08;

function createNoiseBuffer(context: AudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * BUFFER_SECONDS);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);

  // Brown noise: integrated white noise, leaky so it cannot drift away.
  let previous = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    previous = (previous + 0.02 * white) / 1.02;
    samples[i] = previous * 3.5;
  }

  // Sparse crackle: short decaying pops sprinkled over the bed.
  const popProbability = CRACKLE_RATE / context.sampleRate;
  for (let i = 0; i < length; i += 1) {
    if (Math.random() >= popProbability) continue;

    const amplitude = 0.15 + Math.random() * 0.35;
    const popLength = Math.floor(context.sampleRate * (0.001 + Math.random() * 0.004));
    for (let j = 0; j < popLength && i + j < length; j += 1) {
      const decay = 1 - j / popLength;
      samples[i + j] += amplitude * decay * decay * (Math.random() * 2 - 1);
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
  private filter: BiquadFilterNode | null = null;
  private gain: GainNode | null = null;
  private buffer: AudioBuffer | null = null;
  private volume: number;
  private warnedAboutAutoplay = false;

  constructor(initialVolume = 0.5) {
    this.volume = initialVolume;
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

      const source = context.createBufferSource();
      source.buffer = this.buffer;
      source.loop = true;

      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = LOWPASS_HZ;

      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(this.targetGain(), context.currentTime + FADE_SECONDS);

      source.connect(filter).connect(gain).connect(context.destination);
      source.start();

      this.source = source;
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
    const { context, source, filter, gain } = this;
    if (!context || !source) return;

    this.source = null;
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
    source.onended = () => {
      source.disconnect();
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
    this.buffer = null;
  }

  private targetGain(): number {
    return this.volume * MAX_GAIN;
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new AudioContextClass();
      this.buffer = createNoiseBuffer(this.context);
    }
    return this.context;
  }
}
