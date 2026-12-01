import type { Rule } from '../../core/filter/types.ts';
import { shapeRules } from '../../core/rules/sanitize.ts';
import { sanitizeRule } from '../../core/rules/sanitize.ts';
import type { GameId } from '../../core/games/types.ts';

const STORAGE_KEY = 'filterpath.custom-rules.v2';
const LEGACY_CLONES = 'filterpath.clones.v1';

function storageKey(game: GameId): string {
  return game === 'poe1' ? STORAGE_KEY : `${STORAGE_KEY}.${game}`;
}

export function discardLegacyClones(): boolean {
  try {
    if (localStorage.getItem(LEGACY_CLONES) === null) return false;
    localStorage.removeItem(LEGACY_CLONES);
    return true;
  } catch {
    return false;
  }
}

function discardLegacy(): void {
  discardLegacyClones();
}

function readAll(game: GameId = 'poe1'): Record<string, Rule[]> {
  if (game === 'poe1') discardLegacy();
  try {
    const raw = localStorage.getItem(storageKey(game));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rules: Record<string, Rule[]> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!Array.isArray(value) || value.length === 0) continue;
      rules[key] = value.filter(
        (rule): rule is Rule =>
          !!rule &&
          typeof rule === 'object' &&
          ((rule as Rule).action === 'Show' ||
            (rule as Rule).action === 'Hide'),
      );
    }
    return rules;
  } catch {
    return {};
  }
}

function writeAll(rules: Record<string, Rule[]>, game: GameId = 'poe1'): void {
  try {
    localStorage.setItem(storageKey(game), JSON.stringify(rules));
  } catch {
    // Ignore quota/blocked storage.
  }
}

export function loadCustomRulesWithNotices(key: string): {
  rules: Rule[];
  notices: string[];
} {
  // Names the game has since dropped are kept so the editor can show them;
  // the generator leaves them out. Only malformed rules are discarded here.
  return loadGameCustomRulesWithNotices('poe1', key);
}

export function loadGameCustomRulesWithNotices(game: GameId, key: string): {
  rules: Rule[];
  notices: string[];
} {
  const raw = readAll(game)[key] ?? [];
  const shaped = game === 'poe1'
    ? shapeRules(raw)
    : shapeRulesWithoutClassMigration(raw);
  return { rules: shaped.rules, notices: shaped.notices };
}

function shapeRulesWithoutClassMigration(input: unknown): { rules: Rule[]; notices: string[] } {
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

export function loadCustomRules(key: string): Rule[] {
  return loadCustomRulesWithNotices(key).rules;
}

export function loadGameCustomRules(game: GameId, key: string): Rule[] {
  return loadGameCustomRulesWithNotices(game, key).rules;
}

export function saveCustomRules(key: string, rules: Rule[]): void {
  saveGameCustomRules('poe1', key, rules);
}

export function saveGameCustomRules(game: GameId, key: string, rules: Rule[]): void {
  const all = readAll(game);
  if (rules.length === 0) delete all[key];
  else all[key] = rules;
  writeAll(all, game);
}

export function deleteCustomRules(key: string): void {
  deleteGameCustomRules('poe1', key);
}

export function deleteGameCustomRules(game: GameId, key: string): void {
  const all = readAll(game);
  delete all[key];
  writeAll(all, game);
}
