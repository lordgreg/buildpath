import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { resolveRatingRecords } from './ratingEvidence.ts';
import type { RatingEvidenceInput } from './ratings.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedsDir = resolve(root, 'src/builds');
const buildsDir = resolve(root, 'src/generated/builds');

/**
 * The exact pre-migration baseline, pinned as literals. This is deliberately an
 * inline map rather than "whatever the seeds say now": a silent edit to the
 * manifest, or a new build inheriting a numeric-only rating, must fail here.
 * New builds are not entries in this file; they move forward by authoring
 * evidence, not by extending the legacy baseline.
 */
const BASELINE = {
  'absolution-guardian': { tankiness: 7, singleTarget: 8, clear: 6, cost: 8 },
  'animate-weapon-necromancer': { tankiness: 5, singleTarget: 9, clear: 6, cost: 8 },
  'arc-elementalist': { tankiness: 10, singleTarget: 10, clear: 9, cost: 9 },
  'arc-totem-hierophant': { tankiness: 10, singleTarget: 8, clear: 8, cost: 9 },
  'boneshatter-juggernaut': { tankiness: 10, singleTarget: 10, clear: 9, cost: 9 },
  'crushing-fist-gladiator': { tankiness: 10, singleTarget: 8, clear: 6, cost: 9 },
  'cyclone-juggernaut': { tankiness: 8, singleTarget: 9, clear: 8, cost: 8 },
  'essence-drain-occultist': { tankiness: 5, singleTarget: 6, clear: 7, cost: 8 },
  'flicker-strike-slayer': { tankiness: 5, singleTarget: 7, clear: 9, cost: 7 },
  'ice-nova-elementalist': { tankiness: 5, singleTarget: 7, clear: 8, cost: 6 },
  'ice-shot-deadeye': { tankiness: 4, singleTarget: 7, clear: 10, cost: 7 },
  'lightning-arrow-deadeye': { tankiness: 4, singleTarget: 7, clear: 10, cost: 8 },
  'meta-animate-weapon-ranged-arms-necromancer': { tankiness: 9, singleTarget: 9, clear: 7, cost: 4 },
  'meta-cyclone-of-tumult-slayer': { tankiness: 8, singleTarget: 9, clear: 8, cost: 4 },
  'meta-storm-burst-repulsion-hierophant': { tankiness: 8, singleTarget: 9, clear: 7, cost: 4 },
  'penance-brand-elementalist': { tankiness: 5, singleTarget: 8, clear: 7, cost: 7 },
  'poison-ranged-animate-weapon-necromancer': { tankiness: 6, singleTarget: 8, clear: 7, cost: 8 },
  'righteous-fire-chieftain': { tankiness: 9, singleTarget: 7, clear: 7, cost: 9 },
  'skeletons-of-mages-necromancer': { tankiness: 7, singleTarget: 8, clear: 9, cost: 8 },
  'smite-divine-judgement-inquisitor': { tankiness: 7, singleTarget: 8, clear: 7, cost: 7 },
  'spectre-necromancer': { tankiness: 6, singleTarget: 6, clear: 5, cost: 9 },
  'summon-golem-elementalist': { tankiness: 6, singleTarget: 6, clear: 5, cost: 9 },
  'summon-raging-spirit-necromancer': { tankiness: 5, singleTarget: 8, clear: 6, cost: 9 },
  'summon-skeletons-necromancer': { tankiness: 5, singleTarget: 9, clear: 5, cost: 9 },
  'winter-orb-elementalist': { tankiness: 5, singleTarget: 7, clear: 8, cost: 7 },
} as const;

const manifest = parse(
  readFileSync(resolve(seedsDir, 'config/rating-legacy.yaml'), 'utf8'),
).builds as Record<string, Record<string, number>>;

function compiledFiles() {
  return readdirSync(buildsDir)
    .filter(
      (name) =>
        name.endsWith('.json') &&
        !['index.json', 'calibration.json', 'pob-links.json'].includes(name),
    )
    .sort()
    .map((name) => JSON.parse(readFileSync(resolve(buildsDir, name), 'utf8')));
}

function resolveNew(
  id: string,
  values: { tankiness: number; singleTarget: number; clear: number; cost: number },
  evidence: Record<string, RatingEvidenceInput>,
) {
  return resolveRatingRecords({
    id,
    ratings: { ...values, leveling: null },
    evidence,
    legacyRatings: undefined,
    build: { gates: { 'maps-red': { metrics: { ehp: 1 } } } },
  });
}

