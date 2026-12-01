# BuildPath

Verified Path of Exile 1 build guides, with the loot filter as one output.

Every verified guide starts from a build seed, is measured by Path of Building
at its declared checkpoints, publishes the PoB code and gate report, and
generates the filter from the same object. No account; everything is static
and local.

**Available now: PoE 1 only.** The measurements in verified guides are
machine-derived and reproducible. Editorial gameplay ratings are published
separately. A build is a seed plus a pinned Path of Building measurement, a
calibrated gate report, one endgame tree pruned into each leveling step, a
published PoB code and the filter generated from the same object. The guide
renders the gear as an inventory sheet, pins required jewels to their tree
sockets, and measures endgame Eldritch implicits. A gem the character cannot
equip fails the build; known shortfalls are listed, rather than waived, in
`src/builds/config/gem-attribute-exceptions.yaml`, and that register can only
shrink. The current game data is the 3.30 export; real meta capture is
blocked by poe.ninja's closed builds API.

## Path of Exile 2 roadmap

PoE 2 support is approved but not available. Filters will come first on the
same static site, with a shared core and game-specific validation and data.
Unsupported PoE 2 rules will not be emitted or replaced with PoE 1 rules.
The site stays account-free, with no client runtime network calls or GGG API
automation.

Verified PoE 2 guides require their own reproducible measurements, passing
gates and a build code that the pinned verifier can read back. If the
[PoB2 feasibility check](https://github.com/lordgreg/buildpath/issues/50) is
a NO-GO, only verified PoE 2 guides are blocked.

Existing PoE 1 links, full-build and rules-only codes, saved builds, My rules
and folder sync will keep working. Filter names and filter contents will not
change for the same PoE 1 inputs. See the
[approved architecture decision](./PLAN.md#11-multi-game-architecture-decision).

## Build data, gates and ratings

Three separate systems sit behind every published guide. They answer different
questions and are never interchangeable:

- **PoB checkpoint validation** — the pinned Path of Building oracle measures
  each checkpoint against the floors in `scripts/builds/gates.yaml`, and
  `src/generated/builds/calibration.json` records the must-pass and must-fail
  evidence for those floors. A pass proves the floor was met; it does not prove
  the build is strong, tanky or recommended.
- **Deterministic checkpoint grade** — the generator scores the plan itself
  (damage, survivability, progression, gear accessibility, playability and tree
  efficiency) from the gate results. It is an authoring and review artefact, not
  a published gameplay rating.
- **Editorial gameplay ratings** — five independent 1–10 scores reviewed against
  [docs/RATINGS.md](./docs/RATINGS.md): tankiness, single target, map clear, cost
  (10 = cheapest) and campaign leveling (null when unassessed). The four endgame
  axes derive the `C/B/A/S/S+` medal; campaign leveling is rated separately and
  never enters the medal.

No rating is computed from gate metrics, DPS, EHP or checkpoint count, and no
gate or grade moves because a rating moved. A rating is backed by its own
`ratingEvidence` record: status (`VERIFIED`, `REVIEWED`, `ESTIMATED` or
`UNMEASURED`), confidence, rationale, evidence, limitations and sign-off. A
number without a record stays visible as a provisional `UNMEASURED` legacy
score, and a 9 or 10 additionally needs dimension-specific evidence, a
same-stage comparator and a named human sign-off.

**Canonical catalogue:** `src/generated/builds/index.json` filtered to
`status: "verified"`. Count published builds there rather than from prose.

## Features

- Verified build guides: a gate report for each measured checkpoint, the PoB
  code the gate measured, and a filter generated from the same build
- The verified catalogue is `src/generated/builds/index.json` filtered to
  `status: "verified"`; that index, not a prose count, is the canonical source
  and size. Each entry's prose is compiled from placeholders against a facts
  hash, and its sign-off state is published (flagship summaries are signed;
  breadth summaries may be `auto-breadth`)
- Arc, Arc totem, spectre, chaos DoT, Righteous Fire, golem and Flicker Strike
  options alongside the original minion, bow and melee builds
- Five independent 1–10 editorial ratings — tankiness, single target, map clear,
  cost and campaign leveling (null when unassessed). The C/B/A/S/S+ medal is
  derived from the four endgame axes only; campaign leveling is separate and
  never moves it
- Per-axis rating evidence: status, confidence, rationale, evidence, limitations,
  comparator and sign-off, published in `ratingEvidence`; a score without a
  record stays provisional, and a 9 or 10 needs a named human sign-off
  ([docs/RATINGS.md](./docs/RATINGS.md))
- Dad builds use a reviewed lower-damage gate profile with the defensive gates
  unchanged, and the page says so
- Gear drawn as an inventory sheet: weapon and offhand on the sides, armour,
  rings, belt, boots and five flasks in their game positions, with mods shown
  inline and faint slot glyphs behind empty space
- Required jewels are pinned to their passive-tree sockets; click a jewel to
  zoom to and pulse its socket
- Endgame armour carries measured Eldritch Ember and Ichor implicits
- The full ascendancy graph with every node, lab timing and effect lines under
  it, a pantheon wheel, a separate bandit section, and weighted pros/cons on
  every build
- Catalogue chips that describe the build: SSF, playstyle, measured HC-ready,
  and a defining trait instead of the same six checkpoint dots
- Compact Metric / Measured / Gate tables with the actual checkpoint thresholds
- Gem tooltips explain what each gem does and whether 20% quality is worth it
- A Filter section that opens the build-specific builder at the right phase
- One-click build link through pobb.in for the selected step, with Gear, Gems
  and the passive tree at that step; the canonical maps-red code is still kept
- A release step that publishes the measured code to pobb.in and commits the
  link map; the copy button remains for desktop PoB
- Generated 16:9 build header art
- Gates calibrated in both directions; the committed
  `src/generated/builds/calibration.json` is the canonical must-pass and
  must-fail report
- Patch-fact hashes delist every build when the pinned tree or gem data moves;
  the league's first 72 hours publish nothing
- Per-phase, build-specific filters at every strictness, generated from the
  same build JSON
- Bounded repair: a failing step may swap one tree node, with a published
  `nodeDelta` and the seed tree kept in the data
- Lab timing is explicit: normal ~33, cruel ~55, merciless ~68, eternal ~75
- One shared header across the filter builder, builds, simulator, audit and
  changelog
- The landing page is the build catalogue; the filter builder is one nav click
  away at `filter.html`, and old `index.html#<state>` links forward to it
- `npm run builds:sign -- --build <id> --section summary --by "name"` signs a
  guide section; the compiler resolves it and records the facts hash
- Four independent modes: by family, by ascendancy, by meta build, or from scratch
- Per-league meta snapshots, skills grouped by family or by seed weight
- Soft / Strict / Uber (hidden in From Scratch mode)
- Filter preview, download, copy and share codes
- Randomized loot simulator with Ctrl+V item capture, hover tooltips and click alerts
- Copy/import full-build and rules-only share codes
- The exact filter being edited is shown in the builder and the loot simulator
- Locked preset, My rules with templates, quick chips, conflict warnings and an item test box
- Templates marked “In preset” when the current phase and strictness already cover them
- From Scratch mode with hidden-all or shown-all start
- Eight filter themes; Rarity is the base and the rest only recolour it, from High contrast and Muted to Catppuccin, Dracula, Nord, Solarized Dark and Tokyo Night
- Live loot preview in the builder that restyles as you change theme, phase or strictness; click it to open the full simulator
- Build-specific base exclusions, e.g. Necromancer hides Cloth Belt and shows only Leather Belt, and Caster hides Iron Ring
- Always shown: quest items, Labyrinth treasure keys and veiled items
- Every rare jewel base at every strictness, with the label sized by item level; cluster jewels at every rarity and one abyss jewel per family; unique maps above the tier cutoff
- Saved builds with Update; one global strictness
- Economy-aware currency, divination and unique tiers refreshed daily
- Mirror of Kalandra and Divine Orb get dedicated high-contrast labels; the rest of tier 1 stays calmer
- Eldritch Embers and Ichors always show, with orange and cyan minimap diamonds
- Tier 16 maps keep the largest label and a red star; rare tier 16 and Nightmare maps add a red beam
- Chromium folder writing with OS-aware path hints, a read/write check and `.bak` backups
- Brave users get the `brave://flags/#file-system-access-api` step directly in the panel
- Stable file name and version/preset hash in the header, e.g.
  `buildpath-minion-leveling-soft.filter`; names are optional and derived
  from the selection when empty
- A connected filter is rewritten automatically only when a stored snapshot
  proves it is the same build and the file is untouched; otherwise the panel
  asks you to check and save
- Generated client-side; no account and no network calls

**Changelog:** [CHANGELOG.md](./CHANGELOG.md) or the
[in-site changelog](https://lordgreg.github.io/buildpath/changelog.html).

**Live builds:** https://lordgreg.github.io/buildpath/
**Filter builder:** https://lordgreg.github.io/buildpath/filter.html
**Loot simulator:** https://lordgreg.github.io/buildpath/demo.html
**Behaviour audit:** https://lordgreg.github.io/buildpath/tests.html

## Folder writing browser support

- Chrome, Chromium and Edge: supported.
- Brave: disabled by default. Open `brave://flags/#file-system-access-api`, set
  **File System Access API** to **Enabled**, relaunch Brave, then reload.
- Firefox and Safari: download only; no folder picker.

## Development

```bash
npm install
npm run dev      # http://localhost:5173/buildpath/
npm test
npm run build
```

Build data needs the pinned Path of Building checkout at `.cache/pob/src`,
LuaJIT and `lua-utf8` (the same setup `validate-builds.yml` uses):

```bash
npm run builds:build       # YAML seeds -> committed JSON
npm run builds:calibrate   # must-pass + must-fail gate calibration
npm run builds:verify      # prove every seed against the PoB oracle
npm run builds:check       # load every published PoB code in PoB
```

## Refresh presets and base data

```bash
npm run presets:build   # YAML -> src/generated/presets.json, schema-validated
npm run extract:repoe
# override the pinned export commit
REPOE_REF=<commit> npm run extract:repoe
```

Writes `src/core/data/base-types.json` from the maintained
[RePoE export](https://repoe-fork.github.io/) published by `repoe-fork`, pinned
to one commit of `repoe-fork/repoe-fork.github.io`, plus
`known-base-types.json` (every name valid in a `BaseType` condition) and
`known-classes.json`. Only item classes the filter language knows are admitted.
Items missing from the export can be added to `base-types-extra.json` after
checking them against a working filter. All generated files are committed so
builds never depend on the network.

## Layout

```
src/core/                  framework-free, no React imports
  archetypes/              types, validator, curated matrix
  filter/                  rule model, presets, emit, parser, generator
  preview/                 rule matcher and sample items
  audit/                   behaviour audit catalog + report
  data/                    base types, class registry, economy accessor
  rules/                   custom rules, keys, templates, coverage, share codes
  share/                   build-code encode and decode
  demo/                    pasted-item parser
  builds/                  build types, gates, repair, calibration evidence
  generated/               compiled presets + raw economy snapshot (committed)
src/builds/                 reviewed build seeds + gear/checkpoint/calibration YAML
src/meta/                  accessors over the compiled presets and builds
src/presets/               YAML sources and JSON schemas
src/ui/                    wizard, build pages, loot simulator, audit page
  download.ts              download and clipboard helpers
src/sync/                  folder picker, directory handles, write snapshots
src/changelog.ts           release and commit data for the site
scripts/                   preset compiler, data extractors, build pipeline
```

Seven Vite entries: `index.html` (build catalogue), `filter.html` (builder),
`builds.html` (catalogue alias), `build.html` (guide), `demo.html` (loot
simulator), `changelog.html` (release history) and `tests.html` (behaviour
audit). The old `index.html#<state>` builder links are forwarded to
`filter.html`.

See [PLAN.md](./PLAN.md) for the design and constraints.

## Signing guide prose

Each section in `src/builds/<id>.yaml` can carry a sign-off:

```yaml
guide:
  summary:
    signed: { by: "your name", at: "2026-11-26T00:00:00Z" }
```

The easy way is the helper:

```bash
npm run builds:sign -- --build summon-skeletons-necromancer --section summary --by "your name"
npm run builds:build
```

`builds:build` resolves the placeholders, recomputes the facts hash and marks
the section `signed`. If a declared fact moves later, the section becomes
`stale` and the build is delisted until it is reviewed and signed again. A
non-flagship breadth build may publish with an unsigned `auto-breadth` summary;
flagships require a signed summary.

## Release workflow

1. Bump `package.json`.
2. Add the release to `src/changelog.ts` and `CHANGELOG.md`; a test keeps the two
   in step from 0.20.0 onwards.
3. Commit, then tag `v<version>` (annotated) and push both with
   `git push origin master --follow-tags`.
4. The release workflow creates the GitHub Release from the matching
   `CHANGELOG.md` section; the deploy workflow publishes the site.

## Legal

This product isn't affiliated with or endorsed by Grinding Gear Games in any
way. Base item data from RePoE. Economy data, when shown, from poe.ninja.
