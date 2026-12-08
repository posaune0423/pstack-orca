# Benny on Orca

Benny triages issue reports from a Slack channel and reproduces confirmed bugs. Upstream ships it as a pack for Cursor Automations; its sources are in [`benny/`](../benny/README.md), with the triage and reproduction rubrics unchanged. On Orca, Benny is a bot with two automations. This page maps each upstream setting to its Orca counterpart. Read it before `benny/FOR_AGENTS.md` or the setup skill, together with the [runtime](harness/runtime.md) and [Orca](harness/orca.md) adapters.

## Where each upstream setting goes

| Upstream Benny (Cursor) | On Orca |
| --- | --- |
| Two Cursor automations, created through Cursor's `automate` skill | Two automations of the Benny bot, "Triage issue reports" and "Reproduce confirmed bugs", registered disabled with `pstack.py automations` (below) |
| Trigger: each new top-level report in the source Slack channel | The event rule `slack.message in=<channel>`, which counts top-level posts only. The bot needs its Slack connector first: `orca bot connectors --offer slack` from the bot's chat. |
| Reply inside the triggering thread, never as a root message | `--results-to thread` on both automations (the template sets it). `orca bot reply` posts in the event's thread while the run works, and the run's final message is posted there. |
| An optional operations thread for status | `--results-to channel:<channel>` on an automation adds a copy of its result as a new post in that channel. Choose it only when the owner wants that channel. |
| Reproduction workers: Cursor subagents and cloud agents | Orca workers, `orca orchestration worker-start --worktree new-child --agent <agent> --spec <task>`. A worker has no connector, so it cannot post to Slack; the bot posts. |
| A model per automation, from Cursor's model picker | `--agent <agent> [--model <id>] [--effort <level>]` on the automation, with IDs from `orca agent models --agent <id> --json`. Without them it runs on the bot's agent. |
| The pack copied to `.cursor/automations/benny/` in the target repository and committed | Not copied. The bot's skills `benny-setup`, `benny-triage-issue-reports` and `benny-reproduce-and-fix-issues` lead to the pack in this package, `<pstack>/benny/`. |
| pstack enabled for the repository in `.cursor/settings.json` | Not needed. The bot's Soul names `<pstack>/skills/poteto-mode/SKILL.md`, and the pack's shared skills (`why`, `tdd`, `unslop`, the principle skills) are read from `<pstack>/skills/`. Write no `.cursor/settings.json`. |
| Project configuration, feature map and routing map in `.cursor/benny/` | `.pstack/benny/` in the target repository: `configuration.yaml`, `feature-map.md`, `routing.md`. The field meanings are upstream's. |
| `BENNY_SLACK_BOT_TOKEN` for a narrow missing Slack capability | The bot's Slack connector. No token goes into a file, a prompt or a worker. |
| The issue tracker integration | The bot's Linear or GitHub connector, `orca bot connectors --offer <linear\|github>` |
| Prompts written into each Cursor automation | `bots/benny/automations/*.md` in this package. Each tells the run to read the skill file in the bot's folder. |

## Set it up

1. Choose the repository, the source channel, the tracker, the triage destination, the agent and model, and the policy for an existing fix. Keep credentials out of the repository.
2. Create the bot and install the template: `pstack.py offer-bot --template benny`, then `pstack.py install-bot --template benny --bot-home <the bot's folder>`.
3. Connect Slack and the tracker from the bot's chat with `orca bot connectors --offer <service>`.
4. Put the project's configuration under `.pstack/benny/`, starting from `benny/templates/configuration.example.yaml` and the two example maps.
5. Register both automations, disabled:

   ```sh
   python3 scripts/pstack.py automations --template benny --bot <bot name> \
     --choose "Triage issue reports=on:slack.message in=#<channel>" \
     --choose "Reproduce confirmed bugs=on:slack.message in=#<channel>" \
     --apply --receipt <the bot's folder>/.pstack-orca/automations.jsonl
   ```

   The command asks Orca whether the event exists and the bot has the Slack connector before it creates anything.
6. Read the saved automations back with `orca automations show <id>`, try a harmless report when the owner allows it, and enable each automation only after the owner has chosen its scope.

Without a Slack connector, offer a bounded polling schedule instead (`--choose "<name>=trigger:<cron>"` with `--timezone`); do not poll silently. A schedule has no thread to answer in, so the run then reports in the bot's chat.

Orca can run a Claude triager, a Codex reproducer and a Gemini reviewer when all three agents are installed and the owner allows it. Subagents of a single provider are not a substitute for a three-provider check. Existing bots, project policies and connector restrictions stay authoritative. The draft-only fix policy is upstream's and is kept: Benny opens a draft pull request and never merges.
