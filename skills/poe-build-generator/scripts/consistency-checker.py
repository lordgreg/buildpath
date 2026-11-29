#!/usr/bin/env python3
"""consistency-checker.py - read-only consistency validation for poe-build-generator.

Contract shared by the poe-build-generator scripts:

    inputs   generated-build/build.json, generated-build/BUILD.md and
             runs/<step>/{facts,gates,tree-data,grade,tree-search,xml-patch}.json
    output   JSON report written to --out (default: runs/<step>/consistency-check.json)
    stdout   one summary line plus one line per failed or unmeasured check
    exit     0 consistent, 1 missing input, 2 inconsistent

Checks, in order:

    build_md_vs_build_json  every blueprint key has a guide row with the same value
    numbers_marked          every numeric guide row carries a provenance marker
    marker_consistency      a marker agrees with the value this script recomputes
    checkpoint_<level>      passive node count at that level, from tree-data.json
    fact_<id>               documented gem/gear/level values match build.json
    gate_consistency        build.json grade and status match gates.json or grade.json
    tree_routes             tree-search.json has three connected routes in budget
    xml_validation          xml-patch.json accepted the step build
    pob_<id>                PoB-reported values stay UNMEASURED (external paste)

Nothing is written except the report; the script never edits a build.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

DEFAULT_RUN_DIR = "runs/%(step)s"

# Provenance markers allowed in BUILD.md.
MARKERS = {
    "VERIFIED": "recomputed from runs/<step> data",
    "PROPOSED": "authored by the LLM step, not measured",
    "UNMEASURED": "input missing; no value can be derived",
    "UNCALIBRATED": "gate thresholds are placeholders",
    "FAILED": "contradicts its source data",
}

# Build.json keys that come from an external PoB paste, never recomputed here.
POB_KEYS = {"pob_combined_dps", "pob_total_ehp", "pob_dps", "pob_ehp"}

# Build.json keys recomputed from tree-data.json.
CHECKPOINT_PATTERN = re.compile(r"^checkpoint_(\d+)$")

# Build.json keys recomputed from facts.json (numeric, or "level N").
FACT_KEYS = {"gem_leveling_main", "gem_map_supports", "gem_pinnacle_supports",
             "gear_mandatory_count", "gear_economy_tier"}


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


def check(check_id, status, description, expected=None, actual=None, evidence=None):
    return {"id": check_id, "status": status, "description": description,
            "expected": expected, "actual": actual, "evidence": evidence or {}}


def find_build_file(run_dir, name):
    """Locate a generated-build file relative to the step's run directory.

    Supports both layouts: ``generated-build/build.json`` beside ``runs/``
    (portable) and ``generated-build/runs/<step>/`` with the blueprint one
    level above the run tree (section 12 of the skill document).
    """
    run_dir = os.path.abspath(run_dir)
    candidates = [
        os.path.join(os.path.dirname(run_dir), "generated-build", name),
        os.path.join(os.path.dirname(os.path.dirname(run_dir)), "generated-build", name),
        os.path.join(os.path.dirname(os.path.dirname(run_dir)), name),
        os.path.join(os.path.dirname(run_dir), name),
    ]
    for candidate in candidates:
        if os.path.exists(candidate):
            return candidate
    return candidates[0]


def is_separator(text):
    stripped = text.strip()
    return bool(stripped) and set(stripped) <= set("-: ")


def read_markdown_rows(md_path):
    """Key/value rows from BUILD.md: bullet lines and markdown table rows."""
    with open(md_path, "r", encoding="utf-8") as handle:
        lines = [line.rstrip("\n") for line in handle]

    rows = {}
    for index, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("|"):
            cells = [cell.strip() for cell in stripped.strip("|").split("|")]
            if len(cells) < 2 or is_separator(cells[0]):
                continue
            following = lines[index + 1].strip() if index + 1 < len(lines) else ""
            if following.startswith("|") and is_separator(following.strip("|").split("|")[0]):
                continue  # header row: the next line is the |---|---| separator
            key, value = cells[0], cells[1]
        else:
            match = re.match(r"^[-*]?\s*([A-Za-z0-9_.-]+):\s*(.*)$", stripped)
            if not match:
                continue
            key, value = match.group(1), match.group(2).strip()
        if key:
            rows[key] = value
    return rows


def marker_of(text):
    match = re.search(r"\((VERIFIED|PROPOSED|UNMEASURED|UNCALIBRATED|FAILED)\)",
                      str(text or ""))
    return match.group(1) if match else None


def documented_number(text):
    """The number a guide row documents: "40 nodes", "level 20", "6.9", "tier 2"."""
    stripped = str(text or "").strip()
    match = re.match(r"^(-?\d+(?:\.\d+)?)", stripped)
    if match:
        return float(match.group(1))
    match = re.search(r"level\s*(-?\d+(?:\.\d+)?)", stripped, re.IGNORECASE)
    if match:
        return float(match.group(1))
    return None


def strip_marker(text):
    """Drop a trailing provenance marker so values can be compared."""
    return re.sub(r"\s*\((?:VERIFIED|PROPOSED|UNMEASURED|UNCALIBRATED|FAILED)\)\s*$",
                  "", str(text)).strip()


def values_equal(left, right):
    if isinstance(left, bool) or isinstance(right, bool):
        return bool(left) == bool(right)
    if isinstance(left, (int, float)) and isinstance(right, (int, float)):
        return abs(float(left) - float(right)) <= 1e-6
    left_number, right_number = documented_number(left), documented_number(right)
    if left_number is not None and right_number is not None:
        return abs(left_number - right_number) <= 1e-6
    return strip_marker(left) == strip_marker(right)


def check_build_md_matches(build, rows, build_json_path, build_md_path):
    missing = sorted(key for key in build if key not in rows)
    extra = sorted(key for key in rows if key not in build)
    mismatched = [key for key, value in build.items()
                  if key in rows and not values_equal(value, rows[key])]
    status = "FAILED" if (missing or extra or mismatched) else "VERIFIED"
    return check(
        "build_md_vs_build_json", status,
        "BUILD.md mirrors build.json value for value",
        expected=f"{len(build)} blueprint keys",
        actual=f"missing {missing}; extra {extra}; mismatched {mismatched}",
        evidence={"build_json": build_json_path, "build_md": build_md_path})


def check_numbers_marked(build, rows, build_md_path):
    unmarked = sorted(
        key for key, value in build.items()
        if isinstance(value, (int, float)) and not isinstance(value, bool)
        and key in rows and marker_of(rows[key]) is None)
    return check(
        "numbers_marked", "FAILED" if unmarked else "VERIFIED",
        "every numeric guide row carries a provenance marker",
        expected="VERIFIED, PROPOSED, UNMEASURED, UNCALIBRATED or FAILED",
        actual=unmarked, evidence={"build_md": build_md_path})


def tree_nodes(run_dir):
    """(nodes, error): tree-data.json nodes, or an error string."""
    path = os.path.join(run_dir, "tree-data.json")
    if not os.path.exists(path):
        return None, f"no tree-data.json in {run_dir}"
    tree = load_json(path)
    nodes = tree.get("nodes", []) if isinstance(tree, dict) else []
    if not nodes:
        return None, "tree-data.json has no nodes"
    return nodes, None


def checkpoint_level(key):
    match = CHECKPOINT_PATTERN.match(key)
    return int(match.group(1)) if match else None


def checkpoint_value(nodes, level):
    """Passive node count at a level, or None when levels are missing."""
    levels = [node.get("level") for node in nodes if isinstance(node, dict)]
    if not levels or any(not isinstance(value, (int, float)) for value in levels):
        return None
    return sum(1 for value in levels if value <= level)


def recompute_status(key, build, nodes, facts):
    """Status this script can prove for a blueprint key, or None when it cannot."""
    if key in POB_KEYS:
        return None
    if key in ("grade", "status"):
        return None  # handled by gate_consistency, not a value recomputation
    level = checkpoint_level(key)
    if level is not None and nodes is not None:
        expected = checkpoint_value(nodes, level)
        if expected is None:
            return None
        return "VERIFIED" if values_equal(build.get(key), expected) else "FAILED"
    if key in FACT_KEYS:
        fact = next((item for item in facts if item.get("id") == key), None)
        if fact is None:
            return None
        documented = fact.get("value")
        if isinstance(documented, dict) and "count" in documented:
            documented = documented["count"]
        return "VERIFIED" if values_equal(build.get(key), documented) else "FAILED"
    return None


def check_markers(build, rows, nodes, facts, build_md_path):
    checks = []
    for key in build:
        if key not in rows:
            continue
        marker = marker_of(rows[key])
        if marker is None:
            continue
        recomputed = recompute_status(key, build, nodes, facts)
        if recomputed is None:
            continue
        checks.append(check(
            f"marker_{key}", "VERIFIED" if marker == recomputed else "FAILED",
            f"marker {marker!r} agrees with the recomputed value for {key}",
            expected=recomputed, actual=marker, evidence={"build_md": build_md_path}))
    return checks


def check_checkpoints(build, nodes, error, run_dir):
    if nodes is None:
        return [check("checkpoints", "UNMEASURED", "checkpoint node counts",
                      expected=None, actual=error, evidence={"run_dir": run_dir})]
    checks = []
    for key, value in build.items():
        level = checkpoint_level(key)
        if level is None:
            continue
        expected = checkpoint_value(nodes, level)
        if expected is None:
            checks.append(check(
                key, "UNMEASURED", f"passive node count at level {level}",
                expected=value, actual="tree-data.json has no node levels",
                evidence={"tree_data": os.path.join(run_dir, "tree-data.json")}))
            continue
        checks.append(check(
            key, "VERIFIED" if values_equal(value, expected) else "FAILED",
            f"passive node count at level {level} matches tree-data.json",
            expected=value, actual=expected,
            evidence={"tree_data": os.path.join(run_dir, "tree-data.json")}))
    return checks


def check_facts(build, facts, run_dir):
    checks = []
    for key in sorted(FACT_KEYS):
        if key not in build:
            continue
        fact = next((item for item in facts if item.get("id") == key), None)
        if fact is None:
            checks.append(check(
                f"fact_{key}", "UNMEASURED", f"documented value for {key}",
                expected=build.get(key), actual="no matching fact",
                evidence={"facts": os.path.join(run_dir, "facts.json")}))
            continue
        documented = fact.get("value")
        if isinstance(documented, dict) and "count" in documented:
            documented = documented["count"]
        checks.append(check(
            f"fact_{key}", "VERIFIED" if values_equal(build.get(key), documented) else "FAILED",
            f"documented value for {key} matches build.json",
            expected=build.get(key), actual=documented,
            evidence={"facts": os.path.join(run_dir, "facts.json")}))
    return checks


def check_gates(build, run_dir):
    grade_path = os.path.join(run_dir, "grade.json")
    gates_path = os.path.join(run_dir, "gates.json")

    if os.path.exists(grade_path):
        grade = load_json(grade_path)
        expected_grade = grade.get("grade")
        expected_status = grade.get("status")
        source = grade_path
    elif os.path.exists(gates_path):
        gates = load_json(gates_path)
        hard = [gate for gate in gates if isinstance(gate, dict)
                and not gate.get("pass") and gate.get("kind") == "hard"]
        expected_grade = None
        expected_status = "FAILED" if hard else None
        source = gates_path
    else:
        return [check("gate_consistency", "UNMEASURED", "gate results",
                      expected=None, actual="no gates.json or grade.json",
                      evidence={"run_dir": run_dir})]

    status_ok = expected_status is None or build.get("status") == expected_status
    grade_ok = expected_grade is None or values_equal(build.get("grade"), expected_grade)
    return [check(
        "gate_consistency", "VERIFIED" if status_ok and grade_ok else "FAILED",
        "build.json grade and status match the step's gate results",
        expected={"grade": expected_grade, "status": expected_status},
        actual={"grade": build.get("grade"), "status": build.get("status")},
        evidence={"source": source})]


def check_tree_routes(build, run_dir):
    path = os.path.join(run_dir, "tree-search.json")
    if not os.path.exists(path):
        return [check("tree_routes", "UNMEASURED", "three connected tree routes",
                      expected=3, actual="no tree-search.json",
                      evidence={"run_dir": run_dir})]
    search = load_json(path)
    routes = search.get("routes", {}) if isinstance(search, dict) else {}
    problems = []
    for name in ("recommended", "damage", "defensive"):
        route = routes.get(name)
        if not route:
            problems.append(f"{name}: missing")
            continue
        if not route.get("node_ids"):
            problems.append(f"{name}: no nodes")
        if not route.get("connectivity", {}).get("connected"):
            problems.append(f"{name}: disconnected")
        if route.get("points_used", 0) > route.get("budget", 0):
            problems.append(f"{name}: over budget")
    return [check(
        "tree_routes", "FAILED" if problems else "VERIFIED",
        "tree-search.json has three connected routes within budget",
        expected=["recommended", "damage", "defensive"], actual=problems or "ok",
        evidence={"tree_search": path})]


def check_xml(build, run_dir):
    path = os.path.join(run_dir, "xml-patch.json")
    if not os.path.exists(path):
        return [check("xml_validation", "UNMEASURED", "step build XML validation",
                      expected="accepted", actual="no xml-patch.json",
                      evidence={"run_dir": run_dir})]
    report = load_json(path)
    accepted = bool(report.get("ok"))
    return [check(
        "xml_validation", "VERIFIED" if accepted else "FAILED",
        "xml-patch.py accepted the step build",
        expected=True, actual=accepted,
        evidence={"xml_patch": path,
                  "failed_checks": [item.get("id") for item in report.get("failed_checks", [])]})]


def check_pob(build, run_dir):
    checks = []
    for key in sorted(POB_KEYS & set(build)):
        checks.append(check(
            f"pob_{key}", "UNMEASURED", f"{key} comes from an external PoB paste",
            expected=build.get(key), actual=None,
            evidence={"run_dir": run_dir}))
    return checks


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=DEFAULT_RUN_DIR,
                        help="directory holding the step's run data (default: runs/<step>)")
    parser.add_argument("--build-json", default=None,
                        help="blueprint (default: generated-build/build.json next to --run-dir)")
    parser.add_argument("--build-md", default=None,
                        help="guide (default: generated-build/BUILD.md next to --run-dir)")
    parser.add_argument("--out", default=None,
                        help="output report path (default: runs/<step>/consistency-check.json)")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})
    build_json_path = (os.path.abspath(args.build_json) if args.build_json
                       else find_build_file(run_dir, "build.json"))
    build_md_path = (os.path.abspath(args.build_md) if args.build_md
                     else find_build_file(run_dir, "BUILD.md"))

    for path in (build_json_path, build_md_path):
        if not os.path.exists(path):
            raise SystemExit(f"missing input: {path}")

    build = load_json(build_json_path)
    if not isinstance(build, dict):
        raise SystemExit(f"{build_json_path} must contain a JSON object")
    rows = read_markdown_rows(build_md_path)

    facts_path = os.path.join(run_dir, "facts.json")
    facts = load_json(facts_path).get("facts", []) if os.path.exists(facts_path) else []
    nodes, tree_error = tree_nodes(run_dir)

    checks = [check_build_md_matches(build, rows, build_json_path, build_md_path)]
    checks.append(check_numbers_marked(build, rows, build_md_path))
    checks.extend(check_markers(build, rows, nodes, facts, build_md_path))
    checks.extend(check_checkpoints(build, nodes, tree_error, run_dir))
    checks.extend(check_facts(build, facts, run_dir))
    checks.extend(check_gates(build, run_dir))
    checks.extend(check_tree_routes(build, run_dir))
    checks.extend(check_xml(build, run_dir))
    checks.extend(check_pob(build, run_dir))

    failed = [item for item in checks if item["status"] == "FAILED"]
    unmeasured = [item for item in checks if item["status"] == "UNMEASURED"]
    verified = [item for item in checks if item["status"] == "VERIFIED"]

    output = {
        "script": "consistency-checker.py",
        "step": args.step,
        "ok": not failed,
        "consistent": not failed,
        "checks": checks,
        "failed_checks": failed,
        "unmeasured_checks": unmeasured,
        "verified_count": len(verified),
        "provenance_markers": MARKERS,
        "provenance": {"build_json": build_json_path, "build_md": build_md_path,
                       "run_dir": run_dir},
    }

    out_path = (os.path.abspath(args.out) if args.out
                else os.path.join(run_dir, "consistency-check.json"))
    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(output, handle, indent=2)
        handle.write("\n")

    print(f"step {args.step}: {len(verified)} verified, {len(failed)} failed, "
          f"{len(unmeasured)} unmeasured -> {out_path}")
    for item in failed:
        print(f"  - {item['id']}: FAILED ({item['description']}: "
              f"expected {item['expected']!r}, actual {item['actual']!r})")
    for item in unmeasured:
        print(f"  - {item['id']}: UNMEASURED ({item['description']})")
    return 2 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
