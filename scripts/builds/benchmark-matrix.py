#!/usr/bin/env python3
"""Replay a controlled tree/equipment matrix from pre-migrated PoB XML files."""

import argparse
from copy import deepcopy
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET


INSPECT = Path(__file__).with_name("inspect-pob.mjs")


def spec(root):
    tree = root.find("Tree")
    return tree.findall("Spec")[int(tree.get("activeSpec", "1")) - 1]


def replace_section(root, name, section):
    root.remove(root.find(name))
    root.append(deepcopy(section))


def item_set(root):
    items = root.find("Items")
    return items.find(f'ItemSet[@id="{items.get("activeItemSet", "1")}"]')


def hybrid_equipment(generated, external, slots):
    """Keep the generated tree and socketed jewels; replace only named equipment slots."""
    hybrid = deepcopy(generated)
    items = hybrid.find("Items")
    next_id = max(int(item.get("id")) for item in items.findall("Item")) + 1
    for name in slots:
        target = next((slot for slot in item_set(hybrid).findall("Slot") if slot.get("name") == name), None)
        donor = next((slot for slot in item_set(external).findall("Slot") if slot.get("name") == name), None)
        if target is None or donor is None:
            raise ValueError(f"hybrid equipment slot {name!r} must exist in both inputs")
        source_item = external.find(f'Items/Item[@id="{donor.get("itemId")}"]')
        if source_item is None:
            raise ValueError(f"hybrid equipment slot {name!r} has no external item")
        replacement = deepcopy(source_item)
        replacement.set("id", str(next_id))
        items.append(replacement)
        target.set("itemId", str(next_id))
        next_id += 1
    return hybrid


def selected_gems(root):
    skills = root.find("Skills")
    if "activeSkillSet" in skills.attrib:
        skills = skills.find(f'SkillSet[@id="{skills.get("activeSkillSet")}"]')
    return skills


def normalized_build(gem_source, tree_source, gear_source, config, no_flasks):
    root = deepcopy(gem_source)
    tree = deepcopy(spec(tree_source))
    gear_tree = spec(gear_source)
    node_ids = set(tree.get("nodes", "").split(","))
    reasons = []
    for socket in list(tree.findall("Sockets")):
        tree.remove(socket)
    sockets = deepcopy(gear_tree.find("Sockets"))
    if sockets is not None:
        allowed_sockets = config.get("allowedPassiveJewelSockets")
        for socket in sockets.findall("Socket"):
            if allowed_sockets is not None and int(socket.get("nodeId")) not in allowed_sockets:
                sockets.remove(socket)
                continue
            if socket.get("itemId", "0") != "0" and socket.get("nodeId") not in node_ids:
                reasons.append(f"equipment jewel requires unallocated socket {socket.get('nodeId')}")
        tree.append(sockets)
    tree_section = ET.Element("Tree", {"activeSpec": "1"})
    tree_section.append(tree)
    replace_section(root, "Tree", tree_section)
    replace_section(root, "Items", gear_source.find("Items"))

    slots = item_set(root).findall("Slot")
    equipped = {slot.get("name") for slot in slots if slot.get("itemId", "0") != "0"}
    for group in selected_gems(root).findall("Skill"):
        slot = group.get("slot")
        if slot and group.get("enabled") != "false" and slot not in equipped:
            reasons.append(f"enabled gem group requires empty slot {slot}")
    if no_flasks:
        for slot in slots:
            if slot.get("name", "").startswith("Flask "):
                slot.attrib.pop("active", None)

    build = root.find("Build")
    build.set("level", str(config["level"]))
    build.set("characterLevelAutoMode", "false")
    for key in ("bandit", "pantheonMajorGod", "pantheonMinorGod"):
        build.set(key, config[key])
    config_section = ET.Element("Config")
    for name, value in config["inputs"].items():
        if isinstance(value, bool):
            kind, value = "boolean", str(value).lower()
        else:
            kind = "number" if isinstance(value, (int, float)) else "string"
        ET.SubElement(config_section, "Input", {"name": name, kind: str(value)})
    replace_section(root, "Config", config_section)
    return root, reasons


def replay(path, pob_revision):
    env = {**os.environ, "POB_TREE_RECIPE": ""}
    if pob_revision:
        env["BENCHMARK_POB_REVISION"] = pob_revision
    result = subprocess.run(["node", str(INSPECT), str(path)], capture_output=True, text=True, env=env)
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return json.loads(result.stdout)


