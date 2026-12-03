import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const experimentPath = (name) => resolve(root, 'src/poe2/builds/experiments', name);
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

test('Spark candidate oracle success does not make the candidate publication-eligible', async () => {
  const [seedBytes, inputBytes, reportBytes, draftBytes] = await Promise.all([
    readFile(experimentPath('spark-sorceress-candidate-seed.json')),
    readFile(experimentPath('spark-sorceress-candidate-verification-inputs.json')),
    readFile(experimentPath('spark-sorceress-candidate-verification-report.json')),
    readFile(experimentPath('spark-sorceress-candidate-compiled-draft.json')),
  ]);
  const seed = JSON.parse(seedBytes);
  const inputs = JSON.parse(inputBytes);
  const report = JSON.parse(reportBytes);
  const draft = JSON.parse(draftBytes);

  assert.equal(seed.id, 'spark-sorceress-candidate');
  assert.match(seed.name, /uncalibrated candidate/i);
  // "pass" is the oracle result, not a publication verdict. The production
  // compiler separately requires authored gates, human review and five
  // editorial ratings before it emits a verified artifact.
  assert.equal(report.status, 'pass');
  assert.equal(report.seedSha256, sha256(seedBytes));
  assert.equal(report.inputSha256, sha256(inputBytes));
  assert.equal(report.pobCommit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.equal(report.gameVersion, '0.5.0');
  assert.equal(report.review, null);
  assert.deepEqual(report.ratings, []);
  assert.equal(draft.id, seed.id);
  assert.equal(draft.evidence.status, 'draft');
  assert.deepEqual(draft.evidence.checkpoints, []);

  assert(seed.progression.every(({ gates }) => !Array.isArray(gates) || gates.length === 0),
    'candidate has no authored production gates');
  assert.deepEqual(inputs.checkpoints.map(({ id }) => id), [
    'campaign-level-42',
    'endgame-level-90',
  ]);
  assert.deepEqual(report.checkpoints.map(({ id }) => id), inputs.checkpoints.map(({ id }) => id));
  assert.deepEqual(seed.progression.map(({ id }) => id), inputs.checkpoints.map(({ id }) => id));

  for (const [index, checkpoint] of report.checkpoints.entries()) {
    const authored = seed.progression[index];
    const input = inputs.checkpoints[index];
    assert.equal(authored.pobCode, input.pobCode);
    assert.equal(input.pobCode, checkpoint.pobCode);
    assert.equal(checkpoint.codeSha256, sha256(Buffer.from(input.pobCode)));
    assert.match(checkpoint.inputSha256, /^[a-f0-9]{64}$/);
    assert.deepEqual(checkpoint.allocatedNodeIds, authored.expectedNodeIds);
    assert.deepEqual(checkpoint.weaponSetAssignments, authored.expectedWeaponSetAssignments);
    assert(checkpoint.passed, `${checkpoint.id}: PoB2 oracle measurements completed`);
    assert(checkpoint.gateChecks.length === 0,
      `${checkpoint.id}: no production gate checks were authored`);
  }
});

test('Spark Chronomancer draft binds the preferred pinned candidate, not the historical baseline', async () => {
  const [seedBytes, comparisonBytes, gearBytes] = await Promise.all([
    readFile(resolve(root, 'src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json')),
    readFile(experimentPath('spark-sorceress-ascendancy-comparison.json')),
    readFile(experimentPath('spark-sorceress-strong-equipment-candidate.json')),
  ]);
  const seed = JSON.parse(seedBytes);
  const comparison = JSON.parse(comparisonBytes);
  const gear = JSON.parse(gearBytes);
  assert.equal(seed.id, 'spark-sorceress-chronomancer-draft');
  assert.equal(seed.class, 'Sorceress');
  assert.equal(seed.ascendancy, 'Chronomancer');
  assert.equal(seed.evidence, undefined);
  assert.equal(comparison.baseline, 'spark-sorceress-optimized-strong-candidate.json; preserved unchanged');
  assert.deepEqual(seed.progression.map(({ id }) => id), ['campaign-level-42', 'endgame-level-90']);

  for (const [index, stage] of ['campaign', 'endgame'].entries()) {
    const authored = seed.progression[index];
    const measured = comparison.checkpoints[stage].ascendancies.Chronomancer;
    assert.equal(authored.pobCode, measured.pobCode);
    assert.equal(createHash('sha256').update(authored.pobCode).digest('hex'), measured.codeSha256);
    assert.deepEqual(authored.expectedNodeIds, measured.allocatedNodeIds);
    assert.deepEqual(authored.expectedGemNames, measured.gemRequirements.map(({ name }) => name));
    assert.deepEqual(authored.expectedEquipmentNames, measured.equipmentRequirements.map(({ name }) => name));
    for (const { slot, base, modifiers } of gear.profiles[index].items) {
      assert(authored.notes.includes(`${slot}: ${base} [${modifiers.join('; ')}]`));
    }
    for (const metric of ['strength', 'dexterity', 'intelligence', 'manaRegen', 'manaSpendRate', 'manaCost', 'manaUnreserved']) {
      assert(authored.notes.includes(String(measured.metrics[metric])), `${authored.id}: records measured ${metric}`);
    }
    assert.equal(authored.gates, undefined, 'no calibration thresholds are invented');
  }
});
