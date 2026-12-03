import type { Asset, GameId } from './types';
import { validateAssetCandidate, validateAssetRegistryDocument } from './candidate-validation';
import { isPromotionAuthorized } from './promotion-policy';

export interface PermissionEvidence {
  readonly sourceId: string;
  readonly evidenceId: string;
  readonly cache: boolean;
  readonly convert: boolean;
  readonly publicDisplay: boolean;
  readonly redistribute: boolean;
}

export interface PromotionIo {
  readFile(path: string): Promise<string>;
  writeFile(path: string, contents: string, options: { flag: 'wx' }): Promise<void>;
  /** Must atomically replace `to` when both paths are in the same directory/filesystem. */
  rename(from: string, to: string): Promise<void>;
  unlink(path: string): Promise<void>;
}

export interface PromotionRequest {
  readonly registryPath: string;
  readonly candidate: readonly Asset[];
  readonly game: GameId;
  readonly provider: { readonly providerId: string; readonly fixtureOnly: boolean };
  readonly evidence?: PermissionEvidence;
  readonly requires: readonly ('cache' | 'convert' | 'publicDisplay' | 'redistribute')[];
}

/** Validate the entire candidate through the registry compiler before staging. */
export function validatePromotionCandidate(candidate: readonly Asset[], game: GameId): Asset[] {
  if (candidate.some((asset) => asset.game !== game)) {
    throw new Error('Candidate registry failed full validation: mixed game scope');
  }
  return validateAssetCandidate(candidate, game);
}

async function writeRegistryAtomically(
  registryPath: string,
  candidate: readonly Asset[],
  game: GameId,
  io: PromotionIo,
): Promise<void> {
  const existingText = await io.readFile(registryPath);
  let existing: unknown;
  try {
    existing = JSON.parse(existingText);
  } catch {
    throw new Error('Existing registry is not valid JSON');
  }
  validateAssetRegistryDocument(existing);
  const assets = { ...existing.assets, [game]: Object.fromEntries(candidate.map((asset) => [asset.id, asset])) };
  const tempPath = `${registryPath}.stage-${processId()}-${temporarySequence++}`;
  const registry = { meta: existing.meta, assets };
  let staged = false;
  try {
    await io.writeFile(tempPath, `${JSON.stringify(registry, null, 2)}\n`, { flag: 'wx' });
    staged = true;
    await io.rename(tempPath, registryPath);
    staged = false;
  } finally {
    if (staged) {
      try { await io.unlink(tempPath); } catch { /* Preserve the original operation error. */ }
    }
  }
}

/** No reviewed source/use policy currently authorizes public registry writes. */
export async function promoteLastValidRegistry(request: PromotionRequest, io: PromotionIo): Promise<void> {
  if (request.provider.fixtureOnly) throw new Error('Synthetic providers cannot promote registry state');
  const candidate = validatePromotionCandidate(request.candidate, request.game);
  if (!isPromotionAuthorized(request.provider.providerId, request.game, request.requires)) {
    throw new Error('Permission policy does not authorize promotion');
  }
  await writeRegistryAtomically(request.registryPath, candidate, request.game, io);
}

let temporarySequence = 0;
function processId(): number {
  return typeof process === 'undefined' ? 0 : process.pid;
}
