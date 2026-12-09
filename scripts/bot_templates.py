"""Generate the bot templates under bots/ and their skills from scripts/lauren-bots.json.

One entry of that file is a bot: its purpose, how it works, what it never does, the skills written for it, the upstream
skills it uses under another name (`upstreamSkills`), and its automations.
"""

import os
from pathlib import Path

from package import LAUREN_BOTS, LOCKS, PSTACK, ROOT, Automation, BotTemplate, json_text, metadata, original_link, read_json, skill_head

# The head Orca itself seeds a bot's MEMORY.md with. Facts follow as one list line each.
MEMORY_HEAD = "# Memory\n\nOne line per fact, newest first. Longer notes go in memory/<topic>.md.\n\n"
# A run starts with nobody typing a skill name, so the prompt names the skill's file in the bot's folder.
PROMPT = ("Read `skills/{skill}/SKILL.md` in your bot folder and follow it. Work only within the owner's recorded scope and authorization. "
          "Use current Orca IDs and state. Do not enable other automations or send messages beyond that scope. "
          "Report blocked access explicitly; when there is no actionable result, use NO_REPLY only if the delivery channel supports it.\n")


def soul(bot, uses, include_pstack):
    """Orca's shape for a Soul: the purpose as the first paragraph, then "How I work" and a "Never" section it keeps as written."""
    lines = [f"# {bot['name']}", "", bot["purpose"], "", "## How I work", ""] + [f"- {line}" for line in bot["howIWork"]]
    lines += ["- The owner's actual language, scope, authorization and available connectors control what I do.",
              "- Before acting, I read the skill file for the job. Paths are relative to this bot's folder.", "",
              "| Skill file | Use it for |", "| --- | --- |"]
    lines += [f"| `skills/{name}/SKILL.md` | {use} |" for name, use in uses.items()]
    if include_pstack:
        lines += ["", f"For code work, read `{PSTACK}/skills/poteto-mode/SKILL.md` and follow it. When it sends the task at hand to another pstack skill, read that skill from `{PSTACK}/skills/<name>/SKILL.md`."]
    lines += ["", "## Never", ""] + [f"- {line}" for line in bot["never"]] + ["- Turn on a scheduled or event automation the owner has not enabled.", ""]
    return "\n".join(lines)


def bot_skill(bot, skill):
    """A skill written for one bot. Bots and their automation prompts load it on their own, so it carries no flag."""
    path = Path("skills") / skill["name"] / "SKILL.md"
    description = f"{skill['description']} Use when the {bot['id']} bot is given this task, or when an automation prompt names this skill."
    text = skill_head(skill["name"], description) + f"# {skill['name']}\n\n"
    text += "\n".join(f"{index}. {step}" for index, step in enumerate(skill["steps"], 1))
    text += "\n\nUse supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.\n"
    return path, text.encode()


def upstream_skill(wrapped, flagged):
    """An upstream Benny skill under the name this package gives it. It links to the original in vendor/."""
    path = Path("skills") / wrapped["name"] / "SKILL.md"
    original = Path(wrapped["original"])
    description = metadata((ROOT / original).read_text(), "description", f"Run Benny {original.parent.name}")
    text = (skill_head(wrapped["name"], description, flagged) +
            f"Read [Benny on Orca](../../docs/benny-orca.md), then the {original_link(os.path.relpath(original, path.parent))}. "
            "Keep the original reproduction, thread-routing and draft-fix policy.\n")
    return path, text.encode()


def outputs():
    """{path: bytes} for every template file and bot skill."""
    result, names = {}, set()
    bots = read_json(LAUREN_BOTS)["bots"]
    upstream = read_json(ROOT / LOCKS[0])
    # An automation prompt loads its skill without a person, so only skills no automation names stay slash-command only.
    automation_skills = {automation["skill"] for bot in bots for automation in bot["automations"]}
    for bot in bots:
        directory = Path("bots") / bot["id"]
        if directory / "template.json" in result:
            raise ValueError(f"Duplicate bot: {bot['id']}")
        wrapped = bot.get("upstreamSkills", [])
        uses = {skill["name"]: skill["description"] for skill in bot["skills"]}
        uses.update({skill["name"]: skill["use"] for skill in wrapped})
        automations = []
        for automation in bot["automations"]:
            prompt = f"automations/{automation['id']}.md"
            automations.append(Automation.from_json({**automation, "prompt": prompt}, f"scripts/lauren-bots.json: {bot['id']}"))
            result[directory / prompt] = PROMPT.format(skill=automation["skill"]).encode()
        url = (f"{upstream['repository']}/tree/{upstream['commit']}/{upstream['subdirectory']}/{bot['sourcePath']}"
               if "sourcePath" in bot else bot["sourceUrl"])
        source = {"url": url, "creator": "Lauren Tan (poteto)", "attribution": bot["attribution"]}
        template = BotTemplate(bot["id"], bot["name"], bot["purpose"], source, tuple(uses), tuple(automations), bot.get("includePstack", False))
        result[directory / "template.json"] = json_text(template.to_json()).encode()
        result[directory / "SOUL.md"] = soul(bot, uses, template.include_pstack).encode()
        result[directory / "MEMORY.md"] = (MEMORY_HEAD + "- Scope, destinations and timezone must be chosen by the owner.\n").encode()
        skills = [bot_skill(bot, skill) for skill in bot["skills"]]
        skills += [upstream_skill(skill, skill["name"] not in automation_skills) for skill in wrapped]
        for path, data in skills:
            if path in names:
                raise ValueError(f"Duplicate bot skill: {path.parent.name}")
            names.add(path)
            result[path] = data
    return result
