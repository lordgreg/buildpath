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
  Checkpoint,
  guideAnchorHash,
  parsePoe2GuideHash,
  SkillSection,
  BuildLoadout,
} from './Poe2GuidesPage.tsx';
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

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function comparisonBuild() {
  return {
    schemaVersion: 1 as const,
    game: 'poe2' as const,
    gameVersion: '0.5.0',
    lifecycle: 'production' as const,
    id: 'fixture',
    name: 'Fixture',
    class: 'Ranger',
    ascendancy: null,
    skills: [],
    spirit: { enabled: false },
    charms: [],
    weaponSets: [],
    equipment: [],
    requirements: { attributes: [], resources: [] },
    progression: [],
    evidence: {
      gameVersion: '0.5.0',
      pobVersion: '0.23.1',
      pobCommit: 'pinned',
      patchHash: 'patch',
      seedSha256: 'seed',
      status: 'verified' as const,
      checkpoints: [
        {
          id: 'campaign',
          passed: true,
          allocatedNodeIds: [17, 29],
          weaponSetAssignments: [{ weaponSet: 1 as const, nodeIds: [17] }],
        },
        {
          id: 'maps',
          passed: true,
          allocatedNodeIds: [29, 41],
          weaponSetAssignments: [{ weaponSet: 2 as const, nodeIds: [41] }],
        },
        { id: 'no-allocation-evidence', passed: true },
      ],
    },
  };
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
    const draftArtifact = {
      ...draftSeed,
      evidence: {
        gameVersion: draftIndex.gameVersion,
        pobVersion: draftIndex.pobVersion,
        pobCommit: draftIndex.pobCommit,
        patchHash: draftIndex.patchHash,
        seedSha256: '0'.repeat(64),
        status: 'draft' as const,
        checkpoints: [],
      },
    };
    const markup = renderToStaticMarkup(createElement(BuildGuide, {
      build: draftArtifact as never,
    }));
    const catalogue = await selectVerifiedPoe2Builds(
      draftIndex as unknown as Poe2BuildIndex,
      { [`${draftArtifact.id}.json`]: draftArtifact },
    );

    expect(markup).toContain('Uncalibrated draft');
    expect(markup).toContain('Chronomancer');
    expect(markup).toContain('Inevitable Agony is enabled only at endgame');
    expect(markup).toContain('Copy PoB2 code');
    expect(markup).toContain('Mana regen/spend');
    expect(catalogue.builds).toEqual([]);
    expect((draftIndex as unknown as Poe2BuildIndex).builds).toEqual([]);
  });

  it('renders canonical measurements and allocated node IDs', () => {
    const markup = renderToStaticMarkup(createElement(Checkpoint, {
      checkpoint: {
        id: 'campaign-start',
        passed: true,
        measurements: { life: 1337, hitDps: 4567 },
        allocatedNodeIds: [123, 456],
        weaponSetAssignments: [{ weaponSet: 1, nodeIds: [123] }, { weaponSet: 2, nodeIds: [456] }],
      },
    }));

    expect(markup).toContain('life');
    expect(markup).toContain('1337');
    expect(markup).toContain('hitDps');
    expect(markup).toContain('4.6k');
    expect(markup).toContain('campaign-start passive tree');
    expect(markup).toContain('Allocated nodes: 123, 456');
    expect(markup).toContain('data-weapon-set-assignments="1:123;2:456"');
  });

  it('lets readers compare any checkpoints with exact recorded allocations', () => {
    const markup = renderToStaticMarkup(createElement(BuildGuide, {
      build: comparisonBuild(),
    }));

    expect(markup).toContain('Compare passive tree stages');
    expect(markup).toContain('First stage');
    expect(markup).toContain('Second stage');
    expect(markup).toContain('value="campaign" selected');
    expect(markup).toContain('value="maps" selected');
    expect(markup).toContain('data-tree-previous="17,29"');
    expect(markup).toContain('data-weapon-set-assignments="2:41"');
    expect(markup).toContain('data-tree-label="campaign to maps passive tree comparison"');
    expect(markup).toContain('Allocated nodes: 29, 41');
    expect(markup).not.toContain('value="no-allocation-evidence"');
  });

  it('updates comparison rendering when both accessible stage selectors change', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    act(() => root.render(createElement(BuildGuide, { build: comparisonBuild() })));

    const selects = [...host.querySelectorAll('select')];
    expect(selects).toHaveLength(2);
    expect(selects[0]?.closest('label')?.textContent).toContain('First stage');
    expect(selects[1]?.closest('label')?.textContent).toContain('Second stage');
    expect(host.querySelector('option[value="no-allocation-evidence"]')).toBeNull();
    expect(host.querySelector('[data-tree-label="campaign to maps passive tree comparison"]')
      ?.getAttribute('data-tree-previous')).toBe('17,29');

    act(() => {
      selects[0]!.value = 'maps';
      selects[0]!.dispatchEvent(new Event('change', { bubbles: true }));
      selects[1]!.value = 'campaign';
      selects[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const comparison = host.querySelector('[data-tree-label="maps to campaign passive tree comparison"]');
    expect(comparison).not.toBeNull();
    expect(comparison?.getAttribute('data-tree-previous')).toBe('29,41');
    expect(comparison?.getAttribute('data-weapon-set-assignments')).toBe('1:17');
    expect(comparison?.textContent).toContain('Allocated nodes: 17, 29');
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
    });

    const checkpointHash = guideAnchorHash('spark-build', 'checkpoint-campaign-start');
    expect(parsePoe2GuideHash(checkpointHash)).toEqual({
      buildId: 'spark-build',
      anchorId: 'checkpoint-campaign-start',
    });
  });

  it('preserves legacy build-only links and handles malformed encoding safely', () => {
    expect(parsePoe2GuideHash('#build=spark-build')).toEqual({
      buildId: 'spark-build',
      anchorId: null,
    });
    expect(parsePoe2GuideHash('#step-campaign&build=%E0%A4%A')).toEqual({
      buildId: null,
      anchorId: 'step-campaign',
    });
  });
});
