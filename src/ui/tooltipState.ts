export function shouldDismissOnBlur(
  touchOpen: boolean,
  relatedTargetInsideTrigger: boolean,
): boolean {
  return !touchOpen && !relatedTargetInsideTrigger;
}
