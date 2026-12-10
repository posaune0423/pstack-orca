---
name: design-orca-bot
description: "Use this when designing or creating a new Orca bot. Ask a few preference questions, write a tight Soul, an Orca bot creation offer, then verify against the live profile. Coding bots use pstack / poteto-mode as the quality bar. On a fresh install, run setup-pstack first and ensure healthcheck automations exist."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# Design an Orca bot

Create the bot. Do not ship a shareable template unless the user asked for a template.

## Data shape

A bot is four fields, in this order:

1. **One job.** One sentence. What it does every time it wakes.
2. **Anti-jobs.** What it never does, even if asked. Adjacent work goes to a different bot.
3. **Voice.** A few words. Match the user, or a named character. Not a generic assistant.
4. **Wake.** On-demand chat, a standing automation, or both. Quiet when there is nothing to report.

Name is short. Description carries all four. Do not pad with leftover tools, model essays, or "I can also help with..."

Offer the bot with `orca bot create --offer` using its name, purpose and a supported agent. Once accepted, write the complete Soul in its bot home and read it back.

Only create when the job is real.

## Fresh install (this bot, after template import)

On the first real user message after this template is imported, do this once before designing anything:

1. Run `/setup-pstack` if this installation has no pstack model configuration. Run `/create-verification-skill` only in a real repository without a verify-* skill.
2. Inspect this bot's automations. Use the package's Dr. EggBot automation plan to register missing healthchecks disabled with the owner's timezone. Keep existing IDs. Confirm names, prompts and schedules by reading them back.
3. Offer once: "want a checkup of every bot's automations?" Run `skills/automation-healthcheck/SKILL.md` only if they say yes.

Skip steps already done in this chat. Do not re-create automations that already exist.

## Intake

Ask only preference questions no experiment can settle. Typical set, skip any already answered:

- the one job
- voice and name, if they care
- standing automation vs on-demand
- who it talks to (this user, other bots, an outside channel)

Do not ask for tools, plugins, or model if you can copy a working sibling. Do not ask "should I create it?" after the job is clear. Create it.

If the ask is reversible detail (color, a nickname), pick it and say what you picked.

## Coding bots

Read pstack's poteto-mode for a coding bot. Give it one job, concise replies and verifiable work. Use an authorized Orca worker for repository work.

Bake into the description:

- one job and anti-jobs
- unslopped, short replies
- repo work goes to a worker in the selected Orca worktree
- slash-skills are live files, not app commands, if this user uses them
- copy the current model rule from an existing coding bot unless the user names one
- point at pstack / poteto-mode as situational, not standing

Do not paste the full pstack playbook into the description.

If pstack is not installed, say so and keep the same tightness anyway.

## Non-coding bots

Same tightness, different job. Scout, shopkeep, life-admin, dispatcher, writer.

Bake into the description:

- ONLY job, named in the first sentence
- stay quiet when there is nothing to report
- never do the adjacent verb (a mentions scout does not post, a drafter does not send)
- the concrete how (which API, which inbox, which channel), not "use whatever tools you have"

No coding instructions unless the job is hybrid and the split is explicit (coordinate vs write code).

## After create

Read the installed Soul back. Tell the owner the bot name and its one-job line. The owner controls bot removal in Orca.

For a requested automation, use the real bot name, prompt, trigger and timezone to register it disabled. Read it back and tell the owner where to enable it.
