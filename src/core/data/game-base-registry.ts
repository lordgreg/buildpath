import known from './known-base-types.json';
import type { GameId } from '../games/types.ts';

export function getGameBaseTypeNames(gameId: GameId): readonly string[] {
  if (gameId !== 'poe1') {
    throw new Error(`Base-type registry is not available for "${gameId}"`);
  }
  return known.names;
}
