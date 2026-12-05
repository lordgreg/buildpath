---
name: poe-guide-reviewer
description: Independently review build correctness, practical progression and PoB-informed optimization suggestions; no performance gates or blanket publication verdict.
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




# Path of Exile 1 Guide Reviewer

## 1. Mission

Answer one question with evidence a player can trust:

> Does this guide describe the build a player will actually get, and do its
> ratings and comparisons say the truth about it?

The generator creates and optimizes the build. This skill independently
evaluates the finished article:

- technical correctness and internal consistency;
- practical playability from the evidence that exists;
- whether the five player-facing ratings follow from that evidence;
- whether similar builds are rated consistently;
- whether a change improved the build or introduced a regression.

The reviewer is an **evaluator**, not a second generator. It never assigns the
generator's six-category checkpoint grade and never treats a passing gate as
proof that a guide deserves a high player-facing rating.

## 2. Hard rules

1. **Path of Exile 1 only.** A PoE 2 request or dataset is out of scope. Say so
   and stop.
2. **Read-only by default.** Do not edit build seeds, generated JSON, ratings,
   medals, guides or site code. Report findings and recommended changes. A human
   approves and applies any source change.
3. **No invented evidence.** Never invent a PoB number, price, gameplay result,
   mechanic or comparison. If the evidence does not exist, write `UNMEASURED`
   and explain the gap.
4. **Never claim playtesting that did not happen.** Label observations by the
   setup actually tested: level, gear, content, patch and revision.
5. **Do not duplicate the generator.** `poe-build-generator` owns candidate
   selection, PoB measurement, gate evaluation and the deterministic
   six-category grade. Reuse its scripts and committed output; do not
   reimplement them.
6. **Keep the two status vocabularies apart.** An editorial rating uses
   `VERIFIED`, `REVIEWED`, `ESTIMATED` or `UNMEASURED` (`docs/RATINGS.md` §5.1).
   A plan, measurement or gate uses the generator's `VERIFIED`, `PROPOSED`,
   `UNMEASURED`, `UNCALIBRATED` or `FAILED`. Never put `PROPOSED`,
   `UNCALIBRATED` or `FAILED` on a rating, and never call a rating `VERIFIED`
   because the build's PoB data is verified. Keep evidence type, status and
   confidence in separate fields.
7. **Clear is not DPS. Tankiness is not EHP.** A single PoB statistic never
   proves practical clear speed or survivability.
8. **Same evidence, same comparison.** Compare builds only at the same
   checkpoint, configuration, budget band and profile. Name any deliberate
   difference.
9. **Record the revision.** Every review names the repository revision, the
   catalogue snapshot and the files read. A review without a revision is not
   reproducible.
10. **Do not silently omit incomplete builds.** Include them, mark their
    limitations and keep them in catalogue coverage.
11. **No source or site edits in review mode.** Do not run a pipeline that
    rewrites committed build JSON in the shared checkout. Use committed evidence
    or an isolated scratch worktree and write review artifacts outside the
    tracked tree.
12. **Separate fact, interpretation and recommendation.** A finding states
    which one it is. A recommendation is not evidence.
13. **Ratings follow the canonical policy.** `docs/RATINGS.md` defines the five
    axes, the scale, the evidence statuses and the 9/10 bar. Never derive map
    clear from DPS or a gate pass, never derive campaign leveling from endgame
    performance, and never invent gameplay evidence. A score is an editorial
    claim with a status, confidence, rationale, evidence and limitations.

## 3. Boundaries with `poe-build-generator`

| `poe-build-generator` owns | `poe-guide-reviewer` owns |
|---|---|
| Build generation and optimization | Independent review of the finished guide and build |
| Candidate selection and build strategy | Player-facing rating audit |
| Leveling and endgame design | Practical gameplay assessment from available evidence |
| PoB configuration and measurement runs | Editorial correctness and clarity |
| Gate evaluation and hard-gate status | Catalogue-wide consistency and comparisons |
| Deterministic six-category checkpoint grade | Regression review between revisions |
| Its own Phase 8 technical review loop | Findings and recommended changes |

The reviewer may identify a technical defect and ask the generator owner to fix
it. It does not take over generation or silently rewrite the blueprint.

## 4. Source of truth

Read these in order. When two disagree, the more specific artifact wins and the
disagreement is a finding.

