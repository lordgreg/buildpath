#!/usr/bin/env python3
"""intake.py - Phase 1 intake: parse the request and handle conflicts.

Contract shared by the poe-build-generator scripts:

    inputs   a free-text request (--request) or player-requirements.json
    output   the normalised player-requirements.json and an intake report
    stdout   one summary line plus one line per conflict
    exit     0 ok or forced, 1 missing input, 2 declined or conflicting

Rules:

    * Path of Exile 2 is declined. `--force` does not override this: the skill
      only covers PoE 1, and mixing the two datasets produces a wrong build.
    * A class/ascendancy pair that does not exist is an error, not a
      preference: Juggernaut is a Marauder ascendancy, always.
    * An archetype the ascendancy's mechanics do not support ("caster +
      Juggernaut") is a preference conflict. It fails by default with the
      closest viable alternatives listed; `--force` proceeds, records the
      conflict and marks the run FORCED so the review can see it.
    * When no archetype is named, the ascendancy's first supported archetype is
      inferred and recorded as inferred, never silently.

Free text is split on `+`, `,`, `/` and "and". A token is matched as a class,
an ascendancy, or an archetype (with the aliases in poedata.py); unmatched
tokens are reported, not dropped.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

import poedata

SPLIT = re.compile(r"\s*(?:\+|,|/|\band\b)\s*", re.IGNORECASE)


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


def write_json(path, payload):
    directory = os.path.dirname(os.path.abspath(path))
    if directory:
        os.makedirs(directory, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(payload, handle, indent=2)
        handle.write("\n")


def title_case(value, options):
    lowered = str(value or "").strip().lower()
    for option in options:
        if option.lower() == lowered:
            return option
    return None


def parse_request(text):
    """Free text -> {archetypes, class, ascendancy, unparsed}."""
    archetypes, unparsed = [], []
    class_name, ascendancy = None, None
    for token in [part for part in SPLIT.split(str(text or "")) if part.strip()]:
        cleaned = token.strip()
        archetype = poedata.normalize_archetype(cleaned)
        if archetype:
            if archetype not in archetypes:
                archetypes.append(archetype)
            continue
        matched_class = title_case(cleaned, poedata.CLASSES)
        if matched_class:
            class_name = matched_class
            continue
        matched_ascendancy = title_case(
            cleaned, [asc for values in poedata.CLASSES.values() for asc in values])
        if matched_ascendancy:
            ascendancy = matched_ascendancy
            continue
        unparsed.append(cleaned)

    if ascendancy and not class_name:
        class_name = poedata.class_for_ascendancy(ascendancy)
    return {"archetypes": archetypes, "class": class_name, "ascendancy": ascendancy,
            "unparsed": unparsed}


def normalise(request):
    """Accept a JSON object or free text and return the normalised request."""
    if isinstance(request, str):
        parsed = parse_request(request)
        archetypes, inferred = parsed["archetypes"], None
        if not archetypes and parsed["ascendancy"]:
            preferred = poedata.preferred_archetype(parsed["ascendancy"])
            if preferred:
                archetypes, inferred = [preferred], preferred
        return {
            "game": "poe1",
            "archetype": archetypes[0] if archetypes else None,
            "archetypes": archetypes,
            "inferred_archetype": inferred,
            "class": parsed["class"],
            "ascendancy": parsed["ascendancy"],
            "unparsed": parsed["unparsed"],
            "raw": request,
        }

    raw_archetypes = request.get("archetypes")
    if raw_archetypes is None:
        raw_archetypes = [request.get("archetype")] if request.get("archetype") else []
    archetypes = []
    for value in raw_archetypes:
        canonical = poedata.normalize_archetype(value)
        if canonical and canonical not in archetypes:
            archetypes.append(canonical)
    class_name = title_case(request.get("class"), poedata.CLASSES)
    ascendancy = title_case(
        request.get("ascendancy"),
        [asc for values in poedata.CLASSES.values() for asc in values])
    if ascendancy and not class_name:
        class_name = poedata.class_for_ascendancy(ascendancy)

    inferred = None
    if not archetypes and ascendancy:
        preferred = poedata.preferred_archetype(ascendancy)
        if preferred:
            archetypes = [preferred]
            inferred = preferred

    return {
        "game": str(request.get("game") or "poe1"),
        "archetype": archetypes[0] if archetypes else None,
        "archetypes": archetypes,
        "inferred_archetype": inferred,
        "class": class_name,
        "ascendancy": ascendancy,
        "damage_type": request.get("damage_type"),
        "playstyle": request.get("playstyle"),
        "budget": request.get("budget"),
        "content": request.get("content"),
        "league": request.get("league"),
        "hardcore": bool(request.get("hardcore", False)),
        "ssf": bool(request.get("ssf", False)),
        "unparsed": [],
        "raw": request,
    }


def check(check_id, status, description, expected=None, actual=None):
    return {"id": check_id, "status": status, "description": description,
            "expected": expected, "actual": actual}


def evaluate(request, force):
    """-> (status, checks, conflicts, alternatives, normalised request)."""
    checks, conflicts = [], []

    if poedata.is_poe2(request.get("raw") if isinstance(request.get("raw"), (str, dict))
                       else request):
        checks.append(check("game", "DECLINED", "Path of Exile 2 is not supported",
                            expected="Path of Exile 1", actual="PoE 2"))
        return "DECLINED", checks, [], {}, request

    archetypes = request["archetypes"]
    if not archetypes:
        checks.append(check("archetype", "FAILED", "an archetype is required",
                            expected=sorted(poedata.ARCHETYPES), actual=None))
        return "FAILED", checks, [], {}, request
    checks.append(check("archetype", "VERIFIED", "the archetype is recognised",
                        expected=sorted(poedata.ARCHETYPES), actual=archetypes))

    class_name, ascendancy = request["class"], request["ascendancy"]
    if class_name and class_name not in poedata.CLASSES:
        checks.append(check("class", "FAILED", "the class exists",
                            expected=sorted(poedata.CLASSES), actual=class_name))
        return "FAILED", checks, [], {}, request
    if ascendancy and poedata.class_for_ascendancy(ascendancy) is None:
        checks.append(check("ascendancy", "FAILED", "the ascendancy exists",
                            expected=sorted(asc for values in poedata.CLASSES.values()
                                            for asc in values),
                            actual=ascendancy))
        return "FAILED", checks, [], {}, request

    if ascendancy:
        owner = poedata.class_for_ascendancy(ascendancy)
        if class_name and owner != class_name:
            checks.append(check("ascendancy_class", "FAILED",
                                "the ascendancy belongs to the class",
                                expected=owner, actual=class_name))
            return "FAILED", checks, [], {}, request
        class_name = owner
        checks.append(check("ascendancy_class", "VERIFIED",
                            "the ascendancy belongs to the class",
                            expected=owner, actual=class_name))
    else:
        checks.append(check("ascendancy_class", "UNMEASURED",
                            "an ascendancy was named", expected="ascendancy", actual=None))

    if ascendancy:
        supported = poedata.ASCENDANCY_ARCHETYPES.get(ascendancy, set())
        incompatible = [archetype for archetype in archetypes
                        if archetype not in supported]
        if incompatible:
            for archetype in incompatible:
                conflicts.append({
                    "archetype": archetype,
                    "ascendancy": ascendancy,
                    "message": (f"{poedata.ARCHETYPES[archetype]['name']} is not what "
                                f"{ascendancy} supports; it supports "
                                + ", ".join(sorted(poedata.ARCHETYPES[name]["name"]
                                                   for name in supported))),
                })
            checks.append(check("archetype_compatible", "FAILED",
                                "the ascendancy supports the archetype",
                                expected=sorted(supported), actual=incompatible))
        else:
            checks.append(check("archetype_compatible", "VERIFIED",
                                "the ascendancy supports the archetype",
                                expected=sorted(supported), actual=archetypes))
    else:
        checks.append(check("archetype_compatible", "UNMEASURED",
                            "an ascendancy was named", expected="ascendancy", actual=None))

    alternatives = {}
    if conflicts:
        for conflict in conflicts:
            alternatives[conflict["archetype"]] = poedata.ascendancies_for(
                conflict["archetype"])

    if conflicts and not force:
        return "CONFLICT", checks, conflicts, alternatives, request
    if conflicts and force:
        return "FORCED", checks, conflicts, alternatives, request
    return "OK", checks, conflicts, alternatives, request


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--request", default=None,
                        help='free text, e.g. "caster + juggernaut"')
    parser.add_argument("--requirements", default=None,
                        help="player-requirements.json to read")
    parser.add_argument("--force", action="store_true",
                        help="proceed despite an archetype/ascendancy conflict and record it")
    parser.add_argument("--out", default="player-requirements.json",
                        help="normalised requirements (default: player-requirements.json)")
    parser.add_argument("--report", default=None,
                        help="intake report (default: <out>.report.json)")
    args = parser.parse_args(argv)

    if bool(args.request) == bool(args.requirements):
        raise SystemExit("pass exactly one of --request or --requirements")

    if args.request:
        request = args.request
        source = "request"
    else:
        request = load_json(args.requirements)
        source = os.path.abspath(args.requirements)

    normalised = normalise(request)
    inferred = normalised.get("inferred_archetype")
    status, checks, conflicts, alternatives, normalised = evaluate(normalised, args.force)

    output = {
        "script": "intake.py",
        "ok": status in ("OK", "FORCED"),
        "status": status,
        "forced": bool(args.force and conflicts),
        "game": normalised["game"],
        "request": normalised,
        "inferred_archetype": inferred,
        "conflicts": conflicts,
        "alternatives": alternatives,
        "checks": checks,
        "provenance": {"source": source, "force": args.force},
    }

    write_json(args.out, {
        "game": normalised["game"],
        "archetype": normalised["archetype"],
        "archetypes": normalised["archetypes"],
        "class": normalised["class"],
        "ascendancy": normalised["ascendancy"],
        "damage_type": normalised.get("damage_type"),
        "playstyle": normalised.get("playstyle"),
        "budget": normalised.get("budget"),
        "content": normalised.get("content"),
        "league": normalised.get("league"),
        "hardcore": normalised.get("hardcore", False),
        "ssf": normalised.get("ssf", False),
        "status": status,
        "forced": output["forced"],
        "conflicts": conflicts,
    })

    report_path = args.report or (os.path.splitext(args.out)[0] + ".report.json")
    write_json(report_path, output)

    print(f"intake: {status}"
          + (f" (forced, {len(conflicts)} conflict(s))" if output["forced"] else "")
          + f" -> {args.out}")
    for conflict in conflicts:
        print(f"  - conflict: {conflict['message']}")
    for archetype, by_class in alternatives.items():
        options = "; ".join(f"{class_name}: {', '.join(ascendancies)}"
                            for class_name, ascendancies in by_class.items()
                            if ascendancies)
        print(f"  closest for {archetype}: {options}")
    for item in checks:
        if item["status"] in ("FAILED", "DECLINED"):
            print(f"  - {item['id']}: {item['status']} "
                  f"(expected {item['expected']!r}, actual {item['actual']!r})")

    return 0 if status in ("OK", "FORCED") else 2


if __name__ == "__main__":
    sys.exit(main())
