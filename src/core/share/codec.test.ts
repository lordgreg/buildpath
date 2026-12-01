import { describe, expect, it } from 'vitest';
import type { Rule } from '../filter/types.ts';
import {
  decodeShare,
  encodeShare,
  MAX_CODE_LENGTH,
  SHARE_CODE_LIMIT,
  type SharePayload,
} from './codec.ts';

const rules: Rule[] = [
  {
    action: 'Hide',
    comment: 'DEX head',
    baseTypes: ['Hubris Circlet', 'Iron Hat'],
    rarity: 'Rare',
    itemLevel: { min: 80 },
  },
];

const rawCode = (version: 1 | 2, json: string) =>
  `r${version}.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;

describe('share codes', () => {
  it('imports the shipped rules-only and full-build code formats', async () => {
    const legacyRulesOnly =
      'r1.eyJ2IjoxLCJsYWJlbCI6IkxlZ2FjeSBib3ciLCJwcmVzZXRWZXJzaW9uIjoicmVsZWFzZWQtcHJlc2V0LWhhc2giLCJydWxlcyI6W3siYWN0aW9uIjoiU2hvdyIsImJhc2VUeXBlcyI6WyJUaGlja2V0IEJvdyJdLCJyYXJpdHkiOiJSYXJlIn1dfQ';
    const fullBuild =
      'r1.eyJ2IjoxLCJsYWJlbCI6IkJvdyBidWlsZCIsInByZXNldFZlcnNpb24iOiJyZWxlYXNlZC1wcmVzZXQtaGFzaCIsInN0YXRlIjp7Im1vZGUiOiJmYW1pbHkiLCJmYW1pbHlJZCI6ImJvdyIsInBoYXNlIjoiZW5kZ2FtZSIsInN0cmljdG5lc3MiOiJzdHJpY3QifSwiYmFzZVJ1bGVzIjpbXSwiZWRpdGVkUnVsZXMiOltdLCJjdXN0b21SdWxlcyI6W119';

    await expect(decodeShare(legacyRulesOnly)).resolves.toEqual({
      v: 1,
      label: 'Legacy bow',
      presetVersion: 'released-preset-hash',
      rules: [{ action: 'Show', baseTypes: ['Thicket Bow'], rarity: 'Rare' }],
    });
    await expect(decodeShare(fullBuild)).resolves.toEqual({
      v: 1,
      label: 'Bow build',
      presetVersion: 'released-preset-hash',
      state: {
        mode: 'family',
        familyId: 'bow',
        phase: 'endgame',
        strictness: 'strict',
      },
      baseRules: [],
      editedRules: [],
      customRules: [],
    });
  });

  it('round-trips a payload', async () => {
    const payload: SharePayload = {
      v: 1,
      label: 'Minion',
      presetVersion: 'abc',
      rules,
    };
    const { code, tooLarge } = await encodeShare(payload);
    expect(code.startsWith('d1.') || code.startsWith('r1.')).toBe(true);
    expect(tooLarge).toBe(false);
    expect(await decodeShare(code)).toEqual(payload);
  });

  it('round-trips a full build payload', async () => {
    const payload: SharePayload = {
      v: 1,
      label: 'Build',
      presetVersion: 'abc',
      state: { mode: 'family', familyId: 'minion' },
      baseRules: rules,
      editedRules: rules,
    };
    const { code, tooLarge } = await encodeShare(payload);
    expect(tooLarge).toBe(false);
    expect(await decodeShare(code)).toEqual(payload);
  });

  it('round-trips explicit-game rules-only and full payloads', async () => {
    for (const payload of [
      { v: 2 as const, game: 'poe2' as const, label: 'Rules', presetVersion: 'x', rules },
      {
        v: 2 as const,
        game: 'poe1' as const,
        label: 'Full',
        presetVersion: 'x',
        state: { mode: 'family' },
        customRules: rules,
      },
    ]) {
      const { code } = await encodeShare(payload);
      expect(code.startsWith('d2.') || code.startsWith('r2.')).toBe(true);
      expect(await decodeShare(code)).toEqual(payload);
    }
  });

  it('rejects a payload/version prefix mismatch and missing game identity', async () => {
    const raw = btoa(JSON.stringify({
      v: 2, game: 'poe1', label: 'x', presetVersion: 'x', rules: [],
    })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    await expect(decodeShare(`r1.${raw}`)).rejects.toThrow('Invalid share code');
    const invalid = await encodeShare({
      v: 2, label: 'x', presetVersion: 'x', rules: [],
    } as SharePayload);
    await expect(decodeShare(invalid.code)).rejects.toThrow('Invalid share code');
  });

  it('does not apply PoE 1 rule shaping to explicit PoE 2 payloads', async () => {
    const payload = {
      v: 2 as const,
      game: 'poe2' as const,
      label: 'PoE 2',
      presetVersion: 'x',
      rules: [{ action: 'Invalid' }],
    } as unknown as SharePayload;
    const { code } = await encodeShare(payload);
    expect(await decodeShare(code)).toEqual(payload);
  });

  it('rejects nested conflicting game identity before rule shaping', async () => {
    const payload = {
      v: 2 as const,
      game: 'poe1' as const,
      label: 'Conflict',
      presetVersion: 'x',
      state: { mode: 'family', gameId: 'poe2' },
      rules: [{ action: 'Invalid' }],
    } as unknown as SharePayload;
    const { code } = await encodeShare(payload);
    await expect(decodeShare(code)).rejects.toThrow('Invalid share code');
  });

  it('rejects duplicate identity aliases even when they agree', async () => {
    const payload = {
      v: 2 as const,
      game: 'poe1' as const,
      label: 'Duplicate',
      presetVersion: 'x',
      state: { mode: 'family', game: 'poe1', gameId: 'poe1' },
      rules: [],
    };
    const { code } = await encodeShare(payload);
    await expect(decodeShare(code)).rejects.toThrow('Invalid share code');
  });

  it('rejects duplicate identity keys at the root and in state, in either order', async () => {
    for (const [first, second] of [['poe2', 'poe1'], ['poe1', 'poe2'], ['poe1', 'poe1']]) {
      for (const [key, escaped] of [['game', String.raw`g\u0061me`], ['gameId', String.raw`game\u0049d`]]) {
        const duplicate = `"${key}":"${first}","${escaped}":"${second}"`;
        const codes = [
          rawCode(1, `{"v":1,${duplicate},"rules":[]}`),
          rawCode(2, `{"v":2,"game":"poe1","state":{${duplicate}}}`),
        ];
        if (key === 'game') codes.push(rawCode(2, `{"v":2,${duplicate},"rules":[]}`));
        for (const code of codes) {
          await expect(decodeShare(code)).rejects.toThrow('Invalid share code');
        }
      }
    }
  });

  it('rejects duplicate containers that could hide invalid data', async () => {
    for (const json of [
      String.raw`{"v":2,"game":"poe1","state":{"game":"poe2"},"st\u0061te":{}}`,
      '{"v":2,"game":"poe1","customRules":{},"customRules":[]}',
    ]) {
      await expect(decodeShare(rawCode(2, json))).rejects.toThrow('Invalid share code');
    }
  });

  it('ignores identity-looking text and fields outside the envelope and immediate state', async () => {
    const label = String.raw`{"game":"poe2","game":"poe1"} \ [}]`;
    const json = String.raw`{"v":2,"g\u0061me":"poe1","label":${JSON.stringify(label)},"state":{"gameId":"poe1","extra":{"game":"poe2","game":"poe1"}},"rules":[{"action":"Show","game":"poe2","game":"poe1"}]}`;
    await expect(decodeShare(rawCode(2, json))).resolves.toMatchObject({
      game: 'poe1',
      label,
      rules: [{ action: 'Show' }],
    });
  });

  it('rejects non-PoE 1 identity smuggled into a legacy payload', async () => {
    const payload = {
      v: 1 as const,
      label: 'Legacy',
      presetVersion: 'x',
      state: { mode: 'family', game: 'poe2' },
      rules: [{ action: 'Invalid' }],
    } as unknown as SharePayload;
    const { code } = await encodeShare(payload);
    await expect(decodeShare(code)).rejects.toThrow('Invalid share code');
  });

  it('marks large payloads as too large', async () => {
    const payload: SharePayload = {
      v: 1,
      label: 'Huge',
      presetVersion: 'abc',
      rules: [
        {
          action: 'Hide',
          baseTypes: Array.from({ length: 4000 }, (_, index) => `Base ${index}`),
        },
      ],
    };
    const { code, tooLarge } = await encodeShare(payload);
    expect(code.length).toBeGreaterThan(SHARE_CODE_LIMIT);
    expect(tooLarge).toBe(true);
  });

  it('rejects unknown formats', async () => {
    await expect(decodeShare('nope')).rejects.toThrow('Unknown share code');
  });

  it('rejects a code longer than the builder can produce', async () => {
    const code = `r1.${'A'.repeat(MAX_CODE_LENGTH)}`;
    await expect(decodeShare(code)).rejects.toThrow('too large');
  });

  it('rejects a decompression bomb instead of decoding it', async () => {
    const payload: SharePayload = {
      v: 1,
      label: 'Bomb',
      presetVersion: 'abc',
      state: { filler: 'A'.repeat(1_000_000) },
    };
    const { code } = await encodeShare(payload);
    expect(code.length).toBeLessThan(SHARE_CODE_LIMIT);
    await expect(decodeShare(code)).rejects.toThrow('too large');
  });

  it('repairs malformed rules instead of throwing', async () => {
    const broken = {
      v: 1,
      label: 'Broken',
      presetVersion: 'abc',
      customRules: [
        { action: 'Hide', baseTypes: 'Leather Belt' },
        'not a rule',
        { action: 'Hide', itemLevel: { min: 'nope' } },
      ],
    } as unknown as SharePayload;
    const { code } = await encodeShare(broken);

    const payload = await decodeShare(code);
    expect(payload.customRules).toEqual([
      { action: 'Hide', baseTypes: ['Leather Belt'] },
      { action: 'Hide', disabled: true },
    ]);
  });

  it('rejects malformed state and rule containers before rule repair', async () => {
    for (const [v, game] of [[1], [2, 'poe1'], [2, 'poe2']] as const) {
      for (const state of [null, [], true, 1, 'family']) {
        const json = JSON.stringify({ v, game, state, rules: [] });
        await expect(decodeShare(rawCode(v, json))).rejects.toThrow('Invalid share code');
      }
      for (const key of ['rules', 'customRules', 'baseRules', 'editedRules']) {
        for (const value of [null, {}, false, 1, 'nope']) {
          const json = JSON.stringify({ v, game, state: {}, [key]: value });
          await expect(decodeShare(rawCode(v, json))).rejects.toThrow('Invalid share code');
        }
      }
    }
  });

  it('rejects a payload without a version or contents', async () => {
    const { code } = await encodeShare({ label: 'x' } as unknown as SharePayload);
    await expect(decodeShare(code)).rejects.toThrow('Invalid share code');
  });
});
