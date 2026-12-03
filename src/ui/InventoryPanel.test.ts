import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GearItem } from '../core/builds/types.ts';
import { ItemTooltipContent } from './InventoryPanel.tsx';

function renderItemTooltip(item: GearItem) {
  return renderToStaticMarkup(
    createElement(ItemTooltipContent, { item, slotLabel: item.slot }),
  );
}

describe('InventoryPanel gear tooltip labels', () => {
  it('identifies generic rare gear as a recommendation, not an actual drop', () => {
    const html = renderItemTooltip({
      slot: 'Helmet',
      base: 'Hubris Circlet',
      mods: ['+80 to maximum Life'],
      budget: 'trade',
      ilvl: 86,
      rarity: 'RARE',
    });

    expect(html).toContain('Build gear recommendation');
    expect(html).toContain('Gate-tested target, not a specific found or dropped item.');
    expect(html).toContain('Hubris Circlet');
    expect(html).toContain('+80 to maximum Life');
  });

  it('preserves unique rarity/properties while labeling the data as a recommendation', () => {
    const html = renderItemTooltip({
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: ['(70-100)% increased Spell Damage'],
      budget: 'ssf-week1',
      ilvl: 82,
      rarity: 'UNIQUE',
    });

    expect(html).toContain('Unique gear recommendation');
    expect(html).toContain('Blood Sceptre');
    expect(html).toContain('(70-100)% increased Spell Damage');
  });
});
