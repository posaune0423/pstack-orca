---
name: benny-orca-dispatch
description: "Coordinate the original Benny triage/reproduce workflows through Orca."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# benny-orca-dispatch

Independently authored Orca workflow based on [benny's public behavior](https://github.com/cursor/plugins/tree/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/automations/benny); not an original skill export.

1. Read docs/benny-orca.md and the complete upstream setup, triage and reproduction skills.
2. Use only the authorized source channels, repo and verification entry point.
3. Track actual event/worker/PR IDs and keep new automations disabled until activated by the owner.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
