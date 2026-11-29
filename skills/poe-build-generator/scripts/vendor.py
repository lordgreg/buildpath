#!/usr/bin/env python3
"""vendor.py - quest rewards and vendor gem lists from a wiki page.

Contract shared by the poe-build-generator data scripts:

    inputs   an HTML page (URL, cached, or a local path) that contains quest
             reward and/or vendor gem tables
    output   JSON dataset written to --out (default: data/vendor.json)
    stdout   one summary line plus one line per problem
    exit     0 ok, 1 missing input, 2 the page does not contain the documented tables

The documented table shape is deliberately small, because guessing at wiki
markup is how a build ends up telling a player to buy a gem that is not sold:

    quest table    a header with "Quest" and "Reward" (optionally "Act")
    vendor table   a header with "Vendor" and "Gem" (optionally "Act")

Cells may contain several values separated by commas or <br>. A page with no
such table is rejected: attach the data or update the parser, never invent an
acquisition path.
"""

from __future__ import annotations

import argparse
import html
import re
import sys

import datacache

DEFAULT_CACHE_DIR = ".cache/poe-data"

TABLE = re.compile(r"<table\b[^>]*>(.*?)</table>", re.IGNORECASE | re.DOTALL)
ROW = re.compile(r"<tr\b[^>]*>(.*?)</tr>", re.IGNORECASE | re.DOTALL)
CELL = re.compile(r"<t[hd]\b[^>]*>(.*?)</t[hd]>", re.IGNORECASE | re.DOTALL)
TAG = re.compile(r"<[^>]+>")
BREAK = re.compile(r"<br\s*/?>", re.IGNORECASE)
SPACES = re.compile(r"\s+")


def fail(message, code=1):
    print(message, file=sys.stderr)
    raise SystemExit(code)


def cell_text(raw):
    text = BREAK.sub(", ", raw)
    text = TAG.sub("", text)
    text = html.unescape(text)
    return SPACES.sub(" ", text).strip()


def split_values(text):
    return [value.strip() for value in re.split(r"[,;]", text) if value.strip()]


def parse_tables(page):
    """Every table as a list of rows of cell strings."""
    tables = []
    for table_match in TABLE.finditer(page):
        rows = []
        for row_match in ROW.finditer(table_match.group(1)):
            cells = [cell_text(cell.group(1)) for cell in CELL.finditer(row_match.group(1))]
            if any(cells):
                rows.append(cells)
        if rows:
            tables.append(rows)
    return tables


def header_map(row):
    mapping = {}
    for index, cell in enumerate(row):
        name = cell.lower()
        if "quest" in name:
            mapping["quest"] = index
        elif "vendor" in name:
            mapping["vendor"] = index
        elif "reward" in name:
            mapping["reward"] = index
        elif "gem" in name:
            mapping["gem"] = index
        elif name.startswith("act"):
            mapping["act"] = index
        elif "class" in name:
            mapping["class"] = index
    return mapping


def extract(page):
    """-> (quests, vendor_gems, problems)."""
    quests, vendor_gems, problems = [], [], []
    for rows in parse_tables(page):
        mapping = header_map(rows[0])
        if "quest" in mapping and ("reward" in mapping or "gem" in mapping):
            value_key = "reward" if "reward" in mapping else "gem"
            for row in rows[1:]:
                if len(row) <= max(mapping.values()):
                    continue
                quest = row[mapping["quest"]].strip()
                if not quest:
                    continue
                quests.append({
                    "quest": quest,
                    "act": row[mapping["act"]].strip() if "act" in mapping else None,
                    "rewards": split_values(row[mapping[value_key]]),
                })
        elif "vendor" in mapping and "gem" in mapping:
            for row in rows[1:]:
                if len(row) <= max(mapping.values()):
                    continue
                vendor = row[mapping["vendor"]].strip()
                if not vendor:
                    continue
                vendor_gems.append({
                    "vendor": vendor,
                    "act": row[mapping["act"]].strip() if "act" in mapping else None,
                    "gems": split_values(row[mapping["gem"]]),
                })

    if not quests and not vendor_gems:
        problems.append("no quest reward or vendor gem table found; the page shape is "
                        "not the documented one (see the module docstring)")
    return quests, vendor_gems, problems


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--game-version", required=True,
                        help="game version the data belongs to, e.g. 3.30")
    parser.add_argument("--source", required=True,
                        help="HTML page URL or local path")
    parser.add_argument("--cache-dir", default=DEFAULT_CACHE_DIR,
                        help=f"HTTP cache directory (default: {DEFAULT_CACHE_DIR})")
    parser.add_argument("--out", default="data/vendor.json",
                        help="output dataset (default: data/vendor.json)")
    parser.add_argument("--timeout", type=int, default=datacache.DEFAULT_TIMEOUT)
    args = parser.parse_args(argv)

    page, meta = datacache.load_text_source(
        args.source, args.cache_dir, "vendor-page", timeout=args.timeout)
    meta["game_version"] = args.game_version

    quests, vendor_gems, problems = extract(page)

    output = {
        "script": "vendor.py",
        "ok": not problems,
        "game_version": args.game_version,
        "quests": quests,
        "vendor_gems": vendor_gems,
        "problems": problems,
        "provenance": {
            "page": meta,
            "counts": {"quests": len(quests), "vendor_gems": len(vendor_gems)},
        },
    }

    datacache.write_json(args.out, output)
    print(f"{args.game_version}: {len(quests)} quest rewards, "
          f"{len(vendor_gems)} vendor gem rows -> {args.out}")
    for problem in problems:
        print(f"  - {problem}")
    return 2 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
