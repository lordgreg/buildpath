import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePoe2CandidateGates } from './candidate-gates.mjs';

const valid = {
  errors: [],
  unsupportedMechanics: [],
  gemRequirements: [{ name: 'Test Gem', str: 10, dex: 20, int: 30 }],
  metrics: {
    life: 100,
    fireResist: 75,
    coldResist: 75,
    lightningResist: 75,
    strength: 10,
    dexterity: 20,
    intelligence: 30,
    hitDps: 1,
    minionHitDps: 1,
    unreservedSpirit: 0,
  },
};

test('all supported archetypes pass deterministic validity and candidate resistance boundary', () => {
  for (const archetype of ['spell', 'attack', 'minion']) {
    const result = evaluatePoe2CandidateGates(archetype, 'campaign-42', valid);
    assert.equal(result.passed, true, `${archetype}: ${result.errors.join('; ')}`);
    assert(result.attributeChecks.every((check) => check.passed));
  }
});

test('resistance proposal accepts exact boundary and rejects a value below it', () => {
  assert.equal(evaluatePoe2CandidateGates('spell', 'endgame-90', valid).passed, true);
  assert.equal(evaluatePoe2CandidateGates('spell', 'endgame-90', {
    ...valid, metrics: { ...valid.metrics, fireResist: 74.99 },
  }).passed, false);
  assert.equal(evaluatePoe2CandidateGates('spell', 'endgame-90', {
    ...valid, metrics: { ...valid.metrics, fireResist: 75.01 },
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

test('invalid equipment, missing measurements, and non-positive outputs fail closed', () => {
  assert.equal(evaluatePoe2CandidateGates('spell', 'campaign-42', {
    ...valid, unsupportedMechanics: ['unparsed item modifier'],
  }).passed, false);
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
