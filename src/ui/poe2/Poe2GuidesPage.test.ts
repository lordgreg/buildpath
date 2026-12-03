// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./Poe2TreeThumbnail.tsx', () => ({
  default: ({ nodes, previousNodes, label, weaponSetAssignments }: {
    nodes: readonly string[];
    previousNodes?: readonly string[];
    label: string;
    weaponSetAssignments?: readonly { weaponSet: 1 | 2; nodeIds: readonly number[] }[];
  }) => createElement(
    'div',
    {
      'data-tree-label': label,
      'data-tree-previous': previousNodes?.join(',') ?? '',
      'data-weapon-set-assignments': weaponSetAssignments?.map(({ weaponSet, nodeIds }) =>
        `${weaponSet}:${nodeIds.join(',')}`).join(';'),
    },
    `Allocated nodes: ${nodes.join(', ')}`,
  ),
}));

import {
  BuildGuide,
  guideAnchorHash,
  parsePoe2GuideHash,
  SkillSection,
  BuildLoadout,
  Poe2Introduction,
  Poe2Feedback,
  Poe2Filter,
  Poe2Changelog,
  Poe2GuideCard,
} from './Poe2GuidesPage.tsx';
import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';
import draftIndex from '../../generated/poe2/builds/index.json';
import draftSeed from '../../poe2/builds/seeds/spark-sorceress-chronomancer-draft.json';
import { selectVerifiedPoe2Builds, type Poe2BuildIndex } from '../../poe2/builds/catalogue.ts';
import { validateDraftGuideEvidence } from '../../poe2/builds/draft-evidence.ts';
import draftReport from '../../poe2/builds/verification/spark-sorceress-chronomancer-draft.json';
import draftInputs from '../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json';
import rawDraftSeed from '../../poe2/builds/seeds/spark-sorceress-chronomancer-draft.json?raw';
import rawDraftReport from '../../poe2/builds/verification/spark-sorceress-chronomancer-draft.json?raw';
import rawDraftInputs from '../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json?raw';

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(element));
  mounted.push({ host, root });
  return { host, root };
}

async function flushPromises() {
  return new Promise((resolve) => setTimeout(resolve, 50));
}

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

describe('PoE 2 guide loadout rendering', () => {
  it('renders only authored Spirit, charm, weapon-set, equipment, and requirement data', () => {
    const markup = renderToStaticMarkup(createElement(BuildLoadout, {
      build: {
        spirit: { enabled: true, allocationNotes: 'Reserve for the aura setup.' },
        charms: [{ slot: 1, item: 'Quicksand Charm', notes: 'Use for freeze removal.' }],
        weaponSets: [
          { set: 1, mainHand: 'Ashen Staff', offHand: null, notes: 'Primary damage set.' },
          { set: 2, mainHand: null, offHand: null },
        ],
        equipment: [{ slot: 'helmet', item: 'Iron Circlet', notes: 'Cap attributes.' }],
        requirements: {
          attributes: [{ attribute: 'intelligence', amount: 42, appliesTo: 'Spark' }],
          resources: [{ resource: 'Spirit', amount: 30, appliesTo: 'Aura setup' }],
        },
      },
    }));

    expect(markup).toContain('Spirit');
    expect(markup).toContain('Enabled');
    expect(markup).toContain('Reserve for the aura setup.');
    expect(markup).toContain('Charm slot 1');
    expect(markup).toContain('Quicksand Charm');
    expect(markup).toContain('Weapon set 1');
    expect(markup).toContain('Ashen Staff');
    expect(markup).toContain('Primary damage set.');
    expect(markup).toContain('Iron Circlet');
    expect(markup).toContain('42');
    expect(markup).toContain('Spark');
    expect(markup).toContain('30');
    expect(markup).toContain('Aura setup');
  });

  it('shows disabled Spirit and omits empty optional collections', () => {
    const markup = renderToStaticMarkup(createElement(BuildLoadout, {
      build: {
        spirit: { enabled: false },
        charms: [],
        weaponSets: [{ set: 1, mainHand: null, offHand: null }],
        equipment: [],
        requirements: { attributes: [], resources: [] },
      },
    }));

    expect(markup).toContain('Disabled');
    expect(markup).not.toContain('Charm slot');
    expect(markup).not.toContain('Equipment');
    expect(markup).not.toContain('Requirements');
  });
});

