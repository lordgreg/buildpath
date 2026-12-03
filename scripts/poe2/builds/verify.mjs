#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExportedCode } from '../pob/check-code.mjs';
import { contract } from '../pob/oracle.mjs';
import { evaluatePoe2Gates } from './gates.mjs';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { validatePoe2PatchFacts } from './patch-facts.mjs';
import { validateProgression } from '../tree/progression.mjs';
import { contract as treeContract, validateSourceFile } from '../tree/validate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const stable = (value) => JSON.stringify(value);
const canonical = (value) => Array.isArray(value)
  ? value.map(canonical)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]))
    : value;
const same = (left, right) => stable(canonical(left)) === stable(canonical(right));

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

export async function verifyPoe2Seeds({
  seedsDir = resolve(ROOT, 'src/poe2/builds/seeds'),
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  reportsDir = resolve(ROOT, 'src/poe2/builds/verification'),
  oracleOptions,
  patchFacts = readCurrentPatchFacts(),
} = {}) {
  if (contract.approval.productionEnabled !== true) throw new Error('PoE 2 production verification is disabled');
  if (!validatePoe2PatchFacts(patchFacts)) {
    throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  }
  let files;
  try {
    files = (await readdir(seedsDir)).filter((file) => file.endsWith('.json')).sort();
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`PoE 2 seed directory does not exist: ${seedsDir}`);
    throw error;
  }
  if (files.length === 0) throw new Error(`No PoE 2 build seeds found in ${seedsDir}`);
  await mkdir(reportsDir, { recursive: true });
  for (const file of files) {
    const seedBytes = await readFile(join(seedsDir, file));
    const seed = JSON.parse(seedBytes);
    const inputBytes = await readFile(join(inputsDir, file));
    const input = JSON.parse(inputBytes);
    if (!Array.isArray(input.checkpoints) || input.checkpoints.length !== seed.progression.length ||
        new Set(input.checkpoints.map((c) => c?.id)).size !== input.checkpoints.length ||
        new Set(seed.progression.map((step) => step.id)).size !== seed.progression.length ||
        input.checkpoints.some((checkpoint) => !seed.progression.some((step) => step.id === checkpoint?.id))) {
      throw new Error(`${file}: checkpoint inputs must cover every authored step exactly once`);
    }
    const checkpoints = [];
    for (const step of seed.progression) {
      const calibrated = Array.isArray(step.gates) && step.gates.length > 0;
      if ((step.gates !== undefined && !Array.isArray(step.gates)) ||
          !Array.isArray(step.expectedNodeIds) || !Array.isArray(step.expectedWeaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: allocation expectations must be authored`);
      }
      const authored = input.checkpoints.find((c) => c.id === step.id);
      if (typeof step.pobCode !== 'string' || authored.pobCode !== step.pobCode) {
        throw new Error(`${file}/${step.id}: verification code must exactly match the authored progression code`);
      }
      const result = checkExportedCode(authored.pobCode, oracleOptions);
      if (!matchesAuthoredIdentity(result, seed)) {
        throw new Error(`${file}/${step.id}: PoB2 code class, ascendancy, or tree mismatch`);
      }
      const gates = calibrated ? evaluatePoe2Gates(result.metrics, step.gates) : null;
      if ((gates && !gates.passed) || !same(result.allocatedNodeIds, step.expectedNodeIds) ||
          !same(result.weaponSetAssignments, step.expectedWeaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: gate or allocation verification failed`);
      }
      checkpoints.push({
        id: step.id, ...(calibrated ? { passed: true } : {}), pobCode: authored.pobCode,
        allocatedNodeIds: result.allocatedNodeIds,
        weaponSetAssignments: result.weaponSetAssignments,
        measurements: result.metrics, ...(gates ? { gateChecks: gates.checks } : {}),
        inputSha256: result.inputSha256, codeSha256: result.exportedCodeSha256,
      });
    }
    const sourceRoot = oracleOptions?.source ?? process.env.POB2_SOURCE;
    if (!sourceRoot) throw new Error('POB2_SOURCE is required for pinned tree progression validation');
    const treeValidation = await validateSourceFile(join(sourceRoot, treeContract.source.path));
    if (!treeValidation.valid) {
      throw new Error(`${file}: pinned PoE 2 tree validation failed: ${treeValidation.errors.join('; ')}`);
    }
    const progression = validateProgression({
      class: seed.class,
      ascendancy: seed.ascendancy,
      orderedCheckpoints: checkpoints.map((checkpoint) => {
        const step = seed.progression.find(({ id }) => id === checkpoint.id);
        return {
          id: checkpoint.id,
          kind: step.kind,
          allocatedNodeIds: checkpoint.allocatedNodeIds,
          weaponSetAssignments: checkpoint.weaponSetAssignments,
          respecEvidence: step.respecEvidence,
        };
      }),
    }, treeValidation.source);
    if (!progression.valid) {
      throw new Error(`${file}: tree progression validation failed: ${progression.errors.join('; ')}`);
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
    const human = input.humanEvidence;
    const report = {
      ...oracleFacts, status: checkpoints.every((item) => item.passed === true) ? 'pass' : 'uncalibrated', oracleSha256,
      review: human?.review ?? null,
      ratings: human?.ratings ?? [],
    };
    await writeFile(join(reportsDir, file), `${JSON.stringify(report, null, 2)}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  holdPipelineLock('poe2:builds:verify', { game: 'poe2' });
  verifyPoe2Seeds().then(() => console.log('PoE 2 checkpoint verification complete.'))
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}
