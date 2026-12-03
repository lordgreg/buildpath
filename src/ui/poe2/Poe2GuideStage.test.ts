// @vitest-environment happy-dom
import { inflateSync } from 'node:zlib';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./Poe2TreeThumbnail.tsx', () => {
  const MockTreeThumbnail = ({ nodes, previousNodes, label, weaponSetAssignments }: {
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
  );
  return { default: MockTreeThumbnail, Poe2TreeThumbnail: MockTreeThumbnail };
});

import {
  Poe2StagePanel,
  Poe2TreeComparison,
  Poe2PobCodeDiagnostics,
} from './Poe2GuideStage.tsx';
import draftReport from '../../poe2/builds/verification/spark-sorceress-chronomancer-draft.json';

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(element));
  mounted.push({ host, root });
  return { host, root };
}

const steps = [
  {
    id: 'campaign-level-42',
    trigger: 'Level 42 modeled checkpoint',
    description: 'Spark level 10 campaign allocation.',
    notes: 'Raw campaign metrics and node IDs belong in diagnostics.',
  },
  { id: 'endgame-level-90', trigger: 'Level 90 modeled checkpoint', description: 'Spark level 20 endgame allocation.' },
];

const campaignCode = draftReport.checkpoints[0].pobCode;
const endgameCode = draftReport.checkpoints[1].pobCode;

const checkpoints = [
  {
    id: 'campaign-level-42',
    passed: false,
    measurements: { hitDps: 112.66, life: 1023, intelligence: 95 },
    allocatedNodeIds: [1579, 1755],
    weaponSetAssignments: [{ weaponSet: 1 as const, nodeIds: [] as number[] }, { weaponSet: 2 as const, nodeIds: [] as number[] }],
    codeSha256: '8c64fb8ec878cf9c95956859acb3816cd527edea7432cca68f32ad864cb89421',
    inputSha256: '86015197f3ade6d0684565b7fddb21723500a6f65d6c39f71fb10713b35866f4',
    pobCode: campaignCode,
  },
  {
    id: 'endgame-level-90',
    passed: false,
    measurements: { hitDps: 1081.29, life: 1880, intelligence: 170 },
    allocatedNodeIds: [144, 1579],
    weaponSetAssignments: [{ weaponSet: 1 as const, nodeIds: [] as number[] }, { weaponSet: 2 as const, nodeIds: [] as number[] }],
    codeSha256: 'abdf9b48fffa1aff612e36964024fc749cba913adebefd9955360cb20f296862',
    inputSha256: '726d8d973eace63a7bedbbf23493d74e702208d6d3268ec3a159dc17d60b64d3',
    pobCode: endgameCode,
  },
];

async function flushPromises() {
  return new Promise((resolve) => setTimeout(resolve, 50));
}

