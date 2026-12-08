---
name: bond-mission
description: "Run one bounded confidential transformation with an auditable cleanup boundary. Use when the bond bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# bond-mission

1. Define the input, transformation, permitted destination and cleanup scope.
2. Perform only that transformation without persisting payload facts in memory or recaps.
3. Verify the output, record a payload-free audit and remove only authorized task-owned temporary files.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
