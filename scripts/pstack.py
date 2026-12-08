#!/usr/bin/env python3
"""Install pstack, configure models, and prepare Orca bot templates."""

import argparse
from datetime import date, datetime, timezone
import hashlib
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
# The roles and their defaults come from upstream; the build writes them from vendor/ into this file.
try:
    DEFAULTS = json.loads((ROOT / build.MODEL_DEFAULTS).read_text())
except OSError:
    # Only `setup` needs it; the other commands work before the first build.
    DEFAULTS = None
ROLES = tuple(DEFAULTS["roles"]) if DEFAULTS else ()
PANELS = set(DEFAULTS["panels"]) if DEFAULTS else set()
TARGETS = {"cursor": ".cursor/skills", "claude": ".claude/skills", "codex": ".agents/skills", "gemini": ".gemini/skills"}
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


BUDGETS = {"large": 0, "medium": 1, "small": 2}


def default_roles(budget):
    """Upstream's default per role as this package's selections, with each effort lowered by the budget."""
    def selection(value):
        if value in {"inherit-parent", "auto"}:
            return value
        model, effort = value.split()
        lowered = build.EFFORTS[min(build.EFFORTS.index(effort) + BUDGETS[budget], len(build.EFFORTS) - 1)]
        return {"agent": DEFAULTS["agent"], "model": model, "effort": lowered}
    return {role: [selection(value) for value in values] if role in PANELS else selection(values[0]) for role, values in DEFAULTS["roles"].items()}


def setup(args):
    if DEFAULTS is None:
        raise ValueError(f"{build.MODEL_DEFAULTS} is missing. Run python3 scripts/build.py first.")
    output = Path(args.output).expanduser()
    config = json.loads(output.read_text()) if output.exists() else {"version": 1, "budget": "large", "roles": default_roles("large"), "chosen": []}
    if config.get("budget", "large") not in BUDGETS:
        raise ValueError(f"{output} has the budget {config['budget']!r}; it must be one of {', '.join(BUDGETS)}")
    # Roles the user set. A budget never moves them.
    chosen = set(config.get("chosen", []))
    if args.inherit and (not args.role or args.agent or args.model or args.effort):
        raise ValueError("--inherit goes with --role alone: it runs that role on the parent chat's model")
    if args.role:
        previous = config["roles"].get(args.role)
        if args.inherit:
            selection = "inherit-parent"
        else:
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
        if args.role in PANELS:
            config["roles"][args.role] = (previous if args.append and isinstance(previous, list) else []) + [selection]
        else:
            config["roles"][args.role] = selection
        chosen.add(args.role)
    if args.budget and args.budget != config.get("budget", "large"):
        before, after = default_roles(config.get("budget", "large")), default_roles(args.budget)
        for role, value in after.items():
            # A file from before "chosen" existed: a role that differs from the default was set by the user.
            if role not in chosen and config["roles"].get(role, before[role]) == before[role]:
                config["roles"][role] = value
        config["budget"] = args.budget
    config["chosen"] = sorted(chosen)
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


PSTACK = "<pstack>"
LINK = re.compile(r"\]\(([^)#\s]+)(#[^)\s]*)?\)")
AGENT_SKILL_FOLDERS = (".claude/skills", ".agents/skills", ".cursor/skills", ".gemini/skills")
# Files the operating system or Python leaves in a folder. They are neither copied nor counted as an edit.
JUNK = {".DS_Store", "__pycache__"}


def skill_copy(name):
    """The files of one package skill as they go into a bot home: path inside the skill folder -> bytes.

    A home's skill is a real folder, so a relative link that leaves the skill folder is written as an absolute path into this package.
    """
    folder = (ROOT / "skills" / name).resolve()
    files = {}
    for path in sorted(folder.rglob("*")):
        if not path.is_file() or JUNK & set(path.relative_to(folder).parts):
            continue
        data = path.read_bytes()
        if path.suffix == ".md":
            def absolute(match):
                target = match.group(1)
                if "://" in target or target.startswith(("/", "mailto:")):
                    return match.group(0)
                resolved = (path.parent / target).resolve()
                if resolved == folder or folder in resolved.parents:
                    return match.group(0)
                # Angle brackets keep a path with spaces or parentheses a valid link target.
                return f"](<{resolved}{match.group(2) or ''}>)" if re.search(r"[\s()]", str(resolved)) else f"]({resolved}{match.group(2) or ''})"
            data = LINK.sub(absolute, data.decode()).encode()
        files[path.relative_to(folder)] = data
    return files


