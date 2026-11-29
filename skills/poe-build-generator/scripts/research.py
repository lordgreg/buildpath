#!/usr/bin/env python3
"""research.py - the Phase 2 research report for poe-build-generator.

Contract shared by the poe-build-generator scripts:

    inputs   runs/<step>/research.json (sources, conflicts, uncertainties)
    output   reports/research.md and runs/<step>/research-report.json
    stdout   one summary line plus one line per problem
    exit     0 ok, 1 missing input, 2 the research is not documented well enough

The report exists to make uncertainty visible, not to look complete. A source
without a version or a date is rejected: unversioned game data is how an old
patch silently becomes today's advice. A conflict needs at least two claims and
a recorded resolution, and an uncertainty needs a next action.

`research.json`:

    {
      "game_version": "3.30",
      "league": "Keepers",
      "sources": [
        {"name": "Path of Building Community", "version": "2.48.0",
         "date": "2026-11-01", "url": "https://github.com/PathOfBuildingCommunity/PathOfBuilding"}
      ],
      "conflicts": [
        {"topic": "Gem availability",
         "claims": [{"source": "poewiki", "claim": "..."},
                    {"source": "poedb", "claim": "..."}],
         "resolution": "poewiki, current revision"}
      ],
      "uncertainties": [
        {"topic": "Boss uptime", "why": "no measured config",
         "next": "measure with the pinnacle config"}
      ]
    }
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

DEFAULT_RUN_DIR = "runs/%(step)s"
DATE = re.compile(r"^\d{4}-\d{2}(-\d{2})?$")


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


def build_root(run_dir):
    """The generated-build root: the parent of `runs/`, else the run dir's parent."""
    parent = os.path.dirname(os.path.abspath(run_dir))
    if os.path.basename(parent) == "runs":
        return os.path.dirname(parent)
    return parent


def escape_cell(value):
    return str(value if value is not None else "").replace("|", "\\|").replace("\n", " ")


def check(check_id, ok, description, expected=None, actual=None):
    return {"id": check_id, "status": "VERIFIED" if ok else "FAILED",
            "description": description, "expected": expected, "actual": actual}


def validate_research(research):
    """All documentation checks; returns (checks, problems)."""
    checks = []
    if not isinstance(research, dict):
        fail("research.json must contain an object")

    game_version = str(research.get("game_version", "")).strip()
    checks.append(check("game_version", bool(game_version),
                        "the research names the game version it applies to",
                        expected="game_version", actual=game_version or None))

    sources = research.get("sources")
    if not isinstance(sources, list) or not sources:
        checks.append(check("sources", False, "at least one versioned source is recorded",
                            expected=">= 1 source", actual=sources))
        sources = []
    else:
        bad = []
        for source in sources:
            if not isinstance(source, dict):
                bad.append({"source": source, "problem": "not an object"})
                continue
            missing = [field for field in ("name", "version", "date")
                       if not str(source.get(field, "")).strip()]
            if missing:
                bad.append({"source": source.get("name"), "missing": missing})
                continue
            if not DATE.match(str(source["date"]).strip()):
                bad.append({"source": source.get("name"),
                            "problem": f"date {source['date']!r} is not YYYY-MM or YYYY-MM-DD"})
        checks.append(check("sources", not bad,
                            "every source carries a name, a version and a date",
                            expected="name, version, YYYY-MM or YYYY-MM-DD", actual=bad))

    conflicts = research.get("conflicts", [])
    if not isinstance(conflicts, list):
        fail("research.json: 'conflicts' must be a list")
    bad_conflicts = []
    for conflict in conflicts:
        if not isinstance(conflict, dict):
            bad_conflicts.append({"conflict": conflict, "problem": "not an object"})
            continue
        claims = [claim for claim in conflict.get("claims", []) if isinstance(claim, dict)]
        problems = []
        if not str(conflict.get("topic", "")).strip():
            problems.append("no topic")
        if len(claims) < 2:
            problems.append("fewer than two claims")
        for claim in claims:
            if not str(claim.get("source", "")).strip() or not str(claim.get("claim", "")).strip():
                problems.append("a claim has no source or no claim")
        if not str(conflict.get("resolution", "")).strip():
            problems.append("no resolution")
        if problems:
            bad_conflicts.append({"topic": conflict.get("topic"), "problems": problems})
    checks.append(check("conflicts", not bad_conflicts,
                        "every conflict lists both claims and a resolution",
                        expected=">= 2 sourced claims and a resolution",
                        actual=bad_conflicts))

    uncertainties = research.get("uncertainties", [])
    if not isinstance(uncertainties, list):
        fail("research.json: 'uncertainties' must be a list")
    bad_uncertainties = []
    for uncertainty in uncertainties:
        if not isinstance(uncertainty, dict):
            bad_uncertainties.append({"uncertainty": uncertainty, "problem": "not an object"})
            continue
        missing = [field for field in ("topic", "why", "next")
                   if not str(uncertainty.get(field, "")).strip()]
        if missing:
            bad_uncertainties.append({"topic": uncertainty.get("topic"), "missing": missing})
    checks.append(check("uncertainties", not bad_uncertainties,
                        "every uncertainty records why it is open and what happens next",
                        expected="topic, why, next", actual=bad_uncertainties))

    problems = [item["description"] for item in checks if item["status"] == "FAILED"]
    return checks, problems


