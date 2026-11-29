import type { Rule } from './types.ts';

const LIST_KEYS = ['classNames', 'baseTypes', 'hasExplicitMod'] as const;

/** Filters are plain text; the project guarantees every emitted line is ASCII. */
const PRINTABLE = /^[\x20-\x7E]+$/;

/**
 * Drops names the filter cannot spell.
 *
 * A name the game itself stores with a non-ASCII character (the registry has
 * `Maelström Staff`) cannot be written into an ASCII filter. Dropping that one
 * name keeps the rest of its list: dropping the whole rule, which is what the
 * emitter does with a block it cannot write, loses dozens of good names because
 * one of them is unspellable here. The item still matches the generic rule.
 */
export function emittableNames(names: readonly string[]): string[] {
  return names.filter((name) => PRINTABLE.test(name));
}

/**
 * A list condition that is present but empty matches nothing. The emitter
 * cannot write an empty list, and leaving the line out would turn the block
 * into a catch-all, so such a rule is never emitted or matched.
 */
export function hasEmptyListCondition(rule: Rule): boolean {
  return LIST_KEYS.some((key) => rule[key]?.length === 0);
}
