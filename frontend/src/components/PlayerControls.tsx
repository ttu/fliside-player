import { useCallback } from 'react';
import { usePlayerStore } from '../stores/playerStore';
import { PlayIcon, PauseIcon, PrevIcon, NextIcon } from './icons';
// API calls are handled inside store actions now

interface PlayerControlsProps {
  className?: string;
}

export function PlayerControls({ className = '' }: PlayerControlsProps) {
  const {
    isPlaying,
    positionMs,
    durationMs,
    deviceId,
    track,
    player,
    play,
    pause,
    next,
    previous,
    setPosition,
  } = usePlayerStore();

  const handlePlayPause = useCallback(async () => {
    try {
      if (isPlaying) await pause();
      else await play(deviceId);
    } catch (error) {
      console.error('Play/pause failed:', error);
    }
  }, [isPlaying, deviceId, play, pause]);

  const handlePrevious = useCallback(async () => {
    try {
      await previous();
    } catch (error) {
      console.error('Previous track failed:', error);
    }
  }, [previous]);

  const handleNext = useCallback(async () => {
    try {
      await next();
    } catch (error) {
      console.error('Next track failed:', error);
    }
  }, [next]);

  const handleSeek = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!player || durationMs <= 0) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const targetMs = Math.round(ratio * durationMs);

      // Optimistically move the playhead so the bar responds immediately
      setPosition(targetMs);
      player.seek(targetMs).catch(err => console.error('Seek failed:', err));
    },
    [player, durationMs, setPosition]
  );

  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const progress = durationMs > 0 ? (positionMs / durationMs) * 100 : 0;
  const coverUrl = track?.album?.images?.[0]?.url;

  return (
    <div className={`player-controls ${className}`}>
      <div className="transport-now-playing">
        <div className="transport-thumbnail">
          {coverUrl ? <img src={coverUrl} alt="" /> : <span className="thumbnail-empty" />}
        </div>
        <div className="transport-track-details">
          <div className="transport-track-name">{track?.name || 'Nothing playing'}</div>
          <div className="transport-track-artist">
            {track?.artists?.map(a => a.name).join(', ') || '—'}
          </div>
        </div>
      </div>

      <div className="transport-center">
        <div className="transport-controls">
          <button
            className="control-button prev-button"
            onClick={handlePrevious}
            aria-label="Previous track"
          >
            <PrevIcon size={20} />
          </button>

          <button
            className="control-button play-pause-button"
            onClick={handlePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <PauseIcon size={19} /> : <PlayIcon size={19} />}
          </button>

          <button
            className="control-button next-button"
            onClick={handleNext}
            aria-label="Next track"
          >
            <NextIcon size={20} />
          </button>
        </div>

        <div className="progress-section">
          <span className="time-display">{formatTime(positionMs)}</span>
          <div
            className="progress-track"
            onClick={handleSeek}
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.round(durationMs / 1000)}
            aria-valuenow={Math.round(positionMs / 1000)}
          >
            <div className="progress-fill" style={{ width: `${progress}%` }} />
            <div className="progress-thumb" style={{ left: `${progress}%` }} />
          </div>
          <span className="time-display">{formatTime(durationMs)}</span>
        </div>
      </div>
    </div>
  );
}
