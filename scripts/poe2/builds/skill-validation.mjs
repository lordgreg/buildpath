#!/usr/bin/env node
/**
 * @fileoverview Offline scope validation for the two PoE 2 agent skills.
 *
 * Validates `agents/skills/poe2-build-generator/SKILL.md` and
 * `agents/skills/poe2-guide-reviewer/SKILL.md` against the pinned production
 * contract in `scripts/poe2/pob/contract.json` (game 0.5.0, PoB2 v0.23.1,
 * commit ..., eight supported classes) and cross-checks their ratings policy
 * reference against `docs/RATINGS.md`.
 *
 * This is shape/scope validation only. It reads local files: no PoB2, no
 * Docker, no network, no package.json dependency. It never validates build
 * artifacts or seeds.
 */

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract } from '../pob/oracle.mjs';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(moduleDir, '../../..');

/**
 * Pinned production contract, single-sourced from scripts/poe2/pob/contract.json.
 * These are the boundaries a PoE 2 skill document must not drift from.
 */
export const POE2_GAME_VERSION = contract.approval.gameVersion; // '0.5.0'
export const POE2_POB_VERSION = contract.approval.pobVersion; // 'v0.23.1'
export const POE2_POB_COMMIT = contract.commit; // '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41'
export const POE2_SUPPORTED_CLASSES = Object.freeze([...contract.approval.classes]); // 8 PoE 2 classes

/**
 * The two PoE 2 skill documents in scope for issue #70.
 */
export const POE2_SKILL_DOCS = Object.freeze([
  resolve(ROOT, 'agents/skills/poe2-build-generator/SKILL.md'),
  resolve(ROOT, 'agents/skills/poe2-guide-reviewer/SKILL.md'),
]);

export const RATINGS_DOC = resolve(ROOT, 'docs/RATINGS.md');

/** Canonical ratings field ids published by docs/RATINGS.md §2. */
export const POE2_RATINGS_FIELDS = Object.freeze([
  'ratings.tankiness',
  'ratings.singleTarget',
  'ratings.clear',
  'ratings.cost',
  'ratings.leveling',
]);

/** Canonical presentation labels from docs/RATINGS.md §2 (distinct from field ids). */
export const POE2_RATINGS_LABELS = Object.freeze([
  'Tankiness',
  'Single target',
  'Map clear',
  'Cost',
  'Campaign leveling',
]);

/**
 * Reads a skill document, splitting YAML frontmatter from the body.
 * @returns { { path: string, frontmatter: string, body: string, raw: string } }
 */
export async function readSkillDoc(path) {
  const raw = await readFile(path, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) {
    return { path, frontmatter: '', body: raw, raw };
  }
  return { path, frontmatter: match[1], body: raw.slice(match[0].length), raw };
}

/** Push a scoped error message. */
function field(path, message) {
  return `${path}: ${message}`;
}

/**
 * Asserts a skill document pins the exact contract values: game version, PoB
 * version, PoB commit and every supported class name.
 */
function checkContractPins(doc) {
  const errors = [];
  const path = doc.path;
  const body = doc.body;

  if (!body.includes(POE2_GAME_VERSION)) {
    errors.push(field(path, `expected pinned gameVersion "${POE2_GAME_VERSION}" to appear`));
  }
  if (!body.includes(POE2_POB_VERSION)) {
    errors.push(field(path, `expected pinned pobVersion "${POE2_POB_VERSION}" to appear`));
  }
  if (!body.includes(POE2_POB_COMMIT)) {
    errors.push(field(path, `expected pinned PoB commit "${POE2_POB_COMMIT}" to appear`));
  }
  for (const className of POE2_SUPPORTED_CLASSES) {
    if (!body.includes(className)) {
      errors.push(field(path, `expected supported class "${className}" to appear`));
    }
  }
  // 0.5.5h is intentionally out of scope; if it is mentioned it must be
  // marked unsupported, never presented as a supported target.
  if (body.includes('0.5.5h') && !doc.body.toLowerCase().includes('unsupported')) {
    errors.push(field(path, 'references unsupported patch 0.5.5h without marking it unsupported'));
  }
  return errors;
}

