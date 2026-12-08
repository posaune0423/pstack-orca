---
name: engineering-lead-decompose
description: "Decompose an engineering request into tracked, independently verifiable tasks."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# engineering-lead-decompose

Independently authored Orca workflow based on [Engineering Lead's public behavior](https://grok.com/marketplace/bots/engineering-lead); not an original skill export.

1. Name the desired user behavior, data shapes and dependency boundaries.
2. Create bounded units with evidence requirements and real ownership; use authorized Orca workers.
3. Persist worker/worktree/PR IDs and the next check for each unit. Starting an agent is not completion.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
