import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import ts from 'typescript';
import { assertProductionApproval, contract } from '../pob/oracle.mjs';
import { resolveBuildCommand } from '../../builds/dispatch.mjs';
import { evaluatePoe2CandidateGates } from './candidate-gates.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const PROPOSAL = 'src/poe2/builds/calibration/proposal.json';
const REPORT = 'src/poe2/builds/calibration/candidate-report.json';
const EVIDENCE = 'src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json';
const HASH = /^[a-f0-9]{64}$/;
const CHECKPOINTS = ['campaign-42', 'endgame-90'];
const ARCHETYPES = ['spell', 'attack', 'minion'];
const RESISTANCES = ['fireResist', 'coldResist', 'lightningResist'];
const DAMAGE_GATE = {
  spell: 'positive-spell-damage-output',
  attack: 'positive-attack-damage-output',
  minion: 'positive-minion-damage-output',
};
const EXPECTED_PAIRS = ARCHETYPES.flatMap((archetype) =>
  CHECKPOINTS.map((checkpoint) => `${archetype}/${checkpoint}`)).sort();
const ORACLE_SOURCES = new Set([
  'pinned-oracle-controlled-item-mod-ablation',
  'pinned-oracle-controlled-attribute-gear-removal',
  'pinned-oracle-controlled-unsupported-equipment-line',
]);
const DISPATCH_POE2_COMMANDS = {
  build: '../poe2/builds/compile.mjs',
  verify: '../poe2/builds/verify.mjs',
  'patch-facts': '../poe2/builds/patch-facts.mjs',
  check: '../poe2/builds/check.mjs',
};
// The candidate harness is a separate review tool. Production verification
// must keep using gates.mjs and never import the proposal, report or evaluator.
const CANDIDATE_MODULES = ['scripts/poe2/builds/candidate-gates.mjs', 'scripts/poe2/builds/calibrate-candidate.mjs'];
const CANDIDATE_ARTIFACTS = [
  'src/poe2/builds/calibration/proposal.json',
  'src/poe2/builds/calibration/candidate-report.json',
];
const FORBIDDEN_REFERENCES = [
  'candidate-gates',
  'calibrate-candidate',
  'candidate-report.json',
  'calibration/proposal.json',
  'poe2-calibration-cross-archetype-probes',
];
const PRODUCTION_ENTRYPOINTS = [
  'scripts/builds/dispatch.mjs',
  'scripts/poe2/builds/compile.mjs',
  'scripts/poe2/builds/verify.mjs',
  'scripts/poe2/builds/check.mjs',
  'scripts/poe2/builds/validate.mjs',
  'scripts/poe2/builds/gates.mjs',
  'scripts/poe2/builds/patch-facts.mjs',
];
// The AST string scan covers these roots only. The import graph starts from the
// scripts entrypoints above; it does not traverse src.
const STRING_SCAN_ROOTS = ['src', 'scripts'];
const SOURCE_EXTENSIONS = ['.mjs', '.js', '.ts', '.tsx'];

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const artifactPath = (path) => resolve(ROOT, path);

async function readJson(path) {
  const bytes = await readFile(artifactPath(path));
  return { bytes, json: JSON.parse(bytes) };
}

