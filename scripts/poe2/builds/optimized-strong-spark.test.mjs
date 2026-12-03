import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const report = JSON.parse(readFileSync(
  new URL('../../../src/poe2/builds/experiments/spark-sorceress-optimized-strong-candidate.json', import.meta.url),
  'utf8',
));

test('optimized strong Spark candidate preserves the full measured gear and binds fresh pinned inputs', () => {
  assert.equal(report.status, 'uncalibrated-experiment');
  assert.match(report.publication, /draft-only/);
  assert.equal(report.pobCommit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.equal(report.progression.valid, true);
  assert.equal(report.progression.campaignIdsSubsetOfEndgame, true);
  assert.equal(report.progression.noRespecRequired, true);
  assert.match(report.sourceEvidence.inputNormalization, /duplicated identical ManaRegeneration wand line/);

  for (const [checkpoint, evidence] of Object.entries(report.checkpoints)) {
    const levelBudget = checkpoint === 'campaign' ? 41 : 89;
    for (const variant of ['sourceBaseline', 'optimized']) {
      const state = evidence[variant];
      assert.equal(state.diagnostics.errors.length, 0);
      assert.equal(state.diagnostics.unsupportedMechanics.length, 0);
      assert.equal(state.availablePoints.ordinary.availableAtLevel, levelBudget);
      assert.equal(state.availablePoints.ordinary.remaining,
        levelBudget - state.pointCounts.ordinary);
      assert.equal(state.availablePoints.ascendancy.used, 0);
      assert.equal(state.availablePoints.weaponSet.set1, 0);
      assert.equal(state.availablePoints.weaponSet.set2, 0);
      assert.ok(state.pobCode.length > 0);
      assert.equal(createHash('sha256').update(state.pobCode).digest('hex'), state.codeSha256);

      const xml = inflateSync(Buffer.from(
        state.pobCode.replaceAll('-', '+').replaceAll('_', '/'),
        'base64',
      )).toString('utf8');
      assert.equal(createHash('sha256').update(xml).digest('hex'), state.inputXmlSha256);
      assert.equal(state.inputXmlSha256, state.inputSha256);
      const xmlNodes = xml.match(/<Spec\b[^>]*\bnodes="([^"]*)"[^>]*\/>/)?.[1]
        .split(',')
        .map(Number);
      assert.deepEqual(xmlNodes, state.allocatedNodeIds);
      assert.equal((xml.match(/Mana Regeneration Rate/g) ?? []).length,
        checkpoint === 'campaign' ? 4 : 3,
        `${checkpoint}/${variant} retains the profile's distinct wand/ring/amulet affixes without duplicate wand lines`);

      for (const metric of [
        'hitDps', 'life', 'energyShield', 'ehp', 'physicalMaxHit',
        'fireResist', 'coldResist', 'lightningResist', 'chaosResist',
        'strength', 'dexterity', 'intelligence', 'spirit',
        'unreservedSpirit', 'manaRegen', 'manaSpendRate',
      ]) assert.ok(Number.isFinite(state.metrics[metric]), `${checkpoint}/${variant}/${metric}`);

      assert.equal(state.metrics.fireResist, 75);
      assert.equal(state.metrics.coldResist, 75);
      assert.equal(state.metrics.lightningResist, 75);
      assert.ok(state.metrics.manaRegen > state.metrics.manaSpendRate);
      const spark = state.gemRequirements.find(gem => gem.name === 'Spark');
      assert.ok(spark);
      assert.ok(state.metrics.intelligence >= spark.int);
      assert.ok(state.equipment.length >= 8);
    }

    assert.ok(evidence.optimized.pointCounts.ordinary > evidence.sourceBaseline.pointCounts.ordinary);
    assert.ok(evidence.optimized.metrics.hitDps > evidence.sourceBaseline.metrics.hitDps);
    assert.ok(evidence.optimized.metrics.ehp > evidence.sourceBaseline.metrics.ehp);
    assert.ok(evidence.optimized.metrics.physicalMaxHit > evidence.sourceBaseline.metrics.physicalMaxHit);
  }
});
