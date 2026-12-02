export function toggleTouchOpen(open: boolean): { open: boolean; touchOpen: boolean } {
  const nextOpen = !open;
  return { open: nextOpen, touchOpen: nextOpen };
}

export function shouldDismissUnfocused({
  open,
  hovering,
  touchOpen,
  triggerFocused,
}: {
  open: boolean;
  hovering: boolean;
  touchOpen: boolean;
  triggerFocused: boolean;
}): boolean {
  return open && !hovering && !touchOpen && !triggerFocused;
}

export function shouldDismissOnBlur(
  touchOpen: boolean,
  relatedTargetInsideTrigger: boolean,
): boolean {
  return !touchOpen && !relatedTargetInsideTrigger;
}
