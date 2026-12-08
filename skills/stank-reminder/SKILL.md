---
name: stank-reminder
description: "Give a single brief shower reminder only when it is still useful."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# stank-reminder

Independently authored Orca workflow based on [stank's public behavior](https://x.ai/bot/FuUabKAg1U5Hyi39TvpTi); not an original skill export.

1. Check the permitted same-day context for an existing completion report.
2. If a reminder is still appropriate, produce one concise line.
3. Do not expand into fitness/skincare advice or infer a medical condition.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
