/**
 * Asset Registry Compilation — deterministic output generation from the asset
 * registry.
 *
 * Responsibilities:
 *   - Stable ordering of assets and aliases (independent of input order)
 *   - Generating game-qualified identifier lookups
 *   - Producing deterministic checksums for provenance
 *   - Emitting structured metadata for use by the filter emitter and UI
 *   - Never resolving to the wrong game (game qualification enforced at compile time)
 */

import type {
  Asset,
  AssetVariant,
  AssetRepresentationMeta,
  AssetProvenance,
  AssetRegistry,
  AssetError,
  GameId,
} from './types';
import {
  AssetErrorCode,
  parseQualifiedAssetId,
} from './types';
import { validateAsset, validateRegistry } from './validate';

const compareIds = (left: string, right: string) =>
  left < right ? -1 : left > right ? 1 : 0;

/**
 * Compile the asset registry into a deterministic, serialised form.
 *
 * The output is guaranteed to be byte-identical given the same input assets
 * in any order, because:
 *   1. Assets are sorted by (game, id) before emission
 *   2. Aliases are sorted within each asset
 *   3. Variants are sorted by id
 *   4. Provenance fields are emitted in a stable order
 *   5. No randomisation is involved
 *
 * @param registry The asset registry to compile
 * @returns A compiled, deterministic representation of the registry
 * @throws {AssetError[]} If the registry has validation errors
 */
export function compileRegistry(
  registry: AssetRegistry,
): {
  registry: AssetRegistry;
  errors: AssetError[];
} {
  const errors = validateRegistry(registry);
  if (errors.length > 0) {
    return { registry, errors };
  }

  // Build a fresh registry with sorted data for deterministic output
  const sortedAssets = new Map<
    GameId,
    Map<string, Asset>
  >();

  // Process each game's assets in sorted order
  for (const game of ['poe1', 'poe2'] as GameId[]) {
    const gameMap = registry.assets.get(game);
    if (!gameMap) continue;

    const sortedIds = Array.from(gameMap.keys()).sort();
    const sortedMap = new Map<string, Asset>();

    for (const id of sortedIds) {
      const asset = gameMap.get(id)!;

      // Sort aliases deterministically
      const sortedAliases = asset.aliases
        ? [...asset.aliases].sort()
        : [];

      // Sort variants by id deterministically
      const sortedVariants = asset.variants
        ? [...asset.variants].sort((a, b) => compareIds(a.id!, b.id!))
        : [];

      // Build a canonical asset with sorted fields
      const canonicalAsset: Asset = {
        game: asset.game,
        id: asset.id,
        name: asset.name,
        description: asset.description,
        representation: asset.representation,
        aliases: sortedAliases,
        variants: sortedVariants,
        provenance: asset.provenance,
        tags: asset.tags
          ? [...asset.tags].sort()
          : undefined,
      };

      sortedMap.set(id, canonicalAsset);
    }

    if (sortedMap.size > 0) {
      sortedAssets.set(game, sortedMap);
    }
  }

  // Build compiled output
  const aliasMap = new Map<string, readonly [GameId, string]>();
  const ambiguousAliases = new Set<string>();
  for (const [game, assets] of sortedAssets) {
    for (const asset of assets.values()) {
      for (const alias of asset.aliases ?? []) {
        if (aliasMap.has(alias)) {
          aliasMap.delete(alias);
          ambiguousAliases.add(alias);
        } else if (!ambiguousAliases.has(alias)) {
          aliasMap.set(alias, [game, asset.id]);
        }
      }
    }
  }

  const compiledRegistry: AssetRegistry = {
    assets: sortedAssets,
    meta: registry.meta,
    aliasMap,
  };

  return { registry: compiledRegistry, errors };
}

/**
 * Generate a deterministic cache key / checksum for an asset entry.
 * This is based on the canonical representation of the asset, independent
 * of input order.
 */
export function assetChecksum(asset: Asset): string {
  const normalizeRepresentation = (representation: AssetRepresentationMeta) => ({
    kind: representation.kind,
    size: representation.size ? [...representation.size] : undefined,
    format: representation.format,
  });
  const canonical = {
    game: asset.game,
    id: asset.id,
    name: asset.name,
    description: asset.description,
    representation: normalizeRepresentation(asset.representation),
    aliases: [...(asset.aliases ?? [])].sort(),
    variants: [...(asset.variants ?? [])]
      .sort((a, b) => compareIds(a.id, b.id))
      .map((variant) => ({
        id: variant.id,
        representation: normalizeRepresentation(variant.representation),
        isDefault: variant.isDefault,
      })),
    provenance: {
      source: asset.provenance?.source,
      sourceVersion: asset.provenance?.sourceVersion,
      checksum: asset.provenance?.checksum,
      license: asset.provenance?.license,
      retrievedAt: asset.provenance?.retrievedAt,
    },
    tags: [...(asset.tags ?? [])].sort(),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(canonical));
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  // This is a deterministic cache key, not a cryptographic source checksum.
  return btoa(binary).replace(/=+$/, '');
}

