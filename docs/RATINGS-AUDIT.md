# Ratings audit: catalogue `7d7236f9ce0c`

> PoB tells us what these builds measure. The published numbers currently say
> more than that. This audit separates the two.

**Status:** first-pass audit, read-only · **Baseline:** worktree HEAD
`f5cf7aa` · **Catalogue:** `src/generated/builds/index.json` version
`7d7236f9ce0c`, 25 builds, all `verified` · **Patch:** 3.30.0, PoB `v2.69.0`,
tree `3_30` · **Policy:** [RATINGS.md](./RATINGS.md) · **Method:** no in-game
playtests, no dated item or gear prices, no human sign-off were available.

> **Later state (v0.93.0):** the baseline observations below describe `v0.92.0`.
> `v0.93.0` cleared seven builds to zero unmet gem attributes and replaced
> Repulsion's legacy single-target 9 with an authored `ESTIMATED` 8. The counts
> in this audit are left as recorded; §7 carries the release addendum and
> [RATINGS-IMPLEMENTATION.md](./RATINGS-IMPLEMENTATION.md) §9 the current
> validation record.

No seed, compiled build, rating, medal or site file was changed for this audit.
Every number below is read from the committed HEAD data (`git show
HEAD:src/generated/...`), not from the worktree's current regenerated files and
not from the shared checkout, which was dirty while the melee first pass ran.
Other agents were editing the worktree's compiler and generated output while this
audit was written; where those diverge, HEAD wins for this snapshot.

## 1. What was reviewed

| Source | Used for |
|---|---|
| `src/generated/builds/index.json` | The published four ratings, medal, status, catalogue version |
| `src/generated/builds/<id>.json` | `gates.*.metrics`, `steps`, `gemInfo`, `unmetAttributes`, `uniques`, `config`, guide facts |
| `src/builds/<id>.yaml` | Authored intent, `ratings` comments, `config` overrides, steps, gear claims, pros/cons |
| `src/generated/builds/validation/no-flasks.json` | The same steps with all flasks disabled (176 steps, 13 failures, hash `c177dbe1e94a`) |
| `src/builds/config/gem-attribute-exceptions.yaml` | Known legal gem shortfalls, and the file's own burn-down note |
| `src/generated/economy.json` | League, capture date and currency/unique-base tiers (no gear prices) |
| `scripts/builds/gates.yaml`, `src/builds/config/checkpoints.yaml` | Checkpoint and budget context, read as context only — never as a score basis |

All sources are read at HEAD (`f5cf7aa`), so the working tree's concurrent
regeneration cannot drift this audit.

Rules applied, from [RATINGS.md](./RATINGS.md):

- Five independent axes, one 1–10 scale, `cost` inverted.
- Gate metrics, DPS, EHP and checkpoint count are **context, never thresholds**.
  A gate pass is not a rating, and no rating is computed from a gate margin.
- Editorial scores are `ESTIMATED` or `UNMEASURED` here. None is `REVIEWED` or
  `VERIFIED`: there is no named sign-off revision and no representative gameplay
  evidence. First-pass review labels of `VERIFIED` for a score are not carried
  into this audit.
- Campaign leveling is a separate axis with no published field yet. The campaign
  values below are proposed **estimates** (status `ESTIMATED`, confidence
  labelled) from route, transition, legality and mana evidence. An estimate at 8
  or below may be published explicitly as an estimate, without a playtest, once
  the axis exists; it is never `REVIEWED`. Only a 9 or 10 needs the full
  comparator, sign-off and gameplay bar.
- **No 9 or 10 in this document is publishable.** Legacy 9/10 values are recorded
  as provisional legacy numbers; where a high score still looks plausible it is
  named as a *candidate*, and the proposed column carries a defensible below-9
  estimate or `null`.

### 1.1 Legend

| Token | Meaning |
|---|---|
| `T / ST / C / $` | Tankiness / single target / map clear / cost (`10` = cheapest) |
| `Camp` | Campaign leveling (no published field; estimate only) |
| `EST-m`, `EST-l` | Editorial estimate, medium / low confidence. At 8 or below it is publishable as an explicit estimate; at 9/10 it is not |
| `UNM` | Unmeasured; insufficient evidence for a defensible score |
| `legacy` | The value published today, retained provisionally, not re-signed |
| `candidate 9/10` | A high score that might survive **only** with gameplay evidence, a named comparator and a named sign-off; not publishable now |
| Follow-up | `G` gameplay evidence · `C` comparator + sign-off · `P` dated price snapshot · `L` legal-gem or modelling check · `M` re-review when the in-progress mana fixes land · `X` seed claim or rating comment to correct |

## 2. Catalogue table

Published values are copied from `index.json`. Proposed values are this audit's
estimates under the policy above; `null` means unmeasured. The four published
endgame axes remain **numeric** in the implementation: `null` never removes an
axis, so a build with no defensible estimate keeps its legacy number in the field,
labelled legacy/unmeasured, rather than dropping the axis. The medal column is
shown only to expose the consequence of the proposed numbers — the medal formula
itself is unchanged, and these estimates are not a rating change. Where a retained
legacy number is the only value, the medal keeps computing from it.

