import { describe, expect, it } from 'vitest';
import registry from '../../../../docs/poe2/filter-registry.json';
import catalogue from '../../../generated/poe2/presets.json';
import { buildPoe2Preset, type Poe2PresetProfile } from './presets.ts';

const selections: Poe2PresetProfile[] = [
  { mode: 'from-scratch' },
  ...catalogue.families.map(({ id }) => ({ mode: 'family' as const, familyId: id })),
  ...catalogue.ascendancies.map(({ id }) => ({ mode: 'ascendancy' as const, ascendancyId: id })),
];

describe('PoE 2 starter preset rule composition', () => {
  it('keeps valuable and unlisted items visible at every supported setting', () => {
    for (const selection of selections) {
      const variants = new Set<string>();
      for (const phase of ['leveling', 'endgame'] as const) {
        for (const strictness of ['soft', 'strict', 'uber'] as const) {
          const rules = buildPoe2Preset({ ...selection, phase, strictness }).rules;
          expect(rules.at(-1)).toEqual({ action: 'Show', conditions: [], styles: [] });
          const specific = rules.slice(0, -1);
          expect(specific.every((rule) => rule.action === 'Show' && rule.conditions.length === 1)).toBe(true);

          const bases = specific.flatMap(({ conditions: [condition] }) =>
            condition.condition === 'BaseType' ? [condition.value] : [],
          );
          const classes = specific.flatMap(({ conditions: [condition] }) =>
            condition.condition === 'Class' ? [condition.value] : [],
          );
          expect(new Set(bases)).toEqual(new Set(registry.bases));
          expect(classes.every((name) => registry.classes.includes(name))).toBe(true);
          expect(classes).toEqual(expect.arrayContaining([
            'Stackable Currency', 'Uncut Skill Gems', 'Uncut Support Gems',
            'Uncut Spirit Gems', 'Quest Items', 'Augment', 'Waystones',
          ]));
          expect(specific.findIndex(({ conditions: [condition] }) => condition.value === 'Divine Orb'))
            .toBeLessThan(specific.findIndex(({ conditions: [condition] }) => condition.value === 'Stackable Currency'));
          variants.add(JSON.stringify(rules));
        }
      }
      expect(variants.size).toBe(6);
    }
  });

  it('uses the selected family for gear focus instead of guessing', () => {
    const settings = { phase: 'leveling', strictness: 'soft' } as const;
    const amazon = buildPoe2Preset({ ...settings, mode: 'ascendancy', ascendancyId: 'amazon' });
    const spears = buildPoe2Preset({ ...settings, mode: 'family', familyId: 'spear-shield' });
    expect(amazon).toEqual(spears);
    expect(spears.rules.flatMap(({ conditions }) => conditions.map(({ value }) => value)))
      .toEqual(expect.arrayContaining(['Spears', 'Bucklers', 'Shields']));
    expect(() => buildPoe2Preset({ ...settings, mode: 'family', familyId: 'unknown' }))
      .toThrow('Unknown PoE 2 preset family');
    expect(() => buildPoe2Preset({ ...settings, mode: 'ascendancy', ascendancyId: 'unknown' }))
      .toThrow('Unknown PoE 2 ascendancy');
  });
});
