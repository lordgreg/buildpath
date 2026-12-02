import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchesAuthoredIdentity, verifyPoe2Seeds } from './verify.mjs';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));

test('normalizes PoB2 no-ascendancy identity to the authored null', () => {
  assert.equal(matchesAuthoredIdentity({
    class: 'Sorceress',
    ascendancy: 'None',
    tree: '0_5',
  }, {
    class: 'Sorceress',
    ascendancy: null,
  }), true);
});

test('verification rejects checkpoint code that differs from the authored step code', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-verify-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const inputsDir = join(temp, 'inputs');
    const reportsDir = join(temp, 'reports');
    await mkdir(seedsDir);
    await mkdir(inputsDir);
    const seed = JSON.parse(await readFile(join(ROOT, 'scripts/poe2/builds/fixtures/valid-campaign.json'), 'utf8'));
    for (const step of seed.progression) {
      step.gates = [{ metric: 'life', category: 'survivability', minimum: 1 }];
      step.expectedNodeIds = [1];
      step.expectedWeaponSetAssignments = [
        { weaponSet: 1, nodeIds: [] },
        { weaponSet: 2, nodeIds: [] },
      ];
      step.pobCode = 'authored-code';
    }
    await writeFile(join(seedsDir, `${seed.id}.json`), JSON.stringify(seed));
    await writeFile(join(inputsDir, `${seed.id}.json`), JSON.stringify({
      checkpoints: seed.progression.map((step) => ({
        id: step.id,
        pobCode: 'different-code',
      })),
    }));

    await assert.rejects(
      verifyPoe2Seeds({ seedsDir, inputsDir, reportsDir }),
      /verification code must exactly match the authored progression code/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verification fails clearly when the configured seeds directory is missing', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-verify-'));
  try {
    await assert.rejects(
      verifyPoe2Seeds({
        seedsDir: join(temp, 'no-seeds'),
        inputsDir: join(temp, 'no-inputs'),
        reportsDir: join(temp, 'reports'),
      }),
      /PoE 2 seed directory does not exist/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verification fails clearly when the configured seeds directory is empty', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-verify-'));
  try {
    const seedsDir = join(temp, 'seeds');
    await mkdir(seedsDir);
    await assert.rejects(
      verifyPoe2Seeds({ seedsDir, inputsDir: join(temp, 'inputs'), reportsDir: join(temp, 'reports') }),
      /No PoE 2 build seeds found/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verification rejects stale patch facts before measuring checkpoints', async () => {
  const patchFacts = JSON.parse(await readFile(
    join(ROOT, 'src/generated/poe2/builds/patch-facts.json'),
    'utf8',
  ));
  await assert.rejects(
    verifyPoe2Seeds({
      seedsDir: join(ROOT, 'missing-seeds'),
      patchFacts: { ...patchFacts, patchHash: '0'.repeat(64) },
    }),
    /Current PoE 2 patch facts do not match the pinned production contract/,
  );
});
