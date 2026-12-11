# Setting up a bot from a template

The templates and their automations are listed in the [README](../README.md#bots). This page walks through the three commands, using Dr. EggBot. Each prints a plan and changes nothing until you add `--apply`. What Orca expects in a bot's folder, and which template file ends up where, is in [the bot layout](harness/orca-bot-layout.md).

## 1. Propose the bot

```sh
deno run -A scripts/pstack.ts offer-bot --template dr-eggbot --agent codex
```

This prints the `orca bot create --offer` command. From an authorized Orca bot chat, add `--apply` to show the owner the Create bot card. The bot exists once the owner accepts it.

## 2. Install the template into the bot's folder

```sh
deno run -A scripts/pstack.ts install-bot --template dr-eggbot --bot-home "/absolute/path/to/bot"
```

Replace the path with the existing bot folder containing `bot.json`, and keep the bot idle. The preview's `requiredFlags` lists `--replace-soul` when the Soul differs. Orca seeds a Soul at creation, so after reviewing it, repeat the command with `--apply --replace-soul`. What it writes:

| In the bot's folder | What happens |
| --- | --- |
| `SOUL.md` | Written from the template. A Soul that differs is replaced only with `--replace-soul`; the first one replaced is saved as `.pstack-orca/SOUL.original.md`, a later one as `SOUL.replaced-<time>.md`. |
| `MEMORY.md` | Keeps the owner's facts and adds a pointer to the published notes when present. |
| `memory/<template>.md` | Full published memory. Choose this topic under **Include memory** when sharing. An upgrade moves intact legacy entries out of `MEMORY.md`. If an entry was forgotten or edited, use a fresh bot home to publish the complete recipe. |
| `skills/<name>/` | The template's own skills, copied as real folders, which is where Orca looks for a bot's skills; Orca then links them for the agents. Only this template's skills are copied. |
| `bot.json`, `AGENTS.md`, `CLAUDE.md` | Never touched. They are Orca's. |
| `.pstack-orca/install.json` | What was installed, so a later run can tell its own copies from edited ones. |

The Soul and automation prompts name the installed skills relative to the bot folder. By default, references to the package point to your local checkout so the bot can read them offline.

To prepare an Orca copy link, check out a commit published in `posaune0423/pstack-orca` and add `--portable` to both the preview and the apply command. The output includes the GitHub URL to check before sharing. Links to the runtime adapter, pstack skills and other package documents point to their committed versions. Publish any local changes you want recipients to read and rerun the install at that commit. For a published pstack-orca template, use a fresh bot home with the recipe name. In **Settings → Sharing → Create copy link**, select only its skills, topic and registered schedules. Leave personal notes, other projects, tools and connections out of the published copy. To publish changes at the same URL, choose **Update link**. When switching from local mode, the backup preserves the previous Soul verbatim. Orca excludes the entire `.pstack-orca/` directory from copy links.

Run `install-bot` again to update the template, or after moving a checkout used in local mode. It refreshes the skills it installed and refuses one that was edited in the bot's folder. If the Soul changes, including when switching modes, use `--replace-soul` after reviewing the preview. Links made by an earlier version of the installer are removed. Previously copied skill folders outside the current template are kept so that an update preserves owner edits and skills from other templates. Automation prompts are not copied; they stay in this package and reach Orca through the next command.

## 3. Register the automations

```sh
deno run -A scripts/pstack.ts automations --template dr-eggbot --bot "<bot name>" --timezone Asia/Tokyo
```

Adding `--apply --receipt /absolute/path/to/automations.jsonl` registers them **disabled** and records the returned ids. An existing receipt also recognizes the five former display names. Inspect the recorded IDs to update an existing automation's prompt or title. To migrate Loom from an earlier trigger, disable the old automation in Orca, back up the receipt and remove only its `Loom inbox` entry. Rerun registration and verify that the new, disabled `Email inbox wake` uses `webhook.call` before enabling it. Choose the audit scope and enable each automation in Orca only when you want it to run.

Some templates leave what starts an automation to the owner. The plan lists those under `needsChoice`, with suggestions, and creates nothing for them. Choose a schedule or an event rule for each:

```sh
deno run -A scripts/pstack.ts automations --template benny --bot benny \
  --choose "Triage issue reports=on:slack.message in=#bugs"
```

For an event rule, `--apply` first asks Orca (`orca automations trigger-options --bot <name>`) whether the event exists and the bot has that connector. Without the connector it stops and names the command that offers it, `orca bot connectors --offer <service>` (`google` for Gmail and Calendar events).

## Benny

The full upstream [Benny sources](../vendor/pstack/automations/benny/README.md) are included, unchanged: Slack issue triage, reproduction, existing-fix verification, configuration examples and automation prompts. Read [Benny on Orca](benny-orca.md) for what changes when it runs in Orca. The engineering rubrics and the draft-fix policy are upstream's.

## Published bot recipes

The [recipe lock](../vendor/grok-bots.lock.json) records the source and SHA-256 for each of the [14 original JSON files](../vendor/grok-bots/). Profiles supply the Soul, published memory supplies its seed facts, and a getting-started skill becomes the first-use entry point. Five recipes contain skills. Each skill keeps its published description and uses its installed folder name in the frontmatter so Orca can share it. EggBot and Loom each install their own version of Make Bot UI from the template's skills folder. The other nine recipes install zero skills. The [port mapping](../scripts/lauren-bots.json) lists the installed folder names.

Dr. EggBot has two scheduled healthchecks. Porshe and Stank each have one schedule. Loom wakes on a webhook and needs the owner's Gmail connection and server-side webhook configuration. The four schedules need an explicit timezone. EggBot's memory mentions Pacific time, while the packed triggers request the importing owner's timezone. Samwise offers a weekly read-only PR scan at a time chosen during onboarding. Engineering Lead proposes a half-hourly weekday chase during the owner's working hours. Neither publishes a configured trigger.

Three recipes declare pstack and two declare Gmail. The package supplies pstack skills and leaves Gmail authorization to the owner. The template's source metadata records the original plugin IDs, display title and avatar values. Each installed memory fact retains its published text and date, when present. Its source label records whether it was a profile entry or a log entry. Orca treats both as notes. A paid worker model, external publishing account, fleet transcript access or deletion of a host's retained history cannot be supplied by a template. Tinkabot's publishing destinations are Cursor Marketplace and cursor.directory; performing a submission requires owner approval.

## Bringing over a bot from another app

Orca does this itself: see `orca skills get orca-cli --reference references/bot-import.md`. This package has no importer of its own.
