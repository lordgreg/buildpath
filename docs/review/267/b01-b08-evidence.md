# Build Generation v3 owner acceptance evidence (B01–B08)

This records implementation evidence for the owner-supplied acceptance
checklist on #267. It is not a publication approval or a replacement
certification system. Spark remains a draft; no guide is promoted by this
evidence.

## B01 — Playable early progression and legal point budgets

**Status: Pass with acquisition uncertainty explicitly retained.**

- Spark has a level-1 starting snapshot and a new level-10 campaign snapshot,
  followed by the level-36 Spark level-10 scenario.
- At level 10 the pinned PoB2 report records 9 ordinary points, 0 ascendancy
  points, and 0 weapon-set points. The tree is connected and uses exactly the
  nine ordinary points available under the pinned level-based rule.
- The level-10 Spark gem is conditional: acquisition at that level is
  unverified. The guide says to keep using the actually granted skill unless
  an Uncut Skill Gem has offered Spark. The level-36 setup separately records
  the character-level and Intelligence requirements for Spark level 10.
- Evidence: `src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json`,
  `src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json`,
  `src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json`,
  `scripts/poe2/builds/spark-level-100.test.mjs`.

## B02 — Three-phase progression with meaningful substeps

**Status: Pass for the Spark reference draft.**

- The guide retains the Leveling / Campaign, Maps, and Endgame roots. The
  added early-campaign snapshot brings the draft to ten authored checkpoints;
  the browser regression checks every authored checkpoint in sequence.
- The steps represent actual skill, trial, mapping, gear-requirement, and
  endgame transitions rather than extra measured ROOT checkpoints.
- Evidence: Spark seed `progression` and `presentation.steps`; `scripts/browser/spark-guide.mjs`.

## B03 — Complete tree snapshots and ordered legal allocation deltas

**Status: Pass for migrated/reference data covered here.**

- Spark verification contains a complete allocation per checkpoint, ordered
  additions/refunds, and exact point accounting. The level-10 regression
  checks the connected tree and nine-point budget.
- Arc and Boneshatter emit checkpoint-bound PoE1 allocations and ordered
  allocation/refund data under the opt-in migration field. The contract and
  examples are documented in `docs/review/window1-allocation-contract.md`.
- The other 22 PoE1 guides remain on their existing allocation behavior until
  migrated; no inferred level-100 band is applied to those legacy seeds.

## B04 — Exact ascendancy, jewel, and checkpoint evidence

**Status: Pass for Arc and Boneshatter; pass for Spark's measured award state.**

- Arc and Boneshatter generated measurements bind ordinary-tree allocations,
  ascendancy node IDs, jewel evidence, and measured checkpoint IDs to their
  PoB configurations.
- Spark's report records 0/2/4/4/8/8 ascendancy points over the relevant
  checkpoints; trial acquisition remains conditional and is not inferred
  from a character level.
- Evidence: `src/generated/builds/arc-elementalist.json`,
  `src/generated/builds/boneshatter-juggernaut.json`, Spark verification JSON,
  and `scripts/builds/pob/verify-build.lua`.

## B05 — Measured configurations and realistic level-100 endpoints

**Status: Pass for the measured checkpoints; acquisition remains scenario-based where stated.**

- Pinned PoB reports Arc level 100 at 685,361 DPS / 7,378 life / 56,629 EHP
  and Boneshatter level 100 at 580,996 DPS / 7,912 life / 46,765 EHP.
- Spark's pinned PoB2 draft ends at level 100 with 99 ordinary points and
  8 Chronomancer points. These are measurements of the authored
  configurations, not proof of global optimality or automatic item/trial
  acquisition.
- Evidence: generated PoE1 build artifacts and
  `src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json`.

## B06 — Correctness and regression validation

**Status: Pass.**

- A regression test prevents legacy level-100 steps from inheriting the new
  `level-100` budget unless a seed opts into allocation-delta migration. This
  addresses the Storm Burst CI oracle failure (`plan swap cannot remove node
  3644`) without weakening tree validation.
- PoE2 verification now supports checkpoint-specific support subsets, allowing
  early Spark snapshots to measure no supports while retaining exact gem and
  compatibility checks.
- Focused Spark verification/compilation tests and the full `npm test` suite
  passed after these changes.
- `npm run build`, `npm run typecheck`, pinned PoB verification, all 25 PoB
  code checks, pinned PoB2 draft verification, and the PoE2 code round-trip
  check passed.
- CI still needs to run on the pushed follow-up commit.

## B07 — Desktop/mobile guide and tree behavior

**Status: Pass.**

- The browser regression covered desktop 1365×900 and mobile 375×812, every
  authored checkpoint including the new level-10 snapshot, tree transitions,
  selected-step synchronization, and viewport behavior.
- Both viewports completed 149 network requests with zero console, page, or
  network errors. Refreshed screenshots are in `docs/review/spark-guide/`.
- Do not expand the catalogue on the basis of this document; owner review of
  the Spark reference remains required.

## B08 — Draft isolation, migration boundary, and publication safety

**Status: Pass.**

- Spark remains draft-only and is excluded from catalogue-eligible output.
- Allocation-delta emission is opt-in. The remaining 22 PoE1 guides are
  deferred; existing stable guide IDs and legacy allocation behavior are
  preserved.
- No publication, merge, or automatic promotion is authorized by this work.
- Evidence: draft compilation output, opt-in seed fields, PR #269 draft state,
  and the repository's existing publication controls.

## Outstanding validation

- The local verification matrix is complete. Push the follow-up to draft PR
  #269 and wait for CI. Keep the PR draft and do not merge or publish.
