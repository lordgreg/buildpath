import { describe, expect, it } from 'vitest';
import { shouldDismissOnBlur } from './tooltipState.ts';

describe('tooltip touch state', () => {
  it('dismisses any tooltip when focus leaves the trigger', () => {
    expect(shouldDismissOnBlur(true, false)).toBe(true);
    expect(shouldDismissOnBlur(false, false)).toBe(true);
  });

  it('preserves any tooltip when focus stays within the trigger', () => {
    expect(shouldDismissOnBlur(true, true)).toBe(false);
    expect(shouldDismissOnBlur(false, true)).toBe(false);
  });
});
