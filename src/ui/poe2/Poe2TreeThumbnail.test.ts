import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AscendancyLegendMarker,
  classifyWeaponSetAssignments,
  isAscendancyNode,
  WeaponSetLegend,
} from './Poe2TreeThumbnail.tsx';

describe('classifyWeaponSetAssignments', () => {
  it('classifies exact node IDs by weapon set, including shared nodes', () => {
    const result = classifyWeaponSetAssignments([
      { weaponSet: 1, nodeIds: [101, 202, 303] },
      { weaponSet: 2, nodeIds: [303, 404] },
    ]);

    expect([...result]).toEqual([
      ['101', 'set-1'],
      ['202', 'set-1'],
      ['303', 'both'],
      ['404', 'set-2'],
    ]);
  });

  it('does not classify unassigned or unrelated allocated nodes', () => {
    const result = classifyWeaponSetAssignments([
      { weaponSet: 1, nodeIds: [101] },
      { weaponSet: 2, nodeIds: [202] },
    ]);

    expect(result.has('101')).toBe(true);
    expect(result.has('202')).toBe(true);
    expect(result.has('303')).toBe(false);
    expect(result.has('999')).toBe(false);
  });

  it('exposes an accessible named legend with text markers as well as color', () => {
    const markup = renderToStaticMarkup(createElement(WeaponSetLegend));

    expect(markup).toContain('role="group"');
    expect(markup).toContain('aria-label="Weapon set assignment legend"');
    expect(markup).toContain('Set 1');
    expect(markup).toContain('Set 2');
    expect(markup).toContain('1+2');
    expect(markup).toContain('Both sets');
  });
});

describe('ascendancy node distinction', () => {
  it('uses only the generated ascendancy name field to distinguish nodes', () => {
    expect(isAscendancyNode({ ascendancyName: 'Pathfinder' })).toBe(true);
    expect(isAscendancyNode({ ascendancyName: null })).toBe(false);
    expect(isAscendancyNode({ ascendancyName: undefined })).toBe(false);
  });

  it('labels the diamond marker in the legend', () => {
    const markup = renderToStaticMarkup(createElement(AscendancyLegendMarker));

    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('Ascendancy node');
  });
});
