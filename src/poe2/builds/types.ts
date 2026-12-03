export type Poe2Attribute = 'strength' | 'dexterity' | 'intelligence';
export type Poe2ProgressionKind = 'campaign' | 'endgame';

export interface Poe2BuildSeed {
  schemaVersion: 1;
  game: 'poe2';
  gameVersion: '0.5.0';
  id: string;
  name: string;
  class: 'Ranger' | 'Huntress' | 'Warrior' | 'Mercenary' | 'Druid' | 'Witch' | 'Sorceress' | 'Monk';
  ascendancy: string | null;
  spirit: { enabled: boolean; allocationNotes?: string };
  charms: Array<{ slot: number; item: string; notes?: string }>;
  weaponSets: Array<{
    set: 1 | 2;
    mainHand: string | null;
    offHand: string | null;
    notes?: string;
  }>;
  skills: Array<{
    name: string;
    supports: string[];
    weaponSet: 1 | 2 | null;
    notes?: string;
  }>;
  equipment: Array<{
    slot:
       | 'helmet' | 'bodyArmour' | 'gloves' | 'boots' | 'belt' | 'amulet' | 'ring1' | 'ring2'
      | 'weaponSet1MainHand' | 'weaponSet1OffHand'
      | 'weaponSet2MainHand' | 'weaponSet2OffHand';
    item: string;
    notes?: string;
  }>;
  requirements: {
    attributes: Array<{
      attribute: Poe2Attribute;
      amount: number;
      appliesTo: string;
      notes?: string;
    }>;
    resources: Array<{
      resource: string;
      amount: number;
      appliesTo: string;
      notes?: string;
    }>;
  };
  progression: Array<{
    id: string;
    order: number;
    kind: Poe2ProgressionKind;
    trigger: string;
    description: string;
    gates?: Array<{ metric: string; category: string; minimum: number }>;
    expectedNodeIds?: number[];
    expectedWeaponSetAssignments?: Array<{ weaponSet: 1 | 2; nodeIds: number[] }>;
    pobCode?: string;
    notes?: string;
  }>;
}
