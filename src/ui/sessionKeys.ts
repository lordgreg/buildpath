import type { GameId } from '../core/games/types.ts';

export function liveHashStorageKey(game: GameId): string {
  return game === 'poe1' ? 'filterpath:hash' : `filterpath:${game}:hash`;
}

export function buildSessionChannel(game: GameId): string {
  return game === 'poe1' ? 'filterpath' : `filterpath:${game}`;
}
