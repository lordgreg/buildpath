import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Poe2Rule } from '../../../core/filter/poe2/types.ts';
import type { Poe2Evaluator } from './Poe2ClipboardView.tsx';
import Poe2CandidatePreview from './Poe2CandidatePreview.tsx';

describe('PoE 2 candidate preview samples', () => {
  it('uses deterministic targets from the generated rules before registry examples', () => {
    const rules: Poe2Rule[] = [
      {
        action: 'Show',
        conditions: [{ condition: 'BaseType', operator: '==', value: 'Gold' }],
        styles: [],
      },
      {
        action: 'Show',
        conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
        styles: [],
      },
    ];
    const evaluator: Poe2Evaluator = (item) => ({
      status: 'matched',
      index: item.baseType === 'Gold' ? 0 : 1,
      action: 'Show',
    });
    const render = () =>
      renderToStaticMarkup(
        createElement(Poe2CandidatePreview, {
          evaluator,
          rules,
          href: './demo.html#game=poe2',
        }),
      );

    const first = render();
    expect(first).toContain('Gold');
    expect(first).toContain('Waystones');
    expect(first).toBe(render());
  });
});
