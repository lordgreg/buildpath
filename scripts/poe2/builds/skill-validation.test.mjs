import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePoe2BuildScope, validatePoe2BuildDirectory } from './skill-validation.mjs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const validArtifact = {
  id: 'spark-sorceress',
  game: 'poe2',
  gameVersion: '0.5.0',
  class: 'Sorceress',
  skills: [{ name: 'Spark', supports: ['Rapid Casting I'], weaponSet: 1 }],
  evidence: {
    gameVersion: '0.5.0',
    pobVersion: 'v0.23.1',
    pobCommit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
    patchHash: 'a'.repeat(64),
    ratings: [
      { axis: 'tankiness', score: 5, reviewer: 'r', evidence: 'https://example.test/1', seedSha256: 's', oracleSha256: 'o' },
      { axis: 'singleTarget', score: 6, reviewer: 'r', evidence: 'https://example.test/2', seedSha256: 's', oracleSha256: 'o' },
      { axis: 'mapClear', score: 4, reviewer: 'r', evidence: 'https://example.test/3', seedSha256: 's', oracleSha256: 'o' },
      { axis: 'cost', score: 7, reviewer: 'r', evidence: 'https://example.test/4', seedSha256: 's', oracleSha256: 'o' },
      { axis: 'campaignLeveling', score: 5, reviewer: 'r', evidence: 'https://example.test/5', seedSha256: 's', oracleSha256: 'o' },
    ],
  },
};

function drift(overrides) {
  return JSON.parse(JSON.stringify({ ...validArtifact, ...overrides }));
}

test('validatePoe2BuildScope accepts an in-scope PoE 2 artifact', () => {
  const { valid, errors } = validatePoe2BuildScope(validArtifact);
  assert.equal(valid, true);
  assert.deepEqual(errors, []);
});

test('drifting gameVersion away from pinned 0.5.0 fails closed', () => {
  const { valid, errors } = validatePoe2BuildScope(drift({ gameVersion: '0.5.5h' }));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('gameVersion') && e.includes('0.5.5h')));
});

test('a PoE 1 class is rejected as out of game/class scope', () => {
  const { valid, errors } = validatePoe2BuildScope(drift({ class: 'Marauder' }));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('class') && e.includes('Marauder')));
});

test('a non-PoE2 game is rejected as a cross-game boundary violation', () => {
  const { valid, errors } = validatePoe2BuildScope(drift({ game: 'poe1' }));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('game') && e.includes('poe1')));
});

test('drifting pobVersion away from pinned v0.23.1 fails closed', () => {
  const { valid, errors } = validatePoe2BuildScope(
    drift({ evidence: { ...validArtifact.evidence, pobVersion: 'v0.99.0' } }),
  );
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('pobVersion')));
});

test('drifting pobCommit away from the pinned PoB2 commit fails closed', () => {
  const { valid, errors } = validatePoe2BuildScope(
    drift({ evidence: { ...validArtifact.evidence, pobCommit: '0'.repeat(64) } }),
  );
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('pobCommit')));
});

test('a missing ratings axis is detected as ratings-axis drift', () => {
  const ratings = validArtifact.evidence.ratings.filter((r) => r.axis !== 'cost');
  const { valid, errors } = validatePoe2BuildScope(
    drift({ evidence: { ...validArtifact.evidence, ratings } }),
  );
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('cost') && e.includes('missing')));
});

test('an unknown extra ratings axis is detected as ratings-axis drift', () => {
  const ratings = [...validArtifact.evidence.ratings, { axis: 'dps', score: 5, reviewer: 'r', evidence: 'https://example.test/x', seedSha256: 's', oracleSha256: 'o' }];
  const { valid, errors } = validatePoe2BuildScope(
    drift({ evidence: { ...validArtifact.evidence, ratings } }),
  );
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('unknown rating axis') && e.includes('dps')));
});

test('a duplicate ratings axis is detected as ratings-axis drift', () => {
  const ratings = [...validArtifact.evidence.ratings, { ...validArtifact.evidence.ratings[0] }];
  const { valid, errors } = validatePoe2BuildScope(
    drift({ evidence: { ...validArtifact.evidence, ratings } }),
  );
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('duplicate rating axis') && e.includes('tankiness')));
});

test('a missing evidence record fails closed', () => {
  const { valid, errors } = validatePoe2BuildScope(
    drift({ evidence: undefined }),
  );
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('evidence')));
});

test('validation is deterministic: identical input yields identical result', () => {
  const first = validatePoe2BuildScope(validArtifact);
  const second = validatePoe2BuildScope(validArtifact);
  assert.deepEqual(first, second);
  assert.equal(first.valid, true);
});

test('validatePoe2BuildDirectory reports per-file results for a mixed directory', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'poe2-skill-'));
  try {
    await writeFile(join(dir, 'valid.json'), JSON.stringify(validArtifact));
    await writeFile(join(dir, 'drifted.json'), JSON.stringify(drift({ class: 'Marauder' })));
    await writeFile(join(dir, 'broken.json'), '{ not valid json');
    const result = await validatePoe2BuildDirectory(dir);
    assert.equal(result.valid, false);
    assert.equal(result.results.length, 3);
    const byFile = Object.fromEntries(result.results.map((r) => [r.file, r]));
    assert.equal(byFile['valid.json'].valid, true);
    assert.equal(byFile['drifted.json'].valid, false);
    assert.equal(byFile['broken.json'].valid, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('validatePoe2BuildDirectory treats an empty directory as valid', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'poe2-skill-empty-'));
  try {
    const result = await validatePoe2BuildDirectory(dir);
    assert.equal(result.valid, true);
    assert.equal(result.results.length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
