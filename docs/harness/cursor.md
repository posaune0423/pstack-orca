# Cursor

Install through `.cursor-plugin/plugin.json`, or link the skills into a project:

```sh
deno run -A scripts/pstack.ts install --target cursor --project /absolute/project
```

Invoke `/poteto-mode`. The plugin's name here is `pstack-orca`; do not enable it together with an upstream `pstack` install, since the skill names are the same.

The skills are worded for Claude Code. On Cursor, a "subagent" is the `Task` tool, the question tool is `AskQuestion`, `.claude/skills/` is `.cursor/skills/`, and a role value such as `opus xhigh` is the matching slug in the live model catalog. Use a field only where the current schema accepts it.
