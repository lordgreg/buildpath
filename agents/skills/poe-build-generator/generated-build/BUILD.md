# Crushing Fist Gladiator

A Path of Exile 1 block tank that damages only when it is hit. Every number in this guide comes from the repository PoB oracle at patch 3.30.0 (VERIFIED); nothing here is estimated.

## Overview

Retaliation skills in 3.30 cannot be used until you block a hit, so the build is a block tank first and a damage build second. The Gladiator node Determined Survivor turns any equipped shield into a flat fifty percent block chance, More Than Skill makes the roll lucky, and Crushing Fist is the payoff: a slam with 2193 percent damage effectiveness at gem level twenty. The main skill is an act one reward, the axe and shield are rares, and no unique is required for the build to function.

## Requirements and assumptions

Archetype is melee attack. Mode is softcore Covens league, trade economy, league-start budget scaling into an established one. Gate profile is the repository Standard profile, not Dad: the build clears the standard floors, so the lower Dad damage floor would hide how far the measured damage is above the gate. Pool profile is LIFE_STANDARD because the defence is life and armour, not energy shield.

## Architecture

Three layers do the work. Block is the trigger: the normal lab writes fifty percent block onto any shield, three ascendancy small passives and the tree notables find the rest of the seventy-five percent cap. Armour is the mitigation behind a failed roll, from Determination plus the armour bases and the Granite and Basalt flasks. Life is the pool, and damage comes from a single-button slam that is available for two seconds after each block, four with Measured Retaliation.

## Ascendancy

The four labs are Determined Survivor, More Than Skill, Measured Retaliation and War of Attrition, in that order. Determined Survivor is the build, because it is what makes the retaliation skill usable before the tree has any block. More Than Skill doubles the effective value of every block roll. Measured Retaliation doubles the use window and gives a fifty percent chance not to spend the cooldown. War of Attrition is the boss ramp, one percent more damage per second the rare or unique has been in your presence.

## Skills by phase

Leveling is Double Strike from the act one vendor, with Cleave as the free reward for packs. Crushing Fist is bought as the act one reward and levels in the stash until the normal lab, because a retaliation skill does nothing without a block.

Mapping and pinnacle use the same skill: Crushing Fist with Melee Physical Damage, Pulverise, Fist of War, Brutality and Expert Retaliation. Determination and War Banner are the auras, Shield Charge and Leap Slam are movement, and Cast when Damage Taken carries Molten Shell.

## Supports

The support choice follows the gem tags in the 3.30 RePoE export. Crushing Fist is Attack, Melee, Slam, Area and Retaliation, so Melee Physical Damage, Pulverise and Brutality all apply, and Fist of War applies because it is a slam. Expert Retaliation is the only retaliation-tagged support in the game and it is the sixth link. Concentrated Effect is the documented swap for a boss you can block reliably; it is not in the measured six-link.

## Gem acquisition

Crushing Fist comes from a reward in act 1 (Breaking Some Eggs) and is usable from level 4 (VERIFIED).
Double Strike comes from a vendor in act 1 (Enemy at the Gate) and is usable from level 1 (VERIFIED).
Expert Retaliation comes from a reward in act 3 (A Fixture of Fate) and is usable from level 31 (VERIFIED).
Pulverise comes from a reward in act 3 (A Fixture of Fate) and is usable from level 31 (VERIFIED).

## Passive tree

The tree targets block chance first, then retaliation, then maximum life, armour, physical damage and attack speed, in that order. Resolute Technique is deliberately not taken: Crushing Fist cannot be evaded, so accuracy is not a stat this build spends points on.

## Gear

The weapon is a one-handed axe with increased physical damage, added physical damage and attack speed. The shield is a tower shield with life, armour and resistances: Determined Survivor ignores the shield block value, so block rolls on the shield are wasted and armour and life are not. Body armour, helmet, gloves and boots are armour bases with life and the missing resistances, and the amulet carries the dexterity the axe bases need.

## Leveling and lab instructions

Cleave until Double Strike is bought, Double Strike until the normal lab, and the swap to Crushing Fist when Brutality unlocks and the fifth link exists. Take the normal lab as soon as it is available: it is the step that turns the build into a tank. Do not spend currency on the axe before the shield and the resistances are done.

## Checkpoints and swap timeline

leveling-1-12 is measured at level 12 (VERIFIED) with 51 DPS (VERIFIED), 432 life (VERIFIED), 336 effective hit pool (VERIFIED), 484 physical max hit (VERIFIED) and 11 passive points (VERIFIED). The body armour holds Cleave + Added Fire Damage + Faster Attacks (VERIFIED).

leveling-12-28 is measured at level 28 (VERIFIED) with 615 DPS (VERIFIED), 975 life (VERIFIED), 851 effective hit pool (VERIFIED), 1,386 physical max hit (VERIFIED) and 29 passive points (VERIFIED). The body armour holds Double Strike + Added Fire Damage + Faster Attacks + Melee Physical Damage (VERIFIED).

