import registry from '../../../docs/poe2/filter-registry.json';

export interface Poe2Registry {
  classes: readonly string[];
  bases: readonly string[];
}

/**
 * Returns the reviewed PoE 2 filter registry (classes and base types)
 * that have been validated against the target client.
 * This is the authoritative source for selectable names in My Rules.
 */
export function getPoe2Registry(): Poe2Registry {
  return {
    classes: registry.classes,
    bases: registry.bases,
  };
}

/**
 * Validates that a Class name is in the reviewed registry.
 */
export function isValidPoe2Class(name: string): boolean {
  return registry.classes.includes(name);
}

/**
 * Validates that a BaseType name is in the reviewed registry.
 */
export function isValidPoe2BaseType(name: string): boolean {
  return registry.bases.includes(name);
}

/**
 * Validates a PoE 2 My Rule. Only Show rules with a single Class or BaseType
 * condition from the reviewed registry are accepted.
 */
export interface Poe2RuleValidation {
  ok: boolean;
  message?: string;
}

export function validatePoe2MyRule(rule: Record<string, unknown>): Poe2RuleValidation {
  // Must be a plain object
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
    return { ok: false, message: 'Rule must be a plain object.' };
  }

  // Action must be Show (Hide is not fully verified for Show)
  if (rule.action !== 'Show') {
    return {
      ok: false,
      message: 'Only "Show" action is supported. "Hide" was matched but Show is assumed, not verified.',
    };
  }

  // Must have exactly one condition: Class or BaseType
  const hasClass = 'Class' in rule;
  const hasBaseType = 'BaseType' in rule;

  if (!hasClass && !hasBaseType) {
    return { ok: false, message: 'Rule must have a Class or BaseType condition.' };
  }

  if (hasClass && hasBaseType) {
    return { ok: false, message: 'Rule cannot have both Class and BaseType. Use one condition per rule.' };
  }

  // Validate the condition value
  if (hasClass) {
    const className = rule.Class;
    if (typeof className !== 'string' || className.trim() === '') {
      return { ok: false, message: 'Class must be a non-empty string.' };
    }
    if (!isValidPoe2Class(className)) {
      return { ok: false, message: `Class "${className}" is not in the reviewed PoE 2 registry.` };
    }
  }

  if (hasBaseType) {
    const baseType = rule.BaseType;
    if (typeof baseType !== 'string' || baseType.trim() === '') {
      return { ok: false, message: 'BaseType must be a non-empty string.' };
    }
    if (!isValidPoe2BaseType(baseType)) {
      return { ok: false, message: `BaseType "${baseType}" is not in the reviewed PoE 2 registry.` };
    }
  }

  // No other conditions allowed
  const allowedKeys = ['action', 'Class', 'BaseType'];
  const extraKeys = Object.keys(rule).filter((key) => !allowedKeys.includes(key));
  if (extraKeys.length > 0) {
    return { ok: false, message: `Unsupported keys: ${extraKeys.join(', ')}. Only action, Class, and BaseType are allowed.` };
  }

  return { ok: true };
}
