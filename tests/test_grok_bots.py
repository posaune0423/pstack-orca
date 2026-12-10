"""Check the archived downloads offline, including files that the package build never reads."""
import hashlib
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class GrokBotArchiveTests(unittest.TestCase):
    def test_source_inventory_and_stored_bytes_match_the_lock(self):
        sources = json.loads((ROOT / "scripts/grok-bot-sources.json").read_bytes())
        entries = json.loads((ROOT / "vendor/grok-bots.lock.json").read_bytes())
        folder = ROOT / "vendor/grok-bots"
        self.assertCountEqual(
            sources,
            [{k: v for k, v in row.items() if k in ("name", "shareId", "slug")} for row in entries],
        )
        snapshots = {row["name"] + ".json": row["sha256"] for row in entries if "unavailable" not in row}
        self.assertEqual(snapshots, {
            path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in folder.iterdir()
        })
