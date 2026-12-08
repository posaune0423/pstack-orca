#!/usr/bin/env python3
"""Generate portable entry points while retaining the upstream bytes in vendor/."""

import argparse
import hashlib
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "vendor" / "pstack"
GENERATED = ("skills", "agents", "automations")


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


def outputs():
    result = {}
    for folder in GENERATED:
        for source in sorted((SOURCE / folder).rglob("*")):
            if not source.is_file():
                continue
            relative = source.relative_to(SOURCE)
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
    for source in sorted((ROOT / "overlays").rglob("*")):
        if source.is_file():
            relative = source.relative_to(ROOT / "overlays")
            data = source.read_bytes()
            if source.name == "SKILL.md":
                data = adapt(data.decode(), relative).encode()
            result[relative] = data
    for source in sorted((SOURCE / "docs").rglob("*")):
        if source.is_file() and "harness" not in source.relative_to(SOURCE).parts:
            result[source.relative_to(SOURCE)] = source.read_bytes()
    for patch in json.loads((ROOT / "patches.json").read_text()):
        path = Path(patch["path"])
        text = result[path].decode()
        for replacement in patch["replacements"]:
            if text.count(replacement["old"]) != 1:
                raise ValueError(f"Patch no longer matches upstream exactly: {path}")
            text = text.replace(replacement["old"], replacement["new"])
        result[path] = text.encode()
    return result


def validate_vendor():
    lock = json.loads((ROOT / "upstream.lock.json").read_text())
    for entry in lock["files"]:
        path = SOURCE / entry["path"]
        data = path.read_bytes()
        digest = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
        if digest != entry["sha"]:
            raise ValueError(f"Upstream content changed: {entry['path']}")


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
            source = SOURCE / path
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
