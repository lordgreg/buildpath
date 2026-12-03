import { validateAllocation } from './validate.mjs';

function canonicalNodeIds(values, context, errors) {
  if (!Array.isArray(values)) {
    errors.push(`${context} must be an array`);
    return [];
  }
  return values.map((value, index) => {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
    errors.push(`${context}[${index}] must be a string or safe integer node ID`);
    return `\u0000invalid-${index}`;
  });
}

// Validate an authored checkpoint sequence against an already validated tree view.
export function validateProgression(progression, source) {
  const errors = [];
  const checkpoints = [];
  if (!progression || typeof progression !== 'object' || Array.isArray(progression)) {
    return { valid: false, status: 'invalid', pointBudget: 'unknown', globalOptimality: 'not-claimed', errors: ['progression: expected an object'], checkpoints };
  }
  const { class: className, ascendancy = null, orderedCheckpoints } = progression;
  if (!Array.isArray(orderedCheckpoints) || orderedCheckpoints.length === 0) {
    errors.push('progression: orderedCheckpoints must be a non-empty array');
  }
  let previous = new Set();
  const checkpointIds = new Set();
  const supportedKinds = new Set(['campaign', 'endgame']);
  for (const [index, checkpoint] of (Array.isArray(orderedCheckpoints) ? orderedCheckpoints : []).entries()) {
    const checkpointErrors = [];
    if (!checkpoint || typeof checkpoint !== 'object' || Array.isArray(checkpoint)) {
      checkpointErrors.push(`checkpoint ${index}: expected an object`);
    } else {
      const { id, kind, allocatedNodeIds, weaponSetAssignments } = checkpoint;
      if (typeof id !== 'string' || !id) checkpointErrors.push(`checkpoint ${index}: id must be a non-empty string`);
      else if (checkpointIds.has(id)) checkpointErrors.push(`checkpoint ${id}: duplicate checkpoint id`);
      else checkpointIds.add(id);
      if (!supportedKinds.has(kind)) checkpointErrors.push(`checkpoint ${id ?? index}: unsupported kind "${kind}"`);
      const allocated = canonicalNodeIds(allocatedNodeIds, `checkpoint ${id ?? index}: allocatedNodeIds`, checkpointErrors);
      const allocationResult = validateAllocation({ class: className, ascendancy, nodes: allocated }, source);
      checkpointErrors.push(...allocationResult.errors.map((error) => `checkpoint ${id ?? index}: ${error}`));

      const bySet = new Map();
      if (!Array.isArray(weaponSetAssignments)) {
        checkpointErrors.push(`checkpoint ${id ?? index}: weaponSetAssignments must be an array`);
      } else {
        for (const assignment of weaponSetAssignments) {
          const set = assignment?.weaponSet;
          if (set !== 1 && set !== 2) {
            checkpointErrors.push(`checkpoint ${id ?? index}: weapon set must be 1 or 2`);
            continue;
          }
          if (bySet.has(set)) checkpointErrors.push(`checkpoint ${id ?? index}: weapon set ${set} assigned more than once`);
          bySet.set(set, assignment?.nodeIds);
        }
      }
      for (const set of [1, 2]) {
        if (!bySet.has(set)) checkpointErrors.push(`checkpoint ${id ?? index}: weapon set ${set} assignment is missing`);
      }
      const owned = new Set();
      const allocatedSet = new Set(allocated);
      if (allocatedSet.size !== allocated.length) checkpointErrors.push(`checkpoint ${id ?? index}: allocatedNodeIds contains duplicates`);
      for (const set of [1, 2]) {
        const ids = bySet.get(set);
        if (!Array.isArray(ids)) {
          if (bySet.has(set)) checkpointErrors.push(`checkpoint ${id ?? index}: weapon set ${set} nodeIds must be an array`);
          continue;
        }
        const local = new Set();
        const canonicalIds = canonicalNodeIds(ids, `checkpoint ${id ?? index}: weapon set ${set} nodeIds`, checkpointErrors);
        for (const nodeId of canonicalIds) {
          if (local.has(nodeId)) checkpointErrors.push(`checkpoint ${id ?? index}: weapon set ${set} repeats node "${nodeId}"`);
          local.add(nodeId);
          if (owned.has(nodeId)) checkpointErrors.push(`checkpoint ${id ?? index}: node "${nodeId}" is owned by multiple weapon sets`);
          owned.add(nodeId);
          if (!allocatedSet.has(nodeId)) {
            checkpointErrors.push(`checkpoint ${id ?? index}: assigned node "${nodeId}" is not included in allocatedNodeIds`);
          }
          if (!Object.prototype.hasOwnProperty.call(source?.nodes ?? {}, nodeId)) {
            checkpointErrors.push(`checkpoint ${id ?? index}: assigned node "${nodeId}" is not a known node ID`);
          }
        }
      }

      if (index > 0) {
        const current = new Set(allocated);
        const evidence = checkpoint.respecEvidence;
        const evidenced = new Set();
        if (Array.isArray(evidence)) {
          for (const record of evidence) {
            if (record?.reviewed === true) {
              const normalized = canonicalNodeIds([record.nodeId], `checkpoint ${id ?? index}: respecEvidence.nodeId`, checkpointErrors)[0];
              evidenced.add(normalized);
            }
          }
        }
        for (const nodeId of previous) {
          if (!current.has(nodeId) && !evidenced.has(nodeId)) {
            checkpointErrors.push(`checkpoint ${id ?? index}: previously allocated node "${nodeId}" removed without reviewed respec evidence`);
          }
        }
      }
      previous = new Set(allocated);
    }
    const valid = checkpointErrors.length === 0;
    errors.push(...checkpointErrors);
    checkpoints.push({ id: checkpoint?.id ?? String(index), kind: checkpoint?.kind ?? null, valid, errors: checkpointErrors });
  }
  return {
    valid: errors.length === 0,
    status: errors.length === 0 ? 'valid' : 'invalid',
    pointBudget: 'unknown',
    globalOptimality: 'not-claimed',
    errors,
    checkpoints,
  };
}