def digest(files):
    result = hashlib.sha256()
    for path in sorted(files):
        result.update(str(path).encode() + b"\0" + files[path] + b"\0")
    return result.hexdigest()


def folder_files(folder):
    return {p.relative_to(folder): p.read_bytes() for p in sorted(folder.rglob("*")) if p.is_file() and not JUNK & set(p.relative_to(folder).parts)}


def package_link(path):
    """True for a link that an earlier install-bot made into this package's skills/."""
    return path.is_symlink() and (ROOT / "skills").resolve() in path.resolve().parents


def install_record(record_path):
    """What earlier installs left in this home: a hash per copied skill, and the memory facts they seeded."""
    if not record_path.is_file():
        return {}, set()
    try:
        record = json.loads(record_path.read_text())
        skills, memory = record["skills"], record.get("memory", [])
    except (ValueError, KeyError, TypeError):
        skills, memory = None, None
    if not isinstance(skills, dict) or not isinstance(memory, list):
        raise ValueError(f"{record_path} is not an install record. Move it aside and run again; skills it listed will then count as changed.")
    return skills, set(memory)


FACT = re.compile(r"[-*] (?:\d{4}-\d{2}-\d{2} )?(.*?)(?: · from: .*)?\Z")


def fact_lines(lines):
    """Index and text of each line Orca reads as a fact: a list line outside code fences and HTML comments."""
    found, fenced, commented = [], False, False
    for index, raw in enumerate(lines):
        line = raw.rstrip("\r")
        if line.lstrip().startswith("```"):
            fenced = not fenced
            continue
        commented = commented or "<!--" in line
        match = None if fenced or commented else FACT.match(line)
        if match:
            found.append((index, match.group(1).strip()))
        commented = commented and "-->" not in line
    return found


def merged_memory(existing, seed, today, skip=()):
    """Add the template's facts that the bot's MEMORY.md lacks, in Orca's format: one dated list line each, newest first.

    Returns the new text and how many lines were added. Nothing the bot or Orca wrote is changed or removed, line endings
    included. `skip` holds facts not to add again: ones Orca archived, and ones an earlier install already seeded.
    """
    seed_lines = seed.split("\n")
    seeds = fact_lines(seed_lines)
    if existing is None:
        head = "".join(line + "\n" for line in seed_lines[:seeds[0][0]]) if seeds else seed
        return head + "".join(f"- {today} {fact}\n" for _, fact in seeds), len(seeds)
    lines = existing.split("\n")
    found = fact_lines(lines)
    known = {fact for _, fact in found} | set(skip)
    end = "\r" if "\r\n" in existing else ""
    new = [f"- {today} {fact}{end}" for _, fact in seeds if fact not in known]
    if not new:
        return existing, 0
    if found:
        first = found[0][0]
        return "\n".join(lines[:first] + new + lines[first:]), len(new)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines + [end] * bool(lines) + new) + "\n", len(new)


