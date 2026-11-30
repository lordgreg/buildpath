---
name: poe-guide-reviewer
description: Independently review published or unpublished Path of Exile 1 build guides in BuildPath. Use to audit one guide end to end, review the whole verified catalogue, audit the five player-facing ratings (tankiness, single-target, map clear, cost, campaign leveling), or compare two revisions of the same build for regressions. Read-only by default; reports findings and recommended ratings without editing seeds, generated builds, ratings, medals or site content. Not for generating or optimizing builds, PoB measurement, gate evaluation or deterministic grading; use poe-build-generator for those.
---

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
6. **Preserve the status vocabulary.** Use `VERIFIED`, `PROPOSED`,
   `UNMEASURED`, `UNCALIBRATED` and `FAILED` exactly as the generator defines
   them. Keep evidence type, status and confidence in separate fields.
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
| Published catalogue entries | `src/generated/builds/index.json` filtered to `status === "verified"` |
| Catalogue snapshot | `index.json` `version`, plus `git rev-parse HEAD` |
| Build identity and editorial ratings | `src/generated/builds/<id>.json` and `src/builds/<id>.yaml` |
| Why a rating was chosen | comment block under `ratings:` in the seed; absent comment is an evidence gap |
| Derived medal | `src/core/builds/ratings.ts` (`medalFor`) |
| Measured checkpoints | `gates.*.metrics`, `gates.*.pass`, `gates.*.failures` in the build JSON |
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
- `agents/skills/poe-build-generator/README.md` says 24 guides.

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

One build, end to end. It may be published (`status: verified`) or unpublished
(`draft`, `rejected` or `stale`); record which. Read the seed, compiled JSON,
gates, calibration, no-flasks result, PoB code metadata, guide prose and the
relevant generator checks. Assess identity, main skill, leveling route, tree,
gems, gear, resource sustain, damage configuration, defensive layers, mapping,
bossing, guide clarity and every current rating.

Separate **critical correctness issues** from **optional improvements**. A
published build can be legal and still have an unsupported 10.

### 5.2 Full catalogue review

Review every build in the selected verified snapshot with one rubric.

1. Record the catalogue `version`, repository revision and count.
2. Enumerate the IDs from `index.json` where `status === "verified"`.
3. Review every ID. Do not drop a build because its evidence is thin; include it
   and mark the limitation.
4. Extract current ratings and the derived medal.
5. Apply the same five-dimension rubric to every build.
6. Compare similar builds and name inconsistent scoring.
7. Prioritise corrections by player impact.
8. The JSON `catalogue.builds` array must cover the verified IDs exactly: no
   duplicate, missing or unknown ID.

### 5.3 Rating-only audit

Focus on the five ratings without a full prose review. For each dimension give
the current score, a recommended score only when justified, evidence, reasoning,
confidence, status and caveats. Treat 9 and 10 as claims that need
dimension-specific evidence. If the evidence cannot support a change, keep the
current score and say why.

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

## 6. Evidence and confidence

Use the detailed rules in
[`references/evidence-standards.md`](./references/evidence-standards.md).
In short:

- **Status** is the generator vocabulary:
  `VERIFIED`, `PROPOSED`, `UNMEASURED`, `UNCALIBRATED`, `FAILED`.
- **Evidence type** says what kind of support exists: PoB-measured,
  Script-validated, Mechanically-researched, Repository-derived,
  Gameplay-observed, Community-reported, Estimated or Unknown.
- **Confidence** is `high`, `medium` or `low`, and is separate from status.
- A finding names its evidence, player impact, recommendation, confidence and
  whether it blocks publication.
- State what was not tested. A review that cannot name its unknowns is
  incomplete.

## 7. Ratings

Use the repository scale and field mapping in
[`references/rating-methodology.md`](./references/rating-methodology.md).

| Review dimension | Repository field | Meaning |
|---|---|---|
| Tankiness | `ratings.tankiness` | Practical survivability, not EHP alone |
| Single target | `ratings.singleTarget` | Realistic boss damage and its conditions |
| Map clear | `ratings.clear` | Practical pack coverage and pace, not DPS alone |
| Cost | `ratings.cost` | 10 = cheapest to self-fund |
| Campaign leveling | none published | Report `current: null`; never invent a site rating |

The medal is derived from the four published ratings. Do not edit it and do not
treat a medal as a fifth rating.

## 8. Tooling reuse

Use what already exists; do not add parallel tooling.

| Need | Reuse |
|---|---|
| Blueprint and guide checks | `agents/skills/poe-build-generator/scripts/bridge.py --validate --strict` |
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
  `/tmp/opencode/buildpath-review-<issue-or-build>`. Never commit a trial review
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
- all five rating dimensions, each with `current`, `recommended`, `status`,
  `confidence`, `rationale` and `evidence`;
- `findings`, `limitations` and `reviewerNotes`.

A score is an integer from 1 to 10 or `null`. Missing evidence is explicit
(`UNMEASURED`, `null`, listed in `limitations`), never omitted.

## 10. Completion checklist

- [ ] The review names the repository revision and catalogue snapshot.
- [ ] Every claim cites a path, JSON field, command output or dated source.
- [ ] Facts, interpretations and recommendations are separate.
- [ ] All five dimensions are present and evaluated independently.
- [ ] High scores name the dimension-specific evidence that supports them.
- [ ] Clear speed is not inferred from DPS alone.
- [ ] Survivability is not inferred from EHP alone.
- [ ] Passing gates are not presented as proof of quality.
- [ ] The generator's six-category grade was reused as evidence, not recreated.
- [ ] Incomplete evidence is explicit and the builds are still included.
- [ ] Catalogue mode covers the verified snapshot exactly.
- [ ] Regression mode compares the same checkpoint and profile.
- [ ] No source, generated build, rating, medal or site file changed.
- [ ] `review.json` passes `scripts/validate-review.mjs`.
- [ ] The report names what the reviewer could not verify.
