#!/usr/bin/env python3
"""Read-only, pinned structural probe; writes no game data."""

import hashlib
import json
import urllib.request
from collections import Counter


REPOSITORY = "LocalIdentity/poe2-data"
REVISION = "6a49dbd72e745d338958525c4c570b4891719c72"
FILES = {
    "baseitemtypes": (
        "31336e5591fdfbe7be380f6b3f581720d7a829d68c760a8c78d0bbed04dca0c4",
    ),
    "itemclasses": (
        "073aed8e0f50ada36bacd42b365999c68821072a59e3c4ac2e3d0dfbb8ccdb34",
    ),
    "characters": (
        "9dd816532ccf384c99047d52ce75593d2bdddf213f45f2ad22c032177f0e85f2",
    ),
    "skillgems": (
        "b893718a63aa521f551de1e58ef15cfe93973a858a4a463daca63406dc5298ad",
    ),
    "tags": (
        "32ad4a4f526307f2ee84ef243101461bf934c8c724dfad6fa6b929873aa9b3bb",
    ),
    "gemtags": (
        "bf4b54d22585855f2dfd158f0802043ad707f2631475f90ef321f1fef28602f9",
    ),
}


def fetch(name):
    url = (
        f"https://raw.githubusercontent.com/{REPOSITORY}/"
        f"{REVISION}/data/{name}.json"
    )
    request = urllib.request.Request(
        url, headers={"User-Agent": "BuildPath-feasibility-probe/1.0"}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        body = response.read()
    digest = hashlib.sha256(body).hexdigest()
    if digest != FILES[name][0]:
        raise SystemExit(f"{name}: pinned-content SHA-256 mismatch: {digest}")
    rows = json.loads(body)
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise SystemExit(f"{name}: expected an array of objects")
    print(f"{name}: bytes={len(body)} sha256={digest} rows={len(rows)}")
    return rows


def main():
    data = {name: fetch(name) for name in FILES}
    bases = data["baseitemtypes"]
    base_ids = {row.get("Id") for row in bases if row.get("Id")}
    gem_base_ids = [
        row.get("BaseItemTypesKey", {}).get("Id")
        for row in data["skillgems"]
        if isinstance(row.get("BaseItemTypesKey"), dict)
    ]
    named_bases = [row for row in bases if row.get("Name")]
    class_refs = [
        row.get("ItemClassesKey", {}).get("Id")
        for row in bases
        if isinstance(row.get("ItemClassesKey"), dict)
    ]
    print(
        "baseitemtypes fields: "
        f"named={len(named_bases)} unnamed={len(bases) - len(named_bases)} "
        f"distinct_item_class_refs={len(set(class_refs))} "
        f"tagged={sum(bool(row.get('TagsKeys')) for row in bases)} "
        f"drop_level_non_null={sum(row.get('DropLevel') is not None for row in bases)} "
        f"site_visibility={dict(sorted(Counter(str(row.get('SiteVisibility')) for row in bases).items()))}"
    )
    for name in ("itemclasses", "characters", "skillgems", "tags", "gemtags"):
        rows = data[name]
        id_count = sum(bool(row.get("Id")) for row in rows)
        name_count = sum(bool(row.get("Name")) for row in rows)
        print(f"{name} fields: rows={len(rows)} id={id_count} Name={name_count}")
    print(
        "skillgems -> baseitemtypes: "
        f"references={len(gem_base_ids)} "
        f"distinct={len(set(gem_base_ids))} "
        f"matched={sum(value in base_ids for value in gem_base_ids)} "
        f"unmatched={sum(value not in base_ids for value in gem_base_ids)}"
    )


if __name__ == "__main__":
    main()
