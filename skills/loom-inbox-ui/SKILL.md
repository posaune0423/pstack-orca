---
name: loom-inbox-ui
description: "Build an owner-scoped email thread UI with a supported event boundary. Use when the loom bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# loom-inbox-ui

1. Establish the owner's inbox workflow and the connector's actual read/draft capabilities.
2. Use server-side secrets and the installed Orca webhook guide; do not put mailbox data or credentials in public URLs.
3. Verify a harmless selected thread and ensure UI actions cannot send or destructively modify mail.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