describe('PoE 2 stage panel', () => {
  it('decodes the selected checkpoint and renders character, skills, equipment and measurements', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: steps,
      checkpoint: checkpoints[0],
      requirements: {
        attributes: [{
          attribute: 'intelligence',
          amount: 65,
          appliesTo: 'spark  level: 10 (campaign checkpoint)',
        }, {
          attribute: 'intelligence',
          amount: 157,
          appliesTo: 'Spark level 20 at endgame level 90',
        }, {
          attribute: 'intelligence',
          amount: 66,
          appliesTo: 'Spark level 9 at campaign level 42',
        }, {
          attribute: 'strength',
          amount: 33,
          appliesTo: 'leveling milestone requirement',
        }],
        resources: [],
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('This step');
    expect(text).toContain('Gear at level 42');
    expect(text).toContain('Gems at level 42');
    expect(text).toContain('Spark');
    expect(text).toContain('Rapid Casting I');
    expect(text).toContain('Controlled Destruction');
    expect(text).toContain('Main skill · L10');
    expect(text).toContain('Support · L1');
    expect(text).toContain('Siphoning Wand');
    expect(text).toContain("Hexer's Robe");
    expect(text).toContain('+1 to Level of all Spell Skills');
    expect(text).toContain('+80 to maximum Life');
    expect(text).toContain('Measured values');
    expect(text).toContain('112.66');
    expect(text).toContain('1023');
    expect(text).toContain('95');
    expect(text).toContain('65 required · 95 measured');
    expect(text).not.toContain('157 required');
    expect(text).toContain('2 authored requirements do not match this checkpoint');
    expect(host.querySelector('[data-tree-label="campaign-level-42 passive tree"]')).not.toBeNull();
    const details = [...host.querySelectorAll('details')];
    expect(details.find((entry) => entry.textContent?.includes('Developer diagnostics'))?.open).toBe(false);
    expect(details.some((entry) => entry.textContent?.includes('Raw campaign metrics and node IDs'))).toBe(true);
    expect(text).toContain('Copy PoB2 code');
    expect(text).toContain('Checkpoint provenance');
    // A draft checkpoint has no gate checks: it is not gate-evaluated, not failed.
    const measured = host.querySelector('[data-testid="poe2-measured-values"]');
    expect(measured?.getAttribute('data-gate-state')).toBe('not-evaluated');
    expect(text).toContain('this is not a gate failure');
  });

  it('renders checkpoint gate targets and measured values from the selected checkpoint only', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: steps,
      checkpoint: {
        ...checkpoints[0],
        gateChecks: [
          { metric: 'life', minimum: 1000, actual: 1023, passed: true },
          { metric: 'hitDps', minimum: 200, actual: 112.66, passed: false },
        ],
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Goals this step');
    expect(text).toContain('Life ≥ 1000');
    expect(text).toContain('Hit DPS ≥ 200');
    expect(text).toContain('1 gate failure');
    const measured = host.querySelector('[data-testid="poe2-measured-values"]');
    expect(measured?.getAttribute('data-gate-state')).toBe('fail');
    expect(measured?.querySelector('[data-metric="life"]')?.textContent).toContain('1023');
    expect(measured?.querySelector('[data-metric="life"]')?.textContent).toContain('>= 1000');
    expect(measured?.querySelector('[data-metric="hitDps"]')?.textContent).toContain('112.66');
    expect(measured?.querySelector('[data-metric="hitDps"]')?.textContent).toContain('>= 200');
  });

  it('shows stage-context DPS only when the selected checkpoint records it', async () => {
    const withDps = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: checkpoints[0],
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    expect(withDps.host.textContent).toContain('Hit DPS');
    expect(withDps.host.textContent).toContain('112.66');

    const withoutDps = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: { ...checkpoints[0], measurements: { life: 1023 } },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    expect(withoutDps.host.textContent).not.toContain('Hit DPS');
    expect(withoutDps.host.textContent).toContain('Life');
  });

  it('keeps the exact code and provenance accessible when diagnostics are hidden', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: checkpoints[0],
      inflate: (bytes) => inflateSync(bytes),
      showDiagnostics: false,
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Copy PoB2 code');
    expect(text).toContain('Checkpoint provenance');
    expect(text).toContain('PoB2 code SHA-256');
    expect(text).not.toContain('Developer diagnostics');
    expect(text).not.toContain('Raw campaign metrics and node IDs');
  });

  it('keeps the exact code and provenance accessible when the code cannot be decoded', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: 'invalid-code!!!' },
      checkpoint: checkpoints[0],
      inflate: (bytes) => inflateSync(bytes),
      showDiagnostics: false,
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Could not validate');
    expect(text).toContain('Copy PoB2 code');
    expect(text).toContain('Checkpoint provenance');
    expect(text).toContain('8c64fb8ec878cf9c95956859acb3816cd527edea7432cca68f32ad864cb89421');
    expect(text).not.toContain('Siphoning Wand');
  });

  it('does not match an authored requirement to a disabled gem', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: steps,
      checkpoint: checkpoints[0],
      requirements: {
        attributes: [{
          attribute: 'intelligence',
          amount: 65,
          appliesTo: 'Spark level 10',
        }],
        resources: [],
      },
      inflate: (bytes) => {
        const xml = inflateSync(bytes).toString('utf8');
        const disabledSpark = xml.replace(
          /(<Gem\b[^>]*nameSpec="Spark"[^>]*\benabled=")true"/,
          '$1false"',
        );
        return Buffer.from(disabledSpark, 'utf8');
      },
    }));
    await act(async () => {
      await flushPromises();
    });

    const text = host.textContent ?? '';
    expect(text).toContain('1 authored requirement does not match this checkpoint');
    expect(text).not.toContain('65 required');
  });

  it('does not resolve a level-only requirement when multiple stages share that level', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: [
        steps[0],
        { id: 'alternate-level-42', trigger: 'Level 42 alternate checkpoint' },
      ],
      checkpoint: checkpoints[0],
      requirements: {
        attributes: [{
          attribute: 'intelligence',
          amount: 65,
          appliesTo: 'Spark level 10 at level 42',
        }],
        resources: [],
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });

    const text = host.textContent ?? '';
    expect(text).toContain('1 authored requirement does not match this checkpoint');
    expect(text).not.toContain('65 required');
  });

  it('renders endgame level and equipment from its own code when a different stage is selected', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[1], pobCode: endgameCode },
      checkpoint: checkpoints[1],
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Gear at level 90');
    expect(text).toContain('Gems at level 90');
    expect(text).toContain('Frigid Wand');
    expect(text).toContain('Silk Robe');
    expect(text).toContain('+3 to Level of all Spell Skills');
    expect(text).toContain('1.1k');
  });

  it('can compare other checkpoints and fall back from a missing gear section', () => {
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    try {
      const { host } = mount(createElement(Poe2StagePanel, {
        step: { ...steps[0], id: 'unmeasured' },
        checkpoint: undefined,
        anchorId: 'gear',
        comparing: true,
        onToggleComparison: () => {},
        comparison: {
          checkpoints,
          firstId: checkpoints[0].id,
          secondId: checkpoints[1].id,
          onChange: () => {},
        },
      }));

      expect(host.querySelector('#gear')).toBeNull();
      expect(scroll.mock.contexts).toContain(host.querySelector('#step-unmeasured'));
      expect(host.querySelectorAll('[data-tree-label]')).toHaveLength(1);
      expect(host.querySelector('[data-tree-label]')?.getAttribute('data-tree-label'))
        .toBe('campaign-level-42 to endgame-level-90 passive tree comparison');
    } finally {
      scroll.mockRestore();
    }
  });

  it('fails closed when the PoB2 code cannot be decoded', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: 'invalid-code!!!' },
      checkpoint: checkpoints[0],
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Could not validate');
    expect(text).not.toContain('Sorceress');
    expect(text).not.toContain('Siphoning Wand');
    expect(text).not.toContain("Hexer's Robe");
  });

  it('shows no code-derived content when a checkpoint has no PoB2 code', () => {
    const markup = renderToStaticMarkup(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: undefined },
      checkpoint: checkpoints[0],
    }));
    expect(markup).toContain('No matching PoB2 build code is attached to this stage');
    expect(markup).not.toContain('Sorceress');
    expect(markup).not.toContain('Siphoning Wand');
    expect(markup).not.toContain("Hexer's Robe");
  });
});

