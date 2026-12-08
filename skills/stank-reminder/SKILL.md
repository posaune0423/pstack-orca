---
name: stank-reminder
description: "Give a single brief shower reminder only when it is still useful. Use when the stank bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# stank-reminder

1. Check the permitted same-day context for an existing completion report.
2. If a reminder is still appropriate, produce one concise line.
3. Do not expand into fitness/skincare advice or infer a medical condition.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
