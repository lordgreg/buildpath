import { describe, expect, it } from 'vitest';
import { parsePoe2ClipboardText } from '../../../core/demo/poe2/parse-clipboard.ts';
import type { Poe2ClipboardItem } from '../../../core/demo/poe2/parse-clipboard.ts';
import type { Poe2Evaluator, Poe2EvaluationResult, StyleFields } from './Poe2ClipboardView.tsx';

describe('PoE2 Clipboard View - Parser Integration', () => {
  it('parses evidenced Waystone layout correctly', () => {
    const [result] = parsePoe2ClipboardText([
      'Item Class: Waystones',
      'Rarity: Rare',
      'Synthetic Bearings',
      'Waystone (Tier 1)',
      '--------',
      'Waystone Tier: 1',
      'Revives Available: 2 (augmented)',
    ].join('\n'));

    expect(result.usable).toBe(true);
    expect(result.item.className).toBe('Waystones');
    expect(result.item.baseType).toBe('Waystone (Tier 1)');
    expect(result.item.waystoneTier).toBe(1);
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0].message).toBe('Unsupported clipboard data; ignored.');
    expect(result.diagnostics[0].value).toBe('Revives Available: 2 (augmented)');
  });

  it('parses Stackable Currency correctly', () => {
    const [result] = parsePoe2ClipboardText([
      'Item Class: Stackable Currency',
      'Rarity: Currency',
      'Divine Orb',
      '--------',
      'Stack Size: 1/10',
    ].join('\n'));

    expect(result.usable).toBe(true);
    expect(result.item.className).toBe('Stackable Currency');
    expect(result.item.baseType).toBe('Divine Orb');
    expect(result.item.waystoneTier).toBeUndefined();
  });

  it('parses Uncut Spirit Gem correctly', () => {
    const [result] = parsePoe2ClipboardText([
      'Item Class: Uncut Spirit Gems',
      'Rarity: Currency',
      'Uncut Spirit Gem (Level 16)',
    ].join('\n'));

    expect(result.usable).toBe(true);
    expect(result.item.className).toBe('Uncut Spirit Gems');
    expect(result.item.baseType).toBe('Uncut Spirit Gem (Level 16)');
  });

  it('parses Augment class without base type', () => {
    const [result] = parsePoe2ClipboardText([
      'Item Class: Augment',
      'Rarity: Currency',
      'Synthetic title',
    ].join('\n'));

    expect(result.usable).toBe(true);
    expect(result.item.className).toBe('Augment');
    expect(result.item.baseType).toBeUndefined();
    expect(result.diagnostics[0].message).toContain('not interpreted');
  });

  it('marks unusable when Rarity is missing', () => {
    const [result] = parsePoe2ClipboardText([
      'Item Class: Waystones',
      'Synthetic Bearings',
      'Waystone (Tier 1)',
    ].join('\n'));

    expect(result.usable).toBe(false);
    expect(result.item).toEqual({});
    expect(result.diagnostics.some(d => d.message.includes('Item Class and Rarity'))).toBe(true);
  });

  it('diagnoses unsupported Waystone tier values', () => {
    const [result] = parsePoe2ClipboardText([
      'Item Class: Waystones',
      'Rarity: Rare',
      'Synthetic Bearings',
      'Waystone (Tier 1)',
      'Waystone Tier: one',
    ].join('\n'));

    expect(result.usable).toBe(true);
    expect(result.item.waystoneTier).toBeUndefined();
    expect(result.diagnostics.some(d => d.message.includes('Invalid or unsupported Waystone Tier'))).toBe(true);
  });

  it('handles multiple items separated by blank lines', () => {
    const results = parsePoe2ClipboardText([
      'Item Class: Stackable Currency',
      'Rarity: Currency',
      'Divine Orb',
      '',
      'Item Class: Waystones',
      'Rarity: Rare',
      'Synthetic Bearings',
      'Waystone (Tier 1)',
      'Waystone Tier: 1',
    ].join('\n'));

    expect(results).toHaveLength(2);
    expect(results[0].item.className).toBe('Stackable Currency');
    expect(results[1].item.className).toBe('Waystones');
  });
});

