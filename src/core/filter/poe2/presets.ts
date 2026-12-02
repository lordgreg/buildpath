import catalogue from '../../../generated/poe2/presets.json';

type PresetPhase = 'leveling' | 'endgame';
type PresetStrictness = 'soft' | 'strict' | 'uber';

export type Poe2PresetProfile =
  | { mode: 'from-scratch' }
  | { mode: 'family'; familyId: string }
  | { mode: 'ascendancy'; ascendancyId: string; familyId?: string };

export type Poe2PresetSelection = Poe2PresetProfile & {
  phase: PresetPhase;
  strictness: PresetStrictness;
};

type Style =
  | { action: 'SetBorderColor' | 'SetTextColor'; values: [number, number, number, number] }
  | { action: 'SetFontSize'; values: [number] };

interface PresetRule {
  action: 'Show';
  conditions: { condition: 'Class' | 'BaseType'; operator: '=='; value: string }[];
  styles: Style[];
}

function gearClasses(selection: Poe2PresetSelection): string[] {
  if (selection.mode === 'from-scratch') return [];
  let familyId = selection.familyId;
  if (selection.mode === 'ascendancy') {
    const profile = catalogue.ascendancies.find(({ id }) => id === selection.ascendancyId);
    if (!profile) throw new Error(`Unknown PoE 2 ascendancy: ${selection.ascendancyId}`);
    familyId ??= profile.defaultFamily;
  } else if (selection.mode !== 'family') {
    throw new Error('Unknown PoE 2 preset mode');
  }
  const family = catalogue.families.find(({ id }) => id === familyId);
  if (!family) throw new Error(`Unknown PoE 2 preset family: ${familyId}`);
  return [...family.gearFocus.weaponClasses, ...(family.gearFocus.offhandClasses ?? [])];
}

function stylesFor(priority: string, selection: Poe2PresetSelection): Style[] {
  const progression = priority === 'quest-items' || priority === 'skill-gem-materials';
  const endgame = priority === 'waystones' || priority === 'socketables';
  const focus = priority === 'gear-focus' || (selection.phase === 'leveling' ? progression : endgame);
  if (!focus && priority !== 'known-currency-bases') return [];

  // Use only arguments from the individual target-client style probes.
  const styles: Style[] = [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }];
  if (focus && selection.strictness !== 'soft') {
    styles.push({ action: 'SetTextColor', values: [0, 240, 190, 255] });
  }
  if (focus && selection.strictness === 'uber') {
    styles.push({ action: 'SetFontSize', values: [42] });
  }
  return styles;
}

/** Starter presets prioritize exact reviewed names, then show all other drops. */
export function buildPoe2Preset(selection: Poe2PresetSelection): { rules: PresetRule[] } {
  if (!catalogue.phases.some(({ id }) => id === selection.phase)) {
    throw new Error(`Unknown PoE 2 preset phase: ${selection.phase}`);
  }
  if (!catalogue.strictness.some(({ id }) => id === selection.strictness)) {
    throw new Error(`Unknown PoE 2 preset strictness: ${selection.strictness}`);
  }

  const equipment = gearClasses(selection);
  const rules: PresetRule[] = [];
  for (const priority of catalogue.visibility.priorities) {
    const classes = priority.familySpecific ? equipment : priority.condition?.classes ?? [];
    for (const [condition, names] of [
      ['BaseType', priority.condition?.baseTypes ?? []],
      ['Class', classes],
    ] as const) {
      for (const value of names) {
        rules.push({
          action: 'Show',
          conditions: [{ condition, operator: '==', value }],
          styles: stylesFor(priority.id, selection),
        });
      }
    }
  }
  rules.push({ action: 'Show', conditions: [], styles: [] });
  return { rules };
}
