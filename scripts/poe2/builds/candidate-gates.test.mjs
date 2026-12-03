import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePoe2CandidateGates } from './candidate-gates.mjs';

const valid = {
  gameVersion: '0.5.0',
  pobVersion: 'v0.23.1',
  tree: '0_5',
  class: 'Sorceress',
  level: 42,
  skill: 'Spark',
  inputSha256: 'a'.repeat(64),
  exportedCodeSha256: 'b'.repeat(64),
  errors: [],
  unsupportedMechanics: [],
  gemRequirements: [{ name: 'Test Gem', slot: '', str: 10, dex: 20, int: 30 }],
  allocatedNodeIds: [],
  weaponSetAssignments: [{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [] }],
  metrics: {
    life: 100,
    energyShield: 100,
    ehp: 100,
    physicalMaxHit: 100,
    fireResist: 75,
    coldResist: 75,
    lightningResist: 75,
    chaosResist: 0,
    strength: 10,
    dexterity: 20,
    intelligence: 30,
    hitDps: 1,
    minionHitDps: 1,
    speed: 1,
    spirit: 100,
    unreservedSpirit: 0,
    manaCost: 1,
    manaUnreserved: 10,
    manaRegen: 1,
    manaSpendRate: 1,
  },
};

test('all supported archetypes pass deterministic validity and candidate resistance boundary', () => {
  for (const archetype of ['spell', 'attack', 'minion']) {
    const result = evaluatePoe2CandidateGates(archetype, 'campaign-42', valid);
    assert.equal(result.passed, true, `${archetype}: ${result.errors.join('; ')}`);
    assert(result.attributeChecks.every((check) => check.passed));
  }
});

test('optional equipment requirement details preserve the existing oracle result contract', () => {
  const legacy = evaluatePoe2CandidateGates('spell', 'campaign-42', valid);
  const extended = evaluatePoe2CandidateGates('spell', 'campaign-42', {
    ...valid,
    equipmentRequirements: [
      { name: 'Wand', slot: 'weaponSet1MainHand', level: 11, str: 0, dex: 0, int: 23 },
    ],
  });
  assert.equal(legacy.passed, true);
  assert.deepEqual(extended, legacy);
});

test('resistance proposal accepts exact boundary and rejects a value below it', () => {
  const endgame = { ...valid, level: 90 };
  assert.equal(evaluatePoe2CandidateGates('spell', 'endgame-90', endgame).passed, true);
  const below = evaluatePoe2CandidateGates('spell', 'endgame-90', {
    ...endgame, metrics: { ...endgame.metrics, fireResist: 74.99 },
  });
  assert.equal(below.passed, false);
  assert.deepEqual(below.checks.filter(({ passed }) => !passed).map(({ id }) => id), ['proposed-fireResist']);
  assert.equal(evaluatePoe2CandidateGates('spell', 'endgame-90', {
    ...endgame, metrics: { ...endgame.metrics, fireResist: 75.01 },
  }).passed, true);
});

test('Spirit reservation accepts zero and rejects a negative remainder', () => {
  assert.equal(evaluatePoe2CandidateGates('minion', 'campaign-42', valid).passed, true);
  assert.equal(evaluatePoe2CandidateGates('minion', 'campaign-42', {
    ...valid, metrics: { ...valid.metrics, unreservedSpirit: -0.01 },
  }).passed, false);
  assert.equal(evaluatePoe2CandidateGates('minion', 'campaign-42', {
    ...valid, metrics: { ...valid.metrics, unreservedSpirit: 0.01 },
  }).passed, true);
});

test('attribute equality passes while a one-point shortfall fails', () => {
  assert.equal(evaluatePoe2CandidateGates('attack', 'campaign-42', valid).passed, true);
  assert.equal(evaluatePoe2CandidateGates('attack', 'campaign-42', {
    ...valid, metrics: { ...valid.metrics, intelligence: 29 },
  }).passed, false);
});

test('invalid equipment fails its equipment gate, while missing measurements and non-positive outputs fail closed', () => {
  const invalidEquipment = evaluatePoe2CandidateGates('spell', 'campaign-42', {
    ...valid, unsupportedMechanics: ['unparsed item modifier'],
  });
  assert.equal(invalidEquipment.passed, false);
  assert.deepEqual(invalidEquipment.checks.filter(({ passed }) => !passed).map(({ id }) => id), ['item-modifiers-parsed']);
  assert.equal(evaluatePoe2CandidateGates('spell', 'campaign-42', {
    ...valid, metrics: { ...valid.metrics, life: 0 },
  }).passed, false);
  assert.equal(evaluatePoe2CandidateGates('minion', 'campaign-42', {
    ...valid, metrics: { ...valid.metrics, minionHitDps: 0 },
  }).passed, false);
  assert.equal(evaluatePoe2CandidateGates('minion', 'campaign-42', {
    ...valid, metrics: { ...valid.metrics, minionHitDps: undefined, hitDps: 1 },
  }).passed, false);
});

test('unknown archetypes and absent oracle output fail closed', () => {
  assert.equal(evaluatePoe2CandidateGates('totem', 'campaign-42', valid).passed, false);
  assert.equal(evaluatePoe2CandidateGates('spell', 'campaign-42', null).passed, false);
});

test('unknown checkpoints, missing oracle arrays, malformed gems and absent metrics fail closed', () => {
  for (const result of [
    { ...valid, level: 45 },
    { ...valid, errors: undefined },
    { ...valid, errors: ['ok', {}] },
    { ...valid, unsupportedMechanics: undefined },
    { ...valid, unsupportedMechanics: ['ok', 42] },
    { ...valid, gemRequirements: undefined },
    { ...valid, gemRequirements: [{ name: 'Broken Gem', str: '10', dex: 0, int: 0 }] },
    { ...valid, metrics: { ...valid.metrics, coldResist: undefined } },
    { ...valid, weaponSetAssignments: undefined },
  ]) {
    const evaluated = evaluatePoe2CandidateGates('spell', 'campaign-42', result);
    assert.equal(evaluated.passed, false);
    assert.equal(evaluated.checks[0].id, 'oracle-output-valid');
    assert.equal(evaluated.checks[0].passed, false);
  }
  const unknownCheckpoint = evaluatePoe2CandidateGates('spell', 'level-45', valid);
  assert.equal(unknownCheckpoint.passed, false);
  assert(unknownCheckpoint.checks[0].diagnostics.some((message) => message.includes('unknown checkpoint')));
});
