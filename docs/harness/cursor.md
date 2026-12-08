# Cursor

The skills are worded for Claude Code. On Cursor, a "subagent" is the `Task` tool, the question tool is `AskQuestion`, `.claude/skills/` is `.cursor/skills/`, and a role value such as `opus xhigh` is the matching slug in the live model catalog. Use a field only where the current schema accepts it.

Install through `.cursor-plugin/plugin.json` or run:

```sh
python3 scripts/pstack.py install --target cursor --project /absolute/project
```

Invoke `/poteto-mode`. Read the local skill directly when the current Cursor version does not discover it. Cursor Automations remain available on Cursor; in Orca, use the Orca adapter for Orca-managed bots and schedules.

The repository's plugin name is `pstack-orca`. Upstream references to enabling the `pstack` plugin mean `pstack-orca` for this distribution. Keep an existing upstream pstack install separate and avoid enabling duplicate same-name skills together.
