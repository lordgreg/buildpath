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
| C01 | Shared page header, title, filename, layout, and responsive structure; remove separate PoE2 filename input | **Partial** — `Wizard.tsx` and `Poe2Builder.tsx` use similar two-column layouts, but they are independently authored and PoE2 header/controls still differ. |
| C02 | Empty fresh/reset state; mode-triggered defaults; only functional family/ascendancy/meta/verified modes | **Partial** — candidate selection applies defaults; supported mode/catalogue completeness and truthful verified-vs-draft distinction need audit. |
| C03 | Authoritative PoE2 families and pinned ascendancies; meaningful, distinct rules/priorities; remove DPS from verified selection cards in both games | **Not implemented** — current local PoE2 catalogue is a small fixture and does not establish the requested full catalogue. |
| C04 | Shared league selector and correct game leagues; preserve stale-data behavior; remove ordinary economy diagnostics | **Partial** — game-specific controls exist; actual shared selector parity and diagnostic removal need verification. |
| C05 | Shared eight themes, hidden until selected, names only, actual generated styling, persistence and custom-rule overrides | **Partial** — eight-theme parity is committed; user now supersedes palette swatches. Verify controls, persistence, generated output and override behavior after consolidation. |
| C06 | Shared summary and truthful concise status; relevant counters/download/copy/import/name; no save/folder card or repeated disclaimer in summary | **Partial** — recent work simplified summary and removed duplicate download; still independently implemented, and complete matching behavior is unverified. |
| C07 | Inline and dedicated previews render the same compiled filter/match/style result with diverse representative items | **Not implemented** — PoE2 preview and simulator have separate candidate paths; parity and shared rendering are not established. |
| C08 | One shared Save build/folder UI with ordered hierarchy, game-isolated persistence, share/import, save/restore, folder and download | **Partial** — PoE1 `SaveBuildPanel` is reused for PoE1; PoE2 still has separate save/folder/saved-build panels. |
| C09 | Dirty indicators, navigation cancellation, beforeunload, save/restore clearing, and real dialog testing | **Partial** — both builders have `beforeunload` handlers and reset/load/import confirmations. Browser test covered reset confirmation only; navigation, reload, tab close and save/restore need tests. |
| C10 | Advanced rules collapsed by default/reset; shared disclosure and two-column responsive layout | **Partial** — shared shell exists; PoE2 currently has an independent panel and disclosure reset/columns need verification. |
| C11 | Shared capability-based rule editor with game-valid fields, chips/templates, style controls, validation and locked-rule inspection | **Not implemented** — PoE2 editor remains a restricted independent implementation. |
| C12 | Development-only PoE2 compiler, presets and matcher with meaningful authoritative pinned-data differences; never production-enabled | **Partial** — isolated local candidate compiler exists, but only a small fixture is covered. Production isolation must be retained. |
| C13 | Clipboard-based Test an item using actual selected filter, matcher, style, visibility, area context and honest unsupported-data feedback | **Partial** — PoE2 pasted-item match is present and manually exercised for one class rule; broader clipboard formats and shared UX are incomplete. |
| C14 | Shared expandable generated source with filename/counts/copy; bytes identical to download | **Partial** — generated source is shown in PoE2; equality and shared presentation are unverified. |
| C15 | Shared install instructions with correct game-specific paths, game name and Steam app ID | **Not implemented** — PoE2 install panel is separate; Windows and Linux/Proton paths have not been independently validated here. |
| C16 | Shared simulator layout/components and expanded, diverse, meaningful PoE2 item pool with visible/hidden outcomes | **Not implemented** — PoE2 simulator remains separate and has a four-item sample pool. |
| C17 | Shared rule-derived legend, minimap/style entries, sound/voice preview and configured alert playback on item click | **Not implemented** — current PoE2 candidate-style legend/local cue conflicts with this scope and must be replaced. |
| C18 | Shared attractive Behaviour audit with real matcher outcomes, representative samples, search/filter/inspection | **Partial** — PoE2 audit exists; full feature parity and broad sample correctness need review. |
| C19 | Pin/game isolation/licensing, unverified PoE2 production exclusion, no production download/publish, preserve #233/#234 | **Partial** — local candidate is labeled unverified and existing production guardrails remain; dedicated regression/exclusion checks are required. |
| C20 | Verify running server identity, exact routes, real rendered components/interactions, viewport parity, all browser flows and requested screenshot coverage | **Partial** — server `127.0.0.1:5175` served both pages; prior screenshots cover only selected builder/simulator views, not all required states. Server process cwd/command and comprehensive screenshot set remain to verify. |
| C21 | Full tests, typecheck, build, diff check, focused compiler/matcher tests, browser regressions, production exclusion checks | **Partial** — latest known `npm test` (202), `npm run typecheck`, `npm run build`, and `git diff --check` passed at `fa819cf`; subsequent changes require reruns and scope-specific tests. |
| C22 | Update PR description with implementation summary and checklist; monitor CI; preserve draft/no merge/publish/release | **Partial** — PR is open and draft at `fa819cf`; no checks were reported at that head. PR description has not been updated to reference this checklist. |
| C23 | Keep checklist current, preserve prior commits, commit/push completed work, leave verified dev server running, provide direct builder/simulator URLs | **Partial** — existing commits preserved; recent changes pushed. Checklist created now; final server/HEAD/URL verification remains. |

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
- Prior Playwright captures are in `/tmp/opencode/exilefoundry-poe2-filter-v3/r2-review/`.
  They are interim evidence only and do not satisfy C20's full capture matrix.
- The task worktree is
  `/home/gregor/.cache/opencode/worktrees/exilefoundry/issue-259-poe2-filter-v3`.
- The worktree cache measured approximately 19 GiB across repositories; this is
  an advisory cleanup warning, not a capacity blocker. Its backing filesystem
  is `/home` on Btrfs with approximately 1.5 TiB free.

Update the status and evidence row-by-row as implementation and verification
proceed. Do not mark a requirement Verified based only on source inspection.
