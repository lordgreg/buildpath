import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- the build-pipeline helper is plain ESM without a declaration file.
import { compileSeedFields } from '../../../scripts/builds/seed-fields.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedsDir = resolve(root, 'src/builds');
const buildsDir = resolve(root, 'src/generated/builds');

describe('seed-derived fields', () => {
  it('derive exactly what the compiler published for every seed', () => {
    const files = readdirSync(seedsDir).filter((name) => name.endsWith('.yaml'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const seed = parse(readFileSync(resolve(seedsDir, file), 'utf8'));
      const fields = compileSeedFields(seed, file);
      const compiled = JSON.parse(
        readFileSync(resolve(buildsDir, `${seed.id}.json`), 'utf8'),
      );
      for (const key of [
        'ratings',
        'filter',
        'season',
        'changelog',
        'wickerman',
        'stepPlans',
        'gemInfo',
        'steps',
        'name',
        'class',
        'ascendancyId',
        'family',
        'mainSkill',
        'summary',
        'pros',
        'cons',
        'uniques',
        'pantheon',
        'bandit',
        'ascendancyOrder',
        'leveling',
      ]) {
        expect(compiled[key], `${seed.id}/${key}`).toEqual(fields.output[key]);
      }
    }
  });

  it('does not include the measured tree in the refreshable seed view', () => {
    const seed = parse(
      readFileSync(resolve(seedsDir, 'absolution-guardian.yaml'), 'utf8'),
    );
    const fields = compileSeedFields(seed, 'absolution-guardian.yaml');
    expect(fields.output).not.toHaveProperty('tree');
  });
});