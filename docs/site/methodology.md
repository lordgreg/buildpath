# Build methodology

ExileFoundry treats a **build** as the single source of truth. The guide page, the published Path of Building code, and the build-specific loot filter are all generated from the same compiled build object.

## From seed to published guide

1. **Curated build seed** — authors define a build in YAML under [`src/builds/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds), specifying the skill setup, passive tree, gear profile overrides, and ordered step plan.
2. **Gear synthesis** — rather than hand-writing arbitrary items per build, checkpoint gear is synthesised from reviewed budget profiles (`starting`, `early`, `ssf-start`, `ssf-week1`, `trade`) in [`src/builds/gear/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds/gear). Unknown mod identifiers fail the build.
3. **Pinned PoB measurement** — the headless Path of Building oracle evaluates each measured checkpoint under an **honest-config whitelist**: only self-applied buffs, declared flask uptime, charges the build generates itself, and enemy debuffs the build applies directly.
4. **Bounded tree repair** — if a step fails a gate, the pipeline may apply a bounded repair (swapping one tree node), publishing the `nodeDelta` while keeping the original seed tree in the data.
5. **Prose compilation and sign-off** — guide prose uses placeholders resolved against a facts hash so every displayed number is machine-derived. Flagship summaries require human sign-off (`builds:sign`); if a measured fact moves later, the summary becomes `stale` and the build is delisted until re-signed. Non-flagship breadth builds may publish with an `auto-breadth` summary.

## Three separate systems

ExileFoundry separates machine validation, plan grading, and editorial gameplay ratings. They answer different questions and never override one another:

| System | Question answered | Produced by |
|---|---|---|
| **PoB checkpoint validation** | Does the build meet the published life, EHP, max physical hit, DPS, and resistance floors at each checkpoint? | Pinned PoB oracle against [`scripts/builds/gates.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/scripts/builds/gates.yaml) |
| **Deterministic checkpoint grade** | Is the build plan structurally valid and ready at this checkpoint (damage, survivability, progression, gear accessibility, playability, tree efficiency)? | Build compiler from gate results (authoring and review artefact only) |
| **Editorial gameplay ratings** | How does the build actually play compared to other published builds? | Human editorial review under [Build ratings](./ratings.html) |

No rating is computed from DPS, EHP, or gate pass counts, and changing an editorial rating never alters a gate result or checkpoint grade.

## Checkpoint gates and profiles

Gate thresholds live in [`scripts/builds/gates.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/scripts/builds/gates.yaml) across six progression bands:

- `until-12` (`starting` 3-link budget)
- `until-28` (`early` 4-link budget)
- `until-68` (`ssf-start` 5-link budget)
- `maps-early` (`ssf-start` 5-link budget)
- `maps-red` (`ssf-week1` 6-link budget)
- `pinnacle` (`trade` 6-link budget)

Every enabled gem at a step must also satisfy its Str, Dex, and Int requirements; any unwaived shortfall fails the build, and [`src/builds/config/gem-attribute-exceptions.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/src/builds/config/gem-attribute-exceptions.yaml) can only shrink.

A `dad` gate profile lowers only the damage floor while keeping all defensive gates intact, and any build using it is clearly labelled on its guide page.

## Pinned data and league snapshots

Guides are measured against the Path of Exile 3.30 data export and its matching pinned Path of Building release. League meta snapshots are captured by hand with `meta:add`, because poe.ninja's builds API is closed to third parties; economy tiers are compiled from poe.ninja's public economy endpoints at build time.

## Steps, ratings, and derived loot filters

Guides use three roots (**Leveling**, **Maps**, **Endgame**) with authored sub-steps; see [Steps](./steps.html) for the full model. One endgame passive tree is pruned down into each leveling step rather than maintaining disconnected trees.

Each published build also carries five 1–10 editorial ratings (`tankiness`, `singleTarget`, `clear`, `cost`, and nullable `leveling`) with `ratingEvidence` status (`VERIFIED`, `REVIEWED`, `ESTIMATED`, or `UNMEASURED`).

The loot filter is derived from the same compiled build object: its `SlotSpec` definitions override generic family or ascendancy rules and feed into the shared filter resolver and emitter.

## What a pass proves — and what it does not

- **Proves:**
  - Under the pinned PoB version, synthesised gear budget, and honest configuration, the build met every published defensive, damage, and gem-attribute floor at its measured checkpoints.
  - Its published Path of Building code loads back into the oracle with matching passive, gear, and gem counts.
- **Does not prove:**
  - That the build is meta-optimal, smooth to play, cheap in a given trade economy, or immune to mechanical mistakes.
  - Consult the editorial ratings and [Build ratings](./ratings.html) for playability assessments.

## Further reading

- [Validation and evidence](./validation.html) — calibration, no-flask checks, patch-fact delisting, and read-back verification.
- [Build ratings](./ratings.html) — the five editorial axes, evidence records, and `C/B/A/S/S+` medal rules.
- [Steps](./steps.html) — roots, sub-steps, triggers, and tree routing.
- [Build review](./build-review.html) — the full audit and review checklist.
