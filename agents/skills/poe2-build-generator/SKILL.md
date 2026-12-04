---
name: poe2-build-generator
description: Draft and verify Path of Exile 2 builds for the explicitly supported ExileFoundry scope (game 0.5.0, PoB2 v0.23.1, eight supported classes). Use PoB2 as the numerical measurement oracle; never invent metrics or claim unsupported mechanics, patch compatibility, gameplay quality, or item availability.
---

# PoE 2 Build Generator

## Reset v2 — current PoE 2 delivery policy (2026-12-04)

This section supersedes conflicting PoE 2 phased delivery and broad calibration requirements below; existing PoE 1 calibrated gates, completed work, and release safeguards remain unchanged.

- KISS: reuse existing shared UI, game adapters, extractors, workflows, schemas and validators. Implement the smallest complete slice tied to its issue. Do not create a separate skill-document validator or speculative framework.
- Pin PoE 2 to 0.5.0 / PoB2 v0.23.1 until explicit new patch approval and validation. Spark is a local development fixture, never automatically promoted.
- Use meaningful major checkpoints and transition instructions, stable IDs, exact PoB inputs/measurements, realistic level, gear, gem/support, attributes, Spirit, tree connectivity, ordinary/ascendancy/weapon-set/quest points and respec evidence. Critical unknowns block production. No invented metrics or availability. Broad threshold calibration and comparative route experiments are deferred (#68); do not weaken existing hard verification, signing or publication gates.
- One independent guide review with GO/FIX/STOP; fix material findings and recheck affected evidence, not repetitive review cycles. Keep rating policy and editorial ratings separate from measured facts.
- Use only source-specific permitted assets; retain licensing gate and provenance. No game resource extraction or competitor scraping.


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

## Current repository capabilities and limits

- Read `PLAN.md`, `PLAN-BUILDS.md` §4.1 and
  `docs/poe2/pob2-feasibility.md` before working.
- Author candidates under `src/poe2/builds/seeds/` using
  `src/poe2/builds/schema/build.schema.json`. The schema accepts only PoE 2
  **0.5.0**; schema validity is not proof that a candidate is playable.
- `node scripts/poe2/builds/validate.mjs <seed.json>` checks seed shape and
  implemented invariants. `npm run poe2:builds:build` compiles deterministic
  artifacts; `npm run poe2:builds:drafts` compiles draft artifacts. These do
  not establish that a tree is fully legal or ready to publish.
- `npm run poe2:builds:patch-facts` records pinned PoB2 data facts.
  `npm run builds:verify:poe2` runs available PoB2 measurements for authored
  verification inputs. These do not establish calibrated gate thresholds,
  campaign availability or gameplay quality.
- Synthetic must-pass/must-fail fixtures validate gate wiring only. No
  accepted PoE 2 real-build calibration lifecycle exists yet; do not describe
  fixture results or reported gate passes as calibrated.
- The standalone `node scripts/poe2/tree/validate.mjs <source.json>
  <allocation.json>` checks pinned source structure, allocation connectivity
  and ascendancy membership only. It does not check point budgets, respec,
  weapon-set allocation, progression legality or optimality. Do not describe
  it as complete tree validation.
- `scripts/poe2/tree/progression.mjs` exports a separate bounded
  `validateProgression` helper. Given a validated tree view, it checks authored
  checkpoint topology, weapon-set node assignments and explicitly reviewed
  removals. It does not establish point budgets, live respec legality,
  progression legality or optimality.
- `npm run builds:check:poe2` performs a read-only PoB2 code/report round-trip
  check against the current seed, verification input and report. It checks
  stored measurements and identities; it does not calibrate gates or make a
  draft publishable. The compiler also requires reports to bind the exact raw
  verification-input hash.
- Do not imply PoE 2 signing or public PoB publication is available. Those
  lifecycle operations have not been implemented. Never use PoE 1 counterparts
  as fallbacks; existing commands do not promote an uncalibrated candidate to
  verified publication.
- Keep evidence explicitly scoped. PoB2 measurements do not establish
  quest/vendor availability, stage-obtainable gear, drops, live-client
  behavior or gameplay quality. Do not invent numerical claims, thresholds
  or evidence.
- Keep gate validation, deterministic checkpoint grade and editorial gameplay
  ratings separate. Follow `docs/RATINGS.md`; ratings require their own
  evidence and human review.
- Reject unsupported PoE 1 fields and data. Never reuse PoE 1 gates, trees,
  patch facts or artifacts as a PoE 2 fallback.
- Until issues #66, #67, #68 and #69 implement and accept the missing lifecycle
  pieces, candidates remain unverified drafts. Passing available schema,
  compile or measurement steps alone is insufficient for publication.

## Asset identifiers and artwork

- Build generation and PoB verification must work independently of artwork.
  Do not add artwork as a prerequisite or make PoB fail because artwork is
  missing.
- When referring to a catalogued asset, use its canonical game-qualified
  identity (`poe2:<id>`), obtained from the current asset registry. Never infer
  an ID from a display name, numeric ID, filename, URL or another game's
  registry. For APIs that take separate fields, pass `game: 'poe2'` and the
  canonical registry `id` separately; use
  `src/core/assets/types.ts`'s `qualifyAssetId` and `parseQualifiedAssetId`
  when converting the qualified form.
- Validate registry-shaped data with
  `src/core/assets/asset-registry.schema.json` and the semantic
  `validateRegistry` API. For explicit inventory/reference checks, use
  `validateAssetReport` and `reportHasCriticalFindings` from
  `src/core/assets/report.ts`. Reject unknown, invalid or cross-game entities
  and any critical report finding; `MISSING_ARTWORK` alone is noncritical.
- Do not invent asset paths, URLs, catalog entries or provenance, and do not
  download, extract, cache or generate artwork. Use only already available
  registry/report inputs and synthetic fixtures where needed. Asset data must
  never alter build generation or measurements.
