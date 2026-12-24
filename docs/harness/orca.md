# Orca services

For Orca commands, read `orca skills get orca-cli`. Use `--reference bots` for the topic index and `--reference automations` for waits, webhooks, and the signed-off `watch-pr` prompt. A pstack `/loop` maps to a one-time wait. Import schedules disabled with an explicit timezone.

For Orca workers and follow-up tasks for finished workers, follow `orca skills get orchestration`. Include the absolute pstack worker and skill paths in the kickoff. Never use a terminal to bypass a denied tool, sandbox, consent or runtime connection.

Outside a bot home, see [bot setup and hidden commands](orca-bot-layout.md#outside-a-bot-home) for item ownership, chat inventory, models, memory and bot creation. For installer changes, see [the template file mapping](orca-bot-layout.md#how-pstack-orca-templates-map-onto-this).

## Benny

[Benny on Orca](../benny-orca.md) maps upstream Benny's settings to Orca: the event rule, where replies go, workers, and where configuration lives. Read it before the pack's `FOR_AGENTS.md` or its setup skill. The triage and reproduce/fix rubrics are upstream's and are kept, including the draft-only fix policy.
