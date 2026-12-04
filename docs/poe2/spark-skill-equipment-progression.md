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

## Spark guide source audit (2026-12-04)

This audit records the smallest useful source-backed subset for the two
existing Spark checkpoints. “Confirmed” below means present in the cited
source; it does not upgrade the draft or prove that a player can acquire the
thing in a particular campaign area. It refers to the current
[`spark-sorceress-chronomancer-draft` lifecycle seed](../../src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json)
and its level-42/level-90 checkpoints. The earlier metrics in this document
remain a separate historical experiment; no new PoB2 measurement was run for
this source audit.

### Confirmed facts

| Fact | Source and conclusion | Boundary |
|---|---|---|
| Skill/support acquisition object | GGG's [PoE 2 Build Planner file format](https://www.pathofexile.com/developer/docs/game#buildplanner) says a build skill is accessible from an **Uncut Skill Gem** and support skills from an **Uncut Support Gem**. | This confirms the item type used to access the skills, not where/when the campaign awards or drops the uncut gems. |
| Spark level requirements | Pinned PoB2 v0.23.1 `src/Data/Skills/act_int.lua` records Spark level 10 at character level 36 and level 20 at character level 90 ([pinned source](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills/act_int.lua#L19893-L19928)). Thus the authored level-42 and level-90 checkpoints meet those modeled level gates. | PoB2 game-data evidence, not an acquisition or live-client observation. The separate Intelligence requirements are the existing pinned oracle facts in the seed/report. |
| Support level requirements | The same pinned PoB2 source records Rapid Casting I and Controlled Destruction as level-1 supports with `levelRequirement = 0` ([Rapid Casting I](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills/sup_int.lua#L7534-L7563), [Controlled Destruction](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills/sup_int.lua#L2178-L2190)). | This is the support level gate, not evidence that the campaign has granted either support gem by a given checkpoint. |
| Campaign side-quest point rewards represented in PoB2 | Pinned PoB2 [`src/Data/QuestRewards.lua`](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/QuestRewards.lua) records +2 **Weapon Set Passive Skill Points** for Crowbell (Hunting Grounds), Una's Lute (Ogham Farmlands), Kabala (Keth), The Final Letter (Deshar), Mighty Silverfist (Jungle Ruins), Blood Sacrifice (Aggorat), Blind Beast (Isle of Kin), Hinekora (Trial of the Ancestors), Oswin (Wolvenhold), Clearing the Way (Khari Bazaar), Abominable Yeti (Howling Caves), and Siege of Oriath (Kingsmarch). The pinned [point model](../../src/poe2/builds/experiments/pob2-point-model.json) classifies these as weapon-set points and totals 24 across all 12 rows. | These are PoB2-maintained quest facts, not an official GGG reward table or proof the quest/reward is available/completed in the 0.5.0 client. The Spark seed assigns no weapon-set nodes, so it does not spend them. |
| Equipment base requirements | Pinned RePoE PoE 2 `base_items.json` (commit `4eb0262760c83dde068921479bfa689bb9d576cd`, export `0.5.5.10`) lists the exact bases and base requirements below. ([Siphoning Wand](https://github.com/repoe-fork/poe2/blob/4eb0262760c83dde068921479bfa689bb9d576cd/data/base_items.json), [Frigid Wand](https://github.com/repoe-fork/poe2/blob/4eb0262760c83dde068921479bfa689bb9d576cd/data/base_items.json), other rows in the same pinned file.) | `drop_level` and `release_state` are source metadata; neither proves a base drops in a campaign area or is purchasable. Character level/attribute requirements are not acquisition evidence. |
| Relevant modifier tiers | Pinned PoB2 `src/Data/ModItem.lua` records modifier classes and roll ranges; pinned RePoE `mods_by_base.json` records per-base modifier pools and item-level tier thresholds. The candidate's model item levels 42/79 meet the exported thresholds for its chosen rolls: campaign +50 Life (24), +80 Life (38), +24% resistance (36–38), +20 Intelligence (33), +30–38% mana regeneration (29), and +1 spell level (5); endgame +140–195 Life (60–75), +35% resistance (60), +33 Intelligence (74), +45–55% mana regeneration (42–55), and +3 spell levels (55). Sources: [PoB2 ModItem.lua](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/ModItem.lua) and [RePoE mods_by_base.json](https://github.com/repoe-fork/poe2/blob/4eb0262760c83dde068921479bfa689bb9d576cd/data/mods_by_base.json). | This establishes that the pinned exports contain compatible base/modifier pools and tiers for the authored scenario. It does not prove a drop, crafting-material availability, market availability, or obtaining the combination at a checkpoint. |
| Respec need for this route | Comparing the authored node arrays in the Spark seed, every level-42 allocated node remains allocated at level 90 (zero removed nodes). | This specific route therefore does not call for a passive refund to move between these two authored allocations. It does not establish respec NPC availability/cost for a changed route. |

#### Spark equipment base requirements from the pinned RePoE export

“Base level” below is the exported character-level requirement; `drop_level` is
the export's base metadata. They are intentionally not described as an
acquisition location.

| Checkpoint / base | `drop_level` | Character level requirement | Intelligence requirement |
|---|---:|---:|---:|
| Campaign — Siphoning Wand | 11 | 11 | 23 |
| Campaign — Hexer's Robe | 11 | 11 | 21 |
| Campaign — Wicker Tiara | 10 | 10 | 17 |
| Campaign — Intricate Gloves | 33 | 33 | 42 |
| Campaign — Silk Slippers | 27 | 27 | 38 |
| Campaign — Lapis Amulet | 8 | none listed | none |
| Campaign — Sapphire Ring | 12 | none listed | none |
| Campaign — Ruby Ring | 8 | none listed | none |
| Campaign — Linen Belt | 1 | none listed | none |
| Endgame — Frigid Wand | 45 | 45 | 80 |
| Endgame — Silk Robe | 22 | 22 | 37 |
| Endgame — Vaal Gloves | 75 | 75 | 94 |

All listed bases meet the modeled character-level/Intelligence values at the
seed's level-42/Intelligence-95 and level-90/Intelligence-172 checkpoints.
This only checks requirements against the exported base rows.

### Facts still unavailable for this first guide

| Requested fact | What was checked | Result |
|---|---|---|
| Quest/vendor/drop source and first available checkpoint for Spark, Rapid Casting I and Controlled Destruction | GGG Build Planner schema; pinned PoB2 gem/skill records; pinned RePoE `skill_gems.json`. RePoE rows contain identifiers, `crafting_level`, tags and `release_state`, but no campaign quest/vendor reward mapping. | The uncut-gem acquisition object and level gates are confirmed; act/quest/vendor availability is **unknown**. Do not infer it from `release_state` or `crafting_level`. |
| Actual campaign passive-point reward schedule and checkpoint completion | PoB2's pinned `QuestRewards.lua` provides the 12 named +2 weapon-set-point rows above, and the point model explicitly treats them as weapon-set points. GGG's official [PoE 2 data-export documentation](https://www.pathofexile.com/developer/docs/data) says the passive tree is the exception to its lack of official in-game data exports. The Spark report's point accounting is explicitly `estimated`, `gameLegality: not-established`. | The source-backed PoB2 list is usable as a candidate reference, but not an official or live 0.5.0 reward/completion proof. No source establishes which listed quests the level-42 Spark character has completed, and the model does not prove the ordinary passive-point budget is legal. The 41/89 ordinary-point counts remain estimates, not quest facts. |
| Which ascendancy trials, trial-item requirements, unlock conditions, and awards grant the 4/8 modeled Chronomancer points | The pinned tree and PoB2 report show the selected ascendancy nodes/counts only; the report marks `ascendancyTrialAwards: unknown`. GGG's public data export does not include trial progression. | Trial sequence, availability, requirements and awards remain **unknown**; do not state that the modeled 4/8 points are attainable. |
| Base/mod acquisition at level-42 and level-90 progression checkpoints | Pinned base and modifier tables were checked as above. The exported `drop_level`, item-level thresholds and spawn-pool metadata are not area/drop observations. | The profile's exact bases and rolls are valid as **scenario inputs**, but their campaign/endgame acquisition and checkpoint availability remain **unknown**. |
| Respec NPC/feature availability and cost | The current Spark allocations have no removed nodes, so this transition requires no refund on the authored route. No version-matched authoritative source for the respec feature/cost was available from the checked sources. | Not needed for this exact route transition; NPC, availability, and cost remain **unknown** if a future route needs refunds. |

### Sources checked and version boundary

- **GGG official:** the Build Planner format and data-export pages above were
  reachable. GGG states it does not officially publish general in-game data
  outside supported APIs; the passive tree is the exception. The [official
  0.5.5h patch-note thread](https://www.pathofexile.com/forum/view-thread/4016665)
  was also checked, but it does not supply these acquisition/reward tables and
  is not the repository's pinned `0.5.0` target.
- **Pinned local data:** PoB2 v0.23.1 commit
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`; RePoE export 0.5.5.10 commit
  `4eb0262760c83dde068921479bfa689bb9d576cd`. The PoB2 point-model source
  evidence pins `src/Data/QuestRewards.lua` at SHA-256
  `66429f8ef76747aecf0a449dc898fc749a499f066711b08a4e5cd7a6690b35af`.
- **PoE 2 Wiki:** direct reads were attempted for [Spark](https://www.poe2wiki.net/wiki/Spark),
  [Rapid Casting I](https://www.poe2wiki.net/wiki/Rapid_Casting_I),
  [Controlled Destruction](https://www.poe2wiki.net/wiki/Controlled_Destruction),
  [campaign quests](https://www.poe2wiki.net/wiki/Campaign_quest),
  [passive skill points](https://www.poe2wiki.net/wiki/Passive_skill_point),
  [Trial of the Sekhemas](https://www.poe2wiki.net/wiki/Trial_of_the_Sekhemas),
  [Trial of Chaos](https://www.poe2wiki.net/wiki/Trial_of_Chaos),
  [Siphoning Wand](https://www.poe2wiki.net/wiki/Siphoning_Wand),
  [Frigid Wand](https://www.poe2wiki.net/wiki/Frigid_Wand),
  [modifiers](https://www.poe2wiki.net/wiki/Modifiers), [respec](https://www.poe2wiki.net/wiki/Respec),
  and [gold](https://www.poe2wiki.net/wiki/Gold). Each returned the
  site's Anubis JavaScript anti-bot interstitial rather than article content;
  no claim below is sourced from those pages.

The repo contract remains pinned to game version **0.5.0**, while the available
RePoE export is **0.5.5.10**, the checked official patch notes are **0.5.5h**,
and PoB2 is **v0.23.1**. Equivalence among these labels is not established.
These records are therefore usable as pinned-source evidence for data fields
and modeled requirements, but not as proof of campaign facts for 0.5.0.
Changing that target requires explicit patch approval under the repository
policy. Until then, the Spark candidate remains draft-only.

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
