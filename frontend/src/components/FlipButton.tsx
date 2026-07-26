import { useUIStore } from '../stores/uiStore';
import { FlipIcon } from './icons';

interface FlipButtonProps {
  className?: string;
}

export function FlipButton({ className = '' }: FlipButtonProps) {
  const { vinyl, flipSide } = useUIStore();
  const otherSide = vinyl.activeSide === 'A' ? 'B' : 'A';

  return (
    <button
      className={`flip-button ${className}`}
      onClick={flipSide}
      aria-label={`Flip to side ${otherSide}`}
      title={`Flip to side ${otherSide} (F)`}
    >
      <span className="flip-icon">
        <FlipIcon size={17} />
      </span>
      <span className="side-indicator">Flip to Side {otherSide}</span>
    </button>
  );
}
