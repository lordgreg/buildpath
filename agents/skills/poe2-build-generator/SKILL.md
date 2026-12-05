---
name: poe2-build-generator
description: Generate practical progression guides using PoB measurements and bounded comparative optimization; no performance gates.
---


## Build Generation v3 — binding policy (2026-12-05)

Applies to PoE1 and PoE2. This owner-approved policy supersedes every conflicting GATE, calibrated floor, gate grade, GO/FIX/STOP review and publication requirement in earlier sections and historical plans.

- Measure to improve, not to block. Remove performance/progression GATEs and gate-derived scores from active generation, review, compilation and UI. Preserve historical evidence; migrate existing guide advice into prioritized "What to work on next" recommendations.
- PoB/PoB2 measure actual configurations and compare promising alternative passive routes, supports and equipment at comparable levels, budgets and settings. Select based on intended playstyle, damage (appropriate DPS/DoT/minion metric), life and relevant defenses, cost and usability. Bound experiments to useful alternatives; no exhaustive optimization or mandatory numeric floors.
- Each meaningful step explains next allocations, skill/support upgrades, attributes, gear priorities, resistances and ascendancy trials. Recommendations are not prerequisites for advancing. Explain actual equip/use prerequisites separately.
- Retain technical correctness: valid codes, legal connected allocations and point budgets, compatible skills/supports, actual requirements, Spirit/reservation, exact evidence binding, game/patch isolation and honest measurements. Correct demonstrably impossible configurations; mark unknown acquisition facts and offer alternatives. Never fabricate evidence.
- Review independently once: prioritized concrete correctness findings, optimization suggestions, practical progression and editorial ratings with evidence and uncertainty. No blanket GO/FIX/STOP based on performance or incomplete acquisition research. Fix material errors and remeasure affected configurations.
- Development and human acceptance may proceed with explicitly labeled uncertainty. Preserve draft isolation, explicit owner publication authorization, licensing, patch pinning and artifact integrity; do not silently publish existing drafts. Publication is not conditional on arbitrary performance floors or exhaustive evidence of every acquisition detail.
- PoE2 remains 0.5.0 / PoB2 v0.23.1. Preserve Spark Chronomancer and #257 catalogue, major notable per two-point award where legal, accepted UI and viewport behavior.
- Migration must cover both games' schemas, compiler/verification, scoring, skills, generated data, UI and tests. Do not merely rename gates or add a replacement certification framework. Keep compatibility only as needed for migration; preserve original historical reports. No unrelated asset/filter changes.
- Until runtime migration is complete, legacy gate enforcement may still exist in code. Do not bypass it by fabricating passing results; complete migration before resuming catalogue generation.

### v3 progression, notes and passive tree contract

- Exactly three ROOT phases in both games: Leveling / Campaign, Maps, Endgame. ROOTs organize navigation, not artificial measured checkpoints. Each contains meaningful playable substeps; at least five total excluding ROOTs, normally 8–12 where useful. No padding to reach a count. Include a final realistic min-max / best-in-slot setup; distinguish aspirational gear from starter requirements.
- Create substeps for meaningful skill unlocks/swaps, build-enabling ascendancy or equipment, core mapping setup, defensive transitions, major upgrades and endgame optimization. Use patch-supported level or acquisition conditions; do not imply trade-dependent items unlock automatically at a level.
- Each playable substep is a complete character snapshot: tree, ascendancy, skills/supports, equipment, requirements, PoB/PoB2 configuration and measured damage/life/relevant defenses, transition rationale and prioritized next actions. Keep measured checkpoints distinct from player-facing steps; no arbitrary performance thresholds.
- Passive tree progression is the primary guide feature. Every substep displays its complete tree and the ordered legal allocation delta from the previous step, including refunds/reallocations, keystones/masteries and weapon-set points where applicable. Explain unchanged trees explicitly. Validate connected intermediate allocations, point budgets, actual requirements and ascendancy major-notable-per-two-point award. Use meaningful node names and distinguish previous/new/refunded allocations visually; preserve existing markers, tooltips, legends, zoom, viewport and scroll. Compare useful alternative paths in PoB at equivalent budgets and configurations, considering leveling smoothness and respec costs.
- Inspect and reuse existing notes types, authoring, rendering, formatting and PoB export behavior before changing them. Preserve step-level transition notes and contextual component notes; migrate former gate advice into prioritized What to work on next guidance. Avoid duplicated notes or a parallel notes framework. Preserve full-journey PoB export behavior where supported.
- Inspect existing point-by-point controls first; reuse or minimally extend them if useful for following ordered allocations. Do not build a second tree renderer or make a new interactive control a prerequisite for guide delivery.
- Use Spark as the first v3 reference implementation, with desktop/mobile review by the owner before expanding the catalogue. Migrate existing PoE1 guides with stable IDs/links where feasible. Test three-phase navigation, minimum meaningful steps, selected-step synchronization, notes preservation, ordered tree transitions, unchanged trees, respecs, viewport persistence and exact PoB evidence. No automatic publication.




