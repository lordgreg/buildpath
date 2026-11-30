#!/usr/bin/env python3
"""bridge.py - check the repository's compiled guides with the skill's validator.

Contract shared by the poe-build-generator scripts:

    inputs   src/generated/builds/*.json (the repository's verified builds)
    output   one skill-schema blueprint per build plus a summary report
    stdout   one summary line plus one line per build with a failure
    exit     0 ok, 1 missing input, 2 a check failed (only with --strict)

The repository and the skill describe a build differently. This script maps
the parts that exist without inventing the parts that do not:

    steps        level bands 1-5, representative sub-step per band
    skills       main skill, gems, supports (gemInfo.support), link count
    gem_sources  gemInfo.source kind -> quest / vendor / siosa / divine-font
    gear         uniques.core -> Mandatory, uniques.optional -> Optional
    ascendancy   max lab from ascendancyOrder; points = 2 per lab
    budget       level - 1 + 24 (the maximum quest points)
    ratings      ratings (leveling may be null) + ratingEvidence, copied verbatim

Attribute requirements and item price tiers are absent from the repository
data, so those checks stay UNMEASURED rather than guessed. The same rule applies
to a rating: a missing record is absent, never filled with an invented status.

With `--validate`, each mapped step is run through `validate.py` using the
build's own measured gate metrics and thresholds. That is a real check of the
guide's text and gear against the skill's Phase 7 rules, not a re-run of PoB.
Ratings are copied into the blueprint for review and are never an input to a
gate, `validate.py` or `grade.py`.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import sys

import validate

DEFAULT_BUILDS = "src/generated/builds"
DEFAULT_OUT = ".cache/skill-bridge"

# Level band -> skill step id, and the repository checkpoint that band uses.
BANDS = ((1, 33), (2, 68), (3, 80), (4, 90), (5, 10**9))
STEP_CHECKPOINT = {
    1: "leveling-28-38",
    2: "leveling-38-68",
    3: "maps-white",
    4: "maps-red",
    5: "endgame-pinnacle",
}

# Repository gem source kind -> a source prefix validate.py accepts.
SOURCE_KINDS = {
    "reward": "quest",
    "vendor": "vendor",
    "siosa": "siosa",
    "divine-font": "divine-font",
    "lilly": "vendor",
    "level": "vendor",
    "trade": "trade",
    "ssf": "ssf",
}

MAX_QUEST_POINTS = 24

# Editorial axes in the order docs/RATINGS.md defines them. `leveling` is the
# campaign axis and may be absent or null; it is never part of the medal.
RATING_AXES = ("tankiness", "singleTarget", "clear", "cost", "leveling")

# Fields a compiled RatingRecord may carry. Only the keys the record actually
# has are copied: an absent status stays absent.
RATING_RECORD_FIELDS = (
    "status",
    "confidence",
    "rationale",
    "evidence",
    "limitations",
    "facts",
    "comparator",
    "gap",
    "legacy",
    "provisional",
    "signed",
    "signOff",
    "claimHash",
    "factsHash",
)


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


def fail(message, code=1):
    print(message, file=sys.stderr)
    raise SystemExit(code)


def build_files(directory):
    return sorted(path for path in glob.glob(os.path.join(directory, "*.json"))
                  if os.path.basename(path) not in
                  ("index.json", "calibration.json", "pob-links.json"))


def band_for(level):
    for step, limit in BANDS:
        if level <= limit:
            return step
    return 5


def gem_name(entry):
    if isinstance(entry, dict):
        return str(entry.get("name", "")).strip()
    return str(entry).strip()


def step_gems(sub):
    """Flatten a sub-step's gem groups -> (gems, links)."""
    gems, links = [], 0
    for group in sub.get("gems") or []:
        if not isinstance(group, dict):
            continue
        group_gems = [gem_name(gem) for gem in group.get("gems") or []]
        group_gems = [gem for gem in group_gems if gem]
        links = max(links, len(group_gems))
        for gem in group_gems:
            if gem not in gems:
                gems.append(gem)
    return gems, links


def source_text(source):
    kind = str((source or {}).get("kind") or "").strip().lower()
    prefix = SOURCE_KINDS.get(kind)
    if not prefix:
        return None
    detail = (source.get("quest") or source.get("act") or source.get("vendor")
              or kind)
    if kind == "siosa":
        detail = "Siosa"
    elif kind == "divine-font":
        detail = "Divine Font"
    elif kind == "lilly":
        detail = "Lilly Roth"
    elif kind == "level":
        detail = "available at level"
    return f"{prefix}:{detail}"


def ratings_of(build):
    """Copy the canonical ratings and their records, or None when absent.

    The numbers live on `ratings` (campaign leveling is the nullable `leveling`
    axis) and the support lives on `ratingEvidence`. A field that is not in the
    compiled build is not added here: a missing record must stay missing so the
    reviewer sees the gap instead of a fabricated status.
    """
    raw = build.get("ratings")
    records = build.get("ratingEvidence")
    if not isinstance(raw, dict) and not isinstance(records, dict):
        return None
    raw = raw if isinstance(raw, dict) else {}
    records = records if isinstance(records, dict) else {}

    ratings = {}
    for axis in RATING_AXES:
        entry = {}
        if axis in raw:
            entry["value"] = raw.get(axis)
        record = records.get(axis)
        if isinstance(record, dict):
            if "value" not in entry and "value" in record:
                entry["value"] = record.get("value")
            for field in RATING_RECORD_FIELDS:
                if field in record:
                    entry[field] = record[field]
        if entry:
            ratings[axis] = entry
    return ratings or None


