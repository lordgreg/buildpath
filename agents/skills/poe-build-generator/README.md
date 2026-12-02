# poe-build-generator - how to use it

Gate-validated, PoB-measured Path of Exile 1 build plans. The skill document
([`SKILL.md`](./SKILL.md)) is the contract; this README is the
operator's manual: what to run, in what order, and what a good result looks like.

Everything is deterministic and offline-first. Numbers come from scripts or from a cited source,
never from the model. Missing tooling or data stops the run with `UNMEASURED`; it never becomes
an estimate.

---

## 1. Requirements

| Need | Why | Without it |
|---|---|---|
| Python 3.10+ | every script | nothing runs |
| Path of Building `src/` (`POB_SRC`) | headless measurement | PoB values stay `UNMEASURED` |
| LuaJIT | runs `pob_driver.lua` | `pob_calc.py stats` exits 1 |
| `lua-utf8` on `LUA_CPATH` | PoB needs it | `pob_calc.py stats` exits 1 |
| Network | only for live RePoE / wiki / poe.ninja fetches | use local JSON/HTML sources |

```bash
export SKILL=agents/skills/poe-build-generator          # this directory
export POB_SRC=.cache/pob/src                    # pinned PoB checkout
export LUAJIT_PATH=$(command -v luajit)
```

`lua-utf8` is discovered automatically on common layouts (`/nix/store`, `/usr/lib*`,
`/usr/local/lib`); set `LUA_CPATH` if yours is elsewhere. A missing dependency prints exactly what
is missing and exits 1. It does not estimate.

---

## 2. Layout

```
agents/skills/poe-build-generator/
  SKILL.md                              the contract
  README.md                              this file
  references/
    gates.default.json                   PROPOSED thresholds per step and pool profile
    step-template.md                     per-step authoring template
  scripts/
    intake.py            request -> player-requirements.json, conflict handling
    gates.py             gate templates, evaluation, freeze guard
    grade.py             six-category score and grade
    tree-search.py       three passive tree routes
    xml-patch.py         step XML assembly and validation
    pob_calc.py          share codes, PoB metrics, comparisons, batch audit
    pob_driver.lua       headless PoB driver (used by pob_calc.py)
    optimize.py          Phase 6 loop
    validate.py          Phase 7 blueprint checks
    consistency-checker.py  artifacts agree value for value
    calibrate.py         calibrate gates.default.json from verified builds
    bridge.py            map compiled guides into the blueprint schema + validate
    research.py          Phase 2 report
    gems.py / vendor.py / prices.py / datacache.py   data extraction
    poedata.py           shared class/ascendancy/archetype tables
    tests/               offline acceptance tests + fixtures
```

A generated build lives in a build root:

```
generated-build/
  BUILD.md                 human guide
  build.json               blueprint
  player-requirements.json intake result
  reports/research.md      research report
  runs/<step>/             one playable snapshot per step
```

Every script writes JSON to `--out` and a one-line summary to stdout. Exit codes are uniform:
`0` ok, `1` missing input or tooling, `2` the thing being checked is invalid.

---

## 3. Quick start

```bash
cd agents/skills/poe-build-generator
mkdir -p generated-build/runs/1

# 1. Parse the request (fails on a real conflict)
python3 scripts/intake.py --request "melee + bleed + juggernaut" \
  --out generated-build/player-requirements.json

# 2. Propose gates, then freeze them before measuring anything
python3 scripts/gates.py --template --step 1 --pool-profile LIFE_STANDARD \
  --out generated-build/runs/1/gates.json
python3 scripts/gates.py --step 1 --run-dir generated-build/runs/1 --freeze

# 3. Assemble and validate the step build
#    (author overrides.json, facts.json and tree-data.json first; see
#     references/step-template.md for every field)
python3 scripts/xml-patch.py --step 1 --run-dir generated-build/runs/1

# 4. Measure it
python3 scripts/pob_calc.py stats --step 1 --run-dir generated-build/runs/1 \
  --xml generated-build/runs/1/build.xml

# 5. Evaluate, grade, validate, check consistency
python3 scripts/gates.py --step 1 --run-dir generated-build/runs/1
python3 scripts/grade.py --step 1 --run-dir generated-build/runs/1
python3 scripts/validate.py --step 1 --run-dir generated-build/runs/1
python3 scripts/consistency-checker.py --step 1 --run-dir generated-build/runs/1
```

