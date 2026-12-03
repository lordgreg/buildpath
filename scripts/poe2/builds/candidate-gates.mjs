import { contract } from '../pob/oracle.mjs';
import { evaluatePoe2Gates } from './gates.mjs';

const DAMAGE_METRIC = Object.freeze({
  spell: 'hitDps',
  attack: 'hitDps',
  minion: 'minionHitDps',
});
const CHECKPOINT_LEVEL = Object.freeze({ 'campaign-42': 42, 'endgame-90': 90 });
const RESISTANCES = Object.freeze(['fireResist', 'coldResist', 'lightningResist']);
const HASH = /^[a-f0-9]{64}$/;

function oracleShapeErrors(archetype, checkpoint, result) {
  const errors = [];
  const expectedLevel = CHECKPOINT_LEVEL[checkpoint];
  if (expectedLevel === undefined) errors.push(`unknown checkpoint "${checkpoint}"`);
  if (!result || typeof result !== 'object' || Array.isArray(result)) return ['oracle result must be an object'];
  if (result.gameVersion !== contract.approval.gameVersion ||
      result.pobVersion !== contract.approval.pobVersion ||
      result.tree !== '0_5' ||
      !contract.approval.classes.includes(result.class) ||
      typeof result.skill !== 'string' || !result.skill.trim() ||
      !Number.isInteger(result.level) || result.level !== expectedLevel) {
    errors.push('oracle identity must match the approved game, PoB, tree, class, skill and checkpoint level');
  }
  if (!HASH.test(result.inputSha256 ?? '') || !HASH.test(result.exportedCodeSha256 ?? '')) {
    errors.push('oracle input and exported-code SHA-256 values are required');
  }
  if (!Array.isArray(result.errors) || result.errors.some((entry) => typeof entry !== 'string')) {
    errors.push('oracle errors must be a string array');
  }
  if (!Array.isArray(result.unsupportedMechanics) ||
      result.unsupportedMechanics.some((entry) => typeof entry !== 'string')) {
    errors.push('oracle unsupportedMechanics must be a string array');
  }
  const metricNames = [
    'life', 'energyShield', 'ehp', 'physicalMaxHit', 'fireResist', 'coldResist',
    'lightningResist', 'chaosResist', 'strength', 'dexterity', 'intelligence',
    DAMAGE_METRIC[archetype], 'speed', 'spirit', 'unreservedSpirit', 'manaCost',
    'manaUnreserved', 'manaRegen', 'manaSpendRate',
  ];
  if (!result.metrics || typeof result.metrics !== 'object' || Array.isArray(result.metrics)) {
    errors.push('oracle metrics must be an object');
  } else {
    for (const metric of metricNames) {
      if (!Number.isFinite(result.metrics[metric])) errors.push(`oracle metric "${metric}" must be finite`);
    }
  }
  if (!Array.isArray(result.gemRequirements) || result.gemRequirements.length === 0) {
    errors.push('oracle gemRequirements must be a non-empty array');
  } else {
    for (const [index, gem] of result.gemRequirements.entries()) {
      if (!gem || typeof gem.name !== 'string' || !gem.name.trim() ||
          typeof gem.slot !== 'string' ||
          !['str', 'dex', 'int'].every((attribute) =>
            Number.isFinite(gem[attribute]) && gem[attribute] >= 0)) {
        errors.push(`oracle gemRequirements[${index}] is malformed`);
      }
    }
  }
  if (!Array.isArray(result.allocatedNodeIds) ||
      result.allocatedNodeIds.some((id, index, ids) =>
        !Number.isInteger(id) || (index > 0 && ids[index - 1] >= id))) {
    errors.push('oracle allocatedNodeIds must be sorted unique integers');
  }
  if (!Array.isArray(result.weaponSetAssignments) ||
      result.weaponSetAssignments.length !== 2 ||
      result.weaponSetAssignments.some((entry, index) =>
        entry?.weaponSet !== index + 1 || !Array.isArray(entry.nodeIds) ||
        entry.nodeIds.some((id, nodeIndex, ids) =>
          !Number.isInteger(id) || (nodeIndex > 0 && ids[nodeIndex - 1] >= id)))) {
    errors.push('oracle weaponSetAssignments must contain sorted node lists for sets 1 and 2');
  }
  return errors;
}

