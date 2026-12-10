---
name: engineering-lead-chase
description: "Inspect tracked workers and PRs, unstick supported failures, and escalate concrete blockers. Use when the engineering-lead bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# engineering-lead-chase

1. Read current state for only the tracked workers, CI and reviews.
2. Update the task ledger and notify only for a blocker, merge-ready change or completed unit.

Preserve explicit anti-jobs and user authorization. Report only verified results.