/**
 * Resolve an asset by a game-qualified identifier.
 * Returns the asset if found, or null if not found / wrong game.
 */
export function resolveAssetByQualifiedId(
  registry: AssetRegistry,
  qualifiedId: string,
): Asset | null {
  const parsed = parseQualifiedAssetId(qualifiedId);
  if (!parsed) return null;

  const gameMap = registry.assets.get(parsed.game);
  if (!gameMap) return null;

  return gameMap.get(parsed.id) || null;
}

/**
 * Resolve an alias to its (game, asset id) mapping.
 * Returns null if the alias is not found or resolves to the wrong game.
 */
export function resolveAlias(
  registry: AssetRegistry,
  alias: string,
): readonly [GameId, string] | null {
  const owners: Array<[GameId, string]> = [];
  for (const [game, assets] of registry.assets) {
    for (const asset of assets.values()) {
      if (asset.aliases?.includes(alias)) owners.push([game, asset.id]);
    }
  }
  if (owners.length > 1) return null;
  if (owners.length === 1) return owners[0];
  const entry = registry.aliasMap.get(alias);
  if (!entry) return null;

  // Verify the alias is still consistent with the registry
  const asset = resolveAssetByQualifiedId(registry, `${entry[0]}:${entry[1]}`);
  if (!asset || !asset.aliases?.includes(alias)) return null;

  return entry;
}

/** Create a new empty asset registry with the given meta. */
export function createEmptyRegistry(
  meta: { version: string; generatedAt: string },
): AssetRegistry {
  return {
    assets: new Map([
      ['poe1', new Map()],
      ['poe2', new Map()],
    ]),
    meta,
    aliasMap: new Map(),
  };
}

/** Add an asset to the registry, checking for duplicates and alias conflicts. */
export function addAssetToRegistry(
  registry: AssetRegistry,
  asset: Asset,
): AssetError[] {
  const errors = validateAsset(asset, {
    poe1: registry.assets.get('poe1') ?? new Map(),
    poe2: registry.assets.get('poe2') ?? new Map(),
  });

  if (errors.length > 0) {
    return errors;
  }

  const gameMap = registry.assets.get(asset.game);
  if (!gameMap) {
    return [{
      code: AssetErrorCode.InvalidIdentifier,
      message: `registry has no asset map for game "${asset.game}"`,
      id: asset.id,
      game: asset.game,
    }];
  }
  const aliasErrors: AssetError[] = [];
  const seenAliases = new Set<string>();
  if ([...gameMap.values()].some((existing) => existing.aliases?.includes(asset.id))) {
    aliasErrors.push({
      code: AssetErrorCode.DuplicateAlias,
      message: `asset id "${asset.id}" conflicts with an existing alias within game ${asset.game}`,
      alias: asset.id,
      game: asset.game,
    });
  }
  for (const alias of asset.aliases ?? []) {
    if (seenAliases.has(alias)) {
      aliasErrors.push({ code: AssetErrorCode.DuplicateAlias, message: `duplicate alias "${alias}" within asset ${asset.id}`, alias, game: asset.game });
      continue;
    }
    seenAliases.add(alias);
    if (alias === asset.id || gameMap.has(alias)) {
      aliasErrors.push({ code: AssetErrorCode.DuplicateAlias, message: `alias "${alias}" conflicts within game ${asset.game}`, alias, game: asset.game });
    }
    if ([...gameMap.values()].some((existing) => existing.aliases?.includes(alias))) {
      aliasErrors.push({ code: AssetErrorCode.DuplicateAlias, message: `alias "${alias}" already exists within game ${asset.game}`, alias, game: asset.game });
    }
  }
  if (aliasErrors.length) return aliasErrors;

  // All checks are complete before the first mutation.
  (gameMap as Map<string, Asset>).set(asset.id, asset);
  const aliases = registry.aliasMap as Map<string, readonly [GameId, string]>;
  for (const alias of asset.aliases ?? []) {
    const matches = [...registry.assets].flatMap(([game, assets]) =>
      [...assets.values()].filter((existing) => existing.aliases?.includes(alias)).map((existing) => [game, existing.id] as const),
    );
    if (matches.length === 1) aliases.set(alias, [asset.game, asset.id]);
    else aliases.delete(alias);
  }
  return [];
}

// Export a convenience type for the schema
export type {
  Asset,
  AssetVariant,
  AssetRepresentationMeta,
  AssetProvenance,
  AssetRegistry,
  AssetError,
  AssetErrorCode,
};
