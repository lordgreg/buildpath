import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  medalFor,
  ratingSummaryOf,
  type BuildRatingEvidence,
  type RatingEvidenceInput,
} from './ratings.ts';
import {
  ratingClaimHash,
  ratingFactsHash,
} from './ratingEvidence.ts';
import { getGuidePath } from './guide.ts';
import { catalogueVersionFor } from './catalogueDigest.ts';
// @ts-expect-error -- the build-pipeline helper is plain ESM without a declaration file.
import { buildCatalogueIndex } from '../../../scripts/builds/index.mjs';
import type { Build, BuildIndexEntry } from './types.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const buildsDir = resolve(root, 'src/generated/builds');

function compiledBuilds(): Build[] {
  return readdirSync(buildsDir)
    .filter(
      (name) =>
        name.endsWith('.json') &&
        !['index.json', 'calibration.json', 'pob-links.json'].includes(name),
    )
    .sort()
    .map((name) => JSON.parse(readFileSync(join(buildsDir, name), 'utf8')) as Build);
}

function committedIndex(): { version: string; builds: BuildIndexEntry[] } {
  return JSON.parse(readFileSync(join(buildsDir, 'index.json'), 'utf8')) as {
    version: string;
    builds: BuildIndexEntry[];
  };
}

/** Reconstruct the authored record from the resolved one for digest checks. */
function inputOf(record: BuildRatingEvidence[keyof BuildRatingEvidence]): RatingEvidenceInput {
  return {
    status: record.status,
    confidence: record.confidence ?? undefined,
    rationale: record.rationale ?? undefined,
    evidence: record.evidence,
    limitations: record.limitations,
    facts: record.facts,
    comparator: record.comparator ?? undefined,
    gap: record.gap ?? undefined,
    signed: record.signed ?? undefined,
  };
}

