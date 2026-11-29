#!/usr/bin/env python3
"""xml-patch.py - assemble and validate a step build XML for poe-build-generator.

Contract shared by the poe-build-generator scripts:

    inputs   runs/<step>/overrides.json, optional config.json, tree-data.json
             and a base XML template
    output   the assembled XML (--out-xml) and a JSON validation report (--out),
             default runs/<step>/build.xml and runs/<step>/xml-patch.json
    stdout   one summary line plus one line per failed or unmeasured check
    exit     0 ok, 1 missing or invalid input, 2 invalid build (nothing written)

Two modes, chosen by the base template:

    stub   the embedded template with <!--STEP-OVERIDES--> / <!--CONFIG-FLAGS-->
           tokens; used when no base is supplied. This is a BuildPath step
           document, not PoB XML, and the report says so.
    pob    a real PoB build XML (root <PathOfBuilding> or <Build>). Only the
           fields this script can verify are patched: the passive <Spec nodes>
           list and the <Build> level/class/ascendancy attributes when they
           already exist. Everything it cannot verify is reported UNMEASURED.

Validation never trusts the input: class and ascendancy must be a real PoB
pair, the main skill and supports must be declared in the gem list, every gem
level must be usable at the character's level, the passive count must fit the
budget, and passive ids must exist in TreeData when it is available.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

DEFAULT_RUN_DIR = "runs/%(step)s"

# PoB 1 class -> ascendancies, shared with intake.py so the two cannot disagree.
from poedata import CLASSES

# Step override keys accepted by the assembler.
STEP_OVERRIDE_KEYS = {
    "class", "ascendancy", "main_skill", "supports", "passive_nodes",
    "items", "gems", "level", "pool_profile", "quest_points",
}

# Config defaults. A value in config.json overrides these; a CLI flag overrides both.
CONFIG_DEFAULTS = {
    "gem_level_cap": 20,
    "max_gem_quality": 23,
    "max_passives": 60,
    "allow_progression_gems": False,
    "include_supports": True,
    "include_items": True,
    "include_gems": True,
    "pool_profile": "LIFE_STANDARD",
}

# Placeholder tokens the stub template must contain.
REQUIRED_TOKENS = {
    "<!--STEP-OVERIDES-->": "step overrides (class, ascendancy, skills)",
    "<!--CONFIG-FLAGS-->": "config flags (gem cap, node budget, pool profile)",
}

GEM_PATTERN = re.compile(
    r"^(?P<name>.+?)\s*\(\s*level\s*(?P<level>\d+)"
    r"(?:\s*,\s*quality\s*(?P<quality>\d+))?\s*\)\s*$",
    re.IGNORECASE)


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


def parse_gem(entry):
    """Split "Name (level 20, quality 10)" into name, level and quality."""
    text = str(entry).strip()
    match = GEM_PATTERN.match(text)
    if not match:
        return {"name": text, "level": None, "quality": None, "declared": False}
    return {
        "name": match.group("name").strip(),
        "level": int(match.group("level")),
        "quality": int(match.group("quality")) if match.group("quality") else None,
        "declared": True,
    }


def check(check_id, ok, description, expected=None, actual=None, measured=True):
    """One validation result in the shared report shape."""
    if not measured:
        status = "UNMEASURED"
    else:
        status = "VERIFIED" if ok else "FAILED"
    return {"id": check_id, "status": status, "description": description,
            "expected": expected, "actual": actual}


def stub_template():
    return """<?xml version="1.0" encoding="UTF-8"?>
<Build>
  <Character name="generated-build">
    <!--STEP-OVERIDES-->
    <!--CONFIG-FLAGS-->
  </Character>
