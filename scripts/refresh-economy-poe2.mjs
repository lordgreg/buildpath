#!/usr/bin/env node
/**
 * PoE 2-only poe.ninja economy snapshot bootstrap.
 *
 * This intentionally covers only Currency exchange valuations: PoE 2's
 * observed stash overview routes were not available, and must not be guessed.
 */
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/generated/poe2/economy.json');
const BASE = 'https://poe.ninja/poe2/api/economy';
const CACHE = resolve(ROOT, '.cache/poe2-economy');
const LEAGUE_ID = process.env.POE2_LEAGUE;
const TIMEOUT_MS = 15_000;

export function validateOverview(payload) {
  if (!payload || !Array.isArray(payload.items) || !Array.isArray(payload.lines) ||
      !payload.core || typeof payload.core !== 'object' ||
      !payload.core.rates || typeof payload.core.rates !== 'object' ||
      !Object.keys(payload.core.rates).length ||
      Object.values(payload.core.rates).some((rate) => !Number.isFinite(rate) || rate <= 0)) {
    throw new Error('Currency overview missing core, items, or lines');
  }
  const primary = payload.core.primary;
  const divine = payload.lines.find((line) => line.id === primary);
  if (typeof primary !== 'string' || !primary.trim() ||
      !Number.isFinite(divine?.primaryValue) || divine.primaryValue !== 1) {
    throw new Error('Currency overview has no finite positive primary-currency anchor');
  }
  if (!payload.items.length || !payload.lines.length) throw new Error('Currency overview is empty');
  const items = new Map();
  for (const item of payload.items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() ||
        typeof item.name !== 'string' || !item.name.trim() ||
        items.has(item.id)) throw new Error('Invalid or duplicate Currency item descriptor');
    items.set(item.id, item);
  }
  const lineIds = new Set();
  const values = new Map();
  for (const line of payload.lines) {
    if (!line || typeof line.id !== 'string' || !line.id.trim() ||
        lineIds.has(line.id)) throw new Error('Invalid or duplicate Currency valuation line');
    lineIds.add(line.id);
    const item = items.get(line.id);
    if (!item || !Number.isFinite(line.primaryValue) || line.primaryValue < 0) {
      throw new Error(`Invalid Currency valuation for ${line.id ?? '(missing id)'}`);
    }
    if (values.has(item.name)) throw new Error(`Duplicate Currency name: ${item.name}`);
    // primaryValue is expressed in core.primary units. The API identifies
    // that primary item with value exactly 1; retain values in that unit.
    values.set(item.name, line.primaryValue);
  }
  if (lineIds.size !== items.size || [...items.keys()].some((id) => !lineIds.has(id))) {
    throw new Error('Currency overview has unmatched descriptors and valuation lines');
  }
  return { primary, values };
}

export function validateLeagues(leagues) {
  const ids = new Set();
  if (!Array.isArray(leagues) || !leagues.length || !leagues.every((entry) => {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim() ||
        typeof entry.name !== 'string' || !entry.name.trim() || ids.has(entry.id)) return false;
    ids.add(entry.id);
    return true;
  })) throw new Error('Invalid PoE 2 league registry');
  return leagues;
}

export function buildSnapshot(league, payload, fetchedAt) {
  const { primary, values } = validateOverview(payload);
  const tiers = Object.fromEntries([...values]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => [name, value >= 1 ? 1 : value >= 0.1 ? 2 : 3]));
  return {
    schemaVersion: 1,
    league: { id: league.id, name: league.name },
    fetchedAt,
    source: 'https://poe.ninja/poe2/economy',
    coverage: { currency: 'exchange/current/overview', primaryCurrency: primary },
    tiers: { currency: tiers },
  };
}

export function cachePath(cacheDirectory, endpoint) {
  const key = createHash('sha256').update(endpoint).digest('hex');
  return resolve(cacheDirectory, `${key}.json`);
}

export function createCachedFetcher({ cacheDirectory = CACHE, fetchImpl = fetch } = {}) {
  return async (path) => {
    const cacheFile = cachePath(cacheDirectory, path);
    const cache = await readFile(cacheFile, 'utf8').then(JSON.parse).catch(() => null);
    const validCache = cache?.endpoint === path && typeof cache.etag === 'string' &&
      validateCachedBody(path, cache.body);
    const headers = {
      accept: 'application/json',
      'user-agent': 'BuildPath economy refresh (+https://github.com/lordgreg/buildpath)',
    };
    if (validCache) headers['if-none-match'] = cache.etag;
    const response = await fetchImpl(`${BASE}${path}`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 304) {
      if (!validCache) throw new Error(`${path}: HTTP 304 without a valid matching cache entry`);
      return cache.body;
    }
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    const body = await response.json();
    validateResponse(path, body);
    const etag = response.headers.get('etag');
    if (etag) {
      await atomicWrite(cacheFile, JSON.stringify({ endpoint: path, etag, body }));
    }
    return body;
  };
}

function validateResponse(path, body) {
  if (path === '/leagues') validateLeagues(body);
  else if (path.startsWith('/exchange/current/overview?')) validateOverview(body);
  else throw new Error(`Unsupported PoE 2 economy endpoint: ${path}`);
}

function validateCachedBody(path, body) {
  try {
    validateResponse(path, body);
    return true;
  } catch {
    return false;
  }
}

export async function atomicWrite(path, contents) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  let handle;
  let ownsTemporary = false;
  try {
    handle = await open(temporary, 'wx');
    ownsTemporary = true;
    await handle.writeFile(contents);
    await handle.close();
    handle = undefined;
    await rename(temporary, path);
  } catch (error) {
    await handle?.close().catch(() => {});
    if (ownsTemporary) await unlink(temporary).catch(() => {});
    throw error;
  }
}

export async function refresh({ leagueId, outputPath, fetchJson = createCachedFetcher(), fetchedAt = new Date().toISOString() }) {
  if (typeof leagueId !== 'string' || !leagueId.trim()) throw new Error('Set POE2_LEAGUE to an exact PoE 2 league ID');
  const leagues = validateLeagues(await fetchJson('/leagues'));
  const league = leagues.find((entry) => entry.id === leagueId);
  if (!league) throw new Error(`Configured PoE 2 league not returned: ${leagueId}`);
  const query = `?league=${encodeURIComponent(league.id)}&type=Currency`;
  const payload = await fetchJson(`/exchange/current/overview${query}`);
  const snapshot = buildSnapshot(league, payload, fetchedAt);

  // No response cache: no verified upstream ETag contract has been established.
  const previous = await readFile(outputPath, 'utf8').then(JSON.parse).catch(() => null);
  if (previous?.league?.id === league.id &&
      JSON.stringify(previous.tiers) === JSON.stringify(snapshot.tiers) &&
      JSON.stringify(previous.coverage) === JSON.stringify(snapshot.coverage)) {
    return { changed: false, snapshot: previous };
  }
  await atomicWrite(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`);
  return { changed: true, snapshot };
}

async function main() {
  const result = await refresh({ leagueId: LEAGUE_ID, outputPath: OUT });
  if (!result.changed) {
    console.log('No tier changes; PoE 2 snapshot left untouched.');
    return;
  }
  const { snapshot } = result;
  console.log(`Wrote PoE 2 ${snapshot.league.name} economy snapshot (${Object.keys(snapshot.tiers.currency).length} currency valuations).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
