"""Generate documented Orca counterparts and full-workflow Benny entry points."""

import json
import os
from pathlib import Path


def outputs(root, adapt, metadata):
    result = {}
    bots = json.loads((root / "catalog/lauren-bots.json").read_text())["bots"]
    ids, names = set(), set()
    for bot in bots:
        if bot["id"] in ids:
            raise ValueError(f"Duplicate bot: {bot['id']}")
        ids.add(bot["id"])
        directory = Path("bots") / bot["id"]
        source = {"kind": bot["sourceKind"], "inspiredBy": bot["sourceUrl"], "originalCreator": "Lauren Tan (poteto)", "attribution": bot["attribution"], "originalRecipeIncluded": False}
        skill_names = [workflow["name"] for workflow in bot["workflows"]]
        if bot["id"] == "benny":
            skill_names += ["benny-setup", "benny-triage-issue-reports", "benny-reproduce-and-fix-issues"]
        routines = []
        for routine in bot["routines"]:
            prompt_file = f"routines/{routine['name']}.md"
            item = {"name": routine["name"], "promptFile": prompt_file, "enabled": False}
            if "cron" in routine:
                item["cron"] = routine["cron"]
            else:
                item["schedule"] = "requires-user-choice"
                item["requiredChoice"] = routine["choice"]
            routines.append(item)
            prompt = (f"Read the installed {routine['skill']} skill. Work only within the owner's recorded scope and authorization. "
                      "Use current Orca IDs and state. Do not enable other automations or send messages beyond that scope. "
                      "Report blocked access explicitly; when there is no actionable result, use NO_REPLY only if the delivery channel supports it.\n")
            result[directory / prompt_file] = prompt.encode()
        manifest = {"schemaVersion": 1, "name": bot["name"], "purpose": bot["purpose"], "source": source, "includePstack": bot["id"] in {"samwise", "tinkabot", "engineering-lead", "benny"}, "skills": skill_names, "routines": routines}
        result[directory / "template.json"] = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode()
        lines = [f"# {bot['name']}", "", bot["purpose"], ""] + [f"- {line}" for line in bot["instructions"]]
        lines += ["", "Read the installed pstack-orca runtime/Orca adapters and the listed skills before acting. "
                  "The owner's actual language, scope, authorization and available connectors control execution.", "", "Skills: " + ", ".join(skill_names) + ".", "",
                  "This is a documented Orca adaptation, not a verified original Grok recipe export. No schedule starts on installation.", ""]
        result[directory / "SOUL.md"] = "\n".join(lines).encode()
        result[directory / "MEMORY.md"] = (f"# Seed memory\n\n- Template source: {bot['sourceUrl']}\n- Original full Grok recipe not included; scope, destinations and timezone must be chosen by the owner.\n").encode()
        for workflow in bot["workflows"]:
            if workflow["name"] in names:
                raise ValueError(f"Duplicate counterpart skill: {workflow['name']}")
            names.add(workflow["name"])
            path = Path("skills") / workflow["name"] / "SKILL.md"
            text = (f"---\nname: {workflow['name']}\ndescription: {json.dumps(workflow['description'])}\ndisable-model-invocation: true\n---\n\n"
                    f"# {workflow['name']}\n\nIndependently authored Orca workflow based on [{bot['name']}'s public behavior]({bot['sourceUrl']}); not an original skill export.\n\n")
            text += "\n".join(f"{index}. {step}" for index, step in enumerate(workflow["steps"], 1))
            text += "\n\nUse supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.\n"
            result[path] = adapt(text, path).encode()
    aliases = {"setup-benny": "benny-setup", "triage-issue-reports": "benny-triage-issue-reports", "reproduce-and-fix-issues": "benny-reproduce-and-fix-issues"}
    for original, alias in aliases.items():
        target = Path("automations/benny/skills") / original / "SKILL.md"
        original_text = (root / "vendor/pstack" / target).read_text()
        path = Path("skills") / alias / "SKILL.md"
        relative = os.path.relpath(target, path.parent)
        description = metadata(original_text, "description", f"Run Benny {original}")
        text = (f"---\nname: {alias}\ndescription: {json.dumps(description)}\ndisable-model-invocation: true\n---\n\n"
                f"Read [Benny on Orca](../../docs/benny-orca.md), then the [complete original workflow]({relative}). "
                "Keep the original reproduction, thread-routing and draft-fix policy.\n")
        result[path] = adapt(text, path).encode()
    return result
