import { describe, expect, it } from 'vitest';
import { generateFilter } from '../filter/generate.ts';
import { resolveGame } from './resolve.ts';

describe('game adapters', () => {
  it('resolves PoE 1 and explicitly reports PoE 2 as unavailable', () => {
    expect(resolveGame('poe1')).toMatchObject({
      id: 'poe1',
      available: true,
    });
    expect(resolveGame('poe2')).toMatchObject({
      id: 'poe2',
      available: false,
      reason: expect.any(String),
    });
  });

  it('preserves PoE 1 generated output and warnings through the adapter', () => {
    const config = {
      archetypeId: 'necro-minions',
      phase: 'endgame' as const,
      strictness: 'strict' as const,
      version: '9.9.9',
    };
    const expected = generateFilter(config);
    const adapter = resolveGame('poe1');

    if (!adapter.available) throw new Error('PoE 1 adapter is unavailable');
    const actual = adapter.generate(config);

    expect(actual.text).toBe(expected.text);
    expect(actual.warnings).toEqual(expected.warnings);
    expect(actual.fileName).toBe(expected.fileName);
  });
});
