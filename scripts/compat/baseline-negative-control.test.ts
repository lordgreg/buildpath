import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  checkPoe1Baseline,
  sha256File,
  trackedBaselinePaths,
  type PoE1BaselineManifest,
} from '../../src/compatibility/baseline.ts';

const root = resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(
  readFileSync(
    new URL('../../src/compatibility/poe1-baseline.json', import.meta.url),
    'utf8',
  ),
) as PoE1BaselineManifest;

const GOLDEN =
  'src/core/filter/__golden__/build-summon-skeletons-necromancer-endgame-strict.filter';

const fixtures: string[] = [];

afterAll(() => {
  for (const path of fixtures) rmSync(path, { recursive: true, force: true });
});

/** A throwaway copy of the artifact layout, written with the real filesystem. */
function buildFixtureRoot(): {
  fixtureRoot: string;
  fixtureManifest: PoE1BaselineManifest;
} {
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'buildpath-baseline-'));
  fixtures.push(fixtureRoot);
  for (const dir of [
    'src/generated/builds',
    'src/core/filter/__golden__',
    'src/core/audit/__golden__',
  ]) {
    mkdirSync(join(fixtureRoot, dir), { recursive: true });
  }
  const files: Record<string, string> = {};
  for (const path of [
    'src/generated/presets.json',
    GOLDEN,
    'src/core/audit/__golden__/audit-summary.txt',
  ]) {
    writeFileSync(join(fixtureRoot, path), `fixture bytes for ${path}\n`);
    files[path] = sha256File(fixtureRoot, path);
  }
  const economyPath = 'src/generated/economy.json';
  writeFileSync(join(fixtureRoot, economyPath), `fixture bytes for ${economyPath}\n`);
  return {
    fixtureRoot,
    fixtureManifest: {
      appVersion: 'fixture',
      inputs: { economy: sha256File(fixtureRoot, economyPath) },
      files,
    },
  };
}

describe('compatibility gate negative control', () => {
  it('passes the unmodified baseline, so the control is not vacuous', () => {
    const result = checkPoe1Baseline({ root, manifest });
    expect(result.problems, result.problems.join('\n')).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.checked).toBeGreaterThan(0);
  });

  it('fails on real contaminated bytes with the default filesystem IO', () => {
    const { fixtureRoot, fixtureManifest } = buildFixtureRoot();
    expect(checkPoe1Baseline({
      root: fixtureRoot,
      manifest: fixtureManifest,
    }).ok).toBe(true);

    writeFileSync(join(fixtureRoot, GOLDEN), 'poe2 bytes in a poe1 artifact\n');
    const result = checkPoe1Baseline({
      root: fixtureRoot,
      manifest: fixtureManifest,
    });
    expect(result.ok).toBe(false);
    expect(result.problems.join('\n')).toContain(GOLDEN);
  });

  it('fails on a real extra artifact path with the default filesystem IO', () => {
    const { fixtureRoot, fixtureManifest } = buildFixtureRoot();
    writeFileSync(join(fixtureRoot, 'src/core/filter/__golden__/poe2-leak.filter'), '');
    const result = checkPoe1Baseline({
      root: fixtureRoot,
      manifest: fixtureManifest,
    });
    expect(result.ok).toBe(false);
    expect(result.problems.join('\n')).toContain('artifact path set changed');
    expect(result.problems.join('\n')).toContain('poe2-leak.filter');
  });

  it('recognizes the real committed golden as a tracked artifact', () => {
    expect(trackedBaselinePaths(root)).toContain(GOLDEN);
  });
});
