# Runtime adapter

Use this guide to select the tools, models and paths for the current host. Resolve the current file's real path before following relative resources. `<pstack>` is the real package directory containing `skills/`, `agents/` and this document.

The skills are worded for Claude Code, with Codex differences in its adapter. The build already replaced upstream's Cursor names, so read a skill's tool and path names as written and check them against the adapter for the host actually running this session. Use its tool schemas or explicit launch context as evidence. The model vendor alone does not identify the host.

| Host | Read |
| --- | --- |
| Cursor IDE or Cursor agent CLI | [cursor.md](cursor.md) |
| Claude Code | [claude-code.md](claude-code.md) |
| Codex CLI, Codex desktop or ChatGPT Work | [codex.md](codex.md) |
| Gemini CLI | [gemini.md](gemini.md) |
| Devin CLI | [devin.md](devin.md) |

If the session runs in Orca, also read [orca.md](orca.md). Orca supplies workspaces, bots, scheduling and cross-provider workers; it does not replace the host's native tools. If host detection is uncertain, use the exposed schemas, read files by path, inherit the current model and report capabilities that are unavailable.

For Antigravity, OpenCode, and other Agent Skills hosts, follow the common mappings with the tools that session exposes. The dynamic preload and its `allowed-tools` grant use Claude Code's syntax. On other hosts, use the manual resolver command in poteto-mode. Launch delegates only through authorized, exposed native tools or Orca orchestration. A Markdown agent file can supply a delegate prompt where the host supports one.

## Skills CLI installs

Skills CLI copies each selected skill folder. Resolve symlinks first and read files inside that folder, such as poteto-mode's `worker.md`, playbooks, and `scripts/resolve-models.ts`, directly. Look for a selected sibling at `../<name>/SKILL.md` from the skill folder.

For links that leave the installed folder and have no local target, look up the current skill by name under `skills` in the project's `skills-lock.json`. Resolve the link relative to the entry's `skillPath` in GitHub at the entry's `commit`. For example, the runtime adapter for `skills/poteto-mode/SKILL.md` is at `https://github.com/posaune0423/pstack-orca/blob/<commit>/docs/harness/runtime.md`. Follow package links at that same revision. If an older lock lacks a commit, run the [project update](../../README.md#shared-project-skills) to refresh it before relying on a pinned resource.

Read shared docs and agent prompts directly at the locked revision. For a workflow that needs a local package-only executable such as `scripts/pstack.ts` or a collection helper, use the full plugin or extract the inspected commit's source archive into a temporary directory for that run. See [GitHub's source archive docs](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives). The selected skill install and its updates require no package checkout.

## Common mappings

- Session system/developer instructions and the user's authorization take priority over every upstream workflow, worker prompt and adapter. A skill does not grant permission to send messages, spawn workers, merge, deploy or change app settings. The owner's [poteto-mode routing policy](poteto-models.md) authorizes Orca workers for configured cross-provider roles when delegation is permitted.
- Before following any pstack skill, including the one just invoked, check for the owner's edited copy at the project's `.claude/skills/<name>/SKILL.md`, then `~/.claude/skills/<name>/SKILL.md`. Follow the first one that has a runtime adapter line in place of the packaged skill, even if you have already read the packaged one, and resolve its relative links from `<pstack>/skills/<name>/`. A same-named skill without that line is unrelated.
- Otherwise read a named pstack skill from `<pstack>/skills/<name>/SKILL.md`. If native activation exists, use it; otherwise read the file. Preserve the skill's explicit-invocation setting where the host supports it. Do not run every skill on every turn.
- Use native file, shell, question and task-list tools only with accepted fields. When a question tool is absent, ask in text. Maintain the plan in text when a task-list tool is absent.
- Give each authorized delegate the absolute `skills/poteto-mode/worker.md` and relevant skill/agent paths. If the host has no named-agent registry, read `agents/poteto-agent.md` or `agents/comment-sicko.md` into its task prompt. Never assume a `subagent_type` exists.
- Read project `.pstack/models.json`, then `~/.config/pstack-orca/models.json`. An explicitly configured role wins over upstream example model slugs. With no portable setting, use the host's existing per-role configuration when valid; otherwise the role's default in `<pstack>/skills/setup-pstack/model-defaults.json`. A default that names a model this host cannot run, with no Orca worker to run it, means inherit the parent and say so. A model name is valid only for the provider that lists it. `/setup-pstack` writes this configuration.
- `inherit-parent` and `auto` mean omit model and effort overrides. A configured object has `agent` and can include `model` and its optional `effort`. A panel selection is a list of objects or aliases. Check the live model catalog before each launch. Do not silently substitute a same-vendor review for a requested independent-vendor review.
- A multi-vendor panel needs a runtime that can launch those providers, such as Orca. Without it, report that limitation and run only the supported review with the user's authorization. Sequential work is a fallback, not a claim of equivalent parallel or independent review.
- `/deslop`, `control-ui`, `control-cli` and a review bot are optional. Use an installed equivalent or ordinary forge tools (`gh`, `glab`) when they cover the same operation. Otherwise report the missing operation once and continue independent work. Do not invent `/deslop`, a browser tool or a successful review.
- Use only the current workspace's authorized transcripts. Request an explicit scope for a fleet healthcheck. A missing transcript capability is not permission to scan unrelated local chats.
- For `how-standalone`, `brainmaxxing-*` and `noodle-*`, read [the collection adapter](collections.md); activate sibling workflows within the same collection, using `deno run -A <pstack>/scripts/pstack.ts list --kind collections` to resolve names.
- The portable `worktree-audit.sh` only scans the explicitly supplied `PSTACK_TRANSCRIPTS_DIR`. Pass this workspace's own transcript folder (`~/.claude/projects/<slug>/` in Claude Code) or a scoped export, or leave it unset. Without chat history it reports `review-no-chat-history`, never `safe`. Its Git/PR checks remain unchanged.

These mappings override conflicting host-specific names, paths, default models and capability assumptions in a skill's text. All other requirements of the skill remain in effect.

## Orca worker dispatch

For a selection with a `model`, verify that the agent ID appears in `orca agent installed --json`. Check that `orca agent models --agent <id> --json` lists the model and, if set, the configured effort. If either check fails, the modeled entry is unavailable. Do not drop its model to launch it.

A project agent-only selection for an agent other than the current host requires an agent-only selection for the same ID in a supported role in `~/.config/pstack-orca/models.json`. A missing, unreadable, or malformed user-wide file cannot authorize the route. If the resolver fails, do not launch any project agent-only selection on an Orca worker.

Before launching any configured object with only an `agent`, verify that the ID appears in `orca agent installed --json` and that `orca agent models --agent <id> --json` returns `error.code` equal to `capability_unsupported`. When both checks pass, omit `--model` and `--effort` to let the agent choose its default. This also applies to a native route for a configured object. Check the source selection to distinguish that route from `inherit-parent` and `auto`.

If any applicable check fails, the route is unavailable. For an unavailable single role, use its fallback or inherit the parent model if there is no fallback. Report the choice. Report an unavailable panel seat as unavailable. A seat configured without a model does not count as an independent vendor in a multi-vendor panel.
