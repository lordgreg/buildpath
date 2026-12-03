import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { buildCalibrationCandidate } from './calibrate-candidate.mjs';

const root = resolve(import.meta.dirname, '../../..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

test('candidate lifecycle covers six pinned reference pairs and reports individual fail perturbations', async () => {
  const source = JSON.parse(await readFile(resolve(root, 'src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json')));
  const decode = (code) => inflateSync(Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64')).toString();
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
