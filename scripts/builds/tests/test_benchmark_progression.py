from base64 import urlsafe_b64encode
import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import zlib


MODULE = Path(__file__).parents[1] / "benchmark-progression.py"
SPEC = importlib.util.spec_from_file_location("benchmark_progression", MODULE)
progression = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(progression)

BUILD = b"""
<PathOfBuilding>
  <Tree activeSpec="2"><Spec title="Campaign"/><Spec title="Maps"/></Tree>
  <Items activeItemSet="8"><ItemSet id="5" title="Campaign"/><ItemSet id="8" title="Maps"/></Items>
</PathOfBuilding>
"""


class BenchmarkProgressionTest(unittest.TestCase):
    def test_selects_authored_slots_without_inventing_a_new_tree(self):
        with TemporaryDirectory() as temp:
            path = Path(temp) / "build.pob"
            path.write_bytes(urlsafe_b64encode(zlib.compress(BUILD)).rstrip(b"="))
            root = progression.select_reference(path, {"tree": "Campaign", "equipment": "Campaign"})
            self.assertEqual(root.find("Tree").get("activeSpec"), "1")
            self.assertEqual(root.find("Items").get("activeItemSet"), "5")
            self.assertEqual(len(root.findall("Tree/Spec")), 2)
            with self.assertRaisesRegex(ValueError, "expected one spec"):
                progression.select_reference(path, {"tree": "Imaginary"})

    def test_distinguishes_changed_mastery_from_added_node(self):
        generated = [{"id": 1, "mastery": 17}, {"id": 2}]
        external = [{"id": 1, "mastery": 23}, {"id": 3}]
        self.assertEqual(progression.node_delta(generated, external), {
            "generatedOnly": [{"id": 2}],
            "externalOnly": [{"id": 3}],
            "changed": [{"generated": generated[0], "external": external[0]}],
        })
