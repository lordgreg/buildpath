import { STEP_ROOT_LABELS } from '../core/builds/stepView.ts';
import type { StepViewStep } from '../core/builds/stepView.ts';
import type { GateResult, TreeView } from '../core/builds/types.ts';

export type TreeNodeChange = 'new' | 'retained' | 'refunded';

/** Compare only authored gate allocations; tree artwork is never a data source. */
export function treeProgression(
  current: TreeView,
  previous?: TreeView,
): Map<number, TreeNodeChange> {
  if (!previous) return new Map();
  const currentIds = new Set(current.nodes.map((node) => node.id));
  const previousIds = new Set(previous.nodes.map((node) => node.id));
  const changes = new Map<number, TreeNodeChange>();

  for (const id of currentIds) {
    changes.set(id, previousIds.has(id) ? 'retained' : 'new');
  }
  for (const id of previousIds) {
    if (!currentIds.has(id)) changes.set(id, 'refunded');
  }
  return changes;
}

/** One earlier checkpoint a reader can compare the displayed tree against. */
export interface TreeComparisonOption {
  /** Gate key, stable inside the build and unique per measured checkpoint. */
  gateKey: string;
  tree: TreeView;
  /** Readable step label at the level the gate was actually measured at. */
  label: string;
}

/**
 * "Leveling · Lv 13–28" or "Maps · Lv 90": the authored root and range, with
 * the gate's own level rather than a level inferred from the step.
 */
export function checkpointTreeLabel(
  step: StepViewStep,
  level: number,
): string {
  const range =
    step.root === 'leveling' && step.from < level
      ? `Lv ${step.from}–${level}`
      : `Lv ${level}`;
  return `${STEP_ROOT_LABELS[step.root]} · ${range}`;
}

/**
 * Earlier passing checkpoints whose recorded tree can be the comparison base,
 * nearest first. Eligibility is anchored on the displayed measured checkpoint,
 * not the rail step: an editorial step that falls back to a gate must not offer
 * that same gate as its own comparison. Steps that share a gate key collapse to
 * one option, and a checkpoint without a passing gate and a recorded tree is
 * skipped rather than shown as an empty comparison.
 */
export function checkpointTreeOptions(
  steps: readonly StepViewStep[],
  displayedGateKey: string | undefined,
  gates: Readonly<Record<string, GateResult>> | undefined,
): TreeComparisonOption[] {
  if (!displayedGateKey || !gates) return [];
  const displayed = gates[displayedGateKey];
  if (!displayed?.pass || !displayed.tree) return [];

  const displayedIndex = steps.findIndex(
    (step) => (step.gateKey ?? step.id) === displayedGateKey,
  );
  if (displayedIndex <= 0) return [];

  const seen = new Set<string>();
  const options: TreeComparisonOption[] = [];
  for (let index = displayedIndex - 1; index >= 0; index -= 1) {
    const step = steps[index]!;
    if (!step.measured) continue;
    const gateKey = step.gateKey ?? step.id;
    if (seen.has(gateKey)) continue;
    seen.add(gateKey);
    const gate = gates[gateKey];
    if (!gate?.pass || !gate.tree) continue;
    options.push({
      gateKey,
      tree: gate.tree,
      label: checkpointTreeLabel(step, gate.level),
    });
  }
  return options;
}

/**
 * The chosen comparison when it is still eligible, otherwise the nearest
 * earlier passing checkpoint. A stale choice from another build or gate is
 * ignored instead of silently comparing against a tree that is no longer listed.
 */
export function resolveCheckpointTree(
  options: readonly TreeComparisonOption[],
  selectedGateKey: string | null | undefined,
): TreeComparisonOption | undefined {
  return (
    options.find((option) => option.gateKey === selectedGateKey) ?? options[0]
  );
}
