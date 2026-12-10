# Gemini CLI

Install as an extension with `gemini extensions link /absolute/pstack-orca`, or link the skills into a project:

```sh
deno run -A scripts/pstack.ts install --target gemini --project /absolute/project
```

Gemini discovers `skills/` in an extension and `.gemini/skills/` in a project. Use `/skills list`, then ask Gemini to activate `poteto-mode`, or use its `activate_skill` tool.

The skills are worded for Claude Code. On Gemini CLI:

| In a skill | Gemini CLI |
| --- | --- |
| "subagent" | A supported custom subagent or `generalist`, when exposed and authorized. With none, work in sequence and say so. |
| `poteto-agent`, `comment-sicko` | Registered extension subagents, or the agent file included in a general delegate's prompt |
| The question tool | The current question tool when available; otherwise text |
| A role value such as `opus xhigh` | A Claude model name does not exist here. Inherit the current model. |

Do not enable preview settings, change policy or grant tool consent automatically. A panel across vendors needs Orca workers.
