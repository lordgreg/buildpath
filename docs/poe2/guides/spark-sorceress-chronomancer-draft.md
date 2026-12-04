# Spark Sorceress → Chronomancer

**Draft for PoE 2 0.5.0 · PoB2 v0.23.1. Not a verified or production guide.**

This is a no-trade, campaign-to-endgame route built around the existing Spark
Sorceress candidate. It gives a practical default setup and measured
level-42/level-90 snapshots. It does **not** claim that the snapshots' passive
points, Chronomancer trials, or exact rare items are attainable at those
checkpoints. The campaign-to-maps bridge is not yet source-verified or measured.

The shared draft guide renders the two exact PoB2 snapshots, their tree, skills,
gear, attributes and measurements at the PoE 2 Builds page in a local
development build. The branch does not add the draft to the verified catalogue.

## Character creation and opening

1. Create a **Sorceress**. Chronomancer is the intended ascendancy, not a
   character-creation choice; use the Sorceress setup until an in-game trial
   actually grants ascendancy points.
2. Make **Spark** the main skill when you have an Uncut Skill Gem that can
   select it. GGG documents uncut skill gems as the way to access skills in its
   [Build Planner file format](https://www.pathofexile.com/developer/docs/game#buildplanner).
   PoE2DB currently lists Spark from an Uncut Skill Gem (Level 1), but that
   page is not a versioned 0.5.0 snapshot. Treat the exact first quest/vendor
   source and timing as unconfirmed; if Spark is not an available choice yet,
   keep playing with a currently usable spell rather than assuming a reward.
3. Use a wand you already have. The measured profiles use a one-handed wand and
   no off-hand item; neither an exact wand base nor a rare roll is a prerequisite
   for following the skill plan.
4. Link Spark to **Rapid Casting I** and then **Controlled Destruction** as
   compatible support gems become available. PoB2 records both supports with
   character-level requirement 0, but that is not proof of when an Uncut
   Support Gem can be obtained. An empty support slot is preferable to delaying
   the main skill for an unverified reward.
5. Keep Spark at a level the character can equip. The pinned PoB2 data records
   Spark level 10 at character level 36 with 65 Intelligence, and level 20 at
   character level 90 with 157 Intelligence. Do not make the level-20 switch
   until **both** requirements are met. The measured endgame snapshot has 172
   Intelligence.

## Campaign progression

### While levelling

- Keep Spark as the plan's damage skill once it is available. Add Rapid Casting
  I and Controlled Destruction one at a time when you actually have each
  compatible support gem. Their first campaign reward/vendor source is
  unresolved for the pinned target.
- Spend only passive points the game has actually awarded. Use the campaign
  tree shown in the draft guide as a destination reference, not permission to
  allocate the full level-42 tree early. The report's 41 ordinary points are
  measured allocations; the available ordinary-point budget and quest completion
  at that level are not established.
- For gear, keep the best usable wand and fill armour slots with items that
  improve your actual survivability and attributes. The exact rares in the
  PoB2 snapshot are measurement inputs, not a shopping list. Prefer a simple
  upgrade you already found over waiting for an exact base or roll.
- Keep the passive route connected. The authored campaign allocation is a
  subset of the endgame allocation, so this route requires **no passive refunds
  between these two snapshots**. This says nothing about respec access or cost
  if you choose a different route.
- Do not spend modeled Chronomancer points until the client has awarded them.
  The draft's four campaign ascendancy points have no verified trial award or
  timing evidence.

### Level-42 campaign snapshot

The first reproducible checkpoint is `campaign-level-42`: Spark level 10,
Rapid Casting I, Controlled Destruction, the authored campaign tree and a
scenario rare set. At this checkpoint the pinned oracle measured 95
Intelligence against Spark's 65 requirement. It also measured 1,107 Life, 330
Energy Shield, 75% Fire/Cold/Lightning Resistance, 112.66 Spark hit DPS, and
2,786.03 modeled EHP.

These are calculator outputs for the exact attached code and items—not a
campaign performance promise. In particular, the 41 ordinary / 4 ascendancy
allocations are not proven attainable at this level. The seed has no calibrated
gates.

## Campaign-to-endgame transition

The exact measured trees are nested: the endgame tree removes **zero** nodes
from the campaign tree and adds 52 (48 ordinary and four Chronomancer nodes in
the current model). The player's route is therefore to keep the campaign
allocation and add only nodes for points actually earned. The current evidence
does not identify the ordinary quest reward schedule or prove that either
checkpoint has its modeled point total.

Keep the same Spark/support group. The measured code changes Spark from level
10 to level 20 and changes equipment. Level the gem only when its character
level and Intelligence requirements are both satisfied. If Intelligence is
short, keep the lower gem level; do not copy the modeled amulet/rings/wand
blindly.

Chronomancer's measured campaign nodes are:

- **Cooldown Recovery Rate**
- **Buff Expiry Rate**
- **Skill Speed and Area of Effect**
- **Cast Speed**

The endgame code adds the Chronomancer nodes **Quicksand Hourglass** and
**Inevitability** among its eight modeled ascendancy points. Quicksand Hourglass
grants Sands of Time; Inevitability grants **Inevitable Agony**, which is a
tree-granted skill, not a Spark support. These node effects are present in the
pinned tree data. Which trial(s) award the required points, when those trials
are available, and whether the authored 4/8-point checkpoints are reachable
remain unresolved. Keep the unearned points unallocated and continue as a
Sorceress until the game permits the next ascendancy allocation.

## Endgame

### Level-90 snapshot

`endgame-level-90` is the second measured scenario: Spark level 20 with the same
two supports, 172 Intelligence, the authored endgame tree and a stronger
scenario rare set. The exact pinned PoB2 result is:

| Metric | Measured result |
|---|---:|
| Life / Energy Shield | 2,027 / 474 |
| Fire / Cold / Lightning Resistance | 75% / 75% / 75% |
| Spark hit DPS | 1,081.29 |
| Modeled EHP / physical maximum hit | 4,613.75 / 2,501 |
| Mana regeneration / modeled spend rate | 123.4 / 93.03 |
| Intelligence | 172 (157 required for Spark level 20) |

These values belong to the exact PoB2 code, configuration and modeled items.
They are not calibrated thresholds, gameplay observations, or evidence that the
rare items can be self-found. The endgame wand has +3 spell levels, mana
regeneration and +33 Intelligence; most armour slots use Life plus three
resistance modifiers. Treat that as an illustrative ceiling for the supplied
scenario, not a league-start shopping list.

For ordinary upgrades, replace one slot at a time with an item you actually
obtain. Keep enough Intelligence for the chosen Spark level, and use your
current resistances and survival as the decision check. No unique item, trade
purchase, crafting currency, exact rare base, or exact modifier combination is
required by this draft route.

The guide has no measured checkpoint between level 42 and level 90, no
source-backed early-mapping handoff, and no pinnacle-boss configuration. Keep
the lower Spark level until the level-20 requirements are met; do not infer
intermediate performance from the two snapshots.

## Evidence and concrete blockers

| Topic | What this draft can support | What still blocks production |
|---|---|---|
| Gem use | Pinned PoB2 resolves Spark and both supports and supplies their modeled requirements. GGG documents uncut gems as the skill/support access object. | No version-appropriate source establishes the first campaign quest/vendor/drop source for Spark, Rapid Casting I or Controlled Destruction. |
| Passive tree | Both exact allocations pass the bounded pinned-tree topology/progression check; all campaign nodes remain in the endgame allocation. | #67 still reports ordinary point legality as unknown. The modeled 4/8 Chronomancer points lack trial award and timing evidence. Do not treat the PoB2 estimate as game legality. |
| Gear | The pinned PoB2 code resolves the supplied bases/modifiers and measures the exact items. The #69 audit records base requirements and exported modifier tiers. | RePoE's available export is 0.5.5.10, not the 0.5.0 pin, and neither it nor PoB proves actual campaign/endgame drops, crafting access or checkpoint availability. |
| Respecs | The authored level-42 nodes are a subset of the level-90 nodes; this transition removes none. | NPC availability and respec price are not needed for this route, but remain unknown if the player deviates. |
| Progression coverage | The shared route shows the measured campaign and endgame states and their authored transition. | Character-creation/campaign-entry and campaign-to-maps states are not measured; the 42→90 gap is large and no full 0.5.0 scope-obligation evidence is present. |
| Gameplay and ratings | No gameplay-quality or editorial rating claim is made. | One human playthrough/review, rating evidence and the production sign-off lifecycle are still absent. |

### Sources

- [GGG PoE 2 Build Planner file format](https://www.pathofexile.com/developer/docs/game#buildplanner) — uncut skill/support gem access.
- [Pinned PoB2 v0.23.1 skill data](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills) — gem resolution and modeled character-level/attribute requirements.
- [Pinned PoB2 tree data](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/TreeData/0_5/tree.lua) — Chronomancer node names and granted skills.
- [PoB2 0.5.0 quest reward data](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/QuestRewards.lua) — its recorded quest-point rows are weapon-set rewards; it does not provide the required ordinary-point or ascendancy-trial schedule. #67 documents the limits.
- [Spark on PoE2DB](https://poe2db.tw/us/Spark), [Rapid Casting I](https://poe2db.tw/us/Rapid_Casting_I), [Trial of the Sekhemas](https://poe2db.tw/us/Trial_of_the_Sekhemas) — pages were reachable during research, but are not an immutable 0.5.0 snapshot. They are not used to assert 0.5.0 campaign availability or trial awards.
- [`spark-skill-equipment-progression.md`](../spark-skill-equipment-progression.md) and [`passive-tree-validation.md`](../passive-tree-validation.md) — reusable #69 source audit and #67 validator limits.

## Reproduction

The machine-readable seed, checkpoint input codes and exact oracle report are:

- [`spark-sorceress-chronomancer-guide-draft.json`](../../../src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json)
- [`spark-sorceress-chronomancer-guide-draft.json` inputs](../../../src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json)
- [`spark-sorceress-chronomancer-guide-draft.json` report](../../../src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json)

Run the draft verifier with the repository's pinned PoB2 runtime:

```sh
scripts/spikes/pob2/run-docker.sh node scripts/poe2/builds/verify.mjs --drafts
```

The report remains `draft`, with no production gates evaluated. This command
does not validate campaign availability, make a gameplay claim, or promote the
guide.
