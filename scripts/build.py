#!/usr/bin/env python3
"""Generate skills/, agents/, benny/, bots/ and docs/guide/ from vendor/ and authored/. vendor/ keeps the upstream bytes.

STEPS, further down, lists what is read and what is written from it.
"""

import argparse
from dataclasses import dataclass
import json
import os
from pathlib import Path
import re

import bot_templates
import readme_tables
from package import AUTHORED, JUNK, ROOT, SOURCE, blob_sha, join_frontmatter, json_text, load_sources, metadata, original_link, read_json, skill_head, split_frontmatter, tracked_bytes

# Upstream folder -> generated folder. Upstream keeps Benny under automations/; in Orca an automation is a registered
# trigger, so the copy is named for what it holds.
COPIED = {"skills": "skills", "agents": "agents", "automations/benny": "benny", "docs/guide": "docs/guide"}
# Folders the build owns: a file in one of them that the build does not write is removed.
GENERATED = ("skills", "agents", "benny", "bots", "docs/guide")
MODEL_DEFAULTS = Path("skills/setup-pstack/model-defaults.json")
# The one manifest written by hand. The other hosts' manifests repeat its fields, so the build writes them.
MANIFEST = Path(".claude-plugin/plugin.json")
# Roles whose value is a list: one subagent runs per entry, or one judge is picked from the list.
PANEL_ROLES = ("arena runners", "arena cross-judge pool", "interrogate reviewers")
EFFORTS = ("xhigh", "high", "medium", "low")


def upstream_source(path):
    """The upstream file a generated path is a copy of, or None outside the COPIED folders. The file need not exist."""
    for folder, generated in COPIED.items():
        if path.parts[:len(Path(generated).parts)] == Path(generated).parts:
            return SOURCE / folder / path.relative_to(generated)
    return None


# --- Upstream's wording -------------------------------------------------------------------------------------------


def host_terms():
    """The table that turns upstream's Cursor and Grok wording into Claude Code, Codex and Orca wording."""
    return read_json(AUTHORED / "host-terms.json")


def drop_block(text, starts_with):
    """Remove the list item or paragraph that begins with starts_with. None when the text has no such block.

    A list item ends before the next line that is not indented under it. A paragraph starts after a blank line and
    ends at the next one. Lines inside a code fence are never a start.
    """
    lines = text.split("\n")
    fenced = False
    for start, line in enumerate(lines):
        if line.lstrip().startswith("```"):
            fenced = not fenced
            continue
        item = line.startswith("- ")
        if fenced or not line.startswith(starts_with) or not (item or start == 0 or not lines[start - 1].strip()):
            continue
        end = start + 1
        if item:
            while end < len(lines) and lines[end].startswith(" ") and lines[end].strip():
                end += 1
        else:
            while end < len(lines) and lines[end].strip():
                end += 1
            end += end < len(lines)
        return "\n".join(lines[:start] + lines[end:])
    return None


def reword(text, path, table, used):
    """Apply the table to one generated Markdown file. `used` collects the entries that changed something."""
    for index, term in enumerate(table["terms"]):
        changed = re.sub(term["find"], term["replace"], text) if term.get("regex") else text.replace(term["find"], term["replace"])
        if changed != text:
            used.add(("terms", index))
        text = changed
    for index, block in enumerate(table["dropBlocks"]):
        if Path(block["path"]) != path:
            continue
        changed = drop_block(text, block["startsWith"])
        if changed is not None:
            used.add(("dropBlocks", index))
            # Dropping the last item of a list can leave two blank lines in a row.
            text = re.sub(r"\n{3,}", "\n\n", changed)
    return text


def unused_terms():
    """Table entries that no longer match upstream. They are harmless; delete them when upstream dropped the wording."""
    table, used = host_terms(), set()
    upstream_copies(used)
    return [entry for kind in ("terms", "dropBlocks") for index, entry in enumerate(table[kind]) if (kind, index) not in used]


# --- The steps ----------------------------------------------------------------------------------------------------


