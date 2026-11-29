import { describe, expect, it } from 'vitest';
import { evaluateRules, type PreviewItem } from '../preview/match.ts';
import { compileFilter } from './generate.ts';
import { STRICTNESS_ORDER } from './presets.ts';

const EMBERS = [
  'Exceptional Eldritch Ember',
  'Grand Eldritch Ember',
  'Greater Eldritch Ember',
  'Lesser Eldritch Ember',
];

const ICHORS = [
  'Exceptional Eldritch Ichor',
  'Grand Eldritch Ichor',
  'Greater Eldritch Ichor',
  'Lesser Eldritch Ichor',
];

function currency(baseType: string): PreviewItem {
  return {
    id: baseType,
    name: baseType,
    itemClass: 'Stackable Currency',
    baseType,
    rarity: 'Currency',
    itemLevel: 1,
    stackSize: 1,
  };
}

function rules(strictness: (typeof STRICTNESS_ORDER)[number]) {
  return compileFilter({
    selection: { mode: 'family', familyId: 'caster' },
    phase: 'endgame',
    strictness,
  }).rules;
}

describe('eldritch currency', () => {
  it('shows every ember and ichor at every strictness', () => {
    for (const strictness of STRICTNESS_ORDER) {
      const compiled = rules(strictness);
      for (const base of [...EMBERS, ...ICHORS]) {
        const result = evaluateRules(compiled, currency(base));
        expect(result.shown, `${strictness} ${base}`).toBe(true);
      }
    }
  });

  it('gives embers an orange diamond and ichors a cyan diamond', () => {
    const compiled = rules('uber');
    const ember = compiled.find((rule) => rule.comment === 'Eldritch Embers');
    const ichor = compiled.find((rule) => rule.comment === 'Eldritch Ichors');

    expect(ember?.baseTypes).toEqual(EMBERS);
    expect(ember?.styleKind).toBe('currency-mid');
    expect(ember?.style?.minimapIcon).toEqual({
      size: 1,
      color: 'Orange',
      shape: 'Diamond',
    });
    expect(ember?.style?.alertSound).toBeUndefined();

    expect(ichor?.baseTypes).toEqual(ICHORS);
    expect(ichor?.styleKind).toBe('currency-mid');
    expect(ichor?.style?.minimapIcon).toEqual({
      size: 1,
      color: 'Cyan',
      shape: 'Diamond',
    });
    expect(ichor?.style?.alertSound).toBeUndefined();
  });
});
