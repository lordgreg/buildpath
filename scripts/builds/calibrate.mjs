#!/usr/bin/env node
/**
 * Calibrates the gates in both directions (PLAN-BUILDS.md §8, D20).
 *
 *   POB_DIR=.cache/pob/src npm run builds:calibrate
 *
 * Must-pass: the three P2 seeds at every checkpoint, re-geared by the same
 * synthesiser the verifier uses. Must-fail: ten declarative mutations, each
 * caused by one named defect. A pass where a failure is expected means the gate
 * is too loose; a failure where a pass is expected means it is too strict.
 *
 * The committed report is evidence, not a log: `verify.mjs` only marks the
 * catalogue calibrated when this report matches the current gates.
 *
 * `scripts/builds/pool.mjs` measures the seeds in parallel. Must-pass is
 * sharded one seed per child (`--seed=<id> --shard-out=<path>`), the fixtures
 * travel as one shard (`--fixtures --shard-out=<path>`), and the pool finishes
 * with `--merge=<dir>`. A merge re-checks completeness and order, so a missing
 * shard fails the run instead of quietly shrinking the evidence.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  assertNodeCount,
  ascendancyName,
  buildCheckpointSpec,
  evaluateGate,
  gates,
  gateThresholdsHash,
  measuredCheckpointsFor,
  outDir,
  readYaml,
  runOracle,
  scaledMetrics,
  seedsDir,
} from './pipeline.mjs';
import { holdPipelineLock } from './lock.mjs';

holdPipelineLock('builds:calibrate');

const args = process.argv.slice(2);
const argValue = (name) =>
  args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);
const onlySeed = argValue('--seed');
const fixturesOnly = args.includes('--fixtures');
const shardOut = argValue('--shard-out');
const mergeDir = argValue('--merge');

// A partial run must never be mistaken for the committed evidence: without a
// shard path it would overwrite calibration.json with a slice of itself.
if ((onlySeed || fixturesOnly) && !shardOut) {
  throw new Error('--seed and --fixtures need --shard-out; run builds:calibrate for the full report');
}

const reportPath = resolve(outDir, 'calibration.json');
const gatesHash = gateThresholdsHash();
const pobRef = process.env.POB_REF ?? 'v2.69.0';
const calibration = readYaml(resolve(seedsDir, 'config/calibration.yaml'));
const seedFiles = readdirSync(seedsDir).filter((name) => name.endsWith('.yaml')).sort();
const seeds = new Map(
  seedFiles.map((file) => {
    const seed = readYaml(resolve(seedsDir, file));
    seed.ascendancyName = ascendancyName(seed);
    return [seed.id, seed];
  }),
);

const passSeeds =
  calibration.mustPass?.seeds === 'all'
    ? [...seeds.keys()].sort()
    : calibration.mustPass?.seeds ?? [];
const passBands =
  calibration.mustPass?.checkpoints === 'all'
    ? null
    : calibration.mustPass?.checkpoints ?? [];

const planCache = new Map();
async function endgamePlan(seed) {
  if (!planCache.has(seed.id)) {
    const planStep = measuredCheckpointsFor(seed).at(-1);
    const { spec } = buildCheckpointSpec(seed, planStep.id, {
      checkpoint: planStep,
      planOnly: true,
      name: `${seed.id}-calibration-plan`,
    });
    const plan = await runOracle(spec);
    if (!plan.endgame?.length) throw new Error(`${seed.id}: no endgame tree`);
    planCache.set(seed.id, plan);
  }
  return planCache.get(seed.id);
}

async function evaluate(seedId, checkpointId, mutate = {}) {
  const seed = seeds.get(seedId);
  if (!seed) throw new Error(`unknown calibration seed "${seedId}"`);
  const checkpoint = measuredCheckpointsFor(seed).find((entry) => entry.id === checkpointId);
  if (!checkpoint) throw new Error(`unknown calibration step "${checkpointId}"`);
  const plan = await endgamePlan(seed);
  const points = mutate.points ?? checkpoint.points;
  const { spec, gear } = buildCheckpointSpec(seed, checkpointId, {
    checkpoint,
    endgameNodes: plan.endgame,
    pruneTo: Math.max(1, points - 1),
    ...mutate,
  });
  const metrics = await runOracle(spec);
  assertNodeCount(seed.id, checkpointId, metrics);
  const scaled = scaledMetrics(seed, metrics);
  const gate = gates.checkpoints[checkpoint.band];
  const result = evaluateGate(
    checkpoint,
    scaled,
    seed.gateProfile ?? 'standard',
  );
  return {
    seed: seed.id,
    checkpoint: checkpointId,
    metrics: {
      dps: Math.round(scaled.dps),
      life: Math.round(metrics.life),
      ehp: Math.round(metrics.ehp),
      maxHit: Math.round(metrics.physicalMaxHit),
      chaosResist: Math.round(metrics.chaosResist ?? -100),
    },
    gear: gear.items.length,
    items: metrics.items ?? [],
    thresholds: gate,
    ...result,
  };
}

/**
 * One observation per band per build (D37). A measured sub-step that shares a
 * band with another step adds no information about the threshold, and an
 * unmigrated seed has a band per checkpoint, so its report is unchanged.
 */
