# Orca services

Use `orca` for Orca state, independently of whether the current agent is Cursor, Claude Code, Codex or Gemini. Before using a subsystem, read its installed, version-matched guide:

```sh
orca skills get orca-cli
orca skills get orca-cli --reference references/bots.md
orca skills get orca-cli --reference references/automations.md
```

Only read the relevant reference. For supervised or cross-provider workers, read `orca skills get orchestration`; use that guide's exact `worker-start`, dispatch and completion protocol. Keep the kickoff's absolute worker/skill paths. Native subagents remain suitable for authorized same-host research; use Orca workers when a different provider or managed worktree is required. Never use a terminal to bypass a denied tool, sandbox, consent or runtime connection.

| Grok/Cursor operation | Orca operation |
| --- | --- |
| `CreateAgent` | `orca bot create --offer --name ... --purpose ... --agent ... --json`; it proposes a card, and the owner accepts creation |
| Read bot roster | `orca bot list --json` |
| Read reachable bot chat inventory | `orca bot chats --bot <name> --json`; inventory is not a full transcript |
| Routine create/update | `orca automations create` / `edit` using current `--help`; import schedules disabled with an explicit timezone |
| Fleet routine inspection | `orca automations list --json`, then `show` / `runs` for the selected IDs |
| Model detection | `orca agent installed --json` and `orca agent models --agent <id> --json` |
| Cross-provider delegation | The installed `orchestration` guide, using detected provider/model IDs |
| Bot reply | `orca bot reply` in a run with a verified reply destination, or its final message |

## Dr. Eggbot and existing bot files

This package supplies an independently authored Orca counterpart to Dr. Eggbot's publicly described behavior. It is not an export of Lauren Tan's unavailable original four skill bodies. `scripts/import_recipe.py` preserves an owner-supplied original recipe separately when one is available.

`bot.json`, `AGENTS.md` and `CLAUDE.md` are runtime-owned. Do not generate or replace them. Install only reviewed `SOUL.md`, portable skills, seed memory and routine prompts into an already created bot. Preserve existing memory and back up an explicitly replaced SOUL. The package's `template.json` is an installer manifest, not a claim of a native Orca marketplace format.

## make-bot-ui

For an Orca bot, replace the upstream Grok-specific routine and sender-key steps. Read the installed automation reference and current webhook help. Current Orca exposes `automations create --on 'webhook ...'` for supported webhook events; discover the accepted event/filter fields first. Use the owner-facing Orca URL/key handoff the installed guide documents. Never invent a `SendToUser` tool, hardcode `api2.cursor.sh`, retrieve an app credential from disk, or place a sender key in chat or browser code. If the installed Orca cannot create the webhook, stop the dependent webhook setup and report the exact missing capability. The UI, server-side secret handling and supported Tailscale steps remain applicable.

## Benny

Read [the Benny adapter](../benny-orca.md) before its `FOR_AGENTS.md` or setup skill. Its triage and reproduce/fix rubrics remain upstream text. Configure Orca events/schedules, source channels and repo targets through the supported CLI instead of enabling Cursor Automations or writing `.cursor/settings.json` for a different host. Do not silently convert a draft-only fix policy into an automatic merge.