</Build>"""


def is_pob_xml(template):
    """A real PoB document has a <Build> or <PathOfBuilding> root element."""
    return re.search(r"<(PathOfBuilding|Build)[\s>]", template) is not None


def patch_stub(template, overrides, config):
    """Fill the stub template's placeholder tokens."""
    for token in REQUIRED_TOKENS:
        if token not in template:
            raise SystemExit(f"base template is missing the {token} token")

    merged = dict(CONFIG_DEFAULTS)
    merged.update(config)
    merged.update(overrides)

    parts = [
        f'  <Class name="{escape(str(merged.get("class", "")))}"/>',
        f'  <Ascendancy name="{escape(str(merged.get("ascendancy", "")))}"/>',
        f'  <MainSkill name="{escape(str(merged.get("main_skill", "")))}"/>',
    ]

    supports = [str(value) for value in merged.get("supports", [])]
    if supports and merged.get("include_supports", True):
        parts.append(f'  <Supports>{",".join(escape(value) for value in supports)}</Supports>')
    else:
        parts.append("  <Supports></Supports>")

    nodes = [str(value) for value in merged.get("passive_nodes", [])]
    parts.append(f'  <Passives>{",".join(escape(value) for value in nodes)}</Passives>')

    items = [str(value) for value in merged.get("items", [])]
    if items and merged.get("include_items", True):
        parts.append(f'  <Items>{",".join(escape(value) for value in items)}</Items>')
    else:
        parts.append("  <Items></Items>")

    gems = [str(value) for value in merged.get("gems", [])]
    if gems and merged.get("include_gems", True):
        parts.append(f'  <Gems>{",".join(escape(value) for value in gems)}</Gems>')
    else:
        parts.append("  <Gems></Gems>")

    flags = {key: merged.get(key) for key in CONFIG_DEFAULTS}
    flags["level"] = merged.get("level")
    flags["pool_profile"] = merged.get("pool_profile", CONFIG_DEFAULTS["pool_profile"])

    return template.replace("<!--STEP-OVERIDES-->", "\n".join(parts)).replace(
        "<!--CONFIG-FLAGS-->", json.dumps(flags, sort_keys=True))


def patch_pob(template, overrides, config):
    """Patch the fields a PoB document exposes, leaving everything else alone.

    Returns ``(xml_text, patched, unmeasured)``: ``patched`` names the fields
    that were written, ``unmeasured`` the fields PoB stores elsewhere and this
    script cannot verify without the PoB driver.
    """
    root = ET.fromstring(template)
    patched, unmeasured = [], []

    build = root if root.tag == "Build" else root.find(".//Build")
    if build is not None:
        if overrides.get("level") is not None:
            build.set("level", str(overrides["level"]))
            patched.append("level")
        else:
            unmeasured.append("level")
        if "className" in build.attrib:
            build.set("className", str(overrides.get("class", "")))
            patched.append("class")
        else:
            unmeasured.append("class")
        if "ascendClassName" in build.attrib:
            build.set("ascendClassName", str(overrides.get("ascendancy", "")))
            patched.append("ascendancy")
        else:
            unmeasured.append("ascendancy")

    spec = root.find(".//Tree/Spec")
    if spec is None:
        spec = root.find(".//Spec")
    if spec is not None:
        nodes = [str(node) for node in overrides.get("passive_nodes", [])]
        spec.set("nodes", ",".join(nodes))
        patched.append("passive_nodes")
    else:
        unmeasured.append("passive_nodes")

    # Skills, items and config live in structures that differ between PoB
    # versions; writing them blind would corrupt the document.
    unmeasured.extend(["main_skill", "supports", "items", "config_flags"])

    if hasattr(ET, "indent"):
        ET.indent(root, space="  ")
    return ET.tostring(root, encoding="unicode") + "\n", patched, unmeasured


