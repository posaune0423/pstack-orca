# Claude Code

Load the plugin with `claude --plugin-dir /absolute/pstack-orca`, or install its marketplace entry. Skills use `/pstack-orca:<name>` with the plugin install. A direct `.claude/skills/` install uses `/name`.

| Upstream | Claude Code |
| --- | --- |
| `Task` | The current `Agent` tool; use `Task` only on versions that expose that name |
| `AskQuestion` | `AskUserQuestion` if available; otherwise text |
| `poteto-agent`, `comment-sicko` | `pstack-orca:poteto-agent`, `pstack-orca:comment-sicko` when registered; otherwise a general agent with the corresponding agent file in its prompt |
| `readonly: true` | A read-only agent when supported; otherwise explicit no-edit instructions and an unchanged-worktree check |
| `environment: cloud` | An isolated worktree only when local isolation satisfies the task; a worktree does not provide a remote machine |
| `file_attachments` | Absolute file paths in the brief |
| Task list | `TodoWrite` when available |

Use `model` and `effort` only when accepted by the installed Agent schema. Discover supported model names; do not map every Claude family to `opus`. When only the current model is available, inherit it. Native Claude subagents do not become Codex or Gemini by receiving their model IDs; use authorized Orca workers for cross-provider work.

The portable config is `.pstack/models.json`. Existing `~/.claude/rules/pstack-models.md` may still supply valid local choices. Use `.claude/skills/` for newly authored Claude-specific skills. Inspect only this workspace's authorized Claude transcript, never all of `~/.claude/projects/`.
