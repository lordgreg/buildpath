import type { GameId } from '../games/types.ts';

/**
 * Data owned by one game's generated inputs and catalogue. Loading is lazy so
 * callers do not pull unrelated game data into their entry point.
 */
export interface GameData {
  id: GameId;
  patch: string | null;
  baseTypes: typeof import('./base-types.ts');
  classes: typeof import('./classes.ts');
  economy: typeof import('./economy.ts');
  presets: typeof import('../../meta/index.ts');
  builds: typeof import('../../meta/builds.ts');
}

export class GameDataUnavailableError extends Error {
  constructor(gameId: GameId) {
    super(`Game data is not available for "${gameId}"`);
    this.name = 'GameDataUnavailableError';
  }
}

/**
 * The PoE 1 inputs predate game-scoped patch metadata. Keep that identity
 * explicitly unknown rather than implying it is valid for another game.
 */
export async function loadGameData(gameId: GameId): Promise<GameData> {
  if (gameId !== 'poe1') throw new GameDataUnavailableError(gameId);

  const [baseTypes, classes, economy, presets, builds] = await Promise.all([
    import('./base-types.ts'),
    import('./classes.ts'),
    import('./economy.ts'),
    import('../../meta/index.ts'),
    import('../../meta/builds.ts'),
  ]);
  return { id: 'poe1', patch: null, baseTypes, classes, economy, presets, builds };
}
