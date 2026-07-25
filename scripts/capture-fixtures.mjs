#!/usr/bin/env node
/**
 * Capture real album fixtures for mock mode.
 *
 * Pulls real album metadata from MusicBrainz and real cover art from the
 * Cover Art Archive, then writes them to backend/src/mocks/fixtures/albums.ts
 * shaped like Spotify Web API responses.
 *
 * Neither service requires authentication, so mock mode stays credential-free.
 * Cover art is saved alongside as image files and served by the backend, so the
 * captured fixtures work offline without bloating the generated source file.
 *
 * Usage:
 *   node scripts/capture-fixtures.mjs
 */

import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_DIR = path.join(__dirname, '..', 'backend', 'src', 'mocks', 'fixtures');
const OUTPUT = path.join(FIXTURE_DIR, 'albums.ts');
const COVER_DIR = path.join(FIXTURE_DIR, 'covers');

/** Path prefix the backend serves captured covers from (see routes/spotify.ts). */
const COVER_URL_PREFIX = '/api/spotify/mock-covers';

const USER_AGENT = 'flipside-player-dev/1.0 (mock fixture capture; https://github.com/ttu)';

// MusicBrainz asks for no more than one request per second.
const MB_RATE_LIMIT_MS = 1100;

// A deliberately varied set: different eras, genres, track counts, and
// non-ASCII titles, so the UI gets exercised by realistic data.
const ALBUMS = [
  { artist: 'Miles Davis', album: 'Kind of Blue' },
  { artist: 'Radiohead', album: 'OK Computer' },
  { artist: 'Daft Punk', album: 'Discovery' },
  { artist: 'Fleetwood Mac', album: 'Rumours' },
  { artist: 'Nina Simone', album: 'I Put a Spell on You' },
  { artist: 'Kendrick Lamar', album: 'good kid, m.A.A.d city' },
  { artist: 'Joni Mitchell', album: 'Blue' },
  { artist: 'Sigur Rós', album: 'Ágætis byrjun' },
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Spotify ids are 22-char base62. Derive a stable look-alike from a MusicBrainz id. */
function spotifyLikeId(seed) {
  return crypto
    .createHash('sha1')
    .update(seed)
    .digest('base64url')
    .replace(/[-_]/g, '')
    .slice(0, 22);
}

async function musicbrainz(pathAndQuery) {
  const response = await fetch(`https://musicbrainz.org/ws/2/${pathAndQuery}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`MusicBrainz ${response.status} for ${pathAndQuery}`);
  }
  await sleep(MB_RATE_LIMIT_MS);
  return response.json();
}

/** Find the release most likely to be the canonical original: earliest official album. */
async function findRelease({ artist, album }) {
  const query = encodeURIComponent(
    `artist:"${artist}" AND release:"${album}" AND status:official AND primarytype:album`
  );
  const { releases = [] } = await musicbrainz(`release/?query=${query}&fmt=json&limit=10`);

  const usable = releases
    .filter(release => release['release-group'] && release.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const chosen = usable[0] || releases[0];
  if (!chosen) {
    throw new Error(`No MusicBrainz release found for ${artist} - ${album}`);
  }
  return chosen;
}

/** Downloads the front cover to fixtures/covers and returns its served URL and byte size. */
async function fetchCoverArt(releaseGroupId, releaseId, albumId) {
  // Release-group art is the "canonical" cover; fall back to the specific release.
  const candidates = [
    `https://coverartarchive.org/release-group/${releaseGroupId}/front-500`,
    `https://coverartarchive.org/release/${releaseId}/front-500`,
  ];

  for (const url of candidates) {
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      redirect: 'follow',
    });
    if (!response.ok) continue;

    const buffer = Buffer.from(await response.arrayBuffer());
    const extension = response.headers.get('content-type') === 'image/png' ? 'png' : 'jpg';
    const filename = `${albumId}.${extension}`;

    await fs.writeFile(path.join(COVER_DIR, filename), buffer);
    return { url: `${COVER_URL_PREFIX}/${filename}`, bytes: buffer.length };
  }

  throw new Error(`No cover art available for release group ${releaseGroupId}`);
}

