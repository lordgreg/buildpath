import { describe, expect, it } from 'vitest';
import { evaluateRules, type PreviewItem } from '../preview/match.ts';
import { compileFilter } from './generate.ts';

function mapItem(extra: Partial<PreviewItem> = {}): PreviewItem {
  return {
    id: 'strand',
    name: 'Strand Map',
    itemClass: 'Maps',
    baseType: 'Strand Map',
    rarity: 'Normal',
    itemLevel: 83,
    areaLevel: 83,
    mapTier: 16,
    ...extra,
  };
}

const NIGHTMARE: PreviewItem = {
  id: 'nightmare',
  name: 'Stained Choice',
  itemClass: 'Maps',
  baseType: 'Nightmare Map',
  rarity: 'Rare',
  itemLevel: 84,
  areaLevel: 83,
};

function rules(strictness: 'soft' | 'strict' | 'uber') {
  return compileFilter({
    selection: { mode: 'family', familyId: 'caster' },
    phase: 'endgame',
    strictness,
  }).rules;
}

describe('map tiers', () => {
  it('shows a Nightmare Map at every strictness', () => {
    for (const strictness of ['soft', 'strict', 'uber'] as const) {
      const result = evaluateRules(rules(strictness), NIGHTMARE);
      expect(result.shown, strictness).toBe(true);
      expect(result.rule?.comment, strictness).toBe('Nightmare Map');
    }
  });

  it('gives a normal tier 16 map the largest label and a red star', () => {
    const result = evaluateRules(rules('strict'), mapItem());
    expect(result.rule?.comment).toBe('Maps - tier 16+');
    expect(result.rule?.styleKind).toBe('map-t16');
    expect(result.rule?.style?.fontSize).toBe(45);
    expect(result.rule?.style?.minimapIcon).toEqual({
      size: 2,
      color: 'Red',
      shape: 'Star',
    });
    expect(result.rule?.style?.playEffect).toBeUndefined();
  });

  it('adds a red beam to rare tier 16 maps only', () => {
    const rare = evaluateRules(rules('strict'), mapItem({ rarity: 'Rare' }));
    expect(rare.rule?.comment).toBe('Maps - tier 16+ rare');
    expect(rare.rule?.style?.playEffect).toBe('Red');
    expect(rare.rule?.style?.fontSize).toBe(45);

    const normal = evaluateRules(rules('strict'), mapItem());
    expect(normal.rule?.style?.playEffect).toBeUndefined();
  });

  it('keeps tier 15 on the smaller red moon band', () => {
    const result = evaluateRules(rules('strict'), mapItem({ mapTier: 15 }));
    expect(result.rule?.comment).toBe('Maps - tier 15+');
    expect(result.rule?.style?.fontSize).toBe(40);
    expect(result.rule?.style?.minimapIcon).toEqual({
      size: 1,
      color: 'Red',
      shape: 'Moon',
    });
  });
});
