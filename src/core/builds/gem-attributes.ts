/**
 * Gem attribute requirements.
 *
 * The game refuses a gem whose Str/Dex/Int the character does not meet, but PoB
 * keeps calculating with it, so an unchecked build publishes a number that
 * assumes gems the reader cannot socket. The oracle reports both sides; this is
 * the comparison, kept framework-free so it can be unit-tested and reused.
 */

export interface GemRequirement {
  slot: string;
  name: string;
  level: number;
  str: number;
  dex: number;
  int: number;
}

export interface AttributeMetrics {
  /** Final attributes, as the oracle reports them. */
  attributes?: { str: number; dex: number; int: number };
  /** Flat fallback for a metrics object that carries them at the top level. */
  str?: number;
  dex?: number;
  int?: number;
  gemRequirements?: GemRequirement[];
}

export interface AttributeShortfall {
  gem: string;
  slot: string;
  level: number;
  attribute: 'str' | 'dex' | 'int';
  required: number;
  have: number;
}

const ATTRIBUTES = ['str', 'dex', 'int'] as const;

/** Every gem whose requirement exceeds the character's attributes. */
export function checkAttributeRequirements(metrics: AttributeMetrics): AttributeShortfall[] {
  const have = {
    str: Number(metrics.attributes?.str ?? metrics.str ?? 0),
    dex: Number(metrics.attributes?.dex ?? metrics.dex ?? 0),
    int: Number(metrics.attributes?.int ?? metrics.int ?? 0),
  };
  const shortfalls: AttributeShortfall[] = [];
  for (const gem of metrics.gemRequirements ?? []) {
    for (const attribute of ATTRIBUTES) {
      const required = Number(gem[attribute] ?? 0);
      if (required > have[attribute]) {
        shortfalls.push({
          gem: gem.name,
          slot: gem.slot,
          level: gem.level,
          attribute,
          required,
          have: have[attribute],
        });
      }
    }
  }
  return shortfalls;
}

/** One shortfall as the failure text a reader can act on. */
export function formatAttributeShortfall(shortfall: AttributeShortfall): string {
  return (
    `${shortfall.slot}: ${shortfall.gem} (level ${shortfall.level}) needs ` +
    `${shortfall.required} ${shortfall.attribute.toUpperCase()}, ` +
    `the character has ${shortfall.have}`
  );
}
