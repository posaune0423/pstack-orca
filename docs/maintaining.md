# Maintaining this package

Rules for changing the repository are in [AGENTS.md](../AGENTS.md). This page says what each part is, how upstream is taken in, and what the checks do and do not cover.

```sh
python3 scripts/build.py          # regenerate
python3 scripts/build.py --check  # fail when a generated file or table differs
python3 -m unittest discover -s tests -v
```

## What the build does

`STEPS` in `scripts/build.py` is the list of what is read and what is written from it. `HAND_WRITTEN` in the same file lists the files under `skills/` and `bots/` that people write in their final form, adapter line included: the Orca skills (`design-orca-bot`, `automation-healthcheck`, `transcript-healthcheck`), the Orca versions of upstream files (`make-bot-ui`, `setup-pstack`, `worktree-audit.sh`) and Dr. EggBot. The build never writes them, and removes any other file in its folders that no step writes.

| Input | Output | What changes on the way |
| --- | --- | --- |
| `vendor/pstack/skills/`, `agents/`, `docs/guide/` | `skills/`, `agents/`, `docs/guide/`, except the hand-written paths | Markdown is reworded with `scripts/host-terms.json`, which turns upstream's Cursor and Grok wording into Claude Code, Codex and Orca wording. A guide link to upstream's Benny points at `vendor/pstack/automations/benny/`. Agent frontmatter loses its fixed model. Files that are not Markdown are copied byte for byte. |
| Upstream's `setup-pstack` skill and Claude Code adapter | `skills/setup-pstack/model-defaults.json` | The default model per role, in Claude Code's names. |
| `vendor/lauren/<collection>/**/SKILL.md` | `skills/<collection>-<name>/SKILL.md` | One wrapper per skill, linking to the whole original. |
| `scripts/lauren-bots.json`, `vendor/upstream.lock.json` | `bots/<id>/`, the bot skills, `skills/benny-*/` | Template, Soul, seed memory, automation prompts and skills for each bot except hand-written Dr. EggBot. The `benny-*` skills link to `vendor/pstack/automations/benny/`; Benny's source URL uses the lock's repository, commit and subdirectory. |
| `.claude-plugin/plugin.json` | `.claude-plugin/marketplace.json`, `.cursor-plugin/plugin.json`, `gemini-extension.json` | The name, version, description and author are typed once. Change the version there. |
| All of the above, and the lock files | The tables between `<!-- generated:… -->` markers in `README.md`, `docs/README.ja.md` and `docs/INVENTORY.md` | `scripts/readme_tables.py`. The hand-written files count too. The Japanese bot summaries come from `purposeJa` in `scripts/lauren-bots.json`: add a line there when you add a bot. |

Every generated `SKILL.md`, `worker.md` and agent file starts with a line that sends its reader to the [runtime adapter](harness/runtime.md). Before anything is generated, the build checks that `vendor/` holds exactly the files the two locks list, with the Git blob hash each records.

The wording table, `scripts/host-terms.json`, has two lists:

- `terms`: text to find and its replacement, in order, specific phrases first. A term that no longer matches upstream changes nothing; `build.py` prints it as unused.
- `dropBlocks`: a paragraph or list item to remove, named by the file and the words it starts with. Used where Orca has no counterpart, such as Cursor's Custom Modes.

`test_generated_skills_agents_and_bots_have_no_cursor_or_grok_wording` fails when the generated `skills/`, `agents/`, `bots/` or `docs/guide/` still contain such wording. Allowed: the `watch-pr` source code, which names GitHub's review bot in identifiers, and the `url` line that credits where a bot came from. The Benny pack is not copied: the `benny-*` skills link to it in `vendor/pstack/automations/benny/`, where it still describes its Cursor deployment, and [Benny on Orca](benny-orca.md) maps that to Orca.

## Taking in upstream

```sh
python3 scripts/sync_upstream.py --source all                # the latest commit of every upstream
python3 scripts/sync_upstream.py --source pstack --ref "<sha>"  # pin one upstream to a commit
```

`--source` takes `pstack`, `how`, `brainmaxxing`, `noodle` or `all`. Without `--ref` it pins the latest upstream commit; for `pstack` that is the latest commit touching `pstack/` in `cursor/plugins`. The script fetches that commit with `git`, replaces `vendor/pstack/` or `vendor/lauren/<id>/`, rewrites `vendor/upstream.lock.json` and `vendor/collections.lock.json` from the fetched tree, then runs the three commands above. Paths under `omitted` in a lock stay out, and a source with an `include` list keeps only those paths. Running it again with the same commit changes nothing.

It prints one JSON report: the old and new commit, the upstream commits in between, added, removed and modified files, `staleReferences` (tracked text that still names the replaced commit or version), `mismatches` and the check results. The exit codes are in the [README](../README.md#upstream).

When the build stops after a sync:

| It says | Do this |
| --- | --- |
| Upstream differs under a hand-written file | Review the hand-written file against the new upstream file, then record the new blob for it in `HAND_WRITTEN` in `scripts/build.py`. When upstream removed the file, record `None`. When upstream added a file inside a hand-written folder, decide which one Orca keeps and record that file's blob as its own entry. |
| Upstream's default for a role has no Claude Code mapping, or the model defaults changed shape | Update `model_defaults()` or `PANEL_ROLES` in `scripts/build.py`. |
| A test finds Cursor or Grok wording in a generated file | Add a term to `scripts/host-terms.json`. Never edit the generated file. The table rewords the files copied from `vendor/pstack/`. A wrapper skill's `description` is taken from the original as it is, so a hit there is fixed where the wrapper is made: `collection_wrappers` in `scripts/build.py`, or `upstream_skill` in `scripts/bot_templates.py`. |
| `Unused entry in scripts/host-terms.json` | Upstream reworded that passage. Update or delete the entry. |

## What the checks cover

CI runs `build.py --check` and the tests on Python 3.11 on every pull request and push to `main`. The tests drive the commands against temporary folders: installing for all four agents, refusing to replace an existing skill, model validation, bot installs that keep Orca's files and memory, automation plans that stay disabled and are not created twice, and the sync against local Git repositories. They also check relative link targets in hand-written documents, which skills carry `disable-model-invocation`, which words a bot's files may use, and what the top level may contain. The link check does not fetch external URLs or validate heading anchors.

Not covered:

- Loading the extension in a live Gemini CLI. Its format follows the Gemini documentation.
- Creating a bot, registering an automation or starting workers in a running Orca. The tests build the `orca` commands and run them against stand-ins.
- A paid task in Cursor, Codex or Claude Code. Discovery paths are checked through temporary installs.
- Whether a model named in a test catalog exists. Test catalogs check validation only.
