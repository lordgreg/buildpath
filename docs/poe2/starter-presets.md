# PoE 2 starter preset source

These files are initial source data for the PoE 2 preset pipeline. They are
deliberately separate from the PoE 1 preset files and compile only through the
standalone PoE 2 command below; neither the application nor PoE 1 compiler
imports them.

## Supported selections

- Families: Spear & Shield, Crossbow, and Wand & Focus.
- Ascendancy profiles: Amazon (Huntress), Witchhunter (Mercenary), and
  Stormweaver (Sorceress).
- Neutral option: From Scratch, represented separately from a gear family or
  ascendancy profile.
- Phases: Leveling and Endgame.
- Strictness: Soft, Strict, and Uber.
- Selection focus uses only exact item-class spellings recorded as parser
  accepted for target build `26744644`: `Spears`, `Bucklers`, `Shields`,
  `Crossbows`, `Wands`, `Foci`, `Stackable Currency`, `Uncut Skill Gems`,
  `Uncut Support Gems`, `Uncut Spirit Gems`, `Augment`, `Waystones`, and
  `Quest Items`. Exact base names are limited to `Gold`, `Divine Orb`,
  `Exalted Orb`, and `Orb of Transmutation`.

The classes and bases above are parser-accepted, but only `Waystones` and
`Gold` have recorded positive matching observations. Do not treat parser
acceptance as proof of matching, droppability, or equivalence between the
target client and the paired RePoE export. The complete observations and
provenance are in [the registry review](registry.md).

## Safety and policy

All visible data in the starter policies is a prioritization, not a basis for
hiding. Unlisted and unknown items remain visible through a generic Show
fallback. Soft/Strict/Uber and Leveling/Endgame change presentation priority
only; they do not add unverified thresholds or hide rules. Currency, gems,
socketables, Waystones, quest items, and selected gear stay visible across all
settings. Meta is disabled (`meta: null`) because no PoE 2 snapshots exist.

The family labels describe item-class focus only. They do not claim a specific
skill, mod roll, or measured build performance.

## Standalone compilation

With dependencies installed, run:

```sh
node scripts/build-poe2-presets.mjs
node --test scripts/build-poe2-presets.test.mjs
```

The compiler validates the authored YAML against `schema.json`, checks family
references and each condition's exact class/base spelling against the reviewed
PoE 2 filter registry, then writes deterministic
`src/generated/poe2/presets.json`. It has no network access and reads no raw
RePoE data or site modules.

`npm test` runs `presets:build:poe2` and the Node tests in
`scripts/build-poe2-presets.test.mjs`; the tests recompile the actual YAML and
assert the result is byte-identical to the committed artifact. The command is
deliberately not part of `npm run build` and is not consumed by the
application compiler until the #58 game-selectable emit path exists.

## Ascendancy evidence boundary

The three named profiles are cross-checked against the current
[community ascendancy reference](https://www.poe2wiki.net/wiki/Ascendancy_class)
and the pinned PoE 2 source snapshot. RePoE's `characters` table contains the
parent character classes Huntress, Mercenary, and Sorceress; that source does
**not** establish that the corresponding ascendancies are available in the
target client. Availability on Steam build `26744644` remains unverified, so
these profiles are descriptive beta candidates, not a target-client support
claim. From Scratch has no character-class requirement.

The paired source reference is RePoE PoE 2 export `0.5.5.10`, commit
`4eb0262760c83dde068921479bfa689bb9d576cd`. The target reference is Steam build
`26744644` / client tag `0.5.5h`; the pairing is not proven release
equivalence. See [source feasibility](game-data-sources.md) and
[filter syntax evidence](filter-syntax.md).

## Integration boundary

This source intentionally does not define a broad class registry, invent item
bases, or establish new filter capabilities. Add only concrete names after
recording a target-client probe. Adapter and filter integration/behavior tests
are separate follow-up work; these files alone do not enable PoE 2 filter
delivery.
