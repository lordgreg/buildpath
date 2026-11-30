#!/usr/bin/env node
/**
 * Validates a poe-guide-reviewer report against the review schema and the
 * deterministic mode rules.
 *
 * Usage:
 *   node validate-review.mjs <review.json> [more.json ...]
 *   node validate-review.mjs <review.json> --catalogue path/to/index.json
 *   node validate-review.mjs <review.json> --require-published
 *
 * Exit codes follow the generator convention: 0 valid, 1 missing input,
 * 2 invalid review.
 *
 * This script only reads. It never writes a review, a build seed or generated
 * output.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const here = dirname(fileURLToPath(import.meta.url));
const skillRoot = resolve(here, '..');
const repoRoot = resolve(here, '../../../..');
const defaultCatalogue = resolve(repoRoot, 'src/generated/builds/index.json');
const schemaPath = resolve(skillRoot, 'references/review-schema.json');

let compiled;

function validator() {
  if (compiled) return compiled;
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  compiled = ajv.compile(schema);
  return compiled;
}

function readJson(path) {
  if (!existsSync(path)) {
    const error = new Error(`file was not found: ${path}`);
    error.code = 'ENOENT';
    throw error;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (cause) {
    const error = new Error(`invalid JSON: ${cause.message}`);
    error.code = 'EINVALID';
    throw error;
  }
}

export function loadCatalogue(path = defaultCatalogue) {
  let index;
  try {
    index = readJson(path);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`catalogue was not found: ${path}`);
    }
    if (error.code === 'EINVALID') {
      throw new Error(`catalogue is not valid JSON (${path}): ${error.message}`);
    }
    throw error;
  }
  if (!Array.isArray(index.builds)) {
    throw new Error(`catalogue has no builds array: ${path}`);
  }
  const verified = index.builds
    .filter((build) => build.status === 'verified')
    .map((build) => build.id);
  return {
    path,
    version: index.version ?? null,
    allIds: new Set(index.builds.map((build) => build.id)),
    verifiedIds: new Set(verified),
  };
}

function schemaErrors(errors) {
  return (errors ?? []).map((error) => {
    const at = error.instancePath || '/';
    return `${at} ${error.message ?? 'is invalid'}`;
  });
}

function sorted(values) {
  return [...values].sort();
}

/**
 * Rating files written before the editorial vocabulary split used the
 * generator's plan/measurement statuses. Map them to the canonical editorial
 * status on a copy so old reviews keep validating while new reviews use the
 * distinct rating vocabulary. Nothing on disk is rewritten.
 */
const LEGACY_RATING_STATUS = {
  PROPOSED: 'ESTIMATED',
  UNCALIBRATED: 'ESTIMATED',
  FAILED: 'UNMEASURED',
};

function cloneReview(review) {
  if (typeof structuredClone === 'function') return structuredClone(review);
  return JSON.parse(JSON.stringify(review));
}

function ratingSets(review) {
  const sets = [];
  const build = review?.build;
  if (build && typeof build === 'object' && build.ratings && typeof build.ratings === 'object') {
    sets.push({ label: typeof build.id === 'string' ? build.id : 'build', ratings: build.ratings });
  }
  const builds = review?.catalogue?.builds;
  if (Array.isArray(builds)) {
    for (const entry of builds) {
      if (entry && typeof entry === 'object' && entry.ratings && typeof entry.ratings === 'object') {
        sets.push({ label: typeof entry.id === 'string' ? entry.id : 'catalogue build', ratings: entry.ratings });
      }
    }
  }
  return sets;
}

function normalizeLegacyRatings(review) {
  const sets = ratingSets(review);
  const hasLegacy = sets.some(({ ratings }) =>
    Object.values(ratings).some(
      (rating) => rating && LEGACY_RATING_STATUS[rating.status],
    ),
  );
  if (!hasLegacy) return { review, warnings: [] };

  const normalized = cloneReview(review);
  const warnings = [];
  for (const { label, ratings } of ratingSets(normalized)) {
    for (const [axis, rating] of Object.entries(ratings)) {
      const mapped = rating && LEGACY_RATING_STATUS[rating.status];
      if (!mapped) continue;
      warnings.push(
        `${label}.${axis}: legacy rating status ${rating.status} migrated to ${mapped}; new reviews use VERIFIED, REVIEWED, ESTIMATED or UNMEASURED`,
      );
      rating.status = mapped;
    }
  }
  return { review: normalized, warnings };
}

