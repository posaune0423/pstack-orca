import contextlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build
import package
import pstack
import snapshot


def published_paths():
    paths = set()
    for row in package.read_json(ROOT / "vendor/grok-bots.lock.json"):
        bot = package.BotTemplate.load(row["name"])
        paths.update(p.relative_to(ROOT).as_posix() for p in bot.folder.rglob("*") if p.is_file())
        paths.update((bot.skill_folder(name) / "SKILL.md").relative_to(ROOT).as_posix() for name in bot.skills)
    return paths


class CatalogTests(unittest.TestCase):
    def invoke(self, arguments):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            pstack.main(arguments)
        return json.loads(output.getvalue())

    def test_every_collection_skill_has_a_flagged_wrapper_that_links_to_its_original(self):
        catalog = self.invoke(["list", "--kind", "collections"])["collections"]
        self.assertEqual({collection["id"] for collection in catalog}, {"how", "brainmaxxing", "noodle"})
        aliases = []
        for collection in catalog:
            self.assertTrue(collection["skills"], collection["id"])
            for skill in collection["skills"]:
                aliases.append(skill["name"])
                original = ROOT / "vendor/lauren" / collection["id"] / skill["originalPath"]
                wrapper = ROOT / "skills" / skill["name"] / "SKILL.md"
                with self.subTest(alias=skill["name"]):
                    self.assertTrue(original.is_file())
                    link = package.linked_original(wrapper.read_text())
                    self.assertIsNotNone(link)
                    self.assertEqual((wrapper.parent / link).resolve(), original)
                    self.assertIn("disable-model-invocation: true", wrapper.read_text())
        # Two originals that would get one wrapper name: only one of them would be reachable.
        self.assertEqual(len(aliases), len(set(aliases)))
        # The same original name in two collections stays reachable under each collection's prefix, beside upstream's own.
        for alias in ["reflect", "brainmaxxing-reflect", "noodle-reflect", "how", "how-standalone"]:
            self.assertTrue((ROOT / "skills" / alias / "SKILL.md").is_file())

    def test_brain_initialization_is_explicit_and_never_enables_hooks(self):
        with tempfile.TemporaryDirectory() as directory:
            project = Path(directory)
            result = self.invoke(["init-brain", "--project", directory])
            self.assertTrue(result["dryRun"])
            self.assertEqual(list(project.iterdir()), [])
            result = self.invoke(["init-brain", "--project", directory, "--apply"])
            self.assertTrue(list((project / "brain").rglob("*.md")))
            self.assertFalse((project / ".claude").exists())
            again = self.invoke(["init-brain", "--project", directory, "--apply"])
            self.assertEqual(again["files"], [])

    def test_conflicting_brain_content_is_never_replaced(self):
        with tempfile.TemporaryDirectory() as directory:
            project = Path(directory)
            original = next((ROOT / "vendor/lauren/brainmaxxing/brain").rglob("*.md"))
            destination = project / "brain" / original.relative_to(ROOT / "vendor/lauren/brainmaxxing/brain")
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
            self.assertIn("vendor/lauren/brainmaxxing/.agents/skills/meditate/SKILL.md", content)
            self.assertGreater(result["bytes"], 0)
            # A copy install-bot made links to its original by absolute path, in angle brackets when the path has a space.
            original = ROOT / "vendor/pstack/automations/benny/skills/setup-benny/SKILL.md"
            copied = project / "bot home/skills/benny-setup"
            copied.mkdir(parents=True)
            (copied / "SKILL.md").write_text(f"Read the {package.original_link(f'<{original}>')}.\n")
            snapshot.snapshot(project / "bot home/skills", output)
            self.assertIn(f"=== {original} ===", output.read_text())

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

    def test_every_template_declares_existing_skills_and_named_automations(self):
        bots = self.invoke(["list", "--kind", "bots"])
        self.assertIn("dr-eggbot", {bot["id"] for bot in bots})
        for bot in bots:
            with self.subTest(bot=bot["id"]):
                self.assertTrue(bot["source"]["url"].startswith("https://"))
                for skill in bot["skills"]:
                    self.assertTrue((package.BotTemplate.load(bot["id"]).skill_folder(skill) / "SKILL.md").is_file())
                for automation in bot["automations"]:
                    prompt = (ROOT / "bots" / bot["id"] / automation["prompt"]).read_text()
                    # A wake can be self-contained. Any skill it loads must be installed for this bot.
                    named = re.findall(r"`skills/([a-z0-9-]+)/SKILL\.md`", prompt)
                    self.assertTrue(prompt.strip(), automation["name"])
                    self.assertLessEqual(set(named), set(bot["skills"]))
                    self.assertEqual(len({"trigger", "on", "ownerChooses"} & set(automation)), 1)
                    self.assertTrue(automation["name"].strip())

    def test_bot_owned_skills_are_model_invocable_and_human_entry_points_stay_flagged(self):
        flag = "disable-model-invocation: true"
        bots = package.read_json(package.LAUREN_BOTS)["bots"]
        bot_owned = {key.split("/")[1] for key in build.HAND_WRITTEN if key.startswith("skills/") and key.endswith(("/", "/SKILL.md"))}
        wrapped = {s["name"] for bot in bots for s in bot.get("upstreamSkills", [])}
        bot_owned |= {name for bot in self.invoke(["list", "--kind", "bots"]) for name in bot["skills"]} - wrapped
        bot_owned |= set(json.loads((ROOT / "bots/dr-eggbot/template.json").read_text())["skills"])
        automation_skills = {automation["skill"] for bot in bots for automation in bot["automations"]}
        self.assertTrue({"benny-triage-issue-reports", "benny-reproduce-and-fix-issues"} <= automation_skills)
        self.assertNotIn("benny-setup", automation_skills)
        bot_owned |= automation_skills
        self.assertTrue({"design-orca-bot", "make-bot-ui", "automation-healthcheck", "transcript-healthcheck", "samwise-garden"} <= bot_owned)
        folders = {name: template.skill_folder(name) for row in self.invoke(["list", "--kind", "bots"])
                   for template in [package.BotTemplate.load(row["id"])] for name in template.skills}
        for name in sorted(bot_owned):
            with self.subTest(skill=name):
                text = (folders.get(name, ROOT / "skills" / name) / "SKILL.md").read_text()
                self.assertNotIn("disable-model-invocation", text.split("\n---\n", 1)[0])
                self.assertTrue(package.metadata(text, "description", "").strip())
        vendor = [p for p in sorted((ROOT / "vendor/pstack/skills").glob("*/SKILL.md")) if flag in p.read_text()]
        self.assertIn("make-bot-ui", {p.parent.name for p in vendor})
        for source in vendor:
            if source.parent.name in bot_owned:
                continue
            with self.subTest(vendor=source.parent.name):
                self.assertIn(flag, (ROOT / "skills" / source.parent.name / "SKILL.md").read_text())
        self.assertIn(flag, (ROOT / "skills/benny-setup/SKILL.md").read_text())

    def test_bot_install_does_not_load_unrelated_bot_or_code_skills(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            (bot / "bot.json").write_text('{"id":"draft-only"}')
            self.invoke(["install-bot", "--template", "wing", "--bot-home", directory, "--apply"])
            self.assertEqual(list((bot / "skills").glob("*/SKILL.md")), [])
            self.assertFalse((bot / "skills/poteto-mode").exists())
            self.assertFalse((bot / "skills/engineering-lead-chase").exists())

    def test_unspecified_cadence_is_left_to_the_owner_instead_of_guessed(self):
        with tempfile.TemporaryDirectory() as directory, patch("pstack.subprocess.run") as run:
            base = ["automations", "--template", "benny", "--bot", "benny", "--timezone", "Asia/Tokyo"]
            for arguments in (base, base + ["--apply", "--receipt", str(Path(directory) / "receipt.jsonl")]):
                plan = self.invoke(arguments)
                self.assertEqual(plan["commands"], [])
                self.assertEqual([choice["name"] for choice in plan["needsChoice"]], ["Triage issue reports", "Reproduce confirmed bugs"])
            run.assert_not_called()

    def test_owner_chosen_event_rule_is_created_only_when_the_bot_has_that_connector(self):
        def orca(connected):
            def run(command, **_):
                calls.append(command)
                reply = {"result": {"events": {"slack": ["message"], "github": ["pr_merged"]}, "connected": connected}} if "trigger-options" in command else {"id": "created"}
                return subprocess.CompletedProcess(command, 0, stdout=json.dumps(reply))
            return run
        with tempfile.TemporaryDirectory() as directory:
            receipt = Path(directory) / "receipt.jsonl"
            base = ["automations", "--template", "benny", "--bot", "benny", "--choose", "Triage issue reports=on:slack.message in=#bugs"]
            calls = []
            refused = io.StringIO()
            with patch("pstack.subprocess.run", side_effect=orca(["github"])), contextlib.redirect_stderr(refused), self.assertRaises(SystemExit):
                self.invoke(base + ["--apply", "--receipt", str(receipt)])
            self.assertIn("orca bot connectors --offer slack", refused.getvalue())
            self.assertFalse(any("create" in command for command in calls))
            unknown = io.StringIO()
            with patch("pstack.subprocess.run", side_effect=orca(["slack"])), contextlib.redirect_stderr(unknown), self.assertRaises(SystemExit):
                self.invoke(base[:-1] + ["Triage issue reports=on:slack.no_such_event", "--apply", "--receipt", str(receipt)])
            self.assertIn("no event slack.no_such_event", unknown.getvalue())
            self.assertFalse(any("create" in command for command in calls))
            calls = []
            with patch("pstack.subprocess.run", side_effect=orca(["github", "slack"])):
                plan = self.invoke(base + ["--apply", "--receipt", str(receipt)])
            created = [command for command in calls if "create" in command]
            self.assertEqual(len(created), 1)
            self.assertEqual(created[0][created[0].index("--on") + 1], "slack.message in=#bugs")
            self.assertEqual(created[0][created[0].index("--results-to") + 1], "thread")
            self.assertIn("--disabled", created[0])
            self.assertNotIn("--trigger", created[0])
            self.assertEqual([choice["name"] for choice in plan["needsChoice"]], ["Reproduce confirmed bugs"])

    def test_a_choice_with_a_placeholder_an_unknown_name_or_a_schedule_without_zone_is_refused(self):
        base = ["automations", "--template", "benny", "--bot", "benny"]
        for choice in ["Triage issue reports=on:slack.message in=<#channel>", "Unknown=trigger:0 9 * * 1",
                       "Triage issue reports=trigger:0 9 * * 1", "Triage issue reports=daily"]:
            with self.subTest(choice=choice), patch("pstack.subprocess.run") as run:
                with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                    self.invoke(base + ["--choose", choice])
                run.assert_not_called()
        scheduled = self.invoke(base + ["--timezone", "Asia/Tokyo", "--choose", "Triage issue reports=trigger:0 9 * * 1"])
        self.assertNotIn("--results-to", scheduled["commands"][0])

        for bot, expected, title in [("porshe", "0 8 * * 1-5", "Inbox money scan"), ("stank", "0 20 * * *", "Shower reminder")]:
            plan = self.invoke(["automations", "--template", bot, "--bot", bot, "--timezone", "Asia/Tokyo"])
            command = plan["commands"][0]
            self.assertEqual(command[command.index("--trigger") + 1], expected)
            self.assertEqual(command[command.index("--name") + 1], title)
            self.assertIn("--disabled", command)

    def test_bot_facing_text_uses_orca_terms(self):
        # Orca says automation, Soul and skill. See "Orca's terms and names" in docs/harness/orca-bot-layout.md.
        forbidden = re.compile(r"\b(routines?|heartbeats?|cron jobs?|personas?)\b", re.IGNORECASE)
        upstream = {p.parent.name for p in (ROOT / "vendor/pstack/skills").glob("*/SKILL.md")}
        files = [path for path in build.hand_written_files() if path.parts[0] == "skills" and path.suffix == ".md"]
        files = [ROOT / path for path in files]
        files += [p for p in (ROOT / "bots").rglob("*") if p.is_file()]

        for template in sorted((ROOT / "bots").glob("*/template.json")):
            for name in json.loads(template.read_text())["skills"]:
                if name not in upstream:
                    files += [p for p in (ROOT / "skills" / name).rglob("*") if p.is_file()]
        self.assertTrue(files)
        published = published_paths()
        for path in sorted(set(files)):
            relative = str(path.relative_to(ROOT))
            # Published recipe text and names have their own source-to-install fidelity test.
            if relative in published:
                continue
            with self.subTest(file=relative):
                self.assertIsNone(forbidden.search(relative.replace("-", " ").replace("_", " ").replace("/", " ")), relative)
                for number, line in enumerate(path.read_text().splitlines(), 1):
                    self.assertIsNone(forbidden.search(line.replace("wellness routine", "wellness").replace("-", " ").replace("_", " ")), f"{relative}:{number}: {line.strip()[:120]}")

    def test_generated_skills_agents_and_bots_have_no_cursor_or_grok_wording(self):
        # The build rewords upstream through scripts/host-terms.json. A hit here means upstream gained wording the table lacks.
        forbidden = re.compile(r"\bCursor\b|\bGrok\b|\.cursor\b|\.mdc\b|`Task`|\bTask (tool|subagent|call|spawn)|AskQuestion|generalPurpose|cursor-team-kit|\bBugbot\b|cloud[ -]agent|Custom Mode|claude-(opus|fable|sonnet|haiku)-\d|gemini-\d|SendToUser|update_state|cursor\.(sh|com)|/add-plugin")
        # Source code that names GitHub's review bot in identifiers, and the lines that credit where a bot came from.
        allowed_folders = ("skills/poteto-mode/scripts/watch-pr/",)
        allowed_lines = ('"url": "https://',)
        published = published_paths()
        checked = 0
        for folder in ("skills", "agents", "bots", "docs/guide"):
            for path in sorted((ROOT / folder).rglob("*")):
                relative = str(path.relative_to(ROOT))
                if not path.is_file() or relative.startswith(allowed_folders):
                    continue
                try:
                    text = path.read_text()
                    if relative in published:
                        if path.name == "template.json":
                            doc = json.loads(text)
                            del doc["source"]
                            text = json.dumps(doc)
                        elif path.name == "MEMORY.md":
                            continue  # Historical records retain their source terminology.
                        elif path.name == "SKILL.md":
                            _, text = package.split_frontmatter(text)
                    lines = text.splitlines()
                except UnicodeDecodeError:
                    continue
                checked += 1
                self.assertIsNone(re.search(r"cursor|grok", relative, re.IGNORECASE), relative)
                for number, line in enumerate(lines, 1):
                    if any(marker in line for marker in allowed_lines):
                        continue
                    with self.subTest(file=relative, line=number):
                        # Tinkabot builds Cursor plugins; Koala names Cursor as one supported product host.
                        if relative.startswith(("bots/tinkabot/", "bots/koala/",
                                                "skills/wrap-api-as-plugin/", "skills/prove-plugin-local/", "skills/publish-plugin/")):
                            line = re.sub(r"cursor", "product", line, flags=re.I)
                        self.assertIsNone(forbidden.search(line), line.strip()[:160])
        self.assertGreater(checked, 500)


if __name__ == "__main__":
    unittest.main()
