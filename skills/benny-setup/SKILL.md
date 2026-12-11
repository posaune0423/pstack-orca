---
name: benny-setup
description: "Configure Benny and prepare its triage and repro automations. Use when installing Benny or changing its Slack, tracker, repository, routing, control, model, or budget settings."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

Read [Benny on Orca](../../docs/benny-orca.md), then the [complete original workflow](../../vendor/pstack/automations/benny/skills/setup-benny/SKILL.md). Keep the original reproduction, thread-routing and draft-fix policy.
