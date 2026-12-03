import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { poe1FixtureProvider } from './fixture-provider';
import type { ProviderRecord } from './types';

const fixture = JSON.parse(
  readFileSync(new URL('./fixtures/synthetic-assets.json', import.meta.url), 'utf8'),
) as { records: ProviderRecord[] };
const inventory = JSON.parse(
  readFileSync(new URL('./fixtures/canonical-inventory.json', import.meta.url), 'utf8'),
) as { mappings: Record<string, string> };

describe('PoE 1 fixture provider', () => {
  it('maps only explicit source IDs and reports stable coverage', () => {
    const first = poe1FixtureProvider.ingest(fixture.records, inventory.mappings);
    const reversed = poe1FixtureProvider.ingest([...fixture.records].reverse(), inventory.mappings);

    expect(first.assets.map(({ id }) => id)).toEqual([
      'synthetic-amber-token',
      'synthetic-blue-token',
    ]);
    expect(first.assets.every((asset) => asset.game === 'poe1')).toBe(true);
    expect(first.assets.every((asset) => asset.provenance.source === 'synthetic-fixture')).toBe(true);
    expect(first.coverage).toEqual({
      total: 3,
      mapped: 2,
      unmappedSourceIds: ['fixture-item-unmapped'],
      unusedMappingKeys: ['fixture-unused'],
    });
    expect(reversed.coverage).toEqual(first.coverage);
    expect(reversed.assets.map(({ id }) => id)).toEqual([...first.assets.map(({ id }) => id)].reverse());
  });

  it('rejects duplicate source IDs and invalid canonical IDs', () => {
    const [record] = fixture.records;
    expect(() => poe1FixtureProvider.ingest([record, record], {})).toThrow(/unique/);
    expect(() => poe1FixtureProvider.ingest([record], { [record.sourceId]: 'not valid' })).toThrow(/Invalid PoE 1 canonical/);
  });

  it('rejects distinct source IDs mapped to the same canonical ID', () => {
    const [first, second] = fixture.records;
    expect(() => poe1FixtureProvider.ingest([first, second], {
      [first.sourceId]: 'same-id',
      [second.sourceId]: 'same-id',
    })).toThrow(/Duplicate PoE 1 canonical asset id/);
  });

  it('rejects source IDs with surrounding whitespace', () => {
    const [record] = fixture.records;
    expect(() => poe1FixtureProvider.ingest([{ ...record, sourceId: ` ${record.sourceId} ` }], {}))
      .toThrow(/sourceId must be non-empty and unique/);
  });
});