If step 1 has no `overrides.json` / `tree-data.json` yet, start from the fixtures to see the
shape: `scripts/fixtures/consistent/`.

---

## 4. Scenarios

### 4.1 A new build from an archetype

```bash
python3 scripts/intake.py --request "bow + lightning arrow + deadeye" \
  --out generated-build/player-requirements.json
```

The intake file records archetypes, class, ascendancy, league and the flags that change the plan
(hardcore, SSF, budget, content). Then run the phases in order:

| Phase | Command |
|---|---|
| 2 Research | write `runs/<step>/research.json`, then `research.py` |
| 3 Candidates | choose three; record why each is viable |
| 4 Design | `gems.py`, `vendor.py`, `prices.py`, `tree-search.py` |
| 5 Calculate | `xml-patch.py`, `pob_calc.py stats` |
| 6 Optimize | `optimize.py` |
| 7 Validate | `validate.py`, `consistency-checker.py` |
| 8 Review | fresh subagent or self-review against the skill's questions |
| 9 Finalize | `grade.py`, `consistency-checker.py`, write `BUILD.md` |

### 4.2 "melee + bleed + juggernaut"

`intake.py` parses `melee` as the archetype and `bleed` as the DoT archetype; Juggernaut supports
both, so this passes:

```bash
python3 scripts/intake.py --request "melee + bleed + juggernaut" \
  --out generated-build/player-requirements.json
# intake: OK
```

Then author three skills per phase in `runs/<step>/overrides.json`, generate three tree routes,
and measure each step. The skill's acceptance test 1 is exactly this request.

### 4.3 Conflict: "caster + Juggernaut" fails, `--force` proceeds

```bash
python3 scripts/intake.py --request "caster + juggernaut" \
  --out generated-build/player-requirements.json
# intake: CONFLICT -> ...
#   - conflict: Spell caster is not what Juggernaut supports; it supports Damage over time, Melee attack
#   closest for caster: Witch: Elementalist, Necromancer, Occultist; Templar: ...
# exit 2
```

The report lists the closest viable ascendancies by class. To follow the literal request anyway:

```bash
python3 scripts/intake.py --request "caster + juggernaut" --force \
  --out generated-build/player-requirements.json
# intake: FORCED (forced, 1 conflict(s)) -> ...
# exit 0
```

The requirements file then carries `"status": "FORCED"` and the conflict, so the review and the
final guide can see that the build was forced. The run continues normally.

An impossible pair is not a preference and is never forced:

```bash
python3 scripts/intake.py --request "juggernaut + witch" --force
# intake: FAILED ... ascendancy_class: expected Marauder, actual Witch
# exit 2
```

### 4.4 A PoE 2 request is declined, even with `--force`

```bash
python3 scripts/intake.py --request "poe 2 stormweaver" --force
# intake: DECLINED ... expected Path of Exile 1
# exit 2
```

The skill never mixes PoE 1 and PoE 2 data, so `--force` does not apply.

### 4.5 Review or improve one existing step

Start from the accepted build XML and its measured metrics, then describe the candidate changes:

`generated-build/runs/5/optimization.json`

```json
{
  "objective": "dps",
  "max_iterations": 15,
  "min_improvement_percent": 1.0,
  "max_stalls": 3,
  "candidates": [
    {"id": "close-combat", "area": "supports",
     "change": "Swap Faster Attacks for Close Combat",
     "xml": "candidates/close-combat.xml"},
    {"id": "rampart", "area": "tree",
     "change": "Take Rampart instead of the travel node",
     "xml": "candidates/rampart.xml"}
  ]
}
```

```bash
python3 scripts/pob_calc.py stats --step 5 --run-dir generated-build/runs/5 \
  --xml generated-build/runs/5/build.xml          # baseline metrics
python3 scripts/optimize.py --step 5 --run-dir generated-build/runs/5
```

The loop measures each candidate, rejects a hard-gate regression regardless of DPS, keeps the
best valid result and stops at the iteration / minimum-improvement / consecutive-stall limit.
The history records why every change was rejected; the winner is copied to `optimized.xml`.

### 4.6 Gates: propose, freeze, evaluate, change with a reason

