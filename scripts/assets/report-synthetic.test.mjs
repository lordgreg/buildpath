import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('synthetic report CLI is stable and exits successfully without critical findings', () => {
  const run = () => spawnSync(process.execPath, ['scripts/assets/report-synthetic.mjs'], { encoding: 'utf8' });
  const a = run();
  const b = run();
  assert.equal(a.status, 0);
  assert.equal(a.stdout, b.stdout);
  assert.equal(JSON.parse(a.stdout).findings.length, 0);
});

test('synthetic report CLI exits nonzero only for a critical finding', () => {
  const result = spawnSync(process.execPath, ['scripts/assets/report-synthetic.mjs', '--critical-fixture'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).findings[0].severity, 'critical');
});
