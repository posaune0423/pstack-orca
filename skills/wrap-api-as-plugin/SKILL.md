---
name: wrap-api-as-plugin
description: >-
  Wrap an HTTP API or OpenAPI spec as a Claude Code or Codex plugin with MCP
  tools and skills. Use before scaffolding.
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# Wrap an API as a plugin

## Data shape first

Name the domain type before any files. One line, e.g. `FxQuote = { amount, base, date, rates }` or `PokemonSummary = { id, name, height, weight, types }`.
Organize tools around that shape, not around whatever the upstream JSON dumps.

## Choose the host and package format

- Claude Code uses `.claude-plugin/plugin.json` and, when needed, a root `.mcp.json`. Add agents, hooks, or commands only when the workflow needs them. See the [Claude Code manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference).
- Codex uses portable Agent Plugins by default. Put the schema-bearing `plugin.json` at the root and add `mcp.json` for MCP. For an existing compatibility package, use `.codex-plugin/plugin.json` and `.mcp.json`. See [Package your plugin](https://developers.openai.com/plugins/build/plugins).

## Scaffold (smallest)

1. Give the chosen manifest a stable kebab-case `name`, a description, a version, and an author in the host's documented format.
2. Configure MCP in the chosen host's format. For stdio, point `command` and `args` at the bundled server. Resolve packaged paths with `${CLAUDE_PLUGIN_ROOT}` in Claude Code and `${PLUGIN_ROOT}` in Codex's portable MCP config. Portable `mcp.json` requires its own schema and transport type.
3. Add one thin skill at `skills/<name>/SKILL.md`. Its description says when to call the tools. Never invent API data in the skill.
4. For a public no-auth HTTP API, start with a small stdio MCP server using JSON-RPC and `fetch`. Add an SDK when the implementation needs it.
5. For authenticated APIs, use the selected client's documented secret configuration. Verify authenticated access locally. Keep secret values outside the package.

## Repo work

Non-trivial repo edits go to an authorized Orca worker. Do not clone product monorepos onto the agent machine for scaffolding.

## Prove + publish

Run `prove-plugin-local`. When the owner asks to list the plugin, use `publish-plugin` to choose the host's distribution route and obtain approval.

## Do not

- Submit anywhere without an explicit owner ask + approve gate
- Paste secrets into chat
- Build host-product Slack bot accounts
