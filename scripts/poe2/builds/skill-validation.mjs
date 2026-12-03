#!/usr/bin/env node
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract } from '../pob/oracle.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

/**
 * Pinned production contract, single-sourced from scripts/poe2/pob/contract.json.
 * These are the boundaries a PoE 2 skill/build artifact must not drift from.
 */
export const POE2_GAME_VERSION = contract.approval.gameVersion; // '0.5.0'
export const POE2_POB_VERSION = contract.approval.pobVersion; // 'v0.23.1'
export const POE2_POB_COMMIT = contract.commit; // '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41'
export const POE2_SUPPORTED_CLASSES = contract.approval.classes; // 8 PoE 2 classes

/**
 * The five canonical editorial ratings axes (docs/RATINGS.md §2). A PoE 2
 * build's ratings must carry exactly these axes, each once, and no others.
 */
export const POE2_RATINGS_AXES = Object.freeze([
  'tankiness',
  'singleTarget',
  'mapClear',
  'cost',
  'campaignLeveling',
]);

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHash(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

/**
 * Bounded offline scope validation for a single PoE 2 build artifact / seed.
 *
 * Guards against PoE 2 skill data drifting from the pinned production contract:
 *   - pinned game / PoB version (0.5.0 / PoB2 v0.23.1 / commit ...)
 *   - game / class scope (PoE 2 only, one of the eight supported classes)
 *   - ratings axes (exactly the five canonical axes, each once)
 *   - cross-game boundaries (no PoE 1 game, version, PoB commit or class)
 *
 * This is shape/scope validation only. It does not run PoB2, does not consult
 * game data, and does not validate skill or support names against the pinned
 * PoB item data (that requires the PoB2 oracle and is out of scope here).
 *
 * @returns { { valid: boolean, errors: string[] } }
 */
export function validatePoe2BuildScope(artifact) {
  const errors = [];
  const field = (path, message) => errors.push(`${path}: ${message}`);

  if (!isRecord(artifact)) {
    return { valid: false, errors: ['artifact is not a JSON object'] };
  }

  const id = typeof artifact.id === 'string' ? artifact.id : '<unknown>';

  // Pinned game version + cross-game boundary: must be PoE 2 at the pinned patch.
  if (artifact.game !== 'poe2') {
    field(`${id}.game`, `expected "poe2", got ${JSON.stringify(artifact.game)}`);
  }
  if (artifact.gameVersion !== POE2_GAME_VERSION) {
    field(`${id}.gameVersion`,
      `expected "${POE2_GAME_VERSION}", got ${JSON.stringify(artifact.gameVersion)}`);
  }

  // Game / class scope: only the eight supported PoE 2 classes (rejects PoE 1
  // classes such as Marauder/Duelist and any future class until the pin moves).
  if (!POE2_SUPPORTED_CLASSES.includes(artifact.class)) {
    field(`${id}.class`, `not a supported PoE 2 class: ${JSON.stringify(artifact.class)}`);
  }

  const evidence = artifact.evidence;
  if (!isRecord(evidence)) {
    field(`${id}.evidence`, 'missing evidence record');
  } else {
    // Pinned game/PoB version on the evidence record too.
    if (evidence.gameVersion !== POE2_GAME_VERSION) {
      field(`${id}.evidence.gameVersion`,
        `expected "${POE2_GAME_VERSION}", got ${JSON.stringify(evidence.gameVersion)}`);
    }
    if (evidence.pobVersion !== POE2_POB_VERSION) {
      field(`${id}.evidence.pobVersion`,
        `expected "${POE2_POB_VERSION}", got ${JSON.stringify(evidence.pobVersion)}`);
    }
    // Pinned PoB2 commit: cross-game boundary (rejects PoB 1 and any other PoB2
    // revision until the pin is deliberately reviewed and updated).
    if (evidence.pobCommit !== POE2_POB_COMMIT) {
      field(`${id}.evidence.pobCommit`,
        `expected "${POE2_POB_COMMIT}", got ${JSON.stringify(evidence.pobCommit)}`);
    }
    if (!isHash(evidence.patchHash)) {
      field(`${id}.evidence.patchHash`, 'missing or malformed patch hash');
    }
  }

  // Ratings axes: exactly the five canonical axes, each present once, none
  // unknown, none duplicated. Adding, removing or renaming an axis is drift.
  const ratings = evidence && isRecord(evidence) ? evidence.ratings : undefined;
  if (!Array.isArray(ratings)) {
    field(`${id}.evidence.ratings`, 'ratings must be an array');
  } else {
    const axes = ratings.map((rating) => (isRecord(rating) ? rating.axis : undefined));
    const unknown = axes.filter((axis) => !POE2_RATINGS_AXES.includes(axis));
    if (unknown.length) {
      field(`${id}.evidence.ratings`, `unknown rating axis(es): ${unknown.join(', ')}`);
    }
    const missing = POE2_RATINGS_AXES.filter((axis) => !axes.includes(axis));
    if (missing.length) {
      field(`${id}.evidence.ratings`, `missing rating axis(es): ${missing.join(', ')}`);
    }
    const counts = {};
    for (const axis of axes) counts[axis] = (counts[axis] || 0) + 1;
    const dups = Object.entries(counts).filter(([, count]) => count > 1).map(([axis]) => axis);
    if (dups.length) {
      field(`${id}.evidence.ratings`, `duplicate rating axis(es): ${dups.join(', ')}`);
    }
    ratings.forEach((rating, index) => {
      const path = `${id}.evidence.ratings[${index}]`;
      if (!isRecord(rating)) {
        field(path, 'rating entry is not an object');
        return;
      }
      if (!POE2_RATINGS_AXES.includes(rating.axis)) {
        field(`${path}.axis`, `unknown axis ${JSON.stringify(rating.axis)}`);
      }
      if (!Number.isFinite(rating.score)) {
        field(`${path}.score`, 'score must be a finite number');
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates every JSON file in a directory as a PoE 2 build artifact.
 * A missing or empty directory is valid (nothing to drift).
 *
 * @returns { { valid: boolean, results: Array<{ file: string, id: string|undefined, valid: boolean, errors: string[] }>, errors: string[] } }
 */
export async function validatePoe2BuildDirectory(directory) {
  const results = [];
  const errors = [];
  let names;
  try {
    names = (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { valid: true, results: [], errors: [`directory not found: ${directory}`] };
    }
    throw error;
  }
  for (const name of names) {
    let artifact;
    try {
      artifact = JSON.parse(await readFile(join(directory, name), 'utf8'));
    } catch (error) {
      results.push({ file: name, id: undefined, valid: false, errors: [`invalid JSON: ${error.message}`] });
      continue;
    }
    const { valid, errors: fileErrors } = validatePoe2BuildScope(artifact);
    results.push({ file: name, id: artifact && typeof artifact.id === 'string' ? artifact.id : undefined, valid, errors: fileErrors });
  }
  return { valid: results.every((result) => result.valid), results, errors };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = process.argv[2] || resolve(ROOT, 'src/poe2/builds/seeds');
  validatePoe2BuildDirectory(directory).then(({ valid, results }) => {
    for (const result of results) {
      if (!result.valid) {
        console.error(`${result.file} (${result.id}): ${result.errors.join('; ')}`);
      }
    }
    if (!valid) {
      process.exitCode = 1;
    } else {
      console.log(`PoE 2 skill scope validation: ${results.length} artifact(s) checked, all within the pinned ${POE2_GAME_VERSION} / ${POE2_POB_VERSION} scope.`);
    }
  });
}
