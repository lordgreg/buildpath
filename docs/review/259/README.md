# Issue #259 — Window 3 filter experience checklist

Status: implementation in progress on `feat/poe2-filter-experience-259-v3`.
PR: [#268](https://github.com/lordgreg/exilefoundry/pull/268) (draft).
Primary source: owner scope supplied in the Window 3 execution prompt, together
with issue #259, plans, current code and available PR history.

## Identifier reconciliation

The repository, `docs/review/`, issue #259, and PR #268 history were searched
for the original R2-01–R2-28 and R3-01–R3-16 review records. They were not
present in the available sources. Issue #259 contains the Window 3 acceptance
list, not those numbered findings; PR #268 has no line-review comments. This
checklist therefore does not invent a mapping. The 44 original IDs remain
unmapped pending recovery of their source. The consolidated C01–C23 identifiers
below preserve the current authoritative requirements. Where this owner scope
supersedes prior palette-swatches, candidate-legend, or separate-PoE2-interface
directions, this checklist records the new requirement.

Status vocabulary:

- **Verified** — implemented and exercised in the browser or by the specified
  independent test.
- **Partial** — some behavior exists; the complete acceptance criterion is not
  met or evidence is incomplete.
- **Not implemented** — no adequate implementation/evidence found.
- **Blocked** — a named external dependency prevents completion.

## Consolidated acceptance checklist

| ID | Requirement | Initial status / evidence |
|---|---|---|
| C01 | Shared page header, title, filename, layout, and responsive structure; remove separate PoE2 filename input | **Partial** — both use `FilterPageHeader`; PoE2 shows a generated filename rather than an editable filename box. Desktop/mobile builder screenshots captured; full shared layout parity remains incomplete. |
| C02 | Empty fresh/reset state; mode-triggered defaults; only functional family/ascendancy/meta/verified modes | **Partial** — candidate selection applies defaults; supported mode/catalogue completeness and truthful verified-vs-draft distinction need audit. |
| C03 | Authoritative PoE2 families and pinned ascendancies; meaningful, distinct rules/priorities; remove DPS from verified selection cards in both games | **Not implemented** — current local PoE2 catalogue is a small fixture and does not establish the requested full catalogue. |
| C04 | Shared league selector and correct game leagues; preserve stale-data behavior; remove ordinary economy diagnostics | **Partial** — new shared `LeagueSelector.tsx` is used by both pages with matching dimensions, padding and chevron; PoE2 snapshot diagnostics were removed. Runtime interaction and stale-data behavior still need browser checks. |
| C05 | Shared eight themes, hidden until selected, names only, actual generated styling, persistence and custom-rule overrides | **Partial** — shared `ThemeSelector` now displays names/selection only and PoE2 hides it before a selection. Eight-theme parity is committed; theme persistence, emitted output and custom-rule overrides still need browser verification. |
| C06 | Shared summary and truthful concise status; relevant counters/download/copy/import/name; no save/folder card or repeated disclaimer in summary | **Partial** — PoE2 summary now includes rules/base counts and one download area; name/copy/import are ordered above folder controls. The summary implementations are still separate. |
| C07 | Inline and dedicated previews render the same compiled filter/match/style result with diverse representative items | **Partial** — PoE2 inline preview now uses the simulator's parsed sample pool, evaluator conversion, `lootLabelStyle`, and shared label class; unit test confirms shared results/styles. Diverse sample coverage and browser parity remain to verify. |
| C08 | One shared Save build/folder UI with ordered hierarchy, game-isolated persistence, share/import, save/restore, folder and download | **Partial** — both now use `SaveBuildFields`; PoE2 hierarchy is build name/save, share/import, restore list, then folder/download. Folder panels and saved-build persistence remain game-specific. |
| C09 | Dirty indicators, navigation cancellation, beforeunload, save/restore clearing, and real dialog testing | **Partial** — browser exercised dirty reset, save, and restore; restore opened the expected confirmation, and successful save cleared dirty state. Navigation cancellation, reload, tab close, and import still need tests. |
| C10 | Advanced rules collapsed by default/reset; shared disclosure and two-column responsive layout | **Partial** — both use `AdvancedRulesShell`; PoE2 defaults closed, places My rules/test left and locked rules right, and reset keys collapse both panels. Browser expansion was checked; responsive stacking and reset-to-collapsed still need verification. |
| C11 | Shared capability-based rule editor with game-valid fields, chips/templates, style controls, validation and locked-rule inspection | **Not implemented** — PoE2 editor remains a restricted independent implementation. |
| C12 | Development-only PoE2 compiler, presets and matcher with meaningful authoritative pinned-data differences; never production-enabled | **Partial** — isolated local candidate compiler exists, but only a small fixture is covered. Production isolation must be retained. |
| C13 | Clipboard-based Test an item using actual selected filter, matcher, style, visibility, area context and honest unsupported-data feedback | **Partial** — PoE2 pasted-item match is present and manually exercised for one class rule; broader clipboard formats and shared UX are incomplete. |
| C14 | Shared expandable generated source with filename/counts/copy; bytes identical to download | **Partial** — generated source is shown in PoE2; equality and shared presentation are unverified. |
| C15 | Shared install instructions with correct game-specific paths, game name and Steam app ID | **Partial** — `InstallInstructions.tsx` is shared by both builders; PoE2 injects application ID 2694490 and game-specific Windows/Linux path constants. Unit coverage passes; OS-specific client paths are not live-client verified. |
| C16 | Shared simulator layout/components and expanded, diverse, meaningful PoE2 item pool with visible/hidden outcomes | **Partial** — PoE2 uses shared `LootSimulator`; nine clipboard/build-evidenced sample labels are visible in builder and simulator. Matcher tests pass. Current starter rules show all nine, so hidden outcomes remain unavailable. |
| C17 | Shared rule-derived legend, minimap/style entries, sound/voice preview and configured alert playback on item click | **Partial** — PoE2 now uses shared rule-derived `SoundLegend`; simulator screenshot shows the adapted legend and nine labels. Unit tests cover legend data; browser playback/settings behavior is not verified. |
| C18 | Shared attractive Behaviour audit with real matcher outcomes, representative samples, search/filter/inspection | **Partial** — PoE2 audit exists; full feature parity and broad sample correctness need review. |
| C19 | Pin/game isolation/licensing, unverified PoE2 production exclusion, no production download/publish, preserve #233/#234 | **Partial** — production preview returns “Filter candidate unavailable” and “Behaviour audit unavailable”; dev-only candidate controls remain excluded. Game/pin isolation and #233/#234 regression checks still need explicit coverage. |
| C20 | Verify running server identity, exact routes, real rendered components/interactions, viewport parity, all browser flows and requested screenshot coverage | **Partial** — verified server PID 3894906 runs Vite from this worktree on `127.0.0.1:5175`; exercised builder, simulator and PoE2 audit routes at desktop/mobile sizes. Captures are in `/tmp/opencode/exilefoundry-poe2-filter-v3/`; full required interaction matrix remains incomplete. |
| C21 | Full tests, typecheck, build, diff check, focused compiler/matcher tests, browser regressions, production exclusion checks | **Partial** — `npm test` passed (1,813 Vitest tests plus 202 Node tests), `npm run typecheck`, `npm run build`, `git diff --check`, focused simulator fixture tests, and production-preview candidate-exclusion checks passed. Full navigation/import/audio and #233/#234 regressions remain. |
| C22 | Update PR description with implementation summary and checklist; monitor CI; preserve draft/no merge/publish/release | **Partial** — PR description now links this checklist and summarizes tests, caveats and remaining acceptance work. PR remains open/draft; CI `validate` is queued. |
| C23 | Keep checklist current, preserve prior commits, commit/push completed work, leave verified dev server running, provide direct builder/simulator URLs | **Verified** — commits `837de4b`, `739923a`, and `40750bf` are pushed; PR head is `40750bfd9ba062df17f95d433d15857bce5d0052`. Dev server remains on `127.0.0.1:5175`. Builder: `http://127.0.0.1:5175/poe2-filter.html#game=poe2`; simulator: `http://127.0.0.1:5175/demo.html#game=poe2`. |

## Superseding decisions recorded

- Theme cards show names and selected state only. The adjacent loot preview,
  not per-theme swatches, demonstrates palette output.
- Remove the PoE2 candidate-style legend; use the actual shared, rule-derived
  legend and authorized sound/voice previews.
- Reuse actual PoE1 builder, save, installation, simulator, and rule components
  where behavior is shared. Similar-looking independent PoE2 implementations
  do not satisfy parity.
- Development-only PoE2 rules may evolve from pinned authoritative data, but
  must remain excluded from production downloads and publication until the
  appropriate verification/owner authorization exists.
- No claim of live-client syntax, visuals, matching, or gameplay verification
  is made by offline tests or browser audio.

## Evidence log

- `fa819cf` was the initial reviewed head. Its full test suite (202 tests),
  typecheck, production build, and diff check passed before this checklist
  revision.
- Current Playwright captures are in `/tmp/opencode/exilefoundry-poe2-filter-v3/`
  with `window3-` filenames (empty/selected builder, save/rules, simulator and
  audit at desktop/mobile sizes). They are interim evidence and do not satisfy
  C20's full capture matrix.
- Browser smoke checks exercised PoE 2 selection, phase/name update, theme
  selection, reset, save/restore confirmation and advanced-rules expansion.
  PoE 1 builder and simulator rendered at mobile width without horizontal
  overflow or page errors. Production preview showed both PoE 2 candidate routes
  unavailable as intended.
- The task worktree is
  `/home/gregor/.cache/opencode/worktrees/exilefoundry/issue-259-poe2-filter-v3`.
- In-progress implementation adds shared league/theme/install/legend presentation,
  collapsible two-column PoE2 rules, and common item-label/match styling.
- A bounded simulator-fixture worker's `773cce1` was reviewed and integrated
  as `837de4b`. It adds evidence-bound fixtures and matcher tests. Unsupported
  categories remain explicit; it does not claim client visibility.
- The worktree cache measured approximately 19 GiB across repositories; this is
  an advisory cleanup warning, not a capacity blocker. Its backing filesystem
  is `/home` on Btrfs with approximately 1.5 TiB free.

Update the status and evidence row-by-row as implementation and verification
proceed. Do not mark a requirement Verified based only on source inspection.