async function captureAlbum({ artist, album }) {
  process.stdout.write(`  ${artist} — ${album}... `);

  const searchResult = await findRelease({ artist, album });
  const release = await musicbrainz(
    `release/${searchResult.id}?inc=recordings+artist-credits+release-groups&fmt=json`
  );

  const releaseGroupId = release['release-group'].id;
  const albumId = spotifyLikeId(releaseGroupId);
  const cover = await fetchCoverArt(releaseGroupId, release.id, albumId);

  // Only the first medium (disc one) — the app renders a single album side pair.
  // Tracks stay lean; the mock API expands them into full Spotify track objects,
  // so album name and artwork are not repeated 80-odd times in the fixture file.
  const tracks = (release.media?.[0]?.tracks || []).map(track => ({
    id: spotifyLikeId(track.id),
    name: track.title,
    uri: `spotify:track:${spotifyLikeId(track.id)}`,
    duration_ms: track.length || 210000,
    track_number: track.position,
  }));

  if (tracks.length === 0) {
    throw new Error(`No tracks found for ${artist} - ${album}`);
  }

  console.log(`${tracks.length} tracks, ${Math.round(cover.bytes / 1024)}KB cover`);

  return {
    id: albumId,
    name: release.title,
    artists: release['artist-credit'].map(credit => ({ name: credit.name })),
    images: [{ url: cover.url, width: 500, height: 500 }],
    uri: `spotify:album:${albumId}`,
    // The release group's first release is the original album; the chosen
    // release may be a later reissue.
    release_date: release['release-group']['first-release-date'] || release.date || '',
    total_tracks: tracks.length,
    tracks,
  };
}

async function main() {
  console.log(`Capturing ${ALBUMS.length} albums from MusicBrainz + Cover Art Archive:`);

  await fs.mkdir(COVER_DIR, { recursive: true });

  const captured = [];
  for (const entry of ALBUMS) {
    try {
      captured.push(await captureAlbum(entry));
    } catch (error) {
      console.log(`FAILED: ${error.message}`);
    }
  }

  if (captured.length === 0) {
    throw new Error('Captured no albums; refusing to overwrite existing fixtures');
  }

  const header = `/**
 * Real album fixtures for mock mode — DO NOT EDIT BY HAND.
 *
 * Generated by scripts/capture-fixtures.mjs from MusicBrainz (metadata) and
 * the Cover Art Archive (artwork). Artwork lives in ./covers and is served by
 * the backend, so mock mode works offline and without Spotify credentials.
 *
 * Regenerate with: npm run capture:fixtures
 *
 * Captured: ${new Date().toISOString().slice(0, 10)}
 */

import { MockAlbumFixture } from '../types';

export const albumFixtures: MockAlbumFixture[] = `;

  await fs.mkdir(path.dirname(OUTPUT), { recursive: true });
  await fs.writeFile(OUTPUT, `${header}${JSON.stringify(captured, null, 2)};\n`, 'utf8');

  // JSON.stringify output is not prettier-shaped, and the fixture is linted
  // like any other source file.
  await new Promise((resolve, reject) => {
    const prettier = spawn('npx', ['prettier', '--write', OUTPUT], { stdio: 'ignore' });
    prettier.on('error', reject);
    prettier.on('close', code =>
      code === 0 ? resolve() : reject(new Error(`prettier exited with ${code}`))
    );
  });

  const bytes = (await fs.stat(OUTPUT)).size;
  console.log(
    `\nWrote ${captured.length} albums ` +
      `(${captured.reduce((sum, a) => sum + a.tracks.length, 0)} tracks, ` +
      `${Math.round(bytes / 1024)}KB) to ${path.relative(process.cwd(), OUTPUT)}`
  );
}

main().catch(error => {
  console.error(`\nFixture capture failed: ${error.message}`);
  process.exit(1);
});
