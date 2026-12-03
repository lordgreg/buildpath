#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExportedCode } from '../pob/check-code.mjs';
import { contract } from '../pob/oracle.mjs';
import { validateProgression } from '../tree/progression.mjs';
import { validateSourceFile } from '../tree/validate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const EXPERIMENT = resolve(ROOT, 'src/poe2/builds/experiments/spark-sorceress-ring-sustain-experiment.json');

function assertMeasurementMatches(actual, stored, checkpointId, label) {
  for (const field of [
    'inputSha256',
    'exportedCodeSha256',
    'errors',
    'unsupportedMechanics',
    'gemRequirements',
    'allocatedNodeIds',
    'weaponSetAssignments',
    'metrics',
  ]) {
    const storedField = {
      exportedCodeSha256: 'codeSha256',
      metrics: 'measurements',
    }[field] ?? field;
    assert.deepEqual(actual[field], stored[storedField],
      `${checkpointId}/${label}: ${field}`);
  }
}

const experiment = JSON.parse(await readFile(EXPERIMENT, 'utf8'));
assert.equal(experiment.pobCommit, contract.commit, 'experiment PoB pin must match oracle contract');
assert.equal(experiment.gameVersion, contract.approval.gameVersion, 'experiment game version must match oracle contract');
assert(process.env.POB2_SOURCE, 'POB2_SOURCE must point to the clean pinned PoB2 checkout');
assert(process.env.POB2_LUA_UTF8_DIR, 'POB2_LUA_UTF8_DIR must point to the pinned lua-utf8 runtime');

const sourcePath = resolve(process.env.POB2_SOURCE, 'src/TreeData/0_5/tree.json');
const sourceResult = await validateSourceFile(sourcePath);
assert(sourceResult.valid, `Pinned PoB2 tree must validate: ${sourceResult.errors.join('; ')}`);
assert.equal(sourceResult.sha1, `blob 1910409\0${experiment.progressionTopology.source.gitBlobSha1}`);

const progression = {
  class: experiment.progressionTopology.class,
  ascendancy: experiment.progressionTopology.ascendancy,
  orderedCheckpoints: [],
};
for (const checkpoint of experiment.comparison.checkpoints) {
  for (const label of ['before', 'after']) {
    const stored = checkpoint[label];
    const measured = checkExportedCode(stored.pobCode);
    assertMeasurementMatches(measured, stored, checkpoint.id, label);
  }
  for (const [index, stored] of (checkpoint.tuningVariants ?? []).entries()) {
    const measured = checkExportedCode(stored.pobCode);
    assertMeasurementMatches(measured, stored, checkpoint.id, `tuning-${index}`);
  }
  progression.orderedCheckpoints.push({
    id: checkpoint.id,
    kind: checkpoint.kind,
    allocatedNodeIds: checkpoint.after.allocatedNodeIds,
    weaponSetAssignments: checkpoint.after.weaponSetAssignments,
  });
}
const topology = validateProgression(progression, sourceResult.source);
assert(topology.valid, `Progression topology must validate: ${topology.errors.join('; ')}`);
assert.equal(topology.globalOptimality, 'not-claimed');

// PoB2's EstimatePlayerProgress treats ordinary passives as level - 1
// (99 at level 100), separately from questPoints, which are weapon-set
// points. The pinned Spark checkpoints have no weapon-set allocations.
const pointEvidence = experiment.pointBudgetEvidence;
assert(pointEvidence, 'Spark point-budget evidence must be recorded');
assert.equal(pointEvidence.pobCommit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
assert.equal(pointEvidence.model, 'ordinary passive budget = character level - 1; weapon-set quest rewards excluded');
for (const checkpoint of experiment.progressionTopology.checkpoints) {
  const budget = pointEvidence.checkpoints.find(({ id }) => id === checkpoint.id);
  assert(budget, `${checkpoint.id}: point-budget evidence is missing`);
  assert.equal(budget.level, checkpoint.id === 'campaign-level-42' ? 42 : 90);
  assert.equal(budget.availableOrdinaryPoints, budget.level - 1);
  assert.equal(budget.allocatedOrdinaryPoints, checkpoint.allocatedNodeIds.length);
  assert.equal(budget.weaponSetAllocatedPoints, 0);
  assert(checkpoint.weaponSetAssignments.every(({ nodeIds }) => nodeIds.length === 0),
    `${checkpoint.id}: Spark has no weapon-set allocations`);
  assert.equal(budget.headroom, budget.availableOrdinaryPoints - budget.allocatedOrdinaryPoints);
  assert(budget.headroom >= 0, `${checkpoint.id}: ordinary passive budget exceeded`);
}
const campaignIds = new Set(experiment.progressionTopology.checkpoints[0].allocatedNodeIds.map(String));
const endgameIds = new Set(experiment.progressionTopology.checkpoints[1].allocatedNodeIds.map(String));
assert.deepEqual(
  [...campaignIds].filter((id) => !endgameIds.has(id)),
  [],
  'Endgame allocation must retain the entire campaign tree; no refunds/respecs are needed',
);
assert.equal(pointEvidence.progression.respecRequired, false);
assert.equal(pointEvidence.liveClientLegality, 'not-established');
for (const fact of pointEvidence.sourceFiles) {
  const bytes = await readFile(resolve(process.env.POB2_SOURCE, fact.path));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), fact.sha256,
    `Pinned PoB2 fact source hash mismatch: ${fact.path}`);
}
console.log('Spark experiment PoB2 measurements and bounded progression topology match the committed evidence.');
