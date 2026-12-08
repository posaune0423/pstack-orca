---
name: prove-plugin-local
description: "Verify that an agent plugin really loads locally. Use when the tinkabot bot is given this task, or when an automation prompt names this skill."
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# prove-plugin-local

1. Read the installed host's manifest and validation requirements.
2. Validate the package and exercise its minimal tool path without altering the owner's global configuration by default.
3. Record actual loaded skills/tools and limitations; a valid JSON file alone does not prove loading.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