function decodeCode(code) {
  return inflateSync(Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64'));
}

function assertHash(value, label) {
  assert.match(value ?? '', HASH, `${label} must be a SHA-256 digest`);
}

// Rebuild the oracle result shape from committed measurements so candidate
// gates can be re-evaluated offline. The evidence does not persist
// unsupportedMechanics; these source probes are successful clean measurements
// and store an empty errors array.
function resultFromEvidence(record, evidence) {
  return {
    gameVersion: evidence.gameVersion,
    pobVersion: evidence.pobVersion,
    tree: '0_5',
    class: record.class,
    skill: record.skill,
    level: record.characterLevel,
    inputSha256: record.measurementXmlSha256,
    exportedCodeSha256: record.codeSha256,
    errors: record.errors,
    unsupportedMechanics: [],
    gemRequirements: record.gemRequirements,
    allocatedNodeIds: record.allocatedNodeIds,
    weaponSetAssignments: record.weaponSetAssignments,
    metrics: record.metrics,
  };
}

// Reproduce the writer's evaluator-only mutations from the committed reference
// measurement. The recipe must stay stable; an unexpected ID fails closed.
function applyEvaluatorMutation(base, entry, { damageMetric, belowResistanceMinimum }) {
  const suffix = entry.id.split('/').pop();
  if (suffix === 'life-zero') {
    return { ...base, metrics: { ...base.metrics, life: 0 } };
  }
  if (suffix === `${damageMetric}-zero`) {
    return { ...base, metrics: { ...base.metrics, [damageMetric]: 0 } };
  }
  if (suffix === 'spirit-over-reserved') {
    return { ...base, metrics: { ...base.metrics, unreservedSpirit: -0.01 } };
  }
  const resistanceSuffix = '-below-boundary';
  if (suffix.endsWith(resistanceSuffix)) {
    const metric = suffix.slice(0, -resistanceSuffix.length);
    if (!RESISTANCES.includes(metric)) assert.fail(`unexpected resistance mutation ${entry.id}`);
    return { ...base, metrics: { ...base.metrics, [metric]: belowResistanceMinimum } };
  }
  const attributeSuffix = '-requirement-shortfall';
  if (suffix.endsWith(attributeSuffix)) {
    const attribute = suffix.slice(0, -attributeSuffix.length);
    const short = attribute.slice(0, 3);
    if (!['str', 'dex', 'int'].includes(short)) assert.fail(`unexpected attribute mutation ${entry.id}`);
    return {
      ...base,
      metrics: { ...base.metrics, [attribute]: 0 },
      gemRequirements: base.gemRequirements.map((gem, index) => ({
        ...gem,
        str: index === 0 && short === 'str' ? 1 : 0,
        dex: index === 0 && short === 'dex' ? 1 : 0,
        int: index === 0 && short === 'int' ? 1 : 0,
      })),
    };
  }
  assert.fail(`unexpected evaluator-only negative ${entry.id}`);
}

function scriptKindFor(file) {
  if (file.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

// Parse real JS/TS syntax so comments, regex literals and JSX text cannot
// desynchronize a manual quote scanner.
function scanSource(file, source) {
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(file),
  );
  const imports = new Set();
  const strings = [];
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        imports.add(node.moduleSpecifier.text);
      }
    }
    if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const isImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
      const argument = node.arguments[0];
      if ((isImport || isRequire) &&
          (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument))) {
        imports.add(argument.text);
      }
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      strings.push(node.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return { imports: [...imports].filter((specifier) => specifier.startsWith('.')), strings };
}

