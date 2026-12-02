import generated from '../../generated/poe2/presets.json';
import { preparePoe2StarterFilter } from '../../core/filter/poe2/starter.ts';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import { poe2FilterFileName, validatePoe2ArtifactOwnership } from '../../sync/poe2File.ts';
import { APP_VERSION } from '../../version.ts';
import type { Poe2Evaluator, StyleFields } from '../demo/poe2/Poe2ClipboardView.tsx';
import { describePoe2Selection, poe2CatalogueIds, toPoe2Catalogue } from './catalogue.ts';
import { validatePoe2CandidateState, type Poe2CandidateState } from './candidateState.ts';
import { validatePoe2MyRules } from './poe2Registry.ts';

const adapted = toPoe2Catalogue(generated);
export const POE2_LOCAL_CATALOGUE = adapted.ok ? adapted.catalogue : null;
export const POE2_LOCAL_CATALOGUE_IDS = POE2_LOCAL_CATALOGUE
  ? poe2CatalogueIds(POE2_LOCAL_CATALOGUE)
  : undefined;
export const POE2_PRESET_VERSION = generated.version;

const FORMAT_VERSION = 1;

function failure(message: string) {
  return { ok: false as const, diagnostics: [{ line: 0, message }] };
}

export function compileLocalPoe2Filter(input: {
  state: Poe2CandidateState;
  rules: readonly Record<string, unknown>[];
}) {
  if (!POE2_LOCAL_CATALOGUE || !POE2_LOCAL_CATALOGUE_IDS) {
    return failure('The PoE 2 starter catalogue could not be loaded.');
  }
  const state = validatePoe2CandidateState(input.state, POE2_LOCAL_CATALOGUE_IDS);
  if (!state) return failure('This PoE 2 preset selection is unavailable.');
  const rules = validatePoe2MyRules(input.rules);
  if (!rules.ok) return failure(rules.errors.join(' '));
  const custom: Poe2Rule[] = rules.validRules.map((rule) => ({
    action: 'Show',
    conditions: typeof rule.Class === 'string'
      ? [{ condition: 'Class', operator: '==', value: rule.Class }]
      : [{ condition: 'BaseType', operator: '==', value: rule.BaseType as string }],
    styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }],
  }));
  const header = [
    `# BuildPath ${APP_VERSION} - filter format ${FORMAT_VERSION}`,
    '# Game: poe2',
    `# Presets: ${POE2_PRESET_VERSION}`,
    '# Candidate: local-only',
  ];
  const prepared = preparePoe2StarterFilter(state, custom, header);
  if (!prepared.ok) return prepared;

  const title = describePoe2Selection(POE2_LOCAL_CATALOGUE, state).title;
  const artifact = validatePoe2ArtifactOwnership({
    compiled: true,
    game: 'poe2',
    appVersion: APP_VERSION,
    formatVersion: FORMAT_VERSION,
    presetVersion: POE2_PRESET_VERSION,
    fileName: poe2FilterFileName(`${title}-${state.phase}-${state.strictness}`),
    text: prepared.text,
  });
  if (!artifact.ok) return failure(`PoE 2 file validation failed: ${artifact.reason}.`);

  const evaluate: Poe2Evaluator = (item) => {
    const result = prepared.evaluate(item);
    if (!result.ok) {
      return { status: 'incomplete', missing: result.diagnostics.map(({ message }) => message) };
    }
    if (!result.match) return { status: 'no-match', reason: 'No compiled rule matched.' };
    const { action, ruleIndex } = result.match;
    const style: StyleFields = {};
    for (const directive of prepared.rules[ruleIndex]?.styles ?? []) {
      if (directive.action === 'SetFontSize') style.fontSize = directive.values[0];
      if (directive.action === 'SetBorderColor' && directive.values.length === 4) {
        style.borderColor = directive.values;
      }
      if (directive.action === 'SetTextColor' && directive.values.length === 4) {
        style.textColor = directive.values;
      }
    }
    return { status: 'matched', action, index: ruleIndex, style };
  };

  return { ok: true as const, artifact: artifact.artifact, notices: prepared.notices, evaluate };
}
