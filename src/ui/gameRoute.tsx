import { useEffect, useState } from 'react';
import type { GameId } from '../core/games/types.ts';
import { decodeShare, type SharePayload } from '../core/share/codec.ts';
import {
  validatePoe2CandidateState,
  validatePoe2SharePayload,
  type Poe2CatalogueIds,
  type Poe2CandidateState,
  type ValidatedPoe2SharePayload,
} from './poe2/candidateState.ts';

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

export type Poe2CandidateRoute = {
  status: 'candidate';
  hash: string;
  game: 'poe2';
  state?: Poe2CandidateState;
  payload?: ValidatedPoe2SharePayload;
};

export interface Poe2CandidateRouteOptions {
  /** Explicit local-development opt-in. Production builds cannot enable it. */
  enabled: boolean;
  catalogue?: Poe2CatalogueIds;
}

type ClassifiedHashRoute = HashRoute | Poe2CandidateRoute;

function isCandidateEnabled(options?: Poe2CandidateRouteOptions): boolean {
  return import.meta.env.DEV && options?.enabled === true;
}

const DIRECT_STATE_KEYS = [
  'mode',
  'family',
  'familyId',
  'ascendancy',
  'ascendancyId',
  'phase',
  'strictness',
  'skill',
  'build',
  'league',
  'theme',
  'scratchStart',
  'archetype',
] as const;

function directPoe2State(
  params: URLSearchParams,
  catalogue: Poe2CatalogueIds | undefined,
): { present: false } | { present: true; state: Poe2CandidateState } | { present: true; invalid: true } {
  const present = DIRECT_STATE_KEYS.some((key) => params.has(key));
  if (!present) return { present: false };
  if (!catalogue) return { present: true, invalid: true };
  const values = new Map<string, string>();
  for (const key of DIRECT_STATE_KEYS) {
    const entries = params.getAll(key);
    if (entries.length > 1) return { present: true, invalid: true };
    if (entries.length === 1) values.set(key, entries[0]!);
  }
  const mode = values.get('mode');
  if (
    (values.has('family') && values.has('familyId')) ||
    (values.has('ascendancy') && values.has('ascendancyId'))
  ) return { present: true, invalid: true };
  if (
    (mode !== 'from-scratch' && mode !== 'family' && mode !== 'ascendancy') ||
    !values.has('phase') ||
    !values.has('strictness') ||
    ['skill', 'build', 'league', 'theme', 'scratchStart', 'archetype']
      .some((key) => values.has(key))
  ) return { present: true, invalid: true };
  const state: Record<string, unknown> = {
    mode,
    phase: values.get('phase'),
    strictness: values.get('strictness'),
  };
  if (values.has('family') || values.has('familyId')) {
    state.familyId = values.get('family') ?? values.get('familyId');
  }
  if (values.has('ascendancy') || values.has('ascendancyId')) {
    state.ascendancyId = values.get('ascendancy') ?? values.get('ascendancyId');
  }
  const validated = validatePoe2CandidateState(state, catalogue);
  return validated
    ? { present: true, state: validated }
    : { present: true, invalid: true };
}

async function classifyHashRouteInternal(
  hash: string,
  options?: Poe2CandidateRouteOptions,
): Promise<ClassifiedHashRoute> {
  const identity = gameFromHash(hash);
  if (identity === 'invalid') {
    return { status: 'unavailable', hash, game: identity };
  }
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const codes = params.getAll('code');
  if (codes.length > 1) return { status: 'unavailable', hash, game: 'invalid' };
  if (codes.length === 0) {
    if (identity === 'poe2') {
      if (!isCandidateEnabled(options)) {
        return { status: 'unavailable', hash, game: 'poe2' };
      }
      const selected = directPoe2State(params, options?.catalogue);
      if ('invalid' in selected) {
        return { status: 'unavailable', hash, game: 'invalid' };
      }
      return {
        status: 'candidate',
        hash,
        game: 'poe2',
        ...(selected.present ? { state: selected.state } : {}),
      };
    }
    return { status: 'ready', hash, game: 'poe1' };
  }
  try {
    const payload = await decodeShare(codes[0]!);
    const payloadGame = payload.v === 1 ? 'poe1' : payload.game;
    if (hasGameIdentity(hash) && payloadGame !== identity) {
      return { status: 'unavailable', hash, game: 'invalid' };
    }
    if (payload.v === 2 && payload.game === 'poe2') {
      if (isCandidateEnabled(options)) {
        if (DIRECT_STATE_KEYS.some((key) => params.has(key))) {
          return { status: 'unavailable', hash, game: 'invalid' };
        }
        const validated = options?.catalogue
          ? validatePoe2SharePayload(payload, options.catalogue)
          : null;
        return validated
          ? {
              status: 'candidate',
              hash,
              game: 'poe2',
              state: validated.state,
              payload: validated,
            }
          : { status: 'unavailable', hash, game: 'invalid' };
      }
      return { status: 'unavailable', hash, game: 'poe2' };
    }
    return { status: 'ready', hash, game: 'poe1', payload };
  } catch {
    return { status: 'unavailable', hash, game: 'invalid' };
  }
}

export async function classifyHashRoute(hash: string): Promise<HashRoute> {
  const route = await classifyHashRouteInternal(hash);
  return route.status === 'candidate'
    ? { status: 'unavailable', hash, game: 'poe2' }
    : route;
}

/** Separate from production routing; the explicit opt-in only works in dev builds. */
export async function classifyHashRouteForLocalCandidate(
  hash: string,
  options: Poe2CandidateRouteOptions,
): Promise<ClassifiedHashRoute> {
  return classifyHashRouteInternal(hash, options);
}

export function useHashRoute(): HashRoute;
export function useHashRoute(options: Poe2CandidateRouteOptions | undefined): ClassifiedHashRoute;
export function useHashRoute(options?: Poe2CandidateRouteOptions): ClassifiedHashRoute {
  const enabled = options?.enabled === true;
  const catalogue = options?.catalogue;
  const [route, setRoute] = useState<ClassifiedHashRoute>(() => ({
    status: 'pending',
    hash: window.location.hash,
  }));
  useEffect(() => {
    let request = 0;
    const classifyCurrent = () => {
      const hash = window.location.hash;
      const currentRequest = ++request;
      setRoute({ status: 'pending', hash });
      void classifyHashRouteInternal(hash, { enabled, catalogue }).then((next) => {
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
  }, [enabled, catalogue]);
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
