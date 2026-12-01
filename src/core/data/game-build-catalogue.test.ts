import { describe, expect, it } from 'vitest';
import patchFacts from '../../generated/patch-facts.json';
import { getBuildEntry } from '../../meta/builds.ts';
import { getGameBuildCatalogue } from './game-build-catalogue.ts';

describe('game-scoped build catalogue', () => {
  it('serves the existing PoE 1 catalogue and its pinned PoB patch identity', () => {
    const catalogue = getGameBuildCatalogue('poe1');

    expect(catalogue.gameId).toBe('poe1');
    expect(catalogue.patch).toBe(patchFacts.patch);
    expect(catalogue.patchHash).toBe(patchFacts.patchHash);
    expect(catalogue.patch).toBe('3.30.0');
    expect(catalogue.patchHash).toMatch(/^[a-f0-9]+$/);
    expect(catalogue.builds).toContain(getBuildEntry(catalogue.builds[0]!.id));
    expect(getBuildEntry(catalogue.builds[0]!.id)).toBe(catalogue.builds[0]);
  });

  it('does not fall back to the PoE 1 catalogue for PoE 2', () => {
    expect(() => getGameBuildCatalogue('poe2')).toThrow(
      'Build catalogue is not available for "poe2"',
    );
  });
});
