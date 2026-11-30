# Ratings implementation and validation (issue #30)

> The corpus, the three former blockers, the independent final review and the
> production artifact validation all pass. The implementation is ready to commit
> and release.

**Status:** implemented in worktree · **final review and artifact validation
passed** · **ready for commit/release**. The worktree is based on `f5cf7aa`;
local `v0.92.0` release metadata and paired changelogs are prepared. Nothing has
been committed, tagged, pushed, closed or published. The catalogue index is
stable at `a1bc7bba52c45f78`; it moved from `7d7236f9ce0c` at the baseline.

**Policy:** [RATINGS.md](./RATINGS.md) ·
**First-pass audit:** [RATINGS-AUDIT.md](./RATINGS-AUDIT.md)

## 1. Result

| Measure | Result |
|---|---|
| Catalogue | 25 builds, 25 `verified` in `src/generated/builds/index.json` |
| Endgame axis values changed | 41 of 100 (25 builds × 4 axes) |
| Medal changes | 12 |
| Rating records by status | 120 `ESTIMATED`, 5 `UNMEASURED`, 0 `VERIFIED`, 0 `REVIEWED` |
| Signed records | 0 |
| Campaign axes unmeasured | 4: Ice Nova Elementalist, Ice Shot Deadeye, Lightning Arrow Deadeye, Winter Orb Elementalist |
| Legacy unmeasured score | `meta-storm-burst-repulsion-hierophant` single target 9, carried as `UNMEASURED`; no Boss killer because that badge requires a signed `REVIEWED`/`VERIFIED` record |

The four campaign axes remain deliberately `null` rather than scored. Their
audit estimates rested on baseline mana fields that the already-fixed
in-progress revisions materially change; publishing the old estimates would
describe a route the guide no longer measures. They stay pending review rather
than being scored against stale data.

Boneshatter Juggernaut is the reference case for the migration: published
8/8/6/8 with campaign 6 `ESTIMATED`, and its medal falls from `S+` to `A`.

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
axes. Campaign leveling never enters it.

## 2. Changes by area

Relative to `f5cf7aa`, the worktree has 82 tracked files modified plus new files
listed below. All of it is uncommitted.

| Area | Files |
|---|---|
| Rating policy and audit | New `docs/RATINGS.md`, `docs/RATINGS-AUDIT.md` and this report; updated `README.md`, `docs/BUILD-REVIEW.md` |
| Core rating model | `src/core/builds/ratings.ts`, `types.ts`; new `ratingEvidence.ts`, `catalogueDigest.ts`, `seedHash.ts`, `seedIdentity.ts`, `pobNotes.ts`, `publish.ts` |
| Core tests | `ratings.test.ts`; new `ratings.compiled.test.ts`, `seedHash.test.ts`, `seedIdentity.test.ts`, `ratingLegacy.test.ts`, `pobNotes.test.ts`, `publish.test.ts` |
| Seeds and legacy baseline | 25 `src/builds/<id>.yaml` files; new `src/builds/config/rating-legacy.yaml`; `src/presets/schema/build.schema.json` |
| Generated data | 25 `src/generated/builds/<id>.json` files plus `index.json` |
| Compiler and pipeline | `scripts/builds/compile-builds.mjs`, `pool.mjs`, `verify.mjs`; new `scripts/builds/index.mjs`, `rebuild-index.mjs`, `sign-rating.mjs`; `package.json` script and `v0.92.0` version |
| UI | `src/ui/BuildPage.tsx`, `BuildsPage.tsx`, `RatingPanel.tsx`; new `src/ui/ratingView.ts`, `ratingPanel.test.ts`, `ratingView.test.ts` |
| Meta tests | `src/meta/builds.test.ts` |
| Release metadata | `package.json` `v0.92.0`; paired `src/changelog.ts` and `CHANGELOG.md` sections |
| Generator skill | 5 files in `agents/skills/poe-build-generator/` |
| Reviewer skill | 10 files in `agents/skills/poe-guide-reviewer/` |

The catalogue index is the canonical published list; it carries `ratingSummary`
per axis and the derived medal. Full records live in each build JSON as
`ratingEvidence`.

## 3. Resolved blockers and final review

The three earlier release blockers have concrete fixes in the worktree. Manual
end-to-end runs covered both a new high-score build and an existing seed with a
mechanics-only edit. An independent final reviewer returned **PASS on all
three**, with no release blockers remaining.

1. **The verifier now refreshes seed identity and authored derived fields.**
   In `scripts/builds/verify.mjs`, verification computes
   `currentSeedHash = seedHashFor(rawSeed, gearProfiles, budgets)` from the
   authored seed and writes `build.seedHash` before measuring. It also re-derives
   seed-owned fields through `compileSeedFields` (`Object.assign(build,
   fields.output)`, `build.ratings`, `build.steps`) and re-resolves
   `ratingEvidence`, the medal and the publish status after the gates are
   written. The catalogue index is rewritten from the detail files unless
   `--no-index` is passed. A mechanics-only edit can therefore go
   edit → verify → sign without a stale seed hash blocking the signer.

