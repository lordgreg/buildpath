import { getGameClassRegistry } from './classes.ts';
import { getGameBaseTypeNames } from './game-base-registry.ts';
import type { GameId } from '../games/types.ts';

/**
 * A name a filter can hold without changing it. Quotes and non-ASCII text are
 * unsafe: the emitter strips quotes, which would turn an exact match into a
 * different name. Names that fail this check are never emitted.
 */
function isEmitSafe(name: string): boolean {
  return /^[\x20-\x7E]+$/.test(name) && !name.includes('"');
}

const baseTypesByGame = new Map<GameId, ReadonlySet<string>>();
const classesByGame = new Map<GameId, ReadonlySet<string>>();

/** Base names the game registry owns and the emitter can write unchanged. */
export function getGameEmitSafeBaseTypes(gameId: GameId): ReadonlySet<string> {
  const cached = baseTypesByGame.get(gameId);
  if (cached) return cached;
  const names = new Set(getGameBaseTypeNames(gameId).filter(isEmitSafe));
  baseTypesByGame.set(gameId, names);
  return names;
}

/** Class names the game registry owns and the emitter can write unchanged. */
export function getGameEmitSafeClasses(gameId: GameId): ReadonlySet<string> {
  const cached = classesByGame.get(gameId);
  if (cached) return cached;
  const names = new Set(
    getGameClassRegistry(gameId).knownClasses.filter(isEmitSafe),
  );
  classesByGame.set(gameId, names);
  return names;
}

export const EMIT_SAFE_BASE_TYPES: ReadonlySet<string> =
  getGameEmitSafeBaseTypes('poe1');

export const EMIT_SAFE_CLASSES: ReadonlySet<string> =
  getGameEmitSafeClasses('poe1');

export function isEmitSafeBaseType(
  name: string,
  gameId: GameId = 'poe1',
): boolean {
  return getGameEmitSafeBaseTypes(gameId).has(name);
}

export function isEmitSafeClass(
  name: string,
  gameId: GameId = 'poe1',
): boolean {
  return getGameEmitSafeClasses(gameId).has(name);
}
