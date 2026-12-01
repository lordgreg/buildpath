#!/usr/bin/env python3
"""Replay authored reference trees at BuildPath checkpoint settings."""

import argparse
from base64 import urlsafe_b64decode
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET
import zlib


HERE = Path(__file__).resolve().parent


def select_reference(paste, stage):
    code = paste.read_bytes().strip()
    root = ET.fromstring(zlib.decompress(urlsafe_b64decode(code + b"=" * (-len(code) % 4))))
    tree = root.find("Tree")
    title = stage["tree"]
    matches = [
        index for index, spec in enumerate(tree.findall("Spec"), start=1)
        if spec.get("title") == title
    ]
    if len(matches) != 1:
        raise ValueError(f"{paste.name}: expected one spec titled {title!r}, found {len(matches)}")
    tree.set("activeSpec", str(matches[0]))
    if equipment := stage.get("equipment"):
        items = root.find("Items")
        matches = [item for item in items.findall("ItemSet") if item.get("title") == equipment]
        if len(matches) != 1:
            raise ValueError(f"{paste.name}: expected one item set named {equipment!r}")
        items.set("activeItemSet", matches[0].get("id"))
    return root


def command(*args, pob_revision=None):
    env = {**os.environ, "POB_TREE_RECIPE": ""}
    if pob_revision:
        env["BENCHMARK_POB_REVISION"] = pob_revision
    return json.loads(subprocess.check_output([str(arg) for arg in args], text=True, env=env))


def inspect(path, *args, pob_revision=None):
    return command("node", HERE / "inspect-pob.mjs", path, *args, pob_revision=pob_revision)


def case_from_checkpoint(build_id, stage, generated, measurement):
    inputs = {"enemyIsBoss": measurement["config"]["enemyIsBoss"]}
    inputs.update({
        node.get("name"): float(node.get("number"))
        for node in ET.parse(generated).findall("Config/Input")
        if node.get("name") in {"enemyLevel", "enemyEvasion"}
    })
    inputs.update({"conditionEnemyShocked": False, "useFrenzyCharges": False})
    nodes = measurement["tree"]["nodes"]
    return {
        "id": f"{build_id}/{stage['id']}",
        "treeVersion": measurement["tree"]["version"],
        "level": measurement["level"],
        "allocatedNodeCount": len(nodes),
        "allocatedAscendancyNodeCount": sum(node["ascendancy"] for node in nodes),
        "mainSkill": measurement["mainSkill"],
        "skillPart": measurement.get("skillPart"),
        "bandit": "None",
        "pantheonMajorGod": "None",
        "pantheonMinorGod": "None",
        "inputs": inputs,
        "referenceTreeOnly": "equipment" not in stage,
    }


def node_delta(generated, external):
    left = {node["id"]: node for node in generated}
    right = {node["id"]: node for node in external}
    return {
        "generatedOnly": [left[key] for key in sorted(left.keys() - right.keys())],
        "externalOnly": [right[key] for key in sorted(right.keys() - left.keys())],
        "changed": [
            {"generated": left[key], "external": right[key]}
            for key in sorted(left.keys() & right.keys()) if left[key] != right[key]
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("generated_xml_dir", type=Path)
    parser.add_argument("out_dir", type=Path)
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text())
    paste = args.manifest.parent / manifest["paste"] if manifest.get("paste") else None
    paste_hash = sha256(paste.read_bytes()).hexdigest() if paste else None
    build_id = manifest["buildId"]
    args.out_dir.mkdir(parents=True, exist_ok=True)
    report = []
    for stage in manifest["stages"]:
        checkpoint = stage["id"]
        generated = args.generated_xml_dir / f"{build_id}-{checkpoint}.xml"
        if "tree" not in stage and not stage.get("missingReferenceReason"):
            raise ValueError(f"{checkpoint}: missing reference requires a reason")
        baseline = inspect(generated, pob_revision=manifest.get("pobRevision"))
        case = case_from_checkpoint(build_id, stage, generated, baseline)
        case["pobRevision"] = baseline["pobRevision"]
        if "missingReferenceReason" in stage:
            case["missingReferenceReason"] = stage["missingReferenceReason"]
        case_path = args.out_dir / f"{checkpoint}-case.json"
        case_path.write_text(json.dumps(case, indent=2) + "\n")

        reference = None
        args_for_matrix = ["python3", HERE / "benchmark-matrix.py", case_path, generated]
        if "tree" in stage:
            if paste is None:
                raise ValueError(f"{checkpoint}: an authored tree requires an archived paste")
            selected = args.out_dir / f"{checkpoint}-reference-original.xml"
            migrated = args.out_dir / f"{checkpoint}-reference-migrated.xml"
            ET.ElementTree(select_reference(paste, stage)).write(selected, encoding="utf-8", xml_declaration=True)
            reference = inspect(selected, case["treeVersion"], migrated, pob_revision=case["pobRevision"])
            args_for_matrix.append(migrated)
        comparison = command(*args_for_matrix)
        comparison["referenceStage"] = stage
        if reference is not None:
            comparison["referencePasteSha256"] = paste_hash
            comparison["referenceMigration"] = {
                "from": reference["originalTree"]["version"],
                "to": reference["tree"]["version"],
                "nodeDelta": node_delta(reference["originalTree"]["nodes"], reference["tree"]["nodes"]),
            }
            comparison["treeDifference"] = node_delta(baseline["tree"]["nodes"], reference["tree"]["nodes"])
        (args.out_dir / f"{checkpoint}-matrix.json").write_text(json.dumps(comparison, indent=2) + "\n")
        report.append({
            "id": checkpoint, "reference": stage, "generatedLevel": case["level"],
            "generatedNodes": case["allocatedNodeCount"],
            "referenceNodes": len(reference["tree"]["nodes"]) if reference else None,
            "competitiveReason": comparison["competitiveReason"],
            "outcomes": [
                {key: result[key] for key in ("candidate", "status", "reasons")}
                for result in comparison["results"] if result.get("scenario") in (None, "conservative")
            ],
        })
    print(json.dumps({
        "schemaVersion": 1, "competitiveStatus": "NOT_BENCHMARKED",
        "referencePasteSha256": paste_hash, "checkpoints": report,
    }, indent=2))


if __name__ == "__main__":
    main()