```bash
# propose from references/gates.default.json for this step and pool profile
python3 scripts/gates.py --template --step 5 --pool-profile CI_ES \
  --out generated-build/runs/5/gates.json

# freeze before measuring
python3 scripts/gates.py --step 5 --run-dir generated-build/runs/5 --freeze

# evaluate (exit 2 if a hard gate fails or is unmeasured)
python3 scripts/gates.py --step 5 --run-dir generated-build/runs/5
```

A frozen gate cannot be edited to fit a result. If a gate really must change, log why:

```json
{
  "gates": [ ... ],
  "revisions": [
    {"id": "resists", "field": "threshold", "by": "gregor",
     "reason": "Aligned with the PoB 2.48 calibration table for step 5"}
  ]
}
```

Reasons that restate the failure ("the build failed it", "too hard") are rejected. A build with
lightning resist 40 against a hard resist gate is `FAILED` and capped at grade 4.0.

### 4.7 Data refresh

```bash
# gems, supports and optional ascendancy text (RePoE, cached with version + hash)
python3 scripts/gems.py --game-version 3.30 --out data/gems.json

# quest rewards and vendor gems from a wiki page
python3 scripts/vendor.py --game-version 3.30 \
  --source "https://www.poewiki.net/wiki/Quest_rewards" --out data/vendor.json

# economy prices and T1/T2/T3 tiers (live poe.ninja or a bundle)
python3 scripts/prices.py --game-version 3.30 --out data/prices.json

# the Phase 2 report
python3 scripts/research.py --step 1 --run-dir generated-build/runs/1
```

`prices.py` never promotes sparse data: entries below `--min-sample` are listed as sparse, and
`--fallback values.json` is the only way a missing value becomes a tier (marked as a fallback).
`vendor.py` rejects a page whose tables are not the documented shape instead of guessing.

### 4.8 PoB share codes

```bash
# decode a published code to XML (4 MiB cap, XML check)
python3 scripts/pob_calc.py decode --code-file ../../public/builds/arc-elementalist.pob \
  --out /tmp/arc.xml

# encode XML back to a share code
python3 scripts/pob_calc.py encode --xml /tmp/arc.xml --out /tmp/arc.pob

# measure with provenance (XML hash, PoB commit, LuaJIT version)
python3 scripts/pob_calc.py stats --xml /tmp/arc.xml --out /tmp/arc-metrics.json

# compare two measurements
python3 scripts/pob_calc.py compare --base base.json --candidate candidate.json \
  --objective dps
```

`stats` also validates the run against the step's `overrides.json`: wrong class, ascendancy, main
skill, missing supports, passive budget or unresolved ids exit 2.

### 4.9 Check the skill against the existing build guides

The repository ships its published guides in `../../public/builds/*.pob`. The batch audit checks every
one of them:

```bash
# fast, offline: decode each code and read the XML structure
python3 scripts/pob_calc.py batch --offline --dir ../../public/builds

# real measurement: load each build in headless PoB (about 2s per build)
python3 scripts/pob_calc.py batch --dir ../../public/builds

# a subset while iterating
python3 scripts/pob_calc.py batch --offline --dir ../../public/builds --limit 3
```

Current result: **every committed code decodes and loads**, with class, ascendancy, level,
passive count, DPS and life. The driver infers the ascendancy from the allocated ascendancy nodes when PoB's selector is
`"None"` (the published codes leave the selector at 0), and reports `ascendancySource` and
`ascendancyNodes` so the difference is visible rather than hidden.

### 4.10 Calibrate the gate defaults

`references/gates.default.json` ships `PROPOSED` thresholds. They are calibrated from the
repository's committed verified builds, which already carry their own Standard and Dad gates:

```bash
python3 scripts/calibrate.py   --builds ../../src/generated/builds   --defaults references/gates.default.json   --out reports/gate-calibration.json          # report only
python3 scripts/calibrate.py --builds ../../src/generated/builds --write   # update the defaults
```

The calibration uses the builds' own thresholds for life, DPS, max hit and EHP, and the measured
p10 for elemental and chaos resistance. `CI_ES`, `MINION_OR_PROXY` and `MANA_STACKER` pools stay
`PROPOSED`: the corpus is life-based, and a threshold is never invented from the wrong pool.

### 4.11 Check the repository's compiled guides

