# Benny on Orca

Benny triages issue reports from a Slack channel and reproduces confirmed bugs. Upstream ships it as a pack for Cursor Automations; its sources are kept unchanged in [`vendor/pstack/automations/benny/`](../vendor/pstack/automations/benny/README.md), with the triage and reproduction rubrics unchanged. On Orca, Benny is a bot with two automations. This page maps each upstream setting to its Orca counterpart. Read it before `vendor/pstack/automations/benny/FOR_AGENTS.md` or the setup skill, together with the [runtime](harness/runtime.md) and [Orca](harness/orca.md) adapters. The pack's own text still describes the Cursor deployment (copying the pack to `.cursor/automations/benny/`, committing it, enabling pstack in `.cursor/settings.json`); where it and this page differ, this page is how it is done on Orca.

## Where each upstream setting goes

| Upstream Benny (Cursor) | On Orca |
| --- | --- |
| Two Cursor automations, created through Cursor's `automate` skill | Two automations of the Benny bot, "Triage issue reports" and "Reproduce confirmed bugs", registered disabled with `pstack.py automations` (below) |
| Trigger: each new top-level report in the source Slack channel | The event rule `slack.message in=<channel>`, which counts top-level posts only. The bot needs its Slack connector first: `orca bot connectors --offer slack` from the bot's chat. |
| Reply inside the triggering thread, never as a root message | `--results-to thread` on both automations (the template sets it). `orca bot reply` posts in the event's thread while the run works, and the run's final message is posted there, so the final message is the verdict. |
| The triage identity whose marker the reproduction run trusts (`slack.triage_identity_user_id`) | The Benny bot's own Slack user. Both automations run as that bot. |
| Cursor action names in the configuration (`read_action`, `thread_post_action`, `file_download_action`, `operations_edit_action`, `pull_request_action`, `prefer_cursor_actions`) | The bot's commands: `orca slack read <place>` (with `--download <file id>` for an attachment), `orca bot reply`, `orca slack edit <message>`, and `gh pr create --draft`. |
| An optional operations thread for status | Keep `--results-to thread`. The run posts its status itself with `orca slack post <#operations-channel> <text>` and updates that message with `orca slack edit`. A different `--results-to` would take the run out of the report's thread. |
| Reproduction workers: Cursor subagents and cloud agents | Orca workers, `orca orchestration worker-start --worktree new-child --repo <target repository> --agent <agent> --spec <task>`. The bot's folder is not a Git repository, so the worker names the repository. Workers report to the bot, and the bot posts to Slack. |
| A model per automation, from Cursor's model picker | `orca automations edit <id> --agent <agent> [--model <id>] [--effort <level>]` after the automation is registered, with IDs from `orca agent models --agent <id> --json`. Without them it runs on the bot's agent. The pack's code and media-review models go on `worker-start --model`. |
| The pack copied to `.cursor/automations/benny/` in the target repository and committed | Not copied and not committed to the target repository. The bot's skills (`benny-orca-dispatch`, which its Soul reads first, then `benny-setup`, `benny-triage-issue-reports` and `benny-reproduce-and-fix-issues`) lead to the pack in this package, `<pstack>/vendor/pstack/automations/benny/`. |
| pstack enabled for the repository in `.cursor/settings.json` | Not needed. The bot's Soul names `<pstack>/skills/poteto-mode/SKILL.md`, and the pack's shared skills (`why`, `tdd`, `unslop`, the principle skills) are read from `<pstack>/skills/`. Write no `.cursor/settings.json`. |
| Project configuration, feature map and routing map in `.cursor/benny/` | `.pstack/benny/` in the target repository: `configuration.yaml`, `feature-map.md`, `routing.md`. The field meanings are upstream's. |
| `BENNY_SLACK_BOT_TOKEN` for a narrow missing Slack capability | The bot's Slack connector. No token goes into a file, a prompt or a worker. |
| The issue tracker integration (`tracker.adapter_skill_name`) | The bot's Linear or GitHub connector, `orca bot connectors --offer <linear\|github>`, used through `orca linear` or `gh` |
| The control skill that drives the real app (`control.skill_name`) | A project skill in the target repository, such as one made with `/create-verification-skill`. Name it in `.pstack/benny/configuration.yaml`; the reproduction worker reads it there. |
| Prompts written into each Cursor automation | `bots/benny/automations/*.md` in this package. Each tells the run to read the skill file in the bot's folder. |

## Set it up

1. Choose the repository, the source channel, the tracker, the triage destination, the agent and model, and the policy for an existing fix. Keep credentials out of the repository.
2. Create the bot and install the template. Each command previews without `--apply`:

   ```sh
   python3 scripts/pstack.py offer-bot --template benny --apply      # from an Orca bot chat; the owner accepts the card
   python3 scripts/pstack.py install-bot --template benny --bot-home "/absolute/path/to/bot" --apply --replace-soul
   ```
3. Connect Slack and the tracker from the bot's chat with `orca bot connectors --offer <service>`. An event fires only in a channel the bot is in: `orca slack check <#channel> --join`.
4. Put the project's configuration under `.pstack/benny/`, starting from `vendor/pstack/automations/benny/templates/configuration.example.yaml` and the two example maps. The example still names `.cursor/benny/` in `routing.map_path` and `control.feature_map_path`; set both to the `.pstack/benny/` paths.
5. Register both automations, disabled:

   ```sh
   python3 scripts/pstack.py automations --template benny --bot "<bot name>" \
     --choose "Triage issue reports=on:slack.message in=#<channel>" \
     --choose "Reproduce confirmed bugs=on:slack.message in=#<channel>" \
     --apply --receipt "/absolute/path/to/bot/.pstack-orca/automations.jsonl"
   ```

   The command asks Orca whether the event exists and the bot has the Slack connector before it creates anything.
6. Read the saved automations back with `orca automations show <id>` and set each one's agent and model if the owner chose them. After the owner chooses the scope and authorizes a test, enable both automations, send a harmless report, and check that both ran on it and replied in its thread.

Without a Slack connector the bot cannot read the channel at all, so connect Slack first. For a source Orca has no event for, tell the owner; do not poll for it on a schedule without being asked.

Orca can run a Claude triager, a Codex reproducer and a Gemini reviewer when all three agents are installed and the owner allows it. Subagents of a single provider are not a substitute for a three-provider check. Existing bots, project policies and connector restrictions stay authoritative. The draft-only fix policy is upstream's and is kept: Benny opens a draft pull request and never merges.