| Need | Source |
|---|---|
| Canonical rating policy | `docs/RATINGS.md` (axes, scale, evidence status, 9/10 rules); the review reference restates it and this document wins |
| Published catalogue entries | `src/generated/builds/index.json` filtered to `status === "verified"` |
| Catalogue snapshot | `index.json` `version`, plus `git rev-parse HEAD` |
| Build identity and editorial ratings | `src/generated/builds/<id>.json` (`ratings`, `ratingEvidence`) and `src/builds/<id>.yaml` |
| Campaign leveling | `ratings.leveling` in the build JSON (integer or `null`) and its `ratingEvidence.leveling` record |
| Rating status in the catalogue | `index.json` `ratingSummary` |
| Why a rating was chosen | `ratingEvidence.<axis>` (`rationale`, `evidence`, `limitations`, `comparator`, `signOff`); the seed comment is supporting prose, not a substitute |
| Derived medal | `src/core/builds/ratings.ts` (`medalFor`) |
| Measured checkpoints | `gates.*.metrics`, `gates.*.pass`, `gates.*.failures` in the build JSON |
| Checkpoint and transition model | `docs/PROGRESSION-DESIGN-229.md` §§4-6 (design target, not a production contract) |
| Authored steps and transitions | `src/builds/<id>.yaml` `steps`, compiled `steps`/`gates` in the build JSON, and the invariants in `docs/STEPS.md` |
| Gate floors | `scripts/builds/gates.yaml` and the profile named by the seed |
| Calibration evidence | `src/generated/builds/calibration.json` |
| Flasks-off evidence | `src/generated/builds/validation/no-flasks.json` |
| Gem attribute debt | `src/builds/config/gem-attribute-exceptions.yaml` |
| Parallel accessibility | `src/ui/BuildsPage.tsx` (`status === 'verified'` filter) |
| PoB code | `public/builds/<id>.pob`, `pob.byStep` |
| Patch identity | `src/generated/patch-facts.json`, `pipeline` in the build JSON |
| Guide review protocol | `docs/BUILD-REVIEW.md` (evidence tiers, questions, findings) |

Known documentation drift at the implementation snapshot (commit `c319d47`,
catalogue `version` `7d7236f9ce0c`):

- `src/generated/builds/index.json` lists 25 builds and all 25 are `verified`.
- `README.md` still says "Thirteen published builds".
- The generator README no longer pins a guide count; use the index for the
  catalogue size.
- `docs/RATINGS.md` §2 still labels campaign leveling "none yet"; the compiled
  JSON now publishes it as the nullable `ratings.leveling`, and the site shows
  only a measured value. Treat the field as published-but-often-null, never as
  an invented score.

The index is canonical for the published catalogue. The prose counts are stale
and must be cited as a discrepancy, not silently corrected by the reviewer.

## 5. Review modes

All modes produce `review.md` and `review.json`. Validate the JSON before
reporting:

```bash
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs <review.json>
```

The validator reads `src/generated/builds/index.json` and enforces catalogue
coverage for `catalogue` mode. Use `--catalogue <path>` to review a different
snapshot, and `--require-published` to require a single-build review to name a
verified catalogue entry.

### 5.1 Individual build review

For a meta build, audit its competitive verdict separately from its gate
grade and ratings. Use `docs/REPULSION-BENCHMARK.md` for the offline
workflow and example. Check the original and migrated source, checkpoint
coverage, paired inputs, unsupported mechanics, and conservative/no-flask
scenarios. Check that materially distinct architectures were measured and
that measured opportunity costs explain significant accepted or rejected
external choices. Ask for the named comparator, reproducible deltas,
stopping reason and unexplored candidates. Use `NOT_BENCHMARKED` with a
specific reason when the evidence cannot establish comparability. Do not
count an active-entity cap or a selected PoB skill part as observed uptime
or sustained total damage.

One build, end to end. It may be published (`status: verified`) or unpublished
(`draft`, `rejected` or `stale`); record which. Read the seed, compiled JSON,
gates, calibration, no-flasks result, PoB code metadata, guide prose and the
relevant generator checks. Assess identity, main skill, leveling route, tree,
gems, gear, resource sustain, damage configuration, defensive layers, mapping,
bossing, guide clarity and every current rating.

Trace the progression itself, not only its endpoints. Follow the in-scope
journey through the authored step/checkpoint ids and their transitions:

- Does each transition start from the exact predecessor and list its actions
  in order, with prerequisites checked before each action?
- Are level and campaign timing, quest/vendor access, gem and link
  availability, attributes, gear, passive points, respec and ascendancy points
  evidenced at the stage where they are used?
- Is every intermediate state in which the player must play legal, or is the
  change a genuinely atomic in-game operation?
- Are branches and fallbacks deterministic, complete and convergent, and is
  each action marked mandatory or optional?
- Does any checkpoint change (gems, tree, gear, attributes, ascendancy) lack a
  transition action, and does any mandatory obligation get skipped, dead-end,
  or rest only on endpoint measurement, an import or a later-patch source?

A valid measured endpoint proves its own snapshot, not the route to it. Record
each gap as a finding with the step or transition id and the evidence read. The
design is a target, not a mechanical guarantee: the compiler enforces the step
invariants in `docs/STEPS.md`, and the remaining transition rules are reviewed
evidence unless an artifact proves otherwise.

