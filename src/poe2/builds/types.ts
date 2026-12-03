export type Poe2Attribute = 'strength' | 'dexterity' | 'intelligence';
export type Poe2ProgressionKind = 'campaign' | 'endgame';
export type Poe2Spirit = {
  enabled: false;
  allocationNotes?: string;
} | {
  enabled: true;
  allocationNotes?: string;
};
export type Poe2Ascendancy = string | null;
export interface Poe2Charm {
  slot: number;
  item: string;
  notes?: string;
}
export type Poe2WeaponSet = {
  set: 1;
  mainHand: string | null;
  offHand: string | null;
  notes?: string;
} | {
  set: 2;
  mainHand: string | null;
  offHand: string | null;
  notes?: string;
};
export type Poe2Skill = {
  name: string;
  supports: string[];
  weaponSet: 1 | 2;
  notes?: string;
} | {
  name: string;
  supports: string[];
  weaponSet: null;
  notes?: string;
};
export type Poe2EquipmentSlot =
  | 'helmet' | 'bodyArmour' | 'gloves' | 'boots' | 'belt' | 'amulet' | 'ring'
  | 'weaponSet1MainHand' | 'weaponSet1OffHand'
  | 'weaponSet2MainHand' | 'weaponSet2OffHand';
export interface Poe2Equipment {
  slot: Poe2EquipmentSlot;
  item: string;
  notes?: string;
}
export type Poe2Requirement = {
  amount: number;
  appliesTo: string;
  notes?: string;
};
export type Poe2AttributeRequirement = Poe2Requirement & {
  attribute: Poe2Attribute;
};
export type Poe2ResourceRequirement = Poe2Requirement & {
  resource: string;
};
export type Poe2ProgressionStep = {
  id: string;
  order: number;
  trigger: string;
  description: string;
  gates?: Array<{ metric: string; category: string; minimum: number }>;
  expectedNodeIds?: number[];
  expectedWeaponSetAssignments?: Array<{ weaponSet: 1 | 2; nodeIds: number[] }>;
  pobCode?: string;
  notes?: string;
} & (
  | { kind: 'campaign' }
  | { kind: 'endgame' }
);

export interface Poe2BuildSeed {
  schemaVersion: 1;
  game: 'poe2';
  gameVersion: '0.5.0';
  id: string;
  name: string;
  class: 'Ranger' | 'Huntress' | 'Warrior' | 'Mercenary' | 'Druid' | 'Witch' | 'Sorceress' | 'Monk';
  ascendancy: Poe2Ascendancy;
  spirit: Poe2Spirit;
  charms: Poe2Charm[];
  weaponSets: Poe2WeaponSet[];
  skills: Poe2Skill[];
  equipment: Poe2Equipment[];
  requirements: {
    attributes: Poe2AttributeRequirement[];
    resources: Poe2ResourceRequirement[];
  };
  progression: Poe2ProgressionStep[];
}