`bridge.py` converts `src/generated/builds/*.json` into the skill's blueprint schema (steps,
skills, supports, gem sources, gear tags, ascendancy labs, canonical `ratings` and
`ratingEvidence`) and runs `validate.py` on every mapped step with the build's own measured
metrics:

```bash
python3 scripts/bridge.py   --builds ../../src/generated/builds   --out-dir .cache/skill-bridge   --validate --strict
```

Current result: **every committed blueprint validates with 0 failed checks**; the
`UNMEASURED` count depends on the corpus because the repository does not record attribute
requirements or item price tiers, and an absent rating record stays absent. This is the
guide-text and gear check; the PoB batch in 4.9 is the load and measurement check.

### 4.12 Offline / CI mode

```bash
cd scripts
python3 -m unittest discover -s tests            # offline suite, no PoB, no network
POB_TESTS=1 python3 -m unittest discover -s tests # adds real PoB runs
```

The offline suite covers every script and every failure path; the PoB runs are opt-in so a CI
machine without the pinned checkout still runs the rest.

`.github/workflows/validate-skill.yml` runs the tests, the offline guide audit, the bridge and the
calibration sync check on every change under the skill. The PoB job is manual
(`workflow_dispatch`) because it needs LuaJIT, lua-utf8 and the pinned checkout.

### 4.13 Missing tooling

```bash
python3 scripts/pob_calc.py stats --xml build.xml --out metrics.json
# luajit was not found. Set LUAJIT_PATH or install LuaJIT; numerical work stops here
# and no values are estimated
# exit 1
```

The same applies to a missing PoB source or `lua-utf8`. The step is reported `UNMEASURED`; no
number is invented.

### 4.14 Re-running a step

A run may reuse an earlier result only when the build XML hash, the gates, the config and the PoB
version are unchanged. `pob_calc.py stats` records all four in `provenance`; compare the hash
before trusting a cached `pob-metrics.json`.

### 4.15 Editorial ratings and the checkpoint grade

The six-category grade (`grade.py`) and the site's five editorial ratings are different systems.
The grade is deterministic and stays in `runs/<step>/grade.json`; the ratings are reviewed human
judgements stored on the seed's `ratings` and `ratingEvidence`, compiled into the build JSON. Read
the canonical rules in `../../docs/RATINGS.md` before changing one.

```bash
# Show the canonical numbers and their support for one compiled build.
node -e "const b=require('./src/generated/builds/arc-elementalist.json');
  console.log(JSON.stringify({ratings:b.ratings, ratingEvidence:b.ratingEvidence}, null, 2))"

# Surface ratings through the skill bridge (read-only, scratch output).
python3 scripts/bridge.py --builds ../../src/generated/builds \
  --out-dir /tmp/opencode/exilefoundry-skill-bridge

# Sign a reviewed record after a human has checked the evidence and facts.
npm run builds:sign-rating -- --build arc-elementalist --axis clear --by "reviewer name"
```

Rules that the bridge and the review enforce:

- `ratings.leveling` may be `null`: campaign leveling is published but not always measured.
- `ratingEvidence.<axis>` carries `status` (`VERIFIED`, `REVIEWED`, `ESTIMATED`, `UNMEASURED`),
  `confidence`, `rationale`, `evidence`, `limitations`, an optional comparator and the sign-off.
- A number with no record is `UNMEASURED` and provisional. The bridge copies that state; it does
  not invent a status for a field the repository omits.
- A newly asserted or raised 9 or 10 needs a named comparator, advertised-stage context, stated
  limitations, evidence and a named human sign-off. `ESTIMATED` and `UNMEASURED` never carry a new
  9 or 10; a retained unsupported high score is a recorded gap.
- No gate, grade, checkpoint or medal changes because an editorial rating moved. Ratings are not
  an input to `validate.py` or `grade.py`.

---

## 5. Blueprint shape for `validate.py`

`validate.py` reads `generated-build/build.json`. Minimal step shape:

