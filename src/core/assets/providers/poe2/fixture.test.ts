import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createPoe2FixtureProvider, serializePoe2Coverage } from './index';
import type { Poe2Fixture, Poe2SyntheticInventory } from './types';

const fixture = JSON.parse(readFileSync(
  new URL('./__fixtures__/synthetic-assets.json', import.meta.url),
  'utf8',
)) as Poe2Fixture;
const inventory = JSON.parse(readFileSync(
  new URL('./__fixtures__/synthetic-inventory.json', import.meta.url),
  'utf8',
)) as Poe2SyntheticInventory;

describe('PoE 2 fixture provider', () => {
  it('imports synthetic records through a separate canonical inventory and reports anchored coverage', () => {
    const provider = createPoe2FixtureProvider(fixture, inventory);
    const result = provider.load();

    expect(provider.id).toBe('synthetic-poe2-fixture');
    expect(result.assets.map(({ game, id, name, provenance }) => [
      game, id, name, provenance.source, provenance.sourceVersion, provenance.license,
    ])).toEqual([
      ['poe2', 'fixture-gem-glyph', 'Synthetic Gem', 'synthetic-poe2-fixture', 'fixture-v1', 'unset'],
      ['poe2', 'fixture-map-texture', 'Synthetic Map', 'synthetic-poe2-fixture', 'fixture-v1', 'unset'],
    ]);
    expect(result.coverage).toEqual({
      inventoryVersion: 1,
      fixtureVersion: 1,
      expected: ['fixture-gem-glyph', 'fixture-map-texture'],
      present: ['fixture-gem-glyph', 'fixture-map-texture'],
      missing: [],
    });
    expect(provider.load()).toEqual(result);
    expect(serializePoe2Coverage(result)).toBe(`{
  "inventoryVersion": 1,
  "fixtureVersion": 1,
  "expected": [
    "fixture-gem-glyph",
    "fixture-map-texture"
  ],
  "present": [
    "fixture-gem-glyph",
    "fixture-map-texture"
  ],
  "missing": []
}
`);
  });

  it('reports absent fixture entries against the independent expected-ID inventory', () => {
    const incompleteFixture: Poe2Fixture = {
      ...fixture,
      records: fixture.records.filter(({ id }) => id !== 'synthetic-map'),
    };
    const result = createPoe2FixtureProvider(incompleteFixture, inventory).load();

    expect(result.coverage).toEqual({
      inventoryVersion: 1,
      fixtureVersion: 1,
      expected: ['fixture-gem-glyph', 'fixture-map-texture'],
      present: ['fixture-gem-glyph'],
      missing: ['fixture-map-texture'],
    });
  });

  it('does not resolve fixture identifiers through PoE 1', () => {
    const { assets } = createPoe2FixtureProvider(fixture, inventory).load();
    expect(assets.every(({ game }) => game === 'poe2')).toBe(true);
    expect(assets.some(({ id }) => id === 'synthetic-poe1-fallback')).toBe(false);
  });

  it('rejects fixtures not explicitly marked synthetic', () => {
    const unmarked = { ...fixture, fixtureType: 'external' } as unknown as Poe2Fixture;
    expect(() => createPoe2FixtureProvider(unmarked, inventory).load()).toThrow(/synthetic fixtures/);
  });

  it('rejects invalid representation metadata and mapping/fixture disagreement', () => {
    const badKind = {
      ...inventory,
      mappings: inventory.mappings.map((mapping) => mapping.id === 'fixture-gem-glyph'
        ? { ...mapping, representation: { kind: 'unknown' } }
        : mapping),
    } as unknown as Poe2SyntheticInventory;
    expect(() => createPoe2FixtureProvider(fixture, badKind).load()).toThrow(/Invalid representation kind/);

    const invalidMetadata = {
      ...inventory,
      mappings: inventory.mappings.map((mapping) => mapping.id === 'fixture-map-texture'
        ? { ...mapping, representation: { kind: 'texture' } }
        : mapping),
    } as Poe2SyntheticInventory;
    expect(() => createPoe2FixtureProvider(fixture, invalidMetadata).load()).toThrow(/requires a non-empty format/);

    const mismatch = {
      ...inventory,
      mappings: inventory.mappings.map((mapping) => mapping.id === 'fixture-gem-glyph'
        ? { ...mapping, representation: { kind: 'sprite' } }
        : mapping),
    } as Poe2SyntheticInventory;
    expect(() => createPoe2FixtureProvider(fixture, mismatch).load()).toThrow(/Representation mismatch/);
  });

  it('rejects duplicate IDs and fixture records without canonical mappings', () => {
    const duplicateInventory: Poe2SyntheticInventory = {
      ...inventory,
      expectedIds: [...inventory.expectedIds, inventory.expectedIds[0]],
    };
    expect(() => createPoe2FixtureProvider(fixture, duplicateInventory).load()).toThrow(/Expected IDs.*duplicates/);

    const unmappedFixture: Poe2Fixture = {
      ...fixture,
      records: [...fixture.records, { id: 'synthetic-extra', name: 'Synthetic Extra', kind: 'glyph' }],
    };
    expect(() => createPoe2FixtureProvider(unmappedFixture, inventory).load()).toThrow(/Unmapped synthetic fixture records/);

    const duplicateFixture: Poe2Fixture = {
      ...fixture,
      records: [...fixture.records, fixture.records[0]],
    };
    expect(() => createPoe2FixtureProvider(duplicateFixture, inventory).load()).toThrow(/Fixture record IDs.*duplicates/);

    const duplicateMapping: Poe2SyntheticInventory = {
      ...inventory,
      mappings: inventory.mappings.map((mapping) => mapping.id === 'fixture-map-texture'
        ? { ...mapping, fixtureId: 'synthetic-gem' }
        : mapping),
    };
    expect(() => createPoe2FixtureProvider(fixture, duplicateMapping).load()).toThrow(/Mapped fixture IDs.*duplicates/);
  });

  it('requires canonical mappings to exactly represent the independent inventory', () => {
    const missingMapping: Poe2SyntheticInventory = {
      ...inventory,
      mappings: inventory.mappings.slice(0, 1),
    };
    expect(() => createPoe2FixtureProvider(fixture, missingMapping).load()).toThrow(/match the independent expected-ID inventory/);
  });
});
