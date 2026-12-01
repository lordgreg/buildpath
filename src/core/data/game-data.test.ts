import { describe, expect, it } from 'vitest';
import { GameDataUnavailableError, loadGameData } from './game-data.ts';

describe('game-scoped data', () => {
  it('loads the existing PoE 1 data readers without changing their outputs', async () => {
    const data = await loadGameData('poe1');
    const baseTypes = await import('./base-types.ts');
    const classes = await import('./classes.ts');
    const economy = await import('./economy.ts');
    const presets = await import('../../meta/index.ts');
    const builds = await import('../../meta/builds.ts');

    expect(data).toMatchObject({
      id: 'poe1',
      patch: null,
      baseTypes,
      classes,
      economy,
      presets,
      builds,
    });
  });

  it('fails closed when another game has no data', async () => {
    await expect(loadGameData('poe2')).rejects.toBeInstanceOf(
      GameDataUnavailableError,
    );
    await expect(loadGameData('poe2')).rejects.toThrow(
      'Game data is not available for "poe2"',
    );
  });
});
