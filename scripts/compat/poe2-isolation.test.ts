import { describe, expect, it } from 'vitest';
import { getGameBaseTypes } from '../../src/core/data/base-types.ts';
import { getGameBaseTypeNames } from '../../src/core/data/game-base-registry.ts';
import { getGamePresets } from '../../src/core/data/game-presets.ts';
import { getGameEconomy } from '../../src/core/data/economy.ts';
import { resolveGame } from '../../src/core/games/resolve.ts';
import { classifyHashRoute } from '../../src/ui/gameRoute.tsx';

describe('PoE 2 remains isolated until its data and filter support exist', () => {
  it('does not resolve PoE 2 through the PoE 1 adapter or datasets', () => {
    expect(resolveGame('poe2')).toMatchObject({
      id: 'poe2',
      available: false,
    });
    expect(() => getGameBaseTypes('poe2')).toThrow(
      'Base types are not available for "poe2"',
    );
    expect(() => getGameBaseTypeNames('poe2')).toThrow(
      'Base-type registry is not available for "poe2"',
    );
    expect(() => getGamePresets('poe2')).toThrow(
      'Compiled presets are not available for "poe2"',
    );
    expect(() => getGameEconomy('poe2')).toThrow(
      'Economy data is not available for "poe2"',
    );
  });

  it('fails closed on a PoE 2 URL instead of interpreting it as PoE 1', async () => {
    await expect(classifyHashRoute('#game=poe2')).resolves.toEqual({
      status: 'unavailable',
      hash: '#game=poe2',
      game: 'poe2',
    });
  });

  it('rejects conflicting game identities rather than selecting either game', async () => {
    await expect(classifyHashRoute('#game=poe1&game=poe2')).resolves.toEqual({
      status: 'unavailable',
      hash: '#game=poe1&game=poe2',
      game: 'invalid',
    });
  });
});
