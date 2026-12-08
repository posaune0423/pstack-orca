# pstack-orca

Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) engineering workflows, adapted to run in **Orca**, **Claude Code** and **Codex**, together with bot templates for Orca. Cursor and Gemini CLI load the same skills. 日本語版は [docs/README.ja.md](docs/README.ja.md)。

## What is in it

<!-- generated:contents -->
<!-- /generated:contents -->

- The upstream files are kept unchanged in `vendor/`. A build turns them into the skills that are installed: it replaces Cursor and Grok wording with Claude Code, Codex and Orca wording, and adds one line that sends the reader to the [runtime adapter](docs/harness/runtime.md).
- Cloning, building or installing starts nothing. A bot exists only after its owner accepts Orca's Create bot card, and every automation is registered disabled.

## Install

Requires Python 3.9 or later and the agent's own CLI. Keep the checkout where you cloned it: the installer makes links into it.

```sh
git clone https://github.com/posaune0423/pstack-orca.git
cd pstack-orca
python3 scripts/pstack.py install --target claude --project /absolute/path/to/project
```

| Where | Install | Start with | Details |
| --- | --- | --- | --- |
| Claude Code | `pstack.py install --target claude --project <project>` links every skill into `<project>/.claude/skills/`. As a plugin instead: `claude --plugin-dir <checkout>`, or `/plugin marketplace add posaune0423/pstack-orca` and `/plugin install pstack-orca@pstack-orca`. | `/poteto-mode`, or `/pstack-orca:poteto-mode` as a plugin | [claude-code.md](docs/harness/claude-code.md) |
| Codex | `pstack.py install --target codex --project <project>` links into `<project>/.agents/skills/`. | `$poteto-mode` or the skill picker | [codex.md](docs/harness/codex.md) |
| Orca | Install for the agent you run inside Orca, as above. Orca adds workers, bots and automations through its CLI. | The same as the agent | [orca.md](docs/harness/orca.md) |
| An Orca bot | Three commands, each printing a plan until you add `--apply`: `offer-bot`, `install-bot`, `automations`. See below. | The bot's chat | [bots.md](docs/bots.md) |
| Cursor | `--target cursor`, or the plugin in `.cursor-plugin/`. | `/poteto-mode` | [cursor.md](docs/harness/cursor.md) |
| Gemini CLI | `--target gemini`, or `gemini extensions link <checkout>`. | `/skills list`, then activate `poteto-mode` | [gemini.md](docs/harness/gemini.md) |

`--target all` installs for all four agents, `--user` installs into your home folder instead of a project, and `--dry-run` prints the plan. A skill of the same name that is already there is never replaced. Load only one pstack at a time: a second copy with the same skill names collides.

To set up a bot from a template:

```sh
# 1. Print the `orca bot create --offer` command. From an Orca bot chat, add --apply to show the owner the Create bot card.
python3 scripts/pstack.py offer-bot --template dr-eggbot --agent codex
# 2. After the owner accepted the card: copy the template's Soul, memory facts and skills into the bot's folder.
python3 scripts/pstack.py install-bot --template dr-eggbot --bot-home ~/.orca/bots/<folder>
# 3. Register the template's automations, disabled.
python3 scripts/pstack.py automations --template dr-eggbot --bot "<bot name>" --timezone Asia/Tokyo
```

Which model each pstack role uses is set with `python3 scripts/pstack.py setup`; see [models.md](docs/models.md).

## Skills

An upstream skill is an entry point a person starts by typing its name, so it keeps upstream's `disable-model-invocation: true`. A skill that a bot or an automation has to pick up without anyone typing does not carry that flag.

<!-- generated:skills -->
<!-- /generated:skills -->

- Every skill, with what it is for: [docs/INVENTORY.md](docs/INVENTORY.md), or `python3 scripts/pstack.py list --kind skills`.
- How, Brainmaxxing and Noodle have skills with the same names as pstack's (`how`, `reflect`, `plan`). Theirs are installed as `how-standalone`, `brainmaxxing-<name>` and `noodle-<name>`, and each links to the whole original workflow in `vendor/lauren/`. See [collections.md](docs/harness/collections.md).
- New to pstack? Start with `poteto-mode` and upstream's [user guide](docs/guide/README.md).