# PoE 2 Build Generator

## Mission

Turn a build request into two matching draft outputs:

1. A player-facing `guide.md` with a coherent route, actionable transitions,
   equipment, skills, passive allocations and evidence-backed measurements.
2. A structured build seed accepted by
   `src/poe2/builds/schema/build.schema.json`, plus the existing PoB2
   verification report when measurements are available.

The guide explains the structured artifact; it does not replace it. Use the
PoE 1 generator's research, explicit assumptions, measurement-first workflow
and separation of validation, grade and editorial judgement as process
references only. Never copy PoE 1 data, scripts, gates, thresholds or artifacts.

## Supported scope and evidence

- Pin the game to **0.5.0** and PoB2 to **v0.23.1**,
  commit `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`. Do not claim later
  patches without approval and refreshed validation.
- Use only the eight supported classes and entities in the pinned PoB2 data
  and existing PoE 2 schema/allowlists.
- PoB2 is the numerical oracle. Cite the checkpoint, exact input/code hashes,
  report and pin for every numerical claim. Reuse its measurements; never
  estimate, hand-calculate or round optimistically.
- PoB2 proves the measured configuration only. It does not prove campaign or
  quest timing, vendor availability, drops, item acquisition, live-client
  behavior or gameplay quality. Source these separately or mark them unknown.
- Fail closed on rejected code, unresolved enabled gems, unparsed required
  modifiers, unmet attributes/resources, Spirit over-reservation, missing
  measurements or mismatched authored/measured state.
- Keep hard validation, any deterministic grade and editorial ratings
  separate. Do not invent or infer ratings from PoB results.
- Spark is a development fixture. Never promote or publish it because it
  passes a local exercise.

## Workflow

1. **Understand the request.** Use supplied preferences. Ask only for a
   material missing choice; otherwise state reasonable assumptions. Confirm
   supported class, archetype, goal, budget/acquisition mode and intended
   guide scope. Reject unsupported patch or game data.
2. **Read the repo contract.** Read `AGENTS.md`, `PLAN.md`,
   `PLAN-BUILDS.md` §4.1, `docs/RATINGS.md`,
   `docs/poe2/pob2-feasibility.md`, the seed schema, and current game-specific
   seed/data sources. Check the existing PoE 1 generator's workflow for
   process patterns, not PoE 1 mechanics.
3. **Establish facts before designing.** Resolve class/ascendancy, skills,
   support requirements, equipment bases/modifiers, attributes, resources,
   tree nodes and point/quest facts from pinned data or explicit reviewed
   evidence. Record source and patch. Unknown availability is not a
   recommendation.
