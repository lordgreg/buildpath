import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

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
      build: {
        schemaVersion: 1,
        game: 'poe2',
        gameVersion: '0.5.0',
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
          status: 'verified',
          checkpoints: [
            { id: 'campaign', passed: true, allocatedNodeIds: [17, 29] },
            { id: 'maps', passed: true, allocatedNodeIds: [29, 41] },
            { id: 'no-allocation-evidence', passed: true },
          ],
        },
      },
    }));

    expect(markup).toContain('Compare passive tree stages');
    expect(markup).toContain('First stage');
    expect(markup).toContain('Second stage');
    expect(markup).toContain('value="campaign" selected');
    expect(markup).toContain('value="maps" selected');
    expect(markup).toContain('data-tree-previous="17,29"');
    expect(markup).toContain('data-tree-label="campaign to maps passive tree comparison"');
    expect(markup).toContain('Allocated nodes: 29, 41');
    expect(markup).not.toContain('value="no-allocation-evidence"');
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
