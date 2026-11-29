#!/usr/bin/env node
/**
 * Records the no-flask validation for every measured step.
 *
 *   npm run builds:no-flasks
 *
 * The standard gate report is measured with the step's listed flasks active
 * (verify.lua marks every flask slot active). This script re-runs the committed
 * trees with no flasks and writes a separate report, so a review can ask both
 * questions without mixing the two scenarios. It does not touch the build JSON
 * or the published PoB codes.
 *
 * `scripts/builds/pool.mjs` measures the seeds in parallel. Its children pass
 * `--build=<id> --shard-out=<path>` and the pool finishes with `--merge=<dir>`,
 * so the report is still assembled here, from shards, in seed order.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  assertNodeCount,
  ascendancyName,
  buildCheckpointSpec,
  evaluateGate,
  gateThresholds,
  gateThresholdsHash,
  measuredCheckpointsFor,
  outDir,
  readYaml,
  runOracle,
  scaledMetrics,
  seedsDir,
} from './pipeline.mjs';
import { holdPipelineLock } from './lock.mjs';

holdPipelineLock('builds:no-flasks');

const args = process.argv.slice(2);
const argValue = (name) =>
  args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);
const buildFilter = argValue('--build');
const shardOut = argValue('--shard-out');
const mergeDir = argValue('--merge');
const strict = args.includes('--strict');

const reportPath = resolve(outDir, 'validation/no-flasks.json');
const pobRef = process.env.POB_REF ?? 'v2.69.0';
const gatesHash = gateThresholdsHash();

/** The report identity is what a merge has to agree on. */
function assemble(results) {
  const failures = results.filter((result) => !result.pass);
  return {
    schemaVersion: 1,
    scenario: 'no-flasks',
    pobRef,
    gatesHash,
    allPass: failures.length === 0,
    failedCount: failures.length,
    stepCount: results.length,
    results,
  };
}

function writeReport(path, report, buildCount, { verbose = true } = {}) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  if (!verbose) return;
  console.log(
    `no-flask validation: ${report.stepCount} steps across ${buildCount} builds, ` +
      `${report.allPass ? 'all pass' : `${report.failedCount} below floor`} -> ${path}`,
  );
  if (report.failedCount > 0) {
    console.log('below floor:');
    for (const result of report.results.filter((entry) => !entry.pass)) {
      console.log(`  ${result.id}: ${result.failures.join('; ')}`);
    }
  }
}

/**
 * A parallel run has to put the shards back together without re-measuring
 * anything: the shards are the same records the serial run writes.
 */
function mergeShards(dir) {
  const files = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort();
  if (files.length === 0) {
    throw new Error(`no no-flask shards in ${dir}; run the pool again`);
  }
  const shards = files.map((name) => JSON.parse(readFileSync(resolve(dir, name), 'utf8')));
  const [first] = shards;
  for (const [index, shard] of shards.entries()) {
    if (
      shard.scenario !== first.scenario ||
      shard.gatesHash !== first.gatesHash ||
      shard.pobRef !== first.pobRef
    ) {
      throw new Error(
        `${files[index]} was measured under ${shard.gatesHash}/${shard.pobRef}, ` +
          `not ${first.gatesHash}/${first.pobRef}`,
      );
    }
  }
  // Shards are named by seed and each keeps its step order, so concatenating
  // them in file order reproduces the serial report exactly.
  return { report: assemble(shards.flatMap((shard) => shard.results)), builds: shards.length };
}

if (mergeDir) {
  const { report, builds } = mergeShards(mergeDir);
  writeReport(reportPath, report, builds);
  if (strict && !report.allPass) process.exitCode = 1;
  process.exit();
}

const buildFiles = readdirSync(outDir)
  .filter(
    (name) =>
      name.endsWith('.json') &&
      name !== 'index.json' &&
      name !== 'calibration.json' &&
      name !== 'pob-links.json',
  )
  .filter((name) => !buildFilter || name === `${buildFilter}.json`)
  .sort();

if (buildFiles.length === 0) {
  console.error(
    buildFilter
      ? `no compiled build for --build=${buildFilter}`
      : 'no compiled builds found; run `npm run builds:build` first',
  );
  process.exit(1);
}

const results = [];

for (const file of buildFiles) {
  const build = JSON.parse(readFileSync(resolve(outDir, file), 'utf8'));
  const seedPath = resolve(seedsDir, `${build.id}.yaml`);
  if (!existsSync(seedPath)) continue;
  const seed = readYaml(seedPath);
  seed.ascendancyName = ascendancyName(seed);
  const steps = measuredCheckpointsFor(seed);
  let passed = 0;

  for (const step of steps) {
    const nodes = build.tree?.checkpoints?.[step.id];
    if (!nodes) {
      throw new Error(`${build.id}/${step.id}: no committed tree for the no-flask run`);
    }
    const { spec } = buildCheckpointSpec(seed, step.id, {
      checkpoint: step,
      allocatedNodes: nodes,
      dropFlasks: true,
    });
    spec.name = `${build.id}-${step.id}-noflasks`;
    const metrics = await runOracle(spec);
    assertNodeCount(build.id, step.id, metrics);
    const scaled = scaledMetrics(seed, metrics);
    const gate = evaluateGate(step, scaled, seed.gateProfile ?? 'standard');
    if (gate.pass) passed += 1;
    results.push({
      id: `${build.id}/${step.id}`,
      seed: build.id,
      step: step.id,
      metrics: {
        dps: Math.round(scaled.dps),
        life: Math.round(metrics.life),
        ehp: Math.round(metrics.ehp),
        maxHit: Math.round(metrics.physicalMaxHit),
        chaosResist: Math.round(metrics.chaosResist ?? -100),
      },
      thresholds: gateThresholds(step, seed.gateProfile ?? 'standard'),
      pass: gate.pass,
      failures: gate.failures,
    });
  }

  console.log(`${build.id}: ${passed}/${steps.length} no-flask steps pass`);
}

const report = assemble(results);
writeReport(shardOut ?? reportPath, report, buildFiles.length, { verbose: !shardOut });

// A validation report records the scenario; it is not a second gate. `--strict`
// is for a future release check that wants every build to clear the floors
// without flask bonuses.
if (strict && !report.allPass) process.exitCode = 1;
