export const POE2_PRODUCTION_VERSION = '0.5.0';
export const POE2_POB_COMMIT = '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41';
export const POE2_SUPPORTED_CLASSES = [
  'Ranger',
  'Huntress',
  'Warrior',
  'Mercenary',
  'Druid',
  'Witch',
  'Sorceress',
  'Monk',
] as const;

export interface Poe2CheckpointEvidence {
  id: string;
  passed: boolean;
  measurements?: Readonly<Record<string, number>>;
  allocatedNodeIds?: readonly number[];
  weaponSetAssignments?: readonly { weaponSet: 1 | 2; nodeIds: readonly number[] }[];
  gateChecks?: readonly { metric: string; minimum: number; actual: number | null; passed: boolean }[];
  pobCode?: string;
  inputSha256?: string;
  codeSha256?: string;
}

export interface Poe2BuildArtifact {
  game: 'poe2';
  gameVersion: string;
  id: string;
  name: string;
  class: string;
  ascendancy: string | null;
  spirit: {
    enabled: boolean;
    allocationNotes?: string;
  };
  charms: readonly {
    slot: number;
    item: string;
    notes?: string;
  }[];
  weaponSets: readonly {
    set: 1 | 2;
    mainHand: string | null;
    offHand: string | null;
    notes?: string;
  }[];
  requirements: {
    attributes: readonly {
      attribute: string;
      amount: number;
      appliesTo: string;
      notes?: string;
    }[];
    resources: readonly {
      resource: string;
      amount: number;
      appliesTo: string;
      notes?: string;
    }[];
  };
  skills: readonly {
    name: string;
    supports: readonly string[];
    weaponSet: 1 | 2 | null;
  }[];
  equipment: readonly {
    slot: string;
    item: string;
    notes?: string;
  }[];
  progression: readonly {
    id: string;
    order: number;
    kind: 'campaign' | 'endgame';
    trigger: string;
    description: string;
    gates?: readonly { metric: string; category: string; minimum: number }[];
    expectedNodeIds?: readonly number[];
    expectedWeaponSetAssignments?: readonly { weaponSet: 1 | 2; nodeIds: readonly number[] }[];
    pobCode?: string;
  }[];
  evidence: {
    gameVersion: string;
    pobVersion: string;
    pobCommit: string;
    patchHash: string;
    seedSha256: string;
    status: 'draft' | 'verified';
    checkpoints: readonly Poe2CheckpointEvidence[];
    oracleSha256?: string;
    review?: { reviewer: string; evidence: string; seedSha256: string; oracleSha256: string };
    ratings?: readonly {
      axis: string;
      score: number;
      reviewer: string;
      evidence: string;
      seedSha256: string;
      oracleSha256: string;
    }[];
  };
}

export interface Poe2BuildIndex {
  game: string;
  gameVersion: string;
  pobVersion: string;
  pobCommit: string;
  patchHash: string;
  builds: readonly {
    id: string;
    file: string;
    seedSha256: string;
  }[];
}

export interface Poe2CatalogueResult {
  builds: Poe2BuildArtifact[];
  rejected: string[];
}

/** Rechecks generated catalogue membership in the browser; it never trusts the index alone. */
export async function selectVerifiedPoe2Builds(
  index: Poe2BuildIndex,
  artifacts: Readonly<Record<string, unknown>>,
  digestText = hashEvidenceText,
): Promise<Poe2CatalogueResult> {
  const rejected: string[] = [];
  const builds: Poe2BuildArtifact[] = [];
  if (
    index?.game !== 'poe2' ||
    index.gameVersion !== POE2_PRODUCTION_VERSION ||
    index.pobCommit !== POE2_POB_COMMIT ||
    !isHash(index.patchHash) ||
    !Array.isArray(index.builds)
  ) {
    return { builds, rejected: ['PoE 2 catalogue pin or shape is unsupported.'] };
  }
  const seen = new Set<string>();
  for (const entry of index.builds) {
    if (!entry || typeof entry.id !== 'string' || seen.has(entry.id)) {
      rejected.push('Catalogue contains an invalid or duplicate build identity.');
      continue;
    }
    seen.add(entry.id);
    const candidate = artifacts[entry.file];
    if (!isEligibleArtifact(candidate, entry.id, entry.seedSha256, index.patchHash) ||
      !(await hasValidEvidenceDigests(candidate, digestText))) {
      rejected.push(`Build "${entry.id}" failed the production evidence check.`);
      continue;
    }
    builds.push(candidate);
  }
  return { builds, rejected };
}

