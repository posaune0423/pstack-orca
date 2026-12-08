---
name: engineering-lead-chase
description: "Inspect tracked workers and PRs, unstick supported failures, and escalate concrete blockers. Use when the engineering-lead bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# engineering-lead-chase

1. Read current state for only the tracked workers, CI and reviews.
2. Apply authorized follow-ups to the existing owner; create a replacement only when necessary.
3. Update the task ledger and notify only for a blocker, merge-ready change or completed unit.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
