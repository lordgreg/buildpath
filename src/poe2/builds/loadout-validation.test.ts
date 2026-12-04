import { describe, expect, it } from 'vitest';
import { isValidPoe2Loadout } from './loadout-validation.ts';
import draft from './seeds/spark-sorceress-chronomancer-draft.json';

describe('PoE 2 transition schema compatibility', () => {
  it('continues to accept the legacy draft without authored transitions', () => {
    expect(isValidPoe2Loadout({ ...draft, lifecycle: 'draft' })).toBe(true);
  });

  it('rejects authored transitions with no endpoint state', () => {
    const seed = {
      ...draft,
      lifecycle: 'draft',
      scope: 'single-state',
      acquisitionMode: 'league-start',
      transitions: [{
        id: 'route',
        from: 'campaign-level-42',
        to: 'campaign-level-42',
        required: true,
        actions: [{
          id: 'change',
          changes: ['gear'],
          preconditions: [],
          postconditions: [],
          evidence: 'supported',
          availability: {
            classification: 'A',
            source: 'review',
            gameVersion: '0.5.0',
            mode: 'league-start',
            claim: 'claim',
            prerequisites: [],
          },
          atomicity: 'playable',
        }],
      }],
    };
    expect(isValidPoe2Loadout(seed)).toBe(false);
  });
});
