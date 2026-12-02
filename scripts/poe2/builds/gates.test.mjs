import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPoe2Calibration, evaluatePoe2Gates } from './gates.mjs';

const gates = [
  { metric: 'life', category: 'survivability', minimum: 400 },
  { metric: 'hitDps', category: 'damage', minimum: 100 },
  { metric: 'unreservedSpirit', category: 'resource', minimum: 0 },
];

test('evaluates explicit PoE 2 gate requirements without default floors', () => {
  const result = evaluatePoe2Gates({ life: 500, hitDps: 125, unreservedSpirit: 10 }, gates);
  assert.equal(result.passed, true);
  assert.equal(result.checks.length, 3);
});

test('missing measurements, invalid requirements and shortfalls fail closed', () => {
  assert.equal(evaluatePoe2Gates({ life: 500 }, gates).passed, false);
  assert.equal(evaluatePoe2Gates({ life: 500, hitDps: 90, unreservedSpirit: -1 }, gates).passed, false);
  assert.equal(evaluatePoe2Gates({ life: 500, hitDps: 100, unreservedSpirit: 0 }, [
    { metric: 'life', category: 'survivability' },
  ]).passed, false);
  assert.equal(evaluatePoe2Gates({ life: 500 }, [
    { metric: 'flaskUptime', category: 'resource', minimum: 1 },
  ]).passed, false);
});

test('calibration requires must-pass and must-fail examples and checks both', () => {
  const report = checkPoe2Calibration(gates, [
    { id: 'must-pass', expected: 'pass', measurements: { life: 500, hitDps: 100, unreservedSpirit: 0 } },
    { id: 'must-fail', expected: 'fail', measurements: { life: 300, hitDps: 100, unreservedSpirit: 0 } },
  ]);
  assert.equal(report.passed, true, report.errors.join('\n'));
  assert.equal(checkPoe2Calibration(gates, [
    { id: 'only-pass', expected: 'pass', measurements: { life: 500, hitDps: 100, unreservedSpirit: 0 } },
  ]).passed, false);
});