describe('PoE 2 checkpoint evidence rendering', () => {
  it('validates the matching local draft bundle and rejects stale evidence', async () => {
    const valid = await validateDraftGuideEvidence(
      draftSeed, draftReport, draftInputs, rawDraftSeed, rawDraftReport, rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.build.evidence.checkpoints).toHaveLength(2);
      expect(valid.build.evidence.checkpoints[0]?.measurements?.hitDps).toBe(112.66);
    }

    const stale = await validateDraftGuideEvidence(
      draftSeed,
      { ...draftReport, seedSha256: '0'.repeat(64) },
      draftInputs,
      rawDraftSeed,
      rawDraftReport,
      rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(stale).toEqual({ ok: false, reason: 'Draft report does not match the current seed.' });

    const wrongPatch = await validateDraftGuideEvidence(
      draftSeed, draftReport, draftInputs, rawDraftSeed, rawDraftReport, rawDraftInputs,
      '0'.repeat(64),
    );
    expect(wrongPatch).toEqual({
      ok: false,
      reason: 'Draft report does not match the pinned patch facts or verification inputs.',
    });

    const alteredReport = structuredClone(draftReport);
    alteredReport.checkpoints[0]!.inputSha256 = '0'.repeat(64);
    alteredReport.oracleSha256 = await sha256(JSON.stringify({
      seedSha256: alteredReport.seedSha256,
      gameVersion: alteredReport.gameVersion,
      pobCommit: alteredReport.pobCommit,
      patchHash: alteredReport.patchHash,
      inputSha256: alteredReport.inputSha256,
      checkpoints: alteredReport.checkpoints,
    }));
    const rawAlteredReport = `${JSON.stringify(alteredReport, null, 2)}\n`;
    const mismatchedInput = await validateDraftGuideEvidence(
      draftSeed, alteredReport, draftInputs, rawDraftSeed, rawAlteredReport, rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(mismatchedInput).toEqual({
      ok: false,
      reason: 'Draft checkpoint "campaign-level-42" measurement input does not match its PoB2 code.',
    });
  });

  it('renders the Spark draft locally while keeping it out of the verified catalogue', async () => {
    const validated = await validateDraftGuideEvidence(
      draftSeed, draftReport, draftInputs, rawDraftSeed, rawDraftReport, rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    const draftArtifact = validated.build;
    const { host } = mount(createElement(BuildGuide, {
      build: draftArtifact,
    }));
    await act(async () => {
      await flushPromises();
    });
    const markup = host.textContent ?? '';
    const catalogue = await selectVerifiedPoe2Builds(
      draftIndex as unknown as Poe2BuildIndex,
      { [`${draftArtifact.id}.json`]: draftArtifact },
    );

    expect(markup).toContain('Uncalibrated draft');
    expect(markup).toContain('Chronomancer');
    // Skills are derived from the exact checkpoint PoB2 code, not authored seed
    // metadata. Neither committed Spark code contains Inevitable Agony, so it is
    // not presented as a supported gem for either stage.
    expect(markup).toContain('Spark');
    expect(markup).toContain('Rapid Casting I');
    expect(markup).toContain('Controlled Destruction');
    expect(markup).not.toContain('Inevitable Agony');
    expect(markup).toContain('Copy PoB2 code');
    expect(markup).toContain('Siphoning Wand');
    expect(markup).toContain('65 required · 95 measured');
    expect(markup).toContain('+1 to Level of all Spell Skills');
    expect(markup).toContain('Passive Tree at level 42');
    expect(markup).toContain('Gear at level 42');
    expect(markup).toContain('Gems at level 42');
    expect(markup).not.toContain('Inevitable Agony');
    expect(host.querySelector('details')?.open).toBe(false);
    expect(catalogue.builds).toEqual([]);
    expect((draftIndex as unknown as Poe2BuildIndex).builds).toEqual([]);

    const guideSteps = host.querySelector('[aria-label="Guide steps"]');
    const endgameButton = [...guideSteps!.querySelectorAll('button')]
      .find((button) => button.textContent?.startsWith('Endgame'));
    expect(endgameButton).not.toBeUndefined();
    await act(async () => {
      endgameButton?.click();
      await flushPromises();
    });
    const stage = host.querySelector('[aria-labelledby="stage-content-heading"]');
    expect(stage?.textContent).toContain('Frigid Wand');
    expect(stage?.textContent).toContain('157 required · 170 measured');
    expect(stage?.textContent).toContain('+3 to Level of all Spell Skills');
    expect(stage?.textContent).not.toContain('Siphoning Wand');
    expect(guideSteps?.querySelector('[aria-current="step"]')?.textContent).toBe('Lv 90');
    expect(stage?.querySelectorAll('[data-tree-label]')).toHaveLength(1);
    expect(stage?.querySelector('[data-tree-label]')?.getAttribute('data-tree-label'))
      .toBe('endgame-level-90 passive tree');

    const compareButton = [...stage!.querySelectorAll('button')]
      .find((button) => button.textContent === 'Compare passive tree stages');
    expect(compareButton).toBeDefined();
    act(() => compareButton?.click());
    const selects = [...stage!.querySelectorAll('select')];
    expect(selects).toHaveLength(2);

    act(() => {
      selects[0]!.value = 'endgame-level-90';
      selects[0]!.dispatchEvent(new Event('change', { bubbles: true }));
      selects[1]!.value = 'campaign-level-42';
      selects[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(stage?.querySelectorAll('[data-tree-label]')).toHaveLength(1);
    expect(stage?.querySelector('[data-tree-label]')?.getAttribute('data-tree-label'))
      .toBe('endgame-level-90 to campaign-level-42 passive tree comparison');
    expect(stage?.textContent).toContain('Frigid Wand');
    act(() => compareButton?.click());
    expect(stage?.querySelector('[data-tree-label]')?.getAttribute('data-tree-label'))
      .toBe('endgame-level-90 passive tree');
  });
});

describe('PoE 2 guide skill placeholders', () => {
  it('preserves structured skills, supports, and weapon sets with nonredundant decorative placeholders', () => {
    const markup = renderToStaticMarkup(createElement(SkillSection, {
      skills: [{
        name: 'Synthetic Main Skill',
        supports: ['Synthetic Support A', 'Synthetic Support B'],
        weaponSet: 2,
      }],
    }));

    expect(markup.indexOf('Synthetic Main Skill')).toBeLessThan(markup.indexOf('Synthetic Support A'));
    expect(markup.indexOf('Synthetic Support A')).toBeLessThan(markup.indexOf('Synthetic Support B'));
    expect(markup).toContain('Weapon set 2');
    expect(markup).toContain('synthetic placeholders, not official PoE 2 gem artwork');
    expect((markup.match(/aria-hidden="true"/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(markup).not.toContain('role="img"');
    expect(markup).not.toContain('<img');
    expect(markup).toContain('sm:grid-cols-2');
    expect(markup).toContain('flex-wrap');
  });
});

describe('PoE 2 guide hash navigation', () => {
  it('keeps the selected build while navigating to progression and checkpoint anchors', () => {
    const stepHash = guideAnchorHash('spark-build', 'step-campaign-start');
    expect(stepHash).toBe('#step-campaign-start&build=spark-build');
    expect(parsePoe2GuideHash(stepHash)).toEqual({
      buildId: 'spark-build',
      anchorId: 'step-campaign-start',
      stepId: null,
    });

    const checkpointHash = guideAnchorHash('spark-build', 'checkpoint-campaign-start');
    expect(parsePoe2GuideHash(checkpointHash)).toEqual({
      buildId: 'spark-build',
      anchorId: 'checkpoint-campaign-start',
      stepId: null,
    });
  });

  it('preserves legacy build-only links and handles malformed encoding safely', () => {
    expect(parsePoe2GuideHash('#build=spark-build')).toEqual({
      buildId: 'spark-build',
      anchorId: null,
      stepId: null,
    });
    expect(parsePoe2GuideHash('#step-campaign&build=%E0%A4%A')).toEqual({
      buildId: null,
      anchorId: 'step-campaign',
      stepId: null,
    });
  });

  it('retains the selected step when linking to a guide section', () => {
    expect(parsePoe2GuideHash(guideAnchorHash('spark-build', 'gear', 'endgame-at-90'))).toEqual({
      buildId: 'spark-build',
      anchorId: 'gear',
      stepId: 'endgame-at-90',
    });
  });
});

const minimalArtifact = {
  id: 'spark-shadow',
  name: 'Spark Shadow',
  class: 'Sorceress',
  ascendancy: 'Chronomancer',
  gameVersion: '0.5.0',
  spirit: { enabled: false },
  charms: [],
  weaponSets: [],
  requirements: { attributes: [], resources: [] },
  skills: [{ name: 'Spark', supports: [], weaponSet: null }],
  equipment: [],
  progression: [{
    id: 'campaign-level-42',
    order: 1,
    kind: 'campaign' as const,
    trigger: 'Level 42 modeled checkpoint',
    description: 'Spark level 10 campaign allocation.',
  }],
  evidence: {
    gameVersion: '0.5.0',
    pobVersion: 'v0.23.1',
    pobCommit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
    patchHash: 'a'.repeat(64),
    seedSha256: 'b'.repeat(64),
    status: 'draft' as const,
    checkpoints: [{
      id: 'campaign-level-42',
      passed: false,
      measurements: {},
      allocatedNodeIds: [],
    }],
  },
} as unknown as Poe2BuildArtifact;

describe('PoE 2 guide introduction and optional sections', () => {
  it('states every missing authored section honestly instead of inventing prose', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Introduction, { build: minimalArtifact }));
    expect(markup).toContain('Jump to progression guide');
    expect(markup).toContain('No authored pros are recorded for this PoE 2 guide yet.');
    expect(markup).toContain('No authored cons are recorded for this PoE 2 guide yet.');
    expect(markup).toContain('No authored overview text is recorded for this guide yet.');
    expect(markup).toContain('More play notes');
    expect(markup).toContain('No authored leveling, mapping or bossing notes');
    // It may show factual scope, but no PoE 1 prose or invented recommendation.
    expect(markup).not.toContain('Stronger colour means');
  });

  it('shows an unavailable feedback state, not empty vote counts', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Feedback));
    expect(markup).toContain('Not available for PoE 2 guides yet.');
    expect(markup).toContain('Not collected');
    expect(markup).not.toContain('Vote on GitHub');
    expect(markup).not.toContain('👍');
  });

  it('shows the filter as unavailable and TBD without linking a builder', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Filter));
    expect(markup).toContain('Unavailable');
    expect(markup).toContain('TBD');
    expect(markup).not.toContain('filter.html');
  });

  it('shows an honest empty changelog state', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Changelog));
    expect(markup).toContain('No changelog entries are recorded for this PoE 2 guide yet.');
  });
});

