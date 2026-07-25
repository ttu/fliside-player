/**
 * Mock Spotify API
 *
 * This mock can be used for testing and development without requiring
 * a real Spotify connection or API credentials.
 *
 * Album, track, and artwork data comes from real releases captured into
 * ./fixtures by scripts/capture-fixtures.mjs.
 *
 * Usage:
 *   import { MockSpotifyAPI } from './mocks/spotifyAPI';
 *   const spotify = new MockSpotifyAPI();
 */

import {
  SpotifyToken,
  SpotifyUser,
  SpotifyDevice,
  SpotifySearchResult,
  SpotifyTrack,
  SpotifyAlbum,
} from '../types';
import { albumFixtures } from './fixtures/albums';

// Placeholder image as data URI (works offline)
const PLACEHOLDER_IMAGE_300 =
  'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMzAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iIzMzMzMzMyIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM5OTk5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5Vc2VyPC90ZXh0Pjwvc3ZnPg==';

export interface MockSpotifyAPIOptions {
  simulateErrors?: boolean;
  delay?: number; // Simulate network delay in ms
}

export class MockSpotifyAPI {
  private simulateErrors: boolean;
  private delay: number;
  private mockDevices: SpotifyDevice[] = [];
  private mockTracks: SpotifyTrack[] = [];
  private mockAlbums: SpotifyAlbum[] = [];

  constructor(options: MockSpotifyAPIOptions = {}) {
    this.simulateErrors = options.simulateErrors || false;
    this.delay = options.delay || 0;

    // Initialize with some mock data
    this.initializeMockData();
  }

