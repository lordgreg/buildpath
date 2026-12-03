#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract } from '../pob/oracle.mjs';
import { validatePoe2Build } from './validate.mjs';
import { verifyPoe2Seeds } from './verify.mjs';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { validatePoe2PatchFacts } from './patch-facts.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const DEFAULT_SEEDS = resolve(ROOT, 'src/poe2/builds/seeds');
const DEFAULT_VERIFICATION = resolve(ROOT, 'src/poe2/builds/verification');
const DEFAULT_OUTPUT = resolve(ROOT, 'src/generated/poe2/builds');
const SCHEMA_PATH = resolve(ROOT, 'src/poe2/builds/schema/build.schema.json');

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const canonical = (value) => Array.isArray(value)
  ? value.map(canonical)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]))
    : value;
const same = (left, right) => JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));

async function listJsonFiles(directory, { allowMissing = false } = {}) {
  try {
    return (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if (error.code === 'ENOENT' && allowMissing) return [];
    if (error.code === 'ENOENT') throw new Error(`Required directory does not exist: ${directory}`);
    throw error;
  }
}

function isEligibleVerification(report, seedHash, seed, patchHash) {
  const stepIds = new Set();
  const facts = report && {
    seedSha256: report.seedSha256,
    gameVersion: report.gameVersion,
    pobCommit: report.pobCommit,
    patchHash: report.patchHash,
    checkpoints: report.checkpoints,
  };
  const expectedOracleHash = facts ? sha256(Buffer.from(JSON.stringify(facts))) : '';
  const validHumanEvidence = (item) => item && typeof item.reviewer === 'string' &&
    item.reviewer.trim().length > 0 && typeof item.evidence === 'string' &&
    /^https:\/\/\S+/.test(item.evidence) && item.seedSha256 === seedHash &&
    item.oracleSha256 === report.oracleSha256;
  return report?.status === 'pass' &&
    report.gameVersion === contract.approval.gameVersion &&
    report.pobCommit === contract.commit &&
    report.patchHash === patchHash &&
    report.seedSha256 === seedHash &&
    typeof report.oracleSha256 === 'string' && /^[a-f0-9]{64}$/.test(report.oracleSha256) &&
    report.oracleSha256 === expectedOracleHash &&
    validHumanEvidence(report.review) &&
    Array.isArray(report.ratings) && report.ratings.length === 5 &&
    report.ratings.every((rating) => ['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling'].includes(rating.axis) &&
      Number.isFinite(rating.score) && rating.score >= 1 && rating.score <= 5 &&
      validHumanEvidence(rating)) &&
    new Set(report.ratings.map((rating) => rating.axis)).size === 5 &&
    Array.isArray(report.checkpoints) &&
    report.checkpoints.length === seed.progression.length &&
    report.checkpoints.every((checkpoint) => {
      if (stepIds.has(checkpoint?.id)) return false;
      stepIds.add(checkpoint?.id);
      return checkpoint?.passed === true &&
      Array.isArray(checkpoint.allocatedNodeIds) &&
      Array.isArray(checkpoint.weaponSetAssignments) &&
      checkpoint.measurements && typeof checkpoint.measurements === 'object' &&
      Array.isArray(checkpoint.gateChecks) && checkpoint.gateChecks.length > 0 &&
      checkpoint?.passed === true &&
      typeof checkpoint.pobCode === 'string' &&
      /^[A-Za-z0-9_-]+={0,2}$/.test(checkpoint.pobCode) &&
      /^[a-f0-9]{64}$/.test(checkpoint.inputSha256) &&
      /^[a-f0-9]{64}$/.test(checkpoint.codeSha256);
    });
}

export async function compilePoe2Seeds({
  seedsDir = DEFAULT_SEEDS,
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  verificationDir = DEFAULT_VERIFICATION,
  outputDir = DEFAULT_OUTPUT,
  schemaPath = SCHEMA_PATH,
  patchFactsPath = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json'),
  allowDrafts = false,
  verifySeeds = verifyPoe2Seeds,
} = {}) {
  const [schemaText, names, patchFactsText] = await Promise.all([
    readFile(schemaPath, 'utf8'),
    listJsonFiles(seedsDir),
    readFile(patchFactsPath, 'utf8'),
  ]);
  const patchFacts = JSON.parse(patchFactsText);
  if (!validatePoe2PatchFacts(patchFacts)) {
    throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  }
  const schema = JSON.parse(schemaText);
  const inputNames = new Set(await listJsonFiles(inputsDir, { allowMissing: true }));
  const hasCompleteInputs = names.length > 0 && names.every((filename) => inputNames.has(filename));
  if (hasCompleteInputs) {
    await verifySeeds({ seedsDir, inputsDir, reportsDir: verificationDir, patchFacts });
  } else if (names.length > 0 && !allowDrafts) {
    throw new Error('Verification inputs are incomplete; use the explicit drafts mode to compile unpublished drafts.');
  }

  const artifacts = [];
  const eligible = [];
  const errors = [];
  for (const filename of names) {
    const bytes = await readFile(join(seedsDir, filename));
    let seed;
    try { seed = JSON.parse(bytes.toString('utf8')); } catch (error) {
      errors.push(`${filename}: invalid JSON (${error.message})`);
      continue;
    }
    const validation = validatePoe2Build(seed, schema);
    if (!validation.valid) {
      errors.push(`${filename}: ${validation.errors.join('; ')}`);
      continue;
    }
    if (filename !== `${seed.id}.json`) {
      errors.push(`${filename}: file name must match authored id "${seed.id}.json"`);
      continue;
    }
    const seedSha256 = sha256(bytes);
    let report;
    try {
      report = JSON.parse(await readFile(join(verificationDir, filename), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    }
    const uncalibrated = hasCompleteInputs && report?.status === 'uncalibrated' &&
      report.seedSha256 === seedSha256 && report.patchHash === patchFacts.patchHash &&
      report.pobCommit === contract.commit && report.gameVersion === contract.approval.gameVersion &&
      Array.isArray(report.checkpoints) && report.checkpoints.length === seed.progression.length &&
      new Set(report.checkpoints.map((checkpoint) => checkpoint?.id)).size === report.checkpoints.length &&
      new Set(seed.progression.map((step) => step.id)).size === seed.progression.length &&
      report.checkpoints.every((checkpoint) => {
        const step = seed.progression.find(({ id }) => id === checkpoint.id);
        return step && !step.gates?.length && !('passed' in checkpoint) &&
          checkpoint.pobCode === step.pobCode &&
          same(checkpoint.allocatedNodeIds, step.expectedNodeIds) &&
          same(checkpoint.weaponSetAssignments, step.expectedWeaponSetAssignments) &&
          checkpoint.measurements && /^[a-f0-9]{64}$/.test(checkpoint.inputSha256) &&
          /^[a-f0-9]{64}$/.test(checkpoint.codeSha256) &&
          checkpoint.codeSha256 === sha256(Buffer.from(checkpoint.pobCode));
      }) &&
      seed.progression.every((step) => report.checkpoints.some((checkpoint) => checkpoint.id === step.id)) &&
      typeof report.oracleSha256 === 'string' && /^[a-f0-9]{64}$/.test(report.oracleSha256) &&
      report.oracleSha256 === sha256(Buffer.from(JSON.stringify({
        seedSha256: report.seedSha256,
        gameVersion: report.gameVersion,
        pobCommit: report.pobCommit,
        patchHash: report.patchHash,
        checkpoints: report.checkpoints,
      })));
    const verified = hasCompleteInputs && isEligibleVerification(report, seedSha256, seed, patchFacts.patchHash) &&
      report.checkpoints.every((checkpoint) => {
      const step = seed.progression.find(({ id }) => id === checkpoint.id);
      if (!step) return false;
      const gateChecks = Array.isArray(checkpoint.gateChecks) ? checkpoint.gateChecks : [];
      const measurements = checkpoint.measurements;
      if (!measurements || gateChecks.length !== step.gates?.length ||
          gateChecks.some((check, index) => {
            const requirement = step.gates[index];
            const actual = measurements[requirement.metric];
            return check.metric !== requirement.metric ||
              check.minimum !== requirement.minimum ||
              !Number.isFinite(actual) ||
              check.actual !== actual ||
              check.passed !== (actual >= requirement.minimum);
          })) return false;
      return checkpoint.id === step.id &&
          Array.isArray(step.gates) && step.gates.length > 0 &&
          Array.isArray(step.expectedNodeIds) &&
          Array.isArray(step.expectedWeaponSetAssignments) &&
          typeof step.pobCode === 'string' &&
          checkpoint.pobCode === step.pobCode &&
           same(checkpoint.allocatedNodeIds, step.expectedNodeIds) &&
           same(checkpoint.weaponSetAssignments, step.expectedWeaponSetAssignments) &&
          checkpoint.codeSha256 === sha256(Buffer.from(checkpoint.pobCode));
      });
    const artifact = {
      ...seed,
      evidence: {
        gameVersion: contract.approval.gameVersion,
        pobVersion: contract.approval.pobVersion,
        pobCommit: contract.commit,
        patchHash: patchFacts.patchHash,
        seedSha256,
        status: verified ? 'verified' : 'draft',
        checkpoints: verified || uncalibrated ? report.checkpoints : [],
        ...(uncalibrated ? { calibrationStatus: 'uncalibrated' } : {}),
        ...(verified ? {
          oracleSha256: report.oracleSha256,
          review: report.review,
          ratings: report.ratings,
        } : {}),
      },
    };
    artifacts.push(artifact);
    if (verified) eligible.push({ id: seed.id, file: `${seed.id}.json`, seedSha256 });
  }
  if (errors.length) throw new Error(errors.join('\n'));

  await mkdir(outputDir, { recursive: true });
  for (const artifact of artifacts) await writeFile(join(outputDir, `${artifact.id}.json`), json(artifact));
  const index = {
    game: 'poe2',
    gameVersion: contract.approval.gameVersion,
    pobVersion: contract.approval.pobVersion,
    pobCommit: contract.commit,
    patchHash: patchFacts.patchHash,
    builds: eligible,
  };
  await writeFile(join(outputDir, 'index.json'), json(index));
  return { artifacts, index };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    holdPipelineLock('poe2:builds:build', { game: 'poe2' });
    const { artifacts, index } = await compilePoe2Seeds({
      allowDrafts: process.argv.includes('--drafts'),
    });
    console.log(`Compiled ${artifacts.length} PoE 2 build seed(s); ${index.builds.length} verified and catalogue-eligible.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
