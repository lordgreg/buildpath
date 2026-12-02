import { beforeEach, describe, expect, it } from 'vitest';
import {
  discardLegacyClones,
  deleteGameCustomRules,
  loadGameCustomRules,
  loadCustomRules,
  loadCustomRulesWithNotices,
  saveCustomRules,
  saveGameCustomRules,
} from './storage.ts';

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

describe('custom rule storage', () => {
  it('loads a shipped selection-keyed My rules record unchanged', () => {
    data.set(
      'filterpath.custom-rules.v2',
      JSON.stringify({
        'family:bow': [
          {
            action: 'Show',
            id: 'custom-1700000000000',
            section: 'custom',
            baseTypes: ['Thicket Bow'],
            rarity: 'Rare',
          },
        ],
      }),
    );

    expect(loadCustomRules('family:bow')).toEqual([
      {
        action: 'Show',
        id: 'custom-1700000000000',
        section: 'custom',
        baseTypes: ['Thicket Bow'],
        rarity: 'Rare',
      },
    ]);
    expect(loadCustomRules('family:minion')).toEqual([]);
  });

  it('round-trips rules per key', () => {
    const rules = [{ action: 'Show' as const, id: 'custom-1', section: 'custom' as const }];
    saveCustomRules('a', rules);
    saveCustomRules('b', [{ action: 'Hide' as const }]);
    expect(loadCustomRules('a')).toEqual(rules);
    expect(loadCustomRules('b')).toHaveLength(1);
    expect(loadCustomRules('missing')).toEqual([]);
  });

  it('reports class-name migrations when loading', () => {
    saveCustomRules('a', [
      { action: 'Show', id: 'custom-1', classNames: ['Swords'] },
    ]);
    const { rules, notices } = loadCustomRulesWithNotices('a');
    expect(rules[0]?.classNames).toEqual([
      'One Hand Swords',
      'Thrusting One Hand Swords',
      'Two Hand Swords',
    ]);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toContain('"Swords" was expanded');
  });

  it('drops malformed entries and empty keys', () => {
    data.set(
      'filterpath.custom-rules.v2',
      JSON.stringify({ a: [{ action: 'Show' }, { nope: true }], b: [] }),
    );
    expect(loadCustomRules('a')).toHaveLength(1);
    saveCustomRules('a', []);
    expect(JSON.parse(data.get('filterpath.custom-rules.v2') ?? '{}')).toEqual(
      {},
    );
  });

  it('removes the whole-set clone key once and reports it', () => {
    data.set('filterpath.clones.v1', '{}');
    expect(discardLegacyClones()).toBe(true);
    expect(data.has('filterpath.clones.v1')).toBe(false);
    expect(discardLegacyClones()).toBe(false);
  });

  it('scopes identical rule keys and never migrates PoE 2 rules as PoE 1 classes', () => {
    data.set('filterpath.clones.v1', 'legacy');
    const rule = [{ action: 'Show' as const, classNames: ['Swords'] }];
    saveGameCustomRules('poe2', 'family:bow', rule);
    expect(loadGameCustomRules('poe2', 'family:bow')).toEqual(rule);
    expect(data.get('filterpath.clones.v1')).toBe('legacy');
    saveCustomRules('family:bow', [{ action: 'Hide' }]);
    expect(loadGameCustomRules('poe2', 'family:bow')).toEqual(rule);
    expect(loadCustomRules('family:bow')[0]?.action).toBe('Hide');
  });

  it('round-trips PoE 2 rule fields without applying the PoE 1 sanitizer', () => {
    const futureRules = [{ futureCondition: { tags: ['poe2-only'] }, action: 'Show' }];
    saveGameCustomRules('poe2', 'same-key', futureRules);
    expect(loadGameCustomRules('poe2', 'same-key')).toEqual(futureRules);
  });

  it('deletes only the requested opaque PoE 2 key and leaves PoE 1 untouched', () => {
    const poe1 = { 'same-key': [{ action: 'Show', id: 'poe1-rule' }] };
    const poe2 = {
      first: [{ futureCondition: { tags: ['first'] }, action: 'Show' }],
      second: [{ futureCondition: { tags: ['second'] }, action: 'CustomAction' }],
    };
    data.set('exilefoundry.custom-rules.v2', JSON.stringify(poe1));
    data.set('exilefoundry.custom-rules.v2.poe2', JSON.stringify(poe2));

    deleteGameCustomRules('poe2', 'first');

    expect(JSON.parse(data.get('exilefoundry.custom-rules.v2.poe2') ?? '{}')).toEqual({
      second: poe2.second,
    });
    expect(JSON.parse(data.get('exilefoundry.custom-rules.v2') ?? '{}')).toEqual(poe1);
    expect(loadGameCustomRules('poe2', 'first')).toEqual([]);
    expect(loadGameCustomRules('poe2', 'second')).toEqual(poe2.second);
  });

  it('recovers a malformed PoE 2 map on a valid save without inheriting keys', () => {
    data.set('exilefoundry.custom-rules.v2.poe2', 'not json');
    saveGameCustomRules('poe2', 'valid', [{ futureRule: true }]);
    expect(JSON.parse(data.get('exilefoundry.custom-rules.v2.poe2') ?? '{}')).toEqual({
      valid: [{ futureRule: true }],
    });
  });
});
