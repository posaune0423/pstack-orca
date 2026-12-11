---
name: benny-reproduce-and-fix-issues
description: "Reproduce triaged Slack bugs through a configured app-control adapter, verify existing fixes, and open a bounded draft pull request only after before-and-after proof. Use only from the configured Benny repro automation."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

Read [Benny on Orca](../../docs/benny-orca.md), then the [complete original workflow](../../vendor/pstack/automations/benny/skills/reproduce-and-fix-issues/SKILL.md). Keep the original reproduction, thread-routing and draft-fix policy.