/**
 * Mode-specific shape rules the JSON schema cannot express cleanly.
 */
function modeErrors(review) {
  const errors = [];
  const mode = review.reviewMode;
  const hasBuild = review.build !== null && review.build !== undefined;
  const hasCatalogue = review.catalogue !== null && review.catalogue !== undefined;
  const hasRegression = review.regression !== null && review.regression !== undefined;

  if (mode === 'individual' || mode === 'ratings') {
    if (!hasBuild) errors.push(`reviewMode ${mode} requires build`);
    if (hasCatalogue) errors.push(`reviewMode ${mode} requires catalogue: null`);
    if (hasRegression) errors.push(`reviewMode ${mode} requires regression: null`);
  } else if (mode === 'catalogue') {
    if (hasBuild) errors.push('reviewMode catalogue requires build: null');
    if (!hasCatalogue) errors.push('reviewMode catalogue requires catalogue');
    if (hasRegression) errors.push('reviewMode catalogue requires regression: null');
  } else if (mode === 'regression') {
    if (!hasBuild) errors.push('reviewMode regression requires build');
    if (!hasRegression) errors.push('reviewMode regression requires regression');
    if (hasCatalogue) errors.push('reviewMode regression requires catalogue: null');
    if (hasBuild && hasRegression) {
      if (review.regression.buildId !== review.build.id) {
        errors.push(
          `regression.buildId ${review.regression.buildId} does not match build.id ${review.build.id}`,
        );
      }
      if (review.regression.fromRevision === review.regression.toRevision) {
        errors.push('regression.fromRevision and toRevision must differ');
      }
    }
  }

  return errors;
}

function ratingErrors(review) {
  const errors = [];
  const warnings = [];

  for (const { label, ratings } of ratingSets(review)) {
    for (const [axis, rating] of Object.entries(ratings)) {
      if (!rating || typeof rating !== 'object') continue;
      const current = rating.current ?? null;
      const recommended = rating.recommended ?? null;
      const high = (value) =>
        Number.isInteger(value) && value >= 9;

      // Campaign leveling is the same 1-10 rating: an integer when the site
      // publishes a campaign score, null when it does not.
      if (rating.status === 'UNMEASURED' && recommended !== null) {
        warnings.push(
          `${label}.${axis}: UNMEASURED should not recommend a new score; record the evidence gap instead`,
        );
      }

      // A newly asserted or raised 9/10 is the claim docs/RATINGS.md §6
      // constrains. Lowering a legacy 10 to 9 is a correction, not a new high
      // claim. A retained legacy number may still be unsupported; it is
      // reported as a warning and handled by a finding instead.
      const assertsHigh =
        high(recommended) && (current === null || recommended > current);
      if (assertsHigh) {
        if (rating.status !== 'REVIEWED' && rating.status !== 'VERIFIED') {
          errors.push(
            `${label}.${axis}: a newly asserted ${recommended}/10 must be REVIEWED or VERIFIED, not ${rating.status}`,
          );
        }
        if (rating.confidence === 'low') {
          errors.push(
            `${label}.${axis}: a newly asserted ${recommended}/10 cannot carry low confidence`,
          );
        }
        if (typeof rating.comparator !== 'string' || rating.comparator.trim().length === 0) {
          errors.push(
            `${label}.${axis}: a newly asserted ${recommended}/10 needs a named comparator and the dimension-specific difference`,
          );
        }
        if (!Array.isArray(rating.limitations) || rating.limitations.length === 0) {
          errors.push(
            `${label}.${axis}: a newly asserted ${recommended}/10 needs its limitations stated`,
          );
        }
        if (!rating.signOff || typeof rating.signOff.by !== 'string' || rating.signOff.by.length === 0) {
          errors.push(
            `${label}.${axis}: a newly asserted ${recommended}/10 needs a named human sign-off`,
          );
        }
      }

      if (high(current) && (rating.status !== 'REVIEWED' && rating.status !== 'VERIFIED')) {
        warnings.push(
          `${label}.${axis}: the published ${current}/10 is carried with status ${rating.status}; record the evidence gap or recommend a lower score`,
        );
      }
      if (high(current) || high(recommended)) {
        if (rating.confidence === 'low') {
          warnings.push(
            `${label}.${axis}: a 9/10 with low confidence is a contradiction; lower the score or raise the evidence`,
          );
        }
      }
    }
  }

  return { errors, warnings };
}

