/**
 * Asset Registry Validation — core validation logic for the asset registry.
 *
 * Enforces:
 *   - Game-qualified identifier uniqueness within each game
 *   - No duplicate aliases within a game
 *   - Invalid identifier rejection (spaces, special chars)
 *   - Cross-game resolution prevention (same name in different games is OK
 *     only when game-qualified)
 *   - Provenance/license metadata integrity
 *   - Deterministic error ordering
 */

import type {
  Asset,
  AssetError,
  AssetErrorCode,
  AssetProvenance,
  AssetRepresentationMeta,
  AssetVariant,
  AssetRegistry,
} from './types';
import { AssetErrorCode as Code } from './types';

const VALID_REPRESENTATION_KINDS = [
  'sprite',
  'texture',
  'node-frame',
  'glyph',
  'card',
  'divination-card',
] as const;

function compareCodeUnits(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function validateRepresentation(
  value: unknown,
  id: string,
  game: Asset['game'],
  label: string,
): AssetError[] {
  const errors: AssetError[] = [];
  const invalid = (message: string) => {
    errors.push({
      code: Code.InvalidRepresentation,
      message: `${label} ${message}`,
      id,
      game,
    });
  };

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid('must be an object');
    return errors;
  }

  const representation = value as Record<string, unknown>;
  for (const key of Object.keys(representation)) {
    if (!['kind', 'size', 'format'].includes(key)) {
      invalid(`has unsupported field "${key}"`);
    }
  }

  const kind = representation.kind;
  if (
    typeof kind !== 'string' ||
    !VALID_REPRESENTATION_KINDS.includes(kind as (typeof VALID_REPRESENTATION_KINDS)[number])
  ) {
    invalid(`has invalid kind "${String(kind)}"`);
  }

  const size = representation.size;
  if (
    size !== undefined &&
    (!Array.isArray(size) ||
      size.length !== 2 ||
      size.some((dimension) => !Number.isInteger(dimension) || dimension <= 0))
  ) {
    invalid('size must contain exactly two positive integers');
  }

  const format = representation.format;
  if (
    format !== undefined &&
    (typeof format !== 'string' || format.trim().length === 0)
  ) {
    invalid('format must be a non-empty string when provided');
  }
  if (
    (kind === 'sprite' || kind === 'texture') &&
    (typeof format !== 'string' || format.trim().length === 0)
  ) {
    invalid(`kind "${kind}" requires a non-empty format`);
  }

  return errors;
}

/**
 * Validate that an asset id does not contain characters that could cause
 * ambiguity in game-qualified form (spaces, quotes).
 */
function isValidAssetId(id: string): boolean {
  return /^[a-zA-Z0-9_.\-]+$/.test(id);
}

/**
 * Validate a single asset entry against the registry constraints.
 *
 * @param asset The asset to validate
 * @param allExistingAssets All assets in the registry, grouped by game
 * @returns Array of validation errors (empty = valid)
 */
