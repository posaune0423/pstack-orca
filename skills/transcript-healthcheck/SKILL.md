---
name: transcript-healthcheck
description: "Use when auditing Orca bot fleet transcripts for user friction, proposing new skills/bots/automations from repeated corrections, or running the standing transcript-healthcheck automation."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# Transcript healthcheck

Scan Orca bot transcripts from the authorized chats for user friction in a time window. Propose new skills, bots, or automations only when evidence supports them. Do not create anything until the user picks a proposal.

## When to run

- the standing `transcript-healthcheck` automation fires
- the user asks for a fleet checkup, friction audit, or "what should we automate"
- first run after this skill is imported (offer cadence then)

## Window and corpus

Default window is the last 24 hours. If a automation or the user names another cadence, use that window instead.

Use only the bot chats or exported transcripts the owner authorized:

- Use the selected bot's chat inventory (`orca bot chats`) and the history available to this host or supplied by its owner.
- Skip worker-only transcripts.
- Order chats by observed activity time.
- Keep each chat's bot name and id with the findings.

State the window and bot count back before mining.

## How to mine (recall-shaped)

When delegation is authorized, split the selected chats between workers. Otherwise read them in this session.

Each subagent returns one block per bot that had user traffic in the window:

- bot name and id
- user goals in the window (short)
- friction signals with short quotes or paraphrases (cite approx turn or timestamp if present)
- repeated corrections or re-asks
- misunderstandings (bot did X, user wanted Y)
- candidate gaps: skill / bot / automation, one line each, or `none`

Friction to look for:

- frustration, sarcasm, "stop", "wrong", "i said", "undo", "not what i meant"
- same instruction restated
- user doing work the bot should own
- bot asking preference questions an experiment could settle
- quiet failure (user abandons a thread)

Skip bots with no user messages in the window. Null is a finding.

## Report

Lead with a capsule (at most 5 bullets). Then a short list of proposals, each tagged `skill` | `bot` | `automation`, with the evidence line that earned it. Then "no change" bots in one line if useful.

Stay quiet when the automation fires and there is nothing to propose. Do not send "(no change.)".

Offer to implement only after the user picks. Do not create bots, write skills, or create automations from this report alone.

## First-run cadence

On first import, ask once what cadence they want (default weekday morning). Create or update the standing automation named `transcript-healthcheck` to match. Do not ask again every run.
