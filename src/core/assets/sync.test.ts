import { describe, expect, it } from 'vitest';
import { poe1FixtureProvider } from './providers/poe1/fixture-provider';
import { createPoe2FixtureProvider } from './providers/poe2/fixture';
import type { Asset } from './types';
import type { Poe2Fixture } from './providers/poe2/types';
import { planAssetSync, runFixtureSync } from './sync';
import { runFixtureSyncInput } from './fixture-runner';
import fixtureData from './providers/poe2/__fixtures__/synthetic-assets.json' with { type: 'json' };

const poe2Fixture = fixtureData as Poe2Fixture;
const fixtureProvider = createPoe2FixtureProvider(poe2Fixture, ['synthetic-gem', 'synthetic-map']);
const prior: Asset = {
  ...fixtureProvider.load().assets[0],
  provenance: { source: 'old-fixture', sourceVersion: '0', license: 'unset' },
};

describe('offline asset synchronization planning', () => {
  it('runs only registered fixture providers and validates optional snapshots without mutation', () => {
    const snapshot = JSON.stringify([prior]);
    const stateBefore = snapshot;
    const output = runFixtureSyncInput({
      providerType: fixtureProvider.providerId,
      mode: 'full',
      fixtureAssets: fixtureProvider.load().assets,
      expectedIds: fixtureProvider.loadSync('full').expectedIds,
      inventoryComplete: true,
      currentSnapshot: snapshot,
    }, { [fixtureProvider.providerId]: fixtureProvider });
    expect(JSON.parse(output).dryRun).toBe(true);
    expect(snapshot).toBe(stateBefore);
    expect(() => runFixtureSyncInput({
      providerType: 'untrusted', mode: 'full', fixtureAssets: [], expectedIds: [],
      inventoryComplete: true,
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('Unknown fixture provider type');
    expect(() => runFixtureSyncInput({
      providerType: fixtureProvider.providerId, mode: 'full', fixtureAssets: [], expectedIds: [],
      inventoryComplete: true, currentSnapshot: '{',
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('malformed JSON');
  });

  it('proposes removals only for complete validated independent full snapshots', () => {
    const independent = { ...fixtureProvider, fixtureOnly: false };
    const fullInput = fixtureProvider.loadSync('full');
    const missingAsset = fullInput.assets[0];
    const remaining = fullInput.assets.slice(1);
    const completeFull = { ...fullInput, assets: remaining, expectedIds: remaining.map(({ id }) => id), inventoryComplete: true };
    expect(planAssetSync(fullInput.assets, completeFull, independent).changes.remove).toContain(missingAsset.id);
    expect(planAssetSync(fullInput.assets, { ...completeFull, mode: 'incremental' }, independent).changes.remove).toEqual([]);
    expect(planAssetSync(fullInput.assets, { ...completeFull, inventoryComplete: false }, independent).changes.remove).toEqual([]);
    expect(planAssetSync(fullInput.assets, completeFull, fixtureProvider).changes.remove).toEqual([]);
  });
  it('is deterministic, dry-run only, and leaves the caller registry untouched', () => {
    const provider = fixtureProvider;
    const state = [prior];
    const before = JSON.stringify(state);
    const first = runFixtureSync(provider, state);
    expect(runFixtureSync(provider, state)).toBe(first);
    expect(JSON.stringify(state)).toBe(before);
    const report = JSON.parse(first);
    expect(report.dryRun).toBe(true);
    expect(report.promotion).toBe('unavailable');
    expect(report.changes).toMatchObject({ add: ['synthetic-map'], provenanceOnly: ['synthetic-gem'] });
  });

  it('does not depend on locale-sensitive object-key comparison', () => {
    const original = String.prototype.localeCompare;
    String.prototype.localeCompare = () => { throw new Error('locale-sensitive comparison used'); };
    try {
      const input = fixtureProvider.loadSync('full');
      expect(() => planAssetSync(input.assets, input, fixtureProvider)).not.toThrow();
    } finally {
      String.prototype.localeCompare = original;
    }
  });

  it('never removes on incremental sync or incomplete full coverage', () => {
    const incomplete = createPoe2FixtureProvider(
      { ...poe2Fixture, records: poe2Fixture.records.filter(({ id }) => id !== 'synthetic-map') },
      ['synthetic-gem', 'synthetic-map'],
    ).loadSync('full');
    const incremental = planAssetSync([prior], { ...incomplete, mode: 'incremental', inventoryComplete: false }, {
      game: 'poe2', providerId: 'fixture', source: 'synthetic', sourceVersion: '1', fixtureOnly: true,
    });
    expect(incremental.changes.remove).toEqual([]);
    const full = planAssetSync([prior], { ...incomplete, mode: 'full', inventoryComplete: false }, {
      game: 'poe2', providerId: 'fixture', source: 'synthetic', sourceVersion: '1', fixtureOnly: true,
    });
    expect(full.changes.remove).toEqual([]);
    expect(full.coverage.valid).toBe(false);
  });

  it('records unchanged assets and keeps game scopes separate', () => {
    const input = poe1FixtureProvider.loadSync('full');
    const report = planAssetSync(input.assets, input, poe1FixtureProvider);
    expect(report.changes.unchanged).toHaveLength(input.assets.length);
    expect(report.game).toBe('poe1');
  });

  it('rejects duplicate IDs in the current registry snapshot', () => {
    expect(() => planAssetSync([prior, { ...prior }], fixtureProvider.loadSync('full'), fixtureProvider))
      .toThrow('Current registry contains duplicate IDs');
  });

  it('rejects invalid IDs before diffing', () => {
    const input = fixtureProvider.loadSync('full');
    const assets = input.assets.map((asset, index) => index === 0 ? { ...asset, id: 'invalid id' } : asset);
    expect(() => planAssetSync([], { ...input, assets }, fixtureProvider))
      .toThrow('asset id contains invalid characters');
  });

  it('rejects malformed required fields before diffing', () => {
    const input = fixtureProvider.loadSync('full');
    const assets = input.assets.map((asset, index) => index === 0 ? { ...asset, name: '' } : asset);
    expect(() => planAssetSync([], { ...input, assets }, fixtureProvider))
      .toThrow('asset.name is required');
  });

  it('rejects malformed primary and variant representations before reporting', () => {
    const input = fixtureProvider.loadSync('full');
    const primary = input.assets.map((asset, index) => index === 0
      ? { ...asset, representation: { kind: 'sprite' as const } }
      : asset);
    expect(() => planAssetSync([], { ...input, assets: primary }, fixtureProvider))
      .toThrow('format is required');

    const variants = input.assets.map((asset, index) => index === 0
      ? { ...asset, variants: [{ id: 'alternate', representation: { kind: 'texture' as const } }] }
      : asset);
    expect(() => runFixtureSyncInput({
      providerType: fixtureProvider.providerId, mode: 'full', fixtureAssets: variants,
      expectedIds: input.expectedIds, inventoryComplete: true,
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('format is required');

    const badSnapshot = JSON.stringify([{ ...prior, variants: [{ id: 'alternate', representation: { kind: 'texture' } }] }]);
    expect(() => runFixtureSyncInput({
      providerType: fixtureProvider.providerId, mode: 'full', fixtureAssets: input.assets,
      expectedIds: input.expectedIds, inventoryComplete: true, currentSnapshot: badSnapshot,
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('format is required');
  });
});
