import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./Poe2TreeThumbnail.tsx', () => ({
  default: ({ nodes, label }: { nodes: readonly string[]; label: string }) =>
    createElement('div', { 'data-tree-label': label }, `Allocated nodes: ${nodes.join(', ')}`),
}));

import { Checkpoint } from './Poe2GuidesPage.tsx';

describe('PoE 2 checkpoint evidence rendering', () => {
  it('renders canonical measurements and allocated node IDs', () => {
    const markup = renderToStaticMarkup(createElement(Checkpoint, {
      checkpoint: {
        id: 'campaign-start',
        passed: true,
        measurements: { life: 1337, hitDps: 4567 },
        allocatedNodeIds: [123, 456],
      },
    }));

    expect(markup).toContain('life');
    expect(markup).toContain('1337');
    expect(markup).toContain('hitDps');
    expect(markup).toContain('4.6k');
    expect(markup).toContain('campaign-start passive tree');
    expect(markup).toContain('Allocated nodes: 123, 456');
  });
});