/** Scope assertions specific to the build generator skill. */
function checkGeneratorScope(doc) {
  const errors = [];
  const path = doc.path;
  const body = doc.body;
  // Collapse whitespace so multi-word phrases survive line wrapping.
  const flat = body.toLowerCase().replace(/\s+/g, ' ');

  // PoB2 is the numerical measurement oracle; never invent measurements.
  if (!flat.includes('pob2 is the calculation oracle') && !flat.includes('pob2 as the numerical measurement oracle')) {
    errors.push(field(path, 'must state that PoB2 is the calculation/numerical measurement oracle'));
  }
  if (!flat.includes('never invent') && !flat.includes('do not invent numerical claims')) {
    errors.push(field(path, 'must forbid inventing metrics, thresholds or evidence'));
  }
  // No acquisition/availability claims from PoB measurements.
  if (!flat.includes('do not establish quest/vendor availability') &&
      !flat.includes('quest/vendor availability') &&
      !flat.includes('stage-obtainable gear')) {
    errors.push(field(path, 'must state that PoB measurements do not establish acquisition/availability claims'));
  }
  // PoE 1 separation: never reuse PoE 1 as a fallback.
  if (!flat.includes('reject unsupported poe 1') && !flat.includes('never reuse poe 1') && !flat.includes('no poe 1 fallback')) {
    errors.push(field(path, 'must reject PoE 1 fields/data and never reuse PoE 1 as a fallback'));
  }
  // Ratings require their own evidence via docs/RATINGS.md.
  if (!body.includes('docs/RATINGS.md')) {
    errors.push(field(path, 'must reference docs/RATINGS.md for editorial ratings'));
  }
  return errors;
}

/** Scope assertions specific to the guide reviewer skill. */
function checkReviewerScope(doc) {
  const errors = [];
  const path = doc.path;
  const body = doc.body;
  const flat = body.toLowerCase().replace(/\s+/g, ' ');

  // Tree validation is bounded (structure/connectivity/ascendancy only).
  if (!flat.includes('limited scope') && !flat.includes('bounded')) {
    errors.push(field(path, 'must describe tree validation as bounded/limited scope'));
  }
  if (!flat.includes('allocation connectivity') && !flat.includes('ascendancy membership')) {
    errors.push(field(path, 'must scope tree checks to source structure, connectivity and ascendancy membership'));
  }
  // Gear suitability and skill/support availability.
  if (!flat.includes('gear suitability')) {
    errors.push(field(path, 'must review gear suitability'));
  }
  if (!flat.includes('skill/support availability')) {
    errors.push(field(path, 'must review skill/support availability'));
  }
  // Evidence limits: availability, stage-obtainable gear, drops unknown unless evidenced.
  const reviewerEvidenceSignals = [
    'unknown unless independently evidenced',
    'state evidence limits',
    'evidence boundaries',
    'evidence limits',
  ];
  if (!reviewerEvidenceSignals.some((signal) => flat.includes(signal))) {
    errors.push(field(path, 'must state evidence limits and treat availability/drops as unknown unless independently evidenced'));
  }
  // References docs/RATINGS.md.
  if (!body.includes('docs/RATINGS.md')) {
    errors.push(field(path, 'must reference docs/RATINGS.md for editorial ratings'));
  }
  return errors;
}

/**
 * Parses the ratings table in docs/RATINGS.md §2, pairing each presentation
 * label with its published artifact field id. Reads the table rather than
 * hardcoding it, tolerating trailing cell text such as `(nullable)`.
 * @returns { { pairs: Array<{ label: string, field: string }>, fields: string[], labels: string[] } }
 */
