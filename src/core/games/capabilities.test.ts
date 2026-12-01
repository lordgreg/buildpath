import { describe, expect, it } from 'vitest';
import {
  CAPABILITY_IDS,
  getGameCapabilityContract,
  isCapabilityEnabled,
  POE2_TARGET,
  type Capability,
  type EvidenceState,
} from './capabilities.ts';

const EVIDENCE_STATES: readonly EvidenceState[] = [
  'unverified',
  'documented',
  'parser-accepted',
  'matching-verified',
  'target-verified',
];

function assertConsistent(capability: Capability): void {
  expect(EVIDENCE_STATES).toContain(capability.evidence);
  if (
    capability.state === 'beta-enabled' ||
    capability.state === 'production-enabled'
  ) {
    return;
  }
  expect(capability.state).toBe(capability.evidence);
}

describe('game capability contract', () => {
  it('keeps every capability consistent and fail-closed', () => {
    for (const gameId of ['poe1', 'poe2'] as const) {
      const contract = getGameCapabilityContract(gameId);
      expect(Object.keys(contract.capabilities).sort()).toEqual(
        [...CAPABILITY_IDS].sort(),
      );
      for (const id of CAPABILITY_IDS) {
        const capability = contract.capabilities[id];
        if (!capability) throw new Error(`${gameId}/${id} is missing`);
        assertConsistent(capability);
      }
    }
  });

  it('enables nothing in production for PoE 2', () => {
    const contract = getGameCapabilityContract('poe2');
    expect(contract.target).toBe(POE2_TARGET);
    expect(contract.target?.releaseEquivalenceProven).toBe(false);
    const enabled = CAPABILITY_IDS.filter(
      (id) => contract.capabilities[id]?.state === 'production-enabled',
    );
    expect(enabled).toEqual([]);
  });

  it('beta-enables exactly the owner-approved assumptions', () => {
    const contract = getGameCapabilityContract('poe2');
    const beta = CAPABILITY_IDS.filter(
      (id) => contract.capabilities[id]?.state === 'beta-enabled',
    ).sort();
    expect(beta).toEqual(
      [
        'continue',
        'linked-sockets',
        'map-tier',
        'operators',
        'quality',
        'show-hide',
        'sockets',
        'stack-size',
      ].sort(),
    );
    for (const id of beta) {
      const capability = contract.capabilities[id];
      if (!capability) throw new Error(`${id} is missing`);
      expect(capability.assumption?.trim()).toBeTruthy();
      // Beta is an assumption, never a verification claim.
      expect(capability.evidence).not.toBe('target-verified');
    }
  });

  it('requires target evidence before enabling production', () => {
    const contract = getGameCapabilityContract('poe1');
    for (const id of CAPABILITY_IDS) {
      const capability = contract.capabilities[id];
      if (capability?.state !== 'production-enabled') {
        throw new Error(`PoE 1 ${id} should be production-enabled`);
      }
      expect(capability.evidence).toBe('target-verified');
      expect(capability.assumption).toBeUndefined();
    }
    expect(contract.target).toBeNull();
  });

  it('allows beta only on the beta channel and production on both', () => {
    expect(isCapabilityEnabled('beta-enabled', 'beta')).toBe(true);
    expect(isCapabilityEnabled('beta-enabled', 'production')).toBe(false);
    expect(isCapabilityEnabled('production-enabled', 'beta')).toBe(true);
    expect(isCapabilityEnabled('production-enabled', 'production')).toBe(true);
    for (const state of EVIDENCE_STATES) {
      expect(isCapabilityEnabled(state, 'beta')).toBe(false);
      expect(isCapabilityEnabled(state, 'production')).toBe(false);
    }
  });
});