def validate(overrides, config, tree, item_registry, allow_undeclared_supports):
    """Run every check; returns (checks, summary)."""
    merged = dict(CONFIG_DEFAULTS)
    merged.update(config)
    merged.update(overrides)

    class_name = str(merged.get("class", "")).strip()
    ascendancy = str(merged.get("ascendancy", "")).strip()
    main_skill = str(merged.get("main_skill", "")).strip()
    supports = [str(value).strip() for value in merged.get("supports", []) if str(value).strip()]
    gems = [parse_gem(value) for value in merged.get("gems", [])]
    gem_names = {gem["name"] for gem in gems}
    nodes = [str(value) for value in merged.get("passive_nodes", [])]
    items = [str(value) for value in merged.get("items", [])]
    level = merged.get("level")
    checks = []

    # 1. Class and ascendancy form a real PoB pair.
    checks.append(check(
        "class_known", class_name in CLASSES,
        f"class {class_name!r} is a Path of Exile 1 class",
        expected=sorted(CLASSES), actual=class_name or None))
    checks.append(check(
        "ascendancy_matches_class",
        bool(class_name in CLASSES and ascendancy in CLASSES[class_name]),
        f"ascendancy {ascendancy!r} belongs to class {class_name!r}",
        expected=sorted(CLASSES.get(class_name, [])), actual=ascendancy or None))

    # 2. Main skill and supports are declared and present.
    checks.append(check(
        "main_skill_present", bool(main_skill),
        "a main skill is declared", expected="non-empty", actual=main_skill or None))
    checks.append(check(
        "main_skill_declared", (not gems) or main_skill in gem_names,
        "the main skill appears in the gem list",
        expected=main_skill, actual=sorted(gem_names), measured=bool(gems)))
    missing_supports = [support for support in supports if support not in gem_names]
    checks.append(check(
        "supports_declared", (not missing_supports) or allow_undeclared_supports,
        "every support is declared in the gem list",
        expected=sorted(gem_names), actual=missing_supports,
        measured=bool(gems) and not allow_undeclared_supports))
    checks.append(check(
        "supports_present", bool(supports) or not merged.get("include_supports", True),
        "at least one support is defined", expected=">= 1", actual=len(supports)))

    # 3. Gem levels and quality are usable at the character's level.
    if level is None:
        checks.append(check(
            "gem_levels", True, "gem levels fit the character level",
            expected="character level", actual=None, measured=False))
    else:
        cap = int(merged.get("gem_level_cap", CONFIG_DEFAULTS["gem_level_cap"]))
        over_level = [gem["name"] for gem in gems
                      if gem["level"] is not None and int(gem["level"]) > int(level)]
        over_cap = [gem["name"] for gem in gems
                    if gem["level"] is not None and int(gem["level"]) > cap]
        checks.append(check(
            "gem_levels", not over_level and not over_cap,
            f"every gem level is at or below the character's level {level} and the gem cap {cap}",
            expected={"max_level": min(int(level), cap)},
            actual={"above_character_level": over_level, "above_gem_cap": over_cap}))

    max_quality = int(merged.get("max_gem_quality", CONFIG_DEFAULTS["max_gem_quality"]))
    over_quality = [gem["name"] for gem in gems
                    if gem["quality"] is not None and int(gem["quality"]) > max_quality]
    checks.append(check(
        "gem_quality", not over_quality,
        f"every gem quality is at or below {max_quality}",
        expected=f"<= {max_quality}", actual=over_quality,
        measured=any(gem["quality"] is not None for gem in gems)))

    # 4. Passive count fits the step budget.
    budget = merged.get("max_passives", CONFIG_DEFAULTS["max_passives"])
    checks.append(check(
        "passive_count", len(nodes) <= int(budget),
        f"passive node count fits the step budget {budget}",
        expected=f"<= {budget}", actual=len(nodes)))

    # 5. Passive ids resolve against TreeData when it is available.
    if tree is None:
        checks.append(check(
            "passive_nodes_known", True, "every passive id exists in TreeData",
            expected="TreeData", actual=None, measured=False))
    else:
        known = {str(node.get("id")) for node in tree.get("nodes", []) if isinstance(node, dict)}
        unknown = sorted(set(nodes) - known)
        checks.append(check(
            "passive_nodes_known", not unknown,
            "every passive id exists in TreeData",
            expected=f"{len(known)} known ids", actual=unknown))

    # 6. Item ids resolve against a registry when one is supplied.
    if item_registry is None:
        checks.append(check(
            "items_known", True, "every item id resolves to an item",
            expected="item registry", actual=None, measured=False))
    else:
        unknown_items = sorted(set(items) - set(item_registry))
        checks.append(check(
            "items_known", not unknown_items,
            "every item id resolves to an item",
            expected=f"{len(item_registry)} known items", actual=unknown_items))

    summary = {
        "class": class_name or None,
        "ascendancy": ascendancy or None,
        "main_skill": main_skill or None,
        "supports": supports,
        "gems": [gem["name"] for gem in gems],
        "passive_count": len(nodes),
        "items": len(items),
        "level": level,
        "pool_profile": merged.get("pool_profile", CONFIG_DEFAULTS["pool_profile"]),
    }
    return checks, summary


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=DEFAULT_RUN_DIR,
                        help="directory holding overrides.json (default: runs/<step>)")
    parser.add_argument("--base", default=None,
                        help="base XML template: a PoB build XML or a stub template "
                             "(default: the embedded stub)")
    parser.add_argument("--config", default=None,
                        help="config flags JSON (default: runs/<step>/config.json when present)")
    parser.add_argument("--tree-data", default=None,
                        help="TreeData for passive id validation "
                             "(default: runs/<step>/tree-data.json when present)")
    parser.add_argument("--item-registry", default=None,
                        help="JSON array of known item ids (default: none, items UNMEASURED)")
    parser.add_argument("--allow-undeclared-supports", action="store_true",
                        help="do not require every support to appear in the gems list")
    parser.add_argument("--out-xml", default=None,
                        help="assembled XML path (default: runs/<step>/build.xml)")
    parser.add_argument("--out", default=None,
                        help="validation report path (default: runs/<step>/xml-patch.json)")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})
    overrides_path = os.path.join(run_dir, "overrides.json")
    if not os.path.exists(overrides_path):
        raise SystemExit(f"missing input: {overrides_path}")

    overrides = load_json(overrides_path)
    if not isinstance(overrides, dict):
        raise SystemExit(f"{overrides_path} must contain a JSON object")
    unknown_keys = sorted(set(overrides) - STEP_OVERRIDE_KEYS)
    if unknown_keys:
        raise SystemExit(f"unknown step override keys in {overrides_path}: {unknown_keys}")

    config_path = args.config or os.path.join(run_dir, "config.json")
    config = load_json(config_path) if os.path.exists(config_path) else {}

    tree_path = args.tree_data or os.path.join(run_dir, "tree-data.json")
    tree = load_json(tree_path) if os.path.exists(tree_path) else None

    item_registry = None
    if args.item_registry:
        registry = load_json(args.item_registry)
        item_registry = [str(item) for item in registry] if isinstance(registry, list) else None
        if item_registry is None:
            raise SystemExit(f"{args.item_registry} must contain a JSON array of item ids")

    if args.base:
        with open(args.base, "r", encoding="utf-8") as handle:
            template = handle.read()
        if all(token in template for token in REQUIRED_TOKENS):
            mode = "stub"
        elif is_pob_xml(template):
            mode = "pob"
        else:
            raise SystemExit(f"{args.base} is neither a stub template (missing "
                             f"{sorted(REQUIRED_TOKENS)}) nor a PoB document")
    else:
        template, mode = stub_template(), "stub"

    checks, summary = validate(overrides, config, tree, item_registry,
                               args.allow_undeclared_supports)

    patched, unmeasured_fields = [], []
    if mode == "pob":
        try:
            assembled, patched, unmeasured_fields = patch_pob(template, overrides, config)
        except ET.ParseError as exc:
            assembled = None
            checks.append(check("xml_well_formed", False,
                                "the base template parses as XML", expected="well-formed",
                                actual=str(exc)))
    else:
        assembled = patch_stub(template, overrides, config)

    if assembled is not None:
        try:
            ET.fromstring(assembled)
            well_formed = True
            problem = None
        except ET.ParseError as exc:
            well_formed, problem = False, str(exc)
        checks.append(check("xml_well_formed", well_formed,
                            "the assembled XML parses", expected="well-formed", actual=problem))

    failed = [item for item in checks if item["status"] == "FAILED"]
    unmeasured = [item for item in checks if item["status"] == "UNMEASURED"]

    out_xml = os.path.abspath(args.out_xml) if args.out_xml else os.path.join(run_dir, "build.xml")
    out_report = os.path.abspath(args.out) if args.out else os.path.join(run_dir, "xml-patch.json")

    report = {
        "script": "xml-patch.py",
        "step": args.step,
        "mode": mode,
        "ok": not failed,
        "provisional": bool(unmeasured),
        "checks": checks,
        "failed_checks": failed,
        "unmeasured_checks": unmeasured,
        "summary": summary,
        "patched_fields": patched,
        "unmeasured_fields": unmeasured_fields,
        "outputs": {"xml": out_xml if not failed else None, "report": out_report},
        "provenance": {
            "overrides_file": overrides_path,
            "config_file": config_path if os.path.exists(config_path) else None,
            "tree_file": tree_path if tree is not None else None,
            "base": args.base or "embedded stub template",
        },
    }

    with open(out_report, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    if failed:
        print(f"step {args.step}: rejected by validation ({len(failed)} problem(s), mode {mode})")
        for item in failed:
            print(f"  - {item['id']}: {item['description']} "
                  f"(expected {item['expected']!r}, actual {item['actual']!r})")
        print(f"report -> {out_report}")
        return 2

    with open(out_xml, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(assembled)

    print(f"step {args.step}: assembled {len(checks)} checks, {len(unmeasured)} unmeasured "
          f"(mode {mode}) -> {out_xml}")
    for item in unmeasured:
        print(f"  - {item['id']}: UNMEASURED ({item['description']})")
    print(f"report -> {out_report}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
