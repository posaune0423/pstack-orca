# Codex

Install skills into the supported `.agents/skills/` discovery path:

```sh
python3 scripts/pstack.py install --target codex --project /absolute/project
```

Invoke `$poteto-mode` or select the skill in the host's skill picker. If plugin installation adds a namespace, use the name displayed by that host. Resolve symlink targets before relative reads.

| Upstream | Codex |
| --- | --- |
| `Task` | `spawn_agent` only when exposed and authorized; otherwise sequential work |
| Named `subagent_type` | An accepted `agent_type`, or a general agent with the named agent file in its prompt |
| `run_in_background` | Omit; native subagents already report asynchronously |
| `readonly` | Supported sandbox/agent settings, or a no-edit prompt and a diff check |
| `AskQuestion` | The exposed request-user-input tool; otherwise text |
| `Grep`, `Glob`, `Read`, `Bash` | Native file/shell tools, usually `rg` and the execution tool |
| Cursor custom mode | Explicit skill invocation or the host's persistent instruction mechanism when the user requested persistence |

Some Codex hosts permit model overrides only on fresh agents and forbid them with inherited conversation history. Follow the current host's exact schema and policy. Do not assume `model`, `reasoning_effort`, `fork_turns` or filesystem isolation fields exist in every host.

These Markdown agent files are prompt resources; this package does not claim Codex auto-registers `agents/*.md`. Read them into a supported delegate's task. For provider-diverse workers use the Orca adapter, not a fabricated Codex model ID.

ChatGPT Work's managed personal-skill operations have their own storage rules. This repository install targets external project/local CLI discovery; it does not claim to install a personal skill in the ChatGPT skill directory.
