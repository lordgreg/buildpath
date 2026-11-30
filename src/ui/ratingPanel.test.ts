import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { BuildIndexEntry } from '../core/builds/types.ts';
import RatingPanel, { CatalogueRatings } from './RatingPanel.tsx';

const RATINGS = { tankiness: 10, singleTarget: 10, clear: 9, cost: 9, leveling: null };

describe('RatingPanel', () => {
  it('renders endgame ratings, a distinct unmeasured campaign axis and the methodology link', () => {
    const html = renderToStaticMarkup(createElement(RatingPanel, { ratings: RATINGS }));
    expect(html).toContain('Campaign leveling');
    expect(html).toContain('Acts 1–10');
    expect(html).toContain('Unmeasured');
    expect(html).toContain('high score unproven');
    expect(html).toContain('docs/RATINGS.md');
    expect(html).not.toMatch(/>0\/10</);
  });
});

describe('CatalogueRatings', () => {
  it('keeps the campaign axis out of the endgame row and marks a legacy high score', () => {
    const entry = {
      id: 'example-build',
      ratings: RATINGS,
    } as unknown as BuildIndexEntry;
    const html = renderToStaticMarkup(createElement(CatalogueRatings, { entry }));
    expect(html).toContain('Endgame');
    expect(html).toContain('Campaign');
    expect(html).toContain('Unmeasured');
    expect(html).toContain('high scores unproven');
  });
});