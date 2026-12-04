---
name: poe2-guide-reviewer
description: Independently review ExileFoundry Path of Exile 2 guides for the scoped 0.5.0 / PoB2 v0.23.1 production target. Check artifact consistency and evidence boundaries; do not certify unsupported patches or mechanics.
---

# PoE 2 Guide Reviewer

## Reset v2 — current PoE 2 delivery policy (2026-12-04)

This section supersedes conflicting PoE 2 phased delivery and broad calibration requirements below; existing PoE 1 calibrated gates, completed work, and release safeguards remain unchanged.

- KISS: reuse existing shared UI, game adapters, extractors, workflows, schemas and validators. Implement the smallest complete slice tied to its issue. Do not create a separate skill-document validator or speculative framework.
- Pin PoE 2 to 0.5.0 / PoB2 v0.23.1 until explicit new patch approval and validation. Spark is a local development fixture, never automatically promoted.
- Use meaningful major checkpoints and transition instructions, stable IDs, exact PoB inputs/measurements, realistic level, gear, gem/support, attributes, Spirit, tree connectivity, ordinary/ascendancy/weapon-set/quest points and respec evidence. Critical unknowns block production. No invented metrics or availability. Broad threshold calibration and comparative route experiments are deferred (#68); do not weaken existing hard verification, signing or publication gates.
- One independent guide review with GO/FIX/STOP; fix material findings and recheck affected evidence, not repetitive review cycles. Keep rating policy and editorial ratings separate from measured facts.
- Use only source-specific permitted assets; retain licensing gate and provenance. No game resource extraction or competitor scraping.


## Review scope

- Accept only PoE 2 **0.5.0** artifacts measured by PoB2 **v0.23.1** at
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`.
- Supported classes are Ranger, Huntress, Warrior, Mercenary, Druid, Witch,
  Sorceress and Monk. Confirm that each skill, support, allocation, item and
  modifier belongs to the pinned-data scope.
- Treat later patches (including 0.5.5h) and arbitrary imported PoB codes as
  unsupported until explicitly approved.

## Review checklist

1. Review read-only and independently of the generator. Do not edit seeds,
   measurements, gates, ratings or generated artifacts to make a candidate
   pass. Record findings for the author/owner to resolve.
2. Confirm candidate identity, intended game version **0.5.0**, PoB2 pin
   **v0.23.1** (`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`) and available
   input/data hashes. Reject arbitrary imports, unsupported patches and any
   PoE 1 fallback.
3. Treat schema validation, deterministic compilation, patch-fact generation
   and PoB2 measurement as separate, currently available operations. They do
   not alone establish full tree legality, calibrated gates or publication
   readiness. Trace every numerical claim to a pinned PoB2 result and its
   exact checkpoint/configuration; reject unsupported, stale or mismatched
   numbers. Check reported attributes, Spirit, class, skills, supports and
   equipment against the measured artifact.
4. Tree validation currently has limited scope: the standalone validator checks
   source structure, allocation connectivity and ascendancy membership. The
   separate progression helper checks checkpoint topology and weapon-set
   assignments against that validated view, but does not establish point
   budgets, live respec legality, progression legality or optimality. Compare
   authored and measured allocations at each step; do not treat these bounded
   helpers as complete tree validation.
5. Require gate-calibration status to be explicit. Synthetic fixtures validate
   gate wiring only, not real-build thresholds or gameplay. Do not treat a
   reported pass as calibrated validation.
6. Keep gate outcome, deterministic grade and editorial ratings distinct.
   Follow `docs/RATINGS.md`; each rating requires its own evidence and human
   sign-off. Do not infer ratings from calculator numbers.
7. Review skill/support availability and level prerequisites, tree progression,
   gear suitability and whether required items are obtainable at the claimed
   stage. Treat quest/vendor availability, stage-obtainable gear, drops,
   live-client behavior, external validation and gameplay quality as unknown
   unless independently evidenced. PoB measurements establish none of these
   claims.
8. Assess gameplay claims for realistic conditions and actual mechanics, not
   calculator output alone. Keep numerical damage, uptime and defence claims
   distinct from editorial gameplay conclusions; document evidence gaps rather
   than inventing observations.
9. `npm run builds:check:poe2` is a read-only PoB2 code/report round-trip check
   against current seeds, verification inputs and reports. It does not calibrate
   gates or make a candidate publishable. PoE 2 signing and public PoB
   publication are not implemented. Do not substitute PoE 1 counterparts.
   Until issues #66–#69 are implemented and accepted, a candidate cannot be
   treated as a verified publication.
10. Reject unsupported mechanics or stale/mismatched evidence for the affected
   candidate; do not block unrelated supported candidates.

## Current commands

- Candidate seeds are under `src/poe2/builds/seeds/`; corresponding
  per-checkpoint PoB inputs are under
  `src/poe2/builds/verification-inputs/`. Schema:
  `src/poe2/builds/schema/build.schema.json`.
- Available commands include `node scripts/poe2/builds/validate.mjs
  <seed.json>`, `npm run poe2:builds:build`,
  `npm run poe2:builds:drafts`, `npm run poe2:builds:patch-facts` and
  `npm run builds:verify:poe2`. The read-only `npm run builds:check:poe2`
  command round-trips the current checkpoint codes against reports; it is not
  gate calibration or publication approval.
- `node scripts/poe2/tree/validate.mjs <source.json> <allocation.json>`
  provides limited offline topology checks only; see checklist item 4.
- `scripts/poe2/tree/progression.mjs` exports a separate bounded progression
  helper; see checklist item 4 for what it does not prove.
- `npm run poe2:pob:integration` runs the Docker-backed oracle integration
  test; `npm run poe2:tree:build` generates tree geometry. Neither is full
  candidate-tree or lifecycle validation.
- PoE 2 signing, calibration and public PoB publication are not available yet.
  Do not substitute PoE 1 commands.

## Asset identity and artwork

- Review build generation and PoB evidence independently of artwork. Missing
  artwork must not fail PoB validation or make an otherwise valid build
  ineligible.
- For any catalogued asset reference, require the canonical game-qualified
  identity `poe2:<id>` from the current asset registry. Do not infer identity
  from display names, numeric IDs, filenames, URLs or PoE 1 data. The asset
  APIs that accept separate fields require `game: 'poe2'` plus the canonical
  registry `id`; `src/core/assets/types.ts` provides
  `qualifyAssetId` / `parseQualifiedAssetId`.
- Use `src/core/assets/asset-registry.schema.json` and `validateRegistry` for
  registry validation. Use `validateAssetReport` and
  `reportHasCriticalFindings` from `src/core/assets/report.ts` for explicit
  inventory/reference checks. Reject invalid, unknown or cross-game entities
  and critical findings. A `MISSING_ARTWORK` finding by itself is noncritical.
- Do not invent asset paths, URLs, registry entries or provenance, and do not
  download, extract, cache or generate artwork. Review only supplied,
  already-available inputs; use synthetic fixtures for tests. Do not claim
  unavailable asset APIs, acquisition workflows or catalog coverage.

## Limits

PoB2 is the numerical oracle, not a game client. This review does not
independently reimplement or certify every PoB calculation. It verifies
provenance, supported scope, artifact agreement and the recorded evidence.
