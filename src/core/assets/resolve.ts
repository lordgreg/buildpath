import type { AssetRegistry } from './types';
import type { GameId } from '../games/types';
import {
  assetOperations,
  decideOperations,
  locatorKey,
  type AssetLocator,
  type AssetOperation,
} from './permissions';
import { createPlaceholder, type AssetDescriptor, type AssetEntityType } from './placeholders';

export interface ResolveAssetRequest {
  game: GameId;
  entityType: AssetEntityType;
  /** Asset ID or alias; aliases are resolved only inside the requested game. */
  canonicalId: string;
  /** Select a named variant. An unknown selector fails closed; it never falls back. */
  variantId?: string;
  alt: string;
  /** Required rights for the caller's intended use. */
  operations: readonly AssetOperation[];
}

// Production grants are intentionally unavailable until reviewed evidence is
// committed here. Callers cannot supply authorization policy.
const trustedPolicy = new Map();

export interface ResolveAssetResult {
  descriptor: AssetDescriptor;
  decisions: ReturnType<typeof decideOperations>;
}

export function resolveAsset(
  registry: AssetRegistry,
  locators: ReadonlyMap<string, AssetLocator>,
  request: ResolveAssetRequest,
): ResolveAssetResult {
  if (!isValidOperations(request.operations)) {
    return placeholder(request, 'invalid or empty operation request');
  }

  const gameAssets = registry.assets.get(request.game);
  // Resolve from validated per-game asset data rather than the legacy global
  // aliasMap, which cannot represent aliases shared across games.
  const matches = [...(gameAssets?.entries() ?? [])].filter(([id, asset]) =>
    asset.game === request.game && (id === request.canonicalId
      || asset.id === request.canonicalId || asset.aliases?.includes(request.canonicalId)));
  if (matches.length !== 1) {
    return placeholder(request, 'no unique same-game asset ID or alias');
  }
  const [registryAssetId, asset] = matches[0];
  if (registryAssetId !== asset.id) {
    return placeholder(request, 'registry asset key does not match asset ID');
  }
  const canonicalId = asset.id;
  const canonicalRequest = { ...request, canonicalId };
  const locator = locators.get(locatorKey(request.game, request.entityType, canonicalId));
  if (!locator || locator.game !== request.game
    || locator.entityType !== request.entityType || locator.canonicalId !== canonicalId) {
    return placeholder(canonicalRequest, 'no exact game/entity/canonical-ID locator');
  }

  if (locator.registryAssetId !== registryAssetId) {
    return placeholder(canonicalRequest, 'locator references a different registry asset');
  }
  const representation = request.variantId === undefined
    ? asset.representation
    : asset.variants?.find((variant) => variant.id === request.variantId)?.representation;
  if (!representation || !isValidRepresentation(representation)) {
    return placeholder(canonicalRequest, request.variantId === undefined
      ? 'registry asset missing or has invalid representation'
      : 'requested variant is missing or has invalid representation');
  }

  for (const candidate of [
    locator.local && { kind: 'local' as const, ...locator.local },
    locator.remote && { kind: 'remote' as const, ...locator.remote },
  ]) {
    if (!candidate) continue;
    if (candidate.kind === 'local' && !isSafeRelativePath(candidate.path)) continue;
    const decisions = decideOperations(trustedPolicy, candidate.source, request.operations);
    if (!decisions.every((decision) => decision.state === 'allowed')) continue;
    if (candidate.kind === 'remote' && !request.operations.includes('access')) continue;
    return {
      descriptor: {
        kind: candidate.kind,
        game: request.game,
        entityType: request.entityType,
        canonicalId: request.canonicalId,
        alt: request.alt,
        accessibleLabel: request.alt,
        ...(candidate.kind === 'local' ? { localPath: candidate.path } : { remoteUrl: candidate.url }),
      },
      decisions,
    };
  }
    return placeholder(canonicalRequest, 'no candidate has explicit permission for every requested operation');
}

function isValidOperations(operations: readonly unknown[]): operations is readonly AssetOperation[] {
  return operations.length > 0
    && operations.every((operation) => assetOperations.includes(operation as AssetOperation));
}

function isValidRepresentation(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const allowedFields = new Set(['kind', 'size', 'format']);
  if (Object.keys(record).some((field) => !allowedFields.has(field))) return false;
  const kind = record.kind;
  if (typeof kind !== 'string'
    || !['sprite', 'texture', 'node-frame', 'glyph', 'card', 'divination-card'].includes(kind)) return false;
  if (record.format !== undefined && (typeof record.format !== 'string' || record.format.trim() === '')) return false;
  if ((kind === 'sprite' || kind === 'texture') && record.format === undefined) return false;
  if (record.size !== undefined
    && (!Array.isArray(record.size) || record.size.length !== 2
      || !record.size.every((dimension) => typeof dimension === 'number'
        && Number.isFinite(dimension) && Number.isInteger(dimension) && dimension > 0))) return false;
  return true;
}

function isSafeRelativePath(path: string): boolean {
  return path.length > 0 && !path.startsWith('/') && !path.includes('\\')
    && path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

function placeholder(request: ResolveAssetRequest, reason: string): ResolveAssetResult {
  return {
    descriptor: createPlaceholder(
      request.game,
      request.entityType,
      request.canonicalId,
      request.alt,
      reason,
    ),
    decisions: request.operations.map((operation) => ({
      operation,
      state: 'unresolved' as const,
      evidenceRef: null,
    })),
  };
}

/** Convert a safe relative local path to a URL at the UI boundary. */
export function localAssetUrl(basePath: string, assetPath: string): string {
  if (!isSafeRelativePath(assetPath)) throw new Error('Asset path must be a safe relative path');
  const segments = basePath.split('/').filter(Boolean);
  const base = segments.length ? `/${segments.join('/')}/` : '/';
  const path = assetPath.split('/').map(encodeURIComponent).join('/');
  return `${base}${path}`;
}