| Build | Published T/ST/C/$ | Proposed T/ST/C/$/Camp | Medal now → est. | Status | Follow-up |
|---|---|---|---|---|---|
| absolution-guardian | 7/8/6/8 | 7/8/6/8/7 | A → A | EST-l | G, C |
| animate-weapon-necromancer | 5/9/6/8 | 5/7/6/8/6 | A → A | EST-l | G, L |
| arc-elementalist | 10/10/9/9 | 8/8/8/8/6 | S+ → S | EST-m | G, C, P |
| arc-totem-hierophant | 10/8/8/9 | 8/8/7/8/6 | S → A | EST-m | G, C, L, P |
| boneshatter-juggernaut | 10/10/9/9 | 8/8/6/8/6 | S+ → A | EST-m | G, C, X |
| crushing-fist-gladiator | 10/8/6/9 | 8/8/6/8/6 | S → A | EST-m | G, C, X |
| cyclone-juggernaut | 8/9/8/8 | 7/8/8/8/6 | S → A | EST-m | G, C, L |
| essence-drain-occultist | 5/6/7/8 | 5/6/7/8/5 | A → A | EST-l | G |
| flicker-strike-slayer | 5/7/9/7 | 5/7/8/7/5 | A → A | EST-l | G, L |
| ice-nova-elementalist | 5/7/8/6 | 5/6/8/6/4 | A → B | EST-m | G, M, L |
| ice-shot-deadeye | 4/7/10/7 | 4/6/8/7/4 | B → B | EST-m | G, M, L |
| lightning-arrow-deadeye | 4/7/10/8 | 4/6/8/8/5 | B → B | EST-m | G, M, L |
| meta-animate-weapon-ranged-arms-necromancer | 9/9/7/4 | 7/7/7/4/5 | B → B | EST-l | G, C, P, L |
| meta-cyclone-of-tumult-slayer | 8/9/8/4 | 7/8/8/4/6 | B → B | EST-l | G, C, P, L |
| meta-storm-burst-repulsion-hierophant | 8/9/7/4 | 8/8/7/4/6 | B → B | EST-l | G, C, L |
| penance-brand-elementalist | 5/8/7/7 | 5/6/7/7/7 | A → B | EST-l | G, L |
| poison-ranged-animate-weapon-necromancer | 6/8/7/8 | 6/8/6/8/5 | A → A | EST-l | G, L |
| righteous-fire-chieftain | 9/7/7/9 | 8/7/7/8/6 | S → A | EST-m | G, C, P |
| skeletons-of-mages-necromancer | 7/8/9/8 | 7/8/8/8/6 | S → A | EST-m | G, C |
| smite-divine-judgement-inquisitor | 7/8/7/7 | 5/5/6/7/5 | A → B | EST-l | G, L |
| spectre-necromancer | 6/6/5/9 | 6/6/5/8/6 | A → B | EST-l | G, P |
| summon-golem-elementalist | 6/6/5/9 | 6/6/5/8/6 | A → B | EST-l | G, P |
| summon-raging-spirit-necromancer | 5/8/6/9 | 5/8/6/8/7 | A → A | EST-l | G, P |
| summon-skeletons-necromancer | 5/9/5/9 | 5/8/5/8/7 | A → A | EST-l | G, C, P |
| winter-orb-elementalist | 5/7/8/7 | 6/6/8/7/4 | A → A | EST-m | G, M, L |

## 3. Per-build audit

Each line names the dimension, the proposed estimate and confidence, the reason
and the limitation. "Evidence" refers to the committed build JSON and seed at
this baseline unless another file is named.

### absolution-guardian — published 7/8/6/8, A

- **T 7 (EST-l):** Guardian layers (Radiant Crusade, Time of Need) plus a
  minion screen; 6.5k life with 1.2k ES, 16.6k max hit and 75% chaos at pinnacle
  that passes with flasks off. *Limit:* defence partly borrowed from minions;
  dexterity shortfall tolerated at white, red and pinnacle.
- **ST 8 (EST-l):** Absolution sentinels are the damage; setup for bosses is the
  authored pain point. *Limit:* PoB reports one minion, so the count and uptime
  of the sentinel package are not evidenced.
- **C 6 (EST-l):** passive minion clear with low player APM, but the authored con
  list calls it a slower mapper.
- **$ 8 (EST-l):** no uniques; the six-link and gem levels are the bill.
  *Limit:* `economy.json` has no gear prices.
- **Camp 7 (EST-l):** Absolution from level 12, mana positive at all four
  leveling checkpoints; the campaign is one skill, not a chain of respecs.

### animate-weapon-necromancer — published 5/9/6/8, A

- **T 5 (EST-l):** Necromancer shell plus minions taking hits; 6.3k life, 14.2k
  max hit. *Limit:* chaos 15 at red maps; fragile when blades expire.
- **ST 7 (EST-l):** eight blades with melee multistrike is real sustained damage,
  but blade count, expiry and travel are unproven. Legacy 9 had no comparator.
- **C 6 (EST-l):** melee blades must acquire targets and weapons must exist on the
  ground; minion AI is the authored con.
- **$ 8 (EST-l):** no required unique; gem slots and levels dominate cost.
- **Camp 6 (EST-l):** Animate Weapon from level 12 needs weapons on the floor;
  five early gem-attribute tolerances at 28–38; mana stays positive.

### arc-elementalist — published 10/10/9/9, S+