def replay_incompatibilities(tree, measurement, case, scenario):
    nodes = measurement["tree"]["nodes"]
    expected_ids = {int(node) for node in tree.get("nodes").split(",") if node}
    expected_masteries = {int(node): int(effect) for node, effect in
                         re.findall(r"\{(\d+),(\d+)\}", tree.get("masteryEffects", ""))}
    reasons = []
    if {node["id"] for node in nodes} != expected_ids:
        reasons.append("PoB allocation differs from the requested tree")
    if {node["id"]: node["mastery"] for node in nodes if node.get("mastery")} != expected_masteries:
        reasons.append("PoB masteries differ from the requested tree")
    if len(nodes) != case["allocatedNodeCount"]:
        reasons.append(f"allocated node count {len(nodes)} != {case['allocatedNodeCount']}")
    ascendancy = sum(node["ascendancy"] for node in nodes)
    if ascendancy != case["allocatedAscendancyNodeCount"]:
        reasons.append(f"allocated ascendancy nodes {ascendancy} != {case['allocatedAscendancyNodeCount']}")
    if measurement["level"] != case["level"]:
        reasons.append("PoB character level differs from the case")
    if measurement["mainSkill"] != case["mainSkill"] or measurement.get("skillPart") != case["skillPart"]:
        reasons.append("selected skill or skill part differs")
    for key, value in case["inputs"].items():
        if measurement["config"].get(key) != value:
            reasons.append(f"PoB config {key} differs from the case")
    if scenario == "no-flasks" and measurement["activeFlasks"]:
        reasons.append("PoB left flasks active in the no-flask scenario")
    if any(shortfall["groupEnabled"] for shortfall in measurement["shortfalls"]):
        reasons.append("enabled gems have unmet attributes")
    return reasons


def run(case, generated_path, external_path, hybrid_path):
    generated = ET.parse(generated_path).getroot()
    external = ET.parse(external_path).getroot() if external_path else None
    hybrid = ET.parse(hybrid_path).getroot() if hybrid_path else None
    external_equipment = None if case.get("referenceTreeOnly") else external
    hybrid_slots = case.get("hybridEquipmentSlots", [])
    if hybrid is None and external_equipment is not None and hybrid_slots:
        hybrid = hybrid_equipment(generated, external_equipment, hybrid_slots)
    expected_tree = case["treeVersion"]
    for build in (generated, external, hybrid):
        if build is not None and spec(build).get("treeVersion") != expected_tree:
            raise ValueError(f"all input trees must be migrated to {expected_tree}")
    candidates = [
        ("A", generated, generated), ("B", external, generated),
        ("C", generated, external_equipment), ("D", external, external_equipment),
        ("E", hybrid, hybrid),
    ]
    results = []
    with TemporaryDirectory(prefix="pob-matrix-") as temp:
        for name, tree, gear in candidates:
            if tree is None or gear is None:
                if name == "E":
                    reason = "no hybrid supplied"
                elif external is not None:
                    reason = "no authored equipment set for this selected reference tree"
                else:
                    reason = "no external reference supplied"
                results.append({"candidate": name, "status": "UNMEASURED", "reasons": [reason]})
                continue
            for scenario in ("conservative", "no-flasks"):
                xml, reasons = normalized_build(generated, tree, gear, case, scenario == "no-flasks")
                if reasons:
                    results.append({"candidate": name, "scenario": scenario, "status": "INCOMPATIBLE", "reasons": reasons})
                    continue
                candidate_path = Path(temp) / "candidate.xml"
                ET.ElementTree(xml).write(candidate_path, encoding="utf-8", xml_declaration=True)
                measurement = replay(candidate_path, case.get("pobRevision"))
                reasons = replay_incompatibilities(spec(xml), measurement, case, scenario)
                results.append({
                    "candidate": name, "scenario": scenario,
                    "status": "INCOMPATIBLE" if reasons else "MEASURED",
                    "reasons": reasons, "measurement": measurement,
                    "normalizedXmlSha256": sha256(candidate_path.read_bytes()).hexdigest(),
                })
    measured = {(entry["candidate"], entry["scenario"]) for entry in results
                if entry["status"] == "MEASURED"}
    comparable = [scenario for scenario in ("conservative", "no-flasks")
                  if ("A", scenario) in measured and ("B", scenario) in measured]
    if external is None:
        competitive_reason = case.get("missingReferenceReason", "No external reference supplied for this checkpoint.")
    elif not comparable:
        competitive_reason = "No compatible A/B tree pair under the fixed inputs."
    else:
        competitive_reason = "Matched PoB skill-part proxies do not establish sustained damage or a competitive verdict."
    return {
        "schemaVersion": 1, "case": case,
        "inputSha256": {
            "generated": sha256(generated_path.read_bytes()).hexdigest(),
            "external": sha256(external_path.read_bytes()).hexdigest() if external_path else None,
            "hybrid": sha256(hybrid_path.read_bytes()).hexdigest() if hybrid_path else None,
        },
        "competitiveStatus": "NOT_BENCHMARKED",
        "competitiveReason": competitive_reason,
        "comparableTreeScenarios": comparable,
        "results": results,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case", type=Path)
    parser.add_argument("generated", type=Path)
    parser.add_argument("external", type=Path, nargs="?")
    parser.add_argument("--hybrid", type=Path)
    args = parser.parse_args()
    case = json.loads(args.case.read_text(encoding="utf-8"))
    print(json.dumps(run(case, args.generated, args.external, args.hybrid), indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
