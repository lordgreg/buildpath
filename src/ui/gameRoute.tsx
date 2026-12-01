import type { GameId } from '../core/games/types.ts';

export type HashGame = GameId | 'invalid';

/** Missing identity is the legacy PoE 1 route; ambiguity never selects a game. */
export function gameFromHash(hash: string): HashGame {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const values = [...params.getAll('game'), ...params.getAll('gameId')];
  if (values.length === 0) return 'poe1';
  if (
    values.length !== 1 ||
    (values[0] !== 'poe1' && values[0] !== 'poe2')
  ) return 'invalid';
  return values[0];
}

export function GameUnavailable({ game }: { game: HashGame }) {
  const message =
    game === 'poe2'
      ? 'Path of Exile 2 filter support is not available yet.'
      : 'This link has an invalid or conflicting game selection.';
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold text-white">Game unavailable</h1>
      <p className="text-sm text-zinc-400">{message}</p>
    </main>
  );
}
