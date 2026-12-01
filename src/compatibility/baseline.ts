import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export interface PoE1BaselineManifest {
  appVersion: string;
  inputs: { economy: string };
  files: Record<string, string>;
}

export interface BaselineCheckResult {
  ok: boolean;
  problems: string[];
  /** Number of artifact hashes compared, after economy-driven skips. */
  checked: number;
}

export interface BaselineCheckOptions {
  root: string;
  manifest: PoE1BaselineManifest;
  /** Injectable so a negative control can simulate contaminated bytes. */
  hashFile?: (path: string) => string;
  /** Injectable so a negative control can simulate an unowned artifact. */
  listPaths?: (root: string) => string[];
}

export function sha256File(root: string, path: string): string {
  return createHash('sha256')
    .update(readFileSync(resolve(root, path)))
    .digest('hex');
}

/** Every artifact the manifest must own, including new untracked files. */
export function trackedBaselinePaths(root: string): string[] {
  const generatedBuilds = readdirSync(resolve(root, 'src/generated/builds'), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => {
      const parent = entry.parentPath ?? entry.path;
      return `${parent}/${entry.name}`.slice(root.length + 1);
    });
  const goldens = [
    ...readdirSync(resolve(root, 'src/core/filter/__golden__'))
      .filter((name) => name.endsWith('.filter'))
      .map((name) => `src/core/filter/__golden__/${name}`),
    'src/core/audit/__golden__/audit-summary.txt',
  ];
  return ['src/generated/presets.json', ...generatedBuilds, ...goldens].sort();
}

/**
 * Compare the committed PoE 1 artifacts with their pinned hashes. It returns
 * every problem instead of failing on the first one, so a contaminated run
 * names all affected files.
 */
export function checkPoe1Baseline({
  root,
  manifest,
  hashFile = (path) => sha256File(root, path),
  listPaths = trackedBaselinePaths,
}: BaselineCheckOptions): BaselineCheckResult {
  const problems: string[] = [];
  const expectedPaths = Object.keys(manifest.files).sort();
  const paths = listPaths(root);

  if (paths.join('\n') !== expectedPaths.join('\n')) {
    const missing = expectedPaths.filter((path) => !paths.includes(path));
    const extra = paths.filter((path) => !expectedPaths.includes(path));
    problems.push(
      `artifact path set changed (missing: ${missing.join(', ') || 'none'}; untracked: ${extra.join(', ') || 'none'})`,
    );
  }

  // Economy updates legitimately regenerate filter/preset/audit outputs, but not
  // PoB builds. Build artifacts stay hash-checked independently.
  const economyUnchanged =
    hashFile('src/generated/economy.json') === manifest.inputs.economy;
  let checked = 0;
  for (const path of expectedPaths) {
    const isBuildArtifact = path.startsWith('src/generated/builds/');
    if (!economyUnchanged && !isBuildArtifact) continue;
    checked += 1;
    if (hashFile(path) !== manifest.files[path]) {
      problems.push(
        `${path} changed; review and explicitly refresh the PoE 1 baseline`,
      );
    }
  }

  return { ok: problems.length === 0, problems, checked };
}
