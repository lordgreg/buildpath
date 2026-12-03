import { describe, expect, it } from 'vitest';
import type { TreeView } from '../core/builds/types.ts';
import { treeProgression } from './treeProgression.ts';

function tree(...ids: number[]): TreeView {
  return {
    nodes: ids.map((id) => ({ id, x: id, y: id, notable: false, name: `Node ${id}` })),
    edges: [],
    notables: [],
  };
}

describe('treeProgression', () => {
  it('does not mark nodes at the first checkpoint when no prior allocation exists', () => {
    expect([...treeProgression(tree(1, 2))]).toEqual([]);
  });

  it('marks allocations as retained, new, or refunded between checkpoints', () => {
    expect([...treeProgression(tree(2, 3), tree(1, 2))]).toEqual([
      [2, 'retained'],
      [3, 'new'],
      [1, 'refunded'],
    ]);
  });

  it('treats a missing prior allocation as the first checkpoint', () => {
    expect([...treeProgression(tree(4), undefined)]).toEqual([]);
  });
});