def upstream_copies(used=None):
    """Every file of the COPIED folders. Markdown is reworded, except a file that has an Orca version: that one is replaced whole."""
    result, table, used = {}, host_terms(), set() if used is None else used
    for folder, generated in COPIED.items():
        for source in sorted((SOURCE / folder).rglob("*")):
            if not source.is_file() or JUNK & set(source.parts):
                continue
            relative = Path(generated) / source.relative_to(SOURCE / folder)
            # An upstream guide links to Benny where upstream keeps it.
            data = source.read_bytes().replace(b"](../../automations/benny/", b"](../../benny/")
            if b"](../automations/benny/" in data:
                raise ValueError(f"A link to upstream's automations/benny/ was not rewritten: {relative}")
            if source.suffix == ".md" and source.relative_to(SOURCE).as_posix() not in table["orcaVersions"]:
                data = reword(data.decode(), relative, table, used).encode()
            if generated == "agents":
                # Cursor-only settings: a fixed model and a background flag.
                front, body = split_frontmatter(data.decode(), relative)
                if front is not None:
                    front = "\n".join(line for line in front.splitlines() if not line.startswith(("model:", "is_background:")))
                    data = join_frontmatter(front, body).encode()
            result[relative] = data
    return result


def authored_files():
    """authored/bots/ and authored/skills/, as they are. A file with an upstream file's path is the Orca version of it."""
    pstack, *_ = load_sources()
    locked = {entry["path"]: entry["sha"] for entry in pstack.entry["files"]}
    result, versions, stale = {}, dict(host_terms()["orcaVersions"]), []
    for source in sorted(path for folder in ("bots", "skills") for path in (AUTHORED / folder).rglob("*") if path.is_file()):
        relative = source.relative_to(AUTHORED)
        original = upstream_source(relative)
        if original and original.is_file():
            # Written against one upstream blob. When upstream changes that blob, a person reviews the Orca version.
            upstream = original.relative_to(SOURCE).as_posix()
            recorded = versions.pop(upstream, None)
            if recorded != locked[upstream]:
                stale.append(f"{upstream} (written against {recorded}, upstream is now {locked[upstream]})")
        result[relative] = source.read_bytes()
    stale += [f"{upstream} (listed in orcaVersions, but authored/ has no file for it)" for upstream in versions]
    if stale:
        raise ValueError("Upstream changed under an Orca version. Review the file in authored/ against the new upstream, then record the new hash in authored/host-terms.json: " + "; ".join(stale))
    return result


def model_defaults(source=SOURCE):
    """Upstream's default model per role, in the form its Claude Code adapter gives each Cursor slug.

    Read from vendor/ on every build, so an upstream change to a default or to the mapping shows up here, or stops the build.
    """
    skill = (source / "skills/setup-pstack/SKILL.md").read_text()
    adapter = (source / "docs/harness/claude-code.md").read_text()
    # The adapter's setup-pstack section: "`claude-opus-5-5-xhigh-fast` is `opus xhigh`, ...".
    mapped = dict(re.findall(r"`([a-z0-9-]+)` is `([a-z -]+)`", adapter))
    # The rule file's shape in the skill: one "role: slug[, slug]" line per role after the "# budget" comment.
    shape = re.search(r"\n# budget:[^\n]*\n((?:[a-z, -]+: [a-z0-9, -]+\n)+)```", skill)
    if not shape or not mapped:
        raise ValueError("Upstream changed how setup-pstack or docs/harness/claude-code.md states the model defaults; update model_defaults() in scripts/build.py")
    roles = {}
    for line in shape.group(1).splitlines():
        role, slugs = line.split(": ", 1)
        unmapped = [slug for slug in slugs.split(", ") if slug not in mapped]
        if unmapped:
            raise ValueError(f"Upstream's default for {role!r} has no Claude Code mapping in vendor/pstack/docs/harness/claude-code.md: {', '.join(unmapped)}")
        roles[role] = [mapped[slug] for slug in slugs.split(", ")]
        if len(roles[role]) > 1 and role not in PANEL_ROLES:
            raise ValueError(f"Upstream now gives {role!r} more than one default model; add it to PANEL_ROLES in scripts/build.py")
        for value in roles[role]:
            if value not in {"inherit-parent", "auto"} and not (len(value.split()) == 2 and value.split()[1] in EFFORTS):
                raise ValueError(f"Upstream's Claude Code form for a default of {role!r} is not '<model> <effort>': {value!r}")
    missing = [role for role in PANEL_ROLES if role not in roles]
    if missing:
        raise ValueError("Upstream no longer has the panel role(s) " + ", ".join(missing) + "; update PANEL_ROLES in scripts/build.py")
    return {"agent": "claude", "panels": list(PANEL_ROLES), "roles": roles}


