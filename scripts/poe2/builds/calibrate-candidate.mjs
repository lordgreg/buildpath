#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';
import { checkExportedCode } from '../pob/check-code.mjs';
import { contract } from '../pob/oracle.mjs';
import { evaluatePoe2CandidateGates } from './candidate-gates.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const decode = (code) => inflateSync(Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64')).toString();
const encode = (xml) => deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
const sourcePath = resolve(ROOT, 'src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json');
const proposalPath = resolve(ROOT, 'src/poe2/builds/calibration/proposal.json');
const reportPath = resolve(ROOT, 'src/poe2/builds/calibration/candidate-report.json');

export async function buildCalibrationCandidate({
  source = sourcePath,
  proposal = proposalPath,
  output = reportPath,
  oracleOptions,
  measure = (code) => checkExportedCode(code, oracleOptions),
} = {}) {
  const [sourceBytes, proposalBytes] = await Promise.all([readFile(source), readFile(proposal)]);
  const evidence = JSON.parse(sourceBytes);
  const rules = JSON.parse(proposalBytes);
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence) ||
      !rules || typeof rules !== 'object' || Array.isArray(rules)) {
    throw new Error('Calibration evidence and proposal must be JSON objects');
  }
  const resistanceMinimum = Array.isArray(rules.commonRules)
    ? rules.commonRules.find((rule) => rule?.id === 'elemental-resistance-cap')?.value
    : undefined;
  if (!Number.isFinite(resistanceMinimum)) throw new Error('Candidate proposal must define a finite elemental resistance minimum');
  if (rules.status !== 'candidate-not-approved' ||
      rules.publication?.productionGatesChanged !== false ||
      rules.publication?.cataloguePromotionAllowed !== false) {
    throw new Error('Calibration candidate must remain unapproved and publication-blocked');
  }
  for (const [archetype, metric] of Object.entries({ spell: 'hitDps', attack: 'hitDps', minion: 'minionHitDps' })) {
    if (rules.archetypeRules?.[archetype]?.damageMetric !== metric) {
      throw new Error(`Candidate proposal must use ${metric} for ${archetype} damage`);
    }
  }
  const expectedPairs = ['spell', 'attack', 'minion'].flatMap((archetype) =>
    ['campaign-42', 'endgame-90'].map((checkpoint) => `${archetype}/${checkpoint}`));
  const expectedCheckpoints = ['campaign-42', 'endgame-90'];
  const evidencePairs = Array.isArray(evidence.records)
    ? evidence.records.map((record) => `${record?.archetype}/${record?.checkpoint}`)
    : [];
  if (evidence.status !== 'oracle-measured-probes-not-must-pass-calibration-set' ||
      evidence.pobCommit !== contract.commit || evidence.pobVersion !== contract.approval.pobVersion ||
      evidence.gameVersion !== contract.approval.gameVersion ||
      !Array.isArray(evidence.checkpoints) ||
      JSON.stringify(evidence.checkpoints.map((checkpoint) => checkpoint.id)) !== JSON.stringify(expectedCheckpoints) ||
      !Array.isArray(evidence.records) || evidencePairs.length !== expectedPairs.length ||
      new Set(evidencePairs).size !== expectedPairs.length ||
      expectedPairs.some((pair) => !evidencePairs.includes(pair))) {
    throw new Error('Calibration evidence does not cover the pinned PoB2 contract and all archetype/checkpoint pairs');
  }
  const records = [];
  const mustFail = [];
  const proposalEpsilon = Math.max(Number.MIN_VALUE, Math.abs(resistanceMinimum) * 1e-6);
  const belowResistanceMinimum = resistanceMinimum - proposalEpsilon;
  for (const reference of evidence.records) {
    if (!reference || typeof reference.pobCode !== 'string' || reference.pobCode.length === 0 ||
        reference.pobCommit !== contract.commit ||
        !/^[a-f0-9]{64}$/.test(reference.codeSha256 ?? '') ||
        !/^[a-f0-9]{64}$/.test(reference.measurementXmlSha256 ?? '') ||
        !Number.isInteger(reference.characterLevel) ||
        !Array.isArray(reference.allocatedNodeIds) ||
        !Array.isArray(reference.weaponSetAssignments) ||
        !Array.isArray(reference.gemRequirements) ||
        !reference.metrics || typeof reference.metrics !== 'object') {
      throw new Error('Calibration reference has malformed PoB2 code, hashes, allocations, gems or measurements');
    }
    const measured = measure(reference.pobCode);
    const codeSha256 = sha256(reference.pobCode);
    if (!measured || typeof measured !== 'object' ||
        codeSha256 !== reference.codeSha256 ||
        measured.exportedCodeSha256 !== codeSha256 ||
        measured.inputSha256 !== reference.measurementXmlSha256 ||
        measured.gameVersion !== contract.approval.gameVersion ||
        measured.pobVersion !== contract.approval.pobVersion ||
        measured.class !== reference.class ||
        measured.skill !== reference.skill ||
        measured.tree !== '0_5' ||
        measured.level !== reference.characterLevel ||
        JSON.stringify(measured.allocatedNodeIds) !== JSON.stringify(reference.allocatedNodeIds) ||
        JSON.stringify(measured.weaponSetAssignments) !== JSON.stringify(reference.weaponSetAssignments) ||
        JSON.stringify(measured.gemRequirements) !== JSON.stringify(reference.gemRequirements) ||
        JSON.stringify(measured.metrics) !== JSON.stringify(reference.metrics)) {
      throw new Error(`${reference.archetype}/${reference.checkpoint}: measured code identity or metrics differ from saved evidence`);
    }
    const damageMetric = rules.archetypeRules[reference.archetype].damageMetric;
    if (reference.archetypeDpsMetric !== damageMetric) {
      throw new Error(`${reference.archetype}/${reference.checkpoint}: saved DPS semantics do not match the proposal`);
    }
    const result = evaluatePoe2CandidateGates(reference.archetype, reference.checkpoint, measured, { resistanceMinimum, damageMetric });
    const mutations = [
      ['life-zero', 'positive-life-output', (value) => ({ ...value, metrics: { ...value.metrics, life: 0 } })],
      [`${damageMetric}-zero`, `positive-${reference.archetype}-damage-output`,
        (value) => ({ ...value, metrics: { ...value.metrics, [damageMetric]: 0 } })],
      ['spirit-over-reserved', 'nonnegative-unreserved-spirit',
        (value) => ({ ...value, metrics: { ...value.metrics, unreservedSpirit: -0.01 } })],
    ];
    for (const metric of ['fireResist', 'coldResist', 'lightningResist']) {
      mutations.push([`${metric}-below-boundary`, `proposed-${metric}`, (value) => ({
        ...value, metrics: { ...value.metrics, [metric]: belowResistanceMinimum },
      })]);
    }
    for (const [attribute, short, metric] of [
      ['strength', 'str', 'strength'],
      ['dexterity', 'dex', 'dexterity'],
      ['intelligence', 'int', 'intelligence'],
    ]) {
      mutations.push([`${attribute}-requirement-shortfall`, 'enabled-gem-attributes', (value) => ({
        ...value,
        metrics: { ...value.metrics, [metric]: 0 },
        gemRequirements: value.gemRequirements.map((gem, index) => ({
          ...gem,
          str: index === 0 && short === 'str' ? 1 : 0,
          dex: index === 0 && short === 'dex' ? 1 : 0,
          int: index === 0 && short === 'int' ? 1 : 0,
        })),
      })]);
    }
    const negativeCases = mutations.map(([id, expectedGate, mutate]) => {
      const negative = evaluatePoe2CandidateGates(reference.archetype, reference.checkpoint, mutate(measured), { resistanceMinimum, damageMetric });
      const failedChecks = negative.checks.filter((check) => !check.passed);
      const failedAttributes = negative.attributeChecks.filter((check) => !check.passed);
      const intendedFailure = expectedGate === 'enabled-gem-attributes'
        ? failedChecks.length === 0 && failedAttributes.length === 1 &&
          failedAttributes[0].id === expectedGate &&
          failedAttributes[0].attribute === id.replace(/-requirement-shortfall$/, '')
        : failedChecks.length === 1 && failedChecks[0].id === expectedGate && failedAttributes.length === 0;
      return {
        id: `${reference.archetype}/${reference.checkpoint}/${id}`,
        expected: 'fail',
        expectedGate,
        matched: intendedFailure && !negative.passed,
        failures: negative.errors,
      };
    });
    const xml = decode(reference.pobCode);
    for (const [metric, element] of [
      ['fireResist', 'Fire'],
      ['coldResist', 'Cold'],
      ['lightningResist', 'Lightning'],
    ]) {
      const line = new RegExp(`\\+\\d+% to ${element} Resistance`, 'g');
      if (!line.test(xml)) throw new Error(`${reference.archetype}/${reference.checkpoint}: no ${element} resistance modifiers to ablate`);
      const altered = xml.replace(line, '');
      const measuredAlteration = measure(encode(altered));
      const after = measuredAlteration.metrics?.[metric];
      const alteredResult = evaluatePoe2CandidateGates(reference.archetype, reference.checkpoint,
        measuredAlteration, { resistanceMinimum, damageMetric });
      const failedChecks = alteredResult.checks.filter((check) => !check.passed);
      const otherResistances = ['fireResist', 'coldResist', 'lightningResist'].filter((other) => other !== metric);
      const sensitivitiesPreserved = otherResistances.every((other) =>
        measuredAlteration.metrics?.[other] === measured.metrics[other]) &&
        measuredAlteration.metrics?.life === measured.metrics.life &&
        measuredAlteration.metrics?.[damageMetric] === measured.metrics[damageMetric] &&
        measuredAlteration.metrics?.unreservedSpirit === measured.metrics.unreservedSpirit &&
        alteredResult.attributeChecks.every((check) => check.passed);
      const intendedFailure = failedChecks.length === 1 &&
        failedChecks[0].id === `proposed-${metric}` &&
        alteredResult.checks.find((check) => check.id === 'oracle-output-valid')?.passed === true &&
        sensitivitiesPreserved;
      if (!(Number.isFinite(after) && after < resistanceMinimum && intendedFailure && !alteredResult.passed)) {
        throw new Error(`${reference.archetype}/${reference.checkpoint}: removing only ${element} resistance modifiers did not cross the proposed boundary`);
      }
      const caseResult = { id: `${reference.archetype}/${reference.checkpoint}/${metric}-ablated`,
        expected: 'fail', expectedGate: `proposed-${metric}`, matched: true,
        source: 'pinned-oracle-controlled-item-mod-ablation',
        changedParameter: metric, before: measured.metrics[metric], after,
        codeSha256: sha256(encode(altered)), inputSha256: measuredAlteration.inputSha256,
        unrelatedGateChecksPassed: true };
      negativeCases.push(caseResult);
      mustFail.push(caseResult);
    }
    const attribute = reference.archetype === 'attack' ? 'Dexterity' : 'Intelligence';
    const attributeLine = new RegExp(`\\+50 to ${attribute}`);
    if (!attributeLine.test(xml)) throw new Error(`${reference.archetype}/${reference.checkpoint}: required attribute amulet line not found`);
    const attributeCode = encode(xml.replace(attributeLine, ''));
    let attributeFailure;
    try {
      measure(attributeCode);
    } catch (error) {
      attributeFailure = error;
    }
    if (attributeFailure?.code !== 'UNSUPPORTED_MECHANICS' ||
        !attributeFailure.details?.errors?.length ||
        !attributeFailure.details.errors.every((entry) =>
          entry.includes('requires') && entry.toLowerCase().includes(attribute.toLowerCase())) ||
        attributeFailure.details.unsupportedMechanics?.length) {
      throw new Error(`${reference.archetype}/${reference.checkpoint}: removing the attribute amulet did not produce the expected PoB2 attribute failure`);
    }
    const attributeCase = { id: `${reference.archetype}/${reference.checkpoint}/${attribute.toLowerCase()}-amulet-removed`,
      expected: 'fail', expectedGate: 'enabled-gem-attributes', matched: true,
      source: 'pinned-oracle-controlled-attribute-gear-removal',
      changedParameter: `${attribute.toLowerCase()}-gear`, codeSha256: sha256(attributeCode),
      oracleError: attributeFailure.code, diagnostics: attributeFailure.details.errors };
    negativeCases.push(attributeCase);
    mustFail.push(attributeCase);
    const firstItem = /(<Item id="[^"]+">[\s\S]*?)<\/Item>/;
    if (!firstItem.test(xml)) throw new Error(`${reference.archetype}/${reference.checkpoint}: no equipped item block found`);
    const invalidEquipmentCode = encode(xml.replace(firstItem, '$1\nUnknown Calibration Modifier\n</Item>'));
    let equipmentFailure;
    try {
      measure(invalidEquipmentCode);
    } catch (error) {
      equipmentFailure = error;
    }
    if (equipmentFailure?.code !== 'UNSUPPORTED_MECHANICS' ||
        !equipmentFailure.details?.unsupportedMechanics?.length ||
        !equipmentFailure.details.unsupportedMechanics.every((entry) => entry.includes('unparsed item modifier')) ||
        equipmentFailure.details.errors?.length) {
      throw new Error(`${reference.archetype}/${reference.checkpoint}: unknown equipment modifier was not rejected by PoB2`);
    }
    const equipmentCase = { id: `${reference.archetype}/${reference.checkpoint}/unknown-item-modifier`,
      expected: 'fail', expectedGate: 'item-modifiers-parsed', matched: true,
      source: 'pinned-oracle-controlled-unsupported-equipment-line',
      changedParameter: 'equipment-modifier-validity', codeSha256: sha256(invalidEquipmentCode),
      oracleError: equipmentFailure.code, diagnostics: equipmentFailure.details.unsupportedMechanics };
    negativeCases.push(equipmentCase);
    mustFail.push(equipmentCase);
    records.push({
      id: `${reference.archetype}/${reference.checkpoint}`,
      archetype: reference.archetype,
      checkpoint: reference.checkpoint,
      expected: 'pass',
      matched: result.passed,
      codeSha256,
      inputSha256: measured.inputSha256,
      measurements: measured.metrics,
      attributeChecks: result.attributeChecks,
      gateChecks: result.checks,
      negativeCases,
    });
  }
  const allNegativeCases = [...mustFail, ...records.flatMap((record) =>
    record.negativeCases.filter((entry) => !entry.source))];
  const unmatchedNegativeCases = allNegativeCases.filter((entry) => !entry.matched);
  if (unmatchedNegativeCases.length) {
    throw new Error(`Calibration negative cases failed their intended gate: ${unmatchedNegativeCases.map(({ id }) => id).join(', ')}`);
  }
  const unmatchedMustPass = records.filter((record) => !record.matched);
  if (unmatchedMustPass.length) {
    throw new Error(`Calibration reference cases failed: ${unmatchedMustPass.map(({ id }) => id).join(', ')}`);
  }
  const report = {
    schemaVersion: 1,
    proposalId: rules.id,
    status: 'candidate-only-not-calibrated',
    gameVersion: contract.approval.gameVersion,
    pobVersion: contract.approval.pobVersion,
    pobCommit: contract.commit,
    sourceEvidenceSha256: sha256(sourceBytes),
    proposalSha256: sha256(proposalBytes),
    referenceCases: records,
    mustPass: records.map(({ id, matched }) => ({ id, expected: 'pass', matched })),
    mustFail: allNegativeCases,
    note: 'Reference cases are repeated pinned-oracle measurements, not independently reviewed must-pass builds. Resistance, attribute and equipment negatives are controlled PoB2 oracle remeasurements; synthetic Life/damage/Spirit boundaries test candidate rule wiring only and are not gameplay calibration evidence.',
    publication: rules.publication,
  };
  if (output) await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildCalibrationCandidate().then((report) => {
    console.log(`PoE 2 calibration candidate measured ${report.referenceCases.length} reference cases; status remains ${report.status}.`);
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
