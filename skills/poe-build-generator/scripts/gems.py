#!/usr/bin/env python3
"""gems.py - version-checked gem, support and ascendancy data.

Contract shared by the poe-build-generator data scripts:

    inputs   RePoE gems.json (a URL, cached, or a local path) and an optional
             ascendancy document
    output   JSON dataset written to --out (default: data/gems.json)
    stdout   one summary line plus one line per problem
    exit     0 ok, 1 missing input or unreadable data, 2 invalid data

The dataset records the game version, the source URL or path, the retrieval
timestamp and a hash of the payload, so a later run can tell whether it is
looking at the same data. A cached dataset from another game version is never
silently reused: pass the version you are actually working with.

RePoE's feed lags on transfigured gems and sometimes ships an entry with no
display name; those are reported as problems instead of being dropped, because
a missing gem is a build bug, not a formatting detail.
"""

from __future__ import annotations

import argparse
import sys

import datacache

# Pinned RePoE export the BuildPath repo also uses.
DEFAULT_REPOE_REF = "1d825f53356023dee0fbb3ec23d94057da8fe0ac"
REPOE_GEMS = ("https://raw.githubusercontent.com/repoe-fork/repoe-fork.github.io/"
              "{ref}/data/gems.json")
DEFAULT_CACHE_DIR = ".cache/poe-data"


def fail(message, code=1):
    print(message, file=sys.stderr)
    raise SystemExit(code)


def extract_gems(raw):
    """RePoE gems.json -> (gems, supports, problems)."""
    if not isinstance(raw, dict):
        fail("the RePoE gem feed must be an object keyed by gem id")

    gems, supports, problems = [], [], []
    for gem_id, entry in sorted(raw.items()):
        if not isinstance(entry, dict):
            problems.append(f"{gem_id}: entry is not an object")
            continue
        base = entry.get("base_item") if isinstance(entry.get("base_item"), dict) else {}
        name = str(base.get("display_name") or "").strip()
        if not name:
            problems.append(f"{gem_id}: no base_item.display_name")
            continue
        release_state = str(base.get("release_state") or "released").strip().lower()
        if release_state != "released":
            continue
        skill = entry.get("active_skill") if isinstance(entry.get("active_skill"), dict) else {}
        gem = {
            "name": name,
            "support": bool(entry.get("is_support")),
            "tags": sorted(str(tag) for tag in entry.get("tags", []) if str(tag).strip()),
            "types": sorted(str(kind) for kind in skill.get("types", []) if str(kind).strip()),
            "weapon_restrictions": sorted(
                str(restriction) for restriction in skill.get("weapon_restrictions", [])
                if str(restriction).strip()),
            "release_state": release_state,
            "source_id": gem_id,
        }
        gems.append(gem)
        if gem["support"]:
            supports.append(name)

    gems.sort(key=lambda gem: (gem["name"].lower(), gem["source_id"]))
    supports.sort(key=str.lower)
    return gems, supports, problems


def extract_ascendancies(raw):
    """Optional ascendancy document -> (ascendancies, problems)."""
    if raw is None:
        return [], []
    if isinstance(raw, dict):
        entries = raw.get("ascendancies", raw)
        if isinstance(entries, dict):
            entries = [dict(value, name=key) if isinstance(value, dict) else {"name": key}
                       for key, value in entries.items()]
    else:
        entries = raw
    if not isinstance(entries, list):
        fail("the ascendancy document must be a list or an object with an "
             "'ascendancies' list")

    ascendancies, problems = [], []
    for entry in entries:
        if not isinstance(entry, dict):
            problems.append("ascendancy entry is not an object")
            continue
        name = str(entry.get("name", "")).strip()
        if not name:
            problems.append("ascendancy entry has no name")
            continue
        ascendancies.append({
            "name": name,
            "class": str(entry.get("class", "")).strip() or None,
            "text": str(entry.get("text", "")).strip() or None,
        })
    ascendancies.sort(key=lambda item: (item["name"].lower(), str(item["class"])))
    return ascendancies, problems


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--game-version", required=True,
                        help="game version the data belongs to, e.g. 3.30")
    parser.add_argument("--source", default=None,
                        help="RePoE gems.json URL or path (default: the pinned RePoE export)")
    parser.add_argument("--repoe-ref", default=DEFAULT_REPOE_REF,
                        help=f"RePoE export commit (default: {DEFAULT_REPOE_REF})")
    parser.add_argument("--ascendancies", default=None,
                        help="optional ascendancy JSON (URL or path)")
    parser.add_argument("--cache-dir", default=DEFAULT_CACHE_DIR,
                        help=f"HTTP cache directory (default: {DEFAULT_CACHE_DIR})")
    parser.add_argument("--out", default="data/gems.json",
                        help="output dataset (default: data/gems.json)")
    parser.add_argument("--timeout", type=int, default=datacache.DEFAULT_TIMEOUT)
    args = parser.parse_args(argv)

    source = args.source or REPOE_GEMS.format(ref=args.repoe_ref)
    raw, meta = datacache.load_json_source(
        source, args.cache_dir, "repoe-gems", timeout=args.timeout)
    meta["game_version"] = args.game_version

    gems, supports, problems = extract_gems(raw)

    ascendancies, ascendancy_problems = [], []
    ascendancy_meta = None
    if args.ascendancies:
        raw_ascendancies, ascendancy_meta = datacache.load_json_source(
            args.ascendancies, args.cache_dir, "ascendancies", timeout=args.timeout)
        ascendancy_meta["game_version"] = args.game_version
        ascendancies, ascendancy_problems = extract_ascendancies(raw_ascendancies)
    problems.extend(ascendancy_problems)

    if not gems:
        problems.append("no released gems found in the feed")

    output = {
        "script": "gems.py",
        "ok": not problems,
        "game_version": args.game_version,
        "gems": gems,
        "supports": supports,
        "ascendancies": ascendancies,
        "problems": problems,
        "provenance": {
            "gems": meta,
            "ascendancies": ascendancy_meta,
            "repoe_ref": args.repoe_ref,
            "counts": {"gems": len(gems), "supports": len(supports),
                       "ascendancies": len(ascendancies)},
        },
    }

    datacache.write_json(args.out, output)
    print(f"{args.game_version}: {len(gems)} gems ({len(supports)} supports), "
          f"{len(ascendancies)} ascendancies -> {args.out}")
    for problem in problems:
        print(f"  - {problem}")
    return 2 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
