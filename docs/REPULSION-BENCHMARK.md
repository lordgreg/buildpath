# Offline PoB progression benchmarks

The benchmark compares passive trees and equipment under declared inputs.
Its **competitive status is separate from build gates, deterministic grades,
and editorial ratings**. PoB's selected skill-part numbers are proxies.
They do not establish sustained combat damage.

The Repulsion case for [#39](https://github.com/lordgreg/exilefoundry/issues/39)
is `NOT_BENCHMARKED` for gameplay. The offline comparison is complete;
gameplay trials and a competitive verdict are deferred. The guide changes
already shipped in [#40](https://github.com/lordgreg/exilefoundry/pull/40).

## Run a benchmark for any build

Use Python 3, Node, LuaJIT with `lua-utf8`, and a Git checkout of pinned PoB
at `.cache/pob/src` (or set `POB_DIR`). Use the matching
`scripts/builds/pob/luajit-compat.patch` if required by that PoB revision.
The benchmark operates on local inputs. Ordinary `npm test` does not run
PoB benchmarks.

1. Generate checkpoint XML with
   `npm run builds:verify -- --build=<id> --no-index` in an isolated worktree.
   Record the ExileFoundry revision, PoB revision, patch, and checkpoint IDs.
   Save the original public `.pob` reference before editing it. Without a
   compatible reference, record the specific gap rather than deriving history.
2. Use `node scripts/builds/inspect-pob.mjs SOURCE.pob TREE_VERSION MIGRATED.xml`
   to convert the active spec with PoB's native tree migration. Retain the
   original replay and inspect the node and mastery delta. To select a
   named authored spec and equipment set across stages, use
   `scripts/builds/benchmark-progression.py MANIFEST GENERATED_XML_DIR OUT_DIR`.
   The [Repulsion manifest](../scripts/builds/fixtures/repulsion/progression.json)
   is an example. In a manifest, a stage with no `tree` needs a
   `missingReferenceReason`.
3. Run `python3 scripts/builds/benchmark-matrix.py CASE GENERATED.xml
   [EXTERNAL.xml] [--hybrid HYBRID.xml]`. The case pins level, passive and
   ascendancy allocations (including start nodes), main skill and part,
   encounter and conditional buffs. The `conservative` scenario uses
   the declared flask activations; `no-flasks` disables them. The case may
   explicitly limit the common passive jewel sockets. With no limit, a donor
   jewel without a matching allocated socket makes that arm incompatible.
4. Read the status and reason **before** comparing values. The runner reports
a `MEASURED` arm only if PoB loads the requested tree and masteries, uses
   the declared config and skill part, and the enabled gems meet attributes.
   It also checks level, point/ascendancy counts, and that no flasks remain
   active in the no-flask arm. `INCOMPATIBLE` can retain a diagnostic
   measurement; `UNMEASURED` records missing inputs. Compare A/B only in
   `comparableTreeScenarios`. The inspector records the player-side PoB
   output, which also includes a selected totem skill; it does not
   measure a separate minion output or total active-entity damage. A
   compatible XML replay does not validate item socket colours,
   acquisition cost, or combat uptime.

The matrix uses one gem setup: A = generated tree and gear, B = external tree
with generated gear, C = generated tree with external gear, D = external
tree and gear, E = supplied hybrid or declared equipment swaps. Use
`referenceTreeOnly` when the external stage has no paired gear. Measure
coordinated whole-build alternatives separately: they do not belong in a
tree-isolation comparison if they need their own gems. Keep unavailable
checkpoints and the reasons visible.

## Repulsion: reproduce the latest matched pinnacle case

The [frozen control XML](../scripts/builds/fixtures/repulsion/pinnacle-arcane-control.xml)
is the verified pinnacle checkpoint from `79603c5` (the #40 merge), using
the [matching full PoB](https://pobb.in/F-tcPzp7lypU). PoB is pinned to
`v2.69.0` (`5606cc64fa9f15694e69001a52b90aa968d01a86`), tree `3_30`,
PoE 3.30.0. The external tree is Tatiantel's
[level-87 authored spec](https://pobb.in/ss0FWvazjrjM). Migration preserves
its nodes and masteries. Add one adjacent `+10 Dexterity` node (10829)
from the authored level-97 spec: this is a derived 121-node tree, not
authored level-96 progression. Both have nine ascendancy nodes.

The trees do not share the control's passive jewel sockets. Both arms
therefore leave those sockets empty. Add the same tier-1 `+40 to Strength`
suffix to Body Armour and Belt in the common gear, so both arms can equip
the same gems. Use this deliberately modified gear only for tree
isolation. It does not represent either complete published build.

From the repository root:

```sh
fixtures=scripts/builds/fixtures/repulsion
out=.cache/builds/repulsion-benchmark
mkdir -p "$out"
python3 - "$fixtures" "$out" <<'PY'
from pathlib import Path
import runpy
import sys
import xml.etree.ElementTree as ET

fixtures, out = map(Path, sys.argv[1:])
select = runpy.run_path("scripts/builds/benchmark-progression.py")["select_reference"]
reference = select(fixtures / "tatiantel-ss0FWvazjrjM.pob", {"tree": "Level 87"})
ET.ElementTree(reference).write(out / "reference-original.xml", encoding="utf-8", xml_declaration=True)
control = ET.parse(fixtures / "pinnacle-arcane-control.xml")
items = control.find("Items")
equipped = items.find("ItemSet")
for name in ("Body Armour", "Belt"):
    slot = equipped.find(f'Slot[@name="{name}"]')
    item = items.find(f'Item[@id="{slot.get("itemId")}"]')
    item.text = item.text.rstrip() + "\n+40 to Strength\n"
control.write(out / "common-gear.xml", encoding="utf-8", xml_declaration=True)
PY
export BENCHMARK_POB_REVISION=5606cc64fa9f15694e69001a52b90aa968d01a86
node scripts/builds/inspect-pob.mjs "$out/reference-original.xml" \
  3_30 "$out/reference-migrated.xml" > "$out/migration.json"
POB_TREE_RECIPE="$fixtures/tatiantel-level-87-plus-dexterity.json" \
  node scripts/builds/inspect-pob.mjs "$out/reference-migrated.xml" \
    '' "$out/reference-derived.xml" > "$out/derivation.json"
python3 scripts/builds/benchmark-matrix.py "$fixtures/pinnacle-matched.json" \
  "$out/common-gear.xml" "$out/reference-derived.xml" > "$out/pinnacle-matrix.json"
```

In the [recorded no-flask run](../scripts/builds/fixtures/repulsion/pinnacle-matched-results.json),
both arms were compatible. On the common gear,
Arcane Potency measured **248,067** Max Duration Explode and **33,653 EHP**
against Tatiantel's **1,342,414** and **32,573 EHP**. Life was **4,726**
and **4,066** respectively, so the two variants do not meet the published
pinnacle life floor. These are tree-isolation results on a damage proxy,
not a comparison of legal, gate-passing complete builds.

## Progression and earlier evidence

The archive also preserves [Manni's original paste](https://pobb.in/6EGqvGyghTNQ),
[baseline measurements](../scripts/builds/fixtures/repulsion/baseline-results.json),
and [authored progression replay](../scripts/builds/fixtures/repulsion/progression-results.json)
from the `v0.93.0` starting revision. Its active 3.29 setup showed
1,236,996 selected-part DPS, 50% forced shock, Frenzy charges, and negative
resists. Removing the two forced buffs reduced the selected-part proxy to
700,191. Those original inputs and the pre-fix ExileFoundry gem and no-flask
shortfalls must not be used as evidence about today's guide.

The progression manifest covers the eight authored ExileFoundry checkpoints.
Some early reference trees have no separately authored gear; the point
budgets at like-named stages are not necessarily equal. There is no
measured yellow-map checkpoint to align for this guide. Same-stage probes
that violate point budgets or need missing jewel sockets are incompatible.
The earlier [matched Dynamo replay](../scripts/builds/fixtures/repulsion/tatiantel-matched-results.json)
is kept as a historical tree-isolation comparison alongside the
[Dynamo progression validation](../scripts/builds/fixtures/repulsion/dynamo-journey-results.json).

The recorded [duration](../scripts/builds/fixtures/repulsion/duration-results.json)
and [crit/charge](../scripts/builds/fixtures/repulsion/crit-charge-results.json)
searches are bounded opportunity-cost examples. Their recipe files say
which branch supplied the points. Duration raised the explosion proxy
but could lower orb tick damage or placement speed. Arcane Potency improved
both mapped proxies before it was adopted in #40. The data do not establish
global optimality, realistic uptime, or competitive progression.

### Offline checks

```sh
python3 -m unittest discover -s scripts/builds/tests
python3 -m unittest discover -s agents/skills/poe-build-generator/scripts/tests
npm test
```