- **T 8 (EST-m):** capped resistances (79% chaos with flasks on, and the pinnacle
  chaos floor still passes with flasks off), 6.8k life and a max hit of 14k, with
  Saffell's Frame and Bastion of Elements.
  *Limit:* the EHP figure includes the refreshing Primal Aegis, which covers no
  physical one-shot — the seed's own comment says so. Legacy 10 is not defensible
  as exceptional across damage types.
- **ST 8 (EST-m):** the strongest caster boss package in the catalogue, but the
  measured number is a window: shock with 25% effect, exposure, three endurance
  charges, stationary and Convergence are all enabled in `config`
  (`src/builds/arc-elementalist.yaml`). The seed calls the 10 a window rating.
  A 9 candidate would need sustained-uptime evidence and a comparator.
- **C 8 (EST-m):** chains with no aiming and one button; the seed itself says "not
  bow-fast", and chain falloff is unmeasured. Legacy 9 needs gameplay evidence.
- **$ 8 (EST-l):** two cheap required uniques (Cerberus Limb, Saffell's Frame),
  with the six-link and 21/20 gems as the real bill. No dated prices exist.
- **Camp 6 (EST-l):** Rolling Magma then Arc at 28; mana positive at every
  leveling checkpoint; one and two early attribute tolerances only.

### arc-totem-hierophant — published 10/8/8/9, S

- **T 8 (EST-m):** Lioneye's Remorse, Determination and flasks behind 8.1k life.
  *Limit:* the rating covers the player, not the totems, by the seed's own
  comment; chaos is 68% without the flask and fails the no-flask pinnacle.
- **ST 8 (EST-m):** per-totem measured damage with Marylene's Fallacy. *Limit:*
  both totems must live and channel; the gate measures one; mobile bosses dodge
  the channel.
- **C 7 (EST-l):** the Tendrils semicircle plus an Arc helmet four-link, but
  placement and "slow between packs" are authored cons, and the Arc setup is not
  measured. Legacy 8 was mostly a DPS comparison.
- **$ 8 (EST-l):** two common uniques, offset by Awakened supports, Empower and
  the transfigured gem.
- **Camp 6 (EST-l):** Rolling Magma then Lightning Tendrils at 28; totem leveling
  is slower by the build's own con; mana stays positive.

### boneshatter-juggernaut — published 10/10/9/9, S+

- **T 8 (EST-m):** armour, life and Enduring Cry survive **all seven checkpoints
  with flasks off**, 6.9k life, 15.5k physical max hit and 75% chaos at pinnacle,
  including the chaos floor with flasks off.
  *Limit:* Trauma is self-damage, there is no spell suppression, and the trauma
  stacks are not a modelled defensive assumption. Legacy 10 was justified in the
  seed by clearing the gates by a wide margin, which is not evidence of
  exceptional tankiness.
- **ST 8 (EST-m):** sustained melee, about 11% lower with flasks off
  (570,538 on / 509,805 off), mana positive at pinnacle (203 unreserved against a
  32 cost). *Limit:* Trauma ramp and boss uptime are unresolved; the 10 rested on
  comparing the DPS snapshot to another build's snapshot.
- **C 6 (EST-m):** short melee range, repeated pack engagement, and a
  single-target pulse with a shockwave for clustered packs. The Pulverise/Melee
  Splash swap the seed credits is **not measured**. The player's scoped leveling
  observation (one or few adjacent enemies) is campaign evidence at that scope; it
  reinforces, but does not by itself set, an endgame score. Legacy 9 is not
  defensible without endgame gameplay and a comparator.
- **$ 8 (EST-l):** zero required uniques; SSF rares and bench crafts, with the
  endgame axe, jewels, 21/20 gems and Perfect eldritch implicits as the bill.
  *Limit:* no dated prices, so cost above 8 is not evidenceable.
- **Camp 6 (EST-l):** Ground Slam → Sunder at 12 → Boneshatter at 39; the 28–38
  step keeps its own 42-point Sunder tree and Mana Leech (mana net +50, no mana
  flask). *Limit:* four tolerated attribute shortfalls at 28–38, and the route
  depends on a current axe. Confirmed against the baseline; the first-pass values
  match.

### crushing-fist-gladiator — published 10/8/6/9, S

- **T 8 (EST-m):** 75% block with a rare shield, plus armour and life. *Limit:*
  block and retaliation are conditional (the con list says retaliation needs a
  block first), and 60% chaos without the flask fails the no-flask pinnacle.
  Legacy 10 is a gate-margin claim; the high EHP is context, not proof.
- **ST 8 (EST-l):** one hard-hitting button, gated by a 4-second cooldown — the
  seed names that as the ceiling.
- **C 6 (EST-l):** a 2.8 m slam radius with no explosion, offset by block safety.
- **$ 8 (EST-l):** no required unique, one rare axe and one rare shield; the
  uber-boss shield is optional. No dated prices.
- **Camp 6 (EST-l):** Cleave → Double Strike → Crushing Fist at 68; mana positive
  throughout. *Discrepancy:* the pros list calls the main skill an act 1 reward
  while the route levels with other skills until 68 — confirm which claim is
  true before using the campaign value.

### cyclone-juggernaut — published 8/9/8/8, S

- **T 7 (EST-m):** Juggernaut plus armour flasks, but 5.7k life, a 13.8k max hit
  and chaos that depends on the flask (71% without it). Spin exposure and the
  authored "mana issues while leveling" limit it.
- **ST 8 (EST-m):** damage while moving is a real boss advantage; the 9 legacy
  came from a measured comparison, which is not a rating argument.
- **C 8 (EST-m):** continuous movement plus area damage is the archetype's
  strength; the authored con is that the spin locks movement.
- **$ 8 (EST-l):** no required unique; rares and the six-link are the bill.
- **Camp 6 (EST-l):** Cleave → Cyclone at 12; mana positive; one white-map
  intelligence shortfall tolerated.

### essence-drain-occultist — published 5/6/7/8, A

- **T 5 (EST-l):** 4.5k life with 1.3k ES and capped chaos, but a 5.8k max hit and
  15.5k EHP are the thinnest pool in the catalogue; Vile Bastion recovery does not
  change that.
- **ST 6 (EST-l):** DoT damage that needs Wither uptime and a six-link; low
  sustained boss pressure.
- **C 7 (EST-l):** Contagion spread is genuine pack coverage; delayed damage and
  reapplication to stragglers cap it.
- **$ 8 (EST-l):** no required unique, but the six-link is wanted and gem levels
  matter.
- **Camp 5 (EST-l):** Essence Drain from level 12, mana very positive; three to
  four early gem tolerances and a slow start keep it mid.

### flicker-strike-slayer — published 5/7/9/7, A

- **T 5 (EST-m):** 5.9k life and 11.6k max hit with flask-supplied chaos (60%
  without it); teleporting into danger is the dominant risk.
- **ST 7 (EST-l):** frenzy charges are forced to three in `config`, which is a
  conditional assumption; downtime stops the skill.
- **C 8 (EST-m):** automatic acquisition and traversal are excellent coverage;
  loss of control and frenzy downtime are the costs. Legacy 9 needs gameplay.
- **$ 7 (EST-l):** no required unique, but crit and attack gear is expensive.
- **Camp 5 (EST-l):** Double Strike → Flicker at 12; early frenzy sustain is the
  authored route risk; mana positive.

### ice-nova-elementalist — published 5/7/8/6, A

- **T 5 (EST-m):** 8.0k life with 1.9k ES and capped chaos that survives without
  flasks, but the build must stand inside the pack and has no
  maximum-resistance unique.
- **ST 6 (EST-m):** the boss button repeats and crits, but it requires standing in
  range and crit gear; from 12–28 the pool is 7 against a 22 cost, and
  `manaUnreserved` goes negative from 28–38 (see §5).
- **C 8 (EST-m):** an area nova with freeze is real coverage; the authored con is
  that it clears by standing in danger.
- **$ 6 (EST-l):** crit gear and the six-link are the cost; no dated prices.
- **Camp 4 (EST-m):** Freezing Pulse → Ice Nova at 12; the pool cannot pay one
  cast from 12–28 (7 against 22), `manaUnreserved` is negative from 28–38, and
  the campaign caps hold Added Cold Damage and Cold Penetration inside the
  budget until the red-map Dexterity suffixes arrive. *Re-review on integration*
  — the parent reports the mana defect already absent in the in-progress
  generated revision.

### ice-shot-deadeye — published 4/7/10/7, B

- **T 4 (EST-m):** evasion can fail, 5.8k life, 9.0k max hit, 60% chaos without
  the flask.
- **ST 6 (EST-m):** single-target investment is an authored con; crit gear is
  required.
- **C 8 (EST-m):** freeze plus a projectile cone is very good coverage and range;
  10 is a claim about the whole catalogue's best mapper, which no gameplay
  evidence supports.
- **$ 7 (EST-l):** no required unique; crit and bow gear, with no prices.
- **Camp 4 (EST-m):** Ice Shot from level 1; `manaUnreserved` is negative from
  12–28 onward, and the campaign caps hold Flame Dash and the critical supports
  inside the tight early budgets. *Re-review on integration* (mana defect).

### lightning-arrow-deadeye — published 4/7/10/8, B

- **T 4 (EST-m):** same bow shell as Ice Shot; physical burst is the authored
  death mode.
- **ST 6 (EST-m):** the red-map gate passes only with flasks enabled — 70,685
  against an 80,000 floor with flasks off. That is a flask-dependent damage
  floor, and a rating limitation even though the gate passes.
- **C 8 (EST-m):** pierce and chain give strong pack coverage and range; 10 is not
  evidenced.
- **$ 8 (EST-l):** no required unique and a cheap league starter per the seed.
- **Camp 5 (EST-m):** Split Arrow carries 1–11 and Lightning Arrow takes over at
  12; `manaUnreserved` is negative from 12–28 onward, and the campaign caps hold
  Herald of Thunder, Flame Dash and the critical supports inside the early
  budgets. *Re-review on integration* (mana defect).

### meta-animate-weapon-ranged-arms-necromancer — published 9/9/7/4, B

- **T 7 (EST-l):** a block-capped Necromancer shell with 7.3k life and 1.8k ES.
  *Limit:* defence assumes minions and the pinnacle uniques; chaos depends on the
  flask.
- **ST 7 (EST-l):** ranged poison blades, eight modelled, with pierce and GMP.
  Poison ramp and blade uptime are unproven; legacy 9 had no comparator.
- **C 7 (EST-l):** ranged weapons fire while you move, which is strong; weapon
  supply, expiry and AI cap it.
- **$ 4 (EST-l):** three core uniques including a pinnacle unique (Covenant,
  Darkness Enthroned, Ashes of the Stars) and seven optional luxury items
  including Mageblood. Expensive, but the guide claims a cheap pre-pinnacle
  version; no prices exist to check that claim.
- **Camp 5 (EST-m):** SRS → Absolution → Animate Weapons at level 80; baseline
  mana is negative at 28–38 and 38–68. The leveling playstyle is not the endgame
  playstyle.

### meta-cyclone-of-tumult-slayer — published 8/9/8/4, B

- **T 7 (EST-l):** a block and armour shell on 5.5k life, but chaos is 60% without
  the flask and block needs gear.
- **ST 8 (EST-l):** fast crit Cyclone; melee uptime is the authored con, and the
  9 legacy came from a DPS comparison.
- **C 8 (EST-l):** fast staff Cyclone with area damage is strong coverage; the
  staff/crit cost is a build constraint, not a clear-speed one.
- **$ 4 (EST-l):** one core unique (The Stampede) plus optional Mageblood and
  Headhunter; the seed calls the staff and crit expensive. No prices.
- **Camp 6 (EST-m):** Ground Slam → Cyclone at 28 → Cyclone of Tumult at 90;
  baseline mana is negative at 38–68 (−208 net). Mana is the campaign risk.

### meta-storm-burst-repulsion-hierophant — published 8/9/7/4, B

- **T 8 (EST-l):** block, Mind over Matter and Arcane Cloak on 5.5k life; chaos
  needs the flask (68% without it).
- **ST 8 (EST-l):** the gate reports `dpsSource: player` with one minion
  measuring 324,651 per totem; the four-totem model is 1,298,604 before uptime,
  against the 294,645 per-totem Arc Totem comparator. Eight is an authored
  estimate, not the legacy 9, and totem uptime and mobile-boss dodging remain
  unmeasured.
- **C 7 (EST-l):** orbs and totems give pack coverage; placement and resummoning
  are the authored costs.
- **$ 4 (EST-l):** two pinnacle core uniques and a Shaper-shield cost; optional
  jewels. No prices.
- **Camp 6 (EST-m):** Rolling Magma → Storm Burst at 28; mana positive at 38–68,
  though six attribute shortfalls are tolerated.

### penance-brand-elementalist — published 5/8/7/7, A

- **T 5 (EST-l):** 8.1k life with 1.9k ES and capped chaos, but a 10.9k max hit;
  the only mitigation evidenced is a refreshing aegis, with no armour, block or
  suppression layer.
- **ST 6 (EST-l):** ignite and brand charge ramp; the legacy 8 needed a ramp
  argument it never made.
- **C 7 (EST-l):** ignite proliferation clears packs while you move; charge time
  and stragglers are the authored cons.
- **$ 7 (EST-l):** no required unique; the six-link and gem levels.
- **Camp 7 (EST-l):** Rolling Magma until 68, then Penance Brand; smooth mana,
  one early tolerance, one defined transition.

### poison-ranged-animate-weapon-necromancer — published 6/8/7/8, A

- **T 6 (EST-l):** 5.9k life but only 276 ES and 10.2k max hit; chaos 63% at red
  maps and flask-supplied at pinnacle.
- **ST 8 (EST-l):** poison stacking over eight ranged blades is the build's real
  strength; ramp time is disclosed.
- **C 6 (EST-l):** poison ticks while you move, but the authored con is slow clear
  and the weapons must be supplied.
- **$ 8 (EST-l):** no required unique; gem slots and levels.
- **Camp 5 (EST-l):** Animate Weapon from 12; mana positive; seven early attribute
  tolerances.

### righteous-fire-chieftain — published 9/7/7/9, S

- **T 8 (EST-m):** 80% fire resistance, 9.0k life, 13.4k max hit and a
  net-positive self-burn. *Limit:* three endurance charges are a `config`
  override, the flasks carry the chaos cap (68% without them), and the physical
  max hit is below the Juggernaut line the seed used as its benchmark. Legacy 9
  is a comparison to another build, not an exceptional-coverage claim.
- **ST 7 (EST-l):** an aura build that must stand close; the seed itself says it
  is not a dedicated bosser.
- **C 7 (EST-l):** the aura and Hinekora explosions clear while moving; radius and
  single-target overlap are the limits.
- **$ 8 (EST-l):** no required unique, but endgame gem levels and the six-link are
  expensive by the build's own con.
- **Camp 6 (EST-l):** Rolling Magma → Fire Trap at 12, RF only at 90; the late
  switch is the authored campaign cost.

### skeletons-of-mages-necromancer — published 7/8/9/8, S

- **T 7 (EST-l):** Bone Offering block shell plus minions taking hits; 6.4k life
  with 1.7k ES. *Limit:* block needs corpses and minions.
- **ST 8 (EST-m):** seven ranged mages with Empower; random elements are the
  authored scaling risk.
- **C 8 (EST-m):** ranged minions clear autonomously; legacy 9 needs endgame
  gameplay and a comparator.
- **$ 8 (EST-l):** no required uniques, but the transfigured gem and expensive
  endgame links.
- **Camp 6 (EST-l):** Raise Zombie → Skeletons at 12 → Mages at 38; mana strongly
  positive and no attribute shortfalls.

### smite-divine-judgement-inquisitor — published 7/8/7/7, A

- **T 5 (EST-m):** 5.3k life, 25.9k EHP and a 10.0k max hit, thin for pinnacle;
  the endgame mana pool is negative (see §5), which undercuts "reliable
  survival".
- **ST 5 (EST-l):** the Smite of Divine Judgement package needs a crit shell, and
  its judgement payload is not evidenced in the gate, so the second hit is
  unproven.
- **C 6 (EST-l):** hits the target and nearby enemies only; melee range is the
  dominant limit.
- **$ 7 (EST-l):** no required unique; crit gear and the six-link.
- **Camp 5 (EST-m):** Static Strike carries to 80 before Smite; baseline mana is
  negative at 28–38 and 38–68. That is a long route behind the advertised skill.

### spectre-necromancer — published 6/6/5/9, A

- **T 6 (EST-l):** 7.7k life with 1.8k ES and capped chaos that survives without
  flasks; the shell depends on minions being alive.
- **ST 6 (EST-l):** spectre damage depends on acquisition and AI; no required
  unique, but the top-end spectre package is not evidenced.
- **C 5 (EST-l):** low-APM but slow; the authored con is minion AI and slow clear.
- **$ 8 (EST-l):** no required unique and shared caster gear, but many gem slots;
  no dated prices to support 9.
- **Camp 6 (EST-l):** Skeletons → Spectre at 12; acquiring spectres is the route
  step; mana strongly positive.

### summon-golem-elementalist — published 6/6/5/9, A

- **T 6 (EST-l):** 7.5k life with 2.0k ES; minions absorb pressure but the player
  is fragile without them.
- **ST 6 (EST-l):** three Stone Golems, lower damage than skeletons by the
  build's own comparison.
- **C 5 (EST-l):** slow clear and permanent-minion AI.
- **$ 8 (EST-l):** no required unique; many gem slots.
- **Camp 6 (EST-l):** Skeletons → Stone Golem at 38; the golem gem arrives late.

### summon-raging-spirit-necromancer — published 5/8/6/9, A

- **T 5 (EST-l):** 7.2k life with 1.8k ES; spirits are the screen and they expire.
- **ST 8 (EST-l):** ten spirits with high uptime and a strong boss setup; expiry
  is the authored risk.
- **C 6 (EST-l):** spirits seek enemies, but slow clear is the authored con.
- **$ 8 (EST-l):** no required unique; many gem slots and levels.
- **Camp 7 (EST-l):** SRS from 12 with no skill swap, mana strongly positive.

### summon-skeletons-necromancer — published 5/9/5/9, A

- **T 5 (EST-l):** 7.1k life with 1.7k ES; minions take the hits.
- **ST 8 (EST-m):** six skeletons with Multistrike and Brutality; legacy 9 had no
  comparator or sign-off.
- **C 5 (EST-l):** melee minion AI and offering setup; slow clear.
- **$ 8 (EST-l):** no required uniques and a cheap league start, but many gem
  slots; no prices.
- **Camp 7 (EST-l):** Raise Zombie → Skeletons at 12; mana strongly positive; five
  early tolerances.

### winter-orb-elementalist — published 5/7/8/7, A

- **T 6 (EST-m):** 7.3k life with 2.2k ES, 16.5k max hit and chaos capped without
  flasks; the channel roots the character in place, which is the authored risk.
- **ST 6 (EST-m):** sustained channelled damage is the authored weakness, and
  `manaUnreserved` is negative from 28–38 onward.
- **C 8 (EST-m):** damage continues while moving between channels, with freeze as
  defence; the mana defect caps practical uptime until fixed.
- **$ 7 (EST-l):** no required unique; gear slots for defences.
- **Camp 4 (EST-m):** Freezing Pulse covers 12–28, then Winter Orb from 28;
  `manaUnreserved` is negative from 28–38 onward. The trigger now matches the
  gem's level requirement and the campaign caps replace the old attribute debt.
  *Re-review on integration* (mana defect).

## 4. Cross-catalogue findings

### 4.1 The published high scores are provisional legacy numbers

Legacy 9/10 values in the catalogue:

| Build | Legacy 9/10 axes |
|---|---|
| arc-elementalist | T 10, ST 10, C 9, $ 9 |
| boneshatter-juggernaut | T 10, ST 10, C 9, $ 9 |
| arc-totem-hierophant | T 10, $ 9 |
| crushing-fist-gladiator | T 10, $ 9 |
| animate-weapon-necromancer | ST 9 |
| cyclone-juggernaut | ST 9 |
| flicker-strike-slayer | C 9 |
| ice-shot-deadeye | C 10 |
| lightning-arrow-deadeye | C 10 |
| meta-animate-weapon-ranged-arms-necromancer | T 9, ST 9 |
| meta-cyclone-of-tumult-slayer | ST 9 |
| righteous-fire-chieftain | T 9, $ 9 |
| skeletons-of-mages-necromancer | C 9, $ 9 |
| spectre-necromancer | $ 9 |
| summon-golem-elementalist | $ 9 |
| summon-raging-spirit-necromancer | $ 9 |
| summon-skeletons-necromancer | ST 9, $ 9 |

No rating in the baseline carries a dimension-specific comparator, a sign-off
revision or a gameplay evidence record, and no first-pass review supplied one.
That is **28 high cells across 17 builds** (Arc and Boneshatter carry four each).
Under [RATINGS.md](./RATINGS.md) §6 none of these can be republished as-is; this
audit replaces each with an estimate below 9 or `null`.

Where a 9 still looks plausible (Arc single target, Arc clear, Boneshatter single
target, Skeletons single target), it is recorded as a **candidate** that needs
sustained-uptime gameplay, a named comparator and a named sign-off. It is not in
the proposed column.

### 4.2 Five seeds justify ratings with gate margins or other builds' numbers

`src/builds/arc-elementalist.yaml`, `arc-totem-hierophant.yaml`,
`boneshatter-juggernaut.yaml`, `crushing-fist-gladiator.yaml` and
`righteous-fire-chieftain.yaml` carry `ratings` comments that derive scores from
DPS, EHP and max-hit comparisons to other builds ("36% above the corrected
Boneshatter baseline", "below the 449k Cyclone carries into a 9", "10s on the
measured gates"). That is the exact practice the policy forbids; the comments
must be replaced with dimension-specific evidence (a future correction), not
kept as rationale.

### 4.3 Config windows are disclosed in seeds but not in the ratings

- Arc: shock + 25% effect, exposure, three endurance charges, stationary,
  Convergence; the seed calls the 10 a window rating.
- Flicker: three frenzy charges overridden.
- RF: three endurance charges overridden.
- Meta builds reach red maps on the **trade** budget, not SSF.

Any future 9/10 or `REVIEWED` score must name the window and whether it is
sustained.

### 4.4 Flask dependence is broad at pinnacle

`no-flasks.json` shows 13 failures in 176 steps; most are **chaos resistance at
pinnacle** (68% or 60% against 75%), because the Amethyst Flask supplies the cap.
Affected builds include Arc Totem, Crushing Fist, Cyclone, Flicker, Ice Shot, LA,
Meta AW, Meta Cyclone, Repulsion and RF. Other builds — including Boneshatter,
Arc, Absolution, ED, Animate Weapon, poison AW, Penance, Mages, Smite, Spectre,
Golem, SRS, Skeletons, Ice Nova and Winter Orb — still pass with flasks off.
Lightning Arrow's red-map damage gate also fails without flasks (70,685 <
80,000).

This is a tankiness and single-target limitation that the published ratings never
state.

### 4.5 Cost has no dated gear evidence

`economy.json` is a **tier** catalogue (currency, fragment, divination and unique
base), captured for the Covens league on 2026-11-28. It contains no item-level
gear prices. No cost score above 8 can be defended, and the nine cost-9 legacy
values are unsupported by price evidence. The mandatory-versus-luxury split is
visible (Meta AW: 3 mandatory, 7 optional including Mageblood; Meta Cyclone:
Stampede plus optional Mageblood/Headhunter; Crushing Fist: one optional
uber-boss shield), but the currency claim is not.

### 4.6 Campaign leveling has no field and no playtest

Every campaign value above is an estimate from the route, transition count,
early-gem legality and baseline mana. Four builds show a pool that cannot pay the
next cast at leveling checkpoints, or `manaUnreserved` below zero (Ice Nova,
Winter Orb, Ice Shot, LA); three more show negative net mana later in the route
(Meta Cyclone at 38–68, Meta AW at 38–68, Smite at 28–68). Those are the strongest
static inputs the campaign axis has. They support estimates, not a `REVIEWED`
status.

### 4.7 Medal consequence

Because the medal recomputes from four published axes, adopting any of these
estimates necessarily moves medals: the two `S+` builds would become `S`/`A`, the
five `S` builds would become `A`, and five `A` builds would become `B` (Ice Nova,
Penance, Smite, Spectre, Golem). Repulsion's single target is now an authored
estimate of 8, so its numeric axis moves from the legacy 9 but the medal still
computes to `B`. The formula is unchanged and must stay unchanged; this is a
decision for the owner, not a side effect to slip in. The `→` column in §2 is
indicative only, since the proposed values are estimates.

## 5. Future build corrections (separate from rating changes)

These are evidence findings, not score proposals. They belong to the build-fix
track and must not be rolled into a rating commit.

1. **Baseline mana defects, four builds.** `manaUnreserved`/`manaCost` per
   checkpoint, from the committed build JSON (12–28 / 28–38 / 38–68 / white / red
   / pinnacle):
   - Ice Nova: 7/22 · −252/30 · −465/57 · −501/60 · −386/78 · −381/81
   - Winter Orb: 7/4 · −252/6 · −509/11 · −551/11 · −424/14 · −433/14
   - Ice Shot: −113/11 · −17/14 · −60/20 · −51/24 · −35/20 · −30/19
   - Lightning Arrow: −5/11 · −17/14 · −60/20 · −52/24 · −36/20 · −36/19

   `manaUnreserved` is what is left after reservations; a cost larger than that,
   or a negative pool, means the next cast cannot be paid from the pool and must
   be refilled. A **net** figure elsewhere in this document is
   `manaUnreserved − manaCost`, which is not the same field and is never quoted as
   unreserved mana. Parent reports these four are already absent in the
   in-progress generated revisions; keep the baseline finding for the audit trail
   and re-review those four ratings on integration.
2. **Additional negative net mana, unconfirmed.** Smite (−142/−67/−52 at white /
   red / pinnacle), Meta Cyclone (−221/−279/−294), Meta AW (−3 at 28–38, −18 at
   38–68). These are nets, not unreserved pools. Attack builds can in principle
   refill by leech, so they are "not demonstrated", not proven defects; verify
   before filing.
3. **Legal gem debt, reduced.** The attribute-debt pass cleared
   `righteous-fire-chieftain`, `meta-cyclone-of-tumult-slayer`,
   `lightning-arrow-deadeye`, `ice-shot-deadeye`, `ice-nova-elementalist`,
   `winter-orb-elementalist` and `smite-divine-judgement-inquisitor` entirely:
   their trade and campaign gear now carries the needed attributes and the
   remaining campaign gems are explicitly level-capped. The register still lists
   true shortfalls for other builds, including the four main-skill repairs
   (Cyclone, Flicker, Animate Weapon, Meta Animate Weapon); any rating that rests
   on those gems must say the gem is tolerated, not legal.
4. **Arc Totem identity.** `mainSkill` is Lightning Tendrils of Eccentricity; Arc
   is the unmeasured helmet four-link and the name is a frozen slug. Claims and
   ratings must not conflate the two, and the clear score rests on an unmeasured
   setup.
5. **Repulsion and Arc Totem modelling.** Both report `dpsSource: player` and one
   minion while the builds use four and two totems. Repulsion's single target is
   now the authored four-totem estimate in §3; confirm the per-totem model and
   the totem uptime before treating either as sustained boss damage.
6. **Other modelling gaps.** Absolution reports one sentinel; AW/Meta AW model
   eight blades; SRS ten spirits; Smite's judgement payload and Penance's ignite
   ramp are not evidenced. Do not treat those DPS fields as sustained boss damage.
7. **Crushing Fist claim conflict.** The pros say the main skill is an act 1
   reward; the route uses Cleave and Double Strike to 68. Confirm and correct one.
8. **Flask-dependent floors.** LA fails the red-map damage floor with flasks off;
   ten builds fail the pinnacle chaos floor with flasks off. Disclose in the
   defensives and single-target sections or fix the gear.
9. **Rating comments to replace.** The five seeds in §4.2 need comments that state
   dimension-specific evidence and limitations instead of gate and cross-build
   comparisons.

## 6. What remains unresolved

- **No gameplay evidence anywhere.** Every proposed score is `ESTIMATED`; none is
  `REVIEWED`. Estimates at 8 or below are publishable as explicit estimates, with
  their confidence and limitations; no 9 or 10 meets the comparator, sign-off and
  gameplay bar on this audit.
- **Repulsion single target is estimated, not retained.** The legacy 9 is
  replaced by an authored 8 built on the 324,651 per-totem measurement and the
  four-totem 1,298,604 model, with uptime and mobile-boss dodging disclosed as
  unmeasured. It is not a proven boss-killer claim and the numeric axis no longer
  carries a 9.
- **No dated gear prices.** Cost stays at 8 or below; the cost-9 legacy values
  cannot be re-signed. A dated snapshot plus mandatory/luxury split would unblock
  9 candidates.
- **Campaign axis unmeasured.** Values are hypotheses; they are not a published
  field and do not enter the medal.
- **Mana fixes in flight.** The four confirmed mana defects are baseline findings
  only; ratings for Ice Nova, Winter Orb, Ice Shot and LA must be re-reviewed on
  integration, not before.
- **Modelling verification.** Totem counts, minion counts, judgement payload,
  ignite ramp, blade count and trauma stacks need an oracle or gameplay check
  before any high score.
- **Melee first-pass correction.** All melee numbers here are from worktree HEAD;
  the first pass read some values from the dirty checkout. The committed baseline
  confirms Boneshatter's 570,538 / 509,805 split and the Sunder 28–38 step; where
  a first-pass note differs, this document's committed values win.
- **Owner decisions.** Whether to adopt any proposal, and the consequent medal
  moves, are not decided here. No rating, seed, medal or generated file was
  edited.

## 7. Implementation addendum (release 0.92.0)

The catalogue's feature commits are `769c5ac` (rating evidence and campaign
axis) and `ca3ba39` (legal-mana integration); the release commit is separate.
These final deviations from the first-pass proposal are what shipped:

- **Poison Animate Weapon single target 8 → 7.** The same eight-blade model
  measures 108,064 here against 207,878 on the 7-rated Meta Animate Weapon; the
  weaker of two comparable models does not hold 8.
- **Smite of Divine Judgement single target 5 → 6.** The measured 36,456 is the
  first hit only; the unmodelled judgement payload leaves the package above the
  6-rated Stone Golem and Spectre boss numbers (14,145 and 12,969) and below the
  sustained 8s.
- **Winter Orb tankiness 6 → 5.** The current pinnacle shell is 54,115 EHP and a
  15,888 physical max hit after Determination was removed; the lost armour layer
  is a real physical-burst weakness.
- **Campaign leveling 5 (medium) for the four corrected routes.** Ice Nova, Ice
  Shot, Lightning Arrow and Winter Orb now publish an explicit estimate after
  the legal mana/attribute correction. All four are mana-positive at every
  checkpoint; the scores reflect the campaign caps, the Winter Orb transition now
  starting at 28, and the Ice Shot Precision cap.
- **Residual debt is known and disclosed, and smaller.** The attribute-debt pass
  cleared the seven builds it touched, so the register no longer lists
  Righteous Fire's Swift Affliction and Malevolence, Meta Cyclone's intelligence
  gems, the bow and caster main-link supports, or Smite's Multistrike. Entries
  that remain belong to other builds and are true checkpoint shortfalls.
- **No score is REVIEWED or VERIFIED and no 9 or 10 is signed.** Repulsion
  single target is now an authored ESTIMATED 8; the four published endgame axes
  remain numeric.