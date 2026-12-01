export { toFilterClass } from '../data/classes.ts';

import {
  getGameEquipmentClasses,
  getGameFlaskClasses,
} from '../data/classes.ts';

/** Every equipment class the junk rules may hide. */
export const EQUIPMENT_CLASSES: readonly string[] =
  getGameEquipmentClasses('poe1');

export const FLASK_CLASSES: readonly string[] = getGameFlaskClasses('poe1');
