#!/usr/bin/env python3
"""tree-search.py - deterministic passive-tree search for poe-build-generator.

Contract shared by the poe-build-generator scripts:

    inputs   runs/<step>/tree-data.json, optional runs/<step>/config.json
    output   JSON report written to --out (default: runs/<step>/tree-search.json)
    stdout   one summary line plus one line per route
    exit     0 ok, 1 missing or invalid input, 2 malformed tree

Produces three routes per candidate, each a connected set of allocated nodes
that starts at the class start and stays inside the step's point budget:

    recommended   greedy local improvement: best marginal node from the frontier
    damage        beam search: highest attribute + notable value, travel penalised
    defensive     constrained path search: required keystones first, then the
                  best defensive value, with a travel-node cap

Every algorithm only ever adds a node adjacent to an already allocated node, so
a route is connected by construction; connectivity is then verified and
reported, never assumed.

TreeData contract (``runs/<step>/tree-data.json``):

    {
      "version": 1,
      "nodes": [
        {"id": "P0", "type": "passive", "level": 1, "x": 0, "y": 0,
         "attributes": {"str": 2, "dex": 3, "int": 1},
         "children": ["P1"], "parents": [], "tags": [], "score": 0.0}
      ],
      "travel_nodes": ["T1"],
      "keystones": [{"id": "K1", "name": "Keystone name"}],
      "masteries": [{"id": "M1", "name": "Mastery name"}],
      "roots": ["P0"]
    }

``roots`` is optional: nodes without parents are roots. A tree may hold more
than one component (the ascendancy and mastery groups are separate in PoB
exports). The largest component is the passive tree that routes are searched
in; the other components are reported as auxiliary and never allocated.
Node ids, connections, levels and attributes must come from PoB TreeData; this
script never invents a node.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from collections import deque

DEFAULT_RUN_DIR = "runs/%(step)s"

# Route -> search parameters. Objectives are PROPOSED and documented below.
ROUTES = {
    "recommended": {
        "algorithm": "greedy_local_improvement",
        "objective": "balanced",
        "travel_cap": None,
        "require_keystones": False,
    },
    "damage": {
        "algorithm": "beam_search",
        "objective": "damage",
        "travel_cap": None,
        "require_keystones": False,
        "beam_width": 8,
    },
    "defensive": {
        "algorithm": "constrained_path_search",
        "objective": "defensive",
        "travel_cap": 6,
        "require_keystones": True,
    },
}

# Travel-node penalty per objective (PROPOSED search heuristic, not a build stat).
TRAVEL_PENALTIES = {"balanced": 0.5, "damage": 1.0, "defensive": 2.0}

# Node types that count as travel when tree-data.json has no travel_nodes list.
TRAVEL_TYPES = {"travel"}

# Node tags that make a node valuable to the defensive objective.
DEFENSIVE_TAGS = {"life", "energy-shield", "armour", "evasion", "resist", "resistance"}

# Node types/tags that make a node valuable to the damage objective.
OFFENSIVE_TYPES = {"notable", "keystone"}

ATTRIBUTES = ("str", "dex", "int")


def fail(message, code):
    """Exit with a message; 1 for bad input, 2 for a malformed tree."""
    print(message, file=sys.stderr)
    raise SystemExit(code)


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


def origin_key(node):
    """Deterministic ordering for a root candidate."""
    attrs = node.get("attributes") or {}
    return (float(node.get("level", 0)), float(node.get("x", 0)) + float(node.get("y", 0)),
            sum(float(v) for v in attrs.values() if isinstance(v, (int, float))), str(node["id"]))


def load_tree_data(path):
    """Load and validate a TreeData document; returns the normalised tree."""
    data = load_json(path)
    if not isinstance(data, dict):
        fail("tree-data.json must be an object at the top level", 2)
    if data.get("version", 1) != 1:
        fail(f"unsupported TreeData version {data.get('version')}; only version 1 "
                         "is implemented", 2)

    nodes = [node for node in data.get("nodes", []) if isinstance(node, dict)]
    if not nodes:
        fail("tree-data.json has no nodes", 2)

    by_id = {}
    for node in nodes:
        node_id = str(node.get("id", "")).strip()
        if not node_id:
            fail("every tree node needs an id", 2)
        if node_id in by_id:
            fail(f"duplicate tree node id {node_id!r}", 2)
        by_id[node_id] = node

    for node_id, node in by_id.items():
        for key in ("children", "parents"):
            values = node.get(key, [])
            if not isinstance(values, list):
                fail(f"node {node_id} has a non-list {key}", 2)
            for neighbour in values:
                if str(neighbour) not in by_id:
                    label = "child" if key == "children" else "parent"
                    fail(f"node {node_id} references unknown {label} {neighbour}", 2)
        for child in node.get("children", []):
            if node_id not in [str(p) for p in by_id[str(child)].get("parents", [])]:
                fail(f"node {child} does not list {node_id} as a parent", 2)
        for parent in node.get("parents", []):
            if node_id not in [str(c) for c in by_id[str(parent)].get("children", [])]:
                fail(f"node {parent} does not list {node_id} as a child", 2)

    travel = {str(node_id) for node_id in data.get("travel_nodes", []) if isinstance(node_id, str)}
    travel.update(node_id for node_id, node in by_id.items()
                  if str(node.get("type", "")).strip().lower() in TRAVEL_TYPES)

    keystones = [stone for stone in data.get("keystones", []) if isinstance(stone, dict)]
    masteries = [mastery for mastery in data.get("masteries", []) if isinstance(mastery, dict)]

    declared_roots = [str(root) for root in data.get("roots", []) if str(root) in by_id]
    roots = declared_roots or [node_id for node_id, node in by_id.items()
                               if not [p for p in node.get("parents", []) if str(p) in by_id]]

    # Connected components over undirected edges: the passive tree, plus the
    # separate ascendancy / mastery groups PoB exports alongside it.
    components = []
    seen = set()
    for node_id in sorted(by_id):
        if node_id in seen:
            continue
        queue, component = deque([node_id]), []
        seen.add(node_id)
        while queue:
            current = queue.popleft()
            component.append(current)
            for neighbour in (by_id[current].get("children", []) +
                              by_id[current].get("parents", [])):
                neighbour = str(neighbour)
                if neighbour not in seen:
                    seen.add(neighbour)
                    queue.append(neighbour)
        components.append(sorted(component))

    primary_nodes = max(components, key=lambda component: (len(component), component[0]))
    primary_root = min(
        (node_id for node_id in roots if node_id in primary_nodes),
        key=lambda node_id: origin_key(by_id[node_id]),
        default=primary_nodes[0])

    auxiliary = []
    for component in components:
        if component == primary_nodes:
            continue
        component_roots = [node_id for node_id in roots if node_id in component]
        if not component_roots:
            fail(f"tree-data.json component {component} has no root", 2)
        root_id = min(component_roots, key=lambda node_id: origin_key(by_id[node_id]))
        auxiliary.append({
            "root": root_id,
            "type": str(by_id[root_id].get("type", "unknown")),
            "nodes": component,
        })

    return {
        "version": 1,
        "nodes": nodes,
        "by_id": by_id,
        "travel_nodes": travel,
        "keystones": keystones,
        "masteries": masteries,
        "root": primary_root,
        "primary_nodes": set(primary_nodes),
        "auxiliary": auxiliary,
    }


def neighbours(tree, node_id):
    """All nodes linked to node_id, sorted for determinism."""
    node = tree["by_id"][node_id]
    return sorted({str(c) for c in node.get("children", [])} |
                  {str(p) for p in node.get("parents", [])})


def is_travel(tree, node_id):
    return node_id in tree["travel_nodes"]


def node_value(tree, node_id, objective):
    """Marginal value of allocating a node, per objective (PROPOSED weights).

    Attribute points and explicit PoB scores are the measured part; travel
    penalties and tag bonuses are search heuristics, not build statistics.
    """
    node = tree["by_id"][node_id]
    attrs = node.get("attributes") or {}
    attribute_sum = sum(float(value) for value in attrs.values()
                        if isinstance(value, (int, float)))
    measured = node.get("score") if isinstance(node.get("score"), (int, float)) else 0.0
    node_type = str(node.get("type", "")).strip().lower()
    tags = {str(tag).strip().lower() for tag in node.get("tags", [])}

    notable = 3.0 if node_type in OFFENSIVE_TYPES or "notable" in tags else 0.0
    defence = 3.0 if tags & DEFENSIVE_TAGS else 0.0

    if objective == "damage":
        value = 1.5 * attribute_sum + 10.0 * measured + notable
    elif objective == "defensive":
        value = 0.5 * attribute_sum + 10.0 * measured + defence
    else:
        value = attribute_sum + 10.0 * measured + 0.5 * notable

    if is_travel(tree, node_id):
        value -= TRAVEL_PENALTIES.get(objective, 0.5)
    return round(value, 4)


def frontier(tree, allocated):
    """Allocatable neighbours of an allocated set, outside it."""
    candidates = set()
    for node_id in allocated:
        candidates.update(neighbours(tree, node_id))
    return sorted(candidates - set(allocated))


def best_candidate(tree, allocated, objective, travel_cap):
    """Best node to add next; ties break by ascending node id."""
    travel_used = sum(1 for node_id in allocated if is_travel(tree, node_id))
    best_id, best_value = None, None
    for candidate in frontier(tree, allocated):
        if travel_cap is not None and is_travel(tree, candidate) and travel_used >= travel_cap:
            continue
        value = node_value(tree, candidate, objective)
        if best_value is None or value > best_value:
            best_id, best_value = candidate, value
    return best_id


def greedy_route(tree, budget, objective="balanced", travel_cap=None):
    """Grow one route by repeatedly taking the best adjacent node."""
    allocated = [tree["root"]]
    while len(allocated) < budget:
        candidate = best_candidate(tree, allocated, objective, travel_cap)
        if candidate is None:
            break
        allocated.append(candidate)
    return allocated


def beam_route(tree, budget, objective="damage", width=8, travel_cap=None):
    """Keep the best `width` partial routes per level; cumulative scores only."""
    states = [{"ids": [tree["root"]], "allocated": {tree["root"]},
               "score": node_value(tree, tree["root"], objective)}]
    for _ in range(1, budget):
        expanded = []
        for state in states:
            travel_used = sum(1 for node_id in state["ids"] if is_travel(tree, node_id))
            for candidate in frontier(tree, state["allocated"]):
                if travel_cap is not None and is_travel(tree, candidate) and travel_used >= travel_cap:
                    continue
                expanded.append({
                    "ids": state["ids"] + [candidate],
                    "allocated": state["allocated"] | {candidate},
                    "score": round(state["score"] + node_value(tree, candidate, objective), 4),
                })
        if not expanded:
            break
        expanded.sort(key=lambda state: (-state["score"], tuple(state["ids"])))
        states = expanded[:width]
    best = min(states, key=lambda state: (-state["score"], tuple(state["ids"])))
    return best["ids"]


def shortest_path(tree, start, goal):
    """BFS path over undirected edges; None when no path exists."""
    queue = deque([[start]])
    seen = {start}
    while queue:
        path = queue.popleft()
        current = path[-1]
        if current == goal:
            return path
        for neighbour in neighbours(tree, current):
            if neighbour in seen or neighbour not in tree["primary_nodes"]:
                continue
            seen.add(neighbour)
            queue.append(path + [neighbour])
    return None


def constrained_route(tree, budget, keystone_ids, travel_cap, objective="defensive"):
    """Required keystone paths first, then defensive value within the caps."""
    allocated = [tree["root"]]
    unmet = []
    for keystone_id in keystone_ids:
        if keystone_id in allocated:
            continue
        path = shortest_path(tree, tree["root"], keystone_id)
        if path is None:
            unmet.append(keystone_id)
            continue
        for node_id in path[1:]:
            if node_id not in allocated:
                allocated.append(node_id)
    while len(allocated) < budget:
        candidate = best_candidate(tree, allocated, objective, travel_cap)
        if candidate is None:
            break
        allocated.append(candidate)
    return allocated, unmet


def route_connectivity(tree, route_ids):
    """Connected chain from the root with no travel node that leads nowhere."""
    if not route_ids:
        return {"connected": False, "dead_ends": [], "max_depth": 0, "nodes_in_route": 0}

    allocated = {route_ids[0]}
    connected = True
    for node_id in route_ids[1:]:
        if not set(neighbours(tree, node_id)) & allocated:
            connected = False
        allocated.add(node_id)

    dead_ends = [
        node_id for node_id in route_ids
        if is_travel(tree, node_id)
        and not (set(tree["by_id"][node_id].get("children", [])) & set(route_ids))
    ]

    depths, queue = {route_ids[0]: 0}, deque([route_ids[0]])
    while queue:
        current = queue.popleft()
        for neighbour in neighbours(tree, current):
            if neighbour in route_ids and neighbour not in depths:
                depths[neighbour] = depths[current] + 1
                queue.append(neighbour)

    return {
        "connected": connected and depths.get(route_ids[-1], None) is not None,
        "dead_ends": sorted(dead_ends),
        "max_depth": max(depths.values()) if depths else 0,
        "nodes_in_route": len(route_ids),
    }


def attribute_totals(tree, route_ids):
    totals = {attribute: 0.0 for attribute in ATTRIBUTES}
    for node_id in route_ids:
        attrs = tree["by_id"][node_id].get("attributes") or {}
        for attribute in ATTRIBUTES:
            if isinstance(attrs.get(attribute), (int, float)):
                totals[attribute] += float(attrs[attribute])
    return {attribute: round(value, 2) for attribute, value in totals.items()}


def keystone_ids(tree):
    return [str(stone.get("id", "")) for stone in tree["keystones"] if stone.get("id")]


def diversify(tree, route, earlier_sets):
    """Make a route distinct from the earlier ones, deterministically.

    Only the tail is replaced (or dropped): removing an interior node would
    break the allocation order that connectivity relies on. Returns
    (route, changed).
    """
    if set(route) not in earlier_sets or len(route) < 2:
        return route, False

    protected = set(keystone_ids(tree))
    tail = route[-1]
    if tail not in protected:
        remaining = route[:-1]
        alternatives = [candidate for candidate in frontier(tree, remaining)
                        if candidate not in remaining and candidate != tail]
        if alternatives:
            best = max(alternatives,
                       key=lambda candidate: (node_value(tree, candidate, "balanced"), candidate))
            return remaining + [best], True

    return route[:-1], True


def build_routes(tree, budget, keystones_required):
    """Run the three searches and return the route reports."""
    routes = {}

    recommended = greedy_route(tree, budget, objective="recommended")
    routes["recommended"] = recommended

    damage = beam_route(tree, budget, objective="damage",
                        width=ROUTES["damage"]["beam_width"])
    routes["damage"] = damage

    defensive, unmet = constrained_route(
        tree, budget, keystones_required, ROUTES["defensive"]["travel_cap"],
        objective="defensive")
    routes["defensive"] = defensive

    earlier, diversified = [], {}
    for name in ("recommended", "damage", "defensive"):
        route, changed = diversify(tree, routes[name], earlier)
        routes[name] = route
        diversified[name] = changed
        earlier.append(set(route))

    return routes, unmet, diversified


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=DEFAULT_RUN_DIR,
                        help="directory holding tree-data.json (default: runs/<step>)")
    parser.add_argument("--out", default=None,
                        help="output JSON path (default: runs/<step>/tree-search.json)")
    parser.add_argument("--budget", type=int, default=None,
                        help="passive point budget for the step (default: level - 1 + quest points, "
                             "else every node in the passive tree)")
    parser.add_argument("--level", type=int, default=None,
                        help="character level for the step; budget = level - 1 + quest points")
    parser.add_argument("--quest-points", type=int, default=0,
                        help="quest passive points obtained by this step (default: 0)")
    parser.add_argument("--keystones", default="",
                        help="comma-separated keystone node ids the defensive route must include "
                             "(default: every keystone in tree-data.json)")
    parser.add_argument("--attributes", default="",
                        help="attribute requirements to check, e.g. str=40,dex=40,int=40")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})
    tree_path = os.path.join(run_dir, "tree-data.json")
    if not os.path.exists(tree_path):
        raise SystemExit(f"missing input: {tree_path}")

    tree = load_tree_data(tree_path)

    if args.budget is not None:
        budget = args.budget
    elif args.level is not None:
        budget = args.level - 1 + args.quest_points
    else:
        budget = len(tree["primary_nodes"])
    if budget < 1:
        raise SystemExit(f"point budget {budget} is not usable; pass --level or --budget")

    required = ([keystone for keystone in args.keystones.split(",") if keystone.strip()]
                if args.keystones else keystone_ids(tree))
    unknown = [keystone for keystone in required if keystone not in tree["by_id"]]
    if unknown:
        raise SystemExit(f"keystones not present in tree-data.json: {unknown}")

    targets = {}
    for chunk in args.attributes.split(","):
        if "=" in chunk:
            name, _, value = chunk.partition("=")
            try:
                targets[name.strip().lower()] = float(value)
            except ValueError:
                raise SystemExit(f"bad attribute requirement {chunk!r}; expected name=value") from None

    routes, unmet, diversified = build_routes(tree, budget, required)
    over_budget = [name for name in ("recommended", "damage", "defensive")
                   if len(routes[name]) > budget]

    report = {}
    for name in ("recommended", "damage", "defensive"):
        route_ids = routes[name]
        totals = attribute_totals(tree, route_ids)
        connectivity = route_connectivity(tree, route_ids)
        report[name] = {
            "algorithm": ROUTES[name]["algorithm"],
            "objective": ROUTES[name]["objective"],
            "node_ids": route_ids,
            "points_used": len(route_ids),
            "budget": budget,
            "connectivity": connectivity,
            "attribute_totals": totals,
            "attribute_requirements": targets,
            "attributes_met": (None if not targets else all(
                totals.get(attribute, 0.0) >= required_value
                for attribute, required_value in targets.items())),
            "keystones_included": [stone for stone in keystone_ids(tree) if stone in route_ids],
            "masteries_included": [str(mastery.get("id")) for mastery in tree["masteries"]
                                   if str(mastery.get("id")) in route_ids],
            "travel_node_share": (round(sum(1 for node_id in route_ids if is_travel(tree, node_id))
                                        / len(route_ids), 4) if route_ids else None),
            "diversified": diversified[name],
        }

    output = {
        "script": "tree-search.py",
        "step": args.step,
        "ok": not unmet and not over_budget,
        "tree_data_version": tree["version"],
        "root": tree["root"],
        "primary_nodes": len(tree["primary_nodes"]),
        "auxiliary_components": tree["auxiliary"],
        "budget": budget,
        "comparison_basis": {"level": args.level, "budget": budget,
                             "quest_points": args.quest_points},
        "routes": report,
        "requirements_unmet": unmet,
        "over_budget_routes": over_budget,
        "provenance": {"tree_file": tree_path},
    }

    out_path = os.path.abspath(args.out) if args.out else os.path.join(run_dir, "tree-search.json")
    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(output, handle, indent=2)
        handle.write("\n")

    print(f"step {args.step}: 3 routes, budget {budget}, root {tree['root']} -> {out_path}")
    for name in ("recommended", "damage", "defensive"):
        route = report[name]
        totals = route["attribute_totals"]
        print(f"  {name:11s} {route['points_used']:3d} nodes  "
              f"str/dex/int {totals['str']:g}/{totals['dex']:g}/{totals['int']:g}  "
              f"travel {route['travel_node_share']:.2f}  "
              f"connected {route['connectivity']['connected']}")
    if unmet:
        print("keystones not reachable: " + ", ".join(unmet))
    if over_budget:
        print("routes over budget: " + ", ".join(over_budget))
    return 0


if __name__ == "__main__":
    sys.exit(main())
