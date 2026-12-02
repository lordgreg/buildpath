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
  metrics?: Readonly<Record<string, number>>;
  nodes?: readonly string[];
  pobCode?: string;
}

export interface Poe2BuildArtifact {
  game: 'poe2';
  gameVersion: string;
  id: string;
  name: string;
  class: string;
  ascendancy: string | null;
  skills: readonly {
    name: string;
    supports: readonly string[];
    weaponSet: 1 | 2 | null;
  }[];
  equipment: readonly {
    slot: string;
    item: string;
  }[];
  progression: readonly {
    id: string;
    order: number;
    kind: 'campaign' | 'endgame';
    trigger: string;
    description: string;
  }[];
  evidence: {
    gameVersion: string;
    pobVersion: string;
    pobCommit: string;
    seedSha256: string;
    status: 'draft' | 'verified';
    checkpoints: readonly Poe2CheckpointEvidence[];
  };
}

export interface Poe2BuildIndex {
  game: string;
  gameVersion: string;
  pobVersion: string;
  pobCommit: string;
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
export function selectVerifiedPoe2Builds(
  index: Poe2BuildIndex,
  artifacts: Readonly<Record<string, unknown>>,
): Poe2CatalogueResult {
  const rejected: string[] = [];
  const builds: Poe2BuildArtifact[] = [];
  if (
    index?.game !== 'poe2' ||
    index.gameVersion !== POE2_PRODUCTION_VERSION ||
    index.pobCommit !== POE2_POB_COMMIT ||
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
    if (!isEligibleArtifact(candidate, entry.id, entry.seedSha256)) {
      rejected.push(`Build "${entry.id}" failed the production evidence check.`);
      continue;
    }
    builds.push(candidate);
  }
  return { builds, rejected };
}

function isEligibleArtifact(
  value: unknown,
  id: string,
  seedSha256: string,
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
    evidence.seedSha256 === seedSha256 &&
    Array.isArray(evidence.checkpoints) &&
    evidence.checkpoints.length > 0 &&
    evidence.checkpoints.every((checkpoint) =>
      isRecord(checkpoint) &&
      checkpoint.passed === true &&
      Array.isArray(checkpoint.nodes) &&
      checkpoint.nodes.length > 0 &&
      checkpoint.nodes.every((node) => typeof node === 'string') &&
      typeof checkpoint.pobCode === 'string' &&
      checkpoint.pobCode.length > 0) &&
    Array.isArray(value.skills) &&
    value.skills.every((skill) => isRecord(skill) &&
      typeof skill.name === 'string' &&
      Array.isArray(skill.supports) &&
      (skill.weaponSet === null || skill.weaponSet === 1 || skill.weaponSet === 2)) &&
    Array.isArray(value.equipment) &&
    Array.isArray(value.progression) &&
    value.progression.every((step) => isRecord(step) &&
      typeof step.id === 'string' && typeof step.description === 'string');
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
