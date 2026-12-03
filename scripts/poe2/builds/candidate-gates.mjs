import { evaluatePoe2Gates } from './gates.mjs';

const DAMAGE_METRIC = Object.freeze({
  spell: 'hitDps',
  attack: 'hitDps',
  minion: 'minionHitDps',
});

const RESISTANCES = Object.freeze(['fireResist', 'coldResist', 'lightningResist']);

export function evaluatePoe2CandidateGates(archetype, checkpoint, result, {
  resistanceMinimum = 75,
  damageMetric = DAMAGE_METRIC[archetype],
} = {}) {
  const checks = [];
  const errors = [];
  if (!Object.hasOwn(DAMAGE_METRIC, archetype)) {
    return { passed: false, checks, errors: [`unsupported calibration archetype "${archetype}"`], attributeChecks: [] };
  }
  const metrics = result?.metrics;
  if (!metrics || typeof metrics !== 'object') {
    return { passed: false, checks, errors: ['oracle measurements are required'], attributeChecks: [] };
  }
  if (damageMetric !== DAMAGE_METRIC[archetype]) {
    errors.push(`archetype "${archetype}" must use damage metric "${DAMAGE_METRIC[archetype]}"`);
  }
  const requirements = [
    { metric: 'life', category: 'survivability', minimum: Number.MIN_VALUE, id: 'positive-life-output' },
    { metric: damageMetric, category: 'damage', minimum: Number.MIN_VALUE, id: `positive-${archetype}-damage-output` },
    { metric: 'unreservedSpirit', category: 'resource', minimum: 0, id: 'nonnegative-unreserved-spirit' },
  ];
  if (checkpoint === 'campaign-42' || checkpoint === 'endgame-90') {
    for (const metric of RESISTANCES) {
      requirements.push({ metric, category: 'resistance', minimum: resistanceMinimum, id: 'proposed-elemental-resistance' });
    }
  }
  const evaluated = evaluatePoe2Gates(metrics, requirements);
  checks.push(...evaluated.checks.map((check) => ({
    ...check,
    id: requirements.find((requirement) => requirement.metric === check.metric).id,
  })));
  errors.push(...evaluated.errors);
  for (const check of evaluated.checks) {
    if (!check.passed) errors.push(`${check.metric} ${check.actual} is below candidate minimum ${check.minimum}`);
  }

  const attributeChecks = [];
  const attrs = { strength: metrics.strength ?? 0, dexterity: metrics.dexterity ?? 0, intelligence: metrics.intelligence ?? 0 };
  for (const gem of result.gemRequirements ?? []) {
    for (const attribute of Object.keys(attrs)) {
      const required = gem[attribute.slice(0, 3)] ?? 0;
      const check = { gem: gem.name, attribute, required, actual: attrs[attribute], passed: attrs[attribute] >= required };
      attributeChecks.push(check);
      if (!check.passed) errors.push(`enabled gem ${gem.name} requires ${required} ${attribute}; measured ${attrs[attribute]}`);
    }
  }
  const passed = errors.length === 0 &&
    !(result.errors?.length) &&
    !(result.unsupportedMechanics?.length);
  if (result.errors?.length) errors.push(...result.errors);
  if (result.unsupportedMechanics?.length) errors.push(...result.unsupportedMechanics);
  return { passed: passed && errors.length === 0, checks, errors, attributeChecks };
}
