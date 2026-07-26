import { useCallback, useRef } from 'react';
import { usePlayerStore } from '../stores/playerStore';
import { VolumeIcon } from './icons';

interface VolumeControlProps {
  className?: string;
}

export function VolumeControl({ className = '' }: VolumeControlProps) {
  const { volume, setVolumeLocal, setVolumeServer } = usePlayerStore();
  const volumeDebounceRef = useRef<number | undefined>(undefined);

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newVolume = parseFloat(e.target.value);
      // Optimistically update local volume
      setVolumeLocal(newVolume);

      // Debounce server volume updates to avoid 429 rate limits
      if (volumeDebounceRef.current) {
        window.clearTimeout(volumeDebounceRef.current);
      }
      volumeDebounceRef.current = window.setTimeout(() => {
        setVolumeServer(newVolume).catch(err => console.error('Volume change failed:', err));
      }, 250);
    },
    [setVolumeLocal, setVolumeServer]
  );

  return (
    <div className={`volume-section ${className}`}>
      <span className="volume-icon">
        <VolumeIcon size={18} />
      </span>
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={volume}
        onChange={handleVolumeChange}
        className="volume-slider"
        style={{ '--volume-fill': `${volume * 100}%` } as React.CSSProperties}
        aria-label="Volume"
      />
    </div>
  );
}
