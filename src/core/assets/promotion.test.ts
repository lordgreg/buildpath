import { describe, expect, it, vi } from 'vitest';

vi.mock('./promotion-policy', () => ({
  isPromotionAuthorized: vi.fn(() => true),
}));

import * as promotion from './promotion';
import type { Asset } from './types';
import type { PromotionIo } from './promotion';

const asset: Asset = {
  game: 'poe1',
  id: 'synthetic',
  name: 'Synthetic',
  representation: { kind: 'glyph' },
  provenance: { source: 'synthetic', license: 'unset' },
};

describe('registry promotion boundary', () => {
  it('does not expose the atomic writer', () => {
    expect('writeRegistryAtomically' in promotion).toBe(false);
  });

  it('preserves the prior snapshot and cleans staging after rename failure', async () => {
    let snapshot = 'last-valid';
    const staged = new Map<string, string>();
    const io: PromotionIo = {
      async writeFile(path, contents) { staged.set(path, contents); },
      async rename(from, to) {
        if (to === 'registry') throw new Error('rename failure');
        snapshot = staged.get(from)!;
      },
      async unlink(path) { staged.delete(path); },
    };

    await expect(promotion.promoteLastValidRegistry({
      registryPath: 'registry',
      candidate: [asset],
      game: 'poe1',
      provider: { providerId: 'source', fixtureOnly: false },
      requires: ['cache'],
    }, io)).rejects.toThrow('rename failure');
    expect(snapshot).toBe('last-valid');
    expect(staged.size).toBe(0);
  });

  it('rejects malformed primary and variant representations before staging', () => {
    expect(() => promotion.validatePromotionCandidate([
      { ...asset, representation: { kind: 'sprite' } } as Asset,
    ], 'poe1')).toThrow('format is required');
    expect(() => promotion.validatePromotionCandidate([
      { ...asset, variants: [{ id: 'alternate', representation: { kind: 'texture' } }] } as Asset,
    ], 'poe1')).toThrow('format is required');
  });

  it('preserves the old registry when the staged write fails', async () => {
    let snapshot = 'last-valid';
    const io: PromotionIo = {
      async writeFile() { throw new Error('write failure'); },
      async rename() { snapshot = 'replaced'; },
      async unlink() {},
    };
    await expect(promotion.promoteLastValidRegistry({
      registryPath: 'registry', candidate: [asset], game: 'poe1',
      provider: { providerId: 'source', fixtureOnly: false }, requires: ['cache'],
    }, io)).rejects.toThrow('write failure');
    expect(snapshot).toBe('last-valid');
  });
});
