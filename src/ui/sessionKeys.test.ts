import { describe, expect, it } from 'vitest';
import { buildSessionChannel, liveHashStorageKey } from './sessionKeys.ts';

describe('game session keys', () => {
  it('keeps PoE 1 session names stable and gives PoE 2 independent names', () => {
    expect(liveHashStorageKey('poe1')).toBe('filterpath:hash');
    expect(buildSessionChannel('poe1')).toBe('filterpath');
    expect(liveHashStorageKey('poe2')).not.toBe(liveHashStorageKey('poe1'));
    expect(buildSessionChannel('poe2')).not.toBe(buildSessionChannel('poe1'));
  });
});
