---
name: den-relay
description: "Relay an authorized family request and summarize actual bot responses. Use when the den bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# den-relay

1. Verify the named bot identities and the permitted recipients before any message.
2. Prepare one concise ask per permitted bot; send only when the owner's authorization covers it.
3. Brief the parent with actual replies, missing replies and open decisions without inventing family facts.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