leveling-28-38 is measured at level 38 (VERIFIED) with 796 DPS (VERIFIED), 1,260 life (VERIFIED), 2,099 effective hit pool (VERIFIED), 2,771 physical max hit (VERIFIED) and 41 passive points (VERIFIED). The body armour holds Double Strike + Melee Physical Damage + Added Fire Damage + Faster Attacks (VERIFIED).

leveling-38-68 is measured at level 68 (VERIFIED) with 25,973 DPS (VERIFIED), 3,406 life (VERIFIED), 27,583 effective hit pool (VERIFIED), 8,080 physical max hit (VERIFIED) and 77 passive points (VERIFIED). The body armour holds Crushing Fist + Melee Physical Damage + Pulverise + Fist of War + Brutality (VERIFIED).

maps-white is measured at level 80 (VERIFIED) with 31,685 DPS (VERIFIED), 4,308 life (VERIFIED), 35,132 effective hit pool (VERIFIED), 9,896 physical max hit (VERIFIED) and 89 passive points (VERIFIED). The body armour holds Crushing Fist + Melee Physical Damage + Pulverise + Fist of War + Brutality (VERIFIED).

maps-red is measured at level 90 (VERIFIED) with 108,291 DPS (VERIFIED), 5,261 life (VERIFIED), 51,055 effective hit pool (VERIFIED), 12,278 physical max hit (VERIFIED) and 104 passive points (VERIFIED). The body armour holds Crushing Fist + Melee Physical Damage + Pulverise + Fist of War + Brutality + Expert Retaliation (VERIFIED).

endgame-pinnacle is measured at level 96 (VERIFIED) with 169,788 DPS (VERIFIED), 6,418 life (VERIFIED), 70,902 effective hit pool (VERIFIED), 14,573 physical max hit (VERIFIED) and 111 passive points (VERIFIED). The body armour holds Crushing Fist + Melee Physical Damage + Pulverise + Fist of War + Brutality + Expert Retaliation (VERIFIED).

## Gates and results

Every gate is the repository Standard threshold for that band, which is the calibrated BuildPath definition rather than a threshold invented here. The campaign bands do not gate elemental resistance, because a level twelve character cannot cap it; chaos resistance is a soft pinnacle gate.

## Step grades

The leveling-1-12 step at level 12 grades 10.0 with status PASS (provisional) (VERIFIED).

The leveling-12-28 step at level 28 grades 10.0 with status PASS (provisional) (VERIFIED).

The leveling-28-38 step at level 38 grades 10.0 with status PASS (provisional) (VERIFIED).

The leveling-38-68 step at level 68 grades 10.0 with status PASS (provisional) (VERIFIED).

The maps-white step at level 80 grades 10.0 with status PASS (provisional) (VERIFIED).

The maps-red step at level 90 grades 10.0 with status PASS (provisional) (VERIFIED).

The endgame-pinnacle step at level 96 grades 10.0 with status PASS (provisional) (VERIFIED).

The grades are provisional because the gear accessibility category has no price tiers and the travel share of the tree is not measured. Both are recorded as unmeasured rather than scored.

## PoB calculations with provenance

Measured by the repository oracle at v2.69.0 on patch 3.30.0, seed hash 584b0902c298. The published code opens on maps-red and carries every step.

## Known weaknesses

Crushing Fist has a four second cooldown, so the PoB damage figure is the hit-side figure and the real single-target throughput is cooldown-bound. The build does nothing while it kites. The pinnacle chaos cap depends on the Amethyst flask, so a no-flask fight is sixty percent instead of seventy-five. Clear speed is the weakest number: the slam has a 2.8 metre radius and no explosion.

## PoB import code

The published paste is https://pobb.in/EkbtR1e6E_zG and the repository copy is public/builds/crushing-fist-gladiator.pob.

## Build status

The repository pipeline publishes this guide as verified: all seven measured checkpoints pass their Standard gates and every step carries a PoB snapshot. The skill run is labelled PROVISIONAL, because gear accessibility (price tiers) and the tree travel share are unmeasured, and because the PoB damage figure for a cooldown skill is the hit-side number rather than sustained throughput. A step grade of ten means every measured gate cleared its floor, not that the build is perfect: the score is a ratio capped at one, so a build twenty percent over every floor and one three times over it both score ten.

## Values

- build_name: Crushing Fist Gladiator (VERIFIED)
- status: PASS (VERIFIED)
- grade: 10.0 (VERIFIED)
- step: endgame-pinnacle (VERIFIED)
- checkpoint_12: 11 (VERIFIED)
- checkpoint_28: 29 (VERIFIED)
- checkpoint_38: 41 (VERIFIED)
- checkpoint_68: 77 (VERIFIED)
- checkpoint_80: 89 (VERIFIED)
- checkpoint_90: 104 (VERIFIED)
- checkpoint_96: 111 (VERIFIED)
- gem_leveling_main: 11 (VERIFIED)
- gem_map_supports: 20 (VERIFIED)
- gem_pinnacle_supports: 21 (VERIFIED)
- gear_mandatory_count: 0 (VERIFIED)
- pob_combined_dps: 169788 (VERIFIED)
- pob_total_ehp: 70902 (VERIFIED)
