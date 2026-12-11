# Maintaining this package

Rules for changing the repository are in [AGENTS.md](../AGENTS.md). This page says what each part is, how upstream is taken in, and what the checks do and do not cover.

```sh
deno task build  # regenerate
deno task check  # type-check and verify generated files and tables
deno task test
```

## Repository layout

| Path | What it holds | Changed by |
| --- | --- | --- |
| `vendor/` | Git sources, 14 published JSON recipes, their locks and provenance | Sync Git sources with `scripts/sync_upstream.ts` and recipes with `scripts/sync_grok_bots.ts` |
| `skills/`, `agents/`, `bots/`, `docs/guide/` | Generated files and the Orca adapters listed in `HAND_WRITTEN` | `scripts/build.ts` generates the package. Edit hand-written adapters at their source |
| `docs/` | This package's documents; `docs/harness/` holds the host adapters and bot layout reference | People, except generated `docs/guide/` and tables between `generated` markers |
| `scripts/` | Package build, recipe renderer (`published_bots.ts`, Deno 2), documentation tables, host mappings, sync and installation commands | People |
| `tests/`, `.github/` | The tests and the CI that runs them with `build.ts --check` | People |
| `.claude-plugin/plugin.json` | The package name, version, description and author | People |
| `.claude-plugin/marketplace.json`, `gemini-extension.json` | Host manifests derived from `.claude-plugin/plugin.json` | `scripts/build.ts` |
| `GEMINI.md` | Instructions loaded by the Gemini extension | People |

## What the build does

`outputs()` in `scripts/build.ts` lists the build inputs and outputs. The published recipe step needs Deno 2. The `HAND_WRITTEN` table records the Orca adapters for `make-bot-ui`, `setup-pstack` and `worktree-audit.sh`.

| Input | Output | What changes on the way |
| --- | --- | --- |
| `vendor/pstack/skills/`, `agents/`, `docs/guide/` | `skills/`, `agents/`, `docs/guide/`, except the hand-written paths | Markdown is reworded with `scripts/host-terms.json`, which turns upstream's Cursor and Grok wording into Claude Code, Codex and Orca wording. A guide link to upstream's Benny points at `vendor/pstack/automations/benny/`. Agent frontmatter loses its fixed model. Files that are not Markdown are copied byte for byte. |
| Upstream's `setup-pstack` skill and Claude Code adapter | `skills/setup-pstack/model-defaults.json` | The default model per role, in Claude Code's names. |
| `vendor/lauren/<collection>/**/SKILL.md` | `skills/<collection>-<name>/SKILL.md` | One wrapper per skill, linking to the whole original. |
| `vendor/grok-bots/`, recipe lock, `scripts/lauren-bots.json`, `scripts/host-terms.json` | Published bot templates, skills and wake prompts | Deno checks SHA-256 before rendering. Benny uses its separate pstack sources and `bot_templates.ts`. |
| `.claude-plugin/plugin.json` | `.claude-plugin/marketplace.json`, `gemini-extension.json` | The name, version, description and author are typed once. Change the version there. |
| All of the above, and the lock files | The tables between `<!-- generated:… -->` markers in both READMEs, the inventory, setup and maintainer guides | `scripts/readme_tables.ts`. The hand-written files count too. Add short English and Japanese descriptions to `summaries` in `scripts/lauren-bots.json` for a new bot. After publishing the bot in Orca, add its URL under the bot folder name in `shareLinks` in the same file. |

Every generated `SKILL.md`, `worker.md` and agent file links to the [runtime adapter](harness/runtime.md). The build verifies the Git snapshots in `vendor/pstack/` and `vendor/lauren/` against their locks. The recipe renderer checks each published JSON file against `vendor/grok-bots.lock.json`.

The pstack wording table in `scripts/host-terms.json` has two lists. Its separate `botRecipes` section maps exact source spans in each published recipe's profile, skill bodies and automation prompts. Frontmatter and memory retain the published text.

- `terms`: text to find and its replacement, in order, specific phrases first. A term that no longer matches upstream changes nothing; `build.ts` prints it as unused.
- `dropBlocks`: a paragraph or list item to remove, named by the file and the words it starts with. Used where Orca has no counterpart, such as Cursor's Custom Modes.

The wording check allows Cursor references where Tinkabot builds a Cursor plugin or Koala lists the hosts that use Kody. Published metadata, memory and source attribution keep their original wording. GitHub review-bot identifiers remain unchanged.

## Upstream

<!-- generated:upstream -->

