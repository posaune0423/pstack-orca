"""What this package is made of: where things live, the shapes the scripts read from disk, and the file helpers they share.

Every other script imports from here. Nothing in this file writes into the repository.
"""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import os
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
# Upstream pstack, byte for byte. Only sync_upstream.py changes it.
SOURCE = ROOT / "vendor/pstack"
# The bot summaries bot_templates.py turns into bots/<id>/, with every bot's purpose in Japanese for the README.
LAUREN_BOTS = ROOT / "scripts/lauren-bots.json"
LOCKS = ("vendor/upstream.lock.json", "vendor/collections.lock.json")
# Where each host looks for skills, inside a project or a home folder.
SKILL_FOLDERS = {"cursor": ".cursor/skills", "claude": ".claude/skills", "codex": ".agents/skills", "gemini": ".gemini/skills"}
# install-bot writes the package's absolute path in place of this.
PSTACK = "<pstack>"
SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,63}\Z")
FLAG = "disable-model-invocation: true"
# What the operating system or Python leaves in a folder. Never part of a skill or of a vendored source.
JUNK = {".DS_Store", "__pycache__"}


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def json_text(document):
    """The one way this package writes JSON: two-space indent, non-ASCII kept, a final newline."""
    return json.dumps(document, indent=2, ensure_ascii=False) + "\n"


def blob_sha(data):
    """The hash Git gives a file with these bytes, which is what the lock files record."""
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def tracked_bytes(path):
    """What Git stores for a path: a link's target, or a file's content."""
    return os.readlink(path).encode() if path.is_symlink() else path.read_bytes()


def inside(path, folder):
    return path == folder or folder in path.parents


# --- Frontmatter --------------------------------------------------------------------------------------------------


def split_frontmatter(text, path=""):
    """(frontmatter lines without the fences, body), or (None, text) when the text has no frontmatter."""
    if not text.startswith("---\n"):
        return None, text
    front, fence, body = text[4:].partition("\n---\n")
    if not fence:
        raise ValueError(f"Invalid frontmatter: {path}")
    return front, body


def join_frontmatter(front, body):
    return f"---\n{front}\n---\n{body}"


def metadata(text, key, fallback):
    """One frontmatter value as text: plain, quoted, or a folded or literal block. Text without frontmatter gives the fallback."""
    lines = text[4:].split("\n---\n", 1)[0].splitlines() if text.startswith("---\n") else []
    for index, line in enumerate(lines):
        if not line.startswith(key + ":"):
            continue
        value = line.split(":", 1)[1].strip()
        if value in {">", ">-", "|", "|-"}:
            continuation = []
            for following in lines[index + 1:]:
                if following and not following[0].isspace():
                    break
                continuation.append(following.strip())
            return " ".join(continuation)
        if value.startswith('"'):
            try:
                return json.loads(value)
            except ValueError:
                pass
        return value.strip("'\"") or fallback
    return fallback


def skill_head(name, description, flagged=False):
    """The frontmatter of a skill this package writes. A flagged skill is one only a person starts, by typing /name."""
    front = f"name: {name}\ndescription: {json.dumps(description, ensure_ascii=False)}" + (f"\n{FLAG}" if flagged else "")
    return join_frontmatter(front, "\n")


def original_link(target):
    """How a wrapper skill names the workflow it stands for. snapshot.py follows this link to include the original."""
    return f"[complete original workflow]({target})"


def linked_original(text):
    """The target of original_link() in a wrapper skill's text, or None. install-bot may have put it in angle brackets."""
    match = re.search(r"\[complete original workflow\]\((?:<([^>]+)>|([^)]+))\)", text)
    return (match.group(1) or match.group(2)) if match else None


# --- Vendored sources ---------------------------------------------------------------------------------------------


