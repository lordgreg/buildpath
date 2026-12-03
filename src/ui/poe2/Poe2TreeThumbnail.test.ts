import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./Poe2TreeThumbnail.tsx', import.meta.url), 'utf8');

describe('PoE 2 passive tree interaction', () => {
  it('uses one keyboard stop and cycles only authored allocated nodes', () => {
    expect(source).toContain('tabIndex={0}');
    expect(source).toMatch(/const navigable = positioned\.filter\(\(node\) => allocated\.has\(node\.id\) \|\| previous\.has\(node\.id\)\)/);
    expect(source).toContain("event.key === 'ArrowRight' || event.key === 'ArrowDown'");
    expect(source).toContain('const start = current < 0 ? (direction > 0 ? -1 : 0) : current');
    expect(source).toContain('setActiveNode(navigable[(start + direction + navigable.length) % navigable.length]!.id)');
  });

  it('renders stage differences from explicit allocation IDs and uses shared tooltip', () => {
    expect(source).toContain("import Tooltip from '../Tooltip.tsx'");
    expect(source).toContain('previousNodes?: readonly string[]');
    expect(source).toContain("'New allocation'");
    expect(source).toContain("'Refunded'");
    expect(source).toContain('allocated.has(node.id) ? previous.has(node.id)');
    expect(source).not.toMatch(/image|artwork|infer/i);
  });
});
