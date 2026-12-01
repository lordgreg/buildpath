import { describe, expect, it } from 'vitest';
import { gameFromHash } from './gameRoute.tsx';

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
});