| Source | Repository | Pinned commit | Files | License | Kept in |
| --- | --- | --- | --- | --- | --- |
| pstack 0.15.51 | [cursor/plugins](https://github.com/cursor/plugins), `pstack/` | [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) | 642 | MIT | [`vendor/pstack/`](../vendor/pstack/) |
| how | [poteto/how](https://github.com/poteto/how) | [`b1ef429`](https://github.com/poteto/how/commit/b1ef42969ea7a2bb50aa26c2480274828a0385e7) | 9 | MIT | [`vendor/lauren/how/`](../vendor/lauren/how/) |
| brainmaxxing | [poteto/brainmaxxing](https://github.com/poteto/brainmaxxing) | [`ec4d8e4`](https://github.com/poteto/brainmaxxing/commit/ec4d8e43dee639d6f5d94aed3ca16af7b298ecfc) | 35 | MIT | [`vendor/lauren/brainmaxxing/`](../vendor/lauren/brainmaxxing/) |
| noodle | [poteto/noodle](https://github.com/poteto/noodle) | [`82d2921`](https://github.com/poteto/noodle/commit/82d2921c52370f23f29086de81ccfb600939c037) | 145 | MIT | [`vendor/lauren/noodle/`](../vendor/lauren/noodle/) |

<!-- /generated:upstream -->

## Taking in upstream

```sh
deno run -A scripts/sync_upstream.ts --source all                # the latest commit of every upstream
deno run -A scripts/sync_upstream.ts --source pstack --ref "<sha>"  # pin one upstream to a commit
```

`--source` takes `pstack`, `how`, `brainmaxxing`, `noodle` or `all`. Without `--ref` it pins the latest upstream commit; for `pstack` that is the latest commit touching `pstack/` in `cursor/plugins`. The script fetches that commit with `git`, replaces `vendor/pstack/` or `vendor/lauren/<id>/`, rewrites `vendor/upstream.lock.json` and `vendor/collections.lock.json` from the fetched tree, then rebuilds, checks generated output and runs the tests. Paths under `omitted` in a lock stay out, and a source with an `include` list keeps only those paths. Running it again with the same commit changes nothing.

It prints one JSON report: the old and new commit, the upstream commits in between, added, removed and modified files, `staleReferences` (tracked text that still names the replaced commit or version), `mismatches` and the check results.

| Exit | Meaning | What to do |
| --- | --- | --- |
| 0 | Synced, rebuilt and verified | Review and commit the diff |
| 1 | The sync itself failed. Bad arguments or a failed fetch change nothing; `applied` in the report lists any source already replaced | Fix the command or the network, then run it again |
| 3 | The build rejected the new upstream, for example because upstream changed a file that has an Orca version. `vendor/` and the locks are already updated | Fix what `mismatches` names, then run it again |
| 4 | The build passed and the tests failed | Fix the failure under `checks` |

When the build stops after a sync:

| It says | Do this |
| --- | --- |
| Upstream differs under a hand-written file | Review the hand-written file against the new upstream file, then record the new blob for it in `HAND_WRITTEN` in `scripts/build.ts`. When upstream removed the file, record `null`. When upstream added a file inside a hand-written folder, decide which one Orca keeps and record that file's blob as its own entry. |
| Upstream's default for a role has no Claude Code mapping, or the model defaults changed shape | Update `modelDefaults()` or `panels` in `scripts/build.ts`. |
| A test finds Cursor or Grok wording in a generated file | Add a term to `scripts/host-terms.json`. Never edit the generated file. The table rewords the files copied from `vendor/pstack/`. A wrapper skill's `description` is taken from the original as it is, so a hit there is fixed where the wrapper is made: `wrappers()` in `scripts/build.ts`, or `outputs()` in `scripts/bot_templates.ts`. |
| `Unused entry in scripts/host-terms.json` | Upstream reworded that passage. Update or delete the entry. |

## Publishing bot share links

1. Start with a fresh publishing bot home named for the template. Use the [checkout installer](bots.md) at the merged, public commit on `main`. Pass `--portable` on both the preview and apply commands. Verify the printed GitHub link resolves to that commit.
2. Register the template’s automations disabled. Pass `--timezone UTC` when registering schedules in the publishing copy. Recipients choose their own timezone during setup.
3. In Orca, open **Settings → Sharing → Create copy link**. Select only the template’s skills and automations. Under **Include memory**, select only `memory/<template>.md` if present. Exclude personal notes and connections. Store the resulting URL under the template ID in `shareLinks` in `scripts/lauren-bots.json` and rebuild.
4. After a template or vendor update reaches `main`, reinstall the publishing copy at the new revision. Preview the template’s automation commands again. Registration skips entries in the receipt, so compare the existing IDs with the preview and use `orca automations edit <id>` to update changed prompts, triggers and destinations in place. Register missing entries disabled. Read back each ID with `orca automations show <id> --json`. In **Settings → Sharing → Manage sharing**, select the current template entries and choose **Update link** to keep the existing URL.
5. Run `deno task check-shares` to compare the published copies with the repository. CI also runs this check after pushes to `main` and daily.

## What the checks cover

On every pull request and push to `main`, CI runs `deno task fmt --check`, `deno task lint`, `deno task check` and `deno task test` on Deno 2.9. The `check` task type-checks the scripts and tests, then compares generated files with the build output.

The tests drive the commands against temporary folders: installing for all four agents, refusing to replace an existing skill, model validation, bot installs that keep Orca's files and memory, automation plans that stay disabled and are not created twice, and the sync against local Git repositories. They also check relative link targets in hand-written documents, which skills carry `disable-model-invocation`, which words a bot's files may use, and what the top level may contain. The link check does not fetch external URLs or validate heading anchors.

Not covered:

- Loading the extension in a live Gemini CLI. Its format follows the Gemini documentation.
- Creating a bot, registering an automation or starting workers in a running Orca. The tests build the `orca` commands and run them against stand-ins.
- A paid task in Cursor, Codex or Claude Code. Discovery paths are checked through temporary installs.
- Whether a model named in a test catalog exists. Test catalogs check validation only.
