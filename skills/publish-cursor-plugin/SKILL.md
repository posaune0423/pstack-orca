---
name: publish-cursor-plugin
description: "Prepare and publish an agent plugin through the selected host's supported route."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow.

# publish-cursor-plugin

Independently authored Orca workflow based on [tinkabot's public behavior](https://grok.com/marketplace/bots/tinkabot); not an original skill export.

1. Confirm the target host, destination, owner authorization and service affiliation only where the publishing route requires it.
2. Run the actual package checks and prepare a reviewable release with license, provenance and credential-free assets.
3. Use supported publication APIs only after authorization. For Orca, follow the installed plugin-authoring guide; do not submit to Cursor by default.

Use supported native tools and the Orca adapter. Preserve explicit anti-jobs and user authorization. Do not invent connector access or successful live results.
