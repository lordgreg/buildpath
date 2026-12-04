import {
  validateProgression,
  type ProgressionAdapter,
  type ProgressionInput,
  type ProgressionResult,
  type ScopeObligationRegistry,
} from '../../core/builds/progression.ts';
import type { Poe2BuildSeed } from './types.ts';

export type Poe2ProgressionValidation =
  | { status: 'legacy-draft-unvalidated'; result: null; errors: string[] }
  | { status: 'invalid'; result: ProgressionResult | null; errors: string[] }
  | { status: 'validated'; result: ProgressionResult; errors: [] };

export interface Poe2ProgressionValidationOptions {
  registry: ScopeObligationRegistry;
  /** PoE 2-owned legality, calibration and playable-state checks. */
  adapter: ProgressionAdapter;
}

/**
 * Adapts authored PoE 2 states and transitions to the shared progression contract.
 * The PoE 2 adapter is mandatory: this module does not infer legality or calibration.
 */
export function validatePoe2Progression(
  seed: Poe2BuildSeed,
  options?: Poe2ProgressionValidationOptions,
): Poe2ProgressionValidation {
  if (!seed.transitions?.length) {
    const errors = ['authored transitions are required for progression validation'];
    if (seed.lifecycle === 'draft') {
      return { status: 'legacy-draft-unvalidated', result: null, errors };
    }
    return { status: 'invalid', result: null, errors };
  }
  if (!options) {
    return { status: 'invalid', result: null, errors: ['PoE 2 progression capabilities are unavailable'] };
  }
  if (!seed.scope || !seed.acquisitionMode ||
      seed.progression.some((step) => !step.phase || !step.state)) {
    return {
      status: 'invalid',
      result: null,
      errors: ['transition seeds require scope, acquisitionMode, and a phase/state on every progression step'],
    };
  }

  const input: ProgressionInput = {
    game: 'poe2',
    dataVersion: seed.gameVersion,
    scope: seed.scope,
    mode: seed.acquisitionMode,
    checkpoints: seed.progression.map((step) => ({
      id: step.id,
      order: step.order,
      phase: step.phase!,
      state: step.state!,
      obligations: (options.registry.scopes[seed.scope!] ?? [])
        .filter((obligation) =>
          obligation.phase === step.phase &&
          seed.progression.find((candidate) => candidate.phase === obligation.phase)?.id === step.id)
        .map(({ key }) => key),
    })),
    paths: seed.transitions,
    registry: options.registry,
    adapter: options.adapter,
  };
  const result = validateProgression(input);
  return result.errors.length
    ? { status: 'invalid', result, errors: result.errors }
    : { status: 'validated', result, errors: [] };
}