def render_markdown(research, step):
    sources = research.get("sources") or []
    conflicts = research.get("conflicts") or []
    uncertainties = research.get("uncertainties") or []
    lines = [
        f"# Research report - step {step}",
        "",
        f"- Game version: {research.get('game_version', 'UNMEASURED')}",
        f"- League: {research.get('league', 'UNMEASURED')}",
        f"- Sources: {len(sources)}",
        f"- Conflicts: {len(conflicts)}",
        f"- Uncertainties: {len(uncertainties)}",
        "",
        "## Sources",
        "",
    ]
    if sources:
        lines += ["| Source | Version | Date | URL |", "|---|---|---|---|"]
        for source in sources:
            lines.append("| " + " | ".join(escape_cell(source.get(field)) for field in
                                           ("name", "version", "date", "url")) + " |")
    else:
        lines.append("No source is recorded. Nothing in this report is verified.")

    lines += ["", "## Conflicts", ""]
    if conflicts:
        for conflict in conflicts:
            lines.append(f"### {escape_cell(conflict.get('topic'))}")
            lines.append("")
            for claim in conflict.get("claims", []):
                lines.append(f"- **{escape_cell(claim.get('source'))}**: "
                             f"{escape_cell(claim.get('claim'))}")
            lines.append("")
            lines.append(f"Resolution: {escape_cell(conflict.get('resolution'))}")
            lines.append("")
    else:
        lines.append("No conflict was found between sources.")

    lines += ["## Uncertainties", ""]
    if uncertainties:
        lines += ["| Topic | Why it is open | Next action |", "|---|---|---|"]
        for uncertainty in uncertainties:
            lines.append("| " + " | ".join(escape_cell(uncertainty.get(field)) for field in
                                           ("topic", "why", "next")) + " |")
    else:
        lines.append("No uncertainty is recorded.")
    lines.append("")
    return "\n".join(lines)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=DEFAULT_RUN_DIR,
                        help="directory holding research.json (default: runs/<step>)")
    parser.add_argument("--research", default=None,
                        help="research input (default: runs/<step>/research.json)")
    parser.add_argument("--out", default=None,
                        help="markdown report (default: reports/research.md under the "
                             "generated-build root)")
    parser.add_argument("--json-out", default=None,
                        help="JSON report (default: runs/<step>/research-report.json)")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})
    research_path = args.research or os.path.join(run_dir, "research.json")
    if not os.path.exists(research_path):
        raise SystemExit(f"missing input: {research_path}")

    research = load_json(research_path)
    checks, problems = validate_research(research)

    markdown = render_markdown(research, args.step)
    out_path = (os.path.abspath(args.out) if args.out
                else os.path.join(build_root(run_dir), "reports", "research.md"))
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(markdown)

    report = {
        "script": "research.py",
        "step": args.step,
        "ok": not problems,
        "game_version": research.get("game_version"),
        "league": research.get("league"),
        "checks": checks,
        "failed_checks": [item for item in checks if item["status"] == "FAILED"],
        "counts": {"sources": len(research.get("sources") or []),
                   "conflicts": len(research.get("conflicts") or []),
                   "uncertainties": len(research.get("uncertainties") or [])},
        "outputs": {"markdown": out_path},
        "provenance": {"research": research_path},
    }
    json_path = (os.path.abspath(args.json_out) if args.json_out
                 else os.path.join(run_dir, "research-report.json"))
    with open(json_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    print(f"step {args.step}: {report['counts']['sources']} sources, "
          f"{report['counts']['conflicts']} conflicts, "
          f"{report['counts']['uncertainties']} uncertainties -> {out_path}")
    for item in report["failed_checks"]:
        print(f"  - {item['id']}: FAILED ({item['description']}: "
              f"expected {item['expected']!r}, actual {item['actual']!r})")
    return 2 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