Separate **critical correctness issues** from **optional improvements**. A
published build can be legal and still have an unsupported 10.

### 5.2 Full catalogue review

Review every build in the selected verified snapshot with one rubric.

1. Record the catalogue `version`, repository revision and count.
2. Enumerate the IDs from `index.json` where `status === "verified"`.
3. Review every ID. Do not drop a build because its evidence is thin; include it
   and mark the limitation.
4. Extract current ratings and the derived medal.
5. Apply the same five-dimension rubric and the same progression trace to every
   build.
6. Compare similar builds and name inconsistent scoring.
7. Prioritise corrections by player impact.
8. The JSON `catalogue.builds` array must cover the verified IDs exactly: no
   duplicate, missing or unknown ID.

### 5.3 Rating-only audit

Focus on the five ratings without a full prose review. For each dimension give
the current score, a recommended score only when justified, evidence, reasoning,
confidence, editorial status and caveats. Campaign leveling takes the published
`ratings.leveling` as an integer or `null`; a missing campaign score is not a
zero. Treat 9 and 10 as claims that need dimension-specific evidence. If the
evidence cannot support a change, keep the current score and say why. A newly
asserted or raised 9 or 10 also needs a named lower-scoring comparator, stated
limitations and a named human sign-off at the reviewed revision.

### 5.4 Regression review

Compare two revisions of the same build. Record both revisions and compare the
same checkpoints, configuration and budget band. Report:

- main skill and supports;
- campaign route and transition levels;
- damage and PoB configuration;
- defensive layers and maximum hit;
- recovery and resource sustain;
- gear requirements and cost;
- map clear mechanics;
- bossing execution;
- ratings and guide claims.

Classify the result as an improvement, a regression, a trade-off or no material
change. Higher DPS alone does not make a revision better. If the old evidence
came from an illegal or different setup, say so and do not present the delta as
a clean comparison.

Use `boneshatter-juggernaut` and `meta-storm-burst-repulsion-hierophant` as the
existing PoE 1 progression regression examples. Both author eight steps and
separate transitions; keep their step ids, aliases and measured artifacts as
the baseline. Their coverage is not evidence that other seeds have equivalent
transitions, so do not infer it.

## 6. Evidence and confidence

Use the detailed rules in
[`references/evidence-standards.md`](./references/evidence-standards.md).
In short:

- **Rating status** is the editorial vocabulary: `VERIFIED`, `REVIEWED`,
  `ESTIMATED`, `UNMEASURED`. It says what supports the score, not whether the
  build passed anything.
- **Evidence status** is the generator vocabulary for a measurement, plan or
  gate: `VERIFIED`, `PROPOSED`, `UNMEASURED`, `UNCALIBRATED`, `FAILED`.
- **Evidence type** says what kind of support exists: PoB-measured,
  Script-validated, Mechanically-researched, Repository-derived,
  Gameplay-observed, Community-reported, Estimated or Unknown.
- **Confidence** is `high`, `medium` or `low`, and is separate from both statuses.
- A finding names its evidence, player impact, recommendation, confidence and
  whether it blocks publication.
- State what was not tested. A review that cannot name its unknowns is
  incomplete.
- Legacy review files that put `PROPOSED`, `UNCALIBRATED` or `FAILED` on a
  rating still validate: the validator migrates the value on a copy and warns.
  New reviews must use the editorial vocabulary.

## 7. Ratings

Use the repository scale and field mapping in
[`references/rating-methodology.md`](./references/rating-methodology.md).

| Review dimension | Repository field | Meaning |
|---|---|---|
| Tankiness | `ratings.tankiness` | Practical survivability, not EHP alone |
| Single target | `ratings.singleTarget` | Realistic boss damage and its conditions |
| Map clear | `ratings.clear` | Practical pack coverage and pace, not DPS alone |
| Cost | `ratings.cost` | 10 = cheapest to self-fund |
| Campaign leveling | `ratings.leveling` | The whole Acts 1-10 route; an integer or `null` when unmeasured |

Each dimension carries its own editorial `status` and `confidence`. The status
set is `VERIFIED`, `REVIEWED`, `ESTIMATED` and `UNMEASURED`; the evidence item
keeps the generator's own status. The medal is derived from the four published
endgame ratings. Do not edit it, do not treat it as a fifth rating, and do not
fold campaign leveling into it.

High scores:

- **9** needs a dimension-specific argument, a named published comparator that
  scores lower on the same axis, the advertised gear stage and conditions,
  evidence at that stage, stated limitations, no unresolved contradiction with
  known gameplay behaviour, and a named human sign-off at the reviewed revision.