  private async simulateDelay(): Promise<void> {
    if (this.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.delay));
    }
  }

  private initializeMockData(): void {
    // Mock devices
    this.mockDevices = [
      {
        id: 'mock-web-player',
        name: 'Mock Web Player',
        type: 'Computer',
        is_active: true,
        is_private_session: false,
        is_restricted: false,
        volume_percent: 50,
        supports_volume: true,
      },
      {
        id: 'mock-phone',
        name: 'Mock Phone',
        type: 'Smartphone',
        is_active: false,
        is_private_session: false,
        is_restricted: false,
        volume_percent: 75,
        supports_volume: true,
      },
    ];

    // Real album/track data captured into ./fixtures. Tracks are stored lean in
    // the fixture, so expand each one back into a full Spotify track object.
    this.mockAlbums = albumFixtures.map(fixture => ({
      id: fixture.id,
      name: fixture.name,
      artists: fixture.artists,
      images: fixture.images,
      uri: fixture.uri,
      release_date: fixture.release_date,
      total_tracks: fixture.total_tracks,
    }));

    this.mockTracks = albumFixtures.flatMap(fixture =>
      fixture.tracks.map(track => ({
        id: track.id,
        name: track.name,
        artists: fixture.artists,
        album: {
          id: fixture.id,
          name: fixture.name,
          images: fixture.images,
        },
        uri: track.uri,
        duration_ms: track.duration_ms,
      }))
    );
  }

  generatePKCEChallenge(): { codeVerifier: string; codeChallenge: string } {
    const codeVerifier = 'mock-code-verifier-' + Math.random().toString(36).substr(2, 9);
    const codeChallenge = 'mock-code-challenge-' + Math.random().toString(36).substr(2, 9);
    return { codeVerifier, codeChallenge };
  }

  getAuthUrl(codeChallenge: string, state: string): string {
    return `https://accounts.spotify.com/authorize?mock=true&state=${state}&code_challenge=${codeChallenge}`;
  }

  async exchangeCodeForToken(_code: string, _codeVerifier: string): Promise<SpotifyToken> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Mock token exchange failed');
    }

    return {
      access_token: 'mock-access-token-' + Math.random().toString(36).substr(2, 9),
      refresh_token: 'mock-refresh-token-' + Math.random().toString(36).substr(2, 9),
      expires_in: 3600,
      token_type: 'Bearer',
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<SpotifyToken> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Mock token refresh failed');
    }

    return {
      access_token: 'mock-access-token-refreshed-' + Math.random().toString(36).substr(2, 9),
      refresh_token: refreshToken, // Keep same refresh token
      expires_in: 3600,
      token_type: 'Bearer',
    };
  }

  async getCurrentUser(_accessToken: string): Promise<SpotifyUser> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to get user profile');
    }

    return {
      id: 'mock-user-id',
      display_name: 'Mock User',
      images: [{ url: PLACEHOLDER_IMAGE_300, width: 300, height: 300 }],
      product: 'premium',
    };
  }

  async search(
    _accessToken: string,
    query: string,
    type = 'track',
    limit = 20
  ): Promise<SpotifySearchResult> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Search failed');
    }

    const queryLower = query ? query.toLowerCase() : '';

    // Handle album search
    if (type === 'album') {
      let filteredAlbums = this.mockAlbums;

      if (query && query.trim().length >= 2) {
        filteredAlbums = this.mockAlbums.filter(
          album =>
            album.name.toLowerCase().includes(queryLower) ||
            album.artists.some(artist => artist.name.toLowerCase().includes(queryLower))
        );
      }

      // If no matches found, return all albums (for testing)
      if (filteredAlbums.length === 0) {
        filteredAlbums = this.mockAlbums;
      }

      return {
        albums: {
          items: filteredAlbums.slice(0, limit),
          total: filteredAlbums.length,
        },
      };
    }

    // Handle track search (default)
    // If query is empty or very short, return all tracks (for testing)
    if (!query || query.trim().length < 2) {
      return {
        tracks: {
          items: this.mockTracks.slice(0, limit),
          total: this.mockTracks.length,
        },
      };
    }

    // Filter mock tracks based on query
    let filteredTracks = this.mockTracks.filter(
      track =>
        track.name.toLowerCase().includes(queryLower) ||
        track.artists.some(artist => artist.name.toLowerCase().includes(queryLower)) ||
        track.album.name.toLowerCase().includes(queryLower)
    );

    // If no matches found, return all tracks (for testing purposes)
    // This makes mock mode more useful for UI testing
    if (filteredTracks.length === 0) {
      filteredTracks = this.mockTracks;
    }

    return {
      tracks: {
        items: filteredTracks.slice(0, limit),
        total: filteredTracks.length,
      },
    };
  }

  async getDevices(_accessToken: string): Promise<{ devices: SpotifyDevice[] }> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to get devices');
    }

    return { devices: [...this.mockDevices] };
  }

  async transferPlayback(_accessToken: string, deviceId: string, _play = true): Promise<void> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to transfer playback');
    }

    // Update device active state
    this.mockDevices.forEach(device => {
      device.is_active = device.id === deviceId;
    });
  }

  async getAlbum(_accessToken: string, albumId: string): Promise<any> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to get album');
    }

    const album = this.mockAlbums.find(candidate => candidate.id === albumId);
    if (!album) {
      throw new Error(`Album not found: ${albumId}`);
    }

    const albumTracks = this.mockTracks.filter(track => track.album.id === albumId);

    return {
      ...album,
      tracks: {
        items: albumTracks,
        total: albumTracks.length,
      },
    };
  }

  async startPlayback(
    _accessToken: string,
    _options: {
      deviceId?: string;
      uris?: string[];
      offset?: { position: number };
      position_ms?: number;
    } = {}
  ): Promise<void> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to start playback');
    }

    // Mock implementation
  }

  async pausePlayback(_accessToken: string, _deviceId?: string): Promise<void> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to pause playback');
    }

    // Mock implementation
  }

  async getPlaybackState(_accessToken: string): Promise<any> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to get playback state');
    }

    return {
      device: this.mockDevices.find(d => d.is_active),
      is_playing: false,
      item: this.mockTracks[0] || null,
      progress_ms: 0,
    };
  }

  async nextTrack(_accessToken: string, _deviceId?: string): Promise<void> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to skip to next');
    }

    // Mock implementation
  }

  async previousTrack(_accessToken: string, _deviceId?: string): Promise<void> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to skip to previous');
    }

    // Mock implementation
  }

  async setVolume(_accessToken: string, volumePercent: number, deviceId?: string): Promise<void> {
    await this.simulateDelay();

    if (this.simulateErrors) {
      throw new Error('Failed to set volume');
    }

    // Update device volume
    const device = deviceId
      ? this.mockDevices.find(d => d.id === deviceId)
      : this.mockDevices.find(d => d.is_active);

    if (device) {
      device.volume_percent = Math.max(0, Math.min(100, Math.round(volumePercent)));
    }
  }

  // Helper methods for testing
  addMockTrack(track: SpotifyTrack): void {
    this.mockTracks.push(track);
  }

  addMockDevice(device: SpotifyDevice): void {
    this.mockDevices.push(device);
  }

  clearMockData(): void {
    this.mockTracks = [];
    this.mockDevices = [];
    this.initializeMockData();
  }

  setSimulateErrors(simulate: boolean): void {
    this.simulateErrors = simulate;
  }
}
