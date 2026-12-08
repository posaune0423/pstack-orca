#!/usr/bin/env python3
"""Install pstack, configure models, and prepare Orca bot templates."""

# Each subcommand is a function that takes the parsed arguments and returns what to print as JSON. The three larger ones
# live in their own files: model_setup.py (setup), bot_install.py (install-bot) and bot_automations.py (automations).

import argparse
from pathlib import Path
import shlex
import shutil
import subprocess

import bot_automations
import bot_install
import build
import model_setup
from package import ROOT, SKILL_FOLDERS, BotTemplate, json_text, read_json


def install(args):
    base = Path.home() if args.user else Path(args.project).resolve()
    targets = list(SKILL_FOLDERS) if args.target == "all" else [args.target]
    plans = []
    for target in targets:
        for source in sorted((ROOT / "skills").iterdir()):
            if not (source / "SKILL.md").is_file():
                continue
            destination = base / SKILL_FOLDERS[target] / source.name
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
    return {"dryRun": args.dry_run, "targets": targets, "skillsPerTarget": len(plans) // len(targets), "planned": planned, "created": 0 if args.dry_run else planned, "package": str(ROOT)}


def inventory(args):
    if args.kind == "collections":
        return build.collections_catalog()
    if args.kind == "bots":
        return [{"id": p.parent.name, **read_json(p)} for p in sorted((ROOT / "bots").glob("*/template.json"))]
    return [{"name": p.parent.name, "path": str(p)} for p in sorted((ROOT / "skills").glob("*/SKILL.md"))]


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
    return {"dryRun": not args.apply, "files": [str(p) for _, p in plans], "hooksInstalled": False, "instructionsReplaced": False}


def offer(args):
    template = BotTemplate.load(args.template)
    command = ["orca", "bot", "create", "--offer", "--name", template.name, "--purpose", template.purpose, "--agent", args.agent, "--json"]
    if args.on:
        command.extend(["--on", args.on])
    if args.apply:
        # Orca prints the card's JSON itself.
        subprocess.run(command, check=True)
        return None
    return {"command": command, "shell": shlex.join(command), "createsImmediately": False, "next": "Run with --apply from an Orca bot chat, accept its Create bot card, then use install-bot with the created bot folder."}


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
    p.add_argument("--target", choices=[*SKILL_FOLDERS, "all"], required=True)
    p.add_argument("--project", default=".")
    p.add_argument("--user", action="store_true")
    p.add_argument("--dry-run", action="store_true")
    p.set_defaults(run=install)
    p = sub.add_parser("setup", help="Write portable per-role model configuration")
    p.add_argument("--output", default=".pstack/models.json")
    p.add_argument("--budget", choices=["small", "medium", "large"])
    p.add_argument("--role", choices=model_setup.ROLES or None)
    p.add_argument("--agent")
    p.add_argument("--model")
    p.add_argument("--effort")
    p.add_argument("--catalog")
    p.add_argument("--append", action="store_true", help="Append a detected model to an existing panel")
    p.add_argument("--inherit", action="store_true", help="Run --role on the parent chat's model")
    p.set_defaults(run=model_setup.setup)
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
    p.set_defaults(run=bot_install.install_bot)
    p = sub.add_parser("automations", help="Prepare a template's automations, disabled, with a duplicate-prevention receipt")
    p.add_argument("--template", default="dr-eggbot")
    p.add_argument("--bot", required=True)
    p.add_argument("--timezone", help="IANA timezone; needed when an automation runs on a schedule")
    p.add_argument("--choose", action="append", metavar="NAME=RULE", help="What starts an automation the template leaves to the owner: 'trigger:<cron>' or 'on:<source>.<event> [filters]'")
    p.add_argument("--receipt")
    p.add_argument("--apply", action="store_true")
    p.set_defaults(run=bot_automations.automations)
    args = parser.parse_args(argv)
    try:
        result = args.run(args)
        if result is not None:
            print(json_text(result), end="")
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        parser.exit(1, str(error) + "\n")


if __name__ == "__main__":
    main()