def model_defaults_file():
    return {MODEL_DEFAULTS: json_text(model_defaults()).encode()}


def wrapper_name(collection, path):
    """The public name of a collection's skill. pstack's own skills keep the plain names, so these carry the collection's."""
    if collection == "how":
        return "how-standalone"
    if path.parts[0] == "examples":
        return f"{collection}-example-{path.parts[1]}-{path.parent.name}"
    if path.parts[0] == "skills":
        return f"{collection}-runtime-{path.parent.name}"
    return f"{collection}-{path.parent.name}"


def collections_catalog():
    """Wrapper name, original name and source path of every skill in How, Brainmaxxing and Noodle, per collection.

    `pstack.py list --kind collections` prints this.
    """
    _, *collections = load_sources()
    catalog = []
    for source in collections:
        skills = []
        for entry in source.entry["files"]:
            path = Path(entry["path"])
            if path.name != "SKILL.md" or entry["mode"] == "120000":
                continue
            original = metadata((ROOT / source.folder / path).read_text(), "name", path.parent.name)
            skills.append({"name": wrapper_name(source.name, path), "originalName": original, "sourcePath": str(source.folder / path), "originalPath": str(path)})
        catalog.append({"id": source.name, "repository": source.entry["repository"], "commit": source.entry["commit"], "license": source.entry["license"], "skills": skills})
    return {"collections": catalog}


def collection_wrappers():
    """One skill per collection skill. It links to the original in vendor/lauren/, which stays the workflow."""
    result = {}
    for collection in collections_catalog()["collections"]:
        for skill in collection["skills"]:
            name, original = skill["name"], skill["originalName"]
            wrapper = Path("skills") / name / "SKILL.md"
            description = metadata((ROOT / skill["sourcePath"]).read_text(), "description", f"Run {original}")
            result[wrapper] = (skill_head(name, description, flagged=True) +
                               f"# {name}\n\nRead [the collection adapter](../../docs/harness/collections.md), then the {original_link(os.path.relpath(skill['sourcePath'], wrapper.parent))}. "
                               "Follow that full workflow with the runtime mappings. Resolve resources relative to its real source file. "
                               f"Within this collection, original skill name `{original}` means this entry point.\n").encode()
    return result


def host_manifests():
    """The Claude Code marketplace entry, the Cursor manifest and the Gemini extension, from the Claude Code manifest."""
    plugin = read_json(ROOT / MANIFEST)
    shared = {key: plugin[key] for key in ("name", "version", "description")}
    context = "GEMINI.md"
    if not (ROOT / context).is_file():
        raise ValueError(f"gemini-extension.json names {context} as its context file, and the package has none")
    documents = {
        ".claude-plugin/marketplace.json": {"name": plugin["name"], "description": plugin["description"], "owner": plugin["author"],
                                            "plugins": [{"name": plugin["name"], "source": "./", **shared}]},
        ".cursor-plugin/plugin.json": {"name": plugin["name"], "displayName": "pstack for Orca", **plugin, "skills": "./skills/", "agents": "./agents/", "category": "developer-tools"},
        "gemini-extension.json": {**shared, "contextFileName": context},
    }
    return {Path(path): json_text(document).encode() for path, document in documents.items()}


@dataclass(frozen=True)
class Step:
    reads: str
    writes: str
    make: object  # () -> {generated path: bytes}
    replaces: bool = False  # may write a path an earlier step wrote


