#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExportedCode } from '../pob/check-code.mjs';
import { contract } from '../pob/oracle.mjs';
import { loadPoe2TreeSource } from '../tree/geometry-source.mjs';
import { validateAscendancyAwardOrder, validateProgression } from '../tree/progression.mjs';
import { assessOrdinaryPointLegality, createPointAccounting } from '../tree/points.mjs';
import { evaluatePoe2Gates } from './gates.mjs';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { validatePoe2PatchFacts } from './patch-facts.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const stable = (value) => JSON.stringify(value);

function readCurrentPatchFacts(path = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json')) {
  const facts = JSON.parse(readFileSync(path, 'utf8'));
  if (!validatePoe2PatchFacts(facts)) {
    throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  }
  return facts;
}

export function matchesAuthoredIdentity(result, seed) {
  const ascendancy = result.ascendancy === 'None' ? null : result.ascendancy;
  return result.class === seed.class &&
    ascendancy === seed.ascendancy &&
    result.tree === '0_5';
}

// Runs the offline tree/progression validators over the measured checkpoint
// sequence. `respecEvidence` stays an authored declaration; this does not
// establish a point budget or live-client legality.
export function validateMeasuredTreeEvidence({ file, seed, measuredCheckpoints, treeSource }) {
  const orderedCheckpoints = seed.progression.map((step, index) => ({
    id: step.id,
    kind: step.kind,
    allocatedNodeIds: measuredCheckpoints[index]?.allocatedNodeIds,
    weaponSetAssignments: measuredCheckpoints[index]?.weaponSetAssignments,
    respecEvidence: step.respecEvidence,
    pointAccounting: measuredCheckpoints[index]?.pointAccounting,
  }));
  const result = validateProgression(
    { class: seed.class, ascendancy: seed.ascendancy, orderedCheckpoints },
    treeSource,
  );
  if (!result.valid) throw new Error(`${file}: ${result.errors.join('; ')}`);
  const ascendancyOrder = seed.presentation?.ascendancyOrder;
  if (Array.isArray(ascendancyOrder)) {
    const errors = validateAscendancyAwardOrder({
      className: seed.class,
      ascendancy: seed.ascendancy,
      orderedNodeIds: ascendancyOrder,
      measuredCheckpoints,
    }, treeSource);
    if (errors.length) throw new Error(`${file}: ${errors.join('; ')}`);
  }
  return result;
}

// PoB2's source-derived player-progress estimate is not evidence that the game
// awarded the points needed by a checkpoint. Do not let passing measurements
// or gates silently turn that unknown into production eligibility.
export function productionLegalityBlockers(checkpoints, seed = null) {
  const blockers = [];
  const hasAscendancyPoints = checkpoints.some((checkpoint) =>
    (checkpoint.pointAccounting?.counts?.ascendancy ?? 0) > 0);
  if (hasAscendancyPoints && !Array.isArray(seed?.presentation?.ascendancyOrder)) {
    blockers.push('ascendancy award order with major-notable milestones is not established');
  }
  for (const checkpoint of checkpoints) {
    const accounting = checkpoint.pointAccounting;
    if (assessOrdinaryPointLegality(
      accounting?.observedLevel,
      accounting?.counts?.ordinary,
    ).status !== 'pass') {
      blockers.push(`${checkpoint.id}: ordinary passive-point legality is not established`);
    }
    if ((accounting?.counts?.weaponSet1 ?? 0) > 0 ||
        (accounting?.counts?.weaponSet2 ?? 0) > 0) {
      if (accounting?.gameLegality !== 'established') {
        blockers.push(`${checkpoint.id}: weapon-set passive-point legality is not established`);
      }
    }
    if ((accounting?.counts?.secondaryAscendancy ?? 0) > 0 &&
        accounting?.secondaryAscendancyTrialAwards !== 'established') {
      blockers.push(`${checkpoint.id}: secondary ascendancy trial award timing is not established`);
    }
    if ((accounting?.counts?.ascendancy ?? 0) > 0 &&
        accounting?.ascendancyTrialAwards !== 'established') {
      blockers.push(`${checkpoint.id}: ascendancy trial award timing is not established`);
    }
    if ([
      accounting?.modifiers?.extraPoints,
      accounting?.modifiers?.extraWeaponSetPoints,
      accounting?.modifiers?.weaponSetPassivePoints,
    ].some((value) => Number.isFinite(value) && value !== 0) &&
        accounting?.gameLegality !== 'established') {
      blockers.push(`${checkpoint.id}: modified passive-point legality is not established`);
    }
  }
  return blockers;
}