export function validateAsset(
  asset: Asset,
  allExistingAssets: { poe1: Map<string, Asset>; poe2: Map<string, Asset> } = {
    poe1: new Map(),
    poe2: new Map(),
  },
): AssetError[] {
  const errors: AssetError[] = [];

  // --- Required field: game ---
  if (!asset.game) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.game is required',
      id: asset.id ?? 'undefined',
      game: '??',
    });
    return errors; // cannot meaningfully continue without a game
  }

  if (asset.game !== 'poe1' && asset.game !== 'poe2') {
    errors.push({
      code: Code.InvalidIdentifier,
      message: `invalid game "${asset.game}"; must be "poe1" or "poe2"`,
      id: asset.id,
    });
    // Continue with other checks where possible, but game is invalid
  }

  // --- Required field: id ---
  if (!asset.id) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.id is required',
      id: 'undefined',
      game: asset.game,
    });
    // Can't check duplicates without an id
    return errors;
  }

  if (!isValidAssetId(asset.id)) {
    errors.push({
      code: Code.InvalidIdentifier,
      message: `asset id contains invalid characters: "${asset.id}"`,
      id: asset.id,
    });
  }

  errors.push(
    ...validateRepresentation(asset.representation, asset.id, asset.game, 'asset representation'),
  );

  // --- Check duplicate ID within the same game ---
  const gameMap = allExistingAssets[asset.game];
  if (gameMap && gameMap.has(asset.id)) {
    errors.push({
      code: Code.DuplicateId,
      message: `duplicate asset id within game ${asset.game}: "${asset.id}"`,
      id: asset.id,
      game: asset.game,
    });
  }

  // --- Check duplicate aliases within the same game ---
  // First, check for duplicate aliases within the same asset's aliases array
  if (asset.aliases && asset.aliases.length > 0) {
    const seenAliases = new Set<string>();
    for (const alias of asset.aliases) {
      if (seenAliases.has(alias)) {
        errors.push({
          code: Code.DuplicateAlias,
          message: `duplicate alias "${alias}" within asset ${asset.id}`,
          alias,
          game: asset.game,
        });
      }
      seenAliases.add(alias);
    }
  }

  // Then, check for duplicate aliases against existing assets in the same game
  if (asset.aliases && asset.aliases.length > 0) {
    const gameMap = allExistingAssets[asset.game];
    for (const alias of asset.aliases) {
      // Skip if the alias is the asset's own id (shouldn't happen but guard)
      if (alias === asset.id) continue;
      if (gameMap && gameMap.has(alias)) {
        // Avoid reporting the same duplicate twice
        if (!errors.some((e) => e.alias === alias && e.code === Code.DuplicateAlias)) {
          errors.push({
            code: Code.DuplicateAlias,
            message: `duplicate alias "${alias}" within game ${asset.game}`,
            alias,
            game: asset.game,
          });
        }
      }
    }
  }

  // --- Provenance validation ---
  if (!asset.provenance) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.provenance is required',
      id: asset.id,
      game: asset.game,
    });
  } else {
    const p = asset.provenance;
    if (typeof p.source !== 'string' || p.source.trim().length === 0) {
      errors.push({
        code: Code.MissingRequiredField,
        message: 'provenance.source is required when provenance is provided',
        id: asset.id,
        game: asset.game,
      });
    } else {
      // Validate license field if present
      if (p.license !== undefined && typeof p.license !== 'string') {
        errors.push({
          code: Code.InvalidProvenance,
          message: 'provenance.license must be a string',
          id: asset.id,
          game: asset.game,
        });
      }
    }
    if (
      p.checksum !== undefined &&
      (typeof p.checksum !== 'string' || !/^[a-fA-F0-9]{64}$/.test(p.checksum))
    ) {
      errors.push({
        code: Code.InvalidProvenance,
        message: 'provenance.checksum must be a 64-character SHA-256 hex string',
        id: asset.id,
        game: asset.game,
      });
    }
  }

  // --- Variants validation ---
  if (asset.variants && asset.variants.length > 0) {
    const seenVariantIds = new Set<string>();
    for (const variant of asset.variants) {
      if (!variant.id) {
        errors.push({
          code: Code.MissingRequiredField,
          message: 'variant missing "id"',
          id: asset.id,
          game: asset.game,
        });
        continue;
      }
      if (seenVariantIds.has(variant.id)) {
        errors.push({
          code: Code.DuplicateAlias, // reusing code for duplicate variant ids
          message: `duplicate variant id "${variant.id}" within asset ${asset.id}`,
          alias: variant.id,
          game: asset.game,
        });
      }
      seenVariantIds.add(variant.id);

      if (!isValidAssetId(variant.id)) {
        errors.push({
          code: Code.InvalidIdentifier,
          message: `variant id contains invalid characters: "${variant.id}"`,
          id: asset.id,
          game: asset.game,
        });
      }

      errors.push(
        ...validateRepresentation(
          variant.representation,
          asset.id,
          asset.game,
          `variant "${variant.id}" representation`,
        ),
      );
    }
  }

  // --- Name validation ---
  if (!asset.name || asset.name.length === 0) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.name is required',
      id: asset.id,
      game: asset.game,
    });
  }

  // --- Sort errors deterministically ---
  if (errors.length > 0) {
    errors.sort((a, b) => {
      const sortKey = (e: AssetError) =>
        [e.code, e.game ?? '', e.id ?? '', e.alias ?? '', e.field ?? '', e.message].join(':');
      return compareCodeUnits(sortKey(a), sortKey(b));
    });
  }

  return errors;
}

