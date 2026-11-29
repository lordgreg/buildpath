#!/usr/bin/env python3
"""prices.py - economy prices and tiers from poe.ninja.

Contract shared by the poe-build-generator data scripts:

    inputs   an economy bundle (a URL, cached, or a local JSON path) or a live
             poe.ninja fetch, plus an optional fallback value map
    output   JSON dataset written to --out (default: data/prices.json)
    stdout   one summary line plus one line per problem or sparse entry
    exit     0 ok, 1 missing input, 2 the data cannot support a tier

Tier rules match the BuildPath economy snapshot: currency and fragments are
T1 at or above one Divine, T2 at or above 10 chaos, otherwise T3; unique bases
are T1 at ten Divine, T2 at two Divine, otherwise T3. Prices are chaos values.

Sparse data (league start, a niche unique) is never silently promoted: an entry
below ``--min-sample`` is listed as sparse, keeps no tier unless a fallback
value is supplied, and is marked ``low_sample``. A fallback is recorded as
coming from the fallback source, not from poe.ninja.
"""

from __future__ import annotations

import argparse
import os
import sys
import urllib.parse

import datacache

DEFAULT_CACHE_DIR = ".cache/poe-data"
DEFAULT_BASE = "https://poe.ninja/poe1/api/economy"
UNIQUE_TYPES = ("UniqueWeapon", "UniqueArmour", "UniqueAccessory", "UniqueFlask",
                "UniqueJewel")


def fail(message, code=1):
    print(message, file=sys.stderr)
    raise SystemExit(code)


def number(value):
    return float(value) if isinstance(value, (int, float)) else None


def currency_tier(value, divine_chaos):
    if value >= divine_chaos:
        return 1
    if value >= 10:
        return 2
    return 3


def unique_tier(value, divine_chaos):
    if value >= divine_chaos * 10:
        return 1
    if value >= divine_chaos * 2:
        return 2
    return 3


def fetch_bundle(league_hint, cache_dir, timeout):
    """Live poe.ninja fetch -> (bundle, [metas])."""
    base = DEFAULT_BASE
    leagues, league_meta = datacache.load_json_source(
        f"{base}/leagues", cache_dir, "ninja-leagues", timeout=timeout)
    metas = [league_meta]
    if not isinstance(leagues, list) or not leagues:
        fail("poe.ninja returned no economy leagues")

    league = None
    for entry in leagues:
        if not isinstance(entry, dict):
            continue
        if league_hint and league_hint not in (entry.get("id"), entry.get("name")):
            continue
        league = entry
        break
    if league is None:
        league = leagues[0]
    query = "?league=" + urllib.parse.quote(str(league.get("id", "")))

    def get(path, name, kind):
        payload, meta = datacache.load_json_source(
            base + path + query + f"&type={kind}", cache_dir, name, timeout=timeout)
        metas.append(meta)
        return payload

    bundle = {
        "leagues": leagues,
        "currency": get("/stash/current/currency/overview", "ninja-currency", "Currency"),
        "fragment": get("/stash/current/currency/overview", "ninja-fragment", "Fragment"),
        "divination": get("/exchange/current/overview", "ninja-divination",
                          "DivinationCard"),
        "uniques": {kind: get("/stash/current/item/overview",
                              f"ninja-{kind.lower()}", kind) for kind in UNIQUE_TYPES},
    }
    return bundle, metas


