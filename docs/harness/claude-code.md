# Claude Code

Load the plugin with `claude --plugin-dir /absolute/pstack-orca`, or install its marketplace entry. Skills use `/pstack-orca:<name>` with the plugin install. A direct `.claude/skills/` install uses `/name`.

| In a skill | Claude Code |
| --- | --- |
| "subagent", "spawn a subagent" | The `Agent` tool |
| The question tool | `AskUserQuestion` if available; otherwise text |
| `subagent_type: "poteto-agent"`, `"comment-sicko"` | `pstack-orca:poteto-agent`, `pstack-orca:comment-sicko` when registered; otherwise a general agent with the corresponding agent file in its prompt |
| A read-only subagent, `subagent_type: "Explore"` | As written, plus explicit no-edit instructions and an unchanged-worktree check |
| `isolation: "worktree"` | As written. A worktree does not provide a remote machine; use an Orca worker when the task needs one. |
| A role value such as `opus xhigh` | `model: "opus"` and `effort: "xhigh"`, when the `Agent` schema accepts them |
| `inherit-parent`, `auto` | Omit `model` and `effort` |
| A task list | `TodoWrite` when available |

Use `model` and `effort` only when accepted by the installed Agent schema. When only the current model is available, inherit it. Native Claude subagents do not become Codex or Gemini by receiving their model IDs; use authorized Orca workers for cross-provider work.

The model configuration is `.pstack/models.json` or `~/.config/pstack-orca/models.json`. Poteto-mode resolves it during slash-command expansion using [dynamic context injection](https://code.claude.com/docs/en/skills#inject-dynamic-context). Inspect only this workspace's authorized transcript folder, never all of `~/.claude/projects/`.
