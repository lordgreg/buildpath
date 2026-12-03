import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Build } from '../core/builds/types.ts';
import BuildIntroduction from './BuildIntroduction.tsx';

const build = {
  summary:
    'A cold caster freezes packs to stay safe. It trades some boss damage for clear mapping. The complete setup also requires a defensive shield.',
  pros: [{ weight: 3, text: 'Fast freeze clear' }],
  cons: [{ weight: 2, text: 'Needs single-target investment' }],
  guide: {
    summary: {
      text: 'Detailed summary with measured figures.',
      status: 'signed',
      facts: [],
      factsHash: 'secret-summary-hash',
      signed: { by: 'private reviewer detail', at: '2026-01-01' },
    },
    leveling: {
      text: 'Use the leveling setup until the first map transition.',
      status: 'stale',
      facts: [],
      factsHash: 'secret-leveling-hash',
      signed: null,
    },
    maps: {
      text: 'Freeze the first pack and keep resistances capped.',
      status: 'auto-retry',
      facts: [],
      factsHash: 'secret-maps-hash',
      signed: null,
    },
    bossing: {
      text: 'Keep the mark active and leave room for the slam.',
      status: 'auto-breadth',
      facts: [],
      factsHash: 'secret-bossing-hash',
      signed: null,
    },
  },
} as unknown as Pick<Build, 'summary' | 'pros' | 'cons' | 'guide'>;

describe('BuildIntroduction', () => {
  it('keeps pros and cons prominent, gives a concise overview and links directly to progression', () => {
    const html = renderToStaticMarkup(createElement(BuildIntroduction, { build }));
    expect(html).toContain('>Pros</h3>');
    expect(html).toContain('>Cons</h3>');
    expect(html).toContain('Fast freeze clear');
    expect(html).toContain('Needs single-target investment');
    expect(html).toContain('>Overview</h3>');
    expect(html).toContain('A cold caster freezes packs to stay safe. It trades some boss damage for clear mapping.');
    expect(html).toContain('More build context');
    expect(html).toContain('requires a defensive shield');
    expect(html).toContain('Step goals below carry the required swaps and gear checks');
    expect(html).toContain('href="#guide"');
    expect(html).toContain('Jump to progression guide');
    expect(html).toContain('focus-visible:ring-2');
    expect(html).toContain('How ratings work');
    expect(html).toContain('docs/RATINGS.md');
  });

  it('keeps optional authored play guidance accessible without internal statuses or claim hashes', () => {
    const html = renderToStaticMarkup(createElement(BuildIntroduction, { build }));
    expect(html).toContain('<details id="play-notes"');
    expect(html).toContain('More play notes');
    expect(html).toContain('Use the leveling setup');
    expect(html).toContain('Freeze the first pack');
    expect(html).toContain('Keep the mark active');
    expect(html).toContain('show leveling, mapping and bossing tips');
    expect(html).not.toContain('auto-retry');
    expect(html).not.toContain('auto-breadth');
    expect(html).not.toContain('stale');
    expect(html).not.toContain('secret-');
    expect(html).not.toContain('private reviewer detail');
  });
});
