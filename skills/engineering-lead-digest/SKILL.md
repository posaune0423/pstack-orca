---
name: engineering-lead-digest
description: "Produce an evidence-based compact engineering digest. Use when the engineering-lead bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# engineering-lead-digest

1. Read the current tracked ledger and verified PR/CI state.
2. Summarize completed, blocked and next actions with links and an explicit owner.
3. Do not manufacture activity counts, silently mark abandoned work done or spam healthy-task updates.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
