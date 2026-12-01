import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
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

describe('compatibility gate negative control', () => {
  it('passes the unmodified baseline, so the control is not vacuous', () => {
    const result = checkPoe1Baseline({ root, manifest });
    expect(result.problems, result.problems.join('\n')).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('fails when PoE 2 bytes land in a PoE 1 artifact', () => {
    expect(trackedBaselinePaths(root)).toContain(GOLDEN);

    // Simulate the contamination, not a manifest typo: the file still exists
    // and hashes cleanly, but its bytes are no longer the pinned PoE 1 output.
    const hashFile = (path: string) =>
      path === GOLDEN
        ? 'poe2 bytes written into a poe1 artifact'
        : sha256File(root, path);

    const result = checkPoe1Baseline({ root, manifest, hashFile });
    expect(result.ok).toBe(false);
    expect(result.problems.join('\n')).toContain(GOLDEN);
  });

  it('fails when a new unscoped artifact path appears', () => {
    const leaked = 'src/core/filter/__golden__/poe2-leak.filter';
    const result = checkPoe1Baseline({
      root,
      manifest,
      listPaths: (path) => [...trackedBaselinePaths(path), leaked],
    });
    expect(result.ok).toBe(false);
    expect(result.problems.join('\n')).toContain('artifact path set changed');
    expect(result.problems.join('\n')).toContain(leaked);
  });
});
