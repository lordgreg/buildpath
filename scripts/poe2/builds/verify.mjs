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
  await mkdir(reportsDir, { recursive: true });
  for (const file of files) {
    const seedBytes = await readFile(join(seedsDir, file));
    const seed = JSON.parse(seedBytes);
    const inputBytes = await readFile(join(inputsDir, file));
    const input = JSON.parse(inputBytes);
    if (!Array.isArray(input.checkpoints) || input.checkpoints.length !== seed.progression.length ||
        new Set(input.checkpoints.map((c) => c?.id)).size !== input.checkpoints.length ||
        seed.progression.some((step) => !input.checkpoints.some((c) => c.id === step.id))) {
      throw new Error(`${file}: checkpoint inputs must cover every authored step exactly once`);
    }
    const checkpoints = [];
    for (const step of seed.progression) {
      if ((!draftsOnly && (!Array.isArray(step.gates) || !step.gates.length)) ||
          (draftsOnly && (step.gates?.length ?? 0) > 0) ||
          !Array.isArray(step.expectedNodeIds) || !Array.isArray(step.expectedWeaponSetAssignments)) {
        throw new Error(draftsOnly
          ? `${file}/${step.id}: draft measurement requires no authored gates and complete allocation expectations`
          : `${file}/${step.id}: publication requires authored gates and allocation expectations`);
      }
      const authored = input.checkpoints.find((c) => c.id === step.id);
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
      if ((!draftsOnly && !gates.passed) ||
          (Array.isArray(step.expectedGemNames) && stable(gemNames) !== stable([...step.expectedGemNames].sort())) ||
          (Array.isArray(step.expectedEquipmentNames) && stable(equipmentNames) !== stable([...step.expectedEquipmentNames].sort())) ||
          stable(result.allocatedNodeIds) !== stable(step.expectedNodeIds) ||
          stable(result.weaponSetAssignments) !== stable(step.expectedWeaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: ${draftsOnly ? 'draft identity, gem, equipment, or allocation check' : 'gate, gem, equipment, or allocation verification'} failed`);
      }
      checkpoints.push({
        id: step.id, passed: !draftsOnly, pobCode: authored.pobCode,
        ...(draftsOnly ? { draftMeasured: true } : {}),
        allocatedNodeIds: result.allocatedNodeIds,
        weaponSetAssignments: result.weaponSetAssignments,
        measurements: result.metrics, gateChecks: draftsOnly ? [] : gates.checks,
        inputSha256: result.inputSha256, codeSha256: result.exportedCodeSha256,
      });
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
      ...oracleFacts, status: draftsOnly ? 'draft' : 'pass', oracleSha256,
      review: draftsOnly ? null : human?.review ?? null,
      ratings: draftsOnly ? [] : human?.ratings ?? [],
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
