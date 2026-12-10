---
name: design-orca-bot
description: Design one focused Orca bot with a clear job, voice, anti-jobs, reviewed Soul, minimal tools, and explicit wake conditions. Use when the user asks to create or configure an Orca bot.
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# Design an Orca bot

1. Identify one job. Inspect the user's existing requirements and `orca bot list --json` before asking for facts already available. Ask only for missing decisions: what starts it, the result, its audience, and actions it must never take. A bot that drafts does not send; a bot that scouts does not post.
2. Write a reviewable SOUL with the job, inputs, outputs, evidence standard, quiet/no-op behavior, voice and anti-jobs. Match the user's requested language. Keep broad tooling out of the Soul unless it changes the bot's decisions.
   State the job in the SOUL's first paragraph so it appears in `orca bot list`. Tell the bot to check its job and permissions first. For work another listed bot owns, send a handoff, or a question if only an answer is needed.
   If the bot owns the work but lacks permission, ask the user for authorization. If no reachable bot owns it, tell the user. Reserve workers for code work the bot owns and has permission to do.
3. For a coding bot, name the poteto-mode skill and its worker file in the Soul by real absolute path. Require verification, small scope and evidence. Do not force an unavailable model or a particular CLI.
4. Choose the smallest tool set and an installed agent from `orca agent installed --json`. Use live provider model IDs only when the user wants an override. Explain any missing capability. A template never contains a credential.
5. Propose the new bot through `orca bot create --offer --name '<name>' --purpose '<one sentence>' --agent <detected-id> --json`. Creation occurs only when the owner accepts the Orca card. Do not manufacture a bot ID or runtime-owned bot.json.
6. Once the bot exists, apply the reviewed SOUL and skills to its actual folder. Put each skill in `skills/<name>/SKILL.md` as a real folder, never a link and never under `.claude/skills` or `.agents/skills`; Orca links it for the agents. Name each skill's file path in the Soul and in every automation prompt, so a run that nobody types into still finds it. Preserve existing content; explicitly back up an owner-approved SOUL replacement. Let Orca manage AGENTS.md, CLAUDE.md and bot.json.
7. Add only the wake conditions the job needs. For a schedule, specify the IANA timezone and initially register it disabled for review. For an event/webhook, inspect the installed Orca guide and supported trigger options. Enable fleet-wide scans only within the owner's authorized scope.
8. Verify the live bot's identity, SOUL, skill discovery, tools, route, model and automation state. Exercise a harmless input when authorized. Distinguish generated files, installed configuration and a successful live run.

Create a shareable template only when requested. Include its Soul, skills, seed memory and wake conditions.
