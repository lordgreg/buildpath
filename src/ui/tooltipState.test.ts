import { describe, expect, it } from 'vitest';
import {
  shouldDismissOnBlur,
  shouldDismissUnfocused,
  toggleTouchOpen,
} from './tooltipState.ts';

describe('tooltip touch state', () => {
  it('keeps touch activation open without trigger focus', () => {
    expect(toggleTouchOpen(false)).toEqual({ open: true, touchOpen: true });
    expect(
      shouldDismissUnfocused({
        open: true,
        hovering: false,
        touchOpen: true,
        triggerFocused: false,
      }),
    ).toBe(false);
  });

  it('closes on a second touch activation', () => {
    expect(toggleTouchOpen(true)).toEqual({ open: false, touchOpen: false });
  });

  it('does not dismiss a touch-open tooltip on blur', () => {
    expect(shouldDismissOnBlur(true, false)).toBe(false);
    expect(shouldDismissOnBlur(false, false)).toBe(true);
    expect(shouldDismissOnBlur(false, true)).toBe(false);
  });

  it('still dismisses unfocused hover/focus opens', () => {
    expect(
      shouldDismissUnfocused({
        open: true,
        hovering: false,
        touchOpen: false,
        triggerFocused: false,
      }),
    ).toBe(true);
    expect(
      shouldDismissUnfocused({
        open: true,
        hovering: true,
        touchOpen: false,
        triggerFocused: false,
      }),
    ).toBe(false);
  });
});