function findingErrors(review) {
  const errors = [];
  const ids = new Set();
  const reviewedBuilds =
    review.reviewMode === 'catalogue'
      ? new Set((review.catalogue?.builds ?? []).map((build) => build.id))
      : null;

  for (const finding of review.findings ?? []) {
    if (ids.has(finding.id)) {
      errors.push(`findings: duplicate finding id ${finding.id}`);
    }
    ids.add(finding.id);
    if (reviewedBuilds && !reviewedBuilds.has(finding.buildId)) {
      errors.push(
        `findings ${finding.id}: buildId ${finding.buildId} is not a reviewed catalogue build`,
      );
    }
    if (!reviewedBuilds && review.build && finding.buildId !== review.build.id) {
      errors.push(
        `findings ${finding.id}: buildId ${finding.buildId} does not match build.id ${review.build.id}`,
      );
    }
  }
  return errors;
}

function catalogueErrors(review, catalogue, options) {
  const errors = [];
  const warnings = [];

  if (options.requirePublished) {
    const id = review.build?.id;
    if (id && !catalogue.verifiedIds.has(id)) {
      errors.push(`build.id ${id} is not a verified catalogue entry`);
    }
  }

  if (review.reviewMode !== 'catalogue') return { errors, warnings };

  const snapshot = review.catalogue;
  if (review.catalogueRevision !== snapshot.snapshotRevision) {
    errors.push(
      `catalogueRevision ${review.catalogueRevision} does not match catalogue.snapshotRevision ${snapshot.snapshotRevision}`,
    );
  }
  if (catalogue.version && snapshot.snapshotRevision !== catalogue.version) {
    errors.push(
      `catalogue.snapshotRevision ${snapshot.snapshotRevision} does not match catalogue version ${catalogue.version}`,
    );
  }

  const ids = snapshot.builds.map((build) => build.id);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) errors.push(`catalogue: duplicate build id ${id}`);
    seen.add(id);
  }

  const missing = sorted([...catalogue.verifiedIds].filter((id) => !seen.has(id)));
  const unknown = sorted(ids.filter((id) => !catalogue.verifiedIds.has(id)));
  if (missing.length > 0) {
    errors.push(`catalogue: missing verified build(s): ${missing.join(', ')}`);
  }
  if (unknown.length > 0) {
    errors.push(`catalogue: unknown build id(s): ${unknown.join(', ')}`);
  }
  if (snapshot.publishedCount !== catalogue.verifiedIds.size) {
    errors.push(
      `catalogue.publishedCount ${snapshot.publishedCount} does not match ${catalogue.verifiedIds.size} verified build(s)`,
    );
  }
  if (snapshot.builds.length !== snapshot.publishedCount) {
    errors.push(
      `catalogue.builds has ${snapshot.builds.length} entries for publishedCount ${snapshot.publishedCount}`,
    );
  }
  for (const build of snapshot.builds) {
    if (build.status !== 'verified') {
      errors.push(`catalogue build ${build.id}: status must be verified in a published snapshot`);
    }
  }

  if (snapshot.builds.length > 0 && ids.length !== new Set(ids).size) {
    warnings.push('catalogue has duplicate ids; the validator already reported them as errors');
  }

  return { errors, warnings };
}