describe('PoE 2 tree comparison', () => {
  it('renders First tree stage and Second tree stage selectors and the compared tree', () => {
    const markup = renderToStaticMarkup(createElement(Poe2TreeComparison, {
      checkpoints,
      firstId: 'campaign-level-42',
      secondId: 'endgame-level-90',
      onChange: () => {},
    }));
    expect(markup).toContain('First tree stage');
    expect(markup).toContain('Second tree stage');
    expect(markup).toContain('value="campaign-level-42" selected');
    expect(markup).toContain('value="endgame-level-90" selected');
    expect(markup).toContain('data-tree-previous="1579,1755"');
    expect(markup).toContain('data-tree-label="campaign-level-42 to endgame-level-90 passive tree comparison"');
    expect(markup).toContain('Allocated nodes: 144, 1579');
  });

  it('omits checkpoints without allocation IDs from the comparison', () => {
    const markup = renderToStaticMarkup(createElement(Poe2TreeComparison, {
      checkpoints: [
        { ...checkpoints[0], allocatedNodeIds: undefined },
        { ...checkpoints[1], allocatedNodeIds: undefined },
      ],
      firstId: 'campaign-level-42',
      secondId: 'endgame-level-90',
      onChange: () => {},
    }));
    expect(markup).toContain('A comparison needs at least two measured checkpoints with recorded allocation IDs.');
    expect(markup).not.toContain('First tree stage');
  });
});

describe('PoE 2 checkpoint diagnostics', () => {
  it('renders expandable developer diagnostics with hashes and raw IDs', () => {
    const markup = renderToStaticMarkup(createElement(Poe2PobCodeDiagnostics, {
      step: { id: 'campaign-level-42', pobCode: campaignCode },
      checkpoint: checkpoints[0],
    }));
    expect(markup).toContain('Developer diagnostics');
    expect(markup).toContain('Code SHA-256');
    expect(markup).toContain('Input SHA-256');
    expect(markup).toContain('8c64fb8ec878cf9c95956859acb3816cd527edea7432cca68f32ad864cb89421');
    expect(markup).toContain('Allocated node IDs');
    expect(markup).toContain('1579, 1755');
    expect(markup).toContain('PoB2 build code');
  });

  it('renders nothing when there are no diagnostics', () => {
    const markup = renderToStaticMarkup(createElement(Poe2PobCodeDiagnostics, {
      step: { id: 'campaign-level-42', pobCode: undefined },
      checkpoint: { id: 'campaign-level-42', passed: false },
    }));
    expect(markup).not.toContain('Developer diagnostics');
  });
});