export function extractRatingsAxes(ratingsRaw) {
  const pairs = [];
  const row = /^\s*\|\s*([^|]+?)\s*\|\s*`([^`]+)`[^|]*\|/;
  for (const line of ratingsRaw.split('\n')) {
    const m = line.match(row);
    if (m && /^ratings\./.test(m[2])) {
      pairs.push({ label: m[1].trim(), field: m[2] });
    }
  }
  const fields = pairs.map((p) => p.field);
  const labels = pairs.map((p) => p.label);
  return { pairs, fields, labels };
}

/**
 * Cross-checks the ratings policy reference: field ids and presentation labels
 * are distinct sets (a label is never used as a field id), exactly five axes,
 * each label pairs with its canonical field id, each skill document references
 * docs/RATINGS.md by path, and any `ratings.*` field named in a skill doc is a
 * canonical field id (never a bare presentation label).
 * @returns { string[] }
 */
export function checkRatingsPolicy(ratingsRaw, docs) {
  const errors = [];
  const { pairs, fields, labels } = extractRatingsAxes(ratingsRaw);
  const fieldSet = new Set(fields);
  const labelSet = new Set(labels);
  const expected = Object.fromEntries(POE2_RATINGS_LABELS.map((label, i) => [label, POE2_RATINGS_FIELDS[i]]));

  if (fields.length !== POE2_RATINGS_FIELDS.length) {
    errors.push(`docs/RATINGS.md: expected ${POE2_RATINGS_FIELDS.length} rating field ids, found ${fields.length}: ${fields.join(', ')}`);
  }
  if (labels.length !== POE2_RATINGS_LABELS.length) {
    errors.push(`docs/RATINGS.md: expected ${POE2_RATINGS_LABELS.length} presentation labels, found ${labels.length}: ${labels.join(', ')}`);
  }
  // Field ids and labels must be disjoint: never conflate a label with a field id.
  for (const label of labels) {
    if (fieldSet.has(label)) {
      errors.push(`docs/RATINGS.md: presentation label ${JSON.stringify(label)} is also a ratings field id (conflation)`);
    }
  }
  for (const field of fields) {
    if (labelSet.has(field)) {
      errors.push(`docs/RATINGS.md: ratings field id ${JSON.stringify(field)} is also a presentation label (conflation)`);
    }
  }
  // Each label must pair with its canonical field id.
  for (const pair of pairs) {
    if (expected[pair.label] && expected[pair.label] !== pair.field) {
      errors.push(`docs/RATINGS.md: label ${JSON.stringify(pair.label)} paired with ${JSON.stringify(pair.field)}, expected ${JSON.stringify(expected[pair.label])}`);
    }
  }

  // Each skill doc must reference docs/RATINGS.md and only use canonical field ids.
  const fieldIdRe = /`ratings\.[a-zA-Z]+`/g;
  for (const doc of docs) {
    const path = doc.path;
    if (!doc.raw.includes('docs/RATINGS.md')) {
      errors.push(field(path, 'must reference docs/RATINGS.md'));
    }
    let match;
    while ((match = fieldIdRe.exec(doc.body)) !== null) {
      if (!fieldSet.has(match[0].slice(1, -1))) {
        errors.push(field(path, `uses non-canonical ratings field ${match[0]}; must use a docs/RATINGS.md field id`));
      }
    }
    // A bare presentation label must not be used where a field id is required.
    for (const label of labels) {
      if (doc.body.includes(`ratings.${label}`) && !fieldSet.has(label)) {
        errors.push(field(path, `uses presentation label ${JSON.stringify(label)} as a ratings field id; use ${JSON.stringify(expected[label])}`));
      }
    }
  }

  return errors;
}

/**
 * Validates a single skill document against the contract and its role-specific
 * scope.
 * @returns { { valid: boolean, errors: string[] } }
 */
export function validateSkillDoc(doc) {
  const errors = [...checkContractPins(doc)];

  const isGenerator = doc.path.endsWith('poe2-build-generator/SKILL.md');
  const isReviewer = doc.path.endsWith('poe2-guide-reviewer/SKILL.md');

  if (isGenerator) {
    errors.push(...checkGeneratorScope(doc));
  } else if (isReviewer) {
    errors.push(...checkReviewerScope(doc));
  } else {
    errors.push(field(doc.path, 'unknown skill document; not in scope'));
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates both PoE 2 skill documents against the pinned contract and the
 * ratings policy in docs/RATINGS.md.
 * @returns { { valid: boolean, results: Array<{ file: string, valid: boolean, errors: string[] }>, errors: string[] } }
 */
export async function validatePoe2SkillDocs() {
  const ratingsRaw = await readFile(RATINGS_DOC, 'utf8');
  const docs = await Promise.all(POE2_SKILL_DOCS.map((path) => readSkillDoc(path)));

  const results = docs.map((doc) => {
    const { valid, errors } = validateSkillDoc(doc);
    return { file: doc.path.slice(ROOT.length + 1), valid, errors };
  });

  const policyErrors = checkRatingsPolicy(ratingsRaw, docs);
  const valid = results.every((result) => result.valid) && policyErrors.length === 0;
  const errors = [...policyErrors];
  for (const result of results) {
    for (const error of result.errors) {
      errors.push(error);
    }
  }
  return { valid, results, errors };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  validatePoe2SkillDocs().then(({ valid, results, errors }) => {
    // Split policy-level errors (no per-file prefix) from per-document errors.
    const policyErrors = errors.filter(
      (error) => !results.some((r) => error.startsWith(`${r.file}:`)),
    );
    for (const result of results) {
      if (!result.valid) {
        console.error(`${result.file}: ${result.errors.join('; ')}`);
      }
    }
    for (const error of policyErrors) {
      console.error(error);
    }
    if (!valid) {
      process.exitCode = 1;
    } else {
      console.log(`PoE 2 skill scope validation: ${results.length} skill document(s) checked against ${POE2_GAME_VERSION} / ${POE2_POB_VERSION} / ${POE2_POB_COMMIT}, all within the pinned scope.`);
    }
  });
}
