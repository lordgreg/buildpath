# Ratings implementation and validation (issue #30)

> The ratings migration and the legal mana and attribute correction are complete
> at `v0.92.0`. The corpus, the gates, the integration review and the production
> artifact pass; commit, tag, push and release remain.

**Status:** released-ready in the worktree · **Version:** `0.92.0` ·
**Revision:** worktree catalogue `40c675dfd7dd87cc` · **HEAD:** `e24de91`,
catalogue `200a089962a8195a`; the corrections in §2 are uncommitted ·
**Base:** `f5cf7aa` · **Patch:** 3.30.0, PoB `v2.69.0`, tree `3_30`.

**Policy:** [RATINGS.md](./RATINGS.md) ·
**First-pass audit:** [RATINGS-AUDIT.md](./RATINGS-AUDIT.md)

## 1. Result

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

| Build | Baseline → current |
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

## 2. Corrected final values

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

## 4. Residual defects

These are known and disclosed; the fixes are tracked outside this release.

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

## 6. Validation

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

Release metadata is prepared at `v0.92.0`: `package.json`, `README.md` and the
paired `src/changelog.ts` / `CHANGELOG.md` entries, with compare
`v0.91.5...v0.92.0`. The catalogue and the three corrections above are the
release content; the corrections are uncommitted on `e24de91` in the worktree.

No tag, push, GitHub release, issue close or public PoB paste has been made.