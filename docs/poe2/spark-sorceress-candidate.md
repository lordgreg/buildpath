# Spark Sorceress draft candidate

This is the preferred modeled candidate prepared for the existing PoE 2 build
verification lifecycle. It is separate from the historical tree, gear, and
controlled-comparison experiments. It is **uncalibrated, draft-only, and not
eligible for signing or publication**.

## Preferred setup

- **Class / ascendancy:** Sorceress / Chronomancer.
- **Tree:** the optimized connected campaign allocation is a subset of the
  endgame allocation. It uses 41/41 ordinary points at level 42 and 89/89 at
  level 90. The Chronomancer comparison adds four modeled ascendancy points in
  campaign and eight in endgame.
- **Ascendancy route:** campaign nodes `1579, 18678, 43128, 54194`; endgame
  extends this to `1579, 10731, 18678, 27990, 42035, 43128, 50219, 54194`.
- **Skill:** Spark with Rapid Casting I and Controlled Destruction.
- **Equipment:** checkpoint-specific Siphoning Wand / Frigid Wand, Lapis
  Amulet, Sapphire and Ruby Rings, life/resistance body armour, helmet, gloves,
  boots and belt. Exact modeled modifiers and item requirements are recorded in
  the evidence JSON. The duplicated historical wand affix was removed before
  fresh measurement.

## Pinned PoB2 results

| Checkpoint | Ordinary / ascendancy points | Hit DPS | EHP | Physical max hit | Mana regen / spend | Elemental resistances |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Campaign, level 42 | 41/41 · 4 modeled | 112.66 | 2,513.78 | 1,296 | 42.4 / 30.0 | 75% each |
| Endgame, level 90 | 89/89 · 8 modeled | 1,081.29 | 4,147.20 | 2,233 | 122.9 / 93.03 | 75% each |

These are modeled calculations using PoE 2 0.5.0 and PoB2 v0.23.1 commit
`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`; they are not gameplay results.
The Stormweaver comparison has the same modeled EHP and slightly higher mana
regeneration, but lower hit DPS at both checkpoints. Chronomancer is preferred
as the stronger balanced result, not as a global optimum.

Pinned verification found that the serialized Chronomancer codes used
`Sorceress2` in PoB2's numeric `ascendClassId` field, causing the parser to load
them as unascended. The corrected codes use numeric ascendancy ID `2` and were
remeasured with pinned PoB2. They report Sorceress / Chronomancer with the same
allocations and measured values; the original and corrected code hashes are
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

PoB2's ability to model four/eight ascendancy points does not establish trial
availability or completion at these checkpoints. Item availability, legality,
attainable rolls, acquisition, and actual gameplay performance also remain
unverified. Gem and modeled equipment level/attribute requirements are checked
against the measured character attributes; this does not prove item acquisition.