test('candidate artifacts bind their exact source bytes and remain candidate-only', async () => {
  const [proposalFile, reportFile, evidenceFile] = await Promise.all([
    readJson(PROPOSAL),
    readJson(REPORT),
    readJson(EVIDENCE),
  ]);
  const { json: proposal } = proposalFile;
  const { json: report } = reportFile;
  const { json: evidence } = evidenceFile;

  assert.equal(proposal.schemaVersion, 1);
  assert.equal(proposal.status, 'candidate-not-approved');
  assert.deepEqual(proposal.publication, {
    productionGatesChanged: false,
    cataloguePromotionAllowed: false,
    requiresExternalReview: true,
  });

  assert.equal(report.schemaVersion, 1);
  assert.equal(report.proposalId, proposal.id);
  assert.equal(report.status, 'candidate-only-not-calibrated');
  assert.deepEqual(report.publication, proposal.publication);

  // Hash bindings are recomputed from the committed bytes, not trusted.
  assert.equal(report.proposalSha256, sha256(proposalFile.bytes));
  assert.equal(report.sourceEvidenceSha256, sha256(evidenceFile.bytes));

  // Every artifact stays pinned to the oracle contract, not merely to itself.
  assert.doesNotThrow(() => assertProductionApproval(),
    'oracle contract approval must match the recorded production scope');
  assert.equal(contract.approval.gameVersion, '0.5.0');
  assert.equal(contract.approval.pobVersion, 'v0.23.1');
  assert.match(contract.commit, /^[a-f0-9]{40}$/, 'oracle contract commit must be a git object id');
  for (const [label, artifact] of [
    ['proposal', proposal], ['report', report], ['evidence', evidence],
  ]) {
    assert.equal(artifact.gameVersion, contract.approval.gameVersion, `${label} gameVersion`);
    assert.equal(artifact.pobVersion, contract.approval.pobVersion, `${label} pobVersion`);
    assert.equal(artifact.pobCommit, contract.commit, `${label} pobCommit`);
  }
  assert.equal(evidence.status, 'oracle-measured-probes-not-must-pass-calibration-set');

  const resistanceRule = proposal.commonRules.find(({ id }) => id === 'elemental-resistance-cap');
  assert(resistanceRule, 'proposal must define the candidate resistance rule');
  assert.equal(resistanceRule.enforcement, 'candidate-only');
  assert.equal(resistanceRule.kind, 'provisional-performance');
  assert.equal(resistanceRule.operator, 'minimum');
  assert.deepEqual(resistanceRule.metric, RESISTANCES);
  assert.deepEqual(resistanceRule.checkpoints, CHECKPOINTS);
  assert(Number.isFinite(resistanceRule.value), 'candidate resistance minimum must be finite');
  const resistanceMinimum = resistanceRule.value;
  const unresolved = new Set(proposal.unresolved.map(({ id }) => id));
  for (const id of ['life-ehp-max-hit', 'damage-performance', 'mana-sustain', 'chaos-resistance', 'progression-and-availability']) {
    assert(unresolved.has(id), `proposal must keep "${id}" unresolved`);
  }

  assert(Array.isArray(evidence.records));
  assert(evidence.records.every(({ pobCommit }) => pobCommit === contract.commit),
    'every evidence record must use the approved PoB commit');
  assert.deepEqual(evidence.archetypeMetricMap, Object.fromEntries(ARCHETYPES.map((archetype) => [
    archetype,
    proposal.archetypeRules[archetype].damageMetric,
  ])), 'evidence archetypeMetricMap must match the proposal damage metrics');
  assert.deepEqual(evidence.records.map(({ archetype, checkpoint }) => `${archetype}/${checkpoint}`).sort(), EXPECTED_PAIRS);
  const evidenceByPair = new Map(evidence.records.map((record) => [
    `${record.archetype}/${record.checkpoint}`,
    record,
  ]));

  assert.equal(report.referenceCases.length, 6);
  assert.equal(report.mustPass.length, 6);
  assert.equal(report.mustFail.length, 84);
  assert.deepEqual(report.referenceCases.map(({ id }) => id).sort(), EXPECTED_PAIRS);
  assert.deepEqual(report.mustPass.map(({ id }) => id).sort(), EXPECTED_PAIRS);
  assert(report.mustPass.every(({ expected, matched }) => expected === 'pass' && matched === true));
  const mustFailById = new Map(report.mustFail.map((entry) => [entry.id, entry]));

  for (const reference of report.referenceCases) {
    const source = evidenceByPair.get(reference.id);
    assert(source, `${reference.id}: missing source evidence record`);
    assert.equal(reference.expected, 'pass');
    assert.equal(reference.matched, true);
    assert.equal(reference.archetype, source.archetype);
    assert.equal(reference.checkpoint, source.checkpoint);
    assertHash(source.codeSha256, `${reference.id} evidence codeSha256`);
    assertHash(source.measurementXmlSha256, `${reference.id} evidence measurementXmlSha256`);
    // The fixture fields are harness labels/provenance. The fixture files are
    // not repo artifacts; the committed code/XML hashes are what this guard
    // can verify.
    assert.equal(typeof source.fixture, 'string');
    assert(source.fixture.trim().length > 0, `${reference.id}: fixture label must be present`);
    assertHash(source.sourceFixtureSha256, `${reference.id} sourceFixtureSha256 provenance`);
    // The evidence record binds its own exported code and XML bytes.
    assert.equal(source.codeSha256, sha256(source.pobCode));
    assert.equal(source.measurementXmlSha256, sha256(decodeCode(source.pobCode)));
    // The report binds back to those same bytes and measurements.
    assert.equal(reference.codeSha256, source.codeSha256);
    assert.equal(reference.inputSha256, source.measurementXmlSha256);
    assert.deepEqual(reference.measurements, source.metrics);
    const damageMetric = proposal.archetypeRules[reference.archetype].damageMetric;
    assert.equal(source.archetypeDpsMetric, damageMetric,
      `${reference.id}: source evidence DPS metric differs from the proposal`);
    const recomputed = evaluatePoe2CandidateGates(
      reference.archetype,
      reference.checkpoint,
      resultFromEvidence(source, evidence),
      { resistanceMinimum, damageMetric },
    );
    assert.equal(recomputed.passed, reference.matched, `${reference.id}: recomputed candidate outcome differs`);
    assert.deepEqual(reference.gateChecks, recomputed.checks, `${reference.id}: stored gate checks drift`);
    assert.deepEqual(reference.attributeChecks, recomputed.attributeChecks,
      `${reference.id}: stored attribute checks drift`);
    assert.equal(reference.negativeCases.length, 14, `${reference.id}: expected fourteen negative cases`);
    assert.equal(reference.negativeCases.filter(({ source: caseSource }) => caseSource === undefined).length, 9,
      `${reference.id}: expected nine evaluator-only negative cases`);
    assert.equal(reference.negativeCases.filter(({ source: caseSource }) => caseSource !== undefined).length, 5,
      `${reference.id}: expected five oracle-derived negative cases`);
    assert(reference.negativeCases.every(({ matched }) => matched === true));
    for (const negative of reference.negativeCases) {
      assert.equal(mustFailById.has(negative.id), true, `${negative.id}: missing from mustFail`);
      assert.deepEqual(negative, mustFailById.get(negative.id),
        `${negative.id}: per-reference record differs from mustFail`);
    }
  }

  const perReferenceNegativeIds = report.referenceCases
    .flatMap(({ negativeCases }) => negativeCases.map(({ id }) => id));
  assert.equal(perReferenceNegativeIds.length, report.mustFail.length);
  assert.equal(new Set(perReferenceNegativeIds).size, perReferenceNegativeIds.length,
    'per-reference negative case IDs must not duplicate');
  const mustFailIds = report.mustFail.map(({ id }) => id);
  assert.equal(new Set(mustFailIds).size, mustFailIds.length, 'mustFail IDs must not duplicate');
  assert.deepEqual(perReferenceNegativeIds.slice().sort(), mustFailIds.slice().sort(),
    'per-reference negative cases must match mustFail exactly');
});

