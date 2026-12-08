# pstack-orca

Engineering workflows and bot templates for **Orca**, with skill support for **Cursor, Claude Code, Codex and Gemini CLI**. Design bots, coordinate coding work, review changes and maintain automations through a shared set of skills.

The collection includes **130 skill entry points and 15 Orca bot templates**. See the [full inventory](docs/INVENTORY.md). It includes 106 workflows from pstack/Benny, standalone How, Brainmaxxing and Noodle, plus 24 Orca bot workflows.

Upstream **0.15.51**, commit [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb). The MIT-licensed originals are preserved in [`vendor/pstack/`](vendor/pstack/). See [attribution](docs/NOTICE.md). 日本語の概要は [docs/README.ja.md](docs/README.ja.md)。

## Install

Requires Python 3.9+ and the desired agent CLI. Keep this checkout where you installed it: the installer creates links, and moving it breaks those links. On Windows, use a shell/account that can create directory symlinks or use native Claude/Gemini plugin installation instead.

Individual upstream workflows retain their own toolchain requirements, such as Git/forge CLIs, Bash/jq/rg, Node/TypeScript, or the selected formal verifier. Installing this package does not install those tools or grant connector access.

```sh
git clone https://github.com/posaune0423/pstack-orca.git
cd pstack-orca
python3 scripts/pstack.py install --target all --project /absolute/path/to/project
```

Use `--target cursor|claude|codex|gemini` for one host, `--user` for user-wide discovery, or `--dry-run` to inspect a plan. Existing different skills are never overwritten. This is a local CLI/project install, not a ChatGPT personal-skill-directory installation.

| Host | Native packaging / discovery | Start |
| --- | --- | --- |
| Cursor | `.cursor-plugin/plugin.json` or `.cursor/skills/` links | `/poteto-mode` |
| Claude Code | `.claude-plugin/` or `.claude/skills/` links | `/pstack-orca:poteto-mode` for plugin; `/poteto-mode` for skill links |
| Codex | `.agents/skills/` links | `$poteto-mode` or its skill picker |
| Gemini CLI | `gemini-extension.json` or `.gemini/skills/` links | Discover with `/skills list`, then activate `poteto-mode` |
| Orca | Runs the host's skills; CLI adapter adds bots, automations and workers | Use the same host invocation inside Orca |

Native plugin alternatives:

```sh
claude --plugin-dir /absolute/path/to/pstack-orca
gemini extensions link /absolute/path/to/pstack-orca
```

After publication, Claude Code can install the included marketplace with `/plugin marketplace add posaune0423/pstack-orca` and `/plugin install pstack-orca@pstack-orca`. Avoid loading another pstack version with duplicate skill names at the same time.

## Model choices and multiple providers

Run `setup-pstack` in your host, or initialize a portable model config:

```sh
python3 scripts/pstack.py setup --budget large
```

A new configuration starts from upstream pstack's default per role, in Claude Code's model names (`opus xhigh` for code and judgment; `fable high`, `opus high` and the parent model for the review panels). The build reads those defaults from `vendor/` into `skills/setup-pstack/model-defaults.json`, so they follow upstream. `--budget medium` or `small` lowers every role that is still at its default by one or two effort steps. An explicit choice needs a detected model catalog, and `--role '<role>' --inherit` runs a role on the parent chat's model; `setup --help` shows the options. Model catalog files map agent IDs to strings, or objects with `id` and detected `efforts`. Use `--append` to add another model to a panel role. The adapter reads project `.pstack/models.json` before user `~/.config/pstack-orca/models.json`.

In Orca, discover agents with `orca agent installed --json`, and models with `orca agent models --agent <returned-id> --json`. Authorized cross-provider panels use Orca workers. Native Claude, Codex or Gemini subagents remain limited to their host's real capabilities. A missing provider is reported; it is never silently represented by another vendor.

Read the [runtime compatibility rules](docs/harness/runtime.md) and [Orca mappings](docs/harness/orca.md). Shared workflows do not make unavailable tools or preview features appear. Existing user permissions and delegation rules always win.

## Bots and automations

### Dr. EggBot

[`bots/dr-eggbot/`](bots/dr-eggbot/) provides a focused Orca bot designer, with design, UI and two maintenance skills.

Prepare a creation command without changing Orca:

```sh
python3 scripts/pstack.py offer-bot --agent codex
```

From an authorized Orca bot chat, add `--apply` to propose the Create bot card. After the owner accepts and the bot exists, review its template installation:

