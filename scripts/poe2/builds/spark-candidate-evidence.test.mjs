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