export function evaluatePoe2CandidateGates(archetype, checkpoint, result, {
  resistanceMinimum = 75,
  damageMetric = DAMAGE_METRIC[archetype],
} = {}) {
  const checks = [];
  const errors = [];
  const attributeChecks = [];
  if (!Object.hasOwn(DAMAGE_METRIC, archetype)) {
    return { passed: false, checks, errors: [`unsupported calibration archetype "${archetype}"`], attributeChecks };
  }
  if (damageMetric !== DAMAGE_METRIC[archetype]) {
    return { passed: false, checks, errors: [`archetype "${archetype}" must use damage metric "${DAMAGE_METRIC[archetype]}"`], attributeChecks };
  }
  if (!Number.isFinite(resistanceMinimum)) {
    return { passed: false, checks, errors: ['resistance proposal must be finite'], attributeChecks };
  }
  const shapeErrors = oracleShapeErrors(archetype, checkpoint, result);
  const itemModifierDiagnostics = Array.isArray(result?.unsupportedMechanics)
    ? result.unsupportedMechanics.filter((message) =>
      typeof message === 'string' && message.includes('unparsed item modifier'))
    : [];
  const otherUnsupportedDiagnostics = Array.isArray(result?.unsupportedMechanics)
    ? result.unsupportedMechanics.filter((message) =>
      typeof message !== 'string' || !message.includes('unparsed item modifier'))
    : [];
  const itemModifiersParsed = shapeErrors.length === 0 && itemModifierDiagnostics.length === 0;
  const oracleClean = shapeErrors.length === 0 &&
    result.errors.length === 0 &&
    otherUnsupportedDiagnostics.length === 0;
  const reportedDiagnostics = [
    ...(Array.isArray(result?.errors) ? result.errors : []),
    ...otherUnsupportedDiagnostics,
  ];
  checks.push({
    id: 'oracle-output-valid',
    passed: oracleClean,
    diagnostics: [...shapeErrors, ...reportedDiagnostics],
  });
  checks.push({
    id: 'item-modifiers-parsed',
    passed: itemModifiersParsed,
    diagnostics: itemModifierDiagnostics,
  });
  if (!oracleClean || !itemModifiersParsed) {
    for (const check of checks) {
      if (!check.passed) errors.push(...(check.diagnostics ?? []));
    }
    return { passed: false, checks, errors, attributeChecks };
  }

  const metrics = result.metrics;
  const requirements = [
    { metric: 'life', category: 'survivability', minimum: Number.MIN_VALUE, id: 'positive-life-output' },
    { metric: damageMetric, category: 'damage', minimum: Number.MIN_VALUE, id: `positive-${archetype}-damage-output` },
    { metric: 'unreservedSpirit', category: 'resource', minimum: 0, id: 'nonnegative-unreserved-spirit' },
  ];
  for (const metric of RESISTANCES) {
    requirements.push({
      metric, category: 'resistance', minimum: resistanceMinimum,
      id: `proposed-${metric}`,
    });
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

  const attrs = { strength: metrics.strength, dexterity: metrics.dexterity, intelligence: metrics.intelligence };
  for (const gem of result.gemRequirements) {
    for (const attribute of Object.keys(attrs)) {
      const required = gem[attribute.slice(0, 3)];
      const check = {
        id: 'enabled-gem-attributes',
        gem: gem.name,
        attribute,
        required,
        actual: attrs[attribute],
        passed: attrs[attribute] >= required,
      };
      attributeChecks.push(check);
      if (!check.passed) errors.push(`enabled gem ${gem.name} requires ${required} ${attribute}; measured ${attrs[attribute]}`);
    }
  }
  return { passed: errors.length === 0 && checks.every((check) => check.passed) &&
    attributeChecks.every((check) => check.passed), checks, errors, attributeChecks };
}