describe('compiled rating records', () => {
  const builds = compiledBuilds();
  const index = committedIndex();
  const byId = new Map(builds.map((build) => [build.id, build]));

  it('resolves every axis for every build, matching the canonical numbers', () => {
    expect(builds.length).toBeGreaterThan(0);
    for (const build of builds) {
      const evidence = build.ratingEvidence;
      expect(evidence, `${build.id} has no ratingEvidence`).toBeDefined();
      for (const axis of ['tankiness', 'singleTarget', 'clear', 'cost'] as const) {
        expect(evidence![axis].axis).toBe(axis);
        expect(evidence![axis].value, `${build.id}/${axis}`).toBe(build.ratings![axis]);
      }
      expect(evidence!.leveling.axis).toBe('leveling');
      expect(evidence!.leveling.value).toBe(build.ratings!.leveling ?? null);
    }
  });

  it('labels a number with no record as legacy and provisional, not as a review', () => {
    for (const build of builds) {
      for (const record of Object.values(build.ratingEvidence!)) {
        if (!record.legacy) continue;
        expect(record.status, `${build.id}/${record.axis}`).toBe('UNMEASURED');
        expect(record.provisional, `${build.id}/${record.axis}`).toBe(true);
        expect(record.rationale, `${build.id}/${record.axis}`).toBeNull();
        expect(record.confidence, `${build.id}/${record.axis}`).toBeNull();
        expect(record.signOff, `${build.id}/${record.axis}`).toBe('missing');
      }
    }
  });

  it('binds a scalar measured fact to every axis that has one', () => {
    // A re-measurement only marks a claim stale when the claim cites the
    // measured value. Cost has no scalar game fact (uniques.core is an array),
    // so its record stays empty and documents the gap in the seed.
    const mapped = {
      tankiness: [
        'gates.endgame-pinnacle.metrics.ehp',
        'gates.endgame-pinnacle.metrics.maxHit',
        'gates.endgame-pinnacle.metrics.chaosResist',
      ],
      singleTarget: ['gates.endgame-pinnacle.metrics.dps'],
      clear: ['gates.maps-red.metrics.dps'],
      leveling: [
        'gates.leveling-28-38.metrics.manaUnreserved',
        'gates.leveling-38-68.metrics.manaUnreserved',
        'gates.leveling-28-38.metrics.dps',
      ],
    } as const;
    for (const build of builds) {
      for (const axis of ['tankiness', 'singleTarget', 'clear', 'leveling'] as const) {
        const record = build.ratingEvidence![axis];
        if (record.status === 'UNMEASURED') continue;
        const available = mapped[axis].filter(
          (path) => getGuidePath(build, path) !== undefined,
        );
        expect(record.facts.length, `${build.id}/${axis}`).toBeGreaterThan(0);
        for (const path of available) {
          expect(record.facts, `${build.id}/${axis}`).toContain(path);
        }
        for (const path of record.facts) {
          const value = getGuidePath(build, path);
          expect(value, `${build.id}/${axis} ${path}`).toBeDefined();
          expect(value, `${build.id}/${axis} ${path}`).not.toBeNull();
          expect(typeof value, `${build.id}/${axis} ${path}`).not.toBe('object');
        }
        expect(record.factsHash, `${build.id}/${axis}`).toBe(
          ratingFactsHash(build, record.facts),
        );
      }
      expect(build.ratingEvidence!.cost.facts, `${build.id}/cost`).toEqual([]);
    }
  });

  it('keeps every signature bound to its claim and its declared facts', () => {
    for (const build of builds) {
      for (const record of Object.values(build.ratingEvidence!)) {
        if (!record.signed) continue;
        const input = inputOf(record);
        expect(record.claimHash, `${build.id}/${record.axis}`).toBe(
          ratingClaimHash(record.axis, record.value, input),
        );
        expect(record.factsHash, `${build.id}/${record.axis}`).toBe(
          record.facts.length ? ratingFactsHash(build, record.facts) : null,
        );
        expect(record.signOff, `${build.id}/${record.axis}`).toBe('signed');
      }
    }
  });

  it('carries the same per-axis status to the catalogue index', () => {
    expect(index.builds).toHaveLength(builds.length);
    for (const entry of index.builds) {
      const build = byId.get(entry.id)!;
      expect(entry.ratingSummary, entry.id).toEqual(ratingSummaryOf(build.ratingEvidence!));
      expect(entry.ratings, entry.id).toEqual(build.ratings);
      expect(entry.medal, entry.id).toBe(medalFor(build.ratings!));
    }
  });

  it('keeps the catalogue version sensitive to editorial changes', () => {
    const entries = index.builds.map((entry) => ({
      id: entry.id,
      seedHash: entry.seedHash,
      editorialHash: entry.editorialHash!,
    }));
    expect(entries.every((entry) => /^[0-9a-f]{16}$/.test(entry.editorialHash))).toBe(true);
    expect(index.version).toBe(catalogueVersionFor(entries));
    // A rating change moves only the editorial digest, which the version
    // consumes; the mechanics hash stays put.
    expect(catalogueVersionFor(entries.map((entry, position) =>
      position === 0 ? { ...entry, editorialHash: '0000000000000000' } : entry,
    ))).not.toBe(index.version);
  });

  it('never advertises an unsupported legacy high single target as a Boss killer', () => {
    for (const entry of index.builds) {
      const record = byId.get(entry.id)!.ratingEvidence!.singleTarget;
      const advertised = (entry.chips ?? []).some((chip) => chip.label === 'Boss killer');
      expect(advertised, entry.id).toBe(
        record.signOff === 'signed' &&
          !record.provisional &&
          (record.status === 'REVIEWED' || record.status === 'VERIFIED') &&
          (record.value ?? 0) >= 9,
      );
    }
  });

  it('rebuilds the committed index byte-for-byte from the details', () => {
    // The verify path uses this same builder to refresh the index after it
    // rewrites measurements. If a summary, medal, chip or version drifts, the
    // rebuilt file differs from what the compiler committed.
    const rebuilt = buildCatalogueIndex(builds);
    const committed = readFileSync(join(buildsDir, 'index.json'), 'utf8');
    expect(`${JSON.stringify(rebuilt, null, 2)}\n`).toBe(committed);
  });
});