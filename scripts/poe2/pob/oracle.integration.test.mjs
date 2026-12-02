import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExportedCode, encodeBuild } from './check-code.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const fixture = readFileSync(join(repo, 'scripts/spikes/pob2/fixtures/spell.xml'), 'utf8')
  .replace('nameSpec="Spark" level="10"', 'nameSpec="Spark" level="1"');
const tempRoot = process.env.POE2_ORACLE_TEST_ROOT;

function measure() {
  const result = checkExportedCode(encodeBuild(fixture), {
    tempRoot,
    source: process.env.POB2_SOURCE,
    luaUtf8Dir: process.env.POB2_LUA_UTF8_DIR,
  });
  assert.equal(result.class, 'Sorceress');
  assert.equal(result.tree, '0_5');
  assert.equal(result.level, 42);
  assert(result.allocatedNodeIds.length > 0);
  assert.deepEqual(result.allocatedNodeIds, [...result.allocatedNodeIds].sort((a, b) => a - b));
  assert.deepEqual(result.weaponSetAssignments.map(({ weaponSet }) => weaponSet), [1, 2]);
  assert(result.weaponSetAssignments.every(({ nodeIds }) => Array.isArray(nodeIds)));
  assert(Number.isFinite(result.metrics.life) && result.metrics.life > 0);
  assert(Number.isFinite(result.metrics.hitDps) && result.metrics.hitDps > 0);
  assert.match(result.inputSha256, /^[a-f0-9]{64}$/);
  assert.equal(result.inputSha256, createHash('sha256').update(fixture).digest('hex'));
  assert.match(result.exportedCodeSha256, /^[a-f0-9]{64}$/);
  return result;
}

if (process.argv.includes('--worker')) {
  measure();
} else {
  test('pinned PoB2 integration and independent parallel Node processes', async () => {
    const cache = join(repo, '.cache');
    mkdirSync(cache, { recursive: true });
    const root = mkdtempSync(join(cache, 'poe2-oracle-integration-'));
    try {
      process.env.POE2_ORACLE_TEST_ROOT = root;
      const code = encodeBuild(fixture);
      const result = checkExportedCode(code, {
        tempRoot: root,
        source: process.env.POB2_SOURCE,
        luaUtf8Dir: process.env.POB2_LUA_UTF8_DIR,
      });
      assert.equal(result.class, 'Sorceress');
      assert.equal(result.tree, '0_5');
      assert.equal(result.level, 42);
      assert(result.allocatedNodeIds.length > 0);
      assert.deepEqual(result.weaponSetAssignments.map(({ weaponSet }) => weaponSet), [1, 2]);
      assert(Number.isFinite(result.metrics.life) && result.metrics.life > 0);
      assert(Number.isFinite(result.metrics.hitDps) && result.metrics.hitDps > 0);
      assert.match(result.inputSha256, /^[a-f0-9]{64}$/);
      assert.equal(result.inputSha256, createHash('sha256').update(fixture).digest('hex'));
      assert.match(result.exportedCodeSha256, /^[a-f0-9]{64}$/);
      assert.equal(readdirSync(root).length, 0);

      const workers = Array.from({ length: 2 }, () => new Promise((resolvePromise, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--worker'], {
          cwd: repo,
          env: { ...process.env, POE2_ORACLE_TEST_ROOT: root },
          stdio: 'inherit',
        });
        child.once('error', reject);
        child.once('exit', codeValue => codeValue === 0
          ? resolvePromise()
          : reject(new Error(`parallel oracle worker exited ${codeValue}`)));
      }));
      await Promise.all(workers);
      assert.deepEqual(readdirSync(root), []);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}
