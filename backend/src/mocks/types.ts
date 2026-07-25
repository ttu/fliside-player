import { SpotifyAlbum } from '../types';

/** A track as stored in a fixture: album details are held once, on the album. */
export interface MockFixtureTrack {
  id: string;
  name: string;
  uri: string;
  duration_ms: number;
  track_number: number;
}

/**
 * An album fixture captured by scripts/capture-fixtures.mjs.
 *
 * Same shape as a Spotify album object, plus the album's track list, so one
 * fixture can answer both search and album-detail requests.
 */
export interface MockAlbumFixture extends SpotifyAlbum {
  tracks: MockFixtureTrack[];
}
