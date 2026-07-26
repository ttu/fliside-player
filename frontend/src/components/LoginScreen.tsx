import { useAuthStore } from '../stores/authStore';
import { CheckIcon, CloseIcon, LockIcon, SpotifyIcon } from './icons';

interface LoginScreenProps {
  authError?: string | null;
}

const GRANTED_SCOPES = [
  'Music streaming (play songs in the web player)',
  'Playback position (read currently playing position)',
  'Playback control (play, pause, skip tracks)',
  'Playback state (read current playback state)',
  'Private profile (access profile info)',
];

const DENIED_SCOPES = [
  'No listening history or saved tracks',
  'No playlists modification',
  'No followers or social data',
  'No library modification',
];

export function LoginScreen({ authError }: LoginScreenProps) {
  const { login, loading } = useAuthStore();

  if (loading) {
    return (
      <div className="login-screen">
        <div className="loading">Loading...</div>
      </div>
    );
  }

  const getErrorMessage = (error: string) => {
    switch (error) {
      case 'access_denied':
        return 'Authorization was cancelled. You need to authorize the app to use FlipSide Player.';
      default:
        return `Authentication error: ${error}`;
    }
  };

  return (
    <div className="login-screen">
      <section className="login-hero">
        <div className="login-hero-glow" aria-hidden="true" />

        <div className="login-hero-inner">
          <div className="login-brand">
            <span className="brand-mark" aria-hidden="true" />
            <span className="brand-name">FlipSide</span>
          </div>

          <div className="login-disc" aria-hidden="true">
            <div className="login-disc-face">
              <span className="login-disc-grooves" />
              <span className="login-disc-sheen" />
              <span className="login-disc-label">
                <span className="login-disc-spindle" />
              </span>
            </div>
          </div>

          <h1>Your music, on the flip side</h1>
          <p>
            A vinyl-inspired Spotify player — the warmth of a record, the reach of your whole
            library.
          </p>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-content">
          <div className="login-eyebrow">Welcome</div>
          <h2>Connect to get started</h2>
          <p className="login-lede">Sign in with your Spotify account to start spinning.</p>

          {authError && (
            <div className="auth-error">
              <p className="error-message">{getErrorMessage(authError)}</p>
            </div>
          )}

          <button onClick={login} className="login-button">
            <SpotifyIcon size={21} />
            Connect with Spotify
          </button>

          <p className="premium-note">
            <LockIcon size={14} />
            Spotify Premium required for playback
          </p>

          <div className="privacy-notice">
            <h3>
              <LockIcon size={17} />
              Permissions &amp; Privacy
            </h3>

            <div className="privacy-details">
              <p className="privacy-group-title">Spotify permissions requested</p>
              <ul className="scope-list granted">
                {GRANTED_SCOPES.map(scope => (
                  <li key={scope}>
                    <CheckIcon size={16} />
                    <span>{scope}</span>
                  </li>
                ))}
              </ul>

              <p className="privacy-group-title">What we don&apos;t access</p>
              <ul className="scope-list denied">
                {DENIED_SCOPES.map(scope => (
                  <li key={scope}>
                    <CloseIcon size={16} />
                    <span>{scope}</span>
                  </li>
                ))}
              </ul>

              <p className="privacy-summary">
                FlipSide Player only requests the permissions needed for playback control and basic
                user identification.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