2. **The legacy fixture pins the complete baseline and allows new IDs.**
   `src/core/builds/ratingLegacy.test.ts` now defines the full pre-migration map
   inline and asserts `expect(manifest).toEqual(BASELINE)`, alongside key/value
   shape checks. The test `does not grow when new catalogue builds appear`
   requires new builds to have no legacy entry, while a separate test proves a
   genuinely new build with authored evidence passes without masquerading as
   legacy. A numeric-only or `UNMEASURED` score on a new build is still refused.

3. **The first-time high-score path is draft → verify → sign → compile.**
   `scripts/builds/compile-builds.mjs` passes
   `allowUnresolvedFacts: !build.gates`, so a first compile writes an unsigned
   `draft` without measurement facts. `scripts/builds/verify.mjs` attaches the
   gates and resolves the evidence; `scripts/builds/sign-rating.mjs` accepts that
   measured draft and binds the signature to its facts. A final compile then uses
   `buildPublishStatus` from `src/core/builds/publish.ts`, which returns
   `verified` only when the gates pass, the guide is publishable and every
   reviewed high claim is signed. The build stays `draft` until the human
   sign-off, so nothing is published ahead of the signature.

## 4. Validation

| Check | Result |
|---|---|
| `npm test` | 95 test files, 938 tests passed |
| `npm run typecheck` | passed |
| `npm run build` at `v0.92.0` | passed |
| Production artifact rerun | 90 generated and `public/builds` files byte-identical |
| Production artifact smoke, Firefox 161.0 | 73/73 checks passed at 1440×900 and 390×844; zero console errors, HTTP failures or horizontal overflow |
| Bridge acceptance, strict mode | 25 blueprints; 1,625 checks; 0 failures |
| Generator unit tests | 104 run, 3 skipped |
| Reviewer tests | 35 passed |
| `builds:patch-facts` | patch facts current, pinned PoB `v2.69.0` |
| `builds:calibrate:pool` | 150 must-pass, 10 must-fail, 1 ablation probe |
| `builds:verify:pool` | 25 builds; 176/176 checkpoint payloads passed; index remained `a1bc7bba52c45f78` |
| `builds:check:pool` | 25/25 builds load their published PoB codes |
| `builds:no-flasks:pool` | same 13 steps below floors as the known baseline; this is a validation report, not a second gate |
| Deterministic reruns | generated and `public/builds` output byte-stable |
| Browser smoke, existing UI build | 72 assertions passed on Firefox desktop and mobile; no console errors and no horizontal overflow |
| `git diff --check` | clean |
| `builds:publish-pobs` | not run |

The validation above covers the current 25-build corpus, the previous headless
smoke and the fresh production artifact. The artifact was rebuilt at `v0.92.0`;
90 generated and `public/builds` files were byte-identical across the rerun. A
fresh Firefox 161.0 smoke passed 73/73 checks at both 1440×900 and 390×844 with
zero console errors, HTTP failures or horizontal overflow. This report does not
claim a broader visual review.

The pinned identity is patch `3.30.0`, PoB `v2.69.0` and tree `3_30`.

## 5. What is not claimed

- No representative measured gameplay, no dated item or gear prices and no
  human sign-off were available. Every published rating therefore remains
  `ESTIMATED` or `UNMEASURED`; none is `REVIEWED` or `VERIFIED`.
- UI component tests, the earlier existing-build smoke and the fresh production
  artifact smoke passed. This report does not claim a broader visual review.
- The in-progress shared checkout was left alone; all work here is in the
  isolated `/tmp/opencode/buildpath-issue30` worktree.
- Local `v0.92.0` release metadata and paired changelogs are prepared in the
  worktree; no commit, tag, push, close, GitHub release or public PoB paste was
  made.

## 6. Release state

The corpus, gates, generated output, the three workflow fixes and the independent
final review pass; no release blockers remain. The implementation is ready for
commit and release. Local `v0.92.0` release metadata and paired
`src/changelog.ts`/`CHANGELOG.md` entries are prepared in the worktree.

The existing 25 builds remain unsigned: mostly labelled estimates, four campaign
axes unmeasured and one legacy Repulsion single-target score. Validation covers
the current 25-build corpus, the previous headless smoke and the fresh `v0.92.0`
production artifact: 90 generated and `public/builds` files were byte-identical,
and Firefox 161.0 passed 73/73 checks at both viewports with no errors or
overflow.

No commit, tag, push, close, release or publication has been performed.