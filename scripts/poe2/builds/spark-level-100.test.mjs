import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadPoe2TreeSource } from '../tree/geometry-source.mjs';
import { validateAllocation } from '../tree/validate.mjs';
import { contract } from '../pob/oracle.mjs';

const root = resolve(import.meta.dirname, '../../..');
const id = 'spark-sorceress-chronomancer-guide-draft';
const readJson = (relative) => JSON.parse(readFileSync(resolve(root, relative), 'utf8'));
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

test('Spark draft ends with an exact, legal, measured level-100 setup', () => {
  const seedPath = `src/poe2/builds/seeds/${id}.json`;
  const inputPath = `src/poe2/builds/verification-inputs/${id}.json`;
  const reportPath = `src/poe2/builds/verification/${id}.json`;
  const seedBytes = readFileSync(resolve(root, seedPath));
  const inputBytes = readFileSync(resolve(root, inputPath));
  const seed = JSON.parse(seedBytes);
  const inputs = JSON.parse(inputBytes);
  const report = readJson(reportPath);
  const step = seed.progression.at(-1);
  const measured = report.checkpoints.at(-1);
  const sourceResult = loadPoe2TreeSource({
    approval: { ...contract.approval, commit: contract.commit },
  });

  assert.equal(seed.lifecycle, 'draft');
  assert.equal(step.id, 'endgame-level-100');
  assert.equal(step.state.fields.characterLevel, 100);
  assert.equal(step.state.fields.ordinaryPassivePoints, 99);
  assert.equal(step.state.fields.chronomancerPoints, 8);
  assert.equal(step.pobCode, inputs.checkpoints.at(-1).pobCode);
  assert.equal(step.pobCode, measured.pobCode);
  assert.deepEqual(measured.allocatedNodeIds, step.expectedNodeIds);
  assert.equal(measured.pointAccounting.counts.ordinary, 99);
  assert.equal(measured.pointAccounting.counts.ascendancy, 8);
  assert.equal(measured.measurements.hitDps, 1223.1642857143);
  assert.equal(measured.measurements.energyShield, 504);
  assert.equal(measured.measurements.physicalMaxHit, 3796);
  assert.equal(measured.measurements.fireResist, 75);
  assert.equal(measured.measurements.coldResist, 75);
  assert.equal(measured.measurements.lightningResist, 75);
  assert.equal(report.status, 'draft');
  assert.equal(report.seedSha256, sha256(seedBytes));
  assert.equal(report.inputSha256, sha256(inputBytes));

  assert.equal(sourceResult.valid, true, sourceResult.errors.join('; '));
  const topology = validateAllocation({
    class: seed.class,
    ascendancy: seed.ascendancy,
    nodes: step.expectedNodeIds.map(String),
  }, sourceResult.source);
  assert.equal(topology.valid, true, topology.errors.join('; '));
  assert.equal(seed.transitions.at(-1).from, 'endgame-level-90');
  assert.equal(seed.transitions.at(-1).to, step.id);
  assert.match(seed.presentation.steps[step.id].label, /level 100/i);
  assert.match(step.description, /not.*globally optimal\/best-in-slot/i);
});