## Bots

A template is a folder under `bots/`: a Soul, seed memory, the names of the skills the bot gets, and its automations.

<!-- generated:bots -->
<!-- /generated:bots -->

- The templates based on a public listing are summaries, not the original bots. Each was written for Orca from the name, description and advertised behavior of one of Lauren Tan's Grok bots; the original Souls, skills and prompts were not obtained. Benny is different: its upstream sources are in [`benny/`](benny/README.md), and [Benny on Orca](docs/benny-orca.md) maps its settings.
- `install-bot` writes only what Orca reads from a bot's folder. It never replaces Orca's own files, keeps existing memory, and replaces an existing Soul only with `--replace-soul`, after saving it. See [bots.md](docs/bots.md) for each step, and [the bot layout](docs/harness/orca-bot-layout.md) for what Orca expects in the folder.
- Your own exported recipe can be turned into a template for review with `scripts/import_recipe.py`; see [bots.md](docs/bots.md#import-a-recipe).

## Automations

In Orca an automation is anything that starts a bot's run without a person typing: a schedule or an event rule. A template declares its automations, and `pstack.py automations` registers them.

<!-- generated:automations -->
<!-- /generated:automations -->

- A schedule needs `--timezone <IANA zone>`. No timezone is guessed.
- Where the owner chooses, nothing is created until you pass `--choose "<automation>=trigger:<cron>"` or `--choose "<automation>=on:<source>.<event> …"`. For an event, `--apply` first asks Orca whether the bot has that connector.
- `--apply --receipt <file>` creates them and records their ids; a name already in the receipt is not created twice. Enable each one in Orca when you want it to run.

## Upstream

<!-- generated:upstream -->
<!-- /generated:upstream -->

`vendor/` holds these files byte for byte, and the two lock files in it record the Git blob hash of each. Take in upstream changes with the sync script, never by editing `vendor/` or a lock:

```sh
python3 scripts/sync_upstream.py --source all                # the latest commit of every upstream
python3 scripts/sync_upstream.py --source pstack --ref <sha>  # pin one upstream to a commit
```

It replaces the vendored files, rewrites the locks, rebuilds, runs the tests and prints one JSON report. The exit code says what is left to do:

| Exit | Meaning | What to do |
| --- | --- | --- |
| 0 | Synced, rebuilt and verified | Review and commit the diff |
| 1 | The sync itself failed; `applied` in the report lists any source already replaced | Fix the command or the network, then run it again |
| 3 | The build rejected the new upstream, for example because upstream changed a file that has an Orca version | Fix what `mismatches` names, then run it again |
| 4 | The build passed and the tests failed | Fix the failure under `checks` |

How the build adapts upstream, and what the checks do not cover: [maintaining.md](docs/maintaining.md).

## Repository layout

| Path | What it holds | Changed by |
| --- | --- | --- |
| `vendor/` | Upstream originals and their lock files | `scripts/sync_upstream.py` only |
| `authored/` | Everything written by hand for Orca: Dr. EggBot, the Orca skills, the bot summaries, the wording table | People |
| `skills/`, `agents/`, `benny/`, `bots/`, `docs/guide/` | Generated. `skills/` is what gets installed | `scripts/build.py` only |
| `docs/` | This package's documents; `docs/harness/` holds the adapter for each host | People, except the tables between `generated` markers |
| `scripts/` | `build.py`, `sync_upstream.py`, the installer `pstack.py`, `import_recipe.py`, `snapshot.py` | People |
| `tests/`, `.github/` | The tests and the CI that runs them with `build.py --check` | People |
| `.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `GEMINI.md` | Host manifests, at the paths each host fixes | People |

After changing `authored/`, a script or a host mapping:

```sh
python3 scripts/build.py          # regenerate, including the tables in this file
python3 scripts/build.py --check  # what CI runs
python3 -m unittest discover -s tests
```

The tables in this file between `<!-- generated:… -->` markers are written by `build.py`. Edit the text around them, not the tables. Rules for working on this repository are in [AGENTS.md](AGENTS.md).

## License

MIT. Upstream pstack, How, Brainmaxxing and Noodle are Lauren Tan's, under their own MIT licenses. See [NOTICE.md](docs/NOTICE.md) for authors and sources.
