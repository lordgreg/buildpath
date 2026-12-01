import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import registry from '../../../docs/poe2/filter-registry.json';
import review from '../../../docs/poe2/registry-review.json';
import { POE2_TARGET } from '../games/capabilities.ts';

describe('PoE 2 development registry', () => {
  it('pins the reviewed names to the client and source reference', () => {
    expect(review.targetBuildId).toBe(POE2_TARGET.steamBuildId);
    expect(review.dataCommit).toBe(POE2_TARGET.dataCommit);
    expect(registry.meta).toEqual({
      targetBuildId: POE2_TARGET.steamBuildId,
      dataCommit: POE2_TARGET.dataCommit,
      dataExport: POE2_TARGET.dataExport,
    });
    expect(registry.classes).toEqual(review.classes.map(({ name }) => name).sort());
    expect(registry.bases).toEqual(review.bases.map(({ name }) => name).sort());
  });

  it('only carries names with an exact client probe', () => {
    for (const [condition, entries] of [
      ['Class', review.classes],
      ['BaseType', review.bases],
    ] as const) {
      for (const { name, probe } of entries) {
        const path = new URL(
          `../../../docs/poe2/filter-probes/${probe}.filter`,
          import.meta.url,
        );
        const lines = readFileSync(path, 'utf8').split('\n').map((line) => line.trim());
        expect(lines, probe).toContain(`${condition} == "${name}"`);
      }
    }
  });
});
