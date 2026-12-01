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

/**
 * Names resolve lazily per game so a game without its own data throws from the
 * accessor that needs it, not from this module's import.
 */
function scoped(
  resolveNames: (gameId: GameId) => readonly string[],
  gameId: GameId,
  cache: Map<GameId, ReadonlySet<string>>,
): ReadonlySet<string> {
  const cached = cache.get(gameId);
  if (cached) return cached;
  const names = new Set(resolveNames(gameId).filter(isEmitSafe));
  cache.set(gameId, names);
  return names;
}

const baseTypeCache = new Map<GameId, ReadonlySet<string>>();
const classCache = new Map<GameId, ReadonlySet<string>>();

export function getGameEmitSafeBaseTypes(gameId: GameId): ReadonlySet<string> {
  return scoped(getGameBaseTypeNames, gameId, baseTypeCache);
}

export function getGameEmitSafeClasses(gameId: GameId): ReadonlySet<string> {
  return scoped((id) => getGameClassRegistry(id).knownClasses, gameId, classCache);
}

export const EMIT_SAFE_BASE_TYPES: ReadonlySet<string> =
  getGameEmitSafeBaseTypes('poe1');

export const EMIT_SAFE_CLASSES: ReadonlySet<string> =
  getGameEmitSafeClasses('poe1');

/** The game is required: a forgotten argument must not fall back to PoE 1. */
export function isEmitSafeBaseType(name: string, gameId: GameId): boolean {
  return getGameEmitSafeBaseTypes(gameId).has(name);
}

export function isEmitSafeClass(name: string, gameId: GameId): boolean {
  return getGameEmitSafeClasses(gameId).has(name);
}
