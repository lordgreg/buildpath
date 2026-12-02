import {
  deleteGameCustomRules,
  loadGameCustomRulesWithNotices,
  saveGameCustomRules,
} from '../rules/storage.ts';
import {
  isPoe2OpaqueRules,
  poe2SelectionKey,
  type Poe2CandidateState,
} from './candidateState.ts';

export const POE2_RULES_NOTICE =
  'My rules are stored only for Path of Exile 2 selections and never applied to PoE 1 filters.';

export interface Poe2RulesLoadResult {
  rules: readonly Record<string, unknown>[];
  notices: readonly string[];
}

/**
 * Reads opaque PoE 2 rules for one selection. A malformed record is reported
 * and treated as empty; it is not cleaned up or rewritten silently.
 */
export function loadPoe2Rules(state: Poe2CandidateState): Poe2RulesLoadResult {
  const loaded = loadGameCustomRulesWithNotices('poe2', poe2SelectionKey(state));
  if (loaded.rules.length === 0) {
    return { rules: [], notices: loaded.notices };
  }
  if (!isPoe2OpaqueRules(loaded.rules)) {
    return {
      rules: [],
      notices: [
        ...loaded.notices,
        'Stored My rules could not be read safely. They were left untouched; clear them or re-import the build.',
      ],
    };
  }
  return { rules: loaded.rules, notices: loaded.notices };
}

export type Poe2RulesSaveResult =
  | { ok: true }
  | { ok: false; message: string };

export function savePoe2Rules(
  state: Poe2CandidateState,
  rules: readonly Record<string, unknown>[],
): Poe2RulesSaveResult {
  if (!isPoe2OpaqueRules(rules)) {
    return {
      ok: false,
      message:
        'Those My rules are not plain JSON, so they were not saved. Fix malformed values and try again.',
    };
  }
  saveGameCustomRules('poe2', poe2SelectionKey(state), [...rules]);
  return { ok: true };
}

export function clearPoe2Rules(state: Poe2CandidateState): void {
  deleteGameCustomRules('poe2', poe2SelectionKey(state));
}
