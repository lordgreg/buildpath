import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Poe2Builder } from './Poe2Builder.tsx';
import { testCatalogue } from './catalogueFixture.ts';
import type { Poe2EconomySnapshot } from './economy.ts';
import { defaultPoe2State } from './catalogue.ts';

const economy: Poe2EconomySnapshot = {
  schemaVersion: 1,
  league: { id: 'Forbidden Rites', name: 'Forbidden Rites' },
  fetchedAt: '2026-12-01T23:50:02.599Z',
  source: 'https://poe.ninja/poe2/economy',
  coverage: { currency: 'exchange/current/overview', primaryCurrency: 'divine' },
  tiers: { currency: { 'Divine Orb': 1, 'Exalted Orb': 3 } },
};
const now = Date.parse('2026-12-02T00:50:02.599Z');

function render(extra: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    createElement(Poe2Builder, {
      catalogue: testCatalogue,
      economy,
      now,
      compile: { compile: () => ({ ok: false, diagnostics: [] }) },
      ...extra,
    }),
  );
}

describe('PoE 2 builder UI', () => {
  it('starts without an active selection or generated filter', () => {
    const html = render();
    expect(html).toContain('Path of Exile 2');
    expect(html).toContain('beta');
    expect(html).toContain('Nothing is selected yet');
    expect(html).not.toContain('From Scratch / Campaign / Soft');
    expect(html).not.toContain('Forbidden Rites');
    expect(html).not.toContain('Generate candidate filter');
    expect(html).toContain('How to install');
  });

  it('shows verification details only in expandable technical information', () => {
    const html = render();
    expect(html).toContain('beta');
    expect(html).not.toContain('assumed rather than verified');
    expect(html).not.toContain('not production-enabled');
    expect(html).not.toContain('build.html');
  });

  it('keeps clipboard parsing on the simulator and shows the visual preview below the selected summary', () => {
    const html = render({
      initialState: defaultPoe2State(testCatalogue),
      compile: {
        compile: () => ({
          ok: true,
          evaluate: () => ({ status: 'no-match', reason: 'No offline candidate rule matched.' }),
          metrics: { ruleCount: 2, baseTypeCount: 1 },
        }),
      },
    });
    expect(html).toContain('Candidate preview uses reviewed registry examples');
    expect(html).toContain('Open PoE 2 Loot simulator');
    expect(html).not.toContain('Paste clipboard text');
    expect(html).not.toContain('Item Class:');
  });

  it('renders the catalogue controls and marks the active selection', () => {
    const html = render({
      initialState: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'campaign',
        strictness: 'soft',
      },
    });
    expect(html).toContain('Family preset / Campaign / Soft');
    expect(html).toContain('Spear &amp; Shield');
    expect(html).toContain('Wand &amp; Focus');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Crossbows.');
  });

  it('shows ascendancy profiles with their descriptive beta warning', () => {
    const html = render({
      initialState: {
        mode: 'ascendancy',
        ascendancyId: 'witchhunter',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'uber',
      },
    });
    expect(html).toContain('Mercenary / Endgame / Uber');
    expect(html).toContain('Ascendancy availability on the target client is not verified');
    expect(html).toContain('Witchhunter');
  });

  it('keeps PoE 2 guide routes out of the builder', () => {
    const html = render();
    expect(html).toContain('Path of Exile 2');
    expect(html).not.toContain('build.html');
  });
});
