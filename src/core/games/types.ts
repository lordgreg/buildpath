import type {
  CompiledFilter,
  FilterConfig,
  GeneratedFilter,
} from '../filter/generate.ts';
import type { FilterIssue } from '../filter/validate.ts';
import type { MatchResult, PreviewItem } from '../preview/match.ts';
import type { Rule } from '../filter/types.ts';

export type GameId = 'poe1' | 'poe2';

/** The filter operations currently supported by a game adapter. */
export interface FilterCapabilities {
  compile(config: FilterConfig): CompiledFilter;
  generate(config: FilterConfig): GeneratedFilter;
  validate(text: string): FilterIssue[];
  preview(rules: readonly Rule[], item: PreviewItem): MatchResult;
}

export interface AvailableGameAdapter extends FilterCapabilities {
  id: GameId;
  available: true;
}

export interface UnavailableGameAdapter {
  id: GameId;
  available: false;
  reason: string;
}

export type GameAdapter = AvailableGameAdapter | UnavailableGameAdapter;
