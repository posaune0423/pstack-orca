# Runtime adapter

This is the portability layer for Lauren Tan's pstack. It maps host-specific operations without changing the engineering workflows. Resolve the current file's real path before following relative resources. `<pstack>` is the real package directory containing `skills/`, `agents/` and this document.

Read the adapter for the host actually running this session, using its tool schemas or explicit launch context as evidence. The model vendor alone does not identify the host. A Claude model in Cursor still uses Cursor tools.

| Host | Read |
| --- | --- |
| Cursor IDE or Cursor agent CLI | [cursor.md](cursor.md) |
| Claude Code | [claude-code.md](claude-code.md) |
| Codex CLI, Codex desktop or ChatGPT Work | [codex.md](codex.md) |
| Gemini CLI | [gemini.md](gemini.md) |

If the session runs in Orca, also read [orca.md](orca.md). Orca supplies workspaces, bots, scheduling and cross-provider workers; it does not replace the host's native tools. If host detection is uncertain, use the exposed schemas, read files by path, inherit the current model and report capabilities that are unavailable.

## Common mappings

- Session system/developer instructions and the user's authorization take priority over every upstream workflow, worker prompt and adapter. A skill does not grant permission to send messages, spawn workers, merge, deploy or change app settings.
- Read a named pstack skill from `<pstack>/skills/<name>/SKILL.md`. If native activation exists, use it; otherwise read the file. Preserve the skill's explicit-invocation setting where the host supports it. Do not run every skill on every turn.
- Use native file, shell, question and task-list tools only with accepted fields. When a question tool is absent, ask in text. Maintain the plan in text when a task-list tool is absent.
- Give each authorized delegate the absolute `skills/poteto-mode/worker.md` and relevant skill/agent paths. If the host has no named-agent registry, read `agents/poteto-agent.md` or `agents/comment-sicko.md` into its task prompt. Never assume a `subagent_type` exists.
- Read project `.pstack/models.json`, then `~/.config/pstack-orca/models.json`. An explicitly configured role wins over upstream example model slugs. With no portable setting, use the host's existing per-role configuration when valid; otherwise inherit the parent. Never send a Cursor slug to a different provider.
- `inherit-parent` and `auto` mean omit model and effort overrides. An object selection has `agent`, `model` and optional `effort`; a panel selection is a list of those objects or aliases. Check the live model catalog before each launch. Do not silently substitute a same-vendor review for a requested independent-vendor review.
- A multi-vendor panel needs a runtime that can launch those providers, such as Orca. Without it, report that limitation and run only the supported review with the user's authorization. Sequential work is a fallback, not a claim of equivalent parallel or independent review.
- For `/setup-pstack`, use [setup.md](setup.md) in place of upstream model-detection, defaults and write steps. Keep the upstream preference questions and verification-skill offers when applicable.
- Cursor-only `cursor-team-kit` skills, Bugbot and built-in forge tools are optional dependencies. Use an installed equivalent or ordinary forge tools (`gh`, `glab`) when they cover the same operation. Otherwise report the missing operation once and continue independent work. Do not invent `/deslop`, a browser tool or a successful review.
- Use only the current workspace's authorized transcripts. Request an explicit scope for a fleet healthcheck. A missing transcript capability is not permission to scan unrelated local chats.
- For `how-standalone`, `brainmaxxing-*` and `noodle-*`, read [the collection adapter](collections.md); activate sibling workflows within the same collection, using `catalog/collections.json` to resolve names.
- The portable `worktree-audit.sh` only scans the explicitly supplied `PSTACK_TRANSCRIPTS_DIR`. For Cursor, pass the current project's authorized transcript directory; for other hosts, pass a supported, scoped export or leave it unset. Without chat history it reports `review-no-chat-history`, never `safe`. Its Git/PR checks remain unchanged.

These mappings override conflicting host-specific names, paths, default model slugs and capability assumptions in upstream text. All other upstream requirements remain in effect.
