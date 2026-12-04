import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';

export interface Poe2MeasuredStage {
  id: string;
  label: string;
  dps: number;
}

/**
 * PoE 1-style short stage label. Authored triggers that do not match the
 * standard checkpoint wording keep their own text verbatim.
 */
export function poe2StageLabel(trigger: string): string {
  return trigger.replace(/^Level (\d+) modeled checkpoint$/i, 'Lv $1');
}

/**
 * Measured Hit DPS for stages whose authored PoB2 code is exactly the code the
 * checkpoint report measured. A stage with a different code is omitted rather
 * than showing a number that belongs to another loadout, and there is no
 * fallback value: an absent measurement stays absent.
 */
export function measuredPoe2Stages(build: Poe2BuildArtifact): Poe2MeasuredStage[] {
  const checkpoints = new Map(build.evidence.checkpoints.map((checkpoint) => [checkpoint.id, checkpoint]));
  return [...build.progression]
    .sort((a, b) => a.order - b.order)
    .flatMap((step) => {
      const checkpoint = checkpoints.get(step.id);
      if (!checkpoint || !step.pobCode || !checkpoint.pobCode ||
          !checkpoint.codeSha256 || step.pobCode !== checkpoint.pobCode) return [];
      const dps = checkpoint.measurements?.hitDps;
      if (!Number.isFinite(dps)) return [];
      return [{ id: step.id, label: poe2StageLabel(step.trigger), dps: dps! }];
    });
}
