import contextlib
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import sync_upstream
import bot_templates

OK = [sys.executable, "-c", "print('fine')"]
REJECT = "import sys; sys.exit('Patch no longer matches upstream exactly: skills/alpha/SKILL.md')\n"
PASS = [("build", OK, 3), ("tests", OK, 4)]


def git(repo, *arguments):
    command = ["git", "-C", str(repo), "-c", "user.name=Test", "-c", "user.email=test@example.invalid", *arguments]
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout.strip()


def commit(repo, message, files, remove=()):
    for path, content in files.items():
        target = repo / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)
    for path in remove:
        (repo / path).unlink()
    git(repo, "add", "-A")
    git(repo, "commit", "-m", message)
    return git(repo, "rev-parse", "HEAD")


def manifest(version):
    return json.dumps({"name": "pstack", "version": version}) + "\n"


class SyncUpstreamTests(unittest.TestCase):
    """Runs the real sync against local git repositories that stand in for the upstreams."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        # Keep the developer's git configuration (signing, hooks, templates) out of the fixture repositories.
        isolated = patch.dict(os.environ, {"GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"})
        isolated.start()
        self.addCleanup(isolated.stop)
        base = Path(temporary.name).resolve()
        self.root, self.plugins, self.how = base / "package", base / "plugins", base / "how"
        for repo in (self.root, self.plugins, self.how):
            repo.mkdir()
            git(repo, "init", "-b", "main")
        for upstream in (self.plugins, self.how):
            git(upstream, "config", "uploadpack.allowAnySHA1InWant", "true")
            git(upstream, "config", "uploadpack.allowFilter", "true")

        self.first = commit(self.plugins, "first", {
            "pstack/.cursor-plugin/plugin.json": manifest("1.0.0"),
            "pstack/skills/alpha/SKILL.md": "alpha one\n",
            "pstack/skills/alpha/run.sh": "#!/bin/sh\n",
            "pstack/assets/logo.png": "image\n",
            "other/unrelated.md": "outside\n",
        })
        os.chmod(self.plugins / "pstack/skills/alpha/run.sh", 0o755)
        self.first = commit(self.plugins, "make runnable", {})
        commit(self.how, "how first", {"skills/how/SKILL.md": "how\n", "docs/extra.md": "not vendored\n", "README.md": "readme\n"})
        os.symlink("../skills", self.how / "link")
        self.how_first = commit(self.how, "how link", {})

        (self.root / "vendor").mkdir()
        (self.root / "vendor/upstream.lock.json").write_text(json.dumps({
            "repository": str(self.plugins), "commit": "0" * 40, "subdirectory": "pstack", "version": "0.0.0",
            "omitted": [{"path": "assets/logo.png", "reason": "Not needed."}], "files": [],
        }))
        (self.root / "vendor/collections.lock.json").write_text(json.dumps({"schemaVersion": 1, "sources": [{
            "id": "how", "repository": str(self.how), "commit": "0" * 40, "license": "MIT", "omitted": [],
            "include": ["skills/", "link", "README.md"], "files": [],
        }]}))

    def sync(self, sources=("all",), ref=None, checks=PASS):
        return sync_upstream.sync(self.root, list(sources), ref, checks)

    def lock(self, name="upstream.lock.json"):
        return json.loads((self.root / "vendor" / name).read_text())

    def assert_vendor_matches_lock(self, entry, vendor):
        """The same blob-sha comparison build.validate_vendor() applies to the real package."""
        for item in entry["files"]:
            path = self.root / vendor / item["path"]
            data = os.readlink(path).encode() if path.is_symlink() else path.read_bytes()
            self.assertEqual(sync_upstream.blob_sha(data), item["sha"], item["path"])
            self.assertEqual(len(data), item["size"], item["path"])

    def snapshot(self):
        git(self.root, "add", "-A")
        return git(self.root, "write-tree")

    def test_replaces_vendor_and_rewrites_lock_from_the_fetched_tree(self):
        stale = self.root / "vendor/pstack/skills/gone.md"
        stale.parent.mkdir(parents=True)
        stale.write_text("left over\n")
        result, code = self.sync(["pstack"])
        self.assertEqual(code, 0)
        self.assertEqual(result["status"], "ok")
        lock = self.lock()
        self.assertEqual((lock["commit"], lock["version"]), (self.first, "1.0.0"))
        self.assertEqual([item["path"] for item in lock["files"]], [".cursor-plugin/plugin.json", "skills/alpha/SKILL.md", "skills/alpha/run.sh"])
        runnable = lock["files"][2]
        self.assertEqual(runnable, {"path": "skills/alpha/run.sh", "sha": git(self.plugins, "rev-parse", "HEAD:pstack/skills/alpha/run.sh"), "mode": "100755", "size": 10})
        self.assertTrue(os.access(self.root / "vendor/pstack/skills/alpha/run.sh", os.X_OK))
        self.assertFalse(stale.exists())
        self.assertFalse((self.root / "vendor/pstack/assets").exists())
        self.assertEqual(result["sources"][0]["files"]["removed"], ["skills/gone.md"])
        self.assertEqual(lock["omitted"], [{"path": "assets/logo.png", "reason": "Not needed."}])
        self.assert_vendor_matches_lock(lock, "vendor/pstack")

    def test_collection_keeps_only_included_paths_in_include_order_with_symlinks(self):
        self.sync(["how"])
        source = self.lock("collections.lock.json")["sources"][0]
        self.assertEqual(source["commit"], self.how_first)
        self.assertEqual([(item["path"], item["mode"]) for item in source["files"]], [("skills/how/SKILL.md", "100644"), ("link", "120000"), ("README.md", "100644")])
        self.assertEqual(os.readlink(self.root / "vendor/lauren/how/link"), "../skills")
        self.assertFalse((self.root / "vendor/lauren/how/docs").exists())
        self.assert_vendor_matches_lock(source, "vendor/lauren/how")

    def test_benny_source_url_follows_the_synced_commit(self):
        shutil.copytree(ROOT / "vendor/pstack/automations/benny", self.plugins / "pstack/automations/benny")
        for message in ("add Benny", "advance upstream"):
            revision = commit(self.plugins, message, {"pstack/skills/alpha/SKILL.md": message + "\n"})
            _, code = self.sync(["pstack"])
            self.assertEqual(code, 0)
            with patch.object(bot_templates, "ROOT", self.root):
                generated = bot_templates.outputs()
            template = json.loads(generated[Path("bots/benny/template.json")])
            self.assertEqual(template["source"]["url"], f"{self.plugins}/tree/{revision}/pstack/automations/benny")

    def test_same_ref_twice_changes_nothing(self):
        first, _ = self.sync()
        before = self.snapshot()
        second, code = self.sync()
        self.assertEqual(code, 0)
        self.assertEqual(self.snapshot(), before)
        self.assertTrue(first["changed"])
        self.assertFalse(second["changed"])
        for source in second["sources"]:
            self.assertEqual(source["commits"], [])
            self.assertEqual(source["files"], {"added": [], "removed": [], "modified": []})

    def test_hand_edited_vendor_file_is_restored_and_reported(self):
        self.sync(["pstack"])
        edited = self.root / "vendor/pstack/skills/alpha/SKILL.md"
        edited.write_text("edited by hand\n")
        result, code = self.sync(["pstack"])
        self.assertEqual(code, 0)
        self.assertEqual(edited.read_text(), "alpha one\n")
        self.assertTrue(result["changed"])
        self.assertEqual(result["sources"][0]["files"]["modified"], ["skills/alpha/SKILL.md"])

    def test_omitted_folder_rule_and_unused_rule_are_honoured(self):
        lock = self.lock()
        lock["omitted"] = ["assets/", "never/there.md"]
        (self.root / "vendor/upstream.lock.json").write_text(json.dumps(lock))
        result, _ = self.sync(["pstack"])
        self.assertFalse((self.root / "vendor/pstack/assets").exists())
        self.assertEqual(result["sources"][0]["omittedMissingUpstream"], ["never/there.md"])

    def test_update_reports_range_commits_file_changes_and_stale_references(self):
        self.sync(["pstack"])
        (self.root / "README.md").write_text(f"Upstream 1.0.0 at {self.first}\n")
        (self.root / "no:te.md").write_text(f"pinned {self.first}\n")
        git(self.root, "add", "-A")
        second = commit(self.plugins, "second", {
            "pstack/.cursor-plugin/plugin.json": manifest("1.1.0"),
            "pstack/skills/beta/SKILL.md": "beta\n",
            "pstack/skills/alpha/SKILL.md": "alpha two\n",
        }, remove=["pstack/skills/alpha/run.sh"])
        commit(self.plugins, "outside pstack", {"other/unrelated.md": "changed\n"})
        result, code = self.sync(["pstack"])
        self.assertEqual(code, 0)
        source = result["sources"][0]
        self.assertEqual((source["from"], source["to"]), ({"commit": self.first, "version": "1.0.0"}, {"commit": second, "version": "1.1.0"}))
        self.assertEqual([(item["sha"], item["subject"]) for item in source["commits"]], [(second, "second")])
        self.assertEqual({key: source["files"][key] for key in ("added", "removed", "modified")}, {"added": ["skills/beta/SKILL.md"], "removed": ["skills/alpha/run.sh"], "modified": [".cursor-plugin/plugin.json", "skills/alpha/SKILL.md"]})
        self.assertEqual({(item["path"], item["kind"]) for item in result["staleReferences"]}, {("README.md", "commit"), ("README.md", "version"), ("no:te.md", "commit")})

    def test_explicit_ref_pins_that_commit_and_needs_one_source(self):
        commit(self.plugins, "later", {"pstack/skills/alpha/SKILL.md": "alpha later\n"})
        _, code = self.sync(["pstack"], ref=self.first)
        self.assertEqual(code, 0)
        self.assertEqual(self.lock()["commit"], self.first)
        self.assertEqual((self.root / "vendor/pstack/skills/alpha/SKILL.md").read_text(), "alpha one\n")
        with self.assertRaises(sync_upstream.SyncError):
            self.sync(["all"], ref=self.first)

    def test_build_rejecting_the_new_upstream_exits_3_with_its_message(self):
        """Uses the default checks, so scripts/build.py in the package root decides the outcome."""
        (self.root / "scripts").mkdir()
        (self.root / "scripts/build.py").write_text(REJECT)
        commit(self.plugins, "reword", {"pstack/skills/alpha/SKILL.md": "renamed\n"})
        result, code = self.sync(["pstack"], checks=None)
        self.assertEqual(code, 3)
        self.assertEqual((result["status"], result["exitCode"]), ("upstream-mismatch", 3))
        self.assertEqual(result["mismatches"], [{"check": "build", "message": "Patch no longer matches upstream exactly: skills/alpha/SKILL.md"}])
        self.assertEqual([(check["name"], check["status"]) for check in result["checks"]], [("build", "failed"), ("build-check", "skipped"), ("tests", "skipped")])
        self.assertEqual((self.root / "vendor/pstack/skills/alpha/SKILL.md").read_text(), "renamed\n")
        self.assertEqual(self.lock()["commit"], git(self.plugins, "rev-parse", "HEAD"))

    def test_failing_tests_exit_4_without_mismatches(self):
        failing = [sys.executable, "-c", "import sys; print('boom'); sys.exit(1)"]
        result, code = self.sync(["pstack"], checks=[("build", OK, 3), ("tests", failing, 4)])
        self.assertEqual(code, 4)
        self.assertEqual(result["status"], "tests-failed")
        self.assertEqual(result["mismatches"], [])
        self.assertEqual([check["status"] for check in result["checks"]], ["passed", "failed"])
        self.assertIn("boom", result["checks"][1]["output"])

    def test_failure_after_the_swap_names_what_was_applied_and_keeps_locks_in_step(self):
        with patch.object(sync_upstream, "run_checks", side_effect=RuntimeError("disk full")):
            with self.assertRaises(sync_upstream.SyncError) as raised:
                self.sync()
        self.assertEqual(raised.exception.applied, ["pstack", "how"])
        self.assertEqual(self.lock()["commit"], self.first)
        self.assert_vendor_matches_lock(self.lock(), "vendor/pstack")

    def test_command_line_errors_print_json_and_exit_1(self):
        for arguments in ([], ["--source", "all", "--bogus"]):
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                code = sync_upstream.main(arguments)
            report = json.loads(output.getvalue())
            self.assertEqual((code, report["status"], report["applied"]), (1, "error", []))

    def test_failed_fetch_leaves_vendor_and_locks_untouched(self):
        self.sync()
        before = self.snapshot()
        with self.assertRaises(sync_upstream.SyncError):
            self.sync(["how"], ref="f" * 40)
        with self.assertRaises(sync_upstream.SyncError):
            self.sync(["missing"])
        self.assertEqual(self.snapshot(), before)


if __name__ == "__main__":
    unittest.main()