describe('pre-migration rating manifest', () => {
  it('is the exact immutable baseline, including the known totem single target', () => {
    expect(manifest).toEqual(BASELINE);
    expect(manifest['meta-storm-burst-repulsion-hierophant']).toEqual({
      tankiness: 8,
      singleTarget: 9,
      clear: 7,
      cost: 4,
    });
    for (const [id, ratings] of Object.entries(manifest)) {
      expect(Object.keys(ratings).sort(), id).toEqual([
        'clear',
        'cost',
        'singleTarget',
        'tankiness',
      ]);
      for (const value of Object.values(ratings)) {
        expect(Number.isInteger(value), id).toBe(true);
        expect(value, id).toBeGreaterThanOrEqual(1);
        expect(value, id).toBeLessThanOrEqual(10);
      }
    }
  });

  it('does not grow when new catalogue builds appear', () => {
    const compiled = compiledFiles();
    const baselineIds = Object.keys(BASELINE).sort();
    expect(Object.keys(manifest).sort()).toEqual(baselineIds);
    for (const build of compiled) {
      if (baselineIds.includes(build.id)) continue;
      // A new build is allowed; it simply has no legacy entitlement.
      expect(manifest[build.id], build.id).toBeUndefined();
    }
  });

  it('agrees with every existing record still labelled legacy', () => {
    for (const build of compiledFiles()) {
      for (const record of Object.values(build.ratingEvidence ?? {}) as {
        axis: string;
        value: number | null;
        legacy: boolean;
      }[]) {
        if (!record.legacy) continue;
        expect(
          (BASELINE as Record<string, Record<string, number>>)[build.id]?.[record.axis],
          `${build.id}/${record.axis}`,
        ).toBe(record.value);
      }
    }
  });

  it('lets a genuinely new build with authored evidence pass without masquerading as legacy', () => {
    const result = resolveNew(
      'new-authored-build',
      { tankiness: 8, singleTarget: 9, clear: 8, cost: 7 },
      {
        tankiness: {
          status: 'ESTIMATED',
          confidence: 'medium',
          rationale: 'A new build must author evidence on every numeric axis it publishes.',
          evidence: ['Mechanic and checkpoint analysis at the advertised stage.'],
          limitations: ['No representative gameplay observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
        },
        singleTarget: {
          status: 'REVIEWED',
          confidence: 'medium',
          rationale: 'A complete high-score review that is still waiting for a signature.',
          evidence: ['Scoped mechanic and PoB checkpoint analysis at the advertised stage.'],
          limitations: ['No representative gameplay observation yet.'],
          facts: ['gates.maps-red.metrics.ehp'],
          comparator: {
            stage: 'red maps at the advertised budget, same content and configuration.',
            comparison: 'the comparison build loses more damage while repositioning.',
          },
        },
        clear: {
          status: 'ESTIMATED',
          confidence: 'medium',
          rationale: 'A new build must author evidence on every numeric axis it publishes.',
          evidence: ['Mechanic and checkpoint analysis at the advertised stage.'],
          limitations: ['No representative gameplay observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
        },
        cost: {
          status: 'ESTIMATED',
          confidence: 'medium',
          rationale: 'A new build must author evidence on every numeric axis it publishes.',
          evidence: ['Mechanic and checkpoint analysis at the advertised stage.'],
          limitations: ['No representative gameplay observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
        },
      },
    );
    expect(result.errors).toEqual([]);
    for (const axis of ['tankiness', 'singleTarget', 'clear', 'cost'] as const) {
      expect(result.records[axis].legacy, axis).toBe(false);
    }
  });

  it('refuses a new build numeric-only score or an UNMEASURED new score', () => {
    const numericOnly = resolveNew('new-numeric-build', {
      tankiness: 8,
      singleTarget: 9,
      clear: 8,
      cost: 7,
    }, {});
    expect(numericOnly.errors.join('\n')).toContain("is not new-numeric-build's pre-migration value");

    const unmeasured = resolveNew('new-unmeasured-build', {
      tankiness: 8,
      singleTarget: 9,
      clear: 8,
      cost: 7,
    }, {
      singleTarget: {
        status: 'UNMEASURED',
        gap: 'A new build cannot inherit a high score from an unmeasured record.',
      },
    });
    expect(unmeasured.errors.join('\n')).toContain(
      'an UNMEASURED axis may keep only its pre-migration value',
    );
    expect(unmeasured.records.singleTarget.legacy).toBe(false);
  });
});