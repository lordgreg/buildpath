import { test } from 'node:test';
import assert from 'node:assert/strict';
import pointModel from '../../../src/poe2/builds/experiments/pob2-point-model.json' with { type: 'json' };
import {
  createPointAccounting,
  deriveActs,
  estimatePlayerProgress,
  normalizePointCounts,
} from './points.mjs';

test('pinned quest rewards derive the PoB2 act and weapon-set progression data', () => {
  const acts = deriveActs(pointModel.questRewards);
  assert.deepEqual(acts, [
    { level: 1, questPoints: 0 },
    { level: 12, questPoints: 4 },
    { level: 28, questPoints: 8 },
    { level: 44, questPoints: 12 },
    { level: 51, questPoints: 16 },
    { level: 64, questPoints: 22 },
    { level: 62, questPoints: 24 },
  ]);
  assert.equal(pointModel.questRewards.length, 12);
  assert.equal(acts.at(-1).questPoints, 24);
});

test('PoB2 CountAllocNodes used count includes weapon-set nodes; ordinary is derived separately', () => {
  assert.deepEqual(normalizePointCounts({
    used: 30,
    ascendancy: 4,
    secondaryAscendancy: 0,
    jewelSockets: 1,
    weaponSet1: 5,
    weaponSet2: 3,
  }), {
    used: 30,
    ordinary: 22,
    ascendancy: 4,
    secondaryAscendancy: 0,
    jewelSockets: 1,
    weaponSet1: 5,
    weaponSet2: 3,
  });
});

test('PoB2 minimum-level estimate reproduces quest-point and level-boundary behavior', () => {
  const acts = deriveActs(pointModel.questRewards);
  assert.deepEqual(estimatePlayerProgress({
    used: 0, weaponSet1Used: 0, weaponSet2Used: 0, extraPoints: 0,
    extraWeaponSetPoints: 0, acts,
  }), {
    requiredLevel: 1, act: 1, normalPassives: 0, usedMax: 123,
    weaponSetCap: 24, ascendancyCap: 8, secondaryAscendancyCap: 8,
  });

  assert.equal(estimatePlayerProgress({
    used: 99, weaponSet1Used: 0, weaponSet2Used: 0, extraPoints: 0,
    extraWeaponSetPoints: 0, acts,
  }).requiredLevel, 76);
  assert.equal(estimatePlayerProgress({
    used: 113, weaponSet1Used: 0, weaponSet2Used: 0, extraPoints: 0,
    extraWeaponSetPoints: 0, acts,
  }).requiredLevel, 90);

  const bothWeaponSets = estimatePlayerProgress({
    used: 137, weaponSet1Used: 24, weaponSet2Used: 24, extraPoints: 0,
    extraWeaponSetPoints: 0, acts,
  });
  assert.equal(bothWeaponSets.requiredLevel, 90);
  assert.equal(bothWeaponSets.normalPassives, 113);
  assert.equal(bothWeaponSets.weaponSetCap, 24);
});

test('PoB2 estimate applies extra-point caps and clamps its level to 100', () => {
  const acts = deriveActs(pointModel.questRewards);
  const result = estimatePlayerProgress({
    used: 150, weaponSet1Used: 25, weaponSet2Used: 24, extraPoints: 3,
    extraWeaponSetPoints: 2, weaponSetPassivePoints: 99, acts,
  });
  assert.equal(result.requiredLevel, 100);
  assert.equal(result.usedMax, 126);
  assert.equal(result.weaponSetCap, 26);
  assert.equal(result.ascendancyCap, 8);
  assert.equal(result.secondaryAscendancyCap, 8);
  assert.equal(estimatePlayerProgress({
    used: 0, extraWeaponSetPoints: 0, weaponSetPassivePoints: 99, acts,
  }).weaponSetCap, 24);
});

test('missing point inputs remain explicitly unknown', () => {
  assert.equal(normalizePointCounts(null), null);
});

test('point accounting rejects non-integer and out-of-range observed levels', () => {
  const base = {
    pointCounts: {
      used: 41,
      ordinary: 41,
      ascendancy: 4,
      secondaryAscendancy: 0,
      jewelSockets: 0,
      weaponSet1: 0,
      weaponSet2: 0,
    },
    pointModifiers: {
      extraPoints: 0,
      extraWeaponSetPoints: 0,
      weaponSetPassivePoints: 0,
    },
  };
  for (const level of [0, 1.5, 101, Number.NaN]) {
    const accounting = createPointAccounting({ ...base, level });
    assert.equal(accounting.status, 'unknown');
    assert.equal(accounting.observedLevel, null);
    assert.equal(accounting.estimate, null);
  }
});

test('ordinary allocations use level-minus-one points, not weapon-set quest rewards', () => {
  const checkpoints = [
    { level: 1, ordinary: 0 },
    { level: 36, ordinary: 20 },
    { level: 42, ordinary: 41 },
    { level: 42, ordinary: 41 },
    { level: 42, ordinary: 41 },
    { level: 66, ordinary: 41 },
    { level: 75, ordinary: 41 },
    { level: 90, ordinary: 89 },
  ];
  for (const { level, ordinary } of checkpoints) {
    const accounting = createPointAccounting({
      level,
      pointCounts: {
        used: ordinary, ordinary, ascendancy: 0, secondaryAscendancy: 0,
        jewelSockets: 0, weaponSet1: 0, weaponSet2: 0,
      },
      pointModifiers: { extraPoints: 0, extraWeaponSetPoints: 0 },
    });
    assert.deepEqual(accounting.ordinaryPointLegality, {
      status: 'pass',
      available: level - 1,
      allocated: ordinary,
      source: pointModel.ordinaryPointRules.sources[0],
    });
  }
  const overallocated = createPointAccounting({
    level: 42,
    pointCounts: {
      used: 42, ordinary: 42, ascendancy: 0, secondaryAscendancy: 0,
      jewelSockets: 0, weaponSet1: 0, weaponSet2: 0,
    },
    pointModifiers: { extraPoints: 0, extraWeaponSetPoints: 0 },
  });
  assert.equal(overallocated.ordinaryPointLegality.status, 'fail');
  assert.equal(overallocated.ordinaryPointLegality.available, 41);
});

test('ascendancy allocations retain the versioned trial-award route without claiming completion', () => {
  const accounting = createPointAccounting({
    level: 42,
    pointCounts: {
      used: 41, ordinary: 41, ascendancy: 4, secondaryAscendancy: 0,
      jewelSockets: 0, weaponSet1: 0, weaponSet2: 0,
    },
    pointModifiers: { extraPoints: 0, extraWeaponSetPoints: 0 },
  });
  assert.deepEqual(accounting.ascendancyRoute, {
    requiredPoints: 4,
    requiredAwardSets: 2,
    awardSets: pointModel.ascendancyTrialRules.routes.slice(0, 2),
    completionEvidence: 'not-recorded',
  });
  assert.equal(accounting.ascendancyTrialAwards, 'unknown');
});
