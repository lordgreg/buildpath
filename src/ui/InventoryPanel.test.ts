import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GearItem } from '../core/builds/types.ts';
import { ItemTooltipContent, uniqueNameForItem } from './InventoryPanel.tsx';

function renderItemTooltip(item: GearItem, uniqueName?: string) {
  return renderToStaticMarkup(
    createElement(ItemTooltipContent, { item, slotLabel: item.slot, uniqueName }),
  );
}

describe('InventoryPanel gear tooltip labels', () => {
  it('resolves canonical unique identity by canonical slot and exact base type', () => {
    const item: GearItem = {
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: [],
      budget: 'trade',
      ilvl: 86,
      rarity: 'UNIQUE',
    };
    const uniques = [{
      displayName: 'Cerberus Limb',
      slot: 'weapon',
      baseType: 'Blood Sceptre',
    }];

    expect(uniqueNameForItem(item, uniques)).toBe('Cerberus Limb');
    expect(uniqueNameForItem({ ...item, base: 'Sambar Sceptre' }, uniques)).toBeUndefined();
    expect(uniqueNameForItem({ ...item, slot: 'Weapon 2' }, uniques)).toBeUndefined();
  });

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
    expect(html).not.toContain('Gate-tested target');
    expect(html).toContain('Hubris Circlet');
    expect(html).toContain('+80 to maximum Life');
  });

  it('shows a canonical unique name only when its slot and base match', () => {
    const html = renderItemTooltip({
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: ['(70-100)% increased Spell Damage'],
      budget: 'ssf-week1',
      ilvl: 82,
      rarity: 'UNIQUE',
    }, 'Doryani’s Catalyst');

    expect(html).toContain('Suggested unique — not measured');
    expect(html).toContain('Doryani’s Catalyst');
    expect(html).toContain('Blood Sceptre');
    expect(html).toContain('(70-100)% increased Spell Damage');
  });

  it('does not present a pinnacle-only unique as a measured earlier-checkpoint item', () => {
    const item: GearItem = {
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: [],
      budget: 'trade',
      ilvl: 86,
      rarity: 'UNIQUE',
    };
    const uniques = [{
      displayName: 'Doryani’s Catalyst',
      slot: 'weapon',
      baseType: 'Blood Sceptre',
      from: 'pinnacle' as const,
    }];

    expect(uniqueNameForItem(item, uniques, 'maps-red')).toBeUndefined();
    expect(uniqueNameForItem(item, uniques, 'pinnacle')).toBe('Doryani’s Catalyst');
  });

  it('does not infer a unique name from the base alone', () => {
    const html = renderItemTooltip({
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: ['(70-100)% increased Spell Damage'],
      budget: 'ssf-week1',
      ilvl: 82,
      rarity: 'UNIQUE',
    });

    expect(html).toContain('Suggested unique — not measured');
    expect(html).not.toContain('Doryani’s Catalyst');
    expect(html).toContain('Blood Sceptre');
    expect(html).toContain('(70-100)% increased Spell Damage');
  });
});