4. **Design meaningful checkpoints and transitions.** Choose stable authored
   IDs for complete character states. Include realistic level/campaign
   context, skills and support changes, gear by slot with assumptions,
   attributes, mana/Spirit use, passive and ascendancy allocations, weapon
   sets, and respecs. For every transition, state source and destination,
   ordered actions, prerequisites/timing, mandatory versus optional actions,
   evidence, intermediate playable states, and a deterministic fallback.
   Never imply that endpoint measurements validate the route. If existing
   capabilities cannot establish legality or availability, mark that part
   unknown and keep the result a draft.
   **Ascendancy progression (mandatory).** Treat every two-point ascendancy
   award as one meaningful upgrade: reach at least one major ascendancy notable
   with each two-point reward. The expected milestones are 2 points → first
   major notable, 4 → second, 6 → third, 8 → fourth. Never spend an entire
   two-point reward on two minor/path passives without reaching a major notable.
   Choose notables from the build's actual requirements and intended playstyle.
   Verify branch connectivity, point availability and the resulting allocation
   with the pinned tree data and the existing progression/verifier tooling. If
   the pinned topology makes the pattern impossible, record the concrete
   exception and evidence; never invent an illegal route. Reflect the order,
   notables and point totals in the guide, seed, PoB codes and report. Do not
   add a separate ascendancy validator.

5. **Author the structured seed.** Reuse the canonical schema and typed
   progression model. Prefer authored `scope`, `acquisitionMode`, checkpoint
   states and transitions where the seed is in that model. Keep IDs stable;
   never derive them from levels, triggers, gear or tree changes. Do not add a
   parallel schema or validation framework. Use the existing path fields
   (`id`, `from`, `to`, `required`, `actions`, fallback) and action fields
   (`changes`, `preconditions`, `postconditions`, `evidence`, `availability`,
   `atomicity`) as defined in the schema.
6. **Measure and validate.** Use existing commands:

   ```sh
   node scripts/poe2/builds/validate.mjs <seed.json>
   npm run poe2:builds:build       # only when updating compiled outputs
   npm run poe2:builds:drafts      # draft-only compilation
   npm run builds:verify:poe2      # writes the configured verification reports
   npm run builds:check:poe2       # read-only code/report consistency
   ```

   The verifier accepts alternate seed/input/report directories through
   `verifyPoe2Seeds`; use scratch copies for an exercise or review, and do not
   overwrite committed reports unintentionally. Do not add thresholds or
   treat synthetic gate fixtures as gameplay calibration.
7. **Write the complete guide.** Cover identity, assumptions and status;
   what the player will do; each checkpoint's level/context, skill links,
   equipment and fallback, attributes/resources, passive/ascendancy/weapon
   sets; every transition in actionable order; measured results with
   checkpoint and provenance; and known evidence gaps. Mark unavailable,
   unmeasured or unverified claims explicitly. The Markdown and structured
   seed/report must agree.
8. **Hand off once for independent review.** Provide the guide, seed, exact
   report/input, source evidence and validation output. Fix material findings
   once, then recheck the affected evidence. Do not publish unless every
   existing production gate is satisfied and authorized.

## Structured output and status

- The seed is the source for build identity, loadout, checkpoint states,
  transitions and requirements. The existing verification report is the
  source for measured values and evidence hashes.
- Do not duplicate measurements in prose without identifying their report and
  checkpoint. Do not put unsupported acquisition or gameplay claims in a
  field that makes them appear verified.
- Label absent facts `unknown`/`not established`, measurements `unmeasured`,
  and known failures explicitly. A passing schema, compilation, PoB run or
  code round-trip alone does not make a verified guide.
- Keep candidates in draft lifecycle whenever an existing hard requirement,
  required evidence or lifecycle approval is missing. Broad calibration and
  route-comparison work deferred by the current plan is not permission to
  invent thresholds or to describe uncalibrated evidence as calibrated.
  Do not substitute PoE 1 commands, data or approval.

## Boundaries

- Reuse existing schemas, PoE 2 data, progression contracts, validators,
  scripts and guide surfaces.
- Treat current gaps as blockers, not invitations to build parallel systems:
  #67 still tracks point-budget, quest/ascendancy award, attribute/resource
  and complete legality evidence; #69 still tracks authoritative game-data
  extraction and lifecycle capabilities. The shared progression contract
  needs a game-specific PoE 2 adapter and evidence. Record unknowns and keep
  affected candidates draft-only.
- Do not create a skill-document validator, new calibration system,
  speculative thresholds, or a separate guide/build framework.
- Do not edit the reviewer’s outcome to make a candidate pass. Do not publish
  Spark or claim gameplay testing that did not occur.
