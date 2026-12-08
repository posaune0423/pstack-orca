#!/usr/bin/env python3
"""Install pstack, configure models, and prepare Orca bot templates."""

import argparse
import json
from pathlib import Path
import re
import shlex
import subprocess
import sys
import shutil

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build
TARGETS = {"cursor": ".cursor/skills", "claude": ".claude/skills", "codex": ".agents/skills", "gemini": ".gemini/skills"}
ROLES = ("feature, refactoring", "bug-fix", "perf-issue", "hillclimb", "judgment and prose", "arena runners", "arena cross-judge pool", "swarm workers", "interrogate reviewers")
SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,63}\Z")


def emit(value):
    print(json.dumps(value, indent=2, ensure_ascii=False))


def install(args):
    base = Path.home() if args.user else Path(args.project).resolve()
    targets = list(TARGETS) if args.target == "all" else [args.target]
    plans = []
    for target in targets:
        for source in sorted((ROOT / "skills").iterdir()):
            if not (source / "SKILL.md").is_file():
                continue
            destination = base / TARGETS[target] / source.name
            owned = destination.is_symlink() and destination.resolve() == source.resolve()
            if (destination.exists() or destination.is_symlink()) and not owned:
                raise ValueError(f"Refusing to replace an existing skill: {destination}")
            plans.append((source, destination, owned))
    if not args.dry_run:
        for source, destination, owned in plans:
            if not owned:
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.symlink_to(source, target_is_directory=True)
    planned = sum(not owned for _, _, owned in plans)
    emit({"dryRun": args.dry_run, "targets": targets, "skillsPerTarget": len(plans) // len(targets), "planned": planned, "created": 0 if args.dry_run else planned, "package": str(ROOT)})


def inventory(args):
    if args.kind == "collections":
        emit(build.collections_catalog())
    elif args.kind == "bots":
        emit([{"id": p.parent.name, **json.loads(p.read_text())} for p in sorted((ROOT / "bots").glob("*/template.json"))])
    else:
        emit([{"name": p.parent.name, "path": str(p)} for p in sorted((ROOT / "skills").glob("*/SKILL.md"))])


def init_brain(args):
    source = ROOT / "vendor/lauren/brainmaxxing/brain"
    project = Path(args.project).resolve()
    plans = []
    for path in sorted(source.rglob("*")):
        if not path.is_file():
            continue
        destination = project / "brain" / path.relative_to(source)
        if destination.exists() and destination.read_bytes() != path.read_bytes():
            raise ValueError(f"Existing brain content differs: {destination}")
        if not destination.exists():
            plans.append((path, destination))
    if args.apply:
        for path, destination in plans:
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, destination)
    emit({"dryRun": not args.apply, "files": [str(p) for _, p in plans], "hooksInstalled": False, "instructionsReplaced": False})


def setup(args):
    output = Path(args.output).expanduser()
    config = json.loads(output.read_text()) if output.exists() else {"version": 1, "budget": "large", "roles": {role: "inherit-parent" for role in ROLES}}
    if args.role:
        if not args.agent or not args.model or not args.catalog:
            raise ValueError("An explicit role needs --agent, --model and --catalog with detected model IDs")
        catalog = json.loads(Path(args.catalog).read_text())
        if not isinstance(catalog, dict) or not isinstance(catalog.get(args.agent), list):
            raise ValueError("Catalog must map agent IDs to lists of detected model IDs")
        models = {item if isinstance(item, str) else item["id"]: item for item in catalog[args.agent]}
        if args.model not in models:
            raise ValueError(f"Model {args.model!r} was not detected for {args.agent}")
        selection = {"agent": args.agent, "model": args.model}
        if args.effort:
            detected = models[args.model]
            if not isinstance(detected, dict) or args.effort not in detected.get("efforts", []):
                raise ValueError("The catalog does not list that effort for this model")
            selection["effort"] = args.effort
        if args.role in {"arena runners", "arena cross-judge pool", "interrogate reviewers"}:
            previous = config["roles"].get(args.role)
            config["roles"][args.role] = (previous if args.append and isinstance(previous, list) else []) + [selection]
        else:
            config["roles"][args.role] = selection
    if args.budget:
        config["budget"] = args.budget
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(config, indent=2) + "\n")
    emit({"path": str(output), "config": config})


