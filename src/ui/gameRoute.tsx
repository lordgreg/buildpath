import { useEffect, useState } from 'react';
import type { GameId } from '../core/games/types.ts';
import { decodeShare, type SharePayload } from '../core/share/codec.ts';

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

export function isPoe1SelectionHash(selection: string): boolean {
  const params = new URLSearchParams(selection.replace(/^#/, ''));
  return !params.has('code') && gameFromHash(selection) === 'poe1';
}

function hasGameIdentity(hash: string): boolean {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return params.has('game') || params.has('gameId');
}

export type HashRoute =
  | { status: 'pending'; hash: string }
  | {
      status: 'ready';
      hash: string;
      game: 'poe1';
      payload?: Extract<SharePayload, { game: 'poe1' }> | Extract<SharePayload, { v: 1 }>;
    }
  | { status: 'unavailable'; hash: string; game: 'poe2' | 'invalid' };

export async function classifyHashRoute(hash: string): Promise<HashRoute> {
  const identity = gameFromHash(hash);
  if (identity !== 'poe1') {
    return { status: 'unavailable', hash, game: identity };
  }
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const codes = params.getAll('code');
  if (codes.length > 1) return { status: 'unavailable', hash, game: 'invalid' };
  if (codes.length === 0) return { status: 'ready', hash, game: 'poe1' };
  try {
    const payload = await decodeShare(codes[0]!);
    if (payload.v === 2 && payload.game !== 'poe1') {
      return {
        status: 'unavailable',
        hash,
        game: hasGameIdentity(hash) ? 'invalid' : 'poe2',
      };
    }
    return { status: 'ready', hash, game: 'poe1', payload };
  } catch {
    return { status: 'unavailable', hash, game: 'invalid' };
  }
}

export function useHashRoute(): HashRoute {
  const [route, setRoute] = useState<HashRoute>(() => ({
    status: 'pending',
    hash: window.location.hash,
  }));
  useEffect(() => {
    let request = 0;
    const classifyCurrent = () => {
      const hash = window.location.hash;
      const currentRequest = ++request;
      setRoute({ status: 'pending', hash });
      void classifyHashRoute(hash).then((next) => {
        if (request === currentRequest && window.location.hash === hash) {
          setRoute(next);
        }
      });
    };
    classifyCurrent();
    window.addEventListener('hashchange', classifyCurrent);
    return () => {
      request += 1;
      window.removeEventListener('hashchange', classifyCurrent);
    };
  }, []);
  return route;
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
