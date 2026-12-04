# Spark Sorceress draft candidate

This is the preferred modeled candidate prepared for the existing PoE 2 build
verification lifecycle. It is separate from the historical tree, gear, and
controlled-comparison experiments. It is **uncalibrated, draft-only, and not
eligible for signing or publication**.

The lifecycle seed is
[`spark-sorceress-chronomancer-draft.json`](../../src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json).
It binds the two checkpoint codes, complete passive allocations, selected
Chronomancer nodes, enabled gem names, equipment requirement names and the
checkpoint-specific equipment profiles below. The unascended seed and
measurements remain in `experiments/` as historical baseline evidence.

## Preferred setup

- **Class / ascendancy:** Sorceress / Chronomancer.
- **Tree:** the optimized connected campaign allocation is a subset of the
  endgame allocation. It contains 41 ordinary allocations at level 42 and 89 at
  level 90; these are authored allocations, not evidence that those point totals
  are available or legal at those levels. The Chronomancer comparison adds four
  modeled ascendancy points in campaign and eight in endgame.
- **Ascendancy route:** campaign nodes `1579, 18678, 43128, 54194`; endgame
  extends this to `1579, 10731, 18678, 27990, 42035, 43128, 50219, 54194`.
- **Skill:** Spark with Rapid Casting I and Controlled Destruction; Inevitable
  Agony is enabled at endgame only.
- **Equipment:** checkpoint-specific Siphoning Wand / Frigid Wand, Lapis
  Amulet, Sapphire and Ruby Rings, life/resistance body armour, helmet, gloves,
  boots and belt. Exact modeled modifiers and item requirements are recorded in
   the evidence JSON. The duplicated historical wand affix was removed before
   fresh measurement.

Campaign enables Spark level 10 with Rapid Casting I and Controlled
Destruction. Endgame enables Spark level 20 with those supports plus Inevitable
Agony. The seed records this distinction instead of implying every support is
active at both checkpoints.

## Pinned PoB2 results

| Checkpoint | Ordinary / ascendancy points | Hit DPS | EHP | Physical max hit | Mana regen / spend | Elemental resistances |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Campaign, level 42 | 41 allocated · 4 modeled ascendancy | 112.66 | 2,513.78 | 1,296 | 42.4 / 30.0 | 75% each |
| Endgame, level 90 | 89 allocated · 8 modeled ascendancy | 1,081.29 | 4,147.20 | 2,233 | 122.9 / 93.03 | 75% each |

These are modeled calculations using PoE 2 0.5.0 and PoB2 v0.23.1 commit
`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`; they are not gameplay results.
The Stormweaver comparison has the same modeled EHP and slightly higher mana
regeneration, but lower hit DPS at both checkpoints. Chronomancer is preferred
as the stronger balanced result, not as a global optimum.

The first lifecycle import caught an identity defect in the comparison's
serialized PoB2 codes: `Sorceress2` had been written in the numeric
`ascendClassId` field, so the pinned parser treated the build as unascended.
The preferred Chronomancer codes were corrected to the pinned tree's numeric
ascendancy ID and freshly remeasured. PoB2 now reports Sorceress /
Chronomancer; allocations, skill/equipment requirement names and the measured
values above are unchanged. The original code hashes and corrected hashes are
retained in the comparison evidence. The separate unascended baseline remains
unchanged.

## Evidence and limits

- [`spark-sorceress-optimized-strong-candidate.json`](../../src/poe2/builds/experiments/spark-sorceress-optimized-strong-candidate.json)
  preserves the non-ascendancy optimized candidate and fresh source baseline.
- [`spark-sorceress-ascendancy-comparison.json`](../../src/poe2/builds/experiments/spark-sorceress-ascendancy-comparison.json)
  preserves the Chronomancer and Stormweaver comparisons, PoB2 codes, and
  measurement hashes.
- [`spark-sorceress-strong-equipment-candidate.json`](../../src/poe2/builds/experiments/spark-sorceress-strong-equipment-candidate.json)
  records the checkpoint-specific equipment profiles and provenance.

## Lifecycle boundary

- `npm run poe2:builds:drafts` compiles the authored seed with empty verification
  checkpoints and an empty catalogue index. The artifact remains unverified.
- `npm run builds:verify:poe2 -- --drafts` performs pinned PoB2 code, identity,
  allocation, gem-name and equipment-requirement checks without evaluating
  gates. Its report is marked `draft`, with checkpoints not passed and no gate
  checks; the compiler cannot promote that report.
- The production verifier still requires authored gates. No thresholds are
  calibrated for this candidate, so production verification, signing and
  publication remain blocked. Review evidence and five editorial ratings are
  also absent.
- `BuildGuide` can render the compiled draft directly for local review. The
  production guide route selects only entries in the verified catalogue index;
  this candidate is deliberately absent from that index.
- Pin-based verification requires the separately installed PoB2 source and
  Lua-UTF8 runtime. The draft-only command must be run in that environment;
  code shape validation and draft compilation are not substitutes.

PoB2's ability to model four/eight ascendancy points does not establish trial
availability or completion at these checkpoints. Item availability, legality,
attainable rolls, acquisition, and actual gameplay performance also remain
unverified. Gem and modeled equipment level/attribute requirements are checked
against the measured character attributes; this does not prove item acquisition.
