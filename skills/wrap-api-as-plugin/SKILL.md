---
name: wrap-api-as-plugin
description: "Wrap an API as a minimal host-compatible plugin. Use when the tinkabot bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# wrap-api-as-plugin

1. Read the supplied API contract; name request, response and error shapes.
2. Select the host's real plugin/MCP packaging and create only the needed tools and skills.
3. Keep credentials in supported secret storage and verify a harmless request before reporting completion.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
