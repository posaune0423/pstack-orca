---
name: engineering-lead-pr-attribution
description: "Prepare PR identity and attribution using verified account information. Use when the engineering-lead bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# engineering-lead-pr-attribution

1. Read repository contribution rules and the actual authenticated forge identity.
2. Keep the requesting human's attribution accurate; add a co-author only with a verified name/email and appropriate consent.
3. Never spoof an identity, guess an email or claim a bot account exists.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