function seedSteps(seedId) {
  const seen = new Set();
  const steps = [];
  for (const step of measuredCheckpointsFor(seeds.get(seedId))) {
    if (passBands && !passBands.includes(step.band)) continue;
    if (seen.has(step.band)) continue;
    seen.add(step.band);
    steps.push(step);
  }
  return steps;
}

async function measureMustPass(seedIds) {
  const mustPass = [];
  for (const seedId of seedIds) {
    const entries = [];
    for (const step of seedSteps(seedId)) {
      const { items, ...result } = await evaluate(seedId, step.id);
      entries.push({ id: `${seedId}/${step.id}`, ...result });
    }
    const failing = entries.filter((entry) => !entry.pass);
    console.log(
      `${seedId}: ${entries.length} must-pass observations, ` +
        `${failing.length === 0 ? 'all pass' : `${failing.length} FAIL`}`,
    );
    mustPass.push(...entries);
  }
  return mustPass;
}

async function measureFixtures() {
  const mustFail = [];
  for (const fixture of calibration.mustFail ?? []) {
    const { items, ...result } = await evaluate(fixture.seed, fixture.checkpoint, fixture.mutate ?? {});
    const expected = fixture.failures ?? [];
    const matched = expected.every((substring) =>
      result.failures.some((failure) => failure.includes(substring)),
    );
    mustFail.push({
      id: fixture.id,
      ...result,
      expectedFailures: expected,
      causedByExpectedDefect: matched,
    });
  }

  const uniqueProbe = [];
  for (const fixture of calibration.uniqueProbe ?? []) {
    const withUnique = await evaluate(fixture.seed, fixture.checkpoint, {
      uniques: [fixture.unique],
    });
    const ablated = await evaluate(fixture.seed, fixture.checkpoint, { uniques: [] });
    const parsed = withUnique.items.find((item) => item.slot === fixture.unique.slot);
    const ablationDrop =
      withUnique.metrics.dps > 0
        ? (withUnique.metrics.dps - ablated.metrics.dps) / withUnique.metrics.dps
        : null;
    uniqueProbe.push({
      id: fixture.id,
      seed: fixture.seed,
      checkpoint: fixture.checkpoint,
      unique: fixture.unique.name,
      parsedMods: parsed?.parsed ?? 0,
      baseDps: withUnique.metrics.dps,
      ablatedDps: ablated.metrics.dps,
      ablationDrop: ablationDrop === null ? null : Math.round(ablationDrop * 1000) / 1000,
    });
  }
  return { mustFail, uniqueProbe };
}

function evaluateReport(mustPass, mustFail, uniqueProbe) {
  const passFailures = mustPass.filter((entry) => !entry.pass);
  const failPasses = mustFail.filter((entry) => entry.pass);
  const wrongDefect = mustFail.filter((entry) => !entry.pass && !entry.causedByExpectedDefect);
  const badProbe = uniqueProbe.filter(
    (entry) => entry.parsedMods === 0 || entry.ablationDrop === null,
  );
  const verified =
    mustPass.length >= 10 &&
    mustFail.length >= 10 &&
    uniqueProbe.length >= 1 &&
    passFailures.length === 0 &&
    failPasses.length === 0 &&
    wrongDefect.length === 0 &&
    badProbe.length === 0;
  return {
    report: {
      schemaVersion: 1,
      pobRef,
      gatesHash,
      verified,
      mustPass,
      mustFail,
      uniqueProbe,
    },
    checks: { passFailures, failPasses, wrongDefect, badProbe },
  };
}