```json
{
  "build_name": "Lightning Nova Witch",
  "grade": 10.0,
  "status": "PASS",
  "steps": {
    "3": {
      "level": 84,
      "skills": {
        "main": {"name": "Lightning Nova", "gems": ["Lightning Nova", "Lesser Critical Mass Support"], "links": 4},
        "supports": ["Lesser Critical Mass Support"]
      },
      "gem_sources": {
        "Lightning Nova": "quest:The Siren's Cadence",
        "Lesser Critical Mass Support": "vendor:Nessa"
      },
      "attribute_requirements": {"int": 100, "dex": 40},
      "labs_completed": 3,
      "ascendancy_points": 6,
      "passive_budget": 60
    }
  },
  "gear": {
    "economy_tier": "T2",
    "items": [
      {"name": "Wand", "tag": "Mandatory", "price_tier": "T1", "links": 3},
      {"name": "Body armour", "tag": "Recommended", "price_tier": "T3", "links": 5}
    ]
  }
}
```

`steps` may also be a list of objects with `id`. A check whose input is absent is `UNMEASURED`,
never a pass.

---

## 6. Script reference

| Script | Purpose | Key inputs | Outputs | Exit 2 when |
|---|---|---|---|---|
| `intake.py` | parse the request, handle conflicts | `--request` / `--requirements` | `player-requirements.json` + report | declined or conflicting |
| `gates.py` | propose, freeze, evaluate gates | `gates.json`, `measurements.json` | `gate-results.json` | hard gate failed/unmeasured, bad gate change |
| `grade.py` | six-category score | `gate-results.json`, `facts.json` | `grade.json` | a hard gate failed |
| `tree-search.py` | three routes | `tree-data.json` | `tree-search.json` | malformed tree |
| `xml-patch.py` | assemble and validate the step XML | `overrides.json`, `tree-data.json` | `build.xml`, `xml-patch.json` | validation failure |
| `pob_calc.py` | codes, metrics, compare, batch | code / XML / metrics | XML, code, metrics, reports | validation mismatch, batch failure |
| `optimize.py` | Phase 6 loop | `optimization.json`, baseline | `optimization.json`, `optimized.xml` | invalid config |
| `validate.py` | Phase 7 checks | `build.json`, metrics, gates | `validation.json` | a check failed |
| `consistency-checker.py` | artifacts agree | build files + `runs/` | `consistency-check.json` | a value contradicts its source |
| `calibrate.py` | calibrate gate defaults | compiled builds | `gate-calibration.json`, defaults | no usable gate data |
| `bridge.py` | map and validate compiled guides, including canonical ratings/evidence | compiled builds | blueprints, report | a check failed (with `--strict`) |
| `research.py` | Phase 2 report | `research.json` | `reports/research.md`, report | missing version/date, weak conflict |
| `gems.py` | gems/supports/ascendancies | RePoE feed | `data/gems.json` | invalid feed |
| `vendor.py` | quest/vendor data | wiki HTML | `data/vendor.json` | tables not found |
| `prices.py` | prices and tiers | economy bundle | `data/prices.json` | Divine price unusable |

Common flags: `--step`, `--run-dir` (default `runs/<step>`), `--out`, `--force` (intake only).

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `missing input: ...` | wrong `--run-dir` or file not written yet | run the previous phase |
| `luajit was not found` | not installed / not on `PATH` | install LuaJIT or set `LUAJIT_PATH` |
| `lua-utf8 was not found` | PoB cannot load | install `luautf8` or set `LUA_CPATH` |
| `the PoB source was not found` | no pinned checkout | set `POB_SRC` to `PathOfBuilding/src` |
| `the decoded build exceeds the ... cap` | hostile or broken code | refuse it; do not raise the cap |
| `... is not the documented table shape` | wiki markup changed | update the parser or attach the data |
| `hard gate regression` in the optimizer | candidate trades defence for damage | rejected by design |
| `marker_...: FAILED` | guide marker disagrees with the data | fix the guide, not the marker |
| `gate change rejected` | frozen gate edited without a reason | log a real revision reason |

---

## 8. Done when

- `intake.py` is `OK` or `FORCED` (and the conflict is visible).
- Every hard gate is measured and passing; otherwise `FAILED`.
- `pob_calc.py stats` resolved every item, gem and node.
- `grade.py` produced a grade and `validate.py` has no failed checks.
- `optimize.py` stopped by its own rules with the reason recorded.
- `consistency-checker.py` reports no failed checks.
- `BUILD.md` and `build.json` agree value for value, and every number is marked.
- When the ExileFoundry repo is present, every editorial axis has its canonical number and evidence
  status; a 9/10 is signed, has a comparator and does not claim an invented playtest.
