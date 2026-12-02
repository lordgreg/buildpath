#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract } from '../pob/oracle.mjs';
import { validatePoe2Build } from './validate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const DEFAULT_SEEDS = resolve(ROOT, 'src/poe2/builds/seeds');
const DEFAULT_VERIFICATION = resolve(ROOT, 'src/poe2/builds/verification');
const DEFAULT_OUTPUT = resolve(ROOT, 'src/generated/poe2/builds');
const SCHEMA_PATH = resolve(ROOT, 'src/poe2/builds/schema/build.schema.json');

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

async function listJsonFiles(directory) {
  try {
    return (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function isEligibleVerification(report, seedHash) {
  return report?.status === 'pass' &&
    report.gameVersion === contract.approval.gameVersion &&
    report.pobCommit === contract.commit &&
    report.seedSha256 === seedHash &&
    report.allCheckpointsPassed === true &&
    report.codeRoundTripPassed === true &&
    report.independentReview === true &&
    report.ratingsEvidence === true &&
    Array.isArray(report.checkpoints) &&
    report.checkpoints.length > 0 &&
    report.checkpoints.every((checkpoint) =>
      checkpoint?.passed === true &&
      Array.isArray(checkpoint.nodes) &&
      checkpoint.nodes.length > 0 &&
      typeof checkpoint.pobCode === 'string' &&
      checkpoint.pobCode.length > 0);
}

export async function compilePoe2Seeds({
  seedsDir = DEFAULT_SEEDS,
  verificationDir = DEFAULT_VERIFICATION,
  outputDir = DEFAULT_OUTPUT,
  schemaPath = SCHEMA_PATH,
} = {}) {
  const [schemaText, names] = await Promise.all([
    readFile(schemaPath, 'utf8'),
    listJsonFiles(seedsDir),
  ]);
  const schema = JSON.parse(schemaText);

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
    const verified = isEligibleVerification(report, seedSha256);
    const artifact = {
      ...seed,
      evidence: {
        gameVersion: contract.approval.gameVersion,
        pobVersion: contract.approval.pobVersion,
        pobCommit: contract.commit,
        seedSha256,
        status: verified ? 'verified' : 'draft',
        checkpoints: verified ? report.checkpoints : [],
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
    builds: eligible,
  };
  await writeFile(join(outputDir, 'index.json'), json(index));
  return { artifacts, index };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { artifacts, index } = await compilePoe2Seeds();
    console.log(`Compiled ${artifacts.length} PoE 2 build seed(s); ${index.builds.length} verified and catalogue-eligible.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
