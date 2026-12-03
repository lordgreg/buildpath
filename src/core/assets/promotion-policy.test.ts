import { describe, expect, it, vi } from 'vitest';
import { promoteLastValidRegistry } from './promotion';
import type { Asset } from './types';
import type { PromotionIo } from './promotion';

const synthetic: Asset = {
  game: 'poe1',
  id: 'synthetic',
  name: 'Synthetic',
  representation: { kind: 'glyph' },
  provenance: { source: 'synthetic', license: 'unset' },
};

describe('promotion permission policy', () => {
  it('denies promotion while the policy is empty, without touching storage', async () => {
    const writeFile = vi.fn<PromotionIo['writeFile']>();
    const readFile = vi.fn<PromotionIo['readFile']>();
    const rename = vi.fn<PromotionIo['rename']>();
    const unlink = vi.fn<PromotionIo['unlink']>();
    await expect(promoteLastValidRegistry({
      registryPath: 'registry',
      candidate: [synthetic],
      game: 'poe1',
      provider: { providerId: 'approved-looking-source', fixtureOnly: false },
      requires: ['cache'],
    }, { readFile, writeFile, rename, unlink })).rejects.toThrow('Permission policy does not authorize promotion');
    expect(readFile).not.toHaveBeenCalled();
    expect(writeFile).not.toHaveBeenCalled();
    expect(rename).not.toHaveBeenCalled();
    expect(unlink).not.toHaveBeenCalled();
  });
});