export function validateMeasuredSkillSupports({ file, step, seed, gemRequirements }) {
  const expectedSupports = seed.skills.flatMap(({ supports }) => supports).sort();
  const measuredSupports = gemRequirements.filter(({ support }) => support).map(({ name }) => name).sort();
  if (stable(measuredSupports) !== stable(expectedSupports)) {
    throw new Error(`${file}/${step.id}: measured support gems do not match the authored skills`);
  }
  for (const skill of seed.skills) {
    if (!gemRequirements.some(({ name, support }) => name === skill.name && support === false)) {
      throw new Error(`${file}/${step.id}: authored skill "${skill.name}" was not measured as an active gem`);
    }
    for (const supportName of skill.supports) {
      const support = gemRequirements.find(({ name, support: isSupport }) =>
        name === supportName && isSupport === true);
      if (!support) {
        throw new Error(`${file}/${step.id}: authored support "${supportName}" was not measured`);
      }
      if (!support.compatibleSkills?.includes(skill.name)) {
        throw new Error(`${file}/${step.id}: support "${supportName}" does not apply to authored skill "${skill.name}"`);
      }
    }
  }
}

export async function verifyPoe2Seeds({
  seedsDir = resolve(ROOT, 'src/poe2/builds/seeds'),
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  reportsDir = resolve(ROOT, 'src/poe2/builds/verification'),
  oracleOptions,
  draftsOnly = false,
  lifecycle = draftsOnly ? 'draft' : 'production',
  checkCode = checkExportedCode,
  patchFacts = readCurrentPatchFacts(),
} = {}) {
  if (contract.approval.productionEnabled !== true) throw new Error('PoE 2 production verification is disabled');
  if (!validatePoe2PatchFacts(patchFacts)) {
    throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  }
  if (!['production', 'draft'].includes(lifecycle)) {
    throw new Error('Lifecycle must be "production" or "draft"');
  }
  let files;
  try {
    files = (await readdir(seedsDir)).filter((file) => file.endsWith('.json')).sort();
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`PoE 2 seed directory does not exist: ${seedsDir}`);
    throw error;
  }
  if (files.length === 0) throw new Error(`No PoE 2 build seeds found in ${seedsDir}`);
  files = (await Promise.all(files.map(async (file) => {
    const seed = JSON.parse(await readFile(join(seedsDir, file)));
    if (!['production', 'draft'].includes(seed?.lifecycle)) {
      throw new Error(`${file}: lifecycle must be "production" or "draft"`);
    }
    return { file, seed };
  }))).filter(({ seed }) => seed.lifecycle === lifecycle).map(({ file }) => file);
  if (files.length === 0) return;
  const tree = loadPoe2TreeSource({
    approval: { ...contract.approval, commit: contract.commit },
  });
  if (!tree.valid) {
    throw new Error(`PoE 2 tree geometry does not match the pinned production contract: ${tree.errors.join('; ')}`);
  }
  await mkdir(reportsDir, { recursive: true });
  for (const file of files) {
    const seedBytes = await readFile(join(seedsDir, file));
    const seed = JSON.parse(seedBytes);
    const inputBytes = await readFile(join(inputsDir, file));
    const input = JSON.parse(inputBytes);
    if (Object.hasOwn(input, 'humanEvidence')) {
      throw new Error(`${file}: human sign-off belongs in builds/reviews/<id>.json, outside measurement inputs`);
    }
    if (!Array.isArray(input.checkpoints) || input.checkpoints.length !== seed.progression.length ||
        new Set(input.checkpoints.map((c) => c?.id)).size !== input.checkpoints.length ||
        input.checkpoints.some((checkpoint, index) => checkpoint?.id !== seed.progression[index]?.id)) {
      throw new Error(`${file}: checkpoint inputs must cover every authored step exactly once in authored order`);
    }
    const checkpoints = [];
    for (const [index, step] of seed.progression.entries()) {
      if ((!draftsOnly && (!Array.isArray(step.gates) || !step.gates.length)) ||
          (draftsOnly && (step.gates?.length ?? 0) > 0) ||
          !Array.isArray(step.expectedNodeIds) || !Array.isArray(step.expectedWeaponSetAssignments)) {
        throw new Error(draftsOnly
          ? `${file}/${step.id}: draft measurement requires no authored gates and complete allocation expectations`
          : `${file}/${step.id}: publication requires authored gates and allocation expectations`);
      }
      if (!Number.isInteger(step.order) || step.order < 1 ||
          (index > 0 && step.order <= seed.progression[index - 1].order)) {
        throw new Error(`${file}/${step.id}: checkpoint order must increase in the authored sequence`);
      }
      const authored = input.checkpoints[index];
      if (typeof step.pobCode !== 'string' || authored.pobCode !== step.pobCode) {
        throw new Error(`${file}/${step.id}: verification code must exactly match the authored progression code`);
      }
      const result = checkCode(authored.pobCode, oracleOptions);
      if (!matchesAuthoredIdentity(result, seed)) {
        throw new Error(`${file}/${step.id}: PoB2 code class, ascendancy, or tree mismatch`);
      }
      const gates = draftsOnly
        ? { passed: false, checks: [] }
        : evaluatePoe2Gates(result.metrics, step.gates);
      const gemNames = result.gemRequirements?.map(({ name }) => name).sort();
      const equipmentNames = result.equipmentRequirements?.map(({ name }) => name).sort();
      if (!draftsOnly && !gates.passed) {
        throw new Error(`${file}/${step.id}: gate verification failed`);
      }
      if (Array.isArray(step.expectedGemNames) &&
          stable(gemNames) !== stable([...step.expectedGemNames].sort())) {
        throw new Error(`${file}/${step.id}: measured gem names do not match the authored expectations`);
      }
      validateMeasuredSkillSupports({ file, step, seed, gemRequirements: result.gemRequirements ?? [] });
      if (Array.isArray(step.expectedEquipmentNames) &&
          stable(equipmentNames) !== stable([...step.expectedEquipmentNames].sort())) {
        throw new Error(`${file}/${step.id}: measured equipment names do not match the authored expectations`);
      }
      if (stable(result.allocatedNodeIds) !== stable(step.expectedNodeIds) ||
          stable(result.weaponSetAssignments) !== stable(step.expectedWeaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: measured passive-tree allocation does not match the authored expectations`);
      }
      checkpoints.push({
        id: step.id, passed: !draftsOnly, pobCode: authored.pobCode,
        ...(draftsOnly ? { draftMeasured: true } : {}),
        allocatedNodeIds: result.allocatedNodeIds,
        weaponSetAssignments: result.weaponSetAssignments,
        pointAccounting: createPointAccounting(result),
        measurements: result.metrics, gateChecks: draftsOnly ? [] : gates.checks,
        inputSha256: result.inputSha256, codeSha256: result.exportedCodeSha256,
      });
    }
    validateMeasuredTreeEvidence({ file, seed, measuredCheckpoints: checkpoints, treeSource: tree.source });
    if (!draftsOnly) {
      const blockers = productionLegalityBlockers(checkpoints, seed);
      if (blockers.length) {
        throw new Error(`${file}: production legality is not established: ${blockers.join('; ')}`);
      }
    }
    const oracleFacts = {
      seedSha256: sha256(seedBytes),
      gameVersion: contract.approval.gameVersion,
      pobCommit: contract.commit,
      patchHash: patchFacts.patchHash,
      inputSha256: sha256(inputBytes),
      checkpoints,
    };
    const oracleSha256 = sha256(stable(oracleFacts));
    const report = {
      ...oracleFacts, status: draftsOnly ? 'draft' : 'pass', oracleSha256,
      review: null,
      ratings: [],
    };
    await writeFile(join(reportsDir, file), `${JSON.stringify(report, null, 2)}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  holdPipelineLock('poe2:builds:verify', { game: 'poe2' });
  const draftsOnly = process.argv.includes('--drafts');
  verifyPoe2Seeds({ draftsOnly }).then(() => console.log(
    draftsOnly
      ? 'PoE 2 draft checkpoint measurements complete; no gates were evaluated.'
      : 'PoE 2 checkpoint verification complete.',
  ))
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}
