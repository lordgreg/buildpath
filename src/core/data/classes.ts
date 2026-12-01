import classMap from './class-map.json';
import equipment from './equipment-classes.json';
import known from './known-classes.json';
import type { GameId } from '../games/types.ts';

export interface KnownClassesMeta {
  source: string;
  ref: string;
  generatedAt: string;
  count: number;
}

export interface GameClassRegistry {
  knownClasses: readonly string[];
  meta: KnownClassesMeta;
  filterClasses: Readonly<Record<string, string>>;
}

export function getGameClassRegistry(gameId: GameId): GameClassRegistry {
  if (gameId !== 'poe1') {
    throw new Error(`Class registry is not available for "${gameId}"`);
  }
  return {
    knownClasses: known.names,
    meta: known.meta,
    filterClasses: classMap,
  };
}

const poe1Classes = getGameClassRegistry('poe1');

/**
 * Equipment classes the junk rules may hide. Scoped to the game that owns the
 * reviewed class list; a game without one fails closed instead of borrowing
 * PoE 1's names.
 */
export function getGameEquipmentClasses(gameId: GameId): readonly string[] {
  if (gameId !== 'poe1') {
    throw new Error(`Equipment classes are not available for "${gameId}"`);
  }
  return equipment;
}

export function getGameFlaskClasses(gameId: GameId): readonly string[] {
  return getGameEquipmentClasses(gameId).filter((name) =>
    name.endsWith('Flasks'),
  );
}

/** Every `Class` value the reviewed registry accepts. */
export const knownClasses = poe1Classes.knownClasses;
export const knownClassMeta = poe1Classes.meta;
export const KNOWN_CLASSES: ReadonlySet<string> = new Set(knownClasses);

/** RePoE `item_class` -> the plural `Class` value used by item filters. */
export const FILTER_CLASSES = poe1Classes.filterClasses;

export function toFilterClass(itemClass: string): string {
  return FILTER_CLASSES[itemClass] ?? itemClass;
}

export function isKnownClass(name: string): boolean {
  return KNOWN_CLASSES.has(name);
}
