import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const baseline = JSON.parse(
  readFileSync(new URL('./poe1-baseline.json', import.meta.url), 'utf8'),
) as { appVersion: string; files: Record<string, string> };

function trackedBaselinePaths(): string[] {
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
  return [
    'src/generated/presets.json',
    ...generatedBuilds,
    ...goldens,
  ].sort();
}

describe('PoE 1 compatibility baseline', () => {
  it('pins shipped app version and released filter, audit, preset and build bytes', () => {
    const packageJson = JSON.parse(
      readFileSync(resolve(root, 'package.json'), 'utf8'),
    ) as { version: string };
    expect(packageJson.version).toBe(baseline.appVersion);

    const paths = trackedBaselinePaths();
    expect(paths).toEqual(Object.keys(baseline.files).sort());
    for (const path of paths) {
      const actual = createHash('sha256')
        .update(readFileSync(resolve(root, path)))
        .digest('hex');
      expect(actual, `${path} changed; review and explicitly refresh the PoE 1 baseline`).toBe(
        baseline.files[path],
      );
    }
  });
});
