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
const poe2Asset: Asset = { ...asset, game: 'poe2', id: 'poe2-synthetic' };

describe('registry promotion boundary', () => {
  it('does not expose the atomic writer', () => {
    expect('writeRegistryAtomically' in promotion).toBe(false);
  });

  it('preserves the prior snapshot and cleans staging after rename failure', async () => {
    let snapshot = 'last-valid';
    const staged = new Map<string, string>();
    const io: PromotionIo = {
      async readFile() { return JSON.stringify({ meta: { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z' }, assets: {} }); },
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
    ], 'poe1')).toThrow('requires a non-empty format');
    expect(() => promotion.validatePromotionCandidate([
      { ...asset, variants: [{ id: 'alternate', representation: { kind: 'texture' } }] } as Asset,
    ], 'poe1')).toThrow('requires a non-empty format');
  });

  it('leaves existing registry bytes unchanged when candidate validation fails', async () => {
    let registryFile = JSON.stringify({
      meta: { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z' },
      assets: { poe2: { 'keep-poe2': poe2Asset } },
    });
    const before = registryFile;
    const staged = new Map<string, string>();
    const io: PromotionIo = {
      async readFile() { return registryFile; },
      async writeFile(path, contents) { staged.set(path, contents); },
      async rename(from) { registryFile = staged.get(from)!; },
      async unlink(path) { staged.delete(path); },
    };

    await expect(promotion.promoteLastValidRegistry({
      registryPath: 'registry',
      candidate: [{ ...asset, id: 'invalid id' }],
      game: 'poe1',
      provider: { providerId: 'source', fixtureOnly: false },
      requires: ['cache'],
    }, io)).rejects.toThrow('invalid characters');
    expect(registryFile).toBe(before);
    expect(staged.size).toBe(0);
  });

  it('preserves the old registry when the staged write fails', async () => {
    let snapshot = 'last-valid';
    const io: PromotionIo = {
      async readFile() { return JSON.stringify({ meta: { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z' }, assets: {} }); },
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

  it.each([
    ['poe1', asset, poe2Asset],
    ['poe2', poe2Asset, asset],
  ] as const)('replaces only %s entries and preserves other game and metadata', async (game, candidate, otherGameAsset) => {
    const meta = { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z', sourceTree: 'pinned-tree' };
    const otherGame = otherGameAsset.game;
    const staged = new Map<string, string>();
    let snapshot = JSON.stringify({
      meta,
      assets: {
        [game]: { old: { ...candidate, id: 'old' } },
        [otherGame]: { [otherGameAsset.id]: otherGameAsset },
      },
    });
    const io: PromotionIo = {
      async readFile() { return snapshot; },
      async writeFile(path, contents) { staged.set(path, contents); },
      async rename(from, to) {
        if (to !== 'registry') throw new Error('unexpected destination');
        snapshot = staged.get(from)!;
      },
      async unlink() {},
    };

    await promotion.promoteLastValidRegistry({
      registryPath: 'registry',
      candidate: [{ ...candidate, id: 'replacement' }],
      game,
      provider: { providerId: 'source', fixtureOnly: false },
      requires: ['cache'],
    }, io);
    const promoted = JSON.parse(snapshot);
    expect(promoted.meta).toEqual(meta);
    expect(promoted.assets[game]).toEqual({
      replacement: promotion.validatePromotionCandidate([{ ...candidate, id: 'replacement' }], game)[0],
    });
    expect(promoted.assets[otherGame]).toEqual({ [otherGameAsset.id]: otherGameAsset });
  });

  it.each([
    ['malformed JSON', async () => '{'],
    ['invalid registry', async () => JSON.stringify({ meta: {}, assets: {} })],
    ['missing registry', async () => { throw new Error('not found'); }],
  ])('does not stage promotion when the existing registry is %s', async (_label, readFile) => {
    const writeFile = vi.fn<PromotionIo['writeFile']>();
    const io: PromotionIo = { readFile, writeFile, async rename() {}, async unlink() {} };
    await expect(promotion.promoteLastValidRegistry({
      registryPath: 'registry',
      candidate: [asset],
      game: 'poe1',
      provider: { providerId: 'source', fixtureOnly: false },
      requires: ['cache'],
    }, io)).rejects.toThrow();
    expect(writeFile).not.toHaveBeenCalled();
  });
});