test('negative evidence split matches the documented oracle and evaluator-only counts', async () => {
  const [{ json: proposal }, { json: report }, { json: evidence }] = await Promise.all([
    readJson(PROPOSAL),
    readJson(REPORT),
    readJson(EVIDENCE),
  ]);
  const resistanceMinimum = proposal.commonRules
    .find(({ id }) => id === 'elemental-resistance-cap')?.value;
  assert(Number.isFinite(resistanceMinimum));
  const belowResistanceMinimum = resistanceMinimum -
    Math.max(Number.MIN_VALUE, Math.abs(resistanceMinimum) * 1e-6);
  const evidenceByPair = new Map(evidence.records.map((record) => [
    `${record.archetype}/${record.checkpoint}`,
    record,
  ]));
  const reportReferenceByPair = new Map(report.referenceCases.map((reference) => [reference.id, reference]));

  const negatives = report.mustFail;
  assert.equal(negatives.length, 84);
  assert(negatives.every(({ expected, matched }) => expected === 'fail' && matched === true));

  const oracleDerived = negatives.filter(({ source }) => source !== undefined);
  const evaluatorOnly = negatives.filter(({ source }) => source === undefined);
  assert.equal(oracleDerived.length, 30, '30 pinned-oracle negatives are expected');
  assert.equal(evaluatorOnly.length, 54, '54 evaluator-only negatives are expected');
  assert(oracleDerived.every(({ source }) => ORACLE_SOURCES.has(source)));

  const bySource = Object.groupBy(oracleDerived, ({ source }) => source);
  assert.equal(bySource['pinned-oracle-controlled-item-mod-ablation']?.length, 18);
  assert.equal(bySource['pinned-oracle-controlled-attribute-gear-removal']?.length, 6);
  assert.equal(bySource['pinned-oracle-controlled-unsupported-equipment-line']?.length, 6);

  // Only these 18 cases remeasure a real oracle result and reach the candidate
  // resistance threshold. The other 12 oracle negatives fail before the gate.
  const ablations = bySource['pinned-oracle-controlled-item-mod-ablation'] ?? [];
  assert.equal(ablations.length, 18);
  for (const entry of ablations) {
    assert(RESISTANCES.includes(entry.changedParameter), `${entry.id}: unknown ablated resistance`);
    assert.equal(entry.expectedGate, `proposed-${entry.changedParameter}`);
    assert.match(entry.id, new RegExp(`/${entry.changedParameter}-ablated$`));
    const pair = entry.id.split('/').slice(0, 2).join('/');
    const reference = reportReferenceByPair.get(pair);
    const source = evidenceByPair.get(pair);
    assert(reference && source, `${entry.id}: missing reference evidence`);
    assert.equal(entry.before, reference.measurements[entry.changedParameter]);
    assert(Number.isFinite(entry.before) && entry.before >= resistanceMinimum);
    assert(Number.isFinite(entry.after) && entry.after < resistanceMinimum);
    assertHash(entry.codeSha256, `${entry.id} ablated codeSha256`);
    assertHash(entry.inputSha256, `${entry.id} ablated inputSha256`);

    // Re-evaluate the reported single-metric ablation from committed
    // measurements. This recomputes `matched`/`unrelatedGateChecksPassed` for
    // the 18 resistance cases without re-running PoB2.
    const recomputed = evaluatePoe2CandidateGates(
      reference.archetype,
      reference.checkpoint,
      {
        ...resultFromEvidence(source, evidence),
        metrics: { ...source.metrics, [entry.changedParameter]: entry.after },
      },
      { resistanceMinimum, damageMetric: proposal.archetypeRules[reference.archetype].damageMetric },
    );
    const failedChecks = recomputed.checks.filter(({ passed }) => !passed);
    const unrelatedGateChecksPassed = failedChecks.length === 1 &&
      failedChecks[0].id === entry.expectedGate &&
      recomputed.checks.find(({ id }) => id === 'oracle-output-valid')?.passed === true &&
      recomputed.attributeChecks.every(({ passed }) => passed);
    assert.equal(unrelatedGateChecksPassed, entry.unrelatedGateChecksPassed, `${entry.id}: unrelated checks claim`);
    assert.equal(unrelatedGateChecksPassed && !recomputed.passed, entry.matched, `${entry.id}: recomputed outcome`);
  }
  const ablationPairs = Object.groupBy(ablations, ({ id }) => id.split('/').slice(0, 2).join('/'));
  assert.deepEqual(Object.keys(ablationPairs).sort(), EXPECTED_PAIRS);
  for (const pair of EXPECTED_PAIRS) {
    assert.equal(ablationPairs[pair]?.length, 3, `${pair}: expected one ablation per resistance`);
  }

  const attributeRemovals = bySource['pinned-oracle-controlled-attribute-gear-removal'] ?? [];
  assert.equal(attributeRemovals.length, 6);
  for (const entry of attributeRemovals) {
    assert.equal(entry.expectedGate, 'enabled-gem-attributes');
    assert.equal(entry.oracleError, 'UNSUPPORTED_MECHANICS');
    assert(Array.isArray(entry.diagnostics) && entry.diagnostics.length > 0);
    assert.match(entry.id, /-amulet-removed$/);
    assertHash(entry.codeSha256, `${entry.id} attribute codeSha256`);
  }

  const unknownModifiers = bySource['pinned-oracle-controlled-unsupported-equipment-line'] ?? [];
  assert.equal(unknownModifiers.length, 6);
  for (const entry of unknownModifiers) {
    assert.equal(entry.expectedGate, 'item-modifiers-parsed');
    assert.equal(entry.oracleError, 'UNSUPPORTED_MECHANICS');
    assert(Array.isArray(entry.diagnostics) && entry.diagnostics.length > 0);
    assert(entry.diagnostics.every((message) => message.includes('unparsed item modifier')));
    assert.match(entry.id, /\/unknown-item-modifier$/);
    assertHash(entry.codeSha256, `${entry.id} invalid codeSha256`);
  }

  // Nine synthetic result mutations per reference exercise evaluator wiring.
  const evaluatorPairs = Object.groupBy(evaluatorOnly, ({ id }) => id.split('/').slice(0, 2).join('/'));
  assert.deepEqual(Object.keys(evaluatorPairs).sort(), EXPECTED_PAIRS);
  for (const pair of EXPECTED_PAIRS) {
    assert.equal(evaluatorPairs[pair]?.length, 9, `${pair}: expected nine evaluator-only mutations`);
  }
  const byGate = Object.groupBy(evaluatorOnly, ({ expectedGate }) => expectedGate);
  assert.equal(byGate['positive-life-output']?.length, 6);
  assert.equal(byGate['nonnegative-unreserved-spirit']?.length, 6);
  assert.equal(byGate['enabled-gem-attributes']?.length, 18);
  for (const metric of RESISTANCES) {
    assert.equal(byGate[`proposed-${metric}`]?.length, 6);
  }
  for (const archetype of ARCHETYPES) {
    assert.equal(byGate[DAMAGE_GATE[archetype]]?.length, 2, `${archetype}: expected two damage mutations`);
  }
  assert.deepEqual(
    Object.values(byGate).reduce((total, entries) => total + entries.length, 0),
    54,
  );

  // Re-evaluate all 54 evaluator-only mutations from committed measurements and
  // the proposal value. This independently recomputes their `matched` flags.
  for (const entry of evaluatorOnly) {
    const pair = entry.id.split('/').slice(0, 2).join('/');
    const reference = reportReferenceByPair.get(pair);
    const source = evidenceByPair.get(pair);
    assert(reference && source, `${entry.id}: missing reference evidence`);
    const damageMetric = proposal.archetypeRules[reference.archetype].damageMetric;
    const mutated = applyEvaluatorMutation(
      resultFromEvidence(source, evidence),
      entry,
      { damageMetric, belowResistanceMinimum },
    );
    const recomputed = evaluatePoe2CandidateGates(
      reference.archetype,
      reference.checkpoint,
      mutated,
      { resistanceMinimum, damageMetric },
    );
    const failedChecks = recomputed.checks.filter(({ passed }) => !passed);
    const failedAttributes = recomputed.attributeChecks.filter(({ passed }) => !passed);
    const intendedFailure = entry.expectedGate === 'enabled-gem-attributes'
      ? failedChecks.length === 0 && failedAttributes.length === 1 &&
        failedAttributes[0].id === entry.expectedGate &&
        failedAttributes[0].attribute ===
          entry.id.split('/').pop().replace(/-requirement-shortfall$/, '')
      : failedChecks.length === 1 && failedChecks[0].id === entry.expectedGate &&
        failedAttributes.length === 0;
    assert.equal(intendedFailure, true, `${entry.id}: intended gate was not the only failure`);
    assert.equal(!recomputed.passed, entry.matched, `${entry.id}: recomputed outcome`);
    assert.deepEqual(entry.failures, recomputed.errors, `${entry.id}: stored failures drift`);
  }
});

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

