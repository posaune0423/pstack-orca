---
name: engineering-lead-decompose
description: "Decompose an engineering request into tracked, independently verifiable tasks. Use when the engineering-lead bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# engineering-lead-decompose

1. Name the desired user behavior, data shapes and dependency boundaries.
2. Create bounded units with evidence requirements and real ownership; use authorized Orca workers.
3. Persist worker/worktree/PR IDs and the next check for each unit. Starting an agent is not completion.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