```sh
python3 scripts/pstack.py install-bot --bot-home /absolute/path/to/existing-bot
```

Existing different SOUL content requires explicit `--replace-soul`. Apply the reviewed plan with `--apply --replace-soul`: the original SOUL is saved at `.pstack-orca/SOUL.original.md` (a later replacement as `SOUL.replaced-<time>.md`), and Orca's `bot.json`, `AGENTS.md` and `CLAUDE.md` are never replaced. Existing memory is kept as it is; the template's facts that the bot lacks are added as dated lines in Orca's format. The template's own skills are copied into the bot's folder as real folders, `skills/<name>/`, which is where Orca looks for a bot's skills; Orca then links them for the agents. The Soul and every automation prompt name each skill by its file path, so a run that nobody types into still finds it. A coding template's Soul also names this package's `poteto-mode` by absolute path, so keep the checkout where it is. Run `install-bot` again after updating or moving the checkout: it refreshes the skills it installed and refuses one that was edited in the bot's folder. When the template's Soul changed too, or the checkout moved, the Soul differs and the run needs `--replace-soul`. Links made by an earlier version of the installer are removed. Automation prompts are not copied; they stay in this package and reach Orca through `pstack.py automations`. Do this while the bot is idle.

Prepare the template's two healthcheck automations, with an explicit timezone:

```sh
python3 scripts/pstack.py automations --bot dr-eggbot --timezone Asia/Tokyo
```

Adding `--apply --receipt /absolute/path/to/automations.jsonl` registers them **disabled** and records the returned IDs. A name already in the receipt is not created again; inspect/edit those IDs for later changes.

Some templates leave what starts an automation to the owner (Samwise, Engineering Lead, Loom, Benny). The plan lists them under `needsChoice` with suggestions and creates nothing for them. Choose a schedule or an event rule for each of those automations:

```sh
python3 scripts/pstack.py automations --template benny --bot benny \
  --choose "Triage issue reports=on:slack.message in=#bugs"
```

For an event rule, `--apply` first asks Orca (`orca automations trigger-options --bot <name>`) whether the event exists and the bot has that connector. Without the connector it stops and names the command that offers it, `orca bot connectors --offer <service>` (`google` for Gmail and Calendar events). Choose the audit scope and enable each automation in Orca only when intended. No actual bot or automation is created by cloning, building or installing the skills. A bot installation copies only that template's declared skills, rather than exposing unrelated bots' skills.

### Benny

The full upstream [Benny sources](benny/README.md) are included: Slack issue triage, reproduction, existing-fix verification, configuration examples and automation prompts. Read [Benny on Orca](docs/benny-orca.md) for deployment changes. The engineering rubrics and draft-fix policy are retained.

### Other Lauren bots and skill collections

Samwise, Engineering Lead, Tinkabot, Loom, Bond, Den, Wing, Jobs, Koala, Porshe, Stank, 떡이 and Foreman templates are included alongside Dr. EggBot and Benny. See the [inventory](docs/INVENTORY.md) for sources and attribution.

These 13 templates are summaries, not the original bots. Each was written for Orca from the public listing of one of Lauren Tan's Grok bots: its name, its description and the behavior it advertises (Foreman's attribution to her is provisional). The original Souls, skills, memory and automation prompts were not obtained and are not included, so a template's skills and Soul are this package's own wording of that job. The listing each one is based on is the `source.url` in its `template.json`. Dr. EggBot's template is likewise written for Orca. Benny is different: its upstream sources are kept unchanged in `vendor/pstack/automations/benny/`, and [`benny/`](benny/README.md) is the copy the build makes from them.

```sh
python3 scripts/pstack.py list --kind bots
python3 scripts/pstack.py list --kind skills
python3 scripts/pstack.py list --kind collections
python3 scripts/pstack.py offer-bot --template engineering-lead --agent codex
```

Use `how-standalone`, `brainmaxxing-<name>` and `noodle-<name>` to select the retained full workflows without replacing pstack's same-name skills. Noodle examples use `noodle-example-<example>-<name>`. See the [collection adapter](docs/harness/collections.md) for original sibling-name resolution and runtime requirements. Noodle's compiled runtime is not bundled; runtime-dependent steps report that dependency rather than pretending to execute it through a skill link.

Brainmaxxing's starter vault can be previewed with `python3 scripts/pstack.py init-brain --project /absolute/project`; add `--apply` to copy missing files. Conflicting vault files are refused, and hooks/project instructions are never enabled or replaced automatically.

