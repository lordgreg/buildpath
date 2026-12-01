import { describe, expect, it } from 'vitest';
import { encodeShare } from '../core/share/codec.ts';
import {
  classifyHashRoute,
  gameFromHash,
  isPoe1SelectionHash,
} from './gameRoute.tsx';

describe('game hash routing', () => {
  it('defaults only an absent identity to PoE 1', () => {
    expect(gameFromHash('')).toBe('poe1');
    expect(gameFromHash('#mode=start')).toBe('poe1');
    expect(gameFromHash('#game=poe1')).toBe('poe1');
  });

  it('retains a valid PoE 2 identity', () => {
    expect(gameFromHash('#game=poe2&mode=family')).toBe('poe2');
  });

  it('fails closed for malformed, unknown, duplicate, or conflicting identities', () => {
    for (const hash of [
      '#game=',
      '#game=poe3',
      '#game=poe1&game=poe1',
      '#game=poe1&gameId=poe2',
    ]) expect(gameFromHash(hash)).toBe('invalid');
  });

  it('accepts only PoE 1 connected-file selections', () => {
    expect(isPoe1SelectionHash('mode=family&family=bow')).toBe(true);
    expect(isPoe1SelectionHash('game=poe1&mode=family&family=bow')).toBe(true);
    expect(isPoe1SelectionHash('game=poe2&mode=family')).toBe(false);
    expect(isPoe1SelectionHash('game=unknown&mode=family')).toBe(false);
    expect(isPoe1SelectionHash('code=r2.payload')).toBe(false);
  });

  it('classifies code-only PoE 2 links before the PoE 1 route can mount', async () => {
    const { code } = await encodeShare({
      v: 2,
      game: 'poe2',
      label: 'PoE 2',
      presetVersion: 'x',
      rules: [{ unsafe: true }],
    });
    await expect(classifyHashRoute(`#code=${code}`)).resolves.toMatchObject({
      status: 'unavailable',
      game: 'poe2',
    });
    await expect(
      classifyHashRoute(`#game=poe1&code=${code}`),
    ).resolves.toMatchObject({ status: 'unavailable', game: 'invalid' });
  });

  it('preloads valid PoE 1 code and retains ordinary fallback routes', async () => {
    const payload = {
      v: 2 as const,
      game: 'poe1' as const,
      label: 'Bow',
      presetVersion: 'x',
      state: { mode: 'family', familyId: 'bow' },
      customRules: [],
    };
    const { code } = await encodeShare(payload);
    await expect(classifyHashRoute(`#code=${code}`)).resolves.toMatchObject({
      status: 'ready',
      payload,
    });
    await expect(classifyHashRoute('#mode=start')).resolves.toMatchObject({
      status: 'ready',
      game: 'poe1',
    });
  });
});
