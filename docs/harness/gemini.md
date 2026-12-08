# Gemini CLI

Install as an extension using `gemini extensions link /absolute/pstack-orca`, or link project skills:

```sh
python3 scripts/pstack.py install --target gemini --project /absolute/project
```

Gemini discovers `skills/` in an extension and `.gemini/skills/` in a project. Its `.agents/skills/` alias may also discover a Codex installation; avoid installing a second different version under the same skill names. Use `/skills list`, then ask Gemini to activate `poteto-mode`, or use its `activate_skill` tool. Gemini's skill activation may request directory consent.

| In a skill | Gemini CLI |
| --- | --- |
| "subagent" | A supported custom subagent or `generalist` when exposed and authorized |
| `poteto-agent`, `comment-sicko` | Registered extension subagents, or the agent file included in a general delegate's prompt |
| `Read`, `Grep`, `Bash` | `read_file`, `grep_search`, `run_shell_command` when exposed |
| Todo list | `write_todos` when exposed |
| The question tool | The current question tool when available; otherwise text |
| Explicit skill invoke | `activate_skill` with a discovered skill name; otherwise read the actual file |

Custom subagents are version-dependent. Do not enable preview settings, change policy or grant tool consent automatically. With no delegation tool, execute sequentially and identify the missing feature. Agent definitions omit a fixed model so Gemini inherits its current model. Never pass a Claude model name to Gemini.

Use Orca's live model catalog and worker system for an authorized Claude/Codex/Gemini panel. Cross-vendor judgment is not achievable by renaming a Gemini subagent.

References: https://geminicli.com/docs/cli/skills/ · https://geminicli.com/docs/extensions/ · https://geminicli.com/docs/core/subagents/
