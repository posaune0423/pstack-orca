"""Generate Orca bot templates and Benny skill entry points."""

import json
import os
from pathlib import Path


def outputs(root, adapt, metadata):
    result = {}
    bots = json.loads((root / "authored/lauren-bots.json").read_text())["bots"]
    ids, names = set(), set()
    for bot in bots:
        if bot["id"] in ids:
            raise ValueError(f"Duplicate bot: {bot['id']}")
        ids.add(bot["id"])
        directory = Path("bots") / bot["id"]
        source = {"url": bot["sourceUrl"], "creator": "Lauren Tan (poteto)", "attribution": bot["attribution"]}
        skill_names = [skill["name"] for skill in bot["skills"]]
        if bot["id"] == "benny":
            skill_names += ["benny-setup", "benny-triage-issue-reports", "benny-reproduce-and-fix-issues"]
        automations = []
        for automation in bot["automations"]:
            prompt_file = f"automations/{automation['id']}.md"
            item = {"name": automation["name"], "prompt": prompt_file}
            # A cron expression Orca takes as --trigger, or what the owner has to choose before it can be registered.
            key = "trigger" if "trigger" in automation else "ownerChooses"
            item[key] = automation[key]
            automations.append(item)
            prompt = (f"Read the installed {automation['skill']} skill. Work only within the owner's recorded scope and authorization. "
                      "Use current Orca IDs and state. Do not enable other automations or send messages beyond that scope. "
                      "Report blocked access explicitly; when there is no actionable result, use NO_REPLY only if the delivery channel supports it.\n")
            result[directory / prompt_file] = prompt.encode()
        manifest = {"schemaVersion": 2, "name": bot["name"], "purpose": bot["purpose"], "source": source, "includePstack": bot["id"] in {"samwise", "tinkabot", "engineering-lead", "benny"}, "skills": skill_names, "automations": automations}
        result[directory / "template.json"] = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode()
        lines = [f"# {bot['name']}", "", bot["purpose"], ""] + [f"- {line}" for line in bot["instructions"]]
        lines += ["", "Read the installed pstack-orca runtime/Orca adapters and the listed skills before acting. "
                  "The owner's actual language, scope, authorization and available connectors control execution.", "", "Skills: " + ", ".join(skill_names) + ".", "",
                  "No automation starts on installation.", ""]
        result[directory / "SOUL.md"] = "\n".join(lines).encode()
        result[directory / "MEMORY.md"] = "# Seed memory\n\n- Scope, destinations and timezone must be chosen by the owner.\n".encode()
        for skill in bot["skills"]:
            if skill["name"] in names:
                raise ValueError(f"Duplicate bot skill: {skill['name']}")
            names.add(skill["name"])
            path = Path("skills") / skill["name"] / "SKILL.md"
            # Bots and their automation prompts load these on their own, so they stay model-invocable.
            description = f"{skill['description']} Use when the {bot['id']} bot is given this task, or when an automation prompt names this skill."
            text = (f"---\nname: {skill['name']}\ndescription: {json.dumps(description)}\n---\n\n"
                    f"# {skill['name']}\n\n")
            text += "\n".join(f"{index}. {step}" for index, step in enumerate(skill["steps"], 1))
            text += "\n\nUse supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.\n"
            result[path] = adapt(text, path).encode()
    aliases = {"setup-benny": "benny-setup", "triage-issue-reports": "benny-triage-issue-reports", "reproduce-and-fix-issues": "benny-reproduce-and-fix-issues"}
    # An automation prompt loads its skill without a human, so only aliases no automation names stay slash-command only.
    automation_skills = {automation["skill"] for bot in bots for automation in bot["automations"]}
    for original, alias in aliases.items():
        target = Path("benny/skills") / original / "SKILL.md"
        original_text = (root / "vendor/pstack/automations" / target).read_text()
        path = Path("skills") / alias / "SKILL.md"
        relative = os.path.relpath(target, path.parent)
        description = metadata(original_text, "description", f"Run Benny {original}")
        flag = "" if alias in automation_skills else "disable-model-invocation: true\n"
        text = (f"---\nname: {alias}\ndescription: {json.dumps(description)}\n{flag}---\n\n"
                f"Read [Benny on Orca](../../docs/benny-orca.md), then the [complete original workflow]({relative}). "
                "Keep the original reproduction, thread-routing and draft-fix policy.\n")
        result[path] = adapt(text, path).encode()
    return result
