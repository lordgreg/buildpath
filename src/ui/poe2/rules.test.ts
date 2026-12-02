import { beforeEach, describe, expect, it } from 'vitest';
import { loadCustomRules, saveCustomRules } from '../rules/storage.ts';
import { poe2SelectionKey, type Poe2CandidateState } from './candidateState.ts';
import { clearPoe2Rules, loadPoe2Rules, savePoe2Rules } from './rules.ts';

function installStorage(): Map<string, string> {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
}

let data: Map<string, string>;

beforeEach(() => {
  data = installStorage();
});

const crossbow: Poe2CandidateState = {
  mode: 'family',
  familyId: 'crossbow',
  phase: 'endgame',
  strictness: 'strict',
};

describe('PoE 2 My rules', () => {
  it('round-trips opaque rules under the game-scoped selection key', () => {
    const rules = [{ futureCondition: { nested: ['poe2'] }, action: 'Show' }];
    expect(savePoe2Rules(crossbow, rules)).toEqual({ ok: true });
    expect(loadPoe2Rules(crossbow)).toEqual({ rules, notices: [] });
    expect(
      JSON.parse(data.get('filterpath.custom-rules.v2.poe2') ?? '{}'),
    ).toEqual({ [poe2SelectionKey(crossbow)]: rules });
    expect(data.has('filterpath.custom-rules.v2')).toBe(false);
  });

  it('keeps PoE 1 rules separate even for the same human-readable selection', () => {
    saveCustomRules(poe2SelectionKey(crossbow), [
      { action: 'Show', id: 'poe1-rule' },
    ]);
    savePoe2Rules(crossbow, [{ id: 'poe2-rule', action: 'Hide' }]);
    expect(loadPoe2Rules(crossbow).rules).toEqual([
      { id: 'poe2-rule', action: 'Hide' },
    ]);
    expect(loadCustomRules(poe2SelectionKey(crossbow))).toEqual([
      { action: 'Show', id: 'poe1-rule' },
    ]);
  });

  it('rejects non-JSON rules without overwriting the stored record', () => {
    const rules = [{ futureRule: true }];
    savePoe2Rules(crossbow, rules);
    const result = savePoe2Rules(crossbow, [
      { futureRule: undefined } as unknown as Record<string, unknown>,
    ]);
    expect(result.ok).toBe(false);
    expect(loadPoe2Rules(crossbow).rules).toEqual(rules);
  });

  it('reports malformed stored rules and leaves them untouched', () => {
    const key = poe2SelectionKey(crossbow);
    data.set(
      'filterpath.custom-rules.v2.poe2',
      JSON.stringify({ [key]: [null] }),
    );
    const loaded = loadPoe2Rules(crossbow);
    expect(loaded.rules).toEqual([]);
    expect(loaded.notices[0]).toContain('could not be read safely');
    expect(data.get('filterpath.custom-rules.v2.poe2')).toContain(key);
  });

  it('clears only the current selection and does not touch PoE 1', () => {
    savePoe2Rules(crossbow, [{ id: 'a', action: 'Show' }]);
    savePoe2Rules(
      { mode: 'from-scratch', phase: 'leveling', strictness: 'soft' },
      [{ id: 'b', action: 'Hide' }],
    );
    saveCustomRules('same', [{ action: 'Show', id: 'poe1' }]);

    clearPoe2Rules(crossbow);
    expect(loadPoe2Rules(crossbow).rules).toEqual([]);
    expect(
      loadPoe2Rules({ mode: 'from-scratch', phase: 'leveling', strictness: 'soft' })
        .rules,
    ).toHaveLength(1);
    expect(loadCustomRules('same')).toHaveLength(1);
  });
});
