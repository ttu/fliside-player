/**
 * Track catalog for the mock SDK.
 *
 * The real Web Playback SDK knows the metadata of whatever it is streaming.
 * The mock has no stream, so it learns metadata by watching the API responses
 * the app already fetches (search results and album details, both served from
 * the captured fixtures) and replays it when playback starts.
 */

/// <reference types="../types/spotify" />

const catalog = new Map<string, Spotify.WebPlaybackTrack>();

/** Harvests still parsing. Playback waits on these so it never races a lookup. */
const pendingHarvests = new Set<Promise<void>>();

interface ApiTrack {
  id: string;
  name: string;
  uri: string;
  duration_ms: number;
  artists?: { name: string }[];
  album?: {
    id?: string;
    name?: string;
    images?: { url: string; width?: number; height?: number }[];
  };
}

interface ApiAlbum {
  id: string;
  name: string;
  artists?: { name: string }[];
  images?: { url: string; width?: number; height?: number }[];
  tracks?: { items?: ApiTrack[] };
}

function artistUri(name: string): string {
  return `spotify:artist:${name.toLowerCase().replace(/\s+/g, '-')}`;
}

function toWebPlaybackTrack(track: ApiTrack, album?: ApiAlbum): Spotify.WebPlaybackTrack {
  const artists = track.artists?.length ? track.artists : (album?.artists ?? []);
  const albumId = track.album?.id || album?.id;
  const images = track.album?.images ?? album?.images ?? [];

  return {
    id: track.id,
    uri: track.uri,
    name: track.name,
    artists: artists.map(artist => ({ name: artist.name, uri: artistUri(artist.name) })),
    album: {
      uri: albumId ? `spotify:album:${albumId}` : 'spotify:album:unknown',
      name: track.album?.name || album?.name || '',
      images: images.map(image => ({
        url: image.url,
        width: image.width ?? 640,
        height: image.height ?? 640,
      })),
    },
    duration_ms: track.duration_ms,
  };
}

function remember(track: ApiTrack, album?: ApiAlbum): void {
  if (!track?.uri || !track?.id) return;
  catalog.set(track.uri, toWebPlaybackTrack(track, album));
}

/**
 * Harvests track metadata from a Spotify API response body.
 * Unknown shapes are ignored, so this is safe to call on any response.
 */
export function rememberTracksFromResponse(body: unknown): void {
  const payload = body as {
    tracks?: { items?: ApiTrack[] };
    albums?: { items?: ApiAlbum[] };
  } & ApiAlbum;

  if (!payload || typeof payload !== 'object') return;

  // Album detail: { id, name, images, tracks: { items } }
  if (payload.id && payload.tracks?.items) {
    payload.tracks.items.forEach(track => remember(track, payload));
  }

  // Track search: { tracks: { items } }
  if (Array.isArray(payload.tracks?.items) && !payload.id) {
    payload.tracks.items.forEach(track => remember(track));
  }

  // Album search: { albums: { items } } — albums carry no tracks, but their
  // detail requests will follow when the user opens one.
  payload.albums?.items?.forEach(album => album.tracks?.items?.forEach(t => remember(t, album)));
}

/**
 * Registers a response body that is still being parsed.
 * The app typically fetches an album and starts playing it in the same tick, so
 * playback must be able to wait for the metadata rather than miss it.
 */
export function harvestTracksFromResponse(body: Promise<unknown>): void {
  const harvest = body
    .then(rememberTracksFromResponse)
    .catch(() => {
      /* non-JSON or failed response: nothing to learn */
    })
    .finally(() => pendingHarvests.delete(harvest));

  pendingHarvests.add(harvest);
}

/** Resolves once every in-flight harvest has been folded into the catalog. */
export async function whenCatalogSettled(): Promise<void> {
  await Promise.all([...pendingHarvests]);
}

/** Returns metadata for a track URI, if the app has fetched it at some point. */
export function lookupTrack(uri: string): Spotify.WebPlaybackTrack | undefined {
  return catalog.get(uri);
}

/** Test helper: forgets everything harvested so far. */
export function clearTrackCatalog(): void {
  catalog.clear();
  pendingHarvests.clear();
}
