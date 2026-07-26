import { useState } from 'react';
import { useUIStore } from '../stores/uiStore';
import { usePlayerStore } from '../stores/playerStore';
import { getFullAlbum, splitAlbumIntoSides } from '../utils/spotify';
import { FavoriteAlbum, SpotifyAlbum, SpotifyTrack } from '../types';
import { StorageSettings, StorageType } from './StorageSettings';
import { triggerPremiumWarning } from '../utils/premiumWarning';
import { ArrowLeftIcon, CloseIcon, HeartIcon, PlayIcon, SlidersIcon } from './icons';

interface FavoritesViewProps {
  className?: string;
}

interface ExpandedAlbumData {
  album: SpotifyAlbum;
  sideA: SpotifyTrack[];
  sideB: SpotifyTrack[];
}

export function FavoritesView({ className = '' }: FavoritesViewProps) {
  const {
    favorites,
    removeFavorite,
    setCurrentAlbum,
    setAlbumTracks,
    setAlbumLoading,
    album,
    storageType,
    setStorageType,
    setActiveSide,
    setViewMode,
  } = useUIStore();
  const {
    deviceId,
    setTrack,
    setIsPlaying,
    setPosition,
    track: currentTrack,
    playUris,
  } = usePlayerStore();
  const [expandedAlbum, setExpandedAlbum] = useState<ExpandedAlbumData | null>(null);
  const [loadingExpand, setLoadingExpand] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const handleExpandAlbum = async (favorite: FavoriteAlbum) => {
    try {
      setLoadingExpand(favorite.album.id);

      // Get full album with tracks
      const fullAlbum = await getFullAlbum(favorite.album.id);

      // Split tracks into sides A and B
      const { sideA, sideB } = splitAlbumIntoSides(fullAlbum.tracks.items, fullAlbum);

      setExpandedAlbum({
        album: fullAlbum,
        sideA,
        sideB,
      });
    } catch (err) {
      console.error('Failed to load album from favorites:', err);
    } finally {
      setLoadingExpand(null);
    }
  };

  const handlePlaySide = async (side: 'A' | 'B') => {
    if (!expandedAlbum) return;

    try {
      setAlbumLoading(true);

      const tracks = side === 'A' ? expandedAlbum.sideA : expandedAlbum.sideB;

      // Switch to vinyl view to see the deck
      setViewMode('vinyl');

      // Update stores
      setCurrentAlbum(expandedAlbum.album);
      setAlbumTracks(expandedAlbum.sideA, expandedAlbum.sideB);
      setActiveSide(side);

      // Optimistically mark first track as current and playing
      if (tracks.length > 0) {
        setTrack(tracks[0]);
        setIsPlaying(true);
        setPosition(0);
      }

      // Start playback of the selected side
      if (tracks.length > 0 && tracks[0]?.uri) {
        try {
          await playUris(
            tracks.map(t => t.uri),
            deviceId
          );
        } catch (playError: any) {
          console.error('Failed to start playback:', playError);
          if (String(playError?.message || '').includes('403')) {
            triggerPremiumWarning();
          }
          return;
        }
      }
    } catch (err) {
      console.error('Failed to start playback:', err);
    } finally {
      setAlbumLoading(false);
    }
  };

  const handleCloseExpanded = () => {
    setExpandedAlbum(null);
  };

  const handleRemoveFavorite = (albumId: string) => {
    removeFavorite(albumId);
  };

  const handleStorageChange = async (newStorageType: StorageType) => {
    await setStorageType(newStorageType);
    setShowSettings(false);
  };

  const formatArtists = (artists: { name: string }[]) => {
    return artists.map(artist => artist.name).join(', ');
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const formatDuration = (durationMs: number) => {
    const minutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const calculateSideDuration = (tracks: SpotifyTrack[]) => {
    const totalMs = tracks.reduce((sum, track) => sum + track.duration_ms, 0);
    return formatDuration(totalMs);
  };

  if (expandedAlbum) {
    const sides = [
      { label: 'A' as const, tracks: expandedAlbum.sideA },
      { label: 'B' as const, tracks: expandedAlbum.sideB },
    ];

    return (
      <div className={`favorites-view expanded ${className}`}>
        <button onClick={handleCloseExpanded} className="back-button">
          <ArrowLeftIcon size={15} />
          Back to Favorites
        </button>

        <div className="expanded-content">
          <div className="expanded-album-summary">
            <div className="expanded-album-cover">
              <img
                src={expandedAlbum.album.images[0]?.url || '/default-album.png'}
                alt={expandedAlbum.album.name}
              />
            </div>
            <h2 className="album-title">{expandedAlbum.album.name}</h2>
            <p className="album-artist">{formatArtists(expandedAlbum.album.artists)}</p>
            <p className="album-meta">
              <span>{new Date(expandedAlbum.album.release_date).getFullYear()}</span>
              <span>·</span>
              <span>{expandedAlbum.album.total_tracks} tracks</span>
            </p>
          </div>

          <div className="sides-container">
            {sides.map(side => (
              <div key={side.label} className="side-section">
                <div className="side-header">
                  <div className="side-title">
                    <span className="side-badge">{side.label}</span>
                    <div>
                      <h3>Side {side.label}</h3>
                      <span className="side-duration">{calculateSideDuration(side.tracks)}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handlePlaySide(side.label)}
                    className="play-side-btn primary"
                    disabled={album.loading}
                  >
                    <PlayIcon size={14} />
                    Play
                  </button>
                </div>
                <div className="track-list">
                  {side.tracks.map((track, index) => (
                    <div
                      key={track.id}
                      className={`track-item ${currentTrack?.id === track.id ? 'current' : ''}`}
                    >
                      <span className="track-number">{index + 1}</span>
                      <span className="track-name">{track.name}</span>
                      <span className="track-duration">{formatDuration(track.duration_ms)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`favorites-view ${className}`}>
      <div className="favorites-header">
        <div className="favorites-title">
          <div className="favorites-eyebrow">Your Collection</div>
          <h2>Favorite Albums</h2>
          <p className="favorites-count">
            {favorites.length} {favorites.length === 1 ? 'album' : 'albums'} saved to your shelf
          </p>
        </div>
        <button
          className="settings-button"
          onClick={() => setShowSettings(!showSettings)}
          title="Storage Settings"
        >
          <SlidersIcon size={15} />
          Storage
        </button>
      </div>

      {showSettings && (
        <StorageSettings currentStorage={storageType} onStorageChange={handleStorageChange} />
      )}

      {favorites.length === 0 ? (
        <div className="empty-favorites">
          <div className="empty-icon">
            <HeartIcon size={34} />
          </div>
          <h3>No favorite albums yet</h3>
          <p>Click the heart icon next to any album to add it to your favorites</p>
        </div>
      ) : (
        <div className="favorites-grid">
          {favorites.map(favorite => (
            <div
              key={favorite.id}
              className="favorite-item"
              onClick={() => handleExpandAlbum(favorite)}
            >
              <div className="favorite-cover">
                <img
                  src={favorite.album.images[0]?.url || '/default-album.png'}
                  alt={favorite.album.name}
                />
                <button
                  className="expand-overlay"
                  onClick={() => handleExpandAlbum(favorite)}
                  title="View album tracks"
                  aria-label="View album tracks"
                  disabled={loadingExpand === favorite.album.id}
                >
                  <PlayIcon size={18} />
                </button>
                <button
                  onClick={e => {
                    e.stopPropagation();
                    handleRemoveFavorite(favorite.id);
                  }}
                  className="remove-favorite-btn"
                  title="Remove from favorites"
                  aria-label="Remove from favorites"
                >
                  <CloseIcon size={14} />
                </button>
              </div>
              <div className="favorite-info">
                <h3 className="album-title">{favorite.album.name}</h3>
                <p className="album-artist">{formatArtists(favorite.album.artists)}</p>
                <p className="album-meta">
                  <span>{new Date(favorite.album.release_date).getFullYear()}</span>
                  <span>·</span>
                  <span>{favorite.album.total_tracks} tracks</span>
                </p>
                <p className="date-added">Added {formatDate(favorite.dateAdded)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
