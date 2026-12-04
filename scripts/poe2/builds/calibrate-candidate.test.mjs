import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import { buildCalibrationCandidate } from './calibrate-candidate.mjs';
import { contract } from '../pob/oracle.mjs';

const root = resolve(import.meta.dirname, '../../..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const decode = (code) => inflateSync(Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64')).toString();

test('Spirit over-reservation oracle evidence binds the saved code, deterministic mutation, and fail-closed diagnostic', async () => {
  const source = JSON.parse(await readFile(resolve(root, 'src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json')));
  const artifact = JSON.parse(await readFile(resolve(root, 'src/poe2/builds/experiments/poe2-spirit-overreservation-oracle-negative.json')));
  const reference = source.records.find(({ archetype, checkpoint }) =>
    archetype === 'spell' && checkpoint === 'campaign-42');
  assert(reference, 'expected the saved spell campaign oracle input');
  assert.equal(artifact.status, 'oracle-measured-negative-experiment-not-calibration');
  assert.equal(artifact.pobCommit, contract.commit);
  assert.equal(artifact.pobVersion, contract.approval.pobVersion);
  assert.equal(artifact.gameVersion, contract.approval.gameVersion);
  assert.equal(reference.codeSha256, artifact.source.codeSha256);
  assert.equal(reference.measurementXmlSha256, artifact.source.inputSha256);
  assert.equal(sha256(reference.pobCode), artifact.source.codeSha256);

  const xml = decode(reference.pobCode);
  const wandLine = 'Siphoning Wand\n+1 to Level of all Spell Skills';
  assert.equal(xml.split(wandLine).length - 1, 1, 'expected one source wand to mutate');
  const prepared = xml.replace(wandLine,
    'Rattling Sceptre\nSpirit: 100\n+1 to Level of all Spell Skills');
  const reservationSkill = '<Skill mainActiveSkillCalcs="2" mainActiveSkill="1" enabled="true"><Gem count="1" variantId="ExplosiveTransmutation" nameSpec="Explosive Transmutation" level="1" quality="0" skillId="ExplosiveTransmutationPlayer" gemId="Metadata/Items/Gems/SkillGemExplosiveTransmutation" enabled="true"/></Skill>';
  const controlXml = prepared.replace('</SkillSet>', `${reservationSkill}</SkillSet>`);
  const negativeXml = prepared.replace('</SkillSet>',
    `${reservationSkill.repeat(8)}</SkillSet>`);
  const controlCode = deflateSync(controlXml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
  const negativeCode = deflateSync(negativeXml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
  assert.equal(sha256(controlCode), artifact.mutation.control.codeSha256);
  assert.equal(sha256(controlXml), artifact.mutation.control.inputSha256);
  assert.equal(sha256(negativeCode), artifact.mutation.codeSha256);
  assert.equal(sha256(negativeXml), artifact.mutation.inputSha256);

  const rejection = artifact.rawOracleRejection;
  assert.deepEqual(rejection.details.errors, ['Spirit reservation exceeds available Spirit']);
  assert.deepEqual(rejection.details.unsupportedMechanics, []);
  assert.equal(rejection.code, 'UNSUPPORTED_MECHANICS');
  assert.equal(sha256(JSON.stringify({
    code: rejection.code,
    message: rejection.message,
    details: rejection.details,
  })), rejection.serializedSha256);
  assert.equal(artifact.mutation.control.spirit - artifact.mutation.control.unreservedSpirit, 30);
  assert.equal(artifact.provenance.acquisitionAndQuestTiming, 'unknown; this synthetic stress input makes no acquisition or quest-timing claim.');
  assert.equal(artifact.provenance.gameplayAndPointLegality, 'unknown; this synthetic stress input is not a gameplay build and makes no point-legality claim.');
  assert.equal(artifact.provenance.calibration,
    'This is a fail-closed oracle negative only, not a representative must-fail calibration fixture. It does not calibrate or tune production gates.');
});

test('candidate lifecycle covers six pinned reference pairs and reports individual fail perturbations', async () => {
  const source = JSON.parse(await readFile(resolve(root, 'src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json')));
  let activeReference;
  const report = await buildCalibrationCandidate({
    output: null,
    measure: (code) => {
      const reference = source.records.find((entry) => entry.pobCode === code);
      if (reference) activeReference = reference;
      const xml = decode(code);
      if (xml.includes('Unknown Calibration Modifier')) {
        const error = new Error('test unsupported item modifier');
        error.code = 'UNSUPPORTED_MECHANICS';
        error.details = { unsupportedMechanics: ['unparsed item modifier in test'] };
        throw error;
      }
      if (!xml.includes('+50 to Intelligence') && !xml.includes('+50 to Dexterity')) {
        const error = new Error('test unmet attribute requirement');
        error.code = 'UNSUPPORTED_MECHANICS';
        const attribute = activeReference?.archetype === 'attack' ? 'dexterity' : 'intelligence';
        error.details = { errors: [`enabled gem requires 50 ${attribute}`] };
        throw error;
      }
      assert(activeReference, 'expected an active saved reference code');
      const metrics = { ...activeReference.metrics };
      for (const [element, metric] of [
        ['Fire', 'fireResist'], ['Cold', 'coldResist'], ['Lightning', 'lightningResist'],
      ]) {
        if (!new RegExp(`\\+\\d+% to ${element} Resistance`).test(xml)) {
          metrics[metric] = activeReference.resistancePenalty;
        }
      }
      return {
        gameVersion: '0.5.0',
        pobVersion: 'v0.23.1',
        class: activeReference.class,
        skill: activeReference.skill,
        tree: '0_5',
        level: activeReference.characterLevel,
        allocatedNodeIds: activeReference.allocatedNodeIds,
        weaponSetAssignments: activeReference.weaponSetAssignments,
        metrics,
        gemRequirements: activeReference.gemRequirements,
        errors: [],
        unsupportedMechanics: [],
        inputSha256: sha256(xml),
        exportedCodeSha256: sha256(code),
      };
    },
  });
  assert.equal(report.status, 'candidate-only-not-calibrated');
  assert.deepEqual(report.referenceCases.map(({ id }) => id).sort(), [
    'attack/campaign-42', 'attack/endgame-90',
    'minion/campaign-42', 'minion/endgame-90',
    'spell/campaign-42', 'spell/endgame-90',
  ]);
  assert(report.mustPass.every(({ matched }) => matched));
  assert.equal(report.mustFail.length, 84);
  assert(report.mustFail.every(({ matched }) => matched));
  assert(report.mustFail.some(({ expectedGate }) => expectedGate === 'proposed-fireResist'));
  assert(report.mustFail.some(({ expectedGate }) => expectedGate === 'enabled-gem-attributes'));
  assert(report.mustFail.every((entry) => entry.unrelatedGateChecksPassed !== false));
  assert(report.mustFail.some(({ source }) => source === 'pinned-oracle-controlled-item-mod-ablation'));
  assert(report.mustFail.some(({ source }) => source === 'pinned-oracle-controlled-attribute-gear-removal'));
  assert(report.mustFail.some(({ source }) => source === 'pinned-oracle-controlled-unsupported-equipment-line'));
  assert.equal(report.publication.cataloguePromotionAllowed, false);
});

test('candidate lifecycle rejects stale oracle metrics instead of rewriting evidence', async () => {
  const source = JSON.parse(await readFile(resolve(root, 'src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json')));
  await assert.rejects(() => buildCalibrationCandidate({
    output: null,
    measure: (code) => {
      const reference = source.records.find((entry) => entry.pobCode === code);
      return { metrics: { ...reference.metrics, life: reference.metrics.life + 1 } };
    },
  }), /measured code identity or metrics differ/);
});
