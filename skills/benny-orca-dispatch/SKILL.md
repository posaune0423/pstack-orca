---
name: benny-orca-dispatch
description: "Coordinate the original Benny triage/reproduce workflows through Orca. Use when the benny bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# benny-orca-dispatch

1. Read `skills/benny-setup/SKILL.md`, `skills/benny-triage-issue-reports/SKILL.md` and `skills/benny-reproduce-and-fix-issues/SKILL.md` in the bot folder. Each leads to Benny on Orca and to the complete upstream skill.
2. Use only the authorized source channels, repo and verification entry point.
3. Track actual event/worker/PR IDs and keep new automations disabled until activated by the owner.

Preserve explicit anti-jobs and user authorization. Report only verified results.
