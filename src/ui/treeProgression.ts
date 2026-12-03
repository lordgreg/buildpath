import type { TreeView } from '../core/builds/types.ts';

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
