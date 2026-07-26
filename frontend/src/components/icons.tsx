// Shared inline SVG icon set for the FlipSide UI.
// Icons inherit the current text colour via `currentColor` and take their size
// from the `size` prop so callers only need to set colour on the parent.

interface IconProps {
  size?: number;
  className?: string;
}

type StrokeIconProps = IconProps & { strokeWidth?: number };

function Stroke({
  size = 16,
  strokeWidth = 1.8,
  className,
  children,
}: StrokeIconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

function Fill({ size = 16, className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function SearchIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2} {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </Stroke>
  );
}

export function DiscIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2} {...props}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    </Stroke>
  );
}

export function HeartIcon(props: IconProps) {
  return (
    <Fill {...props}>
      <path d="M12 21s-7.5-4.7-9.7-9.2C.9 8.4 2.6 5 6 5c2 0 3.2 1.1 4 2.3C10.8 6.1 12 5 14 5c3.4 0 5.1 3.4 3.7 6.8C19.5 16.3 12 21 12 21z" />
    </Fill>
  );
}

export function HeartOutlineIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <path d="M12 21s-7.5-4.7-9.7-9.2C.9 8.4 2.6 5 6 5c2 0 3.2 1.1 4 2.3C10.8 6.1 12 5 14 5c3.4 0 5.1 3.4 3.7 6.8C19.5 16.3 12 21 12 21z" />
    </Stroke>
  );
}

export function ChevronDownIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2.4} {...props}>
      <path d="M6 9l6 6 6-6" />
    </Stroke>
  );
}

export function ChevronUpIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2.4} {...props}>
      <path d="M18 15l-6-6-6 6" />
    </Stroke>
  );
}

export function ArrowLeftIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2} {...props}>
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </Stroke>
  );
}

export function SettingsIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </Stroke>
  );
}

export function LogOutIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </Stroke>
  );
}

export function FlipIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </Stroke>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <Fill {...props}>
      <path d="M8 5v14l11-7z" />
    </Fill>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <Fill {...props}>
      <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
    </Fill>
  );
}

export function PrevIcon(props: IconProps) {
  return (
    <Fill {...props}>
      <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
    </Fill>
  );
}

export function NextIcon(props: IconProps) {
  return (
    <Fill {...props}>
      <path d="M18 6h-2v12h2zM14.5 12L6 6v12z" />
    </Fill>
  );
}

export function VolumeIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <path d="M11 5L6 9H2v6h4l5 4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    </Stroke>
  );
}

export function SlidersIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <path d="M3 6h18M7 12h10M11 18h2" />
    </Stroke>
  );
}

export function LaptopIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <rect x="2" y="4" width="20" height="13" rx="2" />
      <path d="M2 21h20" />
    </Stroke>
  );
}

export function SpeakerIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <circle cx="12" cy="14" r="4" />
      <circle cx="12" cy="6" r="1" />
    </Stroke>
  );
}

export function PhoneIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <rect x="6" y="2" width="12" height="20" rx="2" />
      <path d="M11 18h2" />
    </Stroke>
  );
}

export function DeviceIcon(props: StrokeIconProps) {
  return (
    <Stroke {...props}>
      <rect x="2" y="4" width="20" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </Stroke>
  );
}

export function SpotifyIcon(props: IconProps) {
  return (
    <Fill {...props}>
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.6.6 0 0 1-.86.2c-2.35-1.44-5.3-1.76-8.78-.96a.62.62 0 1 1-.28-1.2c3.8-.87 7.08-.5 9.72 1.1a.62.62 0 0 1 .2.86zm1.23-2.73a.78.78 0 0 1-1.07.26c-2.7-1.66-6.8-2.14-9.98-1.17a.78.78 0 1 1-.45-1.49c3.64-1.1 8.16-.56 11.25 1.34.37.22.49.7.25 1.06zm.1-2.85C14.6 8.9 9.4 8.73 6.3 9.67a.93.93 0 1 1-.54-1.78c3.56-1.08 9.3-.87 12.96 1.3a.93.93 0 1 1-.95 1.6z" />
    </Fill>
  );
}

export function LockIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2} {...props}>
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </Stroke>
  );
}

export function CheckIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2.2} {...props}>
      <path d="M20 6L9 17l-5-5" />
    </Stroke>
  );
}

export function CloseIcon(props: StrokeIconProps) {
  return (
    <Stroke strokeWidth={2} {...props}>
      <path d="M18 6L6 18M6 6l12 12" />
    </Stroke>
  );
}
