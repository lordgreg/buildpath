export function shouldDismissOnBlur(
  touchOpen: boolean,
  relatedTargetInsideTrigger: boolean,
): boolean {
  return !relatedTargetInsideTrigger;
}
