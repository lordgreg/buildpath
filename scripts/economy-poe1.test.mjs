import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  cachePath,
  calculatePoe1Tiers,
  createCachedFetcher,
  currencyTier,
  refreshPoe1Economy,
  uniqueBaseTier,
} from './economy-poe1.mjs';

const leagues = [{ id: 'Keepers', name: 'Keepers' }];
const knownNames = new Set([
  'Divine Orb', 'Chaos Orb', 'High Currency', 'Low Currency',
  'Simulacrum', 'The Doctor', 'Leather Belt', 'Heavy Belt',
]);
const responses = [
  leagues,
  { lines: [
    { currencyTypeName: 'Divine Orb', chaosEquivalent: 200 },
    { currencyTypeName: 'Chaos Orb', chaosEquivalent: 1 },
    { currencyTypeName: 'High Currency', chaosEquivalent: 250 },
    { currencyTypeName: 'Low Currency', chaosEquivalent: 4 },
    { currencyTypeName: 'Unregistered Currency', chaosEquivalent: 5000 },
  ] },
  { lines: [{ currencyTypeName: 'Simulacrum', chaosEquivalent: 250 }] },
  {
    items: [{ id: 'card-1', name: 'The Doctor' }],
    lines: [{ id: 'card-1', primaryValue: 400 }],
  },
  { lines: [{ baseType: 'Leather Belt', chaosValue: 2100 }] },
  { lines: [{ baseType: 'Heavy Belt', chaosValue: 700 }] },
  { lines: [] },
  { lines: [] },
  { lines: [] },
];

function fakeFetcher(payloads = responses) {
  const calls = [];
  return {
    calls,
    fetchJson: async (endpoint) => {
      calls.push(endpoint);
      const response = payloads[calls.length - 1];
      if (response instanceof Error) throw response;
      if (response === undefined) throw new Error(`Unexpected request: ${endpoint}`);
      return response;
    },
  };
}

test('calculates currency and unique tiers at the configured value boundaries', () => {
  assert.equal(currencyTier(200, 200), 1);
  assert.equal(currencyTier(10, 200), 2);
  assert.equal(currencyTier(9.99, 200), 3);
  assert.equal(uniqueBaseTier(2000, 200), 1);
  assert.equal(uniqueBaseTier(400, 200), 2);
  assert.equal(uniqueBaseTier(399.99, 200), 3);
  assert.throws(() => currencyTier(Number.NaN, 200), /Invalid economy value/);
  assert.throws(() => uniqueBaseTier(1, 0), /Invalid unique value/);
});

test('builds sorted tiers, keeps curated currency floors, and ignores unknown names', () => {
  const result = calculatePoe1Tiers({
    currency: responses[1],
    fragments: responses[2],
    divination: responses[3],
    uniqueGroups: responses.slice(4),
    knownNames,
  });
  assert.equal(result.divineChaos, 200);
  const currencyNames = Object.keys(result.tiers.currency);
  assert.ok(currencyNames.every((name, index) =>
    index === 0 || currencyNames[index - 1].localeCompare(name) <= 0));
  assert.equal(result.tiers.currency['Chaos Orb'], 2);
  assert.equal(result.tiers.currency['Divine Orb'], 1);
  assert.equal(result.tiers.currency['High Currency'], 1);
  assert.equal(result.tiers.currency['Low Currency'], 3);
  assert.equal(result.tiers.currency['Orb of Alchemy'], 2);
  assert.deepEqual(result.tiers.fragment, { Simulacrum: 1 });
  assert.deepEqual(result.tiers.divination, { 'The Doctor': 1 });
  assert.deepEqual(result.tiers.uniqueBase, { 'Heavy Belt': 2, 'Leather Belt': 1 });
  assert.equal(Object.hasOwn(result.tiers.currency, 'Unregistered Currency'), false);
});

test('serially fetches documented PoE 1 endpoints and writes a validated snapshot', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-economy-'));
  const { calls, fetchJson } = fakeFetcher();
  let concurrent = 0;
  let maximumConcurrent = 0;
  const serialFetch = async (endpoint) => {
    concurrent += 1;
    maximumConcurrent = Math.max(maximumConcurrent, concurrent);
    await Promise.resolve();
    concurrent -= 1;
    return fetchJson(endpoint);
  };
  const outputPath = join(directory, 'economy.json');
  try {
    const result = await refreshPoe1Economy({
      outputPath,
      knownNames,
      fetchJson: serialFetch,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    assert.equal(result.changed, true);
    assert.equal(result.snapshot.source, 'https://poe.ninja/poe1/economy');
    assert.equal(result.snapshot.league.id, 'Keepers');
    assert.equal(maximumConcurrent, 1);
    assert.equal(calls.length, 9);
    assert.match(calls[1], /^\/stash\/current\/currency\/overview\?league=Keepers&type=Currency$/);
    assert.equal(await readFile(outputPath, 'utf8'), `${JSON.stringify(result.snapshot, null, 2)}\n`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('source and invalid valuation failures preserve the exact last valid snapshot bytes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-last-good-'));
  const outputPath = join(directory, 'economy.json');
  try {
    const initial = await refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher().fetchJson,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    assert.equal(initial.changed, true);
    const lastGoodBytes = await readFile(outputPath);

    const sourceFailure = fakeFetcher([...responses.slice(0, 4), new Error('offline')]);
    await assert.rejects(refreshPoe1Economy({
      outputPath, knownNames, fetchJson: sourceFailure.fetchJson,
    }), /offline/);
    assert.deepEqual(await readFile(outputPath), lastGoodBytes);

    const invalidPayloads = [...responses];
    invalidPayloads[1] = { lines: [{ currencyTypeName: 'Divine Orb', chaosEquivalent: 0 }] };
    await assert.rejects(refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher(invalidPayloads).fetchJson,
    }), /Divine Orb price looks wrong/);
    assert.deepEqual(await readFile(outputPath), lastGoodBytes);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('ETag cache only replays validated bodies for the matching endpoint', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-cache-'));
  const endpoint = '/leagues';
  const sentEtags = [];
  let count = 0;
  const fetchJson = createCachedFetcher({
    cacheDirectory: directory,
    fetchImpl: async (_url, options) => {
      sentEtags.push(options.headers['if-none-match'] ?? null);
      count += 1;
      return count === 1
        ? new Response(JSON.stringify(leagues), { status: 200, headers: { etag: '"league-v1"' } })
        : new Response(null, { status: 304 });
    },
  });
  try {
    assert.deepEqual(await fetchJson(endpoint), leagues);
    assert.deepEqual(await fetchJson(endpoint), leagues);
    assert.deepEqual(sentEtags, [null, '"league-v1"']);
    assert.equal((await readFile(cachePath(directory, endpoint), 'utf8')).includes(endpoint), true);

    await writeFile(cachePath(directory, '/stash/current/currency/overview?league=x&type=Currency'),
      JSON.stringify({
        endpoint: '/stash/current/currency/overview?league=x&type=Currency',
        etag: '"invalid"',
        body: { lines: null },
      }));
    const invalidCache = createCachedFetcher({
      cacheDirectory: directory,
      fetchImpl: async (_url, options) => {
        assert.equal(options.headers['if-none-match'], undefined);
        return new Response(null, { status: 304 });
      },
    });
    await assert.rejects(
      invalidCache('/stash/current/currency/overview?league=x&type=Currency'),
      /304 without a valid matching cache entry/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
