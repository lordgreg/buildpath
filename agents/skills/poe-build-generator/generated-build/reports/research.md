# Research report - step endgame-pinnacle

- Game version: 3.30.0
- League: Covens
- Sources: 5
- Conflicts: 2
- Uncertainties: 3

## Sources

| Source | Version | Date | URL |
|---|---|---|---|
| Path of Building Community (pinned checkout) | v2.69.0 | 2026-11-27 | https://github.com/PathOfBuildingCommunity/PathOfBuilding |
| RePoE fork gem export (src/generated/gem-levels.json) | 3.30 | 2026-11-26 | https://github.com/repoe-fork/repoe-fork.github.io |
| BuildPath patch facts | 3.30.0 | 2026-11-26 | https://github.com/lordgreg/buildpath/blob/master/src/generated/patch-facts.json |
| BuildPath gate thresholds (scripts/builds/gates.yaml) | 3.30.0 | 2026-11-29 | https://github.com/lordgreg/buildpath |
| poe.ninja economy snapshot (src/generated/economy.json) | Covens | 2026-11-28 | https://poe.ninja/poe1/economy |

## Conflicts

### What "thorns" means in Path of Exile 1 3.30

- **Path of Building unique data**: Reflect mods such as Bramblejack and Bitter Instinct are flat values between 15 and 300 damage per hit
- **RePoE 3.30 gem data**: Retaliation skills exist as seven actives plus one support, all gated on blocking a hit

Resolution: Retaliation is the only mechanic that scales; flat reflect is recorded as a rejected candidate, not a build

### Reckoning, Vengeance and Riposte

- **Older community guides**: counterattack gems are the tank build
- **RePoE 3.30 gem export**: none of the three exists; the gems.json list has seven retaliation actives and no counterattacks

Resolution: RePoE 3.30 wins: the counterattacks are gone, the retaliation skills reuse their gem ids

## Uncertainties

| Topic | Why it is open | Next action |
|---|---|---|
| Sustained damage of a cooldown skill | PoB reports the main output for Crushing Fist; the 4 second cooldown is a throughput cap the PoB DPS figure does not show | treat the PoB number as the hit-side figure and state the cooldown in the guide |
| Gear price tiers for the economy | the repository records gear budgets (ssf-start, ssf-week1, trade) but not per-item price tiers | grade gear accessibility from poe.ninja prices in a later pass |
| Travel share of the passive tree | the compiled step trees carry ids, names and positions but not the full TreeData stat blocks | export TreeData into runs/<step>/tree-data.json and re-run tree-search.py |
