# Maintaining this package

Rules for changing the repository are in [AGENTS.md](../AGENTS.md). This page says what each part is, how upstream is taken in, and what the checks do and do not cover.

```sh
deno task build  # regenerate
deno task check  # type-check and verify generated files and tables
deno task test
```

To regenerate the README illustration, run the command at the top of [hero.ts](assets/hero.ts). It uses a pinned [Inter font under SIL OFL 1.1](https://github.com/google/fonts/blob/e1d6480102fed30739fead0faee463101f892c8f/ofl/inter/OFL.txt) and writes the lettering as SVG paths.

## Repository layout

| Path | What it holds | Changed by |
| --- | --- | --- |
| `vendor/` | Git sources, 14 published JSON recipes, grok.com's bot avatar motion, their locks and provenance | Sync Git sources with `scripts/sync_upstream.ts`, recipes with `scripts/sync_grok_bots.ts` and the avatar motion with `scripts/sync_grok_bot_motion.ts` |
| `skills/`, `agents/`, `bots/`, `docs/guide/` | Generated files and the Orca adapters listed in `HAND_WRITTEN` | `scripts/build.ts` generates the package. Edit hand-written adapters at their source |
| `docs/` | This package's documents; `docs/harness/` holds the host adapters and bot layout reference | People, except generated `docs/guide/` and tables between `generated` markers |
| `scripts/` | Package build, recipe renderer (`published_bots.ts`, Deno 2), documentation tables, host mappings, sync and installation commands | People |
| `tests/`, `.github/` | The tests and the CI that runs them with `build.ts --check` | People |
| `.claude-plugin/plugin.json` | The package name, version, description and author | People |
| `.claude-plugin/marketplace.json`, `gemini-extension.json`, `orca-plugin.json` | Host manifests derived from `.claude-plugin/plugin.json` | `scripts/build.ts` |
| `orca/` | The Orca plugin's worker, panel and installer | People |
| `GEMINI.md` | Instructions loaded by the Gemini extension | People |
| `CHANGELOG.md` | One section per release tag, newest first | `.github/workflows/release.yml` |

## What the build does

`outputs()` in `scripts/build.ts` lists the build inputs and outputs. The published recipe step needs Deno 2. The `HAND_WRITTEN` table records the Orca adapters for `make-bot-ui`, `setup-pstack` and `worktree-audit.sh`.

| Input | Output | What changes on the way |
| --- | --- | --- |
| `vendor/pstack/skills/`, `agents/`, `docs/guide/` | `skills/`, `agents/`, `docs/guide/`, except the hand-written paths | `scripts/host-terms.json` adapts Markdown and explicitly named support files for Claude Code, Codex and Orca. A guide link to upstream's Benny points at `vendor/pstack/automations/benny/`. Agent frontmatter loses its fixed model. Other support files are copied byte for byte. |
| Upstream's `setup-pstack` skill and Claude Code adapter | `skills/{setup-pstack,poteto-mode}/model-defaults.json` | The default model per role, in Claude Code's names, bundled with both skills. |
| `vendor/lauren/<collection>/**/SKILL.md` | `skills/<collection>-<name>/SKILL.md` | One wrapper per skill, linking to the whole original. |
| `vendor/grok-bots/`, recipe lock, `scripts/lauren-bots.json`, `scripts/host-terms.json` | Published bot templates, skills and wake prompts | Deno checks SHA-256 before rendering. Benny uses its separate pstack sources and `bot_templates.ts`. |
| `.claude-plugin/plugin.json` | `.claude-plugin/marketplace.json`, `gemini-extension.json`, `orca-plugin.json` | The name, version, description and author are typed once. Change the version there. The Orca manifest's own fields are in `orcaManifest()` in `scripts/build.ts`. |
| All of the above, and the lock files | The tables between `<!-- generated:… -->` markers in both READMEs, the inventory, setup and maintainer guides | `scripts/readme_tables.ts`. The hand-written files count too. Add short English and Japanese descriptions to `summaries` in `scripts/lauren-bots.json` for a new bot. After publishing the bot in Orca, add its URL under the bot folder name in `shareLinks` in the same file. |

Every generated `SKILL.md`, `worker.md` and agent file links to the [runtime adapter](harness/runtime.md). The build verifies the Git snapshots in `vendor/pstack/` and `vendor/lauren/` against their locks. The recipe renderer checks each published JSON file against `vendor/grok-bots.lock.json`.

The pstack wording table in `scripts/host-terms.json` has two lists. Its separate `botRecipes` section maps exact source spans in each published recipe's profile, skill frontmatter and body, automation prompts, memory, and descriptive metadata. The recipe archive keeps the original text.

- `terms`: text to find and its replacement, in order, specific phrases first. Set `path` to scope a rule to one file. A rule without a path applies to Markdown. `build.ts` prints unused rules.
- `dropBlocks`: a paragraph or list item to remove, named by the file and the words it starts with. Used where Orca has no counterpart, such as Cursor's Custom Modes.

The distributed wording test scans `skills/`, `bots/`, and `agents/`. Its allowlist covers archived recipe source URLs and the GitHub identifiers used to attribute existing review comments.

## Upstream

<!-- generated:upstream -->

| Source | Repository | Pinned commit | Files | License | Kept in |
| --- | --- | --- | --- | --- | --- |
| pstack 0.15.51 | [cursor/plugins](https://github.com/cursor/plugins), `pstack/` | [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) | 200 | MIT | [`vendor/pstack/`](../vendor/pstack/) |
| how | [poteto/how](https://github.com/poteto/how) | [`b1ef429`](https://github.com/poteto/how/commit/b1ef42969ea7a2bb50aa26c2480274828a0385e7) | 8 | MIT | [`vendor/lauren/how/`](../vendor/lauren/how/) |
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

## Prepare a publishing bot from a checkout

Run these commands in the public revision of pstack-orca that you intend to share. Use Deno 2.9 or later. The commands preview their changes until you pass `--apply`.

### 1. Propose the bot

```sh
deno run -A scripts/pstack.ts offer-bot --template dr-eggbot --agent codex
```

This prints the `orca bot create --offer` command. From an authorized Orca bot chat, add `--apply` to show the owner the Create bot card. The bot exists once the owner accepts it.

### 2. Install the template into the bot's folder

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

Run `install-bot` again to update the template, or after moving a checkout used in local mode. It refreshes the skills it installed and refuses one that was edited in the bot's folder. If the Soul changes, including when switching modes, use `--replace-soul` after reviewing the preview. Links made by an earlier version of the installer are removed. Previously copied skill folders outside the current template are kept so that an update preserves owner edits and skills from other templates. Automation prompts are not copied; they stay in this package and reach Orca through the next command.

### 3. Register the automations

```sh
deno run -A scripts/pstack.ts automations --template dr-eggbot --bot "<bot name>" --timezone UTC
```

Adding `--apply --receipt /absolute/path/to/automations.jsonl` registers them **disabled** and records the returned ids. An existing receipt also recognizes the five former display names. Inspect the recorded IDs to update an existing automation's prompt or title. To migrate Loom from an earlier trigger, disable the old automation in Orca, back up the receipt and remove only its `Loom inbox` entry. Rerun registration and verify that the new, disabled `Email inbox wake` uses `webhook.call` before enabling it. Choose the audit scope and enable each automation in Orca only when you want it to run.

Some templates leave what starts an automation to the owner. The plan lists those under `needsChoice`, with suggestions, and creates nothing for them. Choose a schedule or an event rule for each:

```sh
deno run -A scripts/pstack.ts automations --template benny --bot benny \
  --choose "Triage issue reports=on:slack.message in=#bugs"
```

For an event rule, `--apply` first asks Orca (`orca automations trigger-options --bot <name>`) whether the event exists and the bot has that connector. Without the connector it stops and names the command that offers it, `orca bot connectors --offer <service>` (`google` for Gmail and Calendar events).

## Releasing

Skills, bot templates and the Orca plugin share one version, `version` in `.claude-plugin/plugin.json`. A `vX.Y.Z` tag on `main` releases all three.

```sh
deno task release bump 0.2.0      # set the version and rebuild the derived manifests
# commit as "chore(release): v0.2.0" and land it on main, then wait for CI on that commit
deno task release tag 0.2.0       # check, then tag origin/main and push the tag
```

Orca installs the newest `vX.Y.Z` tag whether or not a GitHub release exists, so `deno task release tag` gates the tag itself. It fetches `origin main` and its tags, then refuses to tag unless:

- `.claude-plugin/plugin.json` and `orca-plugin.json` on `origin/main` have the version, and the tag is new and higher than every existing `v*` tag.
- GitHub Actions succeeded on that exact commit for both [Validate portable package](../.github/workflows/validate.yml) and [Check published bot shares](../.github/workflows/check-shares.yml). It reads the newest run of each with `gh run list --commit`, so it needs the GitHub CLI signed in, and it stops while a run is missing, still running or not successful. There is no flag to skip this.

It then creates a lightweight tag on that commit and pushes it with `git push origin refs/tags/vX.Y.Z`.

Pushing the tag starts [release.yml](../.github/workflows/release.yml). Its first job checks again before the GitHub release and `CHANGELOG.md` are written. These checks run after the tag exists, so they cannot withdraw it: Orca users can already install that tag. When one fails, fix forward with a new patch version.

- `deno task release verify` checks that the tag equals the version in `.claude-plugin/plugin.json` and `orca-plugin.json` at the tag, that the tagged commit is on `main`, and that the tag is higher than every earlier `v*` tag.
- The format, lint, type, test and plugin size checks from CI, and `deno task check-shares`, which compares each published bot share with the repository.
- `orca plugin validate .`, run with the CLI from the newest Orca Linux package. It reads the manifest and files and never runs plugin code.

The second job publishes:

| Part | What the release does |
| --- | --- |
| Skills | Nothing to upload. `npx skills add` and the Claude Code marketplace read the repository. The notes list added, removed and updated skills, and the files changed in each upstream source under `vendor/` that the skills wrap. |
| Bots | Nothing to upload. The share links in `scripts/lauren-bots.json` stay the same. The notes list each changed bot with its link. Update the published copies first, as in [Publishing bot share links](#publishing-bot-share-links). |
| Orca plugin | orca.dev lists the newest `vX.Y.Z` tag. Its catalog never replaces a published version, so a wrong release needs a new tag. |

`deno task release notes` writes the GitHub release notes from the commits since the previous tag, grouped by their conventional commit type. `deno task release changelog` adds the same notes, without the install steps, to `CHANGELOG.md`, and the workflow commits that to `main` as `docs(changelog): vX.Y.Z`. Rerunning the workflow edits the release and leaves `CHANGELOG.md` as it is.

One-time setup: give the repository the `orca-plugin` topic. The community catalog (`stablyai/orca-community-plugins`) then lists the newest `vX.Y.Z` tag, usually within an hour, and Orca updates catalog installs from it. The catalog's `status.json` says why a release is not listed. The workflow sets its own job permissions; if the organization restricts them, allow read and write workflow permissions under **Settings → Actions → General**.

## The Orca plugin

`orca-plugin.json` makes the repository an Orca plugin. Its worker, `orca/main.ts`, loads as TypeScript with no build step. Its panel, `orca/panel/`, is an HTML frame that asks the worker for its state; Orca's component panels show only static PNG or JPEG images, and the bot avatars are animated. Orca's manifest reserves a `skills` contribution but does not accept one yet, and it has no bot contribution, so the plugin delivers each part this way:

| Part | How the plugin delivers it |
| --- | --- |
| Skills | **Install skills** copies the package to `~/.pstack-orca/versions/<version>` and each skill to `~/.agents/skills`, the shared folder Orca's own skill installer uses for Claude Code, Codex, Cursor and Gemini CLI. Links that leave a skill folder, such as `../../docs/harness/runtime.md`, are rewritten to absolute library paths, and the library keeps `scripts/` so `setup-pstack` and the collection commands run. Antigravity and Grok get a link to each copy when their home folder exists. |
| Agents | `agents/*.md` go to `~/.claude/agents`. |
| Bots | The panel lists every template in `bots/` with its share link from `shareLinks`, a link to its original, and, for Grok recipes, the avatar grok.com draws for the recipe's shape and colour. |
| Provenance | The panel's **Sources** tab reads the locks in `vendor/` and links each upstream at its pinned commit, and the lock in this repository. |
| Updates | A tag push publishes a release; the community catalog lists the new `vX.Y.Z` tag, and Orca installs it for those who installed from the catalog and keep automatic plugin updates on: it checks at startup and every 6 hours, and a community release becomes eligible 12 hours after that Orca first sees it. An update that asks for new access or comes from another repository waits for approval. When the worker starts on the new version, it refreshes what an earlier install wrote. The worker also asks GitHub for the latest release at start and every 6 hours, and shows a newer one in the status bar and the panel, with the command for a Git install, which Orca never updates by itself. |

Ownership is per file: each copy records the SHA-256 of every file it wrote, and `~/.pstack-orca/.pstack-orca.json` records the links and subagents. A copy with a file the owner added or changed is kept and reported, never replaced or removed. Updates build beside the old entry and swap it in with a rename, so a failure leaves the previous version working. The state file records each swap before it starts, and the next run finishes or undoes an interrupted one, removing a leftover only when it holds nothing but what the plugin wrote. The plugin takes over `~/.pstack-orca` only when it is missing or empty. One install runs at a time: each run writes its own lock file in `~/.pstack-orca`, naming its process, and stops if another running process holds one. A lock left by a process that has exited is removed at once, and one held by a running process never is. Orca refuses a plugin that contains symlinks, more than 2,000 files and folders together, more than 50 MiB of files, a path over 1,024 bytes or deeper than 64 folders. `deno task plugin-size` counts the committed tree with `git ls-tree -r -t`, as Orca does when it installs from Git, and fails past a limit; CI runs it on every push and pull request, writes the table to the job summary and, on a pull request, shows the change against the base branch. To stay under the entry limit, the upstream snapshot omits statechart's own tests and fixtures (`skills/statechart/scripts/test/`), which agents never run.

The avatars are grok.com's own: `vendor/grok-bot-motion/` keeps its module factories and styles verbatim, and `port.js` replaces only the React parts. They are xAI's work, outside this package's MIT license; read its [NOTICE](../vendor/grok-bot-motion/NOTICE.md) before changing them. `deno task sync-grok-bot-motion` copies them again from a public marketplace page. `deno task verify-grok-bot-motion` checks frame by frame that the port draws what grok.com's MotionMark component draws for every shape the bots use, and `--live` compares the whole avatar, sequencing included, with the one on a live grok.com page. They need Google Chrome; `sync` and `--live` also need the network.

`deno task check-panel` renders the panel in Chrome at sidebar widths from 260 to 800 pixels and fails when anything sticks out of its card or list, when a button's icon is off the middle of its label's capitals by more than a quarter pixel, when typing in the skill search loses what was typed, or when a failed first request leaves no way to retry.

To try a change, run `orca plugin validate .` from a clean checkout, because an installed `node_modules` adds symlinks. Then load it with `orca plugin dev load <dir>` and open the panel or call `orca plugin dev request local.pstack-orca state`.

## Publishing bot share links

1. Start with a fresh publishing bot home named for the template. Use the [checkout installer](#prepare-a-publishing-bot-from-a-checkout) at the merged, public commit on `main`. Pass `--portable` on both the preview and apply commands. Verify the printed GitHub link resolves to that commit.
2. Register the template’s automations disabled. Pass `--timezone UTC` when registering schedules in the publishing copy. Recipients choose their own timezone during setup.
3. In Orca, open **Settings → Sharing → Create copy link**. Select only the template’s skills and automations. Under **Include memory**, select only `memory/<template>.md` if present. Exclude personal notes and connections. Store the resulting URL under the template ID in `shareLinks` in `scripts/lauren-bots.json` and rebuild.
4. After a template or vendor update reaches `main`, reinstall the publishing copy at the new revision. Preview the template’s automation commands again. Registration skips entries in the receipt, so compare the existing IDs with the preview and use `orca automations edit <id>` to update changed prompts, triggers and destinations in place. Register missing entries disabled. Read back each ID with `orca automations show <id> --json`. In **Settings → Sharing → Manage sharing**, select the current template entries and choose **Update link** to keep the existing URL.
5. Run `deno task check-shares` to compare the published copies with the repository. CI also runs this check after pushes to `main` and daily.

## What the checks cover

On every pull request and push to `main`, CI runs `deno task fmt --check`, `deno task lint`, `deno task check`, `deno task test`, `deno task check-panel`, `deno task verify-grok-bot-motion` and `deno task plugin-size` on Deno 2.9. The `check` task type-checks the scripts and tests, then compares generated files with the build output.

The tests drive the commands against temporary folders: installing for all four agents, refusing to replace an existing skill, model validation, bot installs that keep Orca's files and memory, automation plans that stay disabled and are not created twice, and the sync against local Git repositories. They also check relative link targets in hand-written documents, which skills carry `disable-model-invocation`, which words a bot's files may use, and what the top level may contain. The link check does not fetch external URLs or validate heading anchors.

Not covered:

- Loading the extension in a live Gemini CLI. Its format follows the Gemini documentation.
- Creating a bot, registering an automation or starting workers in a running Orca. The tests build the `orca` commands and run them against stand-ins.
- A paid task in Cursor, Codex or Claude Code. Discovery paths are checked through temporary installs.
- Whether a model named in a test catalog exists. Test catalogs check validation only.