@dataclass
class Source:
    """One vendored upstream: its entry in a lock file and the folder its files are in."""

    name: str  # what --source takes: pstack, how, brainmaxxing, noodle
    entry: dict  # repository, commit, files, ...; sync_upstream.py rewrites it in place
    folder: Path  # relative to the package root
    lock: str  # the lock file, relative to the package root
    document: dict  # that whole file; `entry` is this document or one of its sources


def load_sources(root=ROOT):
    """Every vendored source, pstack first, then the collections in the order their lock lists them."""
    upstream, collections = (read_json(root / lock) for lock in LOCKS)
    sources = [Source("pstack", upstream, Path("vendor/pstack"), LOCKS[0], upstream)]
    return sources + [Source(entry["id"], entry, Path("vendor/lauren") / entry["id"], LOCKS[1], collections) for entry in collections["sources"]]


# --- Bot templates ------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Automation:
    """One automation a template declares. Exactly one of trigger, on and owner_chooses is set."""

    name: str  # the title on the automation's card in Orca, and the duplicate check
    prompt: str  # the prompt file, relative to the template folder
    trigger: str | None = None  # a cron expression
    on: str | None = None  # an event rule: "<source>.<event> [filters]"
    owner_chooses: str | None = None  # what the owner has to decide before it can be registered
    suggest: tuple = ()  # examples for that decision, in --choose form
    results_to: str | None = None

    @classmethod
    def from_json(cls, document, where):
        try:
            automation = cls(document["name"], document["prompt"], document.get("trigger"), document.get("on"), document.get("ownerChooses"),
                             tuple(document.get("suggest", ())), document.get("resultsTo"))
        except (KeyError, TypeError, AttributeError) as error:
            raise ValueError(f"{where}: not an automation with a name and a prompt ({error!r})")
        if sum(value is not None for value in (automation.trigger, automation.on, automation.owner_chooses)) != 1:
            raise ValueError(f"{where}: automation {automation.name!r} needs exactly one of trigger, on and ownerChooses")
        return automation

    def to_json(self):
        optional = {"trigger": self.trigger, "on": self.on, "ownerChooses": self.owner_chooses, "suggest": list(self.suggest) or None, "resultsTo": self.results_to}
        return {"name": self.name, "prompt": self.prompt, **{key: value for key, value in optional.items() if value is not None}}

    @property
    def start(self):
        """("trigger", cron) or ("on", rule); None while that is the owner's decision."""
        if self.trigger is not None:
            return "trigger", self.trigger
        return ("on", self.on) if self.on is not None else None


@dataclass(frozen=True)
class BotTemplate:
    """bots/<id>/template.json, the one description of a template that the installer commands read."""

    id: str
    name: str
    purpose: str
    source: dict  # where the bot came from: url, creator, attribution
    skills: tuple  # names under skills/ that install-bot copies into the bot's folder
    automations: tuple
    include_pstack: bool = False  # its Soul names this package's poteto-mode for code work

    @property
    def folder(self):
        return ROOT / "bots" / self.id

    def skill_folder(self, name):
        scoped = self.folder / "skills" / name
        return scoped if (scoped / "SKILL.md").is_file() else ROOT / "skills" / name

    @classmethod
    def from_json(cls, id, document):
        where = f"bots/{id}/template.json"
        try:
            automations = tuple(Automation.from_json(item, where) for item in document["automations"])
            return cls(id, document["name"], document["purpose"], document["source"], tuple(document["skills"]), automations, document.get("includePstack", False))
        except (KeyError, TypeError) as error:
            raise ValueError(f"{where} is not a template: {error}")

    @classmethod
    def load(cls, id):
        if not SLUG.fullmatch(id):
            raise ValueError("Invalid template slug")
        path = ROOT / "bots" / id / "template.json"
        if not path.is_file():
            raise ValueError(f"Unknown template: {id}")
        return cls.from_json(id, read_json(path))

    def to_json(self):
        return {"name": self.name, "purpose": self.purpose, "source": self.source, "includePstack": self.include_pstack,
                "skills": list(self.skills), "automations": [automation.to_json() for automation in self.automations]}
