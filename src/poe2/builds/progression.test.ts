import { describe, expect, it } from 'vitest';
import { validatePoe2Progression } from './progression.ts';
import type { Poe2BuildSeed } from './types.ts';

const legacyDraft = {
  schemaVersion: 1,
  game: 'poe2',
  gameVersion: '0.5.0',
  lifecycle: 'draft',
  id: 'legacy-draft',
  name: 'Legacy draft',
  class: 'Sorceress',
  ascendancy: 'Chronomancer',
  spirit: { enabled: false },
  charms: [],
  weaponSets: [{ set: 1, mainHand: null, offHand: null }],
  skills: [],
  equipment: [],
  requirements: { attributes: [], resources: [] },
  progression: [{ id: 'campaign', order: 1, kind: 'campaign', trigger: 'level', description: 'Draft' }],
} as Poe2BuildSeed;

describe('PoE 2 progression adapter', () => {
  it('keeps legacy drafts explicitly unvalidated when they have no transitions', () => {
    expect(validatePoe2Progression(legacyDraft)).toMatchObject({
      status: 'legacy-draft-unvalidated',
      result: null,
    });
  });

  it('rejects production progression without authored transitions', () => {
    expect(validatePoe2Progression({ ...legacyDraft, lifecycle: 'production' })).toMatchObject({
      status: 'invalid',
      result: null,
    });
  });

  it('fails closed when PoE 2 specialist capabilities are not supplied', () => {
    const seed = {
      ...legacyDraft,
      scope: 'single-state',
      acquisitionMode: 'league-start',
      progression: [{
        ...legacyDraft.progression[0],
        phase: 'endgame',
        state: { fields: { playable: true } },
      }],
      transitions: [{
        id: 'route',
        from: 'campaign',
        to: 'campaign',
        required: true,
        actions: [{
          id: 'rebuild',
          changes: ['gear'],
          preconditions: [],
          postconditions: [],
          evidence: 'supported',
          availability: {
            classification: 'A',
            source: 'reviewed',
            gameVersion: '0.5.0',
            mode: 'league-start',
            claim: 'available',
            prerequisites: [],
          },
          atomicity: 'playable',
        }],
      }],
    } as Poe2BuildSeed;

    expect(validatePoe2Progression(seed)).toMatchObject({
      status: 'invalid',
      result: null,
      errors: ['PoE 2 progression capabilities are unavailable'],
    });
  });

  it('maps authored checkpoints and routes into the shared coverage validator', () => {
    const seed = {
      ...legacyDraft,
      scope: 'campaign-to-endgame',
      acquisitionMode: 'league-start',
      progression: [
        { id: 'start', order: 1, kind: 'campaign', trigger: 'start', description: 'Start', phase: 'campaign', state: { fields: { skill: 'A', playable: true } } },
        { id: 'handoff', order: 2, kind: 'campaign', trigger: 'handoff', description: 'Handoff', phase: 'handoff', state: { fields: { skill: 'B', playable: true } } },
        { id: 'end', order: 3, kind: 'endgame', trigger: 'end', description: 'End', phase: 'endgame', state: { fields: { skill: 'B', playable: true, weapon: 'rare' } } },
      ],
      transitions: [
        { id: 'first', from: 'start', to: 'handoff', required: true, actions: [{
          id: 'change-skill', changes: ['skill'], preconditions: ['ready'], postconditions: ['valid'], evidence: 'supported',
          availability: { classification: 'A', source: 'review', gameVersion: '0.5.0', mode: 'league-start', claim: 'available', prerequisites: [] },
          atomicity: 'playable',
        }] },
        { id: 'second', from: 'handoff', to: 'end', required: true, actions: [{
          id: 'upgrade-weapon', changes: ['weapon'], preconditions: ['ready'], postconditions: ['valid'], evidence: 'supported',
          availability: { classification: 'A', source: 'review', gameVersion: '0.5.0', mode: 'league-start', claim: 'available', prerequisites: [] },
          atomicity: 'playable',
        }] },
      ],
    } as Poe2BuildSeed;
    const registry = {
      version: 1 as const,
      game: 'poe2',
      dataVersion: '0.5.0',
      scopes: {
        'campaign-to-endgame': [
          { key: 'campaign', phase: 'campaign', required: true, source: 'test', applicability: 'always' as const },
          { key: 'handoff', phase: 'handoff', required: true, source: 'test', applicability: 'campaign-to-endgame' as const },
          { key: 'endgame', phase: 'endgame', required: true, source: 'test', applicability: 'endgame' as const },
        ],
      },
    };
    const adapter = {
      normalizeState: (state: { fields: Readonly<Record<string, string | number | boolean | readonly string[]>> }) => state,
      checkPrecondition: () => true,
      checkPlayable: (state: { fields: Readonly<Record<string, string | number | boolean | readonly string[]>> }) => state.fields.playable === true,
      checkPostcondition: () => true,
      applyAction: (action: { id: string }, state: { fields: Readonly<Record<string, string | number | boolean | readonly string[]>> }) => ({
        state: { fields: { ...state.fields, ...(action.id === 'change-skill' ? { skill: 'B' } : { weapon: 'rare' }) } },
        atomicity: 'playable' as const,
      }),
    };

    expect(validatePoe2Progression(seed, { registry, adapter })).toMatchObject({
      status: 'validated',
      errors: [],
    });
  });
});
