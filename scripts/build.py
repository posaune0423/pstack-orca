#!/usr/bin/env python3
"""Generate portable entry points while retaining the upstream bytes in vendor/."""

import argparse
import hashlib
import json
import os
from pathlib import Path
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


def outputs():
    result = {}
    for folder in UPSTREAM:
        for source in sorted((SOURCE / folder).rglob("*")):
            if not source.is_file():
                continue
            relative = output_path(source.relative_to(SOURCE))
            data = source.read_bytes()
            is_entry = source.name in {"SKILL.md", "worker.md", "FOR_AGENTS.md"} or folder == "agents"
            if is_entry:
                text = data.decode()
                if folder == "agents" and text.startswith("---\n"):
                    front, body = text[4:].split("\n---\n", 1)
                    front = "\n".join(line for line in front.splitlines() if not line.startswith(("model:", "is_background:")))
                    text = "---\n" + front + "\n---\n" + body
                data = adapt(text, relative).encode()
            result[relative] = data
    for source in sorted(p for folder in ("bots", "skills") for p in (AUTHORED / folder).rglob("*")):
        if source.is_file():
            relative = source.relative_to(AUTHORED)
            data = source.read_bytes()
            if source.name == "SKILL.md":
                data = adapt(data.decode(), relative).encode()
            result[relative] = data
    for source in sorted((SOURCE / "docs").rglob("*")):
        if source.is_file() and "harness" not in source.relative_to(SOURCE).parts:
            result[source.relative_to(SOURCE)] = relink(source.read_bytes())
    for path, data in result.items():
        if b"](../../automations/benny/" in data or b"](../automations/benny/" in data:
            raise ValueError(f"A link to upstream's automations/benny/ was not rewritten: {path}")
    for patch in json.loads((AUTHORED / "patches.json").read_text()):
        path = Path(patch["path"])
        text = result[path].decode()
        for replacement in patch["replacements"]:
            if text.count(replacement["old"]) != 1:
                raise ValueError(f"Patch no longer matches upstream exactly: {path}")
            text = text.replace(replacement["old"], replacement["new"])
        result[path] = text.encode()
    for path, data in supplemental_outputs()[0].items():
        if path in result:
            raise ValueError(f"Collection output collides with an existing workflow: {path}")
        result[path] = data
    for path, data in build_catalog.outputs(ROOT, adapt, metadata).items():
        if path in result:
            raise ValueError(f"Bot output collides with an existing workflow: {path}")
        result[path] = data
    return result


def validate_vendor():
    lock = json.loads(UPSTREAM_LOCK.read_text())
    for entry in lock["files"]:
        path = SOURCE / entry["path"]
        data = path.read_bytes()
        digest = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
        if digest != entry["sha"]:
            raise ValueError(f"Upstream content changed: {entry['path']}")
    for collection in json.loads(COLLECTIONS_LOCK.read_text())["sources"]:
        for entry in collection["files"]:
            path = ROOT / "vendor/lauren" / collection["id"] / entry["path"]
            data = os.readlink(path).encode() if path.is_symlink() else path.read_bytes()
            digest = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
            if digest != entry["sha"]:
                raise ValueError(f"Supplemental source changed: {collection['id']}/{entry['path']}")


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
    except (ValueError, OSError) as error:
        parser.exit(1, str(error) + "\n")
