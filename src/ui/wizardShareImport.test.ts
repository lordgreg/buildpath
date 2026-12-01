import { describe, expect, it, vi } from 'vitest';
import type { Rule } from '../core/filter/types.ts';
import { shapeRules } from '../core/rules/sanitize.ts';
import { decodeShare } from '../core/share/codec.ts';
import { chooseImportedRules } from './wizardShareImport.ts';

const existing: Rule[] = [{ action: 'Show', baseTypes: ['Leather Belt'] }];
const imported: Rule[] = [{ action: 'Hide', baseTypes: ['Iron Hat'] }];

describe('choosing My rules for a share import', () => {
  it.each([
    ['missing', {}],
    ['empty', { customRules: [] }],
    ['fully rejected', { customRules: ['bad rule', null] }],
  ])('keeps saved rules when the incoming rules are %s', async (_label, fields) => {
    const json = JSON.stringify({ v: 1, state: { mode: 'scratch' }, ...fields });
    const code = `r1.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    const payload = await decodeShare(code);
    const { rules } = shapeRules(payload.customRules ?? payload.rules ?? []);
    const confirm = vi.fn(() => true);

    expect(rules).toEqual([]);
    expect(chooseImportedRules(rules, existing, confirm)).toBe(existing);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('only replaces saved rules after explicit confirmation', () => {
    const reject = vi.fn(() => false);
    const confirm = vi.fn(() => true);
    expect(chooseImportedRules(imported, existing, reject)).toBe(existing);
    expect(chooseImportedRules(imported, existing, confirm)).toBe(imported);
    expect(reject).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledOnce();
  });

  it('uses incoming rules without confirmation when nothing is saved', () => {
    const confirm = vi.fn(() => false);
    expect(chooseImportedRules(imported, [], confirm)).toBe(imported);
    expect(confirm).not.toHaveBeenCalled();
  });
});
