# Spark Sorceress skill and equipment progression

Status: **uncalibrated, draft-only experiment**. The reproducible inputs and
modeled metrics are in
[`src/poe2/builds/experiments/spark-sorceress-skill-equipment-progression.json`](../../src/poe2/builds/experiments/spark-sorceress-skill-equipment-progression.json).

This is a standalone experiment for issue #70 workstream B: campaign/endgame
gem/support and equipment progression options for a Spark Sorceress,
independently of the passive tree. It proves only what pinned PoB2 data and
PoB2 can establish (resolved gem/requirements, item mod parsing, modeled
metrics) and explicitly marks item availability unknown where the source lacks
it.

## Game and measurement pin

- Game: Path of Exile 2 **0.5.0**
- Oracle: Path of Building 2 **v0.23.1**, commit
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`
- Patch hash: `846e6b9bd3176da6864c0abf5e74259cb6108f194b388ba52fa361e246c35aa7`
- All measurements are prior pinned PoB2 oracle runs committed on
  `feat/poe2-spark-point-legality-67`; no new oracle call was made for this
  experiment.

## What is established

Spark is a supported PoB2 gem at both checkpoints, with the same support group
(Rapid Casting I + Controlled Destruction). The enabled supports resolve and
the Intelligence attribute requirement is met at each checkpoint.

| Checkpoint | Gem level | Intelligence requirement | Measured Intelligence | Hit DPS | Mana cost | Mana unreserved | Life |
|---|---:|---:|---:|---:|---:|---:|---:|
| Campaign (level 42 scenario) | 10 | 65 | 65 | 59.8 | 21 | 344 | 582 |
| Endgame (level 90 scenario) | 20 | 157 | 165 | 354.33 | 75 | 756 | 1187 |

Equipment options modeled per checkpoint:

**Campaign (Siphoning Wand)**
- `weaponSet1MainHand`: Siphoning Wand — `+1 to Level of all Spell Skills`
- `amulet`: Lapis Amulet — `+50 Intelligence`

**Endgame (Frigid Wand + Intelligence rings)**
- `weaponSet1MainHand`: Frigid Wand — `+3 to Level of all Spell Skills`, `45% increased Mana Regeneration Rate`
- `amulet`: Lapis Amulet — `+50 Intelligence`
- `ring1`: Sapphire Ring — `+40 Intelligence`
- `ring2`: Ruby Ring — `+40 Intelligence`

Modeled metrics are per-checkpoint PoB2 calculator results. `manaUnreserved`
depends on the assumed equipment and reservation setup at each checkpoint; it is
a modeled value, not an item availability or acquisition claim.

Item mod parsing: parser diagnostics were not retained from the prior
measurement and parsing was not independently re-verified (no PoB2 call was
made; the PoB2 slot is owned by the coordinator). The listed wand and
Intelligence modifiers are pinned-data-supported scenario assumptions only,
not a parsing claim.

## What is NOT established (explicitly unknown)

- **Quest availability:** no per-act quest-reward gem or item source data is in scope.
- **Vendor availability:** no vendor inventory data is established.
- **Drop availability:** no drop-source or area data is established.
- **Market availability:** no poe.ninja or trade data is established; the poe.ninja builds API is closed to third parties.
- **Attainable roll values:** the specific affix rolls above are scenario assumptions for measurement only.
- **Passive tree:** no tree allocation, point-budget, or respec claim is made; tree legality is tracked separately under #67.
- **Live-client behavior / gameplay quality:** PoB2 calculator results are not live-client observations.

These availability statements apply to Siphoning Wand, Frigid Wand, Lapis
Amulet, Sapphire Ring, Ruby Ring, and Spark at level 10 and level 20.

## Boundary

This experiment does not calibrate gates, set ratings, promote a build, or
make any publication claim. It is draft-only and does not satisfy production
verification eligibility. No GitHub status, PR, or publication was produced
for it.

## Reproduction

The experiment JSON is pure data and requires no runtime. To re-run the
underlying PoB2 measurements the pinned PoB2 checkout, LuaJIT, and `lua-utf8`
runtime would be needed (the Docker/PoB2 slot is owned by the coordinator and
was not used here).
