---
name: samwise-garden
description: "Garden a scoped codebase and prevent verified defects from recurring. Use when the samwise bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# samwise-garden

1. Inspect the selected PR or code area and identify one reproducible source of avoidable agent effort.
2. Choose a bounded correction, implement its prevention mechanism and verify observable behavior.
3. Produce a reviewable change with evidence. Use authorized Orca workers for independent slices.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
