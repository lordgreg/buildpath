import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GemLink } from '../core/builds/types.ts';
import BuildGemTooltipFacts from './BuildGemTooltipFacts.tsx';

const gem: GemLink = { name: 'Fireball', level: 12, quality: 20 };

describe('build gem tooltip facts', () => {
  it('labels this build’s level, quality, and role separately from base data', () => {
    const html = renderToStaticMarkup(
      createElement(BuildGemTooltipFacts, {
        gem,
        role: 'main skill',
        availability: {
          requiredLevel: 1,
          source: { kind: 'reward', act: 1, quest: 'Enemy at the Gate' },
        },
      }),
    );

    expect(html).toContain('This build');
    expect(html).toContain('Level 12 · 20% quality · main skill');
    expect(html).toContain('Base gem data');
    expect(html).toContain('Minimum character level to use gem: 1');
    expect(html).not.toContain('requirement for Level 12');
  });

  it('omits the base data and character requirement when availability is unknown', () => {
    const html = renderToStaticMarkup(
      createElement(BuildGemTooltipFacts, { gem, role: 'support', availability: undefined }),
    );

    expect(html).toContain('Level 12 · 20% quality · support');
    expect(html).not.toContain('Base gem data');
    expect(html).not.toContain('Minimum character level to use gem');
  });
});
