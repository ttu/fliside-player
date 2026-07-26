import { useEffect, useState } from 'react';
import { useAuthStore } from './stores/authStore';
import { useSpotifyPlayer } from './hooks/useSpotifyPlayer';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { useUIStore } from './stores/uiStore';
import { LoginScreen } from './components/LoginScreen';
import { VinylDeck } from './components/VinylDeck';
import { FavoritesView } from './components/FavoritesView';
import { SearchBar } from './components/SearchBar';
import { PlayerControls } from './components/PlayerControls';
import { VolumeControl } from './components/VolumeControl';
import { DevicePicker } from './components/DevicePicker';
import { ViewToggle } from './components/ViewToggle';
import { FlipButton } from './components/FlipButton';
import { AlbumTrackList } from './components/AlbumTrackList';
import { PremiumWarning } from './components/PremiumWarning';
import { UserMenu } from './components/UserMenu';
import './App.css';

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady: () => void;
    Spotify: typeof Spotify;
  }
}

function App() {
  const { isAuthenticated, loading, checkAuth } = useAuthStore();
  const { view, loadLastPlayedAlbum, setViewMode } = useUIStore();
  const [authError, setAuthError] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  // Check for auth error in URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const error = urlParams.get('error');

    if (error) {
      setAuthError(error);
      // Clean up URL by removing error parameter
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Initialize auth check
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Load last played album on app start
  useEffect(() => {
    if (isAuthenticated && !loading) {
      loadLastPlayedAlbum();
    }
  }, [isAuthenticated, loading, loadLastPlayedAlbum]);

  // Load Spotify Web Playback SDK from CDN or use mock
  // Note: The SDK is not available as an npm package, it must be loaded via script tag
  useEffect(() => {
    if (!isAuthenticated) return;

    const useMock = import.meta.env.VITE_USE_MOCK_SDK === 'true';

    if (useMock) {
      // Use mock SDK
      import('./mocks/spotifySDK').then(({ setupSpotifySDKMock }) => {
        setupSpotifySDKMock();
        console.log('🎭 Using Mock Spotify SDK');
        setSdkReady(true);
      });
      return;
    }

    // Load real SDK from CDN
    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.async = true;

    document.body.appendChild(script);

    window.onSpotifyWebPlaybackSDKReady = () => {
      console.log('Spotify Web Playback SDK Ready');
      setSdkReady(true);
    };

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
      setSdkReady(false);
    };
  }, [isAuthenticated]);

  // Initialize player and keyboard controls
  useSpotifyPlayer(sdkReady);
  useKeyboardControls();

  if (loading) {
    return (
      <div className="app loading">
        <div className="loading-spinner">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen authError={authError} />;
  }

  return (
    <div className="app">
      <header className="app-header">
        <div
          className="app-brand"
          onClick={() => setViewMode('vinyl')}
          title="Switch to Vinyl view"
        >
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">FlipSide</span>
        </div>

        <SearchBar className="header-search" />

        <ViewToggle />
        <UserMenu />
      </header>

      <PremiumWarning />

      <main className="app-main">
        {view.mode === 'vinyl' ? (
          <div className="vinyl-layout">
            <aside className="now-playing-panel">
              <AlbumTrackList />
              <FlipButton />
            </aside>

            <section className="vinyl-stage">
              <div className="vinyl-stage-glow" aria-hidden="true" />
              <div className="vinyl-stage-record">
                <VinylDeck className="main-view" />
                <div className="vinyl-sheen" aria-hidden="true" />
              </div>
              <div className="vinyl-stage-caption">
                <span>Now spinning</span>
                <span className="caption-dot">·</span>
                <span className="caption-hint">drag the playhead to seek · F to flip</span>
              </div>
            </section>
          </div>
        ) : (
          <FavoritesView className="main-view" />
        )}
      </main>

      <footer className="app-footer">
        <PlayerControls className="main-controls" />
        <div className="footer-right">
          <VolumeControl />
          <DevicePicker />
        </div>
      </footer>
    </div>
  );
}

export default App;
