#!/usr/bin/env python3
"""Snapshot explicitly selected Markdown, resolving this package's installed skill links."""

import argparse
from pathlib import Path

from package import ROOT, inside, json_text, linked_original


def snapshot(directory, output):
    directory, output = Path(directory), Path(output)
    if not directory.is_dir():
        raise ValueError(f"Snapshot directory is unavailable: {directory}")
    allowed = [directory.resolve(), ROOT / "skills", ROOT / "vendor/lauren", ROOT / "vendor/pstack/automations/benny"]
    visited, files, skipped = set(), set(), []

    def walk(path):
        real = path.resolve()
        if not any(inside(real, base) for base in allowed):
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
        # A wrapper skill of this package links to the whole workflow it stands for. That original belongs in the snapshot.
        original = linked_original((real / "SKILL.md").read_text()) if (real / "SKILL.md").is_file() else None
        if original:
            walk((real / original).resolve().parent)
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
        print(json_text(snapshot(args.directory, args.output)), end="")
    except (ValueError, OSError) as error:
        parser.exit(1, str(error) + "\n")
