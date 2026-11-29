import { describe, expect, it, vi } from 'vitest';

/**
 * The economy snapshot can list a base the game stores with a non-ASCII
 * character (`Maelström Staff` is in the base registry). A filter is ASCII, so
 * that name cannot be written; the rule it belongs to must still be.
 */
vi.mock('../../data/economy.ts', () => ({
  ECONOMY_TIERS: {
    currency: {},
    fragment: {},
    divination: {},
    uniqueBase: {
      'Maelström Staff': 1,
      'Leather Belt': 1,
      'Hubris Circlet': 2,
      'Maelström Buckler': 3,
      'Citadel Bow': 3,
    },
  },
}));

const { uniqueRules } = await import('./uniques.ts');

const preset = { uniques: { maxVisibleTier: 1 } } as never;

function rule(comment: string) {
  const found = uniqueRules(preset).find((entry) => entry.comment === comment);
  if (!found) throw new Error(`no rule named "${comment}"`);
  return found;
}

describe('uniqueRules', () => {
  it('keeps the high-value rule when one base is not writable', () => {
    const high = rule('Uniques - high-value bases');
    expect(high.baseTypes).toEqual(['Leather Belt']);
    expect(high.rarity).toBe('Unique');
  });

  it('drops the unwritable base from the low-tier hide too', () => {
    const low = rule('Uniques - low tier bases');
    expect(low.baseTypes).toEqual(['Citadel Bow', 'Hubris Circlet']);
  });
});
