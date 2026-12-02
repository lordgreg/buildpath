const METRICS = Object.freeze({
  life: 'survivability',
  energyShield: 'survivability',
  ehp: 'survivability',
  physicalMaxHit: 'survivability',
  fireResist: 'resistance',
  coldResist: 'resistance',
  lightningResist: 'resistance',
  chaosResist: 'resistance',
  strength: 'attributes',
  dexterity: 'attributes',
  intelligence: 'attributes',
  hitDps: 'damage',
  minionHitDps: 'damage',
  spirit: 'resource',
  unreservedSpirit: 'resource',
  manaCost: 'resource',
  manaUnreserved: 'resource',
  speed: 'damage',
});

/**
 * Evaluate only explicit, build-versioned requirements. No PoE 1 floors or
 * implicit thresholds are supplied by this module.
 */
export function evaluatePoe2Gates(measurements, requirements) {
  const checks = [];
  const errors = [];
  if (!measurements || typeof measurements !== 'object' || Array.isArray(measurements)) {
    return { passed: false, checks, errors: ['measurements must be an object'] };
  }
  if (!Array.isArray(requirements) || requirements.length === 0) {
    return { passed: false, checks, errors: ['at least one authored gate requirement is required'] };
  }
  const seen = new Set();
  for (const requirement of requirements) {
    const { metric, minimum, category } = requirement ?? {};
    if (!Object.hasOwn(METRICS, metric)) {
      errors.push(`unknown PoE 2 measurement metric "${metric}"`);
      continue;
    }
    if (category !== METRICS[metric]) {
      errors.push(`metric "${metric}" must use category "${METRICS[metric]}"`);
      continue;
    }
    if (!Number.isFinite(minimum)) {
      errors.push(`metric "${metric}" requires an explicit finite minimum`);
      continue;
    }
    if (seen.has(metric)) {
      errors.push(`duplicate requirement for metric "${metric}"`);
      continue;
    }
    seen.add(metric);
    const value = measurements[metric];
    const present = Number.isFinite(value);
    checks.push({
      metric,
      category,
      minimum,
      actual: present ? value : null,
      passed: present && value >= minimum,
    });
  }
  if (checks.length === 0) errors.push('no valid gate requirements were evaluated');
  return {
    passed: errors.length === 0 && checks.every((check) => check.passed),
    checks,
    errors,
  };
}

/**
 * Check the calibration harness in both directions. Fixtures are intentionally
 * synthetic: this validates gate wiring, not gameplay thresholds.
 */
export function checkPoe2Calibration(gates, fixtures) {
  if (!Array.isArray(fixtures) || fixtures.length === 0) {
    return { passed: false, errors: ['calibration fixtures must be a non-empty array'], results: [] };
  }
  const results = [];
  const errors = [];
  for (const fixture of fixtures) {
    const result = evaluatePoe2Gates(fixture.measurements, gates);
    const expected = fixture.expected === 'pass';
    const matched = result.passed === expected;
    results.push({ id: fixture.id, expected: fixture.expected, matched, result });
    if (!matched) errors.push(`fixture "${fixture.id}" expected ${fixture.expected} but got ${result.passed ? 'pass' : 'fail'}`);
  }
  if (!fixtures.some((fixture) => fixture.expected === 'pass')) errors.push('calibration requires a must-pass fixture');
  if (!fixtures.some((fixture) => fixture.expected === 'fail')) errors.push('calibration requires a must-fail fixture');
  return { passed: errors.length === 0, errors, results };
}
