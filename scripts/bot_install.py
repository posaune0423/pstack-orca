"""`pstack.py install-bot`: put a template's Soul, memory facts and skills into an existing Orca bot folder.

It writes only what Orca reads from a bot's folder, never replaces what the bot or its owner wrote without being told to,
and records what it installed in `.pstack-orca/install.json` so a later run can tell its own copies from edited ones.
"""

from datetime import date, datetime, timezone
import hashlib
from pathlib import Path
import re
import shutil

from package import JUNK, PSTACK, ROOT, SKILL_FOLDERS, BotTemplate, inside, json_text, read_json

LINK = re.compile(r"\]\(([^)#\s]+)(#[^)\s]*)?\)")


def skill_copy(folder):
    """The files of one package skill as they go into a bot home: path inside the skill folder -> bytes.

    A home's skill is a real folder, so a relative link that leaves the skill folder is written as an absolute path into this package.
    """
    folder = folder.resolve()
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
                if inside(resolved, folder):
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
        record = read_json(record_path)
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
    def dated(index):
        line = seed_lines[index][2:]
        return "- " + (line if " · from: " in line or re.match(r"\d{4}-\d{2}-\d{2} ", line) else f"{today} {line}")
    if existing is None:
        head = "".join(line + "\n" for line in seed_lines[:seeds[0][0]]) if seeds else seed
        return head + "".join(dated(index) + "\n" for index, _ in seeds), len(seeds)
    lines = existing.split("\n")
    found = fact_lines(lines)
    known = {fact for _, fact in found} | set(skip)
    end = "\r" if "\r\n" in existing else ""
    new = [dated(index) + end for index, fact in seeds if fact not in known]
    if not new:
        return existing, 0
    if found:
        first = found[0][0]
        return "\n".join(lines[:first] + new + lines[first:]), len(new)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines + [end] * bool(lines) + new) + "\n", len(new)


def back_up_soul(soul, folder):
    """Keep the Soul that is about to be replaced. The first one is SOUL.original.md; a later one gets the time it was replaced."""
    backup = folder / "SOUL.original.md"
    if backup.exists():
        backup = backup.with_name(f"SOUL.replaced-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')}.md")
    backup.parent.mkdir(parents=True, exist_ok=True)
    with backup.open("xb") as handle:
        handle.write(soul.read_bytes())


def replace_skill(target, content, source):
    """Write a skill_copy() as the folder `target`. The whole copy is written beside it first, so a failed write leaves the installed skill as it was."""
    fresh = target.with_name(f".{target.name}.pstack-new")
    if fresh.exists():
        shutil.rmtree(fresh)
    for path, data in content.items():
        (fresh / path).parent.mkdir(parents=True, exist_ok=True)
        (fresh / path).write_bytes(data)
        shutil.copymode(source / path, fresh / path)
    if target.is_dir():
        shutil.rmtree(target)
    fresh.rename(target)


def install_bot(args):
    template = BotTemplate.load(args.template)
    source, own_skills = template.folder, sorted(template.skills)
    folders = {name: template.skill_folder(name) for name in own_skills}
    missing = [name for name, folder in folders.items() if not (folder / "SKILL.md").is_file()]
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
        copies[name] = skill_copy(folders[name])
        written[name] = digest(copies[name])
        if package_link(target) or not (target.exists() or target.is_symlink()):
            continue
        if target.is_symlink() or not target.is_dir():
            raise ValueError(f"Existing skill differs: {target}")
        current = digest(folder_files(target))
        if current not in {written[name], recorded.get(name)}:
            raise ValueError(f"Existing skill differs: {target}. It was changed after it was installed, or it is not from this package. Review it; the installer never overwrites it.")
    old_links = [p for base in ("skills", *SKILL_FOLDERS.values()) if (destination / base).is_dir() for p in sorted((destination / base).iterdir()) if package_link(p)]
    if args.apply:
        if replace_soul:
            back_up_soul(soul, destination / ".pstack-orca")
        soul.write_bytes(soul_text)
        if added:
            memory.write_bytes(memory_text.encode())
        for link in old_links:
            link.unlink()
        for name, content in copies.items():
            replace_skill(destination / "skills" / name, content, folders[name])
        record_path.parent.mkdir(parents=True, exist_ok=True)
        # Skills of a template installed here earlier stay recorded, so a later run can still refresh them.
        record_path.write_text(json_text({"template": args.template, "package": str(ROOT), "skills": {**recorded, **written}, "memory": sorted(seeded | {fact for _, fact in fact_lines(seed_memory.split("\n"))})}), encoding="utf-8")
    return {"dryRun": not args.apply, "template": args.template, "botHome": str(destination), "files": changed_files,
            "preservedExistingMemory": preserved_memory, "memoryLinesAdded": added, "requiredFlags": ["--replace-soul"] if replace_soul and not args.apply else [],
            "skills": [f"skills/{name}" for name in own_skills], "removedPackageLinks": [str(p.relative_to(destination)) for p in old_links]}