function reviewSummary(review) {
  if (review === null || typeof review !== 'object' || Array.isArray(review)) {
    return 'malformed review, 0 finding(s)';
  }
  const mode = typeof review.reviewMode === 'string' ? review.reviewMode : 'unknown';
  const count = Array.isArray(review.findings) ? review.findings.length : 0;
  if (mode === 'catalogue') {
    const builds = Array.isArray(review.catalogue?.builds) ? review.catalogue.builds.length : 0;
    return `catalogue:${builds} builds, ${count} finding(s)`;
  }
  const id = typeof review.build?.id === 'string' ? review.build.id : 'no build';
  return `${mode}:${id}, ${count} finding(s)`;
}

/**
 * Validate one parsed review. Throws only for unreadable input; invalid reviews
 * return `{ ok: false, errors }` so callers can collect every problem.
 *
 * Schema errors return before the semantic passes: a malformed `build`,
 * `findings` or `catalogue` must not reach traversal code that assumes their
 * shape.
 */
export function validateReview(review, options = {}) {
  const normalized = normalizeLegacyRatings(review);
  const subject = normalized.review;
  const migrationWarnings = normalized.warnings;

  const errors = schemaErrors(validatorErrors(subject));
  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      warnings: migrationWarnings,
      summary: reviewSummary(subject),
    };
  }

  const warnings = [...migrationWarnings];
  const catalogue = options.catalogue ?? loadCatalogue(options.cataloguePath);

  const ratingResult = ratingErrors(subject);
  errors.push(...modeErrors(subject));
  errors.push(...ratingResult.errors);
  errors.push(...findingErrors(subject));
  warnings.push(...ratingResult.warnings);

  const coverage = catalogueErrors(subject, catalogue, options);
  errors.push(...coverage.errors);
  warnings.push(...coverage.warnings);

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    summary: reviewSummary(subject),
  };
}

function validatorErrors(review) {
  const validate = validator();
  return validate(review) ? [] : validate.errors;
}

function usage() {
  console.log(`Usage:
  node validate-review.mjs <review.json> [more.json ...]
  node validate-review.mjs <review.json> --catalogue path/to/index.json
  node validate-review.mjs <review.json> --require-published

Exit codes: 0 valid, 1 missing input, 2 invalid review.`);
}

function parseArgs(argv) {
  const files = [];
  let cataloguePath = defaultCatalogue;
  let requirePublished = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      return { help: true };
    }
    if (arg === '--catalogue') {
      index += 1;
      if (!argv[index]) throw new Error('--catalogue needs a path');
      cataloguePath = resolve(argv[index]);
      continue;
    }
    if (arg === '--require-published') {
      requirePublished = true;
      continue;
    }
    if (arg.startsWith('-')) throw new Error(`unknown flag: ${arg}`);
    files.push(resolve(arg));
  }
  return { files, cataloguePath, requirePublished };
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`review: ${error.message}`);
    process.exit(1);
  }
  if (args.help) {
    usage();
    return;
  }
  if (args.files.length === 0) {
    usage();
    process.exit(1);
  }

  let catalogue;
  try {
    catalogue = loadCatalogue(args.cataloguePath);
  } catch (error) {
    console.error(`review: ${error.message}`);
    process.exit(1);
  }

  let invalid = false;
  for (const file of args.files) {
    let review;
    try {
      review = readJson(file);
    } catch (error) {
      if (error.code === 'ENOENT') {
        console.error(`review: ${error.message}`);
        process.exit(1);
      }
      invalid = true;
      console.error(`review: INVALID ${file}: ${error.message}`);
      continue;
    }

    const result = validateReview(review, {
      catalogue,
      requirePublished: args.requirePublished,
    });
    for (const warning of result.warnings) {
      console.error(`review: WARNING ${file}: ${warning}`);
    }
    if (!result.ok) {
      invalid = true;
      for (const error of result.errors) {
        console.error(`review: INVALID ${file}: ${error}`);
      }
      continue;
    }
    console.log(`review: OK ${file} (${result.summary})`);
  }

  process.exit(invalid ? 2 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`review: ${error.message}`);
    process.exit(1);
  });
}
