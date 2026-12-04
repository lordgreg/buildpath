import { describe, expect, it } from 'vitest';
import { POE2_SCOPE_OBLIGATIONS } from './scope-obligations.ts';

describe('PoE 2 0.5.0 scope obligations', () => {
  it('defines version-bound policy landmarks without asserting game evidence', () => {
    expect(POE2_SCOPE_OBLIGATIONS).toMatchObject({
      version: 1,
      game: 'poe2',
      dataVersion: '0.5.0',
    });

    expect(Object.keys(POE2_SCOPE_OBLIGATIONS.scopes).sort()).toEqual([
      'campaign',
      'campaign-to-endgame',
      'endgame',
      'single-state',
    ]);

    for (const obligations of Object.values(POE2_SCOPE_OBLIGATIONS.scopes)) {
      expect(obligations!.length).toBeGreaterThan(0);
      expect(new Set(obligations!.map(({ key }) => key)).size).toBe(obligations!.length);
      for (const obligation of obligations!) {
        expect(obligation.required).toBe(true);
        expect(obligation.source).toContain('PROGRESSION-DESIGN-229.md');
      }
    }
  });

  it('requires explicit campaign, handoff and endgame coverage for a combined guide', () => {
    expect(POE2_SCOPE_OBLIGATIONS.scopes['campaign-to-endgame']!.map(({ key }) => key)).toEqual([
      'campaign-entry',
      'campaign-endpoint',
      'campaign-endgame-handoff',
      'endgame-entry',
      'endgame-endpoint',
    ]);
  });
});
