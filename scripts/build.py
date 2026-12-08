#!/usr/bin/env python3
"""Generate portable entry points while retaining the upstream bytes in vendor/."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import build_catalog

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "vendor" / "pstack"
# Hand-written input: bots/ and skills/ are copied into the output; the JSON files are read by the build.
AUTHORED = ROOT / "authored"
UPSTREAM_LOCK = ROOT / "vendor/upstream.lock.json"
COLLECTIONS_LOCK = ROOT / "vendor/collections.lock.json"
UPSTREAM = ("skills", "agents", "automations")
GENERATED = ("skills", "agents", "benny", "bots")
# Upstream keeps Benny under automations/. In Orca an automation is a registered trigger, so the copy is named for what it holds.
BENNY = (Path("automations/benny"), Path("benny"))


def output_path(relative):
    """Where the copy of an upstream file goes."""
    if relative.parts[:2] == BENNY[0].parts:
        return BENNY[1] / relative.relative_to(BENNY[0])
    return relative


def relink(data):
    """Point an upstream guide's links at the renamed Benny folder."""
    return data.replace(b"](../../automations/benny/", b"](../../benny/")


def host_terms():
    """The table that turns upstream's Cursor and Grok wording into Claude Code, Codex and Orca wording."""
    return json.loads((AUTHORED / "host-terms.json").read_text())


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
    outputs(used)
    return [entry for kind in ("terms", "dropBlocks") for index, entry in enumerate(table[kind]) if (kind, index) not in used]


MODEL_DEFAULTS = Path("skills/setup-pstack/model-defaults.json")
# Roles whose value is a list: one subagent runs per entry, or one judge is picked from the list.
PANEL_ROLES = ("arena runners", "arena cross-judge pool", "interrogate reviewers")
EFFORTS = ("xhigh", "high", "medium", "low")


def model_defaults():
    """Upstream's default model per role, in the form its Claude Code adapter gives each Cursor slug.

    Read from vendor/ on every build, so an upstream change to a default or to the mapping shows up here, or stops the build.
    """
    skill = (SOURCE / "skills/setup-pstack/SKILL.md").read_text()
    adapter = (SOURCE / "docs/harness/claude-code.md").read_text()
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
    return {"from": ["vendor/pstack/skills/setup-pstack/SKILL.md", "vendor/pstack/docs/harness/claude-code.md"], "agent": "claude", "panels": list(PANEL_ROLES), "roles": roles}


def upstream_source(path):
    """The upstream file a generated path was copied from."""
    if path.parts[:1] == BENNY[1].parts:
        return SOURCE / BENNY[0] / path.relative_to(BENNY[1])
    return SOURCE / path


def bootstrap(path):
    adapter = os.path.relpath(ROOT / "docs/harness/runtime.md", ROOT / path.parent)
    return (
        f"Before following this file, read [the runtime adapter]({adapter}). "
        "Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.\n\n"
    )


def adapt(text, path):
    if text.startswith("---\n"):
        end = text.find("\n---\n", 4)
        if end == -1:
            raise ValueError(f"Invalid frontmatter: {path}")
        offset = end + 5
        return text[:offset] + "\n" + bootstrap(path) + text[offset:].lstrip("\n")
    return bootstrap(path) + text


def metadata(text, key, fallback):
    if not text.startswith("---\n"):
        return fallback
    front = text[4:].split("\n---\n", 1)[0]
    lines = front.splitlines()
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


def supplemental_outputs():
    result, catalog = {}, []
    lock = json.loads(COLLECTIONS_LOCK.read_text())
    for collection in lock["sources"]:
        name = collection["id"]
        skills = []
        for entry in collection["files"]:
            path = Path(entry["path"])
            if entry["mode"] == "120000":
                continue
            if path.name != "SKILL.md":
                continue
            original = (ROOT / "vendor/lauren" / name / path).read_bytes()
            target = Path("vendor/lauren") / name / path
            if name == "how":
                alias = "how-standalone"
            elif path.parts[0] == "examples":
                alias = f"{name}-example-{path.parts[1]}-{path.parent.name}"
            elif path.parts[0] == "skills":
                alias = f"{name}-runtime-{path.parent.name}"
            else:
                alias = f"{name}-{path.parent.name}"
            wrapper = Path("skills") / alias / "SKILL.md"
            relative = os.path.relpath(target, wrapper.parent)
            original_name = metadata(original.decode(), "name", path.parent.name)
            description = metadata(original.decode(), "description", f"Run {original_name}")
            text = (f"---\nname: {alias}\ndescription: {json.dumps(description, ensure_ascii=False)}\ndisable-model-invocation: true\n---\n\n"
                    f"# {alias}\n\nRead [the collection adapter](../../docs/harness/collections.md), then the [complete original workflow]({relative}). "
                    "Follow that full workflow with the runtime mappings. Resolve resources relative to its real source file. "
                    f"Within this collection, original skill name `{original_name}` means this entry point.\n")
            result[wrapper] = adapt(text, wrapper).encode()
            skills.append({"name": alias, "originalName": original_name, "sourcePath": str(target), "originalPath": str(path)})
        catalog.append({"id": name, "repository": collection["repository"], "commit": collection["commit"], "license": collection["license"], "skills": skills})
    return result, catalog


