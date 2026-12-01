import data from './base-types.json';
import type { GameId } from '../games/types.ts';

export interface BaseType {
  name: string;
  itemClass: string;
  tags: string[];
  dropLevel: number;
  width: number;
  height: number;
  /** Attribute requirements; absent for jewellery and other requirement-free bases. */
  requirements?: {
    str?: number;
    dex?: number;
    int?: number;
  };
}

export interface BaseTypeMeta {
  source: string;
  ref: string;
  generatedAt: string;
  count: number;
  sha256: string;
}

export interface GameBaseTypes {
  items: readonly BaseType[];
  meta: BaseTypeMeta;
}

export function getGameBaseTypes(gameId: GameId): GameBaseTypes {
  if (gameId !== 'poe1') {
    throw new Error(`Base types are not available for "${gameId}"`);
  }
  return { items: data.items, meta: data.meta };
}

const poe1BaseTypes = getGameBaseTypes('poe1');
export const baseTypes = poe1BaseTypes.items;
export const baseTypeMeta = poe1BaseTypes.meta;

export function basesWithTag(tag: string): BaseType[] {
  return baseTypes.filter((item) => item.tags.includes(tag));
}

export function basesWithClass(itemClass: string): BaseType[] {
  return baseTypes.filter((item) => item.itemClass === itemClass);
}

export function basesRequiring(
  attribute: 'str' | 'dex' | 'int',
): BaseType[] {
  return baseTypes.filter((item) => (item.requirements?.[attribute] ?? 0) > 0);
}
