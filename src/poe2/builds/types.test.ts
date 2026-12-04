import { describe, expect, it } from 'vitest';
import type { Poe2ProgressionStep } from './types.ts';

describe('Poe2 progression types', () => {
  it('accepts schema-consistent gem, equipment and respec fields', () => {
    const step = {
      id: 'campaign',
      order: 1,
      kind: 'campaign',
      trigger: 'level',
      description: 'Step',
      expectedGemNames: ['Spark'],
      expectedEquipmentNames: ['Sapphire Ring'],
      respecEvidence: [
        { nodeId: '123', reviewed: true, evidence: 'https://example.test/respec' },
      ],
    } satisfies Poe2ProgressionStep;

    expect(step.expectedGemNames).toEqual(['Spark']);
    expect(step.expectedEquipmentNames).toEqual(['Sapphire Ring']);
    expect(step.respecEvidence?.[0]).toMatchObject({ nodeId: '123', reviewed: true });
  });
});
