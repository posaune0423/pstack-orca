import contextlib
import dataclasses
import io
import json
import os
from pathlib import Path
import re
import subprocess
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import bot_install
import build
import package
import pstack


class PackageTests(unittest.TestCase):
    def invoke(self, arguments):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            pstack.main(arguments)
        return json.loads(output.getvalue())

    def test_a_vendored_file_the_lock_does_not_list_stops_the_build(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copytree(ROOT / "vendor", root / "vendor", symlinks=True)
            # What Finder or Python leaves in a folder is not a vendored file.
            (root / "vendor/pstack/.DS_Store").write_bytes(b"finder")
            build.validate_vendor(root)
            for added in ["vendor/pstack/skills/added-by-hand.md", "vendor/lauren/how/added-by-hand.md", "vendor/lauren/unlisted-collection/SKILL.md"]:
                with self.subTest(added=added):
                    (root / added).parent.mkdir(exist_ok=True)
                    (root / added).write_text("not from upstream\n")
                    with self.assertRaisesRegex(ValueError, "added-by-hand.md|unlisted-collection"):
                        build.validate_vendor(root)
                    (root / added).unlink()
                    if added.endswith("SKILL.md"):
                        (root / added).parent.rmdir()
            build.validate_vendor(root)

    def test_generated_files_that_are_not_markdown_keep_upstreams_bytes(self):
        # The wording table is for prose. A script or an image with one byte changed is a different program or picture.
        compared = 0
        for folder, generated in build.COPIED.items():
            for source in sorted((build.SOURCE / folder).rglob("*")):
                relative = source.relative_to(build.SOURCE / folder)
                if source.is_file() and source.suffix != ".md" and not build.hand_written_key(Path(generated) / relative):
                    compared += 1
                    with self.subTest(path=str(Path(generated) / relative)):
                        self.assertEqual((ROOT / generated / relative).read_bytes(), source.read_bytes())
        self.assertGreater(compared, 100)

    def test_license_is_upstreams_text(self):
        self.assertEqual((ROOT / "LICENSE").read_bytes(), (build.SOURCE / "LICENSE").read_bytes())

    def test_every_entry_point_links_to_the_runtime_adapter(self):
        entry_points = list((ROOT / "skills").rglob("SKILL.md")) + list((ROOT / "agents").glob("*.md"))
        for path in entry_points:
            with self.subTest(path=path):
                match = re.search(r"\[the runtime adapter\]\(([^)]+)\)", path.read_text())
                self.assertIsNotNone(match)
                self.assertEqual((path.parent / match.group(1)).resolve(), ROOT / "docs/harness/runtime.md")

    @unittest.skipUnless(all(shutil.which(name) for name in ["bash", "git", "jq", "rg"]), "Upstream audit requires bash, git, jq and rg")
    def test_real_worktree_audit_does_not_call_missing_transcript_evidence_safe(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            repo, worktree, tools = root / "repo", root / "feature", root / "bin"
            repo.mkdir()
            tools.mkdir()
            subprocess.run(["git", "init", "-b", "main", str(repo)], check=True, capture_output=True)
            subprocess.run(["git", "-C", str(repo), "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-m", "base"], check=True, capture_output=True)
            subprocess.run(["git", "-C", str(repo), "worktree", "add", "-b", "feature", str(worktree)], check=True, capture_output=True)
            (tools / "gh").write_text("#!/bin/sh\nprintf '[]\\n'\n")
            (tools / "gh").chmod(0o755)
            env = {**os.environ, "PATH": str(tools) + os.pathsep + os.environ["PATH"], "PSTACK_TRANSCRIPTS_DIR": ""}
            # Run as the skill runs it, by path: the hand-written copy must stay executable, and no build step sets its mode.
            result = subprocess.run([str(ROOT / "skills/poteto-mode/scripts/worktree-audit.sh"), "-b", "main", str(repo)], env=env, check=True, capture_output=True, text=True)
            self.assertIn("review-no-chat-history", result.stdout)
            self.assertNotIn("\tsafe\t", result.stdout)

    def test_all_four_hosts_discover_the_same_real_skills_and_reinstall_is_idempotent(self):
        with tempfile.TemporaryDirectory() as directory:
            first = self.invoke(["install", "--target", "all", "--project", directory])
            self.assertGreaterEqual(first["skillsPerTarget"], 63)
            names = {p.name for p in (ROOT / "skills").iterdir() if (p / "SKILL.md").exists()}
            for target in package.SKILL_FOLDERS.values():
                installed = Path(directory) / target
                self.assertEqual({p.name for p in installed.iterdir()}, names)
                for name in names:
                    self.assertEqual((installed / name / "SKILL.md").resolve(), ROOT / "skills" / name / "SKILL.md")
            second = self.invoke(["install", "--target", "all", "--project", directory])
            self.assertEqual(second["created"], 0)

    def test_install_conflict_has_no_partial_writes(self):
        with tempfile.TemporaryDirectory() as directory:
            conflict = Path(directory) / ".gemini/skills/poteto-mode"
            conflict.mkdir(parents=True)
            (conflict / "SKILL.md").write_text("owner's skill")
            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                self.invoke(["install", "--target", "all", "--project", directory])
            self.assertFalse((Path(directory) / ".cursor").exists())
            self.assertEqual((conflict / "SKILL.md").read_text(), "owner's skill")

    def test_install_dry_run_does_not_create_directories(self):
        with tempfile.TemporaryDirectory() as directory:
            result = self.invoke(["install", "--target", "all", "--project", directory, "--dry-run"])
            self.assertEqual(result["created"], 0)
            self.assertGreater(result["planned"], 0)
            self.assertEqual(list(Path(directory).iterdir()), [])

    def test_model_defaults_follow_upstream_and_unknown_models_and_efforts_are_refused(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "models.json"
            result = self.invoke(["setup", "--output", str(output)])
            upstream = build.model_defaults()["roles"]
            self.assertEqual(set(result["config"]["roles"]), set(upstream))
            for role, values in upstream.items():
                chosen = result["config"]["roles"][role]
                written = [value if isinstance(value, str) else f"{value['model']} {value['effort']}" for value in (chosen if isinstance(chosen, list) else [chosen])]
                self.assertEqual(written, values, role)
            catalog = Path(directory) / "catalog.json"
            catalog.write_text(json.dumps({"codex": [{"id": "detected-model", "efforts": ["high"]}]}))
            base = ["setup", "--output", str(output), "--role", "bug-fix", "--agent", "codex", "--catalog", str(catalog)]
            before = output.read_bytes()
            for suffix in [["--model", "invented-model"], ["--model", "detected-model", "--effort", "invented-effort"]]:
                with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                    self.invoke(base + suffix)
                self.assertEqual(output.read_bytes(), before)
            result = self.invoke(base + ["--model", "detected-model", "--effort", "high"])
            self.assertEqual(result["config"]["roles"]["bug-fix"], {"agent": "codex", "model": "detected-model", "effort": "high"})

    def test_budget_lowers_default_efforts_and_leaves_chosen_roles_alone(self):
        ladder = list(build.EFFORTS)
        with tempfile.TemporaryDirectory() as directory:
            output, catalog = Path(directory) / "models.json", Path(directory) / "catalog.json"
            catalog.write_text(json.dumps({"codex": [{"id": "detected-model", "efforts": ["high"]}]}))
            large = self.invoke(["setup", "--output", str(output)])["config"]["roles"]
            self.invoke(["setup", "--output", str(output), "--role", "bug-fix", "--agent", "codex", "--model", "detected-model", "--effort", "high", "--catalog", str(catalog)])
            self.invoke(["setup", "--output", str(output), "--role", "hillclimb", "--inherit"])
            # A choice that happens to equal a default is still the user's, and stays through every budget.
            same = large["perf-issue"]
            catalog.write_text(json.dumps({"codex": [{"id": "detected-model", "efforts": ["high"]}], same["agent"]: [{"id": same["model"], "efforts": [same["effort"]]}]}))
            self.invoke(["setup", "--output", str(output), "--role", "perf-issue", "--agent", same["agent"], "--model", same["model"], "--effort", same["effort"], "--catalog", str(catalog)])
            small = self.invoke(["setup", "--output", str(output), "--budget", "small"])["config"]
            self.assertEqual(small["budget"], "small")
            chosen = {"bug-fix": {"agent": "codex", "model": "detected-model", "effort": "high"}, "hillclimb": "inherit-parent", "perf-issue": same}
            for role, before in large.items():
                after = small["roles"][role]
                if role in chosen:
                    self.assertEqual(after, chosen[role], role)
                    continue
                for was, now in zip(before if isinstance(before, list) else [before], after if isinstance(after, list) else [after]):
                    if isinstance(was, str):
                        self.assertEqual(now, was, role)
                    else:
                        self.assertEqual(now["model"], was["model"], role)
                        self.assertEqual(ladder.index(now["effort"]), min(ladder.index(was["effort"]) + 2, len(ladder) - 1), role)
            back = self.invoke(["setup", "--output", str(output), "--budget", "large"])["config"]["roles"]
            self.assertEqual(back, {**large, **chosen})

    def test_inherit_appends_to_a_panel_and_refuses_a_model_beside_it(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "models.json"
            before = self.invoke(["setup", "--output", str(output)])["config"]["roles"]["arena runners"]
            appended = self.invoke(["setup", "--output", str(output), "--role", "arena runners", "--inherit", "--append"])["config"]["roles"]["arena runners"]
            self.assertEqual(appended, before + ["inherit-parent"])
            saved = output.read_bytes()
            for arguments in (["--inherit"], ["--role", "bug-fix", "--inherit", "--model", "x"]):
                with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                    self.invoke(["setup", "--output", str(output)] + arguments)
            self.assertEqual(output.read_bytes(), saved)

    def test_an_upstream_default_without_a_claude_code_mapping_stops_the_build(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory)
            for path in ["skills/setup-pstack/SKILL.md", "docs/harness/claude-code.md"]:
                (source / path).parent.mkdir(parents=True)
                (source / path).write_text((build.SOURCE / path).read_text())
            skill = source / "skills/setup-pstack/SKILL.md"
            skill.write_text(re.sub(r"(?m)^bug-fix: .*$", "bug-fix: brand-new-model-high", skill.read_text()))
            with self.assertRaisesRegex(ValueError, "bug-fix.*brand-new-model-high"):
                build.model_defaults(source)

    def test_panel_configuration_preserves_distinct_provider_choices(self):
        with tempfile.TemporaryDirectory() as directory:
            output, catalog = Path(directory) / "models.json", Path(directory) / "catalog.json"
            catalog.write_text(json.dumps({"claude": ["detected-claude"], "gemini": ["detected-gemini"]}))
            base = ["setup", "--output", str(output), "--role", "interrogate reviewers", "--catalog", str(catalog)]
            self.invoke(base + ["--agent", "claude", "--model", "detected-claude"])
            result = self.invoke(base + ["--agent", "gemini", "--model", "detected-gemini", "--append"])
            self.assertEqual([x["agent"] for x in result["config"]["roles"]["interrogate reviewers"]], ["claude", "gemini"])

    def test_bot_offer_is_only_a_plan_without_apply(self):
        with patch("pstack.subprocess.run") as run:
            result = self.invoke(["offer-bot", "--agent", "gemini"])
            run.assert_not_called()
            self.assertIn("--offer", result["command"])

    def test_bot_install_preserves_runtime_files_and_memory_and_backs_up_reviewed_soul(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            original = {"bot.json": '{"id":"owner-bot"}', "AGENTS.md": "runtime agents", "CLAUDE.md": "runtime claude", "SOUL.md": "owner soul", "MEMORY.md": "owner memory"}
            for name, content in original.items():
                (bot / name).write_text(content)
            base = ["install-bot", "--bot-home", directory]
            plan = self.invoke(base)
            self.assertEqual(plan["requiredFlags"], ["--replace-soul"])
            self.assertTrue(plan["preservedExistingMemory"])
            self.assertEqual((bot / "MEMORY.md").read_text(), original["MEMORY.md"])
            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                self.invoke(base + ["--apply"])
            self.assertEqual((bot / "SOUL.md").read_text(), original["SOUL.md"])
            self.invoke(base + ["--apply", "--replace-soul"])
            for name in ["bot.json", "AGENTS.md", "CLAUDE.md"]:
                self.assertEqual((bot / name).read_text(), original[name])
            self.assertTrue((bot / "MEMORY.md").read_text().startswith(original["MEMORY.md"]))
            self.assertEqual((bot / ".pstack-orca/SOUL.original.md").read_text(), "owner soul")
            # A Soul the owner changed again is backed up beside the first one, never over it.
            (bot / "SOUL.md").write_text("owner soul, second version")
            self.invoke(base + ["--apply", "--replace-soul"])
            self.assertEqual((bot / ".pstack-orca/SOUL.original.md").read_text(), "owner soul")
            self.assertEqual([p.read_text() for p in (bot / ".pstack-orca").glob("SOUL.replaced-*.md")], ["owner soul, second version"])
            self.assertEqual((bot / "SOUL.md").read_text(), (ROOT / "bots/dr-eggbot/SOUL.md").read_text().replace("<pstack>", str(ROOT)))
            self.invoke(base + ["--apply", "--replace-soul"])
            # Orca links a home's own skills for the agents; the installer leaves those folders alone.
            for unread in ["automations", ".claude", ".agents", ".cursor", ".gemini", "template.json"]:
                self.assertFalse((bot / unread).exists(), unread)

    def test_bot_skills_are_real_folders_whose_links_and_soul_paths_resolve(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            (bot / "bot.json").write_text('{"id":"new-bot"}')
            self.invoke(["install-bot", "--template", "benny", "--bot-home", directory, "--apply"])
            names = json.loads((ROOT / "bots/benny/template.json").read_text())["skills"]
            self.assertEqual({p.name for p in (bot / "skills").iterdir()}, set(names))
            for name in names:
                folder = bot / "skills" / name
                self.assertTrue(folder.is_dir() and not folder.is_symlink(), name)
                # A destination with spaces or parentheses is written in angle brackets.
                links = [bracketed or plain for bracketed, plain in re.findall(r"\]\((?:<([^>]+)>|([^)#\s]+))", (folder / "SKILL.md").read_text())]
                self.assertTrue(links, name)
                for link in links:
                    self.assertTrue((folder / link).exists(), f"{name}: {link}")
            # Every path the Soul names exists: skills relative to the home, package files by absolute path.
            soul = (bot / "SOUL.md").read_text()
            self.assertNotIn("<pstack>", soul)
            paths = re.findall(r"`([^`<]+/SKILL\.md)`", soul)
            self.assertGreater(len(paths), len(names))
            for path in paths:
                self.assertTrue((bot / path).is_file(), path)
            self.assertFalse((bot / "skills/poteto-mode").exists())

    def test_reinstall_updates_untouched_skills_and_refuses_one_the_owner_changed(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            (bot / "bot.json").write_text('{"id":"new-bot"}')
            base = ["install-bot", "--bot-home", directory, "--apply"]
            self.invoke(base)
            skill = bot / "skills/design-orca-bot/SKILL.md"
            installed = skill.read_text()
            self.invoke(base)
            self.assertEqual(skill.read_text(), installed)
            with patch.object(bot_install, "skill_copy", lambda folder: {Path("SKILL.md"): f"new version of {folder.name}".encode()}):
                self.invoke(base)
            self.assertEqual(skill.read_text(), "new version of design-orca-bot")
            self.invoke(base)
            self.assertEqual(skill.read_text(), installed)
            # A file the operating system drops into the folder is not an edit.
            (skill.parent / ".DS_Store").write_bytes(b"finder")
            self.invoke(base)
            # Another template installed into the same home keeps the first one's skills refreshable.
            self.invoke(base + ["--template", "wing", "--replace-soul"])
            self.invoke(base + ["--replace-soul"])
            skill.write_text("the owner's own edit")
            other = bot / "skills/make-bot-ui/SKILL.md"
            other.unlink()
            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                self.invoke(base)
            self.assertEqual(skill.read_text(), "the owner's own edit")
            self.assertFalse(other.exists())

    def test_links_from_an_earlier_install_are_replaced_and_foreign_ones_kept(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            (bot / "bot.json").write_text('{"id":"old-bot"}')
            for base, name in [("skills", "design-orca-bot"), ("skills", "poteto-mode"), (".claude/skills", "design-orca-bot"), (".gemini/skills", "arena")]:
                (bot / base).mkdir(parents=True, exist_ok=True)
                (bot / base / name).symlink_to(ROOT / "skills" / name, target_is_directory=True)
            elsewhere = bot / "elsewhere"
            elsewhere.mkdir()
            (bot / ".claude/skills/owners-own").symlink_to(elsewhere, target_is_directory=True)
            plan = self.invoke(["install-bot", "--bot-home", directory])
            self.assertEqual(len(plan["removedPackageLinks"]), 4)
            self.assertTrue((bot / "skills/poteto-mode").is_symlink())
            self.invoke(["install-bot", "--bot-home", directory, "--apply"])
            self.assertTrue((bot / "skills/design-orca-bot").is_dir())
            for gone in ["skills/poteto-mode", ".claude/skills/design-orca-bot", ".gemini/skills/arena"]:
                self.assertFalse((bot / gone).is_symlink(), gone)
            self.assertFalse((bot / "skills/design-orca-bot").is_symlink())
            self.assertTrue((bot / ".claude/skills/owners-own").is_symlink())

    def test_automation_plan_has_explicit_zone_and_paused_healthchecks(self):
        with patch("pstack.subprocess.run") as run:
            result = self.invoke(["automations", "--bot", "dr-eggbot", "--timezone", "Asia/Tokyo"])
            run.assert_not_called()
            self.assertEqual(len(result["commands"]), 2)
            for command in result["commands"]:
                self.assertIn("--disabled", command)
                self.assertEqual(command[command.index("--timezone") + 1], "Asia/Tokyo")

    def test_new_bot_memory_is_installed_and_reported_as_new(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            (bot / "bot.json").write_text('{"id":"new-bot"}')
            result = self.invoke(["install-bot", "--bot-home", directory, "--apply"])
            self.assertFalse(result["preservedExistingMemory"])
            self.assertIn("MEMORY.md", result["files"])
            memory = (bot / "MEMORY.md").read_text()
            self.assertEqual(len(re.findall(r"(?m)^- \d{4}-\d{2}-\d{2} \S", memory)), 8)

    def test_seed_facts_are_merged_into_existing_memory_once_and_nothing_is_removed(self):
        with tempfile.TemporaryDirectory() as directory:
            bot = Path(directory)
            (bot / "bot.json").write_text('{"id":"lived-in-bot"}')
            existing = ("# Memory\n\nOne line per fact, newest first. Longer notes go in memory/<topic>.md.\n\n"
                        "- 2026-11-30 The owner prefers Japanese · from: chat 12\n"
                        "- 2026-11-02 For non-coding bots, explicit anti-jobs mean they do not perform certain actions; for example, a mentions scout does not post, a drafter does not send, and they remain quiet when there's nothing to say. · from: chat 3\n")
            (bot / "MEMORY.md").write_text(existing)
            base = ["install-bot", "--bot-home", directory, "--apply"]
            result = self.invoke(base)
            self.assertEqual(result["memoryLinesAdded"], 7)
            lines = (bot / "MEMORY.md").read_text().splitlines()
            self.assertRegex(lines[4], r"^- \d{4}-\d{2}-\d{2} Job is designing Grok Bots directly")
            self.assertEqual(lines[11:], existing.splitlines()[4:])
            merged = (bot / "MEMORY.md").read_text()
            self.assertEqual(self.invoke(base)["memoryLinesAdded"], 0)
            self.assertEqual((bot / "MEMORY.md").read_text(), merged)
            # A seeded fact the owner later had the bot forget, or one Orca archived, stays gone.
            (bot / "MEMORY.md").write_text(existing)
            self.assertEqual(self.invoke(base)["memoryLinesAdded"], 0)

    def test_memory_merge_keeps_line_endings_and_inserts_among_real_facts_only(self):
        today = "2026-12-09"
        seed = "# Memory\n\nOne line per fact.\n\n- First seed\n- Second seed\n"
        windows = "# Memory\r\n\r\n- 2026-01-01 Old fact\r\n"
        self.assertEqual(bot_install.merged_memory(windows, seed, today), ("# Memory\r\n\r\n- 2026-12-09 First seed\r\n- 2026-12-09 Second seed\r\n- 2026-01-01 Old fact\r\n", 2))
        fenced = "# Memory\n\n```\n- First seed\n```\n<!--\n- Second seed\n-->\n\n- Real fact\n"
        text, added = bot_install.merged_memory(fenced, seed, today)
        self.assertEqual(added, 2)
        self.assertTrue(text.endswith("-->\n\n- 2026-12-09 First seed\n- 2026-12-09 Second seed\n- Real fact\n"))
        self.assertEqual(bot_install.merged_memory("# Memory\n\nOne line per fact.\n\n", seed, today)[0], "# Memory\n\nOne line per fact.\n\n- 2026-12-09 First seed\n- 2026-12-09 Second seed\n")
        self.assertEqual(bot_install.merged_memory("- Old · from: chat 1", seed, today, skip={"First seed"}), ("- 2026-12-09 Second seed\n- Old · from: chat 1", 1))
        self.assertEqual(bot_install.merged_memory(None, seed, today)[0], "# Memory\n\nOne line per fact.\n\n- 2026-12-09 First seed\n- 2026-12-09 Second seed\n")

    def test_template_souls_have_orcas_shape(self):
        for soul in sorted((ROOT / "bots").glob("*/SOUL.md")):
            with self.subTest(bot=soul.parent.name):
                text = soul.read_text()
                purpose = json.loads((soul.parent / "template.json").read_text())["purpose"]
                # Orca shows the first paragraph that is not a heading as the bot's description.
                paragraphs = [block for block in text.split("\n\n") if not block.startswith("#")]
                self.assertEqual(paragraphs[0].rstrip(), purpose)
                for name in json.loads((soul.parent / "template.json").read_text())["skills"]:
                    self.assertIn(f"`skills/{name}/SKILL.md`", text)

    def test_automation_receipt_prevents_duplicate_creation(self):
        with tempfile.TemporaryDirectory() as directory:
            receipt = Path(directory) / "receipt.jsonl"
            args = ["automations", "--bot", "dr-eggbot", "--timezone", "Asia/Tokyo", "--apply", "--receipt", str(receipt)]
            reply = subprocess.CompletedProcess([], 0, stdout='{"id":"created-id"}')
            with patch("pstack.subprocess.run", return_value=reply) as run:
                self.invoke(args)
                self.assertEqual(run.call_count, 2)
                self.assertEqual(len(receipt.read_text().splitlines()), 2)
                again = self.invoke(args)
                self.assertEqual(run.call_count, 2)
                self.assertEqual(again["alreadyRegistered"], ["transcript-healthcheck", "routine-healthcheck"])
                receipt.write_text('{"name":"Transcript healthcheck"}\n{"name":"Automation healthcheck"}\n')
                self.invoke(args)
                self.assertEqual(run.call_count, 2)

    def test_upstream_change_under_a_hand_written_file_stops_the_build(self):
        # The table records the upstream blob each hand-written file replaces. Here upstream has moved on from it.
        with patch.dict(build.HAND_WRITTEN, {"skills/make-bot-ui/SKILL.md": "0" * 40}), self.assertRaisesRegex(ValueError, r"skills/make-bot-ui/SKILL.md \(recorded 0000"):
            build.hand_written_files()
        # A hand-written folder that upstream now also has a file in: someone must decide which one Orca keeps.
        with patch.dict(build.HAND_WRITTEN, {"skills/poteto-help/": None}), self.assertRaisesRegex(ValueError, r"skills/poteto-help/SKILL.md \(recorded None, upstream has [0-9a-f]{40}"):
            build.hand_written_files()
        # Another build step writing over a hand-written file stops the build instead of replacing the file.
        with patch.dict(build.HAND_WRITTEN, {"skills/samwise-garden/": None}), self.assertRaisesRegex(ValueError, "skills/samwise-garden/SKILL.md is written by"):
            build.outputs()
        # Upstream adding a file inside a hand-written folder stops the build even though no local file has that path,
        # and recording that file's blob as its own entry, as the error says, lets the build go on.
        pstack, *rest = build.load_sources()
        added = dataclasses.replace(pstack, entry={**pstack.entry, "files": pstack.entry["files"] + [{"path": "skills/setup-pstack/references/new.md", "sha": "1" * 40, "mode": "100644"}]})
        with patch.object(build, "load_sources", return_value=[added, *rest]), patch.dict(build.HAND_WRITTEN, {"skills/setup-pstack/": None}):
            with self.assertRaisesRegex(ValueError, r"skills/setup-pstack/references/new.md \(recorded None, upstream has 1111"):
                build.hand_written_files()
            with patch.dict(build.HAND_WRITTEN, {"skills/setup-pstack/references/new.md": "1" * 40}), self.assertRaisesRegex(ValueError, r"references/new.md .listed, but no such file"):
                build.hand_written_files()
        replaced = dataclasses.replace(pstack, entry={**pstack.entry, "files": pstack.entry["files"] + [{"path": "skills/setup-pstack/SKILL.md", "sha": "2" * 40, "mode": "100644"}]})
        with patch.object(build, "load_sources", return_value=[replaced, *rest]), patch.dict(build.HAND_WRITTEN, {"skills/setup-pstack/SKILL.md": "2" * 40}):
            self.assertIn(Path("skills/setup-pstack/SKILL.md"), build.hand_written_files())
        # A listed file that is gone is reported, not skipped.
        with patch.dict(build.HAND_WRITTEN, {"skills/no-such-skill/": None}), self.assertRaisesRegex(ValueError, "skills/no-such-skill/ .listed, but no such file"):
            build.hand_written_files()

    def test_reword_replaces_terms_and_drops_named_blocks(self):
        table = {"terms": [{"find": "`Task` tool", "replace": "subagent tool"}, {"find": r"claude-(opus)-\d+-\d+-(high)", "replace": r"\1 \2", "regex": True}, {"find": "never matches", "replace": "x"}],
                 "dropBlocks": [{"path": "skills/a/SKILL.md", "startsWith": "Only in Cursor"}, {"path": "skills/a/SKILL.md", "startsWith": "- Cursor item"}]}
        text = "Use the `Task` tool on claude-opus-5-5-high.\n\nOnly in Cursor\nsecond line.\n\n- keep\n- Cursor item\n- keep too\n"
        used = set()
        self.assertEqual(build.reword(text, Path("skills/a/SKILL.md"), table, used), "Use the subagent tool on opus high.\n\n- keep\n- keep too\n")
        self.assertEqual(used, {("terms", 0), ("terms", 1), ("dropBlocks", 0), ("dropBlocks", 1)})
        self.assertIn("Only in Cursor", build.reword(text, Path("skills/b/SKILL.md"), table, set()))
        # A list item goes with the lines indented under it; a match inside a paragraph or a code fence is not a block.
        self.assertEqual(build.drop_block("- a\n- Cursor item\n  more of it\n  - child\n- b\n", "- Cursor item"), "- a\n- b\n")
        self.assertIsNone(build.drop_block("First line\nOnly in Cursor here.\n", "Only in Cursor"))
        self.assertIsNone(build.drop_block("```\nOnly in Cursor\n```\n", "Only in Cursor"))

    def test_every_host_term_still_matches_upstream(self):
        # An entry that matches nothing means upstream reworded that passage, and its old Cursor wording may be back.
        self.assertEqual(build.unused_terms(), [], "Update or delete these entries in scripts/host-terms.json")

    def test_top_level_holds_only_listed_entries(self):
        # What a host or GitHub reads from the top level, and the folders loaders and the installer read by path.
        fixed = {"README.md", "LICENSE", ".gitignore", ".github", "AGENTS.md", ".claude-plugin", ".cursor-plugin", "gemini-extension.json", "GEMINI.md"}
        folders = {"skills", "agents", "bots", "docs", "scripts", "tests", "vendor"}
        tracked = subprocess.run(["git", "-C", str(ROOT), "ls-files"], check=True, capture_output=True, text=True).stdout.splitlines()
        self.assertEqual({line.split("/", 1)[0] for line in tracked}, fixed | folders)

    def test_relative_links_in_hand_written_documents_resolve(self):
        documents = [ROOT / "README.md", ROOT / "AGENTS.md", *sorted((ROOT / "docs").glob("*.md")), *sorted((ROOT / "docs/harness").glob("*.md"))]
        for document in documents:
            for match in re.finditer(r"\]\(([^)#\s]+)(#[^)]*)?\)", document.read_text()):
                link = match.group(1)
                if "://" in link or link.startswith("mailto:"):
                    continue
                with self.subTest(document=str(document.relative_to(ROOT)), link=link):
                    self.assertTrue((document.parent / link).exists())

    def test_generated_agents_carry_no_fixed_model(self):
        for agent in (ROOT / "agents").glob("*.md"):
            frontmatter = agent.read_text().split("---", 2)[1]
            self.assertNotRegex(frontmatter, r"(?m)^(model|is_background):")


if __name__ == "__main__":
    unittest.main()
