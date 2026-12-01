import { poe1 } from './poe1.ts';
import type { GameAdapter, GameId } from './types.ts';

const poe2: GameAdapter = {
  id: 'poe2',
  available: false,
  reason: 'Path of Exile 2 filter support is not available yet.',
};

/** Resolves the selected game explicitly; unsupported games never use PoE 1. */
export function resolveGame(gameId: GameId): GameAdapter {
  switch (gameId) {
    case 'poe1':
      return poe1;
    case 'poe2':
      return poe2;
  }
}
