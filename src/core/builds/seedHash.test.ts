import { describe, expect, it } from 'vitest';
import { legacyMechanicsOf, mechanicsOf } from './seedHash.ts';

/** A seed with the key order the compiler sees. */
function seed(ratings: Record<string, unknown> = { tankiness: 7, singleTarget: 8, clear: 6, cost: 8 }) {
  return {
    schemaVersion: 1,
    id: 'sample-build',
    name: 'Sample Build',
    ratings,
    guide: { summary: { text: 'prose' } },
    season: 'covens',
    changelog: [{ season: 'covens', date: '2026-11-01', notes: ['first'] }],
    stepPlan: 'caster',
    leveling: { swaps: [{ gem: 'Frostblink', fromLevel: 4 }], brackets: [{ until: 100, skills: ['Arc'] }] },
    gearProfile: 'caster',
  };
}

describe('mechanics hash input', () => {
  it('leaves every editorial field, including ratings and their evidence, out', () => {
    const mechanics = mechanicsOf({
      ...seed(),
      ratingEvidence: { clear: { status: 'REVIEWED' } },
    });
    for (const key of [
      'guide',
      'season',
      'changelog',
      'stepPlan',
      'ratings',
      'ratingEvidence',
    ]) {
      expect(mechanics, key).not.toHaveProperty(key);
    }
    expect(mechanics.leveling).not.toHaveProperty('swaps');
  });

  it('does not move when only a rating or its evidence changes', () => {
    const before = mechanicsOf(seed());
    const after = mechanicsOf({
      ...seed({ tankiness: 9, singleTarget: 9, clear: 9, cost: 9, leveling: 8 }),
      ratingEvidence: {
        clear: {
          status: 'REVIEWED',
          rationale: 'a new review',
          facts: ['gates.maps-red.metrics.ehp'],
        },
      },
    });
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  });

  it('still moves when a mechanics field changes', () => {
    const before = mechanicsOf(seed());
    const after = mechanicsOf({
      ...seed(),
      leveling: { brackets: [{ until: 100, skills: ['Spark'] }] },
    });
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  });

  it('reproduces the pre-schema hash input with the published ratings', () => {
    const published = { tankiness: 7, singleTarget: 8, clear: 6, cost: 8 };
    const legacy = legacyMechanicsOf(seed(), published);
    // Same key order the old destructuring produced: ratings stay in the seed's
    // position, and the guide/season/changelog/stepPlan/wickerman fields leave.
    expect(Object.keys(legacy)).toEqual([
      'schemaVersion',
      'id',
      'name',
      'ratings',
      'leveling',
      'gearProfile',
    ]);
    expect(legacy.ratings).toEqual(published);
    expect(legacy).not.toHaveProperty('ratingEvidence');
    expect((legacy.leveling as Record<string, unknown>).swaps).toBeUndefined();
  });

  it('reproduces the old empty leveling key a steps seed was hashed with', () => {
    const stepsSeed = seed();
    delete (stepsSeed as Record<string, unknown>).leveling;
    const legacy = legacyMechanicsOf(stepsSeed, { tankiness: 7, singleTarget: 8, clear: 6, cost: 8 });
    expect(Object.keys(legacy).at(-1)).toBe('leveling');
    expect(legacy.leveling).toEqual({});
  });

  it('lets a rating edit keep the published legacy hash', () => {
    // The hash the old compiler published used the ratings in the seed. A
    // rating-only edit reproduces it from the *previous* published ratings, so
    // the gates survive the schema change.
    const published = { tankiness: 7, singleTarget: 8, clear: 6, cost: 8 };
    const editedSeed = seed({ tankiness: 9, singleTarget: 9, clear: 9, cost: 9 });
    legacyMechanicsOf(editedSeed, published);
    const asPublished = legacyMechanicsOf(seed(published), published);
    expect(JSON.stringify(legacyMechanicsOf(editedSeed, published))).toBe(
      JSON.stringify(asPublished),
    );
  });
});