import { describe, expect, it } from 'vitest';
import {
  getPoe2Registry,
  isValidPoe2Class,
  isValidPoe2BaseType,
  validatePoe2MyRule,
} from './poe2Registry.ts';

describe('PoE 2 registry', () => {
  it('returns the reviewed classes and bases', () => {
    const registry = getPoe2Registry();
    expect(registry.classes).toContain('Waystones');
    expect(registry.classes).toContain('Crossbows');
    expect(registry.bases).toContain('Gold');
    expect(registry.bases).toContain('Divine Orb');
  });

  it('validates known classes', () => {
    expect(isValidPoe2Class('Waystones')).toBe(true);
    expect(isValidPoe2Class('Crossbows')).toBe(true);
    expect(isValidPoe2Class('InvalidClass')).toBe(false);
  });

  it('validates known base types', () => {
    expect(isValidPoe2BaseType('Gold')).toBe(true);
    expect(isValidPoe2BaseType('Divine Orb')).toBe(true);
    expect(isValidPoe2BaseType('InvalidBase')).toBe(false);
  });

  describe('validatePoe2MyRule', () => {
    it('accepts a valid Class Show rule', () => {
      const rule = { action: 'Show', Class: 'Waystones' };
      expect(validatePoe2MyRule(rule)).toEqual({ ok: true });
    });

    it('accepts a valid BaseType Show rule', () => {
      const rule = { action: 'Show', BaseType: 'Gold' };
      expect(validatePoe2MyRule(rule)).toEqual({ ok: true });
    });

    it('rejects Hide action', () => {
      const rule = { action: 'Hide', Class: 'Waystones' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('Only "Show" action is supported');
    });

    it('rejects missing condition', () => {
      const rule = { action: 'Show' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('must have a Class or BaseType condition');
    });

    it('rejects both Class and BaseType', () => {
      const rule = { action: 'Show', Class: 'Waystones', BaseType: 'Gold' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('cannot have both Class and BaseType');
    });

    it('rejects unknown Class', () => {
      const rule = { action: 'Show', Class: 'NotAClass' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('not in the reviewed PoE 2 registry');
    });

    it('rejects unknown BaseType', () => {
      const rule = { action: 'Show', BaseType: 'NotABase' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('not in the reviewed PoE 2 registry');
    });

    it('rejects extra keys', () => {
      const rule = { action: 'Show', Class: 'Waystones', Rarity: 'Unique' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('Unsupported keys');
    });

    it('rejects non-object input', () => {
      expect(validatePoe2MyRule(null as unknown as Record<string, unknown>).ok).toBe(false);
      expect(validatePoe2MyRule([] as unknown as Record<string, unknown>).ok).toBe(false);
      expect(validatePoe2MyRule('string' as unknown as Record<string, unknown>).ok).toBe(false);
    });

    it('rejects empty Class value', () => {
      const rule = { action: 'Show', Class: '' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('non-empty string');
    });
  });
});