def build_tiers(bundle, league_hint, min_sample, fallback):
    """-> (league, divine_chaos, prices, tiers, sparse, problems)."""
    leagues = bundle.get("leagues") or []
    league = next((entry for entry in leagues
                   if isinstance(entry, dict)
                   and league_hint in (entry.get("id"), entry.get("name"))), None)
    if league is None and leagues and isinstance(leagues[0], dict):
        league = leagues[0]
    league = league or {"id": None, "name": league_hint}

    currency_lines = (bundle.get("currency") or {}).get("lines") or []
    divine = None
    for line in currency_lines:
        if isinstance(line, dict) and line.get("currencyTypeName") == "Divine Orb":
            divine = number(line.get("chaosEquivalent"))
            break
    problems = []
    if not divine or divine <= 0:
        problems.append("the Divine Orb price is missing or not positive; tiers cannot "
                        "be computed")
        return league, None, {}, {}, [], problems

    prices = {"currency": {}, "fragment": {}, "divination": {}, "uniqueBase": {}}
    tiers = {"currency": {}, "fragment": {}, "divination": {}, "uniqueBase": {}}
    sparse = []

    def record(kind, name, value, count, tier_fn, price_key):
        if not name:
            return
        if count is not None and count < min_sample:
            sparse.append({"kind": kind, "name": name, "count": count})
            if name in fallback and number(fallback[name]) is not None:
                prices[price_key][name] = number(fallback[name])
                tiers[kind][name] = tier_fn(prices[price_key][name], divine)
                sparse[-1]["fallback"] = True
            return
        prices[price_key][name] = value
        tiers[kind][name] = tier_fn(value, divine)

    for line in currency_lines:
        if not isinstance(line, dict):
            continue
        record("currency", str(line.get("currencyTypeName") or "").strip(),
               number(line.get("chaosEquivalent")), line.get("count"),
               currency_tier, "currency")
    for line in (bundle.get("fragment") or {}).get("lines") or []:
        if not isinstance(line, dict):
            continue
        record("fragment", str(line.get("currencyTypeName") or "").strip(),
               number(line.get("chaosEquivalent")), line.get("count"),
               currency_tier, "fragment")

    divination = bundle.get("divination") or {}
    names = {item.get("id"): item.get("name")
             for item in divination.get("items") or [] if isinstance(item, dict)}
    for line in divination.get("lines") or []:
        if not isinstance(line, dict):
            continue
        record("divination", str(names.get(line.get("id")) or "").strip(),
               number(line.get("primaryValue")), line.get("count"),
               currency_tier, "divination")

    for kind, group in (bundle.get("uniques") or {}).items():
        best = {}
        for line in (group or {}).get("lines") or []:
            if not isinstance(line, dict):
                continue
            base = str(line.get("baseType") or "").strip()
            value = number(line.get("chaosValue"))
            if not base or value is None:
                continue
            previous = best.get(base)
            if previous is None or value > previous[0]:
                best[base] = (value, line.get("count"))
        for base, (value, count) in sorted(best.items()):
            record("uniqueBase", base, value, count, unique_tier, "uniqueBase")

    for key in prices:
        prices[key] = dict(sorted(prices[key].items()))
        tiers[key] = dict(sorted(tiers[key].items()))
    sparse.sort(key=lambda item: (item["kind"], item["name"]))
    return league, divine, prices, tiers, sparse, problems


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--game-version", required=True,
                        help="game version the data belongs to, e.g. 3.30")
    parser.add_argument("--league", default=None,
                        help="league id or name (default: poe.ninja's first league)")
    parser.add_argument("--source", default=None,
                        help="economy bundle JSON (URL or path); default: live poe.ninja")
    parser.add_argument("--fallback", default=None,
                        help="JSON map of name -> chaos value for sparse entries")
    parser.add_argument("--min-sample", type=int, default=5,
                        help="entries listed fewer than this many times are sparse "
                             "(default: 5)")
    parser.add_argument("--cache-dir", default=DEFAULT_CACHE_DIR,
                        help=f"HTTP cache directory (default: {DEFAULT_CACHE_DIR})")
    parser.add_argument("--out", default="data/prices.json",
                        help="output dataset (default: data/prices.json)")
    parser.add_argument("--timeout", type=int, default=datacache.DEFAULT_TIMEOUT)
    args = parser.parse_args(argv)

    if args.source:
        bundle, meta = datacache.load_json_source(
            args.source, args.cache_dir, "economy-bundle", timeout=args.timeout)
        metas = [meta]
    else:
        bundle, metas = fetch_bundle(args.league, args.cache_dir, args.timeout)
        meta = metas[-1] if metas else None

    fallback = {}
    if args.fallback:
        fallback, _ = datacache.load_json_source(
            args.fallback, args.cache_dir, "price-fallback", timeout=args.timeout)
        if not isinstance(fallback, dict):
            fail(f"{args.fallback} must contain an object of name -> chaos value")

    league, divine, prices, tiers, sparse, problems = build_tiers(
        bundle, args.league, args.min_sample, fallback)

    output = {
        "script": "prices.py",
        "ok": not problems,
        "game_version": args.game_version,
        "league": league,
        "divine_chaos": divine,
        "prices": prices,
        "tiers": tiers,
        "sparse": sparse,
        "problems": problems,
        "provenance": {
            "source": meta.get("source") if meta else DEFAULT_BASE,
            "retrieved_at": meta.get("retrieved_at") if meta else None,
            "sha256": meta.get("sha256") if meta else None,
            "cached": meta.get("cached") if meta else None,
            "game_version": args.game_version,
            "min_sample": args.min_sample,
            "fallback": os.path.abspath(args.fallback) if args.fallback else None,
            "requests": [entry.get("source") for entry in metas],
            "estimates": False,
        },
    }

    datacache.write_json(args.out, output)
    counts = {key: len(value) for key, value in tiers.items()}
    print(f"{args.game_version} {league.get('name')}: divine "
          f"{divine if divine is not None else 'UNKNOWN'}c, tiers "
          + ", ".join(f"{key} {value}" for key, value in counts.items())
          + f", {len(sparse)} sparse -> {args.out}")
    for problem in problems:
        print(f"  - {problem}")
    for entry in sparse:
        print(f"  - sparse: {entry['kind']} {entry['name']} "
              f"(count {entry['count']})"
              + (" with fallback" if entry.get("fallback") else ""))
    return 2 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
