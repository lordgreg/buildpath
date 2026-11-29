# Step template

One step is one playable snapshot: a level, a tree, a gear set and a skill setup that a
player can actually reach at that point. Copy this file per step and fill every field. A field
with no measurement is `UNMEASURED`, never blank and never estimated.

The step is authored here, then materialised as the run artifacts the scripts read. A step id
is stable (D32): moving a trigger must not rename a URL, a PoB set or a calibration key.

## 1. Identity

| Field | Value |
|---|---|
| Step id | `5` |
| Title | Endgame and pinnacle |
| Phase | leveling / maps / pinnacle |
| Target level | `95` |
| Target milestone | `all pinnacle bosses, 4 voidstones` |
| Pool profile | `LIFE_STANDARD` / `CI_ES` / `LOW_LIFE` / `MINION_OR_PROXY` / `MANA_STACKER` |
| Gate profile | `Standard` / `Dad` |
| Previous accepted step | `4` |
| Build status | `COMPLETE` / `PROVISIONAL` / `FAILED` / `INCOMPLETE` |

## 2. Skills

| Phase | Main skill | Links | Supports | Gem levels | Quality | Earliest level | Acquisition |
|---|---|---|---|---|---|---|---|
| Leveling | | 4L | | | | | quest / vendor / drop / trade / SSF |
| Mapping | | 5L | | | | | |
| Pinnacle | | 6L | | | | | |

Every support listed here must also appear in the gem list, or `xml-patch.py` rejects the step.
Acquisition is a real path, not "drops eventually": name the quest, vendor, Siosa, Divine Font
or trade.

## 3. Gem transitions

| When (trigger) | From | To | Why | Prerequisites | If unmet |
|---|---|---|---|---|---|
| | | | damage / clear / boss / survival / reliability | level, links, attribute, node | keep the previous setup |

Each transition has an exact trigger and a documented prerequisite. "After the campaign" is not
a trigger.

## 4. Ascendancy

| Order | Node | Points | Why | Alternative |
|---|---|---|---|---|
| 1 | | 2 | | |

Lab timing: Normal `33` / Cruel `55` / Merciless `68` / Eternal `90`. Ascendancy points claimed
must not exceed `2 x labs_completed` (8 total), or `validate.py` fails the step.

## 5. Passive tree

| Route | Purpose | Nodes | Budget | Keystones | Masteries | Travel share |
|---|---|---|---|---|---|---|
| Recommended | overall balance | | | | | |
| Damage | single target / scaling | | | | | |
| Defensive | survivability / progression | | | | | |

Budget = level - 1 + quest points obtained by this progress. Node ids come from PoB TreeData;
never invent one. Compare routes at identical level, budget, gear, config and skill setup.

## 6. Gear and weapon progression

| Slot | Item | Tag | Price tier | Links | Attributes | Why | Swap from |
|---|---|---|---|---|---|---|---|
| Weapon | | Mandatory / Recommended / Optional / Luxury | T1-T3 | | | | |

Tags are exactly those four. A Mandatory item above the economy tier fails `validate.py`.
Every transition names the current item, the target, the level, the attribute and link
requirements, and the benefit.

## 7. Gates

Gates are written and frozen before measuring. Propose from `references/gates.default.json`:

```bash
python3 scripts/gates.py --template --step 5 --pool-profile LIFE_STANDARD --out runs/5/gates.json
python3 scripts/gates.py --step 5 --run-dir runs/5 --freeze
```

| Id | Category | Kind | Direction | Metric | Threshold | Rationale | Status |
|---|---|---|---|---|---|---|---|
| resists | resists | hard | at-least | fireResist | 75 | PROPOSED: Act 10 penalty | PROPOSED |
| life-pool | pool | hard | at-least | life | 4500 | PROPOSED: step 5 pool floor | PROPOSED |
| dps | primary-key | soft | at-least | dps | 300000 | PROPOSED: step 5 damage floor | PROPOSED |