describe('PoE 2 verified catalogue card', () => {
  it('renders typography, checkpoint count and an explicit open-guide call to action', () => {
    const markup = renderToStaticMarkup(createElement(Poe2GuideCard, {
      build: {
        ...minimalArtifact,
        id: 'arc-sorceress',
        name: 'Arc Sorceress',
        skills: [
          { name: 'Arc', supports: [], weaponSet: 1 },
          { name: 'Orb of Storms', supports: [], weaponSet: null },
        ],
        evidence: {
          ...minimalArtifact.evidence,
          status: 'verified',
          checkpoints: [
            { id: 'campaign', passed: true },
            { id: 'endgame', passed: true },
          ],
        },
      } as unknown as Poe2BuildArtifact,
    }));
    expect(markup).toContain('Sorceress / Chronomancer');
    expect(markup).toContain('Arc Sorceress');
    expect(markup).toContain('Arc · Orb of Storms');
    expect(markup).toContain('2 measured checkpoints passed');
    expect(markup).toContain('Open guide');
    expect(markup).toContain('#build=arc-sorceress');
    expect(markup).not.toContain('draft');
  });
});

describe('PoE 2 guide contents navigation', () => {
  it('nests tree, gear and gems under Guide and marks an active section', () => {
    const { host } = mount(createElement(BuildGuide, { build: minimalArtifact }));
    const contents = host.querySelector('nav[aria-label="Contents"]');
    expect(contents).not.toBeNull();
    const items = [...contents!.querySelectorAll('li')];
    const label = (text: string) => items.find((item) => item.textContent === text);
    expect(label('Passive Tree')?.className).toContain('lg:pl-3');
    expect(label('Gear')?.className).toContain('lg:pl-3');
    expect(label('Gems')?.className).toContain('lg:pl-3');
    expect(label('Introduction')?.className).not.toContain('lg:pl-3');
    expect(contents!.querySelectorAll('a[aria-current="location"]').length).toBe(1);
    // No redundant catalogue breadcrumb or version prefix in the guide header.
    expect(host.textContent).not.toContain('← PoE 2 Guides');
    expect(host.querySelector('header')?.textContent).not.toContain('PoE 2 0.5.0');
  });
});