def install_bot(args):
    source = template_path(args.template)
    manifest = json.loads((source / "template.json").read_text())
    own_skills = sorted(manifest.get("skills", []))
    missing = [name for name in own_skills if not (ROOT / "skills" / name / "SKILL.md").is_file()]
    if missing:
        raise ValueError("Template refers to missing skills: " + ", ".join(missing))
    destination = Path(args.bot_home).expanduser().resolve()
    if not (destination / "bot.json").is_file():
        raise ValueError("--bot-home must be an existing Orca bot folder containing bot.json; create it through Orca first")
    # Only what Orca reads from a home. Automation prompts stay in the package; `automations` passes their text to Orca.
    soul_text = (source / "SOUL.md").read_text().replace(PSTACK, str(ROOT)).encode()
    soul = destination / "SOUL.md"
    replace_soul = soul.exists() and soul.read_bytes() != soul_text
    record_path = destination / ".pstack-orca/install.json"
    recorded, seeded = install_record(record_path)
    memory, archive = destination / "MEMORY.md", destination / "memory/archive.md"
    preserved_memory = memory.exists()
    seed_memory = (source / "MEMORY.md").read_text()
    # A fact Orca moved to the archive, or one the owner had the bot forget after an earlier install, is not added again.
    archived = {fact for _, fact in fact_lines(archive.read_bytes().decode().split("\n"))} if archive.is_file() else set()
    memory_text, added = merged_memory(memory.read_bytes().decode() if preserved_memory else None, seed_memory, date.today().isoformat(), archived | seeded)
    if replace_soul and args.apply and not args.replace_soul:
        raise ValueError(f"Existing bot content differs: {soul}. Review and merge it; the installer never overwrites it.")
    changed_files = ([] if soul.exists() and not replace_soul else ["SOUL.md"]) + (["MEMORY.md"] if added else [])
    # The bot's own skills are real folders under skills/. Orca links them into .claude/skills and .agents/skills itself.
    copies, written = {}, {}
    for name in own_skills:
        target = destination / "skills" / name
        copies[name] = skill_copy(name)
        written[name] = digest(copies[name])
        if package_link(target) or not (target.exists() or target.is_symlink()):
            continue
        if target.is_symlink() or not target.is_dir():
            raise ValueError(f"Existing skill differs: {target}")
        current = digest(folder_files(target))
        if current not in {written[name], recorded.get(name)}:
            raise ValueError(f"Existing skill differs: {target}. It was changed after it was installed, or it is not from this package. Review it; the installer never overwrites it.")
    old_links = [p for base in ("skills", *AGENT_SKILL_FOLDERS) if (destination / base).is_dir() for p in sorted((destination / base).iterdir()) if package_link(p)]
    if args.apply:
        if replace_soul:
            # The first Soul replaced is kept as SOUL.original.md; a later one gets the time it was replaced.
            backup = destination / ".pstack-orca/SOUL.original.md"
            if backup.exists():
                backup = backup.with_name(f"SOUL.replaced-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')}.md")
            backup.parent.mkdir(parents=True, exist_ok=True)
            with backup.open("xb") as handle:
                handle.write(soul.read_bytes())
        soul.write_bytes(soul_text)
        if added:
            memory.write_bytes(memory_text.encode())
        for link in old_links:
            link.unlink()
        for name, content in copies.items():
            target = destination / "skills" / name
            # Write the whole copy beside its place first, so a failed write leaves the installed skill as it was.
            fresh = target.with_name(f".{name}.pstack-new")
            if fresh.exists():
                shutil.rmtree(fresh)
            for path, data in content.items():
                (fresh / path).parent.mkdir(parents=True, exist_ok=True)
                (fresh / path).write_bytes(data)
                shutil.copymode(ROOT / "skills" / name / path, fresh / path)
            if target.is_dir():
                shutil.rmtree(target)
            fresh.rename(target)
        record_path.parent.mkdir(parents=True, exist_ok=True)
        # Skills of a template installed here earlier stay recorded, so a later run can still refresh them.
        record_path.write_text(json.dumps({"template": args.template, "package": str(ROOT), "skills": {**recorded, **written}, "memory": sorted(seeded | {fact for _, fact in fact_lines(seed_memory.split("\n"))})}, indent=2) + "\n")
    emit({"dryRun": not args.apply, "template": args.template, "botHome": str(destination), "files": changed_files,
          "preservedExistingMemory": preserved_memory, "memoryLinesAdded": added, "requiredFlags": ["--replace-soul"] if replace_soul and not args.apply else [],
          "skills": [f"skills/{name}" for name in own_skills], "removedPackageLinks": [str(p.relative_to(destination)) for p in old_links], "runtimeOwnedFilesChanged": []})


PLACEHOLDER = re.compile(r"<[^<>\s]+>")
THREAD_SOURCES = {"slack", "github", "linear"}
# The service `orca bot connectors --offer` takes for a source of events.
OFFER = {"gmail": "google", "calendar": "google"}


def owner_choices(pairs):
    """--choose "<automation name>=trigger:<cron>" or "...=on:<source>.<event> [filters]" -> {name: (kind, value)}."""
    choices = {}
    for pair in pairs or []:
        name, separator, rule = pair.partition("=")
        kind, colon, value = rule.partition(":")
        if not separator or not colon or kind not in {"trigger", "on"} or not value.strip():
            raise ValueError(f"--choose takes '<automation name>=trigger:<cron>' or '<automation name>=on:<source>.<event> ...', not {pair!r}")
        if name.strip() in choices:
            raise ValueError(f"--choose names {name.strip()!r} twice")
        choices[name.strip()] = (kind, value.strip())
    return choices