A gate changed after freezing needs a logged revision reason that explains the change, not one
that restates the failure.

## 8. Expected PoB statistics

Every number here comes from `runs/<step>/pob-metrics.json`, produced by
`scripts/pob_calc.py stats`. Mark each `VERIFIED`, `PROPOSED`, `UNMEASURED` or `FAILED`.

| Statistic | Value | Provenance |
|---|---|---|
| Combined DPS | | |
| Life / Energy Shield / Ward | | |
| Effective hit pool | | |
| Physical max hit | | |
| Fire / Cold / Lightning / Chaos resist | | |
| Mana cost / unreserved mana | | |
| Str / Dex / Int | | |
| Passive count | | |

## 9. Checkpoints

| Checkpoint | Level | Passives | Life/ES | Resists | Main skill | Provenance |
|---|---|---|---|---|---|---|
| `checkpoint_10` | 10 | | | | | |
| `checkpoint_25` | 25 | | | | | |
| `checkpoint_40` | 40 | | | | | |
| `checkpoint_60` | 60 | | | | | |

Checkpoint ids are stable and match the BuildPath spine. `consistency-checker.py` recomputes the
passive count from `tree-data.json` and fails a stale number.

## 10. Grade and review

| Category | Weight | Score | Basis |
|---|---:|---:|---|
| Damage | 25% | | gate scores |
| Survivability | 25% | | gate scores |
| Progression | 20% | | documented facts |
| Gear accessibility | 15% | | Mandatory items vs tier |
| Playability | 10% | | documented facts |
| Tree efficiency | 5% | | documented facts |

`grade.py` computes the score and the grade (0-10, one decimal). The LLM never assigns one.

Optimization: `scripts/optimize.py` measures the candidates in `optimization.json`, keeps the
best valid result and records why each change was rejected.

| Iteration | Change | Objective | Delta | Accepted | Reason |
|---|---|---:|---:|---|---|

## 11. Known limitations

List what the step cannot do, with the reason and the measurement that shows it. "No known
limitations" is only true when every gate is measured and passing.

## 12. Run artifacts

| File | Written by | Purpose |
|---|---|---|
| `runs/<step>/overrides.json` | author | class, ascendancy, skills, gems, passives, items, level |
| `runs/<step>/config.json` | author | gem cap, passive budget, pool profile |
| `runs/<step>/facts.json` | author | booleans and counts the LLM asserts; never scores |
| `runs/<step>/gates.json` | `gates.py --template`, then author | frozen gate definitions |
| `runs/<step>/gate-results.json` | `gates.py` | pass/fail, margin, 0-1 score per gate |
| `runs/<step>/tree-data.json` | PoB TreeData | nodes, connections, keystones, masteries |
| `runs/<step>/tree-search.json` | `tree-search.py` | three routes with connectivity and attributes |
| `runs/<step>/build.xml` | `xml-patch.py` | assembled step build |
| `runs/<step>/xml-patch.json` | `xml-patch.py` | validation report for the build |
| `runs/<step>/pob-metrics.json` | `pob_calc.py stats` | measured stats with provenance |
| `runs/<step>/grade.json` | `grade.py` | six category scores, grade, status |
| `runs/<step>/optimization.json` | `optimize.py` | candidate history and stopping reason |
| `runs/<step>/validation.json` | `validate.py` | Phase 7 checks |
| `runs/<step>/research.json` | author | sources, conflicts, uncertainties |
| `runs/<step>/consistency-check.json` | `consistency-checker.py` | artifacts agree value for value |
| `reports/research.md` | `research.py` | the research report |

## 13. Done when

- Every gate is measured and every hard gate passes; otherwise the status is `FAILED`.
- The three routes are connected, in budget, and compared like for like.
- Every gem, item and node in the build is resolved by PoB.
- `consistency-checker.py` reports no failed checks.
- `validate.py` reports no failed checks.
- `optimize.py` stopped by its own rules with the reason recorded.
- The guide and `build.json` agree value for value, and every number is marked.
