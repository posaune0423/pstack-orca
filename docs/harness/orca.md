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

## Route work before starting a worker

1. Check the request against your bot's job and permissions.
2. If the work falls outside your job or permissions, check `orca bot list`, the source of truth for reachable bots' jobs and addresses.
   - If another bot owns the work, use its listed address with `orca orchestration send --to bot:<name> --type handoff --subject <text> --body <text>`. Use `--type question` when you only need an answer.
   - If you own the work but lack permission, ask the user for authorization. If no reachable bot owns it, report that to the user.
3. Use `orca orchestration worker-start` only for code work that your bot owns and has permission to do.

## Bot files

[Orca bot layout](orca-bot-layout.md) lists every file Orca reads in a bot's folder, Orca's terms, and what it keeps outside the folder. `bot.json`, `AGENTS.md` and `CLAUDE.md` are Orca's: never generate or replace them.

## Benny

[Benny on Orca](../benny-orca.md) maps upstream Benny's settings to Orca: the event rule, where replies go, workers, and where configuration lives. Read it before the pack's `FOR_AGENTS.md` or its setup skill. The triage and reproduce/fix rubrics are upstream's and are kept, including the draft-only fix policy.
