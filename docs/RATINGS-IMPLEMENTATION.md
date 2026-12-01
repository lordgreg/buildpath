# Ratings implementation and validation (issue #30)

> The ratings migration and first mana and attribute corrections shipped in
> [v0.92.0](https://github.com/lordgreg/buildpath/releases/tag/v0.92.0).
> The legal-attribute follow-up in §9 shipped in
> [v0.93.0](https://github.com/lordgreg/buildpath/releases/tag/v0.93.0).
> This is a historical validation record. Browser smoke results apply only to
> the tested artifacts; no smoke test of the final v0.93.0 artifact is recorded.

**Status:** shipped · **Release snapshots:** `v0.92.0` (`8a84621`,
catalogue `40c675dfd7dd87cc`) and `v0.93.0` (`5dbcbdc`,
catalogue `f61819718e656848`) ·
**Patch:** 3.30.0, PoB `v2.69.0`, tree `3_30`.

**v0.93.0 snapshot:** 125 `ESTIMATED` ratings, none signed; ten of the 25
published builds reported zero unmet gem attributes. For the current corpus
and ratings, see `src/generated/builds/index.json` and the referenced build JSON.

**Policy:** [RATINGS.md](./RATINGS.md) ·
**First-pass audit:** [RATINGS-AUDIT.md](./RATINGS-AUDIT.md)

## 1. v0.92.0 result

| Measure | Result |
|---|---|
| Catalogue | 25 builds, 25 `verified` in `src/generated/builds/index.json` |
| Catalogue index | `7d7236f9ce0c` (base) → `40c675dfd7dd87cc` |
| Endgame axis values changed | 41 of 100 (25 builds × 4 axes) |
| Medal changes | 12 |
| Campaign leveling | 25 of 25 numeric; Ice Nova, Ice Shot, Lightning Arrow and Winter Orb publish an `ESTIMATED` 5 after the legal pass |
| Rating records by status | 124 `ESTIMATED`, 1 `UNMEASURED`, 0 `REVIEWED`, 0 `VERIFIED` |
| Signed records | 0 |
| Legacy score | `meta-storm-burst-repulsion-hierophant` single target 9 stays visible as `UNMEASURED`; no Boss killer chip |

Boneshatter Juggernaut stays the reference case for the migration: published
8/8/6/8 with campaign 6 `ESTIMATED`, medal `S+` → `A`.

### Medal changes

| Build | Baseline → v0.92.0 |
|---|---|
| `arc-elementalist` | `S+` → `S` |
| `arc-totem-hierophant` | `S` → `A` |
| `boneshatter-juggernaut` | `S+` → `A` |
| `crushing-fist-gladiator` | `S` → `A` |
| `cyclone-juggernaut` | `S` → `A` |
| `ice-nova-elementalist` | `A` → `B` |
| `penance-brand-elementalist` | `A` → `B` |
| `righteous-fire-chieftain` | `S` → `A` |
| `skeletons-of-mages-necromancer` | `S` → `A` |
| `smite-divine-judgement-inquisitor` | `A` → `B` |
| `spectre-necromancer` | `A` → `B` |
| `summon-golem-elementalist` | `A` → `B` |

The medal formula itself is unchanged and still uses only the four endgame
axes. Campaign leveling never enters it, and none of the corrections below
moved a medal.

## 2. v0.92.0 rating corrections

The integration review changed three endgame scores and published the four
withheld campaign scores. Everything else matches the first-pass proposal.

- **Poison Animate Weapon single target 8 → 7.** The same eight-blade model
  measures 108,064 here against 207,878 on the 7-rated Meta Animate Weapon; the
  weaker of two comparable models does not hold 8.
- **Smite of Divine Judgement single target 5 → 6.** The measured 36,456 is the
  first hit only; the unmodelled judgement payload leaves the package above the
  6-rated Stone Golem and Spectre boss numbers (14,145 and 12,969) and below the
  sustained 8s.
- **Winter Orb tankiness 6 → 5.** The current pinnacle shell is 54,115 EHP and a
  15,888 physical max hit after Determination was removed; the lost armour layer
  is a real physical-burst weakness.
- **Campaign leveling 5 (medium) for the four corrected routes.** Ice Nova, Ice
  Shot, Lightning Arrow and Winter Orb publish an explicit estimate now that
  every checkpoint is mana-positive. The scores reflect their tolerated
  attribute entries, the Winter Orb trigger and gem-level mismatch, and the Ice
  Shot Precision cap.

## 3. Integration: legal mana and attributes

The correction measures every guide on gems and gear the character can legally
use, and re-measured 11 builds.

- **Zero negative unreserved mana at every published checkpoint.** The tightest
  pool is 11 on the Righteous Fire Chieftain at red maps; no checkpoint relies
  on leech or flask refill to pay the next cast.
- **Ice Nova and Winter Orb lost Determination.** Pinnacle EHP falls from 60,879
  to 55,229 and from 59,617 to 54,115, about 9%, because the armour aura no
  longer fits the attribute budget.
- **Ice Shot caps Precision.** White-map DPS drops from 47,974 to 39,320 with
  the capped aura.
- **Lightning Arrow drops Grace at red maps and pinnacle.** EHP falls from
  28,251 to 24,815 at red maps and from 41,636 to 36,803 at pinnacle.
- **Nothing else moved.** No gate threshold, gate profile or checkpoint changed,
  and `src/generated/builds/calibration.json` is unchanged. All 176 checkpoint
  payloads pass and all 25 published PoB codes still load.
- **No PoB code or paste changed.** `src/generated/builds/pob-links.json` and
  `public/builds/` are byte-identical to the base, so existing pastes stay
  valid; ratings never appear in the generated notes.

## 4. Residual defects at v0.92.0

These were known and disclosed at release. The v0.93.0 changes are recorded
in §9.

- **Attribute debt stays in the register, not a waiver.**
  `src/builds/config/gem-attribute-exceptions.yaml` still tolerates entries the
  correction did not remove: Righteous Fire's Swift Affliction and Malevolence,
  Meta Cyclone's seven intelligence gems at pinnacle, and 40, 30, 26 and 30
  entries across the checkpoints of Lightning Arrow, Ice Shot, Ice Nova and
  Winter Orb, plus Smite's Multistrike. A listed gem that stops being short
  fails the run, so the register can only shrink.
- **Repulsion single target is retained, not estimated.** The gate still
  reports `dpsSource: player` with one minion while the build runs four totems,
  so the legacy 9 stays `UNMEASURED` and carries no Boss killer chip. The
  per-totem model must be confirmed before any replacement score.
- **No gameplay evidence and no dated prices.** No representative playtest, no
  item or gear price snapshot and no human sign-off exist, so no score is
  `REVIEWED` or `VERIFIED` and no 9 or 10 is claimed as reviewed.

## 5. Changes by area

| Area | Files |
|---|---|
| Rating policy and audit | New `docs/RATINGS.md` and `docs/RATINGS-AUDIT.md`; updated `README.md`, `docs/BUILD-REVIEW.md` and this report |
| Core rating model | `src/core/builds/ratings.ts`, `types.ts`; new `ratingEvidence.ts`, `catalogueDigest.ts`, `seedHash.ts`, `seedIdentity.ts`, `pobNotes.ts`, `publish.ts` |
| Core tests | `ratings.test.ts`; new `ratings.compiled.test.ts`, `seedHash.test.ts`, `seedIdentity.test.ts`, `ratingLegacy.test.ts`, `pobNotes.test.ts`, `publish.test.ts` |
| Seeds and legacy baseline | 25 `src/builds/<id>.yaml` files; new `src/builds/config/rating-legacy.yaml`; `src/presets/schema/build.schema.json` |
| Legal mana and attributes | 9 seeds, `src/builds/gear/profiles.yaml`, `gem-attribute-exceptions.yaml`, 10 generated builds and `index.json` |
| Compiler and pipeline | `scripts/builds/compile-builds.mjs`, `pool.mjs`, `verify.mjs`; new `index.mjs`, `rebuild-index.mjs`, `sign-rating.mjs`; `package.json` script |
| UI | `src/ui/BuildPage.tsx`, `BuildsPage.tsx`, `RatingPanel.tsx`; new `ratingView.ts`, `ratingPanel.test.ts`, `ratingView.test.ts` |
| Skills | 5 generator files in `agents/skills/poe-build-generator/`, 10 reviewer files in `agents/skills/poe-guide-reviewer/` |

Workflow guarantees the migration depends on: `builds:verify` refreshes the
seed identity and every seed-owned field, re-resolves evidence, medal and
publish status, and rewrites the index from the detail files. The legacy
manifest pins the complete pre-migration baseline and refuses new ids. A
high-score build compiles as a draft until `builds:sign-rating` binds a named
signature to its facts.

## 6. v0.92.0 validation

| Command | Result |
|---|---|
| `npm test` | 96 test files, 974 tests passed |
| `npm run typecheck` | passed |
| `npm run build` at `v0.92.0` | passed |
| Production artifact rerun | 90 generated and `public/builds` files byte-identical |
| Artifact smoke, Firefox 161.0 | 73/73 checks at 1440×900 and 390×844; no console errors, HTTP failures or horizontal overflow |
| Bridge acceptance, strict mode | 25 blueprints; 1,625 checks; 0 failures |
| Generator unit tests | 104 run, 3 skipped |
| Reviewer tests | 35 passed |
| `builds:patch-facts` | current, pinned PoB `v2.69.0` |
| `builds:calibrate:pool` | 150 must-pass, 10 must-fail, 1 ablation probe |
| `builds:verify:pool` | 25 builds; 176/176 checkpoint payloads passed; index `40c675dfd7dd87cc` |
| `builds:check:pool` | 25/25 builds load their published PoB codes |
| `builds:no-flasks:pool` | same 13 steps below floors as the baseline; a report, not a second gate |
| `git diff --check` | clean |
| `builds:publish-pobs` | not run |

The test count, the zero negative mana pools and the 176/176 gate pass were
re-checked read-only in the worktree. The pinned identity is patch `3.30.0`,
PoB `v2.69.0` and tree `3_30`.

## 7. What is not claimed

- No representative measured gameplay, no dated item or gear prices and no
  human sign-off were available. Every published score is `ESTIMATED` or
  `UNMEASURED`; none is `REVIEWED` or `VERIFIED`, and no 9 or 10 is claimed as
  reviewed.
- The UI component tests and the Firefox artifact smoke passed. A separate
  visual review has not been recorded, and this report does not claim one.
- Ratings are not derived from gates, DPS, EHP or checkpoint counts, and the
  gate profile was not retuned to move a rating.

## 8. Release state

[v0.92.0](https://github.com/lordgreg/buildpath/releases/tag/v0.92.0) shipped the
catalogue and the corrections above, with compare `v0.91.5...v0.92.0`. It reused
the existing public PoB pastes.

## 9. v0.93.0: the legal-attribute pass

This section records the v0.93.0 follow-up to the v0.92.0 snapshot above.

| Measure | Result |
|---|---|
| Catalogue | 25 builds, 25 `verified` |
| Catalogue index | `40c675dfd7dd87cc` → `f61819718e656848` |
| Builds at zero `unmetAttributes` | 10 of 25: the three that already were, plus Righteous Fire, Meta Cyclone, Lightning Arrow, Ice Shot, Ice Nova, Winter Orb and Smite |
| Attribute register | 22 builds / 109 entries → 15 builds / 60 entries |
| Rating records | 125 `ESTIMATED`, 0 `UNMEASURED`, 0 `REVIEWED`, 0 `VERIFIED`; none signed |
| Axes bound to scalar gate facts | 100 of 125; the 25 cost axes stay unbound |
| Signed guide | Righteous Fire re-signed by lordgreg at unchanged 212,000 pinnacle and 122,106 red-map damage; Lightning Arrow summary unchanged |
| Repulsion single target | legacy 9 removed; authored 8 `ESTIMATED`; uptime unmeasured |
| Campaign estimates | 25, mostly 5–7; no 9 or 10 signed |

- **How the seven were made legal.** Attribute suffixes on the trade and
  self-found gear tiers pay for the gems, campaign utility gems are capped at a
  level the character can hold instead of being tolerated, and a legal Immortal
  Call returns at white maps: level 2 on the bow builds and level 3 on the cold
  casters. That gem keeps the physical max hit above the 4,000 floor, most
  visibly on the bow characters: Lightning Arrow 5,299, Ice Shot 4,842, Ice Nova
  8,371 at 23,524 effective life, Winter Orb 8,052 at 23,279.
- **What it cost.** White-map campaign damage falls where a link is capped:
  Lightning Arrow 31,056 to 24,988, Ice Shot 39,320 to 35,714, Ice Nova 40,525
  to 37,099 and Winter Orb 29,350 to 26,174. Red maps and pinnacle are preserved
  for Lightning Arrow and Ice Shot.
- **Smite gained accuracy, not legality.** The red-map figure moves from 18,931
  to 22,026, but no support became legal to earn it: PoB was already calculating
  the unmet gem. The red-map body's 25 dexterity is the only XML difference, and
  it lifts accuracy against the configured enemy evasion.
- **The final re-measure moved defensive facts.** Lightning Arrow EHP is 23,418
  at red maps and 35,549 at pinnacle (from 24,815 and 36,803); Winter Orb
  pinnacle EHP is 54,443 with a 16,004 physical max hit (from 54,115 and
  15,888); Meta Cyclone's pinnacle unreserved mana is 162 (from 152). Ice Shot's
  white-map 35,714 and the six-figure RF pair are unchanged.
- **The register only shrank.** No name was added and no checkpoint was
  tolerated to make a build pass. The cleared builds have no entries at all;
  Repulsion keeps the largest remaining block at ten entries.
- **Repulsion single target became an authored estimate.** v0.93.0 replaced the
  inherited 9 with an `ESTIMATED` 8. Its rationale used the selected PoB skill
  part and a four-totem extrapolation. [PR #40](https://github.com/lordgreg/buildpath/pull/40)
  later removed the extrapolation from the rating evidence: the selected skill
  part does not establish sustained damage.
- **Guide fixes.** Lightning Arrow levels with Split Arrow for levels 1–11
  instead of starting at 12, Essence Drain gets the Freezing Pulse bridge, and
  the Winter Orb trigger moves to 28 to match the gem requirement.
- **Chips follow the ratings.** `scripts/builds/index.mjs` gates the note chip:
  Tanky at tankiness 8 or higher, Fast clear at clear 9 or higher
  (`TANKY_MIN`, `FAST_CLEAR_MIN`). The family or mechanic still chooses the
  wording; the threshold decides whether the claim appears.
- **Evidence is bound.** Each `ratingEvidence` axis may cite a `facts` list of
  scalar gate metrics. The cost axes carry a comment instead, because the only
  cost reference is the uniques array and a rating fact must be a scalar.
  `scripts/builds/sign-guide.mjs` no longer appends a blank line to a seed on
  every re-sign.

Validation was re-run in the worktree:

| Command | Result |
|---|---|
| `builds:verify:pool` | 176/176 checkpoint payloads pass; the seven cleared builds report zero unmet attributes |
| `builds:calibrate:pool` | 150 must-pass, 10 must-fail, 1 probe; `gatesHash` unchanged |
| `builds:no-flasks:pool` | same 13 steps below their floors as the baseline |
| `builds:check:pool` | 25/25 published PoB codes load |
| `builds:publish-pobs` | eleven new pastes across the two passes; nine links changed from `v0.92.0`. Final re-pastes: Ice Nova https://pobb.in/jxJ9MaAf-HyE and Winter Orb https://pobb.in/2y__NPIxfIH5 |
| `npm test` | 981 tests passed |
| `npm run build` | passed; the 94/94 artifact smoke ran on catalogue `a2042055c165f7bc`, so it is pre-final-artifact and no check of the final artifact is claimed |

Not claimed: no gameplay observation, no dated prices and no sign-off beyond
the Righteous Fire and Lightning Arrow summaries above. Every campaign score
remains an estimate, and no 9 or 10 is signed. No gate threshold, gate profile
or checkpoint moved, and the medal formula is unchanged. The follow-up shipped
in [v0.93.0](https://github.com/lordgreg/buildpath/releases/tag/v0.93.0), with
compare `v0.92.0...v0.93.0`. [Issue #30](https://github.com/lordgreg/buildpath/issues/30)
is closed.