/**
 * Validate the complete asset registry.
 *
 * Checks:
 *   - No duplicate asset IDs within each game
 *   - No duplicate aliases within each game
 *   - No cross-game resolution conflicts (same alias mapping to different games)
 *   - All asset entries have required fields
 *   - Provenance metadata integrity
 *   - Variant consistency
 *
 * @param registry The complete asset registry to validate
 * @returns Array of validation errors (empty = valid)
 */
export function validateRegistry(
  registry: AssetRegistry,
): AssetError[] {
  const errors: AssetError[] = [];

  // Build per-game asset maps from the registry
  const gameAssets: {
    poe1: Map<string, Asset>;
    poe2: Map<string, Asset>;
  } = {
    poe1: new Map(),
    poe2: new Map(),
  };

  const aliasOwners = new Map<string, Map<string, string>>();
  for (const [game, gameMap] of registry.assets.entries()) {
    if (game !== 'poe1' && game !== 'poe2') {
      errors.push({
        code: Code.InvalidIdentifier,
        message: `invalid game in registry: "${game}"`,
      });
      continue;
    }

    for (const [id, asset] of gameMap.entries()) {
      if (asset.game !== game) {
        errors.push({
          code: Code.InvalidIdentifier,
          message: `asset game "${asset.game}" does not match registry game "${game}"`,
          id: asset.id,
          game,
        });
      }
      if (asset.id !== id) {
        errors.push({
          code: Code.InvalidIdentifier,
          message: `asset id "${asset.id}" does not match registry key "${id}"`,
          id: asset.id,
          game,
        });
      }

      // Validate each asset
      const assetErrors = validateAsset(asset, {
        poe1: gameAssets.poe1,
        poe2: gameAssets.poe2,
      });
      errors.push(...assetErrors);

      // Invalid key/game mismatches must not participate in duplicate checks.
      if (asset.game !== game || asset.id !== id) continue;
      gameAssets[game].set(id, asset);

      for (const alias of asset.aliases ?? []) {
        let owners = aliasOwners.get(game);
        if (!owners) aliasOwners.set(game, owners = new Map());
        const owner = owners.get(alias);
        if (owner && owner !== id) {
          if (errors.some((error) =>
            error.code === Code.DuplicateAlias && error.alias === alias && error.game === game
          )) continue;
          errors.push({
            code: Code.DuplicateAlias,
            message: `duplicate alias "${alias}" within game ${game}`,
            alias,
            game,
          });
        } else {
          owners.set(alias, id);
        }
      }
    }
  }

  // Alias names share a namespace with canonical IDs within each game.
  for (const [game, gameMap] of registry.assets.entries()) {
    if (game !== 'poe1' && game !== 'poe2') continue;
    const canonicalIds = new Set(
      [...gameMap].filter(([id, asset]) => asset.game === game && asset.id === id).map(([id]) => id),
    );
    for (const [id, asset] of gameMap) {
      if (asset.game !== game || asset.id !== id) continue;
      for (const alias of asset.aliases ?? []) {
        if (!canonicalIds.has(alias)) continue;
        if (errors.some((error) =>
          error.code === Code.DuplicateAlias && error.alias === alias && error.game === game
        )) continue;
        errors.push({
          code: Code.DuplicateAlias,
          message: `alias "${alias}" conflicts with an asset id within game ${game}`,
          alias,
          game,
        });
      }
    }
  }

  // The legacy aliasMap is unqualified, so cross-game collisions cannot be
  // represented there. They are valid registry data only if resolved by game.

  // --- Sort errors deterministically ---
  if (errors.length > 0) {
    errors.sort((a, b) => {
      const sortKey = (e: AssetError) =>
        [e.code, e.game ?? '', e.id ?? '', e.alias ?? '', e.field ?? '', e.message].join(':');
      return compareCodeUnits(sortKey(a), sortKey(b));
    });
  }

  return errors;
}

/**
 * Build a blank/empty AssetRegistry with the given meta.
 */
export function createEmptyRegistry(meta: { version: string; generatedAt: string }): AssetRegistry {
  return {
    assets: new Map([
      ['poe1', new Map()],
      ['poe2', new Map()],
    ]),
    meta,
    aliasMap: new Map(),
  };
}

export type {
  Asset,
  AssetVariant,
  AssetRepresentationMeta,
  AssetProvenance,
  AssetRegistry,
  AssetError,
  AssetErrorCode,
};
