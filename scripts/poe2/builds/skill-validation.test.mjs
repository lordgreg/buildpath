import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  POE2_GAME_VERSION,
  POE2_POB_VERSION,
  POE2_POB_COMMIT,
  POE2_SUPPORTED_CLASSES,
  POE2_SKILL_DOCS,
  POE2_RATINGS_FIELDS,
  POE2_RATINGS_LABELS,
  RATINGS_DOC,
  readSkillDoc,
  validateSkillDoc,
  validatePoe2SkillDocs,
  extractRatingsAxes,
  checkRatingsPolicy,
} from './skill-validation.mjs';

const [GENERATOR, REVIEWER] = POE2_SKILL_DOCS;

async function skillBody(path) {
  const { body } = await readSkillDoc(path);
  return body;
}

function makeDoc(path, body) {
  return { path, body, raw: body };
}

test('contract.json pins the exact PoE 2 production scope', async () => {
  const contract = JSON.parse(await readFile(new URL('../pob/contract.json', import.meta.url), 'utf8'));
  assert.equal(contract.approval.gameVersion, '0.5.0');
  assert.equal(contract.approval.pobVersion, 'v0.23.1');
  assert.equal(contract.commit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.deepEqual(contract.approval.classes, [
    'Ranger', 'Huntress', 'Warrior', 'Mercenary', 'Druid', 'Witch', 'Sorceress', 'Monk',
  ]);
});

test('module constants mirror contract.json', () => {
  assert.equal(POE2_GAME_VERSION, '0.5.0');
  assert.equal(POE2_POB_VERSION, 'v0.23.1');
  assert.equal(POE2_POB_COMMIT, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.deepEqual(POE2_SUPPORTED_CLASSES, [
    'Ranger', 'Huntress', 'Warrior', 'Mercenary', 'Druid', 'Witch', 'Sorceress', 'Monk',
  ]);
  assert.deepEqual(POE2_RATINGS_FIELDS, [
    'ratings.tankiness', 'ratings.singleTarget', 'ratings.clear', 'ratings.cost', 'ratings.leveling',
  ]);
  assert.deepEqual(POE2_RATINGS_LABELS, [
    'Tankiness', 'Single target', 'Map clear', 'Cost', 'Campaign leveling',
  ]);
});

test('generator skill validates against the pinned contract', async () => {
  const { valid, errors } = validateSkillDoc(await readSkillDoc(GENERATOR), await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, true, errors.join('; '));
  assert.deepEqual(errors, []);
});

test('reviewer skill validates against the pinned contract', async () => {
  const { valid, errors } = validateSkillDoc(await readSkillDoc(REVIEWER), await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, true, errors.join('; '));
  assert.deepEqual(errors, []);
});

test('validatePoe2SkillDocs validates both skill documents', async () => {
  const result = await validatePoe2SkillDocs();
  assert.equal(result.valid, true, result.errors.join('; '));
  assert.equal(result.results.length, 2);
  assert.equal(result.results[0].file, 'agents/skills/poe2-build-generator/SKILL.md');
  assert.equal(result.results[1].file, 'agents/skills/poe2-guide-reviewer/SKILL.md');
  assert.equal(result.errors.length, 0);
});

test('drifting gameVersion away from pinned 0.5.0 fails closed', async () => {
  const body = await skillBody(GENERATOR);
  const drifted = makeDoc(GENERATOR, body.replace(/0\.5\.0/g, '0.5.5h').replace('docs/RATINGS.md', 'docs/RATINGS.md'));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('gameVersion') || e.includes('0.5.5h')));
});

test('drifting pobVersion away from pinned v0.23.1 fails closed', async () => {
  const body = await skillBody(REVIEWER);
  const drifted = makeDoc(REVIEWER, body.replace(/v0\.23\.1/g, 'v0.99.0'));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('pobVersion') || e.includes('v0.99.0')));
});

test('drifting pobCommit away from the pinned PoB2 commit fails closed', async () => {
  const body = await skillBody(GENERATOR);
  const drifted = makeDoc(GENERATOR, body.replace(/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/g, '0'.repeat(64)));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => /pob commit/i.test(e)));
});

test('a missing supported class fails closed', async () => {
  const body = await skillBody(REVIEWER);
  const withoutMonk = body.replace(/Monk/g, '');
  const drifted = makeDoc(REVIEWER, withoutMonk);
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('class') && e.includes('Monk')));
});

test('an unsupported patch presented as supported without an unsupported marker fails closed', async () => {
  const ratings = await readFile(RATINGS_DOC, 'utf8');
  const drifted = makeDoc(GENERATOR, 'This build targets patch 0.5.5h and is fully supported.');
  const { valid, errors } = validateSkillDoc(drifted, ratings);
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('0.5.5h')));
});

test('generator skill must state PoB2 is the calculation oracle', async () => {
  const body = await skillBody(GENERATOR);
  const drifted = makeDoc(GENERATOR, body.replace(/pob2/gi, 'the build system'));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('oracle')));
});