def collections_catalog():
    """Wrapper name, original name and source path of every supplemental skill, per collection."""
    return {"collections": supplemental_outputs()[1]}


def outputs(used=None):
    result = {}
    table, used = host_terms(), set() if used is None else used
    locked = {entry["path"]: entry["sha"] for entry in json.loads(UPSTREAM_LOCK.read_text())["files"]}
    for folder in UPSTREAM:
        for source in sorted((SOURCE / folder).rglob("*")):
            if not source.is_file():
                continue
            relative = output_path(source.relative_to(SOURCE))
            data = source.read_bytes()
            is_entry = source.name in {"SKILL.md", "worker.md", "FOR_AGENTS.md"} or folder == "agents"
            # A file with an Orca version is replaced whole below, so its upstream wording is not reworded.
            if source.suffix == ".md" and str(source.relative_to(SOURCE)) not in table["orcaVersions"]:
                data = reword(data.decode(), relative, table, used).encode()
            if is_entry:
                text = data.decode()
                if folder == "agents" and text.startswith("---\n"):
                    front, body = text[4:].split("\n---\n", 1)
                    front = "\n".join(line for line in front.splitlines() if not line.startswith(("model:", "is_background:")))
                    text = "---\n" + front + "\n---\n" + body
                data = adapt(text, relative).encode()
            result[relative] = data
    for source in sorted((SOURCE / "docs").rglob("*")):
        if source.is_file() and "harness" not in source.relative_to(SOURCE).parts:
            relative = source.relative_to(SOURCE)
            data = relink(source.read_bytes())
            result[relative] = reword(data.decode(), relative, table, used).encode() if source.suffix == ".md" else data
    # An authored file with an upstream file's path is the Orca version of it, written against one upstream blob.
    versions, stale = dict(table["orcaVersions"]), []
    for source in sorted(p for folder in ("bots", "skills") for p in (AUTHORED / folder).rglob("*")):
        if source.is_file():
            relative = source.relative_to(AUTHORED)
            if relative in result:
                upstream = str(upstream_source(relative).relative_to(SOURCE))
                recorded = versions.pop(upstream, None)
                if recorded != locked[upstream]:
                    stale.append(f"{upstream} (written against {recorded}, upstream is now {locked[upstream]})")
            data = source.read_bytes()
            if source.name == "SKILL.md":
                data = adapt(data.decode(), relative).encode()
            result[relative] = data
    stale += [f"{upstream} (listed in orcaVersions, but authored/ has no file for it)" for upstream in versions]
    if stale:
        raise ValueError("Upstream changed under an Orca version. Review the file in authored/ against the new upstream, then record the new hash in authored/host-terms.json: " + "; ".join(stale))
    for path, data in result.items():
        if b"](../../automations/benny/" in data or b"](../automations/benny/" in data:
            raise ValueError(f"A link to upstream's automations/benny/ was not rewritten: {path}")
    result[MODEL_DEFAULTS] = (json.dumps(model_defaults(), indent=2) + "\n").encode()
    for path, data in supplemental_outputs()[0].items():
        if path in result:
            raise ValueError(f"Collection output collides with an existing workflow: {path}")
        result[path] = data
    for path, data in build_catalog.outputs(ROOT, adapt, metadata).items():
        if path in result:
            raise ValueError(f"Bot output collides with an existing workflow: {path}")
        result[path] = data
    return result


def unlisted(folder, entries):
    """Files and links in a vendored folder that its lock does not list. What the operating system or Python leaves behind is not counted."""
    found = {path.relative_to(folder) for path in folder.rglob("*") if path.is_symlink() or path.is_file()}
    return sorted({path.as_posix() for path in found if not {".DS_Store", "__pycache__"} & set(path.parts)} - {entry["path"] for entry in entries})


def validate_vendor():
    lock = json.loads(UPSTREAM_LOCK.read_text())
    for entry in lock["files"]:
        path = SOURCE / entry["path"]
        data = path.read_bytes()
        digest = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
        if digest != entry["sha"]:
            raise ValueError(f"Upstream content changed: {entry['path']}")
    extra = unlisted(SOURCE, lock["files"])
    if extra:
        raise ValueError("vendor/pstack/ holds files that vendor/upstream.lock.json does not list: " + ", ".join(extra))
    collections = json.loads(COLLECTIONS_LOCK.read_text())["sources"]
    strays = sorted({path.name for path in (ROOT / "vendor/lauren").iterdir() if path.name != ".DS_Store"} - {collection["id"] for collection in collections})
    if strays:
        raise ValueError("vendor/lauren/ holds entries that vendor/collections.lock.json does not list: " + ", ".join(strays))
    for collection in collections:
        for entry in collection["files"]:
            path = ROOT / "vendor/lauren" / collection["id"] / entry["path"]
            data = os.readlink(path).encode() if path.is_symlink() else path.read_bytes()
            digest = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
            if digest != entry["sha"]:
                raise ValueError(f"Supplemental source changed: {collection['id']}/{entry['path']}")
        extra = unlisted(ROOT / "vendor/lauren" / collection["id"], collection["files"])
        if extra:
            raise ValueError(f"vendor/lauren/{collection['id']}/ holds files that vendor/collections.lock.json does not list: " + ", ".join(extra))


def build(check=False):
    validate_vendor()
    expected = outputs()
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
            if source.exists():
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