function isSourceFile(path) {
  return SOURCE_EXTENSIONS.some((extension) => path.endsWith(extension)) &&
    !/\.test\.(mjs|js|ts|tsx)$/.test(path);
}

function resolveImport(fromFile, specifier) {
  const base = resolve(dirname(fromFile), specifier);
  for (const candidate of [base, `${base}.mjs`, `${base}.js`, `${base}.ts`, `${base}.tsx`, `${base}.json`,
    join(base, 'index.mjs'), join(base, 'index.js'), join(base, 'index.ts')]) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

test('static production PoE 2 build paths do not import or reference candidate calibration evidence', async () => {
  const candidateModules = new Set(CANDIDATE_MODULES.map(artifactPath));
  const candidateArtifacts = new Set(CANDIDATE_ARTIFACTS.map(artifactPath));

  // Prove the AST scanner ignores comments, regex literals and JSX text while
  // still capturing real path strings.
  const scannerProbe = scanSource('scanner-probe.tsx', `
    // candidate-report.json in a comment
    const pattern = /candidate-report.json/;
    const view = <p>don't use candidate-report.json</p>;
    const real = 'src/poe2/builds/calibration/candidate-report.json';
  `);
  assert.deepEqual(
    scannerProbe.strings.filter((text) => text.includes('candidate-report.json')),
    ['src/poe2/builds/calibration/candidate-report.json'],
  );

  // Pin the CLI dispatch mapping itself; string paths are not import edges.
  const dispatchFile = artifactPath('scripts/builds/dispatch.mjs');
  const dispatchDir = dirname(dispatchFile);
  for (const [operation, expected] of Object.entries(DISPATCH_POE2_COMMANDS)) {
    assert.equal(resolveBuildCommand(operation, 'poe2'), expected, `dispatch ${operation} path`);
    const resolved = resolve(dispatchDir, expected);
    assert(existsSync(resolved), `dispatch ${operation} target must exist`);
    assert(PRODUCTION_ENTRYPOINTS.includes(relative(ROOT, resolved)),
      `dispatch ${operation} target must be a protected entrypoint`);
  }
  assert.throws(() => resolveBuildCommand('calibrate', 'poe2'), /not implemented for poe2/,
    'candidate calibration must not be a production dispatch operation');
  assert.throws(() => resolveBuildCommand('publish', 'poe2'), /not implemented for poe2/,
    'PoE 2 must not have a publish dispatch route');

  // Transitive static imports from every shipped PoE 2 build entrypoint.
  const visited = new Set();
  const queue = PRODUCTION_ENTRYPOINTS.map(artifactPath);
  while (queue.length) {
    const file = queue.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    assert(!candidateModules.has(file),
      `${relative(ROOT, file)} must not be reachable from production entrypoints`);
    assert(!candidateArtifacts.has(file),
      `${relative(ROOT, file)} must not be imported by production code`);
    const { imports } = scanSource(file, await readFile(file, 'utf8'));
    for (const specifier of imports) {
      const imported = resolveImport(file, specifier);
      assert(imported, `${relative(ROOT, file)}: unresolved relative import "${specifier}"`);
      queue.push(imported);
    }
  }
  assert([...candidateModules].every((file) => !visited.has(file)));

  // The AST string scan catches path strings that are not import edges.
  const sourceFiles = (
    await Promise.all(STRING_SCAN_ROOTS.map((root) => walk(resolve(ROOT, root))))
  ).flat().filter(isSourceFile);
  assert(sourceFiles.length > 0);
  const allowed = new Set(candidateModules);
  for (const file of sourceFiles) {
    if (allowed.has(file)) continue;
    const { strings } = scanSource(file, await readFile(file, 'utf8'));
    for (const reference of FORBIDDEN_REFERENCES) {
      assert(!strings.some((text) => text.includes(reference)),
        `${relative(ROOT, file)} must not reference candidate calibration "${reference}"`);
    }
  }

  // The report and proposal exist only as committed review artifacts, not as
  // generated production inputs.
  for (const artifact of CANDIDATE_ARTIFACTS) {
    assert(existsSync(artifactPath(artifact)), `${artifact} must remain committed`);
  }
});
