import {
  compileFilter,
  generateFilter,
} from '../filter/generate.ts';
import { validateFilter } from '../filter/validate.ts';
import { evaluateRules } from '../preview/match.ts';
import type { AvailableGameAdapter } from './types.ts';

/** PoE 1 adapter delegates to the existing implementation without changing it. */
export const poe1: AvailableGameAdapter = {
  id: 'poe1',
  available: true,
  compile: compileFilter,
  generate: generateFilter,
  validate: validateFilter,
  preview: evaluateRules,
};