async function hashEvidenceText(text: string): Promise<string> {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hasValidEvidenceDigests(
  value: Poe2BuildArtifact,
  digest: (text: string) => Promise<string>,
): Promise<boolean> {
  const { evidence } = value;
  try {
    const facts = {
      seedSha256: evidence.seedSha256,
      gameVersion: evidence.gameVersion,
      pobCommit: evidence.pobCommit,
      patchHash: evidence.patchHash,
      checkpoints: evidence.checkpoints,
    };
    if (await digest(JSON.stringify(facts)) !== evidence.oracleSha256) return false;
    for (const checkpoint of evidence.checkpoints) {
      if (typeof checkpoint.pobCode !== 'string' ||
          await digest(checkpoint.pobCode) !== checkpoint.codeSha256) return false;
    }
  } catch {
    return false;
  }
  return true;
}

function isEligibleArtifact(
  value: unknown,
  id: string,
  seedSha256: string,
  patchHash: string,
): value is Poe2BuildArtifact {
  if (!isRecord(value) || !isRecord(value.evidence)) return false;
  const { evidence } = value;
  return value.game === 'poe2' &&
    value.gameVersion === POE2_PRODUCTION_VERSION &&
    value.id === id &&
    typeof value.name === 'string' &&
    typeof value.class === 'string' &&
    POE2_SUPPORTED_CLASSES.includes(value.class as (typeof POE2_SUPPORTED_CLASSES)[number]) &&
    evidence.status === 'verified' &&
    evidence.gameVersion === POE2_PRODUCTION_VERSION &&
    evidence.pobVersion === 'v0.23.1' &&
    evidence.pobCommit === POE2_POB_COMMIT &&
    evidence.patchHash === patchHash &&
    evidence.seedSha256 === seedSha256 &&
    isHash(evidence.oracleSha256) &&
    isHumanEvidence(evidence.review, seedSha256, evidence.oracleSha256) &&
    Array.isArray(evidence.ratings) && evidence.ratings.length === 5 &&
    new Set(evidence.ratings.map((rating: any) => rating.axis)).size === 5 &&
    evidence.ratings.every((rating: any) =>
      ['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling'].includes(rating.axis) &&
      Number.isFinite(rating.score) && rating.score >= 1 && rating.score <= 5 &&
      isHumanEvidence(rating, seedSha256, evidence.oracleSha256)) &&
    Array.isArray(evidence.checkpoints) &&
    evidence.checkpoints.length === value.progression?.length &&
    evidence.checkpoints.every((checkpoint) => {
      if (!isRecord(checkpoint)) return false;
      const step = value.progression?.find((candidate: any) => candidate.id === checkpoint.id);
      return checkpoint.passed === true &&
      Array.isArray(checkpoint.allocatedNodeIds) &&
      Array.isArray(checkpoint.weaponSetAssignments) &&
      isRecord(checkpoint.measurements) &&
      Array.isArray(checkpoint.gateChecks) && checkpoint.gateChecks.length > 0 &&
      checkpoint.gateChecks.length === step?.gates?.length &&
      checkpoint.gateChecks.every((gate: any, gateIndex: number) => {
        const requirement = step?.gates?.[gateIndex];
        const actual = checkpoint.measurements[gate.metric];
        return typeof gate.metric === 'string' &&
          gate.metric === requirement?.metric &&
          gate.minimum === requirement?.minimum &&
          Number.isFinite(actual) &&
          gate.actual === actual &&
          gate.passed === (actual >= requirement.minimum) &&
          gate.passed === true;
      }) &&
      isHash(checkpoint.inputSha256) && isHash(checkpoint.codeSha256) &&
      typeof checkpoint.pobCode === 'string' &&
      checkpoint.pobCode.length > 0;
    }) &&
    isBuildLoadout(value) &&
    Array.isArray(value.skills) &&
    value.skills.every((skill) => isRecord(skill) &&
      typeof skill.name === 'string' &&
      Array.isArray(skill.supports) &&
      (skill.weaponSet === null || skill.weaponSet === 1 || skill.weaponSet === 2)) &&
    Array.isArray(value.equipment) &&
    Array.isArray(value.progression) &&
    value.progression.every((step, index) => isRecord(step) &&
      typeof step.id === 'string' && typeof step.description === 'string' &&
      evidence.checkpoints[index]?.id === step.id &&
      Array.isArray(step.gates) && step.gates.length > 0 &&
      Array.isArray(step.expectedNodeIds) &&
      Array.isArray(step.expectedWeaponSetAssignments) &&
      typeof step.pobCode === 'string' &&
      evidence.checkpoints[index]?.pobCode === step.pobCode &&
      JSON.stringify(evidence.checkpoints[index]?.allocatedNodeIds) === JSON.stringify(step.expectedNodeIds) &&
      JSON.stringify(evidence.checkpoints[index]?.weaponSetAssignments) === JSON.stringify(step.expectedWeaponSetAssignments));
}

function isBuildLoadout(value: Record<string, any>): boolean {
  const { spirit, charms, weaponSets, requirements } = value;
  return isRecord(spirit) &&
    typeof spirit.enabled === 'boolean' &&
    (spirit.allocationNotes === undefined || typeof spirit.allocationNotes === 'string') &&
    Array.isArray(charms) &&
    charms.every((charm: any) => isRecord(charm) &&
      Number.isInteger(charm.slot) && charm.slot > 0 &&
      typeof charm.item === 'string' &&
      (charm.notes === undefined || typeof charm.notes === 'string')) &&
    Array.isArray(weaponSets) &&
    weaponSets.every((set: any) => isRecord(set) &&
      (set.set === 1 || set.set === 2) &&
      (set.mainHand === null || typeof set.mainHand === 'string') &&
      (set.offHand === null || typeof set.offHand === 'string') &&
      (set.notes === undefined || typeof set.notes === 'string')) &&
    isRecord(requirements) &&
    Array.isArray(requirements.attributes) &&
    requirements.attributes.every((requirement: any) => isRecord(requirement) &&
      typeof requirement.attribute === 'string' &&
      Number.isFinite(requirement.amount) &&
      typeof requirement.appliesTo === 'string' &&
      (requirement.notes === undefined || typeof requirement.notes === 'string')) &&
    Array.isArray(requirements.resources) &&
    requirements.resources.every((requirement: any) => isRecord(requirement) &&
      typeof requirement.resource === 'string' &&
      Number.isFinite(requirement.amount) &&
      typeof requirement.appliesTo === 'string' &&
      (requirement.notes === undefined || typeof requirement.notes === 'string'));
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function isHumanEvidence(value: any, seedSha256: string, oracleSha256: string): boolean {
  return isRecord(value) && typeof value.reviewer === 'string' && value.reviewer.trim().length > 0 &&
    typeof value.evidence === 'string' && /^https:\/\/\S+/.test(value.evidence) &&
    value.seedSha256 === seedSha256 && value.oracleSha256 === oracleSha256;
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
