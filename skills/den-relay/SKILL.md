---
name: den-relay
description: "Relay an authorized family request and summarize actual bot responses."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# den-relay

Independently authored Orca workflow based on [den's public behavior](https://x.ai/bot/0aEcF7mtG_zsDWXEUeOGx); not an original skill export.

1. Verify the named bot identities and the permitted recipients before any message.
2. Prepare one concise ask per permitted bot; send only when the owner's authorization covers it.
3. Brief the parent with actual replies, missing replies and open decisions without inventing family facts.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
