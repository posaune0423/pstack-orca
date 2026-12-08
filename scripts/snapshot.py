#!/usr/bin/env python3
"""Snapshot explicitly selected Markdown, resolving this package's installed skill links."""

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def snapshot(directory, output):
    directory, output = Path(directory), Path(output)
    if not directory.is_dir():
        raise ValueError(f"Snapshot directory is unavailable: {directory}")
    allowed = [directory.resolve(), ROOT / "skills", ROOT / "vendor/lauren", ROOT / "automations/benny"]
    originals = {}
    for collection in json.loads((ROOT / "catalog/collections.json").read_text())["collections"]:
        originals.update({entry["name"]: (ROOT / entry["sourcePath"]).parent for entry in collection["skills"]})
    originals.update({"benny-setup": ROOT / "automations/benny/skills/setup-benny", "benny-triage-issue-reports": ROOT / "automations/benny/skills/triage-issue-reports", "benny-reproduce-and-fix-issues": ROOT / "automations/benny/skills/reproduce-and-fix-issues"})
    visited, files, skipped = set(), set(), []

    def walk(path):
        real = path.resolve()
        if not any(real == base or base in real.parents for base in allowed):
            skipped.append(str(path))
            return
        if real in visited:
            return
        visited.add(real)
        if real.is_file():
            if real.suffix == ".md" and real != output.resolve():
                files.add(real)
            return
        if not real.is_dir():
            return
        if (real / "SKILL.md").is_file() and path.name in originals:
            walk(originals[path.name])
        for child in sorted(real.iterdir()):
            if child.name not in {"node_modules", ".git"}:
                walk(child)

    walk(directory)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w") as handle:
        for path in sorted(files):
            handle.write(f"=== {path} ===\n")
            handle.write(path.read_text())
            handle.write("\n\n")
    return {"output": str(output), "files": len(files), "bytes": output.stat().st_size, "skippedOutsideScope": skipped}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory")
    parser.add_argument("output")
    args = parser.parse_args()
    try:
        print(json.dumps(snapshot(args.directory, args.output), indent=2))
    except (ValueError, OSError) as error:
        parser.exit(1, str(error) + "\n")
