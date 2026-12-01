import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkPoe1Baseline,
  type PoE1BaselineManifest,
} from './baseline.ts';

const root = resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(
  readFileSync(new URL('./poe1-baseline.json', import.meta.url), 'utf8'),
) as PoE1BaselineManifest;

describe('PoE 1 compatibility baseline', () => {
  it('pins PoE 1 artifacts while their relevant inputs are unchanged', () => {
    const result = checkPoe1Baseline({ root, manifest });
    expect(result.problems, result.problems.join('\n')).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.checked).toBeGreaterThan(0);
  });
});
