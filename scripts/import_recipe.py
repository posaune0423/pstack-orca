#!/usr/bin/env python3
"""Convert an owner-supplied Grok recipe without executing its setup instructions."""

import argparse
import json
from pathlib import Path
import re
import tempfile
import unicodedata

MAX_BYTES = 25 * 1024 * 1024


def slug(value):
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    result = re.sub(r"[^a-z0-9]+", "-", ascii_value).strip("-")[:64]
    if not result:
        raise ValueError(f"Cannot make a portable slug from {value!r}")
    return result


def text(value, field):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field} must be nonempty text")
    return value


def convert(source, destination, source_url=None):
    source, destination = Path(source), Path(destination)
    if destination.exists():
        raise ValueError(f"Destination already exists: {destination}")
    if source.stat().st_size > MAX_BYTES:
        raise ValueError("Recipe exceeds the 25 MiB template limit")
    raw = source.read_bytes()
    recipe = json.loads(raw)
    if not isinstance(recipe, dict):
        raise ValueError("Recipe must be a JSON object")
    profile = recipe.get("profile")
    if not isinstance(profile, dict):
        raise ValueError("profile must be an object")
    name = text(profile.get("name"), "profile.name")
    persona = text(profile.get("description"), "profile.description")
    for field in ("memory", "skills", "routines", "plugins"):
        if not isinstance(recipe.get(field), list) or any(not isinstance(x, dict) for x in recipe[field]):
            raise ValueError(f"{field} must be a list of objects")
    outputs = {"source/recipe.original.json": raw, "SOUL.md": persona.encode()}
    memories = []
    for index, memory in enumerate(recipe["memory"]):
        memories.append(text(memory.get("content"), f"memory[{index}].content"))
    outputs["MEMORY.md"] = ("\n\n".join(memories) + "\n").encode()
    skill_names = []
    routine_names = []
    routines = []
    for field in ("skills", "routines"):
        seen = set()
        for index, entry in enumerate(recipe[field]):
            entry_name = text(entry.get("name"), f"{field}[{index}].name")
            entry_slug = slug(entry_name if field == "skills" else text(entry.get("slug"), f"routines[{index}].slug"))
            if entry_slug in seen:
                raise ValueError(f"Duplicate normalized {field} slug: {entry_slug}")
            seen.add(entry_slug)
            description = text(entry.get("description"), f"{field}[{index}].description")
            content = text(entry.get("content"), f"{field}[{index}].content")
            if field == "skills":
                skill_names.append(entry_name)
                if not content.startswith("---\n"):
                    content = f"---\nname: {entry_slug}\ndescription: {json.dumps(description, ensure_ascii=False)}\n---\n\n" + content
                path = f"skills/{entry_slug}/SKILL.md"
            else:
                routine_names.append(entry_slug)
                path = f"routines/{entry_slug}.md"
                routines.append({"name": entry_slug, "promptFile": path, "enabled": False, "schedule": "unmapped"})
            outputs[path] = content.encode()
    for index, plugin in enumerate(recipe["plugins"]):
        text(plugin.get("pluginId"), f"plugins[{index}].pluginId")
    if "gettingStarted" in recipe:
        if not isinstance(recipe["gettingStarted"], dict) or recipe["gettingStarted"].get("skill") not in skill_names:
            raise ValueError("gettingStarted.skill must name an included skill")
    manifest = {"schemaVersion": 1, "name": name, "purpose": persona.splitlines()[0], "source": {"kind": "owner-supplied-grok-recipe", "url": source_url, "originalRecipeIncluded": True}, "skills": skill_names, "routines": routines, "gettingStarted": recipe.get("gettingStarted"), "adaptation": "Original content retained. Read pstack-orca/docs/harness/runtime.md and orca.md before use. Review each Grok tool mapping, plugin and schedule before installation."}
    outputs["template.json"] = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode()
    outputs["dependencies.json"] = (json.dumps(recipe["plugins"], indent=2, ensure_ascii=False) + "\n").encode()
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".recipe-", dir=destination.parent) as temporary:
        stage = Path(temporary) / "content"
        stage.mkdir()
        for path, data in outputs.items():
            target = stage / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
        stage.rename(destination)
    return {"output": str(destination), "skills": len(skill_names), "routines": len(routine_names), "plugins": len(recipe["plugins"]), "activated": False, "sourcePreserved": True}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source")
    parser.add_argument("--output", required=True)
    parser.add_argument("--source-url")
    args = parser.parse_args()
    try:
        print(json.dumps(convert(args.source, args.output, args.source_url), indent=2))
    except (ValueError, OSError) as error:
        parser.exit(1, str(error) + "\n")