def template_path(name):
    if not SLUG.fullmatch(name):
        raise ValueError("Invalid template slug")
    path = ROOT / "bots" / name
    if not (path / "template.json").is_file():
        raise ValueError(f"Unknown template: {name}")
    return path


def offer(args):
    template = json.loads((template_path(args.template) / "template.json").read_text())
    command = ["orca", "bot", "create", "--offer", "--name", template["name"], "--purpose", template["purpose"], "--agent", args.agent, "--json"]
    if args.on:
        command.extend(["--on", args.on])
    if args.apply:
        subprocess.run(command, check=True)
    else:
        emit({"command": command, "shell": shlex.join(command), "createsImmediately": False, "next": "Run with --apply from an Orca bot chat, accept its Create bot card, then use install-bot with the created bot folder."})


def install_bot(args):
    source = template_path(args.template)
    manifest = json.loads((source / "template.json").read_text())
    selected_skills = set(manifest.get("skills", []))
    if manifest.get("includePstack", True):
        selected_skills.update(p.parent.name for p in (ROOT / "vendor/pstack/skills").glob("*/SKILL.md"))
    missing = [name for name in selected_skills if not (ROOT / "skills" / name / "SKILL.md").is_file()]
    if missing:
        raise ValueError("Template refers to missing skills: " + ", ".join(sorted(missing)))
    destination = Path(args.bot_home).expanduser().resolve()
    if not (destination / "bot.json").is_file():
        raise ValueError("--bot-home must be an existing Orca bot folder containing bot.json; create it through Orca first")
    soul = destination / "SOUL.md"
    replace_soul = soul.exists() and soul.read_bytes() != (source / "SOUL.md").read_bytes()
    preserved_memory = (destination / "MEMORY.md").exists()
    # Only what Orca reads from a home. Automation prompts stay in the package; `automations` passes their text to Orca.
    files = [source / name for name in ("SOUL.md", "MEMORY.md") if (source / name).is_file()]
    for path in files:
        relative = path.relative_to(source)
        target = destination / relative
        if target.exists() and target.read_bytes() != path.read_bytes() and not (relative == Path("SOUL.md") and (args.replace_soul or not args.apply)) and relative != Path("MEMORY.md"):
            raise ValueError(f"Existing bot content differs: {target}. Review and merge it; the installer never overwrites it.")
    skill_targets = []
    for base in ("skills", ".agents/skills", ".claude/skills"):
        for skill in sorted((ROOT / "skills").iterdir()):
            if skill.name not in selected_skills:
                continue
            target = destination / base / skill.name
            if (target.exists() or target.is_symlink()) and not (target.is_symlink() and target.resolve() == skill.resolve()):
                raise ValueError(f"Existing skill differs: {target}")
            skill_targets.append((skill, target))
    if args.apply:
        if replace_soul:
            backup = destination / ".pstack-orca/SOUL.original.md"
            backup.parent.mkdir(parents=True, exist_ok=True)
            with backup.open("xb") as handle:
                handle.write(soul.read_bytes())
        for path in files:
            target = destination / path.relative_to(source)
            if path.name == "MEMORY.md" and target.exists():
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(path.read_bytes())
        for skill, target in skill_targets:
            if not target.is_symlink():
                target.parent.mkdir(parents=True, exist_ok=True)
                target.symlink_to(skill, target_is_directory=True)
    emit({"dryRun": not args.apply, "template": args.template, "botHome": str(destination), "files": [str(p.relative_to(source)) for p in files if p.name != "MEMORY.md" or not preserved_memory], "preservedExistingMemory": preserved_memory, "requiredFlags": ["--replace-soul"] if replace_soul and not args.apply else [], "skillLinks": len(skill_targets), "runtimeOwnedFilesChanged": []})


