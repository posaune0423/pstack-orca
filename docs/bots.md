# Setting up a bot from a template

The templates and their automations are listed in the [README](../README.md#bots). This page walks through the three commands, using Dr. EggBot. Each prints a plan and changes nothing until you add `--apply`. What Orca expects in a bot's folder, and which template file ends up where, is in [the bot layout](harness/orca-bot-layout.md).

## 1. Propose the bot

```sh
python3 scripts/pstack.py offer-bot --template dr-eggbot --agent codex
```

This prints the `orca bot create --offer` command. From an authorized Orca bot chat, add `--apply` to show the owner the Create bot card. The bot exists once the owner accepts it.

## 2. Install the template into the bot's folder

```sh
python3 scripts/pstack.py install-bot --template dr-eggbot --bot-home ~/.orca/bots/<folder>
```

Do this while the bot is idle. What `--apply` writes:

| In the bot's folder | What happens |
| --- | --- |
| `SOUL.md` | Written from the template. A Soul that differs is replaced only with `--replace-soul`; the first one replaced is saved as `.pstack-orca/SOUL.original.md`, a later one as `SOUL.replaced-<time>.md`. |
| `MEMORY.md` | Kept. The template's facts that the bot lacks are added as dated lines in Orca's format. A fact the bot was told to forget, or that Orca archived, is not added again. |
| `skills/<name>/` | The template's own skills, copied as real folders, which is where Orca looks for a bot's skills; Orca then links them for the agents. Only this template's skills are copied. |
| `bot.json`, `AGENTS.md`, `CLAUDE.md` | Never touched. They are Orca's. |
| `.pstack-orca/install.json` | What was installed, so a later run can tell its own copies from edited ones. |

The Soul and every automation prompt name each skill by its file path, so a run that nobody types into still finds it. A coding template's Soul also names this package's `poteto-mode` by absolute path, so keep the checkout where it is.

Run `install-bot` again after updating or moving the checkout. It refreshes the skills it installed and refuses one that was edited in the bot's folder. When the template's Soul changed too, or the checkout moved, the Soul differs and the run needs `--replace-soul`. Links made by an earlier version of the installer are removed. Automation prompts are not copied; they stay in this package and reach Orca through the next command.

## 3. Register the automations

```sh
python3 scripts/pstack.py automations --template dr-eggbot --bot "<bot name>" --timezone Asia/Tokyo
```

Adding `--apply --receipt /absolute/path/to/automations.jsonl` registers them **disabled** and records the returned ids. A name already in the receipt is not created again; inspect or edit those ids for later changes. Choose the audit scope and enable each automation in Orca only when you want it to run.

Some templates leave what starts an automation to the owner. The plan lists those under `needsChoice`, with suggestions, and creates nothing for them. Choose a schedule or an event rule for each:

```sh
python3 scripts/pstack.py automations --template benny --bot benny \
  --choose "Triage issue reports=on:slack.message in=#bugs"
```

For an event rule, `--apply` first asks Orca (`orca automations trigger-options --bot <name>`) whether the event exists and the bot has that connector. Without the connector it stops and names the command that offers it, `orca bot connectors --offer <service>` (`google` for Gmail and Calendar events).

## Benny

The full upstream [Benny sources](../benny/README.md) are included: Slack issue triage, reproduction, existing-fix verification, configuration examples and automation prompts. Read [Benny on Orca](benny-orca.md) for what changes when it runs in Orca. The engineering rubrics and the draft-fix policy are upstream's.

## The templates based on public listings

Samwise, Engineering Lead, Tinkabot, Loom, Bond, Den, Wing, Jobs, Koala, Porshe, Stank, 떡이 and Foreman are summaries, not the original bots. Each was written for Orca from the public listing of one of Lauren Tan's Grok bots: its name, its description and the behavior it advertises (Foreman's attribution to her is provisional). The original Souls, skills, memory and automation prompts were not obtained and are not included, so a template's skills and Soul are this package's own wording of that job. The listing each one is based on is the `source.url` in its `template.json`. Dr. EggBot's template is likewise written for Orca. Benny is different: its upstream sources are kept unchanged in `vendor/pstack/automations/benny/`, and [`benny/`](../benny/README.md) is the copy the build makes from them.

## Import a recipe

When you have the JSON recipe from your own installation or export:

```sh
python3 scripts/import_recipe.py /path/to/recipe.json --output /path/to/reviewed-template
```

The importer keeps the exact recipe bytes, the bot's description (as `SOUL.md`), memory, skill bodies, automation prompts, plugin references and the getting-started pointer. It adds skill frontmatter only where there is none. It does not run setup text, move credentials, install plugins or guess schedules. Its output is a bundle to review: check its host mappings and dependencies first.

To use the reviewed bundle with the installer, add it to the hand-written input and build, because `bots/` and `skills/` are generated:

1. Copy the bundle's `template.json`, `SOUL.md`, `MEMORY.md` and `automations/` to `authored/bots/<slug>/`.
2. Copy each folder under the bundle's `skills/` to `authored/skills/<folder>/`.
3. In `template.json`, set `skills` to those folder names. The importer lists the recipe's skill names there, and `install-bot` looks for `skills/<name>/SKILL.md` in this package.
4. Run `python3 scripts/build.py`.
 An automation whose trigger was not chosen is listed under `needsChoice` by `pstack.py automations` and not created.
