import { describe, expect, it } from 'vitest';
import { compileFilter } from './generate.ts';

const rules = compileFilter({
  selection: { mode: 'family', familyId: 'caster' },
  phase: 'endgame',
  strictness: 'uber',
}).rules;

function rule(comment: string) {
  return rules.find((entry) => entry.comment === comment);
}

describe('signature currency', () => {
  it('gives Mirror a deep pink label with white text', () => {
    const mirror = rule('Mirror of Kalandra - alert');
    expect(mirror?.styleKind).toBe('chase');
    expect(mirror?.style?.backgroundColor).toEqual([138, 10, 74, 255]);
    expect(mirror?.style?.textColor).toEqual([255, 255, 255, 255]);
    expect(mirror?.style?.borderColor).toEqual([255, 110, 199, 255]);
    expect(mirror?.style?.playEffect).toBe('Pink');
  });

  it('gives Divine its own bright label and yellow beam', () => {
    const divine = rule('Divine Orb - alert');
    expect(divine?.styleKind).toBe('divine');
    expect(divine?.style?.backgroundColor).toEqual([224, 180, 60, 255]);
    expect(divine?.style?.textColor).toEqual([26, 18, 0, 255]);
    expect(divine?.style?.borderColor).toEqual([26, 18, 0, 255]);
    expect(divine?.style?.playEffect).toBe('Yellow');
    expect(divine?.style?.minimapIcon).toEqual({
      size: 2,
      color: 'Yellow',
      shape: 'Star',
    });
  });

  it('keeps the other tier-1 orbs on the darker shared label', () => {
    const exalted = rule('Exalted Orb - alert');
    expect(exalted?.styleKind).toBe('currency-top');
    expect(exalted?.style?.backgroundColor).toEqual([58, 38, 0, 255]);
    expect(exalted?.style?.textColor).toEqual([217, 178, 106, 255]);
    expect(exalted?.style?.playEffect).toBeUndefined();
  });
});
