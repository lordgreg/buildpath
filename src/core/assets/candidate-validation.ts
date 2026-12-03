import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import schema from './asset-registry.schema.json' with { type: 'json' };
import { compileRegistry, createEmptyRegistry } from './compile';
import { validateRegistry } from './validate';
import type { Asset, GameId } from './types';

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

/** Applies semantic validation, JSON Schema validation, and canonical compilation. */
export function validateAssetCandidate(assets: readonly Asset[], game: GameId): Asset[] {
  const registry = createEmptyRegistry({ version: 'candidate', generatedAt: '2026-01-01T00:00:00Z' });
  const gameAssets = registry.assets.get(game)!;
  const ids = new Set<string>();
  const aliases = new Set<string>();
  for (const asset of assets) {
    if (asset.game !== game) throw new Error('Candidate registry failed full validation: mixed game scope');
    if (ids.has(asset.id)) throw new Error(`Candidate registry failed full validation: duplicate ID "${asset.id}"`);
    ids.add(asset.id);
  }
  for (const asset of assets) {
    for (const alias of asset.aliases ?? []) {
      if (aliases.has(alias)) throw new Error(`Candidate registry failed full validation: duplicate alias "${alias}"`);
      aliases.add(alias);
      if (ids.has(alias)) throw new Error(`Candidate registry failed full validation: alias conflicts with asset ID "${alias}"`);
    }
    gameAssets.set(asset.id, asset);
  }

  const semanticErrors = validateRegistry(registry);
  if (semanticErrors.length) {
    throw new Error(`Candidate registry failed full validation: ${semanticErrors.map(({ message }) => message).join('; ')}`);
  }
  for (const asset of assets) {
    const representations: Array<[string, Asset['representation']]> = [
      ['asset representation', asset.representation],
      ...(asset.variants ?? []).map((variant): [string, Asset['representation']] =>
        [`variant "${variant.id}" representation`, variant.representation]),
    ];
    for (const [label, representation] of representations) {
      if ((representation.kind === 'sprite' || representation.kind === 'texture') &&
          (typeof representation.format !== 'string' || representation.format.length === 0)) {
        throw new Error(`Candidate registry failed JSON Schema validation: ${label} format is required`);
      }
    }
  }

  const document = {
    meta: registry.meta,
    assets: Object.fromEntries([...registry.assets].map(([gameId, entries]) => [
      gameId,
      Object.fromEntries(entries),
    ])),
  };
  if (!validateSchema(document)) {
    const details = (validateSchema.errors ?? []).map(({ instancePath, message }) => `${instancePath} ${message}`).join('; ');
    throw new Error(`Candidate registry failed JSON Schema validation: ${details}`);
  }

  const { registry: compiled, errors } = compileRegistry(registry);
  if (errors.length) throw new Error(`Candidate registry failed compilation: ${errors.map(({ message }) => message).join('; ')}`);
  return [...(compiled.assets.get(game)?.values() ?? [])];
}