- **10** needs everything a 9 needs plus the strongest available evidence, a
  statement that no published build clearly does better in that dimension and
  scope, and why it is not merely "very strong".
- A newly asserted or raised 9/10 that is missing any item is not submitted: keep
  the current score, file the gap as a finding, or lower the score. The validator
  rejects the review file instead.
- `ESTIMATED` and `UNMEASURED` never carry a new 9/10. A high score with `low`
  confidence is a contradiction.
- Never derive a high clear score from DPS, a gate pass, an archetype label or a
  skill name, and never derive a high campaign score from endgame performance.

## 8. Tooling reuse

Use what already exists; do not add parallel tooling.

| Need | Reuse |
|---|---|
| Blueprint, guide and rating checks | `agents/skills/poe-build-generator/scripts/bridge.py --validate --strict` (it copies `ratings` and `ratingEvidence`; output is scratch) |
| Rating evidence state | the committed `ratingEvidence` records and `index.json` `ratingSummary` |
| PoB codes decode offline | `agents/skills/poe-build-generator/scripts/pob_calc.py batch --offline` |
| Gate result semantics | committed `gates.*.failures`, `calibration.json`, `no-flasks.json` |
| Grade semantics | read `grade.py` output; never recompute or re-weight it |
| Evidence tiers and review questions | `docs/BUILD-REVIEW.md` |

Isolation rules:

- `npm run builds:build` and `builds:verify` rewrite committed build JSON in the
  shared checkout. In review mode, read the committed output. If a measurement
  genuinely needs a rerun, use a scratch `git worktree` and write its output
  there.
- Generator scripts write to `--out`; point every `--out`/`--out-dir` at a
  review scratch directory outside the tracked tree.
- Review artifacts default to
  `/tmp/opencode/exilefoundry-review-<issue-or-build>`. Never commit a trial review
  unless a human asks for it.

## 9. Output contract

Produce exactly two artifacts per review:

```
<review-dir>/
  review.md      human-readable report
  review.json    machine-readable review, validated by review-schema.json
```

`review.json` must conform to
[`references/review-schema.json`](./references/review-schema.json) and pass the
validator. The report skeleton is in
[`references/report-template.md`](./references/report-template.md).

Non-negotiable JSON fields:

- `schemaVersion`, `reviewer`, `reviewMode`, `reviewedAt`,
  `catalogueRevision`, `provenance`;
- `build` for individual, ratings and regression modes;
- `catalogue` with exact verified coverage for catalogue mode;
- `regression` with both revisions for regression mode;
- all five rating dimensions, each with `current`, `recommended`, editorial
  `status`, `confidence`, `rationale` and `evidence`, plus `limitations`,
  `comparator` and `signOff` when a 9/10 is newly asserted;
- `campaignLeveling.current` is an integer 1-10 or `null` (the published
  `ratings.leveling`), never a zero used as a placeholder;
- `findings`, `limitations` and `reviewerNotes`.

A score is an integer from 1 to 10 or `null`. Missing evidence is explicit
(`UNMEASURED`, `null`, listed in `limitations`), never omitted.

## 10. Completion checklist

- [ ] The review names the repository revision and catalogue snapshot.
- [ ] Every claim cites a path, JSON field, command output or dated source.
- [ ] Facts, interpretations and recommendations are separate.
- [ ] All five dimensions are present and evaluated independently.
- [ ] Campaign leveling uses `ratings.leveling` as an integer or `null`.
- [ ] Each rating carries an editorial status and confidence distinct from the
      evidence item's plan/measurement status.
- [ ] High scores name the dimension-specific evidence that supports them.
- [ ] A newly asserted 9/10 names a lower-scoring comparator, its limitations and
      a human sign-off at the reviewed revision.
- [ ] Clear speed is not inferred from DPS alone.
- [ ] Survivability is not inferred from EHP alone.
- [ ] Passing gates are not presented as proof of quality.
- [ ] The progression was traced through authored checkpoint and transition ids,
      not only through endpoint measurements.
- [ ] Each transition's ordered actions, prerequisites, timing, playable
      intermediate states, branch/fallback and mandatory status were checked,
      with evidence or an explicit gap.
- [ ] Regression examples keep their step ids, aliases and measured artifacts;
      no other seed is assumed to have equivalent coverage.
- [ ] No gameplay observation, test or recording is invented; any supplied
      observation states patch, level, gear, content and frequency.
- [ ] The generator's six-category grade was reused as evidence, not recreated.
- [ ] Incomplete evidence is explicit and the builds are still included.
- [ ] Catalogue mode covers the verified snapshot exactly.
- [ ] Regression mode compares the same checkpoint and profile.
- [ ] No source, generated build, rating, medal or site file changed.
- [ ] `review.json` passes `scripts/validate-review.mjs`.
- [ ] The report names what the reviewer could not verify.