# Everything the build writes, and what it is made from. outputs() runs the steps in this order.
STEPS = (
    Step("vendor/pstack/skills/, agents/, automations/benny/, docs/guide/", "skills/, agents/, benny/, docs/guide/", upstream_copies),
    Step("authored/skills/, authored/bots/", "skills/, bots/", authored_files, replaces=True),
    Step("vendor/pstack/skills/setup-pstack/SKILL.md, vendor/pstack/docs/harness/claude-code.md", str(MODEL_DEFAULTS), model_defaults_file),
    Step("vendor/lauren/<collection>/**/SKILL.md", "skills/<collection>-<name>/SKILL.md", collection_wrappers),
    Step("authored/lauren-bots.json", "bots/<id>/, skills/<bot skill>/SKILL.md, skills/benny-*/SKILL.md", bot_templates.outputs),
    Step(str(MANIFEST), ".claude-plugin/marketplace.json, .cursor-plugin/plugin.json, gemini-extension.json", host_manifests),
)
# One more step runs after these, in build(): readme_tables.documents() fills the marked tables in README.md,
# docs/README.ja.md and docs/INVENTORY.md from everything above.


def with_adapter(path, data):
    """An entry point, with the line that sends its reader to the runtime adapter first."""
    adapter = os.path.relpath(ROOT / "docs/harness/runtime.md", ROOT / path.parent)
    line = (f"Before following this file, read [the runtime adapter]({adapter}). "
            "Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.\n\n")
    front, body = split_frontmatter(data.decode(), path)
    return (line + body if front is None else join_frontmatter(front, "\n" + line + body.lstrip("\n"))).encode()


def outputs():
    """{generated path: bytes} for everything the build writes."""
    result = {}
    for step in STEPS:
        for path, data in step.make().items():
            if path in result and not step.replaces:
                raise ValueError(f"Two build steps write {path}; the second one reads {step.reads}")
            result[path] = data
    for path, data in result.items():
        if path.name in {"SKILL.md", "worker.md", "FOR_AGENTS.md"} or path.parts[0] == "agents":
            result[path] = with_adapter(path, data)
    return result


# --- Checking vendor/ and writing the output ----------------------------------------------------------------------


def validate_vendor(root=ROOT):
    """Stop unless vendor/ holds exactly the files the two locks list, with the bytes they record."""
    sources = load_sources(root)
    strays = sorted({path.name for path in (root / "vendor/lauren").iterdir()} - {source.folder.name for source in sources if source.folder.parent.name == "lauren"} - JUNK)
    if strays:
        raise ValueError("vendor/lauren/ holds entries that vendor/collections.lock.json does not list: " + ", ".join(strays))
    for source in sources:
        folder = root / source.folder
        for entry in source.entry["files"]:
            if blob_sha(tracked_bytes(folder / entry["path"])) != entry["sha"]:
                raise ValueError(f"A vendored file differs from its lock: {source.folder}/{entry['path']}")
        found = {path.relative_to(folder) for path in folder.rglob("*") if path.is_symlink() or path.is_file()}
        unlisted = sorted({path.as_posix() for path in found if not JUNK & set(path.parts)} - {entry["path"] for entry in source.entry["files"]})
        if unlisted:
            raise ValueError(f"{source.folder}/ holds files that {source.lock} does not list: " + ", ".join(unlisted))


def build(check=False):
    validate_vendor()
    expected = outputs()
    wrappers = {skill["name"]: collection["id"] for collection in collections_catalog()["collections"] for skill in collection["skills"]}
    expected.update(readme_tables.documents(expected, wrappers))
    stale = [str(path) for path, data in expected.items() if not (ROOT / path).is_file() or (ROOT / path).read_bytes() != data]
    extra = [str(p.relative_to(ROOT)) for folder in GENERATED for p in (ROOT / folder).rglob("*") if p.is_file() and p.relative_to(ROOT) not in expected]
    if check:
        if stale or extra:
            raise ValueError("Generated files differ: " + ", ".join(stale + extra))
    else:
        for path in extra:
            (ROOT / path).unlink()
        for path, data in expected.items():
            target = ROOT / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            source = upstream_source(path)
            if source and source.exists():
                target.chmod(source.stat().st_mode & 0o777)
    return len(expected)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    try:
        print(f"{'Verified' if args.check else 'Generated'} {build(args.check)} portable files")
        for entry in unused_terms():
            print("Unused entry in authored/host-terms.json: " + json.dumps(entry.get("find", entry.get("startsWith")), ensure_ascii=False))
    except (ValueError, OSError) as error:
        parser.exit(1, str(error) + "\n")