describe('PoE2 Evaluator Types', () => {
  type MockRule = {
    action: 'Show' | 'Hide';
    classNames?: string[];
    baseTypes?: string[];
    style?: StyleFields;
  };

  const mockRules: MockRule[] = [
    {
      action: 'Show',
      classNames: ['Waystones'],
      baseTypes: ['Waystone (Tier 1)'],
      style: {
        textColor: [255, 255, 255, 255],
        borderColor: [217, 178, 106, 255],
        backgroundColor: [40, 28, 12, 255],
        fontSize: 40,
      },
    },
    {
      action: 'Hide',
      classNames: ['Stackable Currency'],
      baseTypes: ['Divine Orb'],
      style: {
        textColor: [255, 255, 255, 255],
        borderColor: [217, 178, 106, 255],
        fontSize: 36,
      },
    },
  ];

  const createMockEvaluator = (rules: MockRule[]): Poe2Evaluator => {
    return (item: Poe2ClipboardItem): Poe2EvaluationResult => {
      for (let index = 0; index < rules.length; index += 1) {
        const rule = rules[index]!;
        if (rule.classNames && (!item.className || !rule.classNames.includes(item.className))) continue;
        if (rule.baseTypes && (!item.baseType || !rule.baseTypes.includes(item.baseType))) {
          // If rule needs baseType but item doesn't have it, return incomplete
          if (!item.baseType) {
            return { status: 'incomplete', missing: ['baseType'] };
          }
          continue;
        }
        return {
          status: 'matched',
          index,
          action: rule.action,
          style: rule.style,
        };
      }
      return {
        status: 'no-match',
        reason: 'No rule matched, items default to visible',
      };
    };
  };

  it('evaluator returns matched for Waystone with baseType', () => {
    const evaluator = createMockEvaluator(mockRules);
    const item: Poe2ClipboardItem = {
      className: 'Waystones',
      baseType: 'Waystone (Tier 1)',
      waystoneTier: 1,
    };

    const result = evaluator(item);
    expect(result.status).toBe('matched');
    if (result.status === 'matched') {
      expect(result.index).toBe(0);
      expect(result.action).toBe('Show');
      expect(result.style).toEqual(mockRules[0].style);
    }
  });

  it('evaluator returns incomplete when baseType is missing but rule requires it', () => {
    const evaluator = createMockEvaluator(mockRules);
    const item: Poe2ClipboardItem = {
      className: 'Waystones',
      waystoneTier: 1,
    };

    const result = evaluator(item);
    expect(result.status).toBe('incomplete');
    if (result.status === 'incomplete') {
      expect(result.missing).toContain('baseType');
    }
  });

  it('evaluator returns matched for Currency with baseType', () => {
    const evaluator = createMockEvaluator(mockRules);
    const item: Poe2ClipboardItem = {
      className: 'Stackable Currency',
      baseType: 'Divine Orb',
    };

    const result = evaluator(item);
    expect(result.status).toBe('matched');
    if (result.status === 'matched') {
      expect(result.index).toBe(1);
      expect(result.action).toBe('Hide');
      expect(result.style).toEqual(mockRules[1].style);
    }
  });

  it('evaluator returns no-match when no rule matches', () => {
    const evaluator = createMockEvaluator(mockRules);
    const item: Poe2ClipboardItem = {
      className: 'Unknown Class',
      baseType: 'Unknown Base',
    };

    const result = evaluator(item);
    expect(result.status).toBe('no-match');
    if (result.status === 'no-match') {
      expect(result.reason).toBe('No rule matched, items default to visible');
    }
  });

  it('evaluator returns no-match for Augment class without baseType when no rule matches', () => {
    const evaluator = createMockEvaluator(mockRules);
    const item: Poe2ClipboardItem = {
      className: 'Augment',
    };

    const result = evaluator(item);
    // Augment is not in mockRules, so no-match
    expect(result.status).toBe('no-match');
  });

  it('StyleFields type accepts all optional fields', () => {
    const style: StyleFields = {
      textColor: [255, 255, 255, 255],
      borderColor: [217, 178, 106, 255],
      backgroundColor: [40, 28, 12, 255],
      fontSize: 40,
    };

    expect(style.textColor).toEqual([255, 255, 255, 255]);
    expect(style.borderColor).toEqual([217, 178, 106, 255]);
    expect(style.backgroundColor).toEqual([40, 28, 12, 255]);
    expect(style.fontSize).toBe(40);
  });

  it('StyleFields can be minimal', () => {
    const style: StyleFields = {};
    expect(style.textColor).toBeUndefined();
    expect(style.borderColor).toBeUndefined();
    expect(style.backgroundColor).toBeUndefined();
    expect(style.fontSize).toBeUndefined();
  });

  it('Poe2EvaluationResult discriminated union works correctly', () => {
    const matched: Poe2EvaluationResult = { status: 'matched', index: 0, action: 'Show', style: { fontSize: 40 } };
    const noMatch: Poe2EvaluationResult = { status: 'no-match', reason: 'No rule matched' };
    const incomplete: Poe2EvaluationResult = { status: 'incomplete', missing: ['baseType'] };

    expect(matched.status).toBe('matched');
    expect(noMatch.status).toBe('no-match');
    expect(incomplete.status).toBe('incomplete');

    if (matched.status === 'matched') {
      expect(matched.index).toBe(0);
      expect(matched.action).toBe('Show');
    }
    if (incomplete.status === 'incomplete') {
      expect(incomplete.missing).toContain('baseType');
    }
  });
});

describe('Diagnostic Structure', () => {
  it('diagnostics have correct shape', () => {
    const [result] = parsePoe2ClipboardText([
      'Item Class: Waystones',
      'Rarity: Rare',
      'Synthetic Bearings',
      'Waystone (Tier 1)',
      '--------',
      'Waystone Tier: 1',
      'Revives Available: 2 (augmented)',
    ].join('\n'));

    expect(result.diagnostics).toHaveLength(1);
    const diag = result.diagnostics[0];
    expect(diag.line).toBe(7);
    expect(diag.message).toBe('Unsupported clipboard data; ignored.');
    expect(diag.value).toBe('Revives Available: 2 (augmented)');
  });
});