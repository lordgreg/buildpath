#!/usr/bin/env python3
"""Verify pinned RePoE PoE2 and PoB sample files; retain no game data."""

import hashlib
import json
import urllib.request
from collections import Counter


FILES = {
    # RePoE's published index points to this immutable companion data repo.
    "website-readme": (
        "repoe-fork/repoe-fork.github.io",
        "ec2ce829d57ce019bf0a8eb259df1c76909f7dc9",
        "README.md",
        "e9a40b0e63992add9919fe6c8a272245e4a72898c53016ffd13b48ba225a94bd",
        None,
    ),
    "exported-version": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "exported-version.txt",
        "c8f922560a533da099d93a29278d504f3506c95d3542272b9f2e4995b325bc52",
        None,
    ),
    "repoe-version": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "version.txt",
        "d21be6e6207c603205f6f051ea09fab9cb984dda9b155b835d9a00e85b5aea00",
        None,
    ),
    "repoe-schema": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "schema.txt",
        "40bdcf3ad982c03c2b0ba8ff0b8d17b13974949ef96dcd3672fabf2d85895d54",
        None,
    ),
    "base_items": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "data/base_items.json",
        "da8c113624dde7c494e853a8d538a09aab4daa343434829b39f907e14f0d83a8",
        "object",
    ),
    "item_classes": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "data/item_classes.json",
        "c235f54b1801a84bc03c121072d2003615b8efd40be423cf498c9b6965d35d60",
        "object",
    ),
    "characters": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "data/characters.json",
        "a10fc5bc7b3da0a5644ad5a1ca76b4189065977aec3fdc202617392d0ad8cc3f",
        "array",
    ),
    "skill_gems": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "data/skill_gems.json",
        "48b1c8fc2650d44ff73e58c85beb932fec72b71666fc63e1e90797257b740ca2",
        "object",
    ),
    "gem_tags": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "data/gem_tags.json",
        "ff8bef428b8b46540f94500954adb6952ec28b470dc12595d3c4ebaa420fccb6",
        "object",
    ),
    "tags": (
        "repoe-fork/poe2",
        "4eb0262760c83dde068921479bfa689bb9d576cd",
        "data/tags.json",
        "d80ec3e84684f20f02cdf3429a23957580f68064ed90d528c8a254ad143c3cc1",
        "array",
    ),
    # Secondary PoB comparison: this is a build-planner export, not the
    # authoritative RePoE game-data schema.
    "pob-gems": (
        "repoe-fork/pob-data",
        "023a09fa89919a71dde93fd55cb1df8cd5982061",
        "pob-data/poe2/Gems.json",
        "c799158c80a12d831fcf9361cb7b8546bbc77a6016ad93079137fe5d893bfd9d",
        "object",
    ),
    "pob-body-bases": (
        "repoe-fork/pob-data",
        "023a09fa89919a71dde93fd55cb1df8cd5982061",
        "pob-data/poe2/Bases/body.json",
        "27e61c541a0699a8ae9638df73dd2006efd7add56429622e4bfb205cc49be58e",
        "object",
    ),
    "pob-wand-bases": (
        "repoe-fork/pob-data",
        "023a09fa89919a71dde93fd55cb1df8cd5982061",
        "pob-data/poe2/Bases/wand.json",
        "9f0e42bb6e5b3edfecd0656ebb050fc1f781197f89198f3900064bda4862a985",
        "object",
    ),
}


def fetch(label, source):
    repo, revision, path, expected_sha256, json_kind = source
    url = f"https://raw.githubusercontent.com/{repo}/{revision}/{path}"
    request = urllib.request.Request(
        url, headers={"User-Agent": "BuildPath-feasibility-probe/1.0"}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        body = response.read()
    digest = hashlib.sha256(body).hexdigest()
    if digest != expected_sha256:
        raise SystemExit(f"{label}: pinned-content SHA-256 mismatch: {digest}")
    if json_kind is None:
        print(f"{label}: bytes={len(body)} sha256={digest}")
        return body.decode("utf-8")
    payload = json.loads(body)
    if json_kind == "object" and not isinstance(payload, dict):
        raise SystemExit(f"{label}: expected a JSON object")
    if json_kind == "array" and not isinstance(payload, list):
        raise SystemExit(f"{label}: expected a JSON array")
    print(
        f"{label}: bytes={len(body)} sha256={digest} "
        f"rows={len(payload)}"
    )
    return payload


def main():
    data = {label: fetch(label, source) for label, source in FILES.items()}
    print(
        "RePoE versions: "
        f"exported={data['exported-version'].strip()} "
        f"repo={data['repoe-version'].strip()} "
        f"schema={data['repoe-schema'].strip()}"
    )

    bases = data["base_items"]
    base_rows = list(bases.values())
    classes = data["item_classes"]
    characters = data["characters"]
    gems = data["skill_gems"]
    gem_base_ids = [
        row.get("base_item", {}).get("id")
        for row in gems.values()
        if isinstance(row.get("base_item"), dict)
    ]
    release_states = Counter(row.get("release_state") for row in base_rows)
    print(
        "RePoE base_items: "
        f"named={sum(bool(row.get('name')) for row in base_rows)} "
        f"unnamed={sum(not row.get('name') for row in base_rows)} "
        f"with_tags={sum(bool(row.get('tags')) for row in base_rows)} "
        f"item_classes={len({row.get('item_class') for row in base_rows})} "
        f"release_state={dict(sorted(release_states.items()))}"
    )
    print(
        "RePoE item_classes: "
        f"rows={len(classes)} named={sum(bool(row.get('name')) for row in classes.values())}"
    )
    print(
        "RePoE characters: "
        f"rows={len(characters)} named={sum(bool(row.get('name')) for row in characters)}"
    )
    print(
        "RePoE skill_gems -> base_items: "
        f"gems={len(gems)} links={len(gem_base_ids)} "
        f"distinct_links={len(set(gem_base_ids))} "
        f"matched={sum(value in bases for value in gem_base_ids)}"
    )
    print(
        "RePoE tags: "
        f"item_tags={len(data['tags'])} gem_tags={len(data['gem_tags'])}"
    )
    for label in ("pob-gems", "pob-body-bases", "pob-wand-bases"):
        print(f"{label} rows={len(data[label])}")


if __name__ == "__main__":
    main()
