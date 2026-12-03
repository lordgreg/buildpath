import { describe, expect, it } from 'vitest';
import { shouldDismissOnBlur } from './tooltipState.ts';

describe('tooltip touch state', () => {
  it('does not dismiss a touch-open tooltip on blur', () => {
    expect(shouldDismissOnBlur(true, false)).toBe(false);
    expect(shouldDismissOnBlur(false, false)).toBe(true);
    expect(shouldDismissOnBlur(false, true)).toBe(false);
  });
});
