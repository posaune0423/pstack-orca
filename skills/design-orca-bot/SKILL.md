---
name: design-orca-bot
description: Design one focused Orca bot with a clear job, voice, anti-jobs, reviewed persona, minimal tools, and explicit wake conditions. Use when the user asks to create or configure an Orca bot.
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# Design an Orca bot

1. Identify one job. Inspect the user's existing requirements and `orca bot list --json` before asking for facts already available. Ask only for missing decisions: what starts it, the result, its audience, and actions it must never take. A bot that drafts does not send; a bot that scouts does not post.
2. Write a reviewable SOUL with the job, inputs, outputs, evidence standard, quiet/no-op behavior, voice and anti-jobs. Match the user's requested language. Keep broad tooling out of the persona unless it changes the bot's decisions.
3. For a coding bot, reference the installed poteto-mode skill and its worker file by real absolute path. Require verification, small scope and evidence. Do not force an unavailable model or a particular CLI.
4. Choose the smallest tool set and an installed agent from `orca agent installed --json`. Use live provider model IDs only when the user wants an override. Explain any missing capability. A template never contains a credential.
5. Propose the new bot through `orca bot create --offer --name '<name>' --purpose '<one sentence>' --agent <detected-id> --json`. Creation occurs only when the owner accepts the Orca card. Do not manufacture a bot ID or runtime-owned bot.json.
6. Once the bot exists, apply the reviewed SOUL and skills to its actual folder. Preserve existing content; explicitly back up an owner-approved SOUL replacement. Let Orca manage AGENTS.md, CLAUDE.md and bot.json.
7. Add only the wake conditions the job needs. For a schedule, specify the IANA timezone and initially register it disabled for review. For an event/webhook, inspect the installed Orca guide and supported trigger options. Enable fleet-wide scans only within the owner's authorized scope.
8. Verify the live bot's identity, SOUL, skill discovery, tools, route, model and automation state. Exercise a harmless input when authorized. Distinguish generated files, installed configuration and a successful live run.

Create a shareable template only when requested. Include its persona, skills, seed memory and wake conditions.