def rating_totals(ratings):
    """Count the evidence states the report summarises. Never a score."""
    totals = {
        "axes": 0,
        "legacy": 0,
        "provisional": 0,
        "signed": 0,
        "unsupported_high": [],
    }
    for axis in RATING_AXES:
        entry = (ratings or {}).get(axis)
        if not entry:
            continue
        totals["axes"] += 1
        if entry.get("legacy") is True:
            totals["legacy"] += 1
        if entry.get("provisional") is True:
            totals["provisional"] += 1
        if entry.get("signOff") == "signed":
            totals["signed"] += 1
        value = entry.get("value")
        supported = (
            isinstance(value, int)
            and not isinstance(value, bool)
            and value >= 9
            and not entry.get("provisional")
            and entry.get("signOff") == "signed"
            and entry.get("status") in ("REVIEWED", "VERIFIED")
        )
        if isinstance(value, int) and not isinstance(value, bool) and value >= 9 and not supported:
            totals["unsupported_high"].append({"axis": axis, "value": value})
    return totals


def convert(build):
    """Repository build -> (skill blueprint, per-step repository gate entries)."""
    gem_info = build.get("gemInfo") or {}
    steps, gate_entries = {}, {}
    sub_steps = [sub for phase in build.get("steps") or []
                 for sub in phase.get("sub") or [] if isinstance(sub, dict)]

    for step_id, limit in BANDS:
        lower = 0 if step_id == 1 else BANDS[step_id - 2][1]
        candidates = [sub for sub in sub_steps
                      if lower < int(sub.get("level") or 0) <= limit]
        if not candidates:
            continue
        representative = max(candidates, key=lambda sub: (int(sub.get("level") or 0),
                                                          str(sub.get("id"))))
        gems, links = step_gems(representative)
        supports = [gem for gem in gems
                    if (gem_info.get(gem) or {}).get("support") is True]
        sources = {}
        for gem in gems:
            text = source_text((gem_info.get(gem) or {}).get("source"))
            if text:
                sources[gem] = text
        steps[str(step_id)] = {
            "level": int(representative.get("level") or 0),
            "skills": {
                "main": {"name": str(representative.get("main") or ""),
                         "gems": gems, "links": links},
                "supports": supports,
            },
            "gem_sources": sources,
            "labs_completed": 0,
            "ascendancy_points": 0,
            "passive_budget": int(representative.get("level") or 0) - 1 + MAX_QUEST_POINTS,
        }
        gate_entries[str(step_id)] = (build.get("gates") or {}).get(
            STEP_CHECKPOINT[step_id]) or {}

    labs = max((int(entry.get("lab") or 0) for entry in build.get("ascendancyOrder") or []
                if isinstance(entry, dict)), default=0)
    points = min(labs * 2, 8)
    for step in steps.values():
        step["labs_completed"] = labs
        step["ascendancy_points"] = points

    uniques = build.get("uniques") or {}
    items = []
    for tag, key in (("Mandatory", "core"), ("Optional", "optional")):
        for item in uniques.get(key) or []:
            if not isinstance(item, dict):
                continue
            items.append({"name": str(item.get("displayName") or item.get("baseType") or ""),
                          "base": str(item.get("baseType") or ""),
                          "slot": str(item.get("slot") or ""),
                          "tag": tag})

    blueprint = {
        "build_name": str(build.get("name") or ""),
        "status": "PASS" if str(build.get("status")) == "verified" else "PROVISIONAL",
        "source_build": str(build.get("id") or ""),
        "patch": build.get("patch"),
        "steps": steps,
        "gear": {"items": items},
    }
    ratings = ratings_of(build)
    if ratings is not None:
        blueprint["ratings"] = ratings
    return blueprint, gate_entries


def metrics_from(entry):
    metrics = entry.get("metrics") or {}
    resists = metrics.get("resists") or []
    mapped = {
        "passiveCount": metrics.get("nodes"),
        "dps": metrics.get("dps"),
        "life": metrics.get("life"),
        "energyShield": metrics.get("energyShield"),
        "ehp": metrics.get("ehp"),
        "physicalMaxHit": metrics.get("maxHit"),
        "chaosResist": metrics.get("chaosResist"),
        "manaUnreserved": metrics.get("manaUnreserved"),
        "unresolvedItems": [],
        "unresolvedGems": [],
        "unresolvedNodes": [],
    }
    for index, key in enumerate(("fireResist", "coldResist", "lightningResist")):
        if index < len(resists):
            mapped[key] = resists[index]
    return mapped


