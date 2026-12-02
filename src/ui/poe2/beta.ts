import {
  CAPABILITY_IDS,
  getGameCapabilityContract,
  isCapabilityEnabled,
  type CapabilityId,
} from '../../core/games/capabilities.ts';

export interface Poe2BetaAssumption {
  id: CapabilityId;
  note: string;
  assumption: string;
}

export interface Poe2BetaTarget {
  clientTag: string;
  steamBuildId: string;
  dataExport: string;
  releaseEquivalenceProven: boolean;
}

export interface Poe2BetaNotice {
  title: string;
  summary: string;
  assumptions: readonly Poe2BetaAssumption[];
  disabled: readonly CapabilityId[];
  target: Poe2BetaTarget | null;
  guide: { available: false; message: string };
}

const GUIDE_UNAVAILABLE =
  'Path of Exile 2 guides are not available. This beta surface only prepares filters; no PoE 2 guide is published or linked.';

/**
 * A visible, machine-derived beta statement. It reads the capability contract
 * instead of restating a hand-maintained list, so enabling a capability moves
 * the notice with it.
 */
export function getPoe2BetaNotice(): Poe2BetaNotice {
  const contract = getGameCapabilityContract('poe2');
  const assumptions: Poe2BetaAssumption[] = [];
  const disabled: CapabilityId[] = [];
  for (const id of CAPABILITY_IDS) {
    const capability = contract.capabilities[id];
    if (capability.state === 'beta-enabled') {
      assumptions.push({
        id,
        note: capability.note,
        assumption: capability.assumption ?? 'Assumed; no assumption text recorded.',
      });
    }
    if (!isCapabilityEnabled(capability.state, 'beta')) disabled.push(id);
  }
  return {
    title: 'Path of Exile 2 beta',
    summary: `${assumptions.length} filter capabilit${assumptions.length === 1 ? 'y is' : 'ies are'} assumed rather than verified. PoE 2 filters are not production-enabled, and some capabilities stay disabled.`,
    assumptions,
    disabled,
    target: contract.target
      ? {
          clientTag: contract.target.clientTag,
          steamBuildId: contract.target.steamBuildId,
          dataExport: contract.target.dataExport,
          releaseEquivalenceProven: contract.target.releaseEquivalenceProven,
        }
      : null,
    guide: { available: false, message: GUIDE_UNAVAILABLE },
  };
}
