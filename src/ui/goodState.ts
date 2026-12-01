import type { Rule } from '../core/filter/types.ts';
import { shapeRules } from '../core/rules/sanitize.ts';
import { sanitizeRule } from '../core/rules/sanitize.ts';
import { coerceWizardState, type WizardState } from './wizardState.ts';
import type { GameId } from '../core/games/types.ts';

/**
 * The last committed build: the state reload, Leave and Reset go back to.
 * Stored in `localStorage` so it survives a refresh, a new tab and a browser
 * restart. Unsaved edits live only in memory and never overwrite this.
 */
export interface GoodState {
  state: WizardState;
  customRules: Rule[];
}

export interface LoadedGoodState extends GoodState {
  /** Class-name migrations applied while reading the stored rules. */
  notices: string[];
}

const STORAGE_KEY = 'filterpath.good.v1';

function storageKey(game: GameId): string {
  return game === 'poe1' ? STORAGE_KEY : `${STORAGE_KEY}.${game}`;
}

export function loadGoodState(): LoadedGoodState | null {
  return loadGameGoodState('poe1');
}

export function loadGameGoodState(game: GameId): LoadedGoodState | null {
  try {
    const raw = localStorage.getItem(storageKey(game));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      state?: unknown;
      customRules?: unknown;
    } | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const state = coerceWizardState((parsed.state ?? {}) as Partial<WizardState>);
    const shaped = game === 'poe1'
      ? shapeRules(parsed.customRules)
      : shapeRulesWithoutMigration(parsed.customRules);
    return { state, customRules: shaped.rules, notices: shaped.notices };
  } catch {
    return null;
  }
}

export function saveGoodState(good: GoodState): boolean {
  return saveGameGoodState('poe1', good);
}

function shapeRulesWithoutMigration(input: unknown): { rules: Rule[]; notices: string[] } {
  if (!Array.isArray(input)) return { rules: [], notices: [] };
  const rules: Rule[] = [];
  const notices: string[] = [];
  for (const entry of input) {
    const shaped = sanitizeRule(entry);
    if (!shaped) continue;
    rules.push(shaped.rule);
    if (shaped.problem) {
      notices.push(`Rule "${shaped.rule.comment?.trim() || shaped.rule.id || 'custom rule'}" is disabled: ${shaped.problem}.`);
    }
  }
  return { rules, notices };
}

export function saveGameGoodState(game: GameId, good: GoodState): boolean {
  try {
    localStorage.setItem(
      storageKey(game),
      JSON.stringify({ state: good.state, customRules: good.customRules }),
    );
    return true;
  } catch {
    // Storage can be blocked or full; the caller surfaces this.
    return false;
  }
}

export function clearGoodState(): void {
  clearGameGoodState('poe1');
}

export function clearGameGoodState(game: GameId): void {
  try {
    localStorage.removeItem(storageKey(game));
  } catch {
    // Ignore blocked storage.
  }
}
