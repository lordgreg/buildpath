import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET


MODULE = Path(__file__).parents[1] / "benchmark-matrix.py"
SPEC = importlib.util.spec_from_file_location("benchmark_matrix", MODULE)
matrix = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(matrix)

CASE = {
    "treeVersion": "3_30", "level": 90, "allocatedNodeCount": 2,
    "allocatedAscendancyNodeCount": 1, "mainSkill": "Repulsion", "skillPart": 2,
    "bandit": "None", "pantheonMajorGod": "None", "pantheonMinorGod": "None",
    "inputs": {"enemyLevel": 83, "conditionEnemyShocked": False},
}
BUILD = """
<PathOfBuilding>
  <Build level="84" characterLevelAutoMode="true"/>
  <Tree activeSpec="1"><Spec nodes="1,2" treeVersion="3_30">
    <Sockets><Socket nodeId="2" itemId="3"/></Sockets>
  </Spec></Tree>
  <Skills><Skill slot="Body Armour"><Gem level="19" quality="0"/></Skill></Skills>
  <Items activeItemSet="1"><ItemSet id="1">
    <Slot name="Body Armour" itemId="1"/>
    <Slot name="Flask 1" itemId="2" active="true"/>
  </ItemSet><Item id="1">Generated Armour</Item><Item id="2">Flask</Item><Item id="3">Jewel</Item></Items>
  <Config><Input name="conditionEnemyShocked" boolean="true"/></Config>
</PathOfBuilding>
"""

MEASUREMENT = {
    "tree": {"nodes": [{"id": 1, "ascendancy": False}, {"id": 2, "ascendancy": True}]},
    "level": 90, "mainSkill": "Repulsion", "skillPart": 2, "shortfalls": [],
    "config": CASE["inputs"], "activeFlasks": [],
}


class BenchmarkMatrixTest(unittest.TestCase):
    def test_normalizes_config_without_changing_gems_or_equipped_items(self):
        source = ET.fromstring(BUILD)
        candidate, reasons = matrix.normalized_build(source, source, source, CASE, True)
        self.assertEqual(reasons, [])
        self.assertEqual(ET.tostring(candidate.find("Skills")), ET.tostring(source.find("Skills")))
        self.assertEqual(candidate.find("Build").get("level"), "90")
        self.assertEqual(candidate.find("Config/Input[@name='conditionEnemyShocked']").get("boolean"), "false")
        self.assertEqual(candidate.find("Config/Input[@name='enemyLevel']").get("number"), "83")
        self.assertEqual(candidate.find("Items/ItemSet/Slot[@name='Flask 1']").attrib,
                         {"name": "Flask 1", "itemId": "2"})
        self.assertEqual(source.find("Items/ItemSet/Slot[@name='Flask 1']").get("active"), "true")

    def test_either_an_unallocated_socket_or_an_empty_gear_slot_is_reported(self):
        gems = ET.fromstring(BUILD)
        tree = ET.fromstring(BUILD.replace('nodes="1,2"', 'nodes="1,4"'))
        gear = ET.fromstring(BUILD.replace('name="Body Armour" itemId="1"', 'name="Body Armour" itemId="0"'))
        _, reasons = matrix.normalized_build(gems, tree, gear, CASE, False)
        self.assertEqual(reasons, [
            "equipment jewel requires unallocated socket 2",
            "enabled gem group requires empty slot Body Armour",
        ])

    def test_explicit_common_socket_set_removes_donor_jewels_from_both_arms(self):
        source = ET.fromstring(BUILD)
        tree = ET.fromstring(BUILD.replace('nodes="1,2"', 'nodes="1,4"'))
        case = {**CASE, "allowedPassiveJewelSockets": []}
        for arm in (source, tree):
            candidate, reasons = matrix.normalized_build(source, arm, source, case, False)
            self.assertEqual(reasons, [])
            self.assertEqual(matrix.spec(candidate).findall("Sockets/Socket"), [])
        self.assertIsNotNone(matrix.spec(source).find("Sockets/Socket"))

    def test_missing_reference_has_explicit_status(self):
        with TemporaryDirectory() as temp:
            path = Path(temp) / "generated.xml"
            path.write_text(BUILD, encoding="utf-8")
            with patch.object(matrix, "replay", return_value=MEASUREMENT) as replay:
                report = matrix.run(CASE, path, None, None)
            self.assertEqual(replay.call_count, 2)
            self.assertEqual(report["competitiveStatus"], "NOT_BENCHMARKED")
            self.assertEqual(report["comparableTreeScenarios"], [])
            self.assertEqual(report["results"][2], {
                "candidate": "B", "status": "UNMEASURED",
                "reasons": ["no external reference supplied"],
            })

    def test_equal_budgets_are_required_for_a_matched_tree_pair(self):
        def replay_fixture(path, _):
            ids = matrix.spec(ET.parse(path).getroot()).get("nodes").split(",")
            return {
                **MEASUREMENT,
                "tree": {"nodes": [{"id": int(id), "ascendancy": id == "2"} for id in ids]},
            }

        with TemporaryDirectory() as temp:
            generated = Path(temp) / "generated.xml"
            external = Path(temp) / "external.xml"
            generated.write_text(BUILD, encoding="utf-8")
            external.write_text(BUILD.replace('nodes="1,2"', 'nodes="1,2,4"'), encoding="utf-8")
            case = {**CASE, "referenceTreeOnly": True}
            with patch.object(matrix, "replay", side_effect=replay_fixture):
                mismatched = matrix.run(case, generated, external, None)
                matched = matrix.run(case, generated, generated, None)

        reference_rows = [entry for entry in mismatched["results"] if entry["candidate"] == "B"]
        self.assertEqual(len(reference_rows), 2)
        for result in reference_rows:
            self.assertEqual(result["status"], "INCOMPATIBLE")
            self.assertEqual(result["reasons"], ["allocated node count 3 != 2"])
        self.assertEqual(mismatched["comparableTreeScenarios"], [])
        self.assertEqual(matched["comparableTreeScenarios"], ["conservative", "no-flasks"])
        self.assertEqual(matched["competitiveStatus"], "NOT_BENCHMARKED")

    def test_rejects_replay_with_wrong_mastery_config_or_active_flask(self):
        requested = matrix.spec(ET.fromstring(BUILD))
        requested.set("masteryEffects", "{2,101}")
        measurement = {**MEASUREMENT, "config": {"enemyLevel": 83}, "activeFlasks": ["Flask 1"]}
        self.assertEqual(matrix.replay_incompatibilities(requested, measurement, CASE, "no-flasks"), [
            "PoB masteries differ from the requested tree",
            "PoB config conditionEnemyShocked differs from the case",
            "PoB left flasks active in the no-flask scenario",
        ])

    def test_hybrid_replaces_only_the_named_item_and_preserves_jewel_ids(self):
        source = ET.fromstring(BUILD)
        reference = ET.fromstring(BUILD.replace("Generated Armour", "Reference Armour"))
        hybrid = matrix.hybrid_equipment(source, reference, ["Body Armour"])
        self.assertEqual(matrix.item_set(hybrid).find("Slot[@name='Body Armour']").get("itemId"), "4")
        self.assertEqual(hybrid.findtext("Items/Item[@id='4']"), "Reference Armour")
        self.assertEqual(hybrid.findtext("Items/Item[@id='3']"), "Jewel")
        self.assertEqual(matrix.spec(hybrid).find("Sockets/Socket").get("itemId"), "3")
        self.assertEqual(matrix.item_set(source).find("Slot[@name='Body Armour']").get("itemId"), "1")
