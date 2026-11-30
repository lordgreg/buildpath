# Rating methodology

The reviewer evaluates five dimensions independently. The repository publishes
four; campaign leveling is a review-only dimension with `current: null` because
the site has no field for it.

## 1. Repository mapping

| Review dimension | Review JSON key | Repository source | Published? |
|---|---|---|---|
| Tankiness | `tankiness` | `ratings.tankiness` in the seed and index | yes |
| Single target | `singleTarget` | `ratings.singleTarget` | yes |
| Map clear | `mapClear` | `ratings.clear` | yes |
| Cost | `cost` | `ratings.cost` (10 = cheapest) | yes |
| Campaign leveling | `campaignLeveling` | none | no; `current` is always `null` |

The index field is `clear`; the review JSON calls it `mapClear` to match the
issue vocabulary. Do not rename the repository field.

The medal is derived from the four published ratings by
`src/core/builds/ratings.ts` (`medalFor`). It is not a rating and is never
edited by the reviewer.

## 2. Scale

| Score | Meaning |
|---|---|
| 1-2 | Very poor; major practical problems |
| 3-4 | Poor; substantial weaknesses or restrictions |
| 5 | Average; functional with clear compromises |
| 6-7 | Good; effective with noticeable limitations |
| 8 | Very good; strong performance with relatively minor compromises |
| 9 | Excellent; unusually strong and supported by compelling evidence |
| 10 | Exceptional; best-in-class or close to it, with very strong evidence |

A 10 does not mean "viable", "strong" or "meets its design goal". It means the
evidence supports an exceptional claim **in that dimension**. When in doubt,
score lower and explain the gap.

## 3. Tankiness

Evaluate practical survivability, not a single EHP figure.

- Maximum hit taken for the damage types the content deals.
- Physical mitigation, conversion, armour, evasion, block, suppression,
  resistances and other layers.
- Recovery: regeneration, leech, recoup, on-hit recovery, and whether it is
  reliable while moving or only while stationary.
- Conditional defence uptime, flask dependence and charge requirements.
- Ailment and damage-over-time mitigation.
- Chaos resistance where the content requires it.
- Melee exposure and the need to remain in danger.
- Campaign and early-gearing survivability, not only pinnacle gear.

Distinguish unconditional from conditional defence. EHP that includes a
refreshable aegis is not the same as max hit against a physical one-shot. Name
the node, gem, flask or ascendancy that supplies each conditional layer.

## 4. Single target

Evaluate realistic boss damage and the conditions required to achieve it.

- Correct PoB configuration and enemy level.
- Main skill and support setup.
- Realistic overlaps, projectiles, stages, simultaneous hits and minion counts.
- Ramp time, cooldown ceiling and damage uptime.
- Charges, flasks, buffs, debuffs, curses, exposure and ailments.
- Positioning, proximity and auxiliary setup time.
- Damage while moving and during mechanics.
- Resource sustain.
- Whether the number is sustained or an idealized burst window.

Report every configuration assumption. A window number divided by a known
multiplier may be used as a derived floor only when the multiplier and the
calculation are stated.

## 5. Map clear

Map clear is not inferred from PoB DPS. Use these advisory dimensions:

| Dimension | Suggested weight | What to look for |
|---|---:|---|
| Pack coverage | 25% | Area, chaining, explosions, proliferation, projectiles |
| Pack kill speed | 25% | Damage against a realistic pack, not a boss |
| Actions per pack | 20% | Stops, aims, channels, ramps, repositioning |
| Range and target acquisition | 15% | Reach, auto-targeting, off-screen and spread packs |
| Movement and downtime | 15% | Movement skill, speed, downtime between packs |

The weights are a review framework, not a deterministic grade. Never present
them as a BuildPath score.

Skill mechanics can establish potential coverage, not measured clear speed. A
scoped gameplay observation is valid only with level, gear, content and setup.
A campaign observation of a melee skill hitting few enemies must not be
generalised to a fully geared endgame character.

## 6. Cost

Evaluate the cost of reaching the performance the guide advertises.

- Required items, early upgrades, optional upgrades and chase items.
- Alternative items and crafting routes.
- Resistance, attribute, socket, colour and link requirements.
- Items that materially change functionality.
- SSF viability versus trade-league assumptions.

A cheap starter setup does not prove a cheap advertised endgame. State the
league, date, source and assumptions for every price. An undated price is an
evidence gap, not a rating input.

`cost` is inverted: 10 is the cheapest to self-fund, 1 is the most expensive.

## 7. Campaign leveling

Evaluate the whole campaign, not the finished build.

- Skill and support availability by level and act.
- Main skill effectiveness at each stage.
- Number and timing of transitions.
- Links, weapon and gear dependency.
- Attribute requirements and mana sustain.
- Tree route and respec burden.
- Defensive progression.
- Movement and practical pace.
- Actions per pack and boss friction.
- Whether the leveling setup is coherent or a temporary workaround.
- Whether a fresh-league player can obtain the required items.

Distinguish leveling with the final skill, leveling with a temporary skill, and
leveling a different archetype with a substantial later respec.

The repository has no campaign rating and no playtest log. Set
`campaignLeveling.current` to `null`. A recommended score is allowed only when
the evidence is strong enough to defend it; otherwise recommend `null` with
status `UNMEASURED`. A strong endgame build does not earn a high campaign score.

## 8. High-score bar

Before assigning 9 or 10, answer all of these:

1. What dimension-specific evidence supports the claim?
2. Which comparable build receives a lower score, and why is this one better?
3. Is the number sustained or a window?
4. What condition would remove the advantage?
5. Is the claim about the build the guide actually advertises, at the budget it
   advertises?

If the answers are missing, use a lower score or keep the current one and record
the evidence gap. High scores should be uncommon.

## 9. Recommended-rating rules

- Change a score only when the evidence supports the change.
- Keeping the current score is a valid result; explain why.
- Never change a score because another build's score is different; compare the
  evidence first.
- A rating change is a recommendation. Do not edit the seed.
- When the current score is unsupported but not clearly wrong, keep it and file
  an evidence-gap finding rather than inventing a replacement.
- A 10 with no rating comment, no comparison and no dimension-specific artifact
  is an unsupported claim even if the build is strong.
