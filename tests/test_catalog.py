import contextlib
import io
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build
import pstack
import snapshot


class CatalogTests(unittest.TestCase):
    def invoke(self, arguments):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            pstack.main(arguments)
        return json.loads(output.getvalue())

    def test_all_source_collections_have_complete_resolvable_workflow_wrappers(self):
        build.validate_vendor()
        catalog = json.loads((ROOT / "catalog/collections.json").read_text())["collections"]
        self.assertEqual({c["id"]: len(c["skills"]) for c in catalog}, {"how": 1, "brainmaxxing": 6, "noodle": 36})
        aliases = []
        for collection in catalog:
            for skill in collection["skills"]:
                aliases.append(skill["name"])
                original = ROOT / "vendor/lauren" / collection["id"] / skill["originalPath"]
                canonical = ROOT / skill["sourcePath"]
                wrapper = ROOT / "skills" / skill["name"] / "SKILL.md"
                with self.subTest(alias=skill["name"]):
                    link = re.search(r"\[complete original workflow\]\(([^)]+)\)", wrapper.read_text())
                    self.assertIsNotNone(link)
                    self.assertEqual((wrapper.parent / link.group(1)).resolve(), canonical)
                    self.assertEqual(canonical.read_bytes(), build.adapt(original.read_text(), canonical.relative_to(ROOT)).encode())
                    self.assertEqual(canonical.stat().st_mode & 0o111, original.stat().st_mode & 0o111)
                    self.assertIn("disable-model-invocation: true", wrapper.read_text())
        self.assertEqual(len(aliases), len(set(aliases)))
        for alias in ["reflect", "brainmaxxing-reflect", "noodle-reflect", "how", "how-standalone"]:
            self.assertTrue((ROOT / "skills" / alias / "SKILL.md").is_file())

    def test_bundled_third_party_notices_are_retained(self):
        for path in [".agents/skills/frontend-design/LICENSE.txt", ".agents/skills/skill-creator/LICENSE.txt", "skills/skill-creator/LICENSE.txt"]:
            self.assertEqual((ROOT / "collections/noodle" / path).read_bytes(), (ROOT / "vendor/lauren/noodle" / path).read_bytes())

    def test_brain_initialization_is_explicit_and_never_enables_hooks(self):
        with tempfile.TemporaryDirectory() as directory:
            project = Path(directory)
            result = self.invoke(["init-brain", "--project", directory])
            self.assertTrue(result["dryRun"])
            self.assertEqual(list(project.iterdir()), [])
            result = self.invoke(["init-brain", "--project", directory, "--apply"])
            self.assertFalse(result["hooksInstalled"])
            self.assertFalse(result["instructionsReplaced"])
            self.assertTrue(list((project / "brain").rglob("*.md")))
            self.assertFalse((project / ".claude").exists())
            again = self.invoke(["init-brain", "--project", directory, "--apply"])
            self.assertEqual(again["files"], [])

    def test_conflicting_brain_content_is_never_replaced(self):
        with tempfile.TemporaryDirectory() as directory:
            project = Path(directory)
            original = next((ROOT / "collections/brainmaxxing/brain").rglob("*.md"))
            destination = project / "brain" / original.relative_to(ROOT / "collections/brainmaxxing/brain")
            destination.parent.mkdir(parents=True)
            destination.write_text("owner notes")
            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                self.invoke(["init-brain", "--project", directory, "--apply"])
            self.assertEqual(destination.read_text(), "owner notes")
            self.assertEqual(len([p for p in project.rglob("*") if p.is_file()]), 1)

    def test_snapshot_resolves_installed_links_and_includes_full_original_workflow(self):
        with tempfile.TemporaryDirectory() as directory:
            project = Path(directory)
            self.invoke(["install", "--target", "codex", "--project", directory])
            output = project / "snapshot.md"
            result = snapshot.snapshot(project / ".agents/skills", output)
            self.assertGreater(result["files"], 130)
            content = output.read_text()
            self.assertIn("### 2. Auditor", content)
            self.assertIn("collections/brainmaxxing/.agents/skills/meditate/SKILL.md", content)
            self.assertGreater(result["bytes"], 0)

    def test_snapshot_refuses_missing_input_and_does_not_follow_outside_links(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            selected, private = root / "selected", root / "private"
            selected.mkdir()
            private.mkdir()
            (private / "private.md").write_text("outside scope")
            (selected / "outside").symlink_to(private, target_is_directory=True)
            (selected / "loop").symlink_to(selected, target_is_directory=True)
            (selected / "allowed.md").write_text("selected content")
            result = snapshot.snapshot(selected, root / "out.md")
            self.assertEqual(result["files"], 1)
            self.assertEqual(result["skippedOutsideScope"], [str(selected.resolve() / "outside")])
            self.assertNotIn("outside scope", (root / "out.md").read_text())
            with self.assertRaises(ValueError):
                snapshot.snapshot(root / "missing", root / "missing.md")

    def test_every_template_declares_existing_skills_and_paused_routines(self):
        bots = self.invoke(["list", "--kind", "bots"])
        self.assertEqual(len(bots), 15)
        self.assertEqual(len(self.invoke(["list", "--kind", "skills"])), 130)
        for bot in bots:
            with self.subTest(bot=bot["id"]):
                self.assertTrue(bot["source"]["url"].startswith("https://"))
                for skill in bot["skills"]:
                    self.assertTrue((ROOT / "skills" / skill / "SKILL.md").is_file())
                for routine in bot["routines"]:
                    self.assertFalse(routine["enabled"])
                    self.assertTrue((ROOT / "bots" / bot["id"] / routine["promptFile"]).is_file())
                    self.assertTrue("cron" in routine or routine.get("schedule") == "requires-user-choice")

    def test_bot_owned_skills_are_model_invocable_and_human_entry_points_stay_flagged(self):
        flag = "disable-model-invocation: true"
        bots = json.loads((ROOT / "catalog/lauren-bots.json").read_text())["bots"]
        bot_owned = {p.parent.name for p in (ROOT / "overlays/skills").glob("*/SKILL.md")}
        bot_owned |= {workflow["name"] for bot in bots for workflow in bot["workflows"]}
        bot_owned |= set(json.loads((ROOT / "overlays/bots/dr-eggbot/template.json").read_text())["skills"])
        routine_skills = {routine["skill"] for bot in bots for routine in bot["routines"]}
        self.assertTrue({"benny-triage-issue-reports", "benny-reproduce-and-fix-issues"} <= routine_skills)
        self.assertNotIn("benny-setup", routine_skills)
        bot_owned |= routine_skills
        self.assertTrue({"design-orca-bot", "make-bot-ui", "routine-healthcheck", "transcript-healthcheck", "samwise-garden"} <= bot_owned)
        for name in sorted(bot_owned):
            with self.subTest(skill=name):
                text = (ROOT / "skills" / name / "SKILL.md").read_text()
                self.assertNotIn("disable-model-invocation", text.split("\n---\n", 1)[0])
                self.assertRegex(build.metadata(text, "description", ""), r"\bUse (when|for|only from)\b")
        vendor = [p for p in sorted((ROOT / "vendor/pstack/skills").glob("*/SKILL.md")) if flag in p.read_text()]
        self.assertIn("make-bot-ui", {p.parent.name for p in vendor})
        for source in vendor:
            if source.parent.name in bot_owned:
                continue
            with self.subTest(vendor=source.parent.name):
                self.assertIn(flag, (ROOT / "skills" / source.parent.name / "SKILL.md").read_text())
        self.assertIn(flag, (ROOT / "skills/benny-setup/SKILL.md").read_text())

    def test_persona_install_does_not_load_unrelated_bot_or_code_skills(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            (bot / "bot.json").write_text('{"id":"draft-only"}')
            self.invoke(["install-bot", "--template", "wing", "--bot-home", directory, "--apply"])
            self.assertEqual({p.name for p in (bot / "skills").iterdir()}, {"wing-draft"})
            self.assertFalse((bot / "skills/poteto-mode").exists())
            self.assertFalse((bot / "skills/engineering-lead-chase").exists())

    def test_unspecified_cadence_is_refused_instead_of_guessed(self):
        with patch("pstack.subprocess.run") as run:
            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                self.invoke(["schedules", "--template", "samwise", "--bot", "samwise", "--timezone", "Asia/Tokyo"])
            run.assert_not_called()
        for bot, expected in [("porshe", "0 8 * * 1-5"), ("stank", "0 20 * * *")]:
            plan = self.invoke(["schedules", "--template", bot, "--bot", bot, "--timezone", "Asia/Tokyo"])
            command = plan["commands"][0]
            self.assertEqual(command[command.index("--trigger") + 1], expected)
            self.assertIn("--disabled", command)

    def test_conflicting_creator_and_unlicensed_example_are_not_redistributed(self):
        research = json.loads((ROOT / "catalog/research.json").read_text())
        self.assertIn("point peddler", [x["name"] for x in research["exclusions"]])
        self.assertFalse((ROOT / "bots/point-peddler").exists())
        self.assertFalse((ROOT / "vendor/lauren/verification-skill-example").exists())


if __name__ == "__main__":
    unittest.main()
