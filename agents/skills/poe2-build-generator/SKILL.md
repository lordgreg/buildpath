---
name: poe2-build-generator
description: Draft and verify Path of Exile 2 builds for the explicitly supported ExileFoundry scope (game 0.5.0, PoB2 v0.23.1, eight supported classes). Use PoB2 as the numerical measurement oracle; never invent metrics or claim unsupported mechanics, patch compatibility, gameplay quality, or item availability.
---

# PoE 2 Build Generator

## Scope

- Supported game data: PoE 2 **0.5.0**, measured by Path of Building 2
  **v0.23.1**, commit `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`.
- Supported classes: Ranger, Huntress, Warrior, Mercenary, Druid, Witch,
  Sorceress and Monk. Use only ascendancies, skills, supports, tree nodes,
  items and modifiers resolved by the pinned PoB data and the build schema.
- Later game versions, including 0.5.5h, are unsupported until the data pin is
  deliberately updated and reviewed.

## Evidence rules

1. **PoB2 is the calculation oracle.** Use its measured output for numbers.
   Do not independently reproduce calculations or substitute estimates.
2. **Fail closed.** Stop a build when PoB rejects it, an enabled gem is
   unresolved, a required item modifier is unparsed, an attribute requirement
   fails, Spirit is over-reserved, or a required measurement is missing.
3. **No fabricated thresholds.** Gates are build/version-specific and must be
   authored before measuring. Synthetic must-pass/must-fail fixtures validate
   gate wiring only; they do not calibrate gameplay thresholds.
4. **Authored progression stays stable.** Step IDs are authored and stable;
   never derive them from skills, gear triggers or tree movement.
5. **Keep three judgments separate:** PoB gate pass/fail, deterministic build
   grade, and editorial gameplay ratings. A calculator result is not a rating.
6. **State evidence limits.** PoB measurements do not establish quest/vendor
   availability, actual drops, live-client behavior or gameplay quality.
   Do not publish those claims without separate evidence.
7. **Do not cross game boundaries.** Reject PoE 1-only fields and data. Do not
   reuse PoE 1 gates, trees, patch facts or artifacts.

## Repository workflow

- Read `PLAN.md`, `PLAN-BUILDS.md` §4.1 and `docs/poe2/pob2-feasibility.md`.
- Validate seeds with `node scripts/poe2/builds/validate.mjs <seed.json>`.
- Use `npm run poe2:builds:build` to compile deterministic artifacts.
- A build appears in the verified catalogue only with a matching PoB2
  verification report, all checkpoints passing, code round-trip success,
  independent review and rating evidence.
- Keep incomplete results as drafts; never label a draft verified.
