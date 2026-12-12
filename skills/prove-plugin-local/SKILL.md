---
name: prove-plugin-local
description: >-
  Validate and load a Claude Code or Codex plugin locally, then record
  which skills and MCP tools the host loaded.
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# Prove a plugin locally

## Validate the package

- Claude Code. Run `claude plugin validate ./my-plugin --strict` for the folder with `.claude-plugin/plugin.json`.
- Codex. Check root `plugin.json` and any `mcp.json` against the matching [plugin schema](https://agent-plugins.org/schemas/1.0.0/plugin.schema.json) and [MCP schema](https://agent-plugins.org/schemas/1.0.0/mcp.schema.json). For `.codex-plugin/plugin.json` compatibility packages, check the [Codex package format](https://developers.openai.com/plugins/build/plugins). Check that component paths resolve inside the plugin.

If the plugin bundles a stdio server, run `node --check` or the language's equivalent. Then send MCP `initialize`, `tools/list`, and one safe `tools/call` against the actual API.

## Load it locally

- Claude Code. Start `claude --plugin-dir ./my-plugin`. Check the Installed and Errors tabs under `/plugin`, invoke a bundled skill, and inspect MCP connections under `/mcp`. Run `/reload-plugins` after edits. See [Test and debug](https://code.claude.com/docs/en/plugins/create#test-and-debug).
- Codex. Put the plugin in a test repository and add it to `.agents/plugins/marketplace.json`. Give the entry a `./`-prefixed path from the marketplace root to the plugin. Restart the ChatGPT desktop app, install the plugin from that marketplace in the Plugins Directory, and test it in a new Codex chat. See [Install a local plugin](https://developers.openai.com/plugins/build/plugins#install-a-local-plugin-manually).

## Done when

Record paths, which checks passed or failed, and what the host loaded. If the target host or its plugin controls are unavailable, report the exact step that remains unverified.
