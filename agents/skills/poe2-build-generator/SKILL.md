---
name: poe2-build-generator
description: Generate and verify Path of Exile 2 build drafts for ExileFoundry's pinned 0.5.0 / PoB2 v0.23.1 scope. Produce a complete Markdown guide and schema-valid structured build artifact; never invent metrics, availability, legality, ratings or patch support.
---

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
