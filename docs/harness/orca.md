# Orca services

Use `orca` for Orca state, independently of whether the current agent is Cursor, Claude Code, Codex or Gemini. Before using a subsystem, read its installed, version-matched guide:

```sh
orca skills get orca-cli
orca skills get orca-cli --reference references/bots.md
orca skills get orca-cli --reference references/automations.md
```

Only read the relevant reference. For supervised or cross-provider workers, read `orca skills get orchestration`; use that guide's exact `worker-start`, dispatch and completion protocol. Keep the kickoff's absolute worker/skill paths. Native subagents remain suitable for authorized same-host research; use Orca workers when a different provider or managed worktree is required. Never use a terminal to bypass a denied tool, sandbox, consent or runtime connection.

| Task | Orca command |
| --- | --- |
| Create a bot | `orca bot create --offer --name ... --purpose ... --agent ... --json`; it proposes a card, and the owner accepts creation |
| Read bot roster | `orca bot list --json` |
| Read reachable bot chat inventory | `orca bot chats --bot <name> --json`; inventory is not a full transcript |
| Create or change an automation | `orca automations create` / `edit` using current `--help`; import schedules disabled with an explicit timezone |
| Inspect automations across bots | `orca automations list --json`, then `show` / `runs` for the selected IDs |
| Model detection | `orca agent installed --json` and `orca agent models --agent <id> --json` |
| Cross-provider delegation | The installed `orchestration` guide, using detected provider/model IDs |
| Bot reply | `orca bot reply` in a run with a verified reply destination, or its final message |
| Wake up later (what the skills call `/loop` or a wake mechanism) | `orca automations create --bot <bot> --name <name> --once --by <ISO time> --prompt <text>`: a one-time wait that is deleted after it runs. Add `--on "<source>.<event> …"` to wake on an event first. |
| Wait on a pull request's next step (CI, review, merge) | `orca automations watch-pr <owner/repo#n> --bot <bot> --prompt <text>`, run again after each fix for a fresh wait |
| Read earlier chats and transcripts | `orca bot chats --bot <bot> --json` for a bot's chats; `orca agent read <session id>` for what one agent said; `orca search <query>` for the full text of indexed sessions. Read only what the owner authorized. |
| Ask another bot for something | `orca orchestration send --to bot:<name> --type question --subject <text> --body <text>` (or `--type handoff`). The answer comes back as mail. |
| Track work, a decision or a hand-over | `orca bot item add`, `set`, `comment`, `done`; `orca bot item reassign` gives an item to another bot or the owner. Work state belongs in items, not in MEMORY.md. |
| A tool only this bot needs (an MCP server) | `orca bot tools` to list; `orca bot tools add <url or command> --name <name>`, then, for a server that signs in through a browser, `orca bot tools connect <name>` |
| A sign-in to Slack, GitHub, Linear or Google | `orca bot connectors` to see what is connected; `orca bot connectors --offer <service>` shows the owner a Connect card. A bot never handles the credentials. |
| Take back a remembered fact | `orca bot memory forget --fact '<its words>'`, then add the new line. A line deleted by hand is put back by Orca. |

## Dr. EggBot and existing bot files

[Orca bot layout](orca-bot-layout.md) lists every file Orca reads in a bot home, Orca's terms, and what it keeps outside the home. `bot.json`, `AGENTS.md` and `CLAUDE.md` are runtime-owned. Do not generate or replace them. Install only reviewed `SOUL.md`, skills, and seed memory into an already created bot. Preserve existing memory and back up an explicitly replaced SOUL. The package's `template.json` lists the skills and automations used by the installer.

## make-bot-ui

Read the installed bot and automation guides, then `orca automations trigger-options --bot <name> --json`. Create a webhook automation with the supported `webhook.call` rule. The owner copies its URL from the automation card in Orca; commands do not print the URL or key. Keep webhook credentials on the UI server and out of chat, browser code and logs. Verify a harmless request through the webhook call and automation run records before reporting the UI ready.

## Benny

Read [the Benny adapter](../benny-orca.md) before its `FOR_AGENTS.md` or setup skill. Its triage and reproduce/fix rubrics remain upstream text. Configure Orca events/schedules, source channels and repo targets through the supported CLI instead of enabling Cursor Automations or writing `.cursor/settings.json` for a different host. Do not silently convert a draft-only fix policy into an automatic merge.