function printSummary(report, checks) {
  console.log(
    `calibration: ${report.mustPass.length} must-pass, ${report.mustFail.length} must-fail, ` +
      `${report.uniqueProbe.length} ablation probe, ${report.verified ? 'green' : 'FAILED'}`,
  );
  for (const entry of checks.passFailures) {
    console.log(`  must-pass failed: ${entry.id}: ${entry.failures.join('; ')}`);
  }
  for (const entry of checks.failPasses) {
    console.log(`  must-fail passed: ${entry.id} (the gate is too loose)`);
  }
  for (const entry of checks.wrongDefect) {
    console.log(
      `  must-fail failed for the wrong reason: ${entry.id}: ` +
        `${entry.failures.join('; ')} (expected ${entry.expectedFailures.join(', ')})`,
    );
  }
  for (const entry of checks.badProbe) {
    console.log(
      `  ablation probe failed: ${entry.id}: parsed ${entry.parsedMods} mods, drop ${entry.ablationDrop}`,
    );
  }
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** How many must-pass observations a complete run produces (no oracle needed). */
const expectedMustPass = passSeeds.reduce((total, seedId) => total + seedSteps(seedId).length, 0);

/**
 * Shards are the same records a serial run writes. A merge puts them back in
 * configuration order and refuses a set that is incomplete or was measured
 * under different gates, so evidence cannot silently go missing.
 */
function mergeShards(dir) {
  const files = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort();
  if (files.length === 0) throw new Error(`no calibration shards in ${dir}`);

  const shards = files.map((name) => ({
    name,
    value: JSON.parse(readFileSync(resolve(dir, name), 'utf8')),
  }));
  const first = shards[0].value;
  for (const { name, value } of shards) {
    if (
      value.schemaVersion !== first.schemaVersion ||
      value.gatesHash !== first.gatesHash ||
      value.pobRef !== first.pobRef
    ) {
      throw new Error(
        `${name} was measured under ${value.gatesHash}/${value.pobRef}, ` +
          `not ${first.gatesHash}/${first.pobRef}`,
      );
    }
  }

  const bySeed = new Map();
  let mustFail = [];
  let uniqueProbe = [];
  for (const { name, value } of shards) {
    if (value.mustFail.length > 0 || value.uniqueProbe.length > 0) {
      if (mustFail.length > 0 || uniqueProbe.length > 0) {
        throw new Error(`${name}: more than one fixture shard`);
      }
      mustFail = value.mustFail;
      uniqueProbe = value.uniqueProbe;
    }
    for (const entry of value.mustPass) {
      if (!bySeed.has(entry.seed)) bySeed.set(entry.seed, []);
      bySeed.get(entry.seed).push(entry);
    }
  }

  const mustPass = [];
  for (const seedId of passSeeds) {
    const entries = bySeed.get(seedId);
    if (!entries) continue;
    mustPass.push(...entries);
    bySeed.delete(seedId);
  }
  if (bySeed.size > 0) {
    throw new Error(
      `shards for seeds outside must-pass: ${[...bySeed.keys()].join(', ')}`,
    );
  }
  if (mustPass.length !== expectedMustPass) {
    throw new Error(
      `merged ${mustPass.length} must-pass observations, expected ${expectedMustPass}; ` +
        'a shard is missing',
    );
  }
  if ((calibration.mustFail ?? []).length > 0 && mustFail.length === 0) {
    throw new Error('no fixture shard: must-fail cases are missing');
  }
  return { mustPass, mustFail, uniqueProbe };
}

if (mergeDir) {
  const { mustPass, mustFail, uniqueProbe } = mergeShards(mergeDir);
  const { report, checks } = evaluateReport(mustPass, mustFail, uniqueProbe);
  writeJson(reportPath, report);
  printSummary(report, checks);
  if (!report.verified) process.exitCode = 1;
  process.exit();
}

if (fixturesOnly) {
  const { mustFail, uniqueProbe } = await measureFixtures();
  writeJson(shardOut, {
    schemaVersion: 1,
    pobRef,
    gatesHash,
    mustPass: [],
    mustFail,
    uniqueProbe,
  });
  console.log(
    `fixtures: ${mustFail.length} must-fail, ${uniqueProbe.length} ablation probe`,
  );
  process.exit();
}

const measuredSeeds = onlySeed ? passSeeds.filter((seedId) => seedId === onlySeed) : passSeeds;
if (onlySeed && measuredSeeds.length === 0) {
  throw new Error(`"${onlySeed}" is not a must-pass seed in config/calibration.yaml`);
}
const mustPass = await measureMustPass(measuredSeeds);

if (shardOut) {
  writeJson(shardOut, {
    schemaVersion: 1,
    pobRef,
    gatesHash,
    mustPass,
    mustFail: [],
    uniqueProbe: [],
  });
  process.exit();
}

const { mustFail, uniqueProbe } = await measureFixtures();
const { report, checks } = evaluateReport(mustPass, mustFail, uniqueProbe);
writeJson(reportPath, report);
printSummary(report, checks);
if (!report.verified) process.exit(1);