def gates_from(entry):
    thresholds = entry.get("thresholds") or {}
    mapping = (
        ("life", "life-pool", "pool", "hard", "life"),
        ("dps", "dps", "primary-key", "soft", "dps"),
        ("maxHit", "max-hit", "max-hit", "soft", "physicalMaxHit"),
        ("ehp", "ehp", "ehp", "soft", "ehp"),
        ("chaosResist", "chaos-resist", "resists", "soft", "chaosResist"),
        ("resists", "resists", "resists", "hard", "fireResist"),
    )
    gates = []
    for key, gate_id, category, kind, metric in mapping:
        value = thresholds.get(key)
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            continue
        gates.append({"id": gate_id, "category": category, "kind": kind,
                      "metric": metric, "threshold": value})
    return gates


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--builds", default=DEFAULT_BUILDS,
                        help=f"compiled build directory (default: {DEFAULT_BUILDS})")
    parser.add_argument("--out-dir", default=DEFAULT_OUT,
                        help=f"blueprint output directory (default: {DEFAULT_OUT})")
    parser.add_argument("--validate", action="store_true",
                        help="run validate.py on every mapped step")
    parser.add_argument("--strict", action="store_true",
                        help="exit 2 when any check fails")
    args = parser.parse_args(argv)

    if not os.path.isdir(args.builds):
        fail(f"missing input: {args.builds}")
    files = build_files(args.builds)
    if not files:
        fail(f"no build JSON in {args.builds}")

    os.makedirs(args.out_dir, exist_ok=True)
    results, totals = [], {"checks": 0, "verified": 0, "failed": 0, "unmeasured": 0}
    rating_report = {
        "builds_with_ratings": 0,
        "axes": 0,
        "legacy": 0,
        "provisional": 0,
        "signed": 0,
        "unsupported_high": [],
    }

    for path in files:
        build = load_json(path)
        blueprint, gate_entries = convert(build)
        build_id = blueprint["source_build"] or os.path.splitext(os.path.basename(path))[0]
        out_path = os.path.join(args.out_dir, build_id + ".json")
        with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
            json.dump(blueprint, handle, indent=2)
            handle.write("\n")

        result = {"build": build_id, "blueprint": out_path, "steps": {}}
        ratings = blueprint.get("ratings")
        if ratings:
            rating_totals_for_build = rating_totals(ratings)
            result["ratings"] = rating_totals_for_build
            rating_report["builds_with_ratings"] += 1
            for key in ("axes", "legacy", "provisional", "signed"):
                rating_report[key] += rating_totals_for_build[key]
            for unsupported in rating_totals_for_build["unsupported_high"]:
                rating_report["unsupported_high"].append(
                    {"build": build_id, **unsupported})
        if args.validate:
            for step_id, step in blueprint["steps"].items():
                entry = gate_entries.get(step_id) or {}
                checks = validate.validate_blueprint(
                    blueprint, step_id, metrics_from(entry), gates_from(entry))
                failed = [item for item in checks if item["status"] == "FAILED"]
                unmeasured = [item for item in checks if item["status"] == "UNMEASURED"]
                verified = [item for item in checks if item["status"] == "VERIFIED"]
                totals["checks"] += len(checks)
                totals["failed"] += len(failed)
                totals["unmeasured"] += len(unmeasured)
                totals["verified"] += len(verified)
                result["steps"][step_id] = {
                    "checks": len(checks),
                    "verified": len(verified),
                    "failed": [item["id"] for item in failed],
                    "unmeasured": [item["id"] for item in unmeasured],
                }
        results.append(result)

    report = {
        "script": "bridge.py",
        "ok": totals["failed"] == 0,
        "builds": len(files),
        "blueprints": len(results),
        "validated": bool(args.validate),
        "totals": totals,
        "ratings": rating_report,
        "results": results,
        "provenance": {
            "builds": os.path.abspath(args.builds),
            "out_dir": os.path.abspath(args.out_dir),
            "mapping": {
                "steps": "level bands 1-5",
                "budget": f"level - 1 + {MAX_QUEST_POINTS}",
                "ascendancy_points": "2 per lab, capped at 8",
                "ratings": "ratings + ratingEvidence copied verbatim; absent fields stay absent",
                "attribute_requirements": "not present in the repository data",
                "price_tier": "not present in the repository data",
            },
        },
    }
    report_path = os.path.join(args.out_dir, "bridge-report.json")
    with open(report_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    print(f"bridge: {len(results)} blueprints"
          + (f", {totals['checks']} checks ({totals['failed']} failed, "
             f"{totals['unmeasured']} unmeasured)" if args.validate else "")
          + (f", {rating_report['builds_with_ratings']} with ratings "
             f"({rating_report['legacy']} legacy, {rating_report['signed']} signed)"
             if rating_report["builds_with_ratings"] else "")
          + f" -> {report_path}")
    if args.validate:
        for result in results:
            for step_id, step in result["steps"].items():
                if step["failed"]:
                    print(f"  - {result['build']} step {step_id}: failed "
                          + ", ".join(step["failed"]))
    return 2 if (args.strict and totals["failed"]) else 0


if __name__ == "__main__":
    sys.exit(main())
