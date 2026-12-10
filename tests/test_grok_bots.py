"""Check the archived downloads offline, including files that the package build never reads."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import sync_grok_bots as archive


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

    def test_removal_retention_and_failed_lock_replacement(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "scripts").mkdir()
            vendor = root / "vendor"
            vendor.mkdir()
            inventory = root / "scripts/grok-bot-sources.json"
            lock = vendor / "grok-bots.lock.json"
            folder = vendor / "grok-bots"
            sources = [{"name": name, "slug": name} for name in ("keep", "remove", "update")]
            inventory.write_text(json.dumps(sources))
            revision = b"old"

            def fetch(source, token):
                if revision == b"new" and source["name"] == "keep":
                    return {**source, "unavailable": "offline"}, None
                return {**source, "sha256": hashlib.sha256(revision).hexdigest()}, revision

            replace = Path.replace

            def fail_lock(path, destination):
                if destination == lock:
                    raise OSError("lock replacement failed")
                return replace(path, destination)

            with patch.object(archive, "cursor_token", return_value=None), patch.object(archive, "fetch", fetch):
                archive.sync(root)
                original_lock = lock.read_bytes()
                revision = b"new"
                inventory.write_text(json.dumps([sources[0], sources[2]]))
                with patch.object(Path, "replace", fail_lock), self.assertRaises(OSError):
                    archive.sync(root)
                self.assertEqual(lock.read_bytes(), original_lock)
                self.assertEqual({p.stem: p.read_bytes() for p in folder.iterdir()},
                                 {"keep": b"old", "remove": b"old", "update": b"old"})
                archive.sync(root)
                self.assertEqual({p.stem: p.read_bytes() for p in folder.iterdir()},
                                 {"keep": b"old", "update": b"new"})