def automations(args):
    template = json.loads((template_path(args.template) / "template.json").read_text())
    choices = owner_choices(args.choose)
    declared = template.get("automations", [])
    unknown = sorted(set(choices) - {automation["name"] for automation in declared if "ownerChooses" in automation})
    if unknown:
        raise ValueError("--choose names an automation this template does not leave to the owner: " + ", ".join(unknown))
    plan, undecided, sources = [], [], set()
    for automation in declared:
        name = automation["name"]
        kind, value = choices.get(name) or next(((key, automation[key]) for key in ("trigger", "on") if key in automation), (None, None))
        if kind is None:
            # What starts it is the owner's decision; nothing is guessed and nothing is created for it.
            undecided.append({"name": name, "ownerChooses": automation.get("ownerChooses"), "suggest": automation.get("suggest", [])})
            continue
        command = ["orca", "automations", "create", "--bot", args.bot, "--name", name]
        if kind == "trigger":
            if not args.timezone:
                raise ValueError(f"Automation {name!r} runs on a schedule. Provide an explicit IANA timezone with --timezone")
            from zoneinfo import ZoneInfo
            ZoneInfo(args.timezone)
            command += ["--trigger", value, "--timezone", args.timezone]
        else:
            placeholders = [token for token in PLACEHOLDER.findall(" ".join(automation.get("suggest", []))) if token in value]
            if placeholders:
                raise ValueError(f"Automation {name!r}: replace {placeholders[0]} in {value!r} with a real place")
            source = value.split(".", 1)[0]
            sources.add(source)
            command += ["--on", value]
            # Orca answers in the event's thread only for a Slack, GitHub or Linear event.
            if automation.get("resultsTo") and (automation["resultsTo"] != "thread" or source in THREAD_SOURCES):
                command += ["--results-to", automation["resultsTo"]]
        prompt = (template_path(args.template) / automation["prompt"]).read_text()
        plan.append(command + ["--prompt", prompt, "--disabled", "--json"])
    check = ["orca", "automations", "trigger-options", "--bot", args.bot, "--json"] if sources else None
    done = []
    if args.apply:
        if not args.receipt:
            raise ValueError("--apply needs --receipt to record automation IDs and prevent duplicates")
        receipt = Path(args.receipt)
        try:
            done = [json.loads(line)["name"] for line in receipt.read_text().splitlines() if line.strip()] if receipt.exists() else []
        except (ValueError, KeyError, TypeError):
            raise ValueError(f"Receipt {receipt} has a line that is not an automation record. Fix or move the file; nothing was created.")
        todo = [command for command in plan if command[command.index("--name") + 1] not in done]
        if check and any("--on" in command for command in todo):
            # An event reaches a bot only through a connector its owner set up, so ask Orca before creating the rule.
            options = json.loads(subprocess.run(check, check=True, capture_output=True, text=True).stdout)["result"]
            for command in todo:
                if "--on" not in command:
                    continue
                source, _, event = command[command.index("--on") + 1].split()[0].partition(".")
                if event not in options.get("events", {}).get(source, []):
                    raise ValueError(f"Orca has no event {source}.{event}. Run: {shlex.join(check[:-1])}")
                if source not in options.get("connected", []):
                    raise ValueError(f"The bot has no {source} connector yet. From the bot's chat run `orca bot connectors --offer {OFFER.get(source, source)}`, let the owner connect it, then run this again.")
        receipt.parent.mkdir(parents=True, exist_ok=True)
        with receipt.open("a") as handle:
            for command in todo:
                reply = subprocess.run(command, check=True, capture_output=True, text=True)
                handle.write(json.dumps({"name": command[command.index("--name") + 1], "response": json.loads(reply.stdout)}) + "\n")
                handle.flush()
    emit({"disabled": True, "dryRun": not args.apply, "commands": plan, "needsChoice": undecided, "connectorCheck": check, "alreadyRegistered": done})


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
    p.add_argument("--role", choices=ROLES or None)
    p.add_argument("--agent")
    p.add_argument("--model")
    p.add_argument("--effort")
    p.add_argument("--catalog")
    p.add_argument("--append", action="store_true", help="Append a detected model to an existing panel")
    p.add_argument("--inherit", action="store_true", help="Run --role on the parent chat's model")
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
    p.add_argument("--timezone", help="IANA timezone; needed when an automation runs on a schedule")
    p.add_argument("--choose", action="append", metavar="NAME=RULE", help="What starts an automation the template leaves to the owner: 'trigger:<cron>' or 'on:<source>.<event> [filters]'")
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