def automations(args):
    template = json.loads((template_path(args.template) / "template.json").read_text())
    if not args.timezone:
        raise ValueError("Provide an explicit IANA timezone with --timezone")
    from zoneinfo import ZoneInfo
    ZoneInfo(args.timezone)
    plan = []
    for automation in template.get("automations", []):
        if not automation.get("trigger"):
            raise ValueError(f"Automation {automation['name']!r} has no trigger chosen: {automation.get('ownerChooses', 'the owner chooses it')}")
        prompt = (template_path(args.template) / automation["prompt"]).read_text()
        command = ["orca", "automations", "create", "--bot", args.bot, "--name", automation["name"], "--trigger", automation["trigger"], "--timezone", args.timezone, "--prompt", prompt, "--disabled", "--json"]
        plan.append(command)
    if args.apply:
        if not args.receipt:
            raise ValueError("--apply needs --receipt to record automation IDs and prevent duplicates")
        receipt = Path(args.receipt)
        if receipt.exists():
            raise ValueError(f"Receipt already exists: {receipt}. Inspect it and edit existing automations instead of recreating them.")
        receipt.parent.mkdir(parents=True, exist_ok=True)
        with receipt.open("x") as handle:
            for command in plan:
                reply = subprocess.run(command, check=True, capture_output=True, text=True)
                handle.write(json.dumps({"name": command[command.index("--name") + 1], "response": json.loads(reply.stdout)}) + "\n")
                handle.flush()
    emit({"disabled": True, "dryRun": not args.apply, "commands": plan})


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("list", help="List included bots, skills or supplemental collections")
    p.add_argument("--kind", choices=["bots", "skills", "collections"], default="bots")
    p.set_defaults(run=inventory)
    p = sub.add_parser("init-brain", help="Preview or copy the Brainmaxxing starter vault without hooks")
    p.add_argument("--project", default=".")
    p.add_argument("--apply", action="store_true")
    p.set_defaults(run=init_brain)
    p = sub.add_parser("install", help="Link the same skills into native discovery paths")
    p.add_argument("--target", choices=[*TARGETS, "all"], required=True)
    p.add_argument("--project", default=".")
    p.add_argument("--user", action="store_true")
    p.add_argument("--dry-run", action="store_true")
    p.set_defaults(run=install)
    p = sub.add_parser("setup", help="Write portable per-role model configuration")
    p.add_argument("--output", default=".pstack/models.json")
    p.add_argument("--budget", choices=["small", "medium", "large"])
    p.add_argument("--role", choices=ROLES)
    p.add_argument("--agent")
    p.add_argument("--model")
    p.add_argument("--effort")
    p.add_argument("--catalog")
    p.add_argument("--append", action="store_true", help="Append a detected model to an existing panel")
    p.set_defaults(run=setup)
    p = sub.add_parser("offer-bot", help="Prepare an Orca Create bot card")
    p.add_argument("--template", default="dr-eggbot")
    p.add_argument("--agent", default="codex", help="Agent ID returned by orca agent installed")
    p.add_argument("--on")
    p.add_argument("--apply", action="store_true")
    p.set_defaults(run=offer)
    p = sub.add_parser("install-bot", help="Install a reviewed template without replacing existing bot files")
    p.add_argument("--template", default="dr-eggbot")
    p.add_argument("--bot-home", required=True)
    p.add_argument("--replace-soul", action="store_true", help="Back up and replace a reviewed SOUL.md; never replace memory")
    p.add_argument("--apply", action="store_true")
    p.set_defaults(run=install_bot)
    p = sub.add_parser("automations", help="Prepare a template's automations, disabled, with a duplicate-prevention receipt")
    p.add_argument("--template", default="dr-eggbot")
    p.add_argument("--bot", required=True)
    p.add_argument("--timezone", required=True)
    p.add_argument("--receipt")
    p.add_argument("--apply", action="store_true")
    p.set_defaults(run=automations)
    args = parser.parse_args(argv)
    try:
        args.run(args)
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        parser.exit(1, str(error) + "\n")


if __name__ == "__main__":
    main()