### Import a recipe

When you have the JSON recipe from your own installation/export:

```sh
python3 scripts/import_recipe.py /path/to/recipe.json --output /path/to/reviewed-template
```

The importer preserves the exact recipe bytes, the bot's description (as `SOUL.md`), memory, skill bodies, automation prompts, plugin references and getting-started pointer. It adds skill frontmatter only where absent. It does not execute setup text, transfer credentials, install plugins or guess schedules. Review its host mappings and dependency references before use. Its output is a review bundle; register reviewed templates under `bots/<slug>/` before using the template installer. An automation whose trigger was not chosen is listed under `needsChoice` by `pstack.py automations` and not created.

## Maintain and verify

```sh
python3 scripts/build.py
python3 scripts/build.py --check
python3 -m unittest discover -s tests -v
```

Take in upstream changes with the sync script instead of editing `vendor/` or the lock files by hand:

```sh
python3 scripts/sync_upstream.py --source all                # latest of every upstream
python3 scripts/sync_upstream.py --source pstack --ref <sha>  # pin one upstream to a commit
```

`--source` takes `pstack`, `how`, `brainmaxxing`, `noodle` or `all`. Without `--ref` it pins the latest upstream commit; for `pstack` that is the latest commit touching `pstack/` in `cursor/plugins`. The script fetches that commit with `git`, replaces `vendor/pstack/` or `vendor/lauren/<id>/`, rewrites `vendor/upstream.lock.json` and `vendor/collections.lock.json` from the fetched tree, then runs the three commands above. Paths under `omitted` stay out, and a source with an `include` list keeps only those paths. Running it again with the same commit changes nothing.

It prints one JSON report: the old and new commit, the upstream commits in between, added, removed and modified files, `staleReferences` (tracked text that still names the replaced commit or version), `mismatches` and the check results. The exit code says what is left to do:

| Exit | Meaning | What to fix |
| --- | --- | --- |
| 0 | Synced, rebuilt and verified | Nothing; review and commit the diff |
| 1 | The sync itself failed. Bad arguments or a failed fetch change nothing; `applied` in the report lists any source that was already replaced | The command or network access, then run the script again |
| 3 | `build.py` or its check rejected the new upstream, for example upstream changed a file that has an Orca version under `authored/skills/`; `vendor/` and the locks are updated | The adaptation named under `mismatches`, then run the script again |
| 4 | The build passed and the tests failed | The failure shown under `checks` |

- `vendor/pstack/`: 642 original files verified against the upstream Git blob hashes in `vendor/upstream.lock.json`. The brand image is omitted.
- `skills/`, `agents/`, `benny/`: generated copies. `benny/` is upstream's `automations/benny/`; it holds Benny's sources, not Orca automations. Every entry point loads the runtime adapter. Agent frontmatter omits Cursor-only fixed model/background settings.
- `authored/`: everything written by hand for Orca. `bots/` and `skills/` in it are copied into the output; `lauren-bots.json` is what the other bot templates are generated from; `research.json` records sources and exclusions; `host-terms.json` is the table the build uses to turn upstream's Cursor and Grok wording into Claude Code, Codex and Orca wording in every generated Markdown file. A file in `authored/skills/` with the same path as an upstream file is the Orca version of it (`make-bot-ui`, `setup-pstack`, `worktree-audit.sh`); the table records which upstream blob each was written against, and the build stops when upstream changes that blob. Files that are not Markdown are copied byte for byte.
- `vendor/lauren/` and `vendor/collections.lock.json`: 189 pinned source files/links from How, Brainmaxxing and Noodle, with their original notices.
- `docs/harness/`: the actual host mappings.
- `scripts/`: deterministic build, upstream sync, collision-safe installation, detected-model setup, Orca command planning and recipe conversion.

The test suite covers source preservation, generated adapter paths, all four discovery paths, conflict handling, model validation, bot backups, disabled automation plans and recipe import boundaries. CI is the record of what passes.

Not covered by these checks:

- Loading the extension in a live Gemini CLI. Its format follows the Gemini documentation.
- Bot creation, automation registration and cross-provider workers in a running Orca. The tests build the `orca` commands and run them against fixtures only.
- A paid task in Cursor, Codex or Claude Code. Discovery paths are checked through temporary installs.
- Whether a model in a test catalog exists. Fixture catalogs test validation only.

MIT licensed. See [NOTICE.md](docs/NOTICE.md) for authors and source licenses.
