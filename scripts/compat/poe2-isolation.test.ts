import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveGame } from '../../src/core/games/resolve.ts';
import { encodeShare } from '../../src/core/share/codec.ts';
import { DEFAULT_STATE } from '../../src/ui/wizardState.ts';
import {
  listBuilds,
  listGameBuilds,
  saveBuild,
  saveGameBuild,
} from '../../src/ui/presets/storage.ts';
import { classifyHashRoute } from '../../src/ui/gameRoute.tsx';

const POE1_KEY = 'filterpath.builds.v2';
const POE2_KEY = 'filterpath.builds.v2.poe2';
const LEGACY_KEY = 'filterpath.builds.v1';
const BUILD_ID = 'build-1700000000000';

function installStorage(): Map<string, string> {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
}

let data: Map<string, string>;

beforeEach(() => {
  data = installStorage();
  vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
});

describe('cross-game saved-build and share compatibility', () => {
  it('keeps an opaque PoE 2 share unavailable while PoE 1 saved and legacy state remains usable', async () => {
    const poe1State = {
      ...DEFAULT_STATE,
      name: 'Summon Skeletons',
      mode: 'build' as const,
      buildId: 'summon-skeletons-necromancer',
      phase: 'endgame' as const,
      strictness: 'strict' as const,
    };
    const poe1Build = saveBuild('Summon Skeletons', poe1State, []);
    const poe2State = {
      game: 'poe2',
      selection: { futureSelection: 'opaque fixture; not game data' },
    };
    const poe2Build = saveGameBuild(
      'poe2',
      'Opaque fixture',
      poe2State,
      [{ futureRule: 'opaque fixture; not game data' }],
      'poe2-fixture-version',
    );
    expect(poe2Build.id).toBe(poe1Build.id);
    data.set(LEGACY_KEY, JSON.stringify([{ fixture: 'legacy PoE 1 state' }]));

    const poe1Before = data.get(POE1_KEY);
    const poe2Before = data.get(POE2_KEY);
    const { code } = await encodeShare({
      v: 2,
      game: 'poe2',
      label: poe2Build.name,
      presetVersion: poe2Build.presetVersion!,
      state: poe2Build.state,
      customRules: poe2Build.customRules,
    });

    await expect(classifyHashRoute(`#code=${code}`)).resolves.toMatchObject({
      status: 'unavailable',
      game: 'poe2',
    });
    expect(data.get(POE1_KEY)).toBe(poe1Before);
    expect(data.get(POE2_KEY)).toBe(poe2Before);
    expect(data.get(LEGACY_KEY)).toBeTruthy();

    const [restored] = listBuilds();
    expect(restored).toMatchObject({
      id: poe1Build.id,
      presetVersion: poe1Build.presetVersion,
      state: poe1State,
    });
    expect(listGameBuilds('poe2')).toEqual([poe2Build]);
    expect(data.has(LEGACY_KEY)).toBe(false);

    const generated = resolveGame('poe1').generate!({
      selection: { mode: 'build', buildId: restored!.state.buildId },
      phase: restored!.state.phase,
      strictness: restored!.state.strictness,
    });
    const fixedOutput = readFileSync(
      new URL('../../src/core/filter/__golden__/build-summon-skeletons-necromancer-endgame-strict.filter', import.meta.url),
      'utf8',
    );
    expect(generated.text).toBe(fixedOutput);
  });
});