test('generator skill must forbid inventing measurements', async () => {
  const body = await skillBody(GENERATOR);
  const drifted = makeDoc(GENERATOR,
    body.replace(/never invent/gi, 'may estimate').replace(/do not invent numerical claims/gi, 'may define numerical claims'));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('invent')));
});

test('generator skill must state PoB measurements do not establish acquisition claims', async () => {
  const body = await skillBody(GENERATOR);
  const drifted = makeDoc(GENERATOR,
    body.replace(/do not establish quest\/vendor\s+availability/gi, '')
      .replace(/quest\/vendor\s+availability/gi, '')
      .replace(/stage-obtainable gear/gi, ''));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('acquisition')));
});

test('generator skill must reject PoE 1 as a fallback', async () => {
  const body = await skillBody(GENERATOR);
  const drifted = makeDoc(GENERATOR, body.replace(/reject unsupported poe 1/gi, '').replace(/never reuse poe 1/gi, ''));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('PoE 1') || e.includes('poe 1')));
});

test('reviewer skill must scope tree validation as bounded', async () => {
  const body = await skillBody(REVIEWER);
  const drifted = makeDoc(REVIEWER, body.replace(/limited scope/g, 'comprehensive scope').replace(/\bbounded\b/g, 'expansive'));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('bounded') || e.includes('limited scope')));
});

test('reviewer skill must review gear and skill/support availability', async () => {
  const body = await skillBody(REVIEWER);
  let drifted = makeDoc(REVIEWER, body.replace('gear suitability', 'gear aesthetics'));
  let { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('gear suitability')));

  drifted = makeDoc(REVIEWER, body.replace('skill/support availability', 'skill names only'));
  ({ valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8')));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('skill/support availability')));
});

test('reviewer skill must state evidence limits', async () => {
  const body = await skillBody(REVIEWER);
  const drifted = makeDoc(REVIEWER, body.replace(/unknown\s+unless\s+independently\s+evidenced/gi, 'known from the calculator'));
  const { valid, errors } = validateSkillDoc(drifted, await readFile(RATINGS_DOC, 'utf8'));
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.includes('evidence') && (e.includes('limits') || e.includes('evidenced'))));
});

test('ratings axes parse from docs/RATINGS.md: exactly five fields and five labels', async () => {
  const ratingsRaw = await readFile(RATINGS_DOC, 'utf8');
  const { pairs, fields, labels } = extractRatingsAxes(ratingsRaw);
  assert.equal(fields.length, POE2_RATINGS_FIELDS.length);
  assert.equal(labels.length, POE2_RATINGS_LABELS.length);
  assert.deepEqual(fields, POE2_RATINGS_FIELDS);
  assert.deepEqual(labels, POE2_RATINGS_LABELS);
  assert.equal(pairs.length, 5);
});

test('ratings field ids and presentation labels are disjoint sets (no conflation)', async () => {
  const ratingsRaw = await readFile(RATINGS_DOC, 'utf8');
  const { fields, labels } = extractRatingsAxes(ratingsRaw);
  const fieldSet = new Set(fields);
  const labelSet = new Set(labels);
  for (const label of labels) {
    assert.ok(!fieldSet.has(label), `label ${label} must not be a field id`);
  }
  for (const field of fields) {
    assert.ok(!labelSet.has(field), `field ${field} must not be a label`);
  }
});

test('each ratings label pairs with its canonical field id', async () => {
  const ratingsRaw = await readFile(RATINGS_DOC, 'utf8');
  const { pairs } = extractRatingsAxes(ratingsRaw);
  const byLabel = Object.fromEntries(pairs.map((p) => [p.label, p.field]));
  assert.equal(byLabel['Tankiness'], 'ratings.tankiness');
  assert.equal(byLabel['Single target'], 'ratings.singleTarget');
  assert.equal(byLabel['Map clear'], 'ratings.clear');
  assert.equal(byLabel['Cost'], 'ratings.cost');
  assert.equal(byLabel['Campaign leveling'], 'ratings.leveling');
});

test('skill documents reference docs/RATINGS.md and use only canonical ratings field ids', async () => {
  const ratingsRaw = await readFile(RATINGS_DOC, 'utf8');
  const docs = [await readSkillDoc(GENERATOR), await readSkillDoc(REVIEWER)];
  const errors = checkRatingsPolicy(ratingsRaw, docs);
  assert.deepEqual(errors, [], errors.join('; '));
});

test('validation is deterministic: identical input yields identical result', async () => {
  const ratingsRaw = await readFile(RATINGS_DOC, 'utf8');
  const doc = await readSkillDoc(GENERATOR);
  const first = validateSkillDoc(doc, ratingsRaw);
  const second = validateSkillDoc(doc, ratingsRaw);
  assert.deepEqual(first, second);
  assert.equal(first.valid, true);
});

test('validatePoe2SkillDocs reports per-document results for a valid set', async () => {
  const result = await validatePoe2SkillDocs();
  assert.equal(result.valid, true);
  assert.equal(result.results.length, 2);
  for (const r of result.results) {
    assert.equal(r.valid, true);
    assert.deepEqual(r.errors, []);
  }
});
