# pstack-orca

Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) engineering workflows, adapted to run in **Orca**, **Claude Code** and **Codex**, together with bot templates for Orca. Cursor and Gemini CLI load the same skills. 日本語版は [docs/README.ja.md](docs/README.ja.md)。

## What is in it

<!-- generated:contents -->

| What | Count | Where |
| --- | --- | --- |
| Skills | 130 | [`skills/`](skills/) |
| Bot templates | 15 | [`bots/`](bots/) |
| Automations the templates declare | 9 | `bots/<id>/automations/` |
| Subagent definitions | 2 | [`agents/`](agents/) |
| Upstream sources, pinned | 4 | [`vendor/`](vendor/) |

<!-- /generated:contents -->

- The upstream files are kept unchanged in `vendor/`. A build turns them into the skills that are installed: it replaces Cursor and Grok wording with Claude Code, Codex and Orca wording, and adds one line that sends the reader to the [runtime adapter](docs/harness/runtime.md).
- Cloning, building or installing starts nothing. A bot exists only after its owner accepts Orca's Create bot card, and every automation is registered disabled.

## Install

Requires Deno 2.9 or later and the agent's own CLI. Run the commands from this checkout and replace example paths with your own. Keep the checkout where you cloned it: the installer makes links into it.

```sh
git clone https://github.com/posaune0423/pstack-orca.git
cd pstack-orca
deno run -A scripts/pstack.ts install --target claude --project /absolute/path/to/project
```

| Where | Install | Start with | Details |
| --- | --- | --- | --- |
| Claude Code | `deno run -A scripts/pstack.ts install --target claude --project <project>` links every skill into `<project>/.claude/skills/`. As a plugin instead: `claude --plugin-dir <checkout>`, or `/plugin marketplace add posaune0423/pstack-orca` and `/plugin install pstack-orca@pstack-orca`. | `/poteto-mode`, or `/pstack-orca:poteto-mode` as a plugin | [claude-code.md](docs/harness/claude-code.md) |
| Codex | `deno run -A scripts/pstack.ts install --target codex --project <project>` links into `<project>/.agents/skills/`. | `$poteto-mode` or the skill picker | [codex.md](docs/harness/codex.md) |
| Orca | Install for the agent you run inside Orca, as above. Orca adds workers, bots and automations through its CLI. | The same as the agent | [orca.md](docs/harness/orca.md) |
| An Orca bot | Three commands, each printing a plan until you add `--apply`: `offer-bot`, `install-bot`, `automations`. See below. | The bot's chat | [bots.md](docs/bots.md) |
| Cursor | `--target cursor`, or the plugin in `.cursor-plugin/`. | `/poteto-mode` | [cursor.md](docs/harness/cursor.md) |
| Gemini CLI | `--target gemini`, or `gemini extensions link <checkout>`. | `/skills list`, then activate `poteto-mode` | [gemini.md](docs/harness/gemini.md) |

`--target all` installs for all four agents, `--user` installs into your home folder instead of a project, and `--dry-run` prints the plan. When a different skill of the same name is already there, the install stops before creating anything. Load only one pstack at a time: a second copy with the same skill names collides.

- Installing does not install what a workflow itself needs, such as `git`, `gh`, `jq`, `rg` or Node, and it grants no connector access.
- On Windows, use a shell and an account that can create directory symlinks, or the Claude Code or Gemini plugin install.

To set up a bot from a template, preview each step first:

```sh
# 1. Print the `orca bot create --offer` command. From an Orca bot chat, add --apply to show the owner the Create bot card.
deno run -A scripts/pstack.ts offer-bot --template dr-eggbot --agent codex
# 2. After the owner accepts: preview the install into the existing folder containing bot.json.
deno run -A scripts/pstack.ts install-bot --template dr-eggbot --bot-home "/absolute/path/to/bot"
# 3. Preview the template's disabled automations.
deno run -A scripts/pstack.ts automations --template dr-eggbot --bot "<bot name>" --timezone Asia/Tokyo
```

After reviewing each plan, repeat `offer-bot` with `--apply`, `install-bot` with `--apply --replace-soul`, and `automations` with `--apply --receipt "/absolute/path/to/bot/.pstack-orca/automations.jsonl"`. Orca seeds a Soul when it creates a bot; replacing it saves a backup first. See [bots.md](docs/bots.md).

Set each pstack role's model with `deno run -A scripts/pstack.ts setup --output /absolute/path/to/project/.pstack/models.json`; see [models.md](docs/models.md). Without `--output`, setup writes into the current folder.

## Skills

Human entry points keep `disable-model-invocation: true`; skills intended for bots or automatic selection omit it. The tables describe that flag, not a restriction enforced by every host. Use the invocation syntax in the install table above.

<!-- generated:skills -->

| Group | Skills | Started by | Source | For example |
| --- | --- | --- | --- | --- |
| pstack workflows | 36 | 34 by a person with `/name`, 2 by a bot or the model | pstack | `poteto-mode`, `arena` … |
| pstack principles | 24 | a person, with `/name` | pstack | `principle-subtract-before-you-add`, `principle-test-behavior-not-implementation` … |
| Benny's workflows | 3 | 1 by a person with `/name`, 2 by a bot or the model | pstack (Benny) | `benny-reproduce-and-fix-issues`, `benny-setup` … |
| How, standalone | 1 | a person, with `/name` | how | `how-standalone` |
| Brainmaxxing | 6 | a person, with `/name` | brainmaxxing | `brainmaxxing-reflect`, `brainmaxxing-meditate` … |
| Noodle | 36 | a person, with `/name` | noodle | `noodle-plan`, `noodle-review` … |
| Bot design and upkeep | 3 | a bot or the model, on its own | written for Orca | `design-orca-bot`, `automation-healthcheck` … |
| Skills of the bot templates | 21 | a bot or the model, on its own | written for Orca | `samwise-garden`, `engineering-lead-decompose` … |
| **Total** | **130** |  |  |  |

<!-- /generated:skills -->

- Every skill, with what it is for: [docs/INVENTORY.md](docs/INVENTORY.md). `deno run -A scripts/pstack.ts list --kind skills` prints the names and paths.
- How, Brainmaxxing and Noodle have skills with the same names as pstack's (`how`, `reflect`, `plan`). Theirs are installed as `how-standalone`, `brainmaxxing-<name>` and `noodle-<name>`, and each links to the whole original workflow in `vendor/lauren/`. See [collections.md](docs/harness/collections.md), which also covers `pstack.ts init-brain`, the command that copies Brainmaxxing's starter vault into a project.
- New to pstack? Start with `poteto-mode` and upstream's [user guide](docs/guide/README.md).

## Bots

A template is a folder under `bots/`: a Soul, seed memory, the names of the skills the bot gets, and its automations.

<!-- generated:bots -->

| Bot | What it does | Skills it gets | Automations | Based on |
| --- | --- | --- | --- | --- |
| [benny](bots/benny/) | Triage scoped issue reports and coordinate verified reproduction or a reviewable draft fix. | `benny-orca-dispatch`, `benny-setup`, `benny-triage-issue-reports`, `benny-reproduce-and-fix-issues`; names pstack's `poteto-mode` for code work | Triage issue reports, Reproduce confirmed bugs | [upstream sources](https://github.com/cursor/plugins/tree/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/automations/benny) |
| [bond](bots/bond/) | Complete one explicitly scoped confidential transformation with minimal retention. | `bond-mission` | none | [public listing](https://x.ai/bot/iZvo8_lHfF0csZ-YmcZpv) |
| [den](bots/den/) | Relay the parent's authorized requests to an explicit allowlist of family bots. | `den-relay` | none | [public listing](https://x.ai/bot/0aEcF7mtG_zsDWXEUeOGx) |
| [Dr. EggBot](bots/dr-eggbot/) | Design focused Orca bots, prepare their Souls and skills, and propose evidence-based fleet maintenance. | `design-orca-bot`, `make-bot-ui`, `automation-healthcheck`, `transcript-healthcheck` | Transcript healthcheck, Automation healthcheck | [public listing](https://grok.com/marketplace/bots/dr-eggbot-v2) |
| [Engineering Lead](bots/engineering-lead/) | Own the authorized engineering loop from decomposition through a reviewable, verified result. | `engineering-lead-onboard`, `engineering-lead-decompose`, `engineering-lead-chase`, `engineering-lead-pr-attribution`, `engineering-lead-digest`; names pstack's `poteto-mode` for code work | Chase tracked work | [public listing](https://grok.com/marketplace/bots/engineering-lead) |
| [foreman](bots/foreman/) | Turn one construction business's operational backlog into a few concrete next actions. | `foreman-ops` | none | [public listing](https://x.ai/bot/cArvDM6FaDzcOxPn6BLfS) |
| [jobs](bots/jobs/) | Edit a product's feature direction into a small set of worthwhile choices. | `jobs-feature-edit` | none | [public listing](https://x.ai/bot/LqFDQ8zlNLQqlFP_vvzs_) |
| [koala](bots/koala/) | Plan a focused developer-product launch using the owner's existing distribution. | `koala-launch` | none | [public listing](https://x.ai/bot/55VuCAFXxFDHyaGPU3Bxt) |
| [loom](bots/loom/) | Draft a reply from the relevant email context without sending or reorganizing mail. | `loom-context-draft`, `loom-inbox-ui` | Loom inbox | [public listing](https://x.ai/bot/cElGnAaR55iPHK2DGdPdu) |
| [porshe](bots/porshe/) | Find existing collectible business income and identify the next collection action. | `porshe-collectibles` | Weekday collectibles scan | [public listing](https://x.ai/bot/BXDRX1jaURkI4Tx70zLg6) |
| [samwise](bots/samwise/) | Improve a scoped codebase and encode each verified recurring defect in a lasting check. | `samwise-garden`; names pstack's `poteto-mode` for code work | Garden the codebase | [public listing](https://x.ai/bot/XVhPCRTLUKviN4Lr4-AlP) |
| [stank](bots/stank/) | Give a brief shower reminder at the owner's chosen local time. | `stank-reminder` | Evening shower reminder | [public listing](https://x.ai/bot/FuUabKAg1U5Hyi39TvpTi) |
| [tinkabot](bots/tinkabot/) | Package a selected API as a minimal verified agent plugin for the intended host. | `wrap-api-as-plugin`, `prove-plugin-local`, `publish-plugin`; names pstack's `poteto-mode` for code work | none | [public listing](https://grok.com/marketplace/bots/tinkabot) |
| [떡이](bots/tteoki/) | Edit an owner's social account with evidence and one focused next-post draft. | `tteoki-account-edit` | none | [public listing](https://x.ai/bot/WWh_DzFT09A2-d12tUvj1) |
| [wing](bots/wing/) | Draft truthful dating-app text from the user's supplied context. | `wing-draft` | none | [public listing](https://x.ai/bot/7tQzGIL3WcHG8_Nt7CVwv) |

<!-- /generated:bots -->

- The templates based on a public listing are summaries, not the original bots. Each was written for Orca from the name, description and advertised behavior of one of Lauren Tan's Grok bots; the original Souls, skills and prompts were not obtained. Benny is different: its upstream sources are kept unchanged in [`vendor/pstack/automations/benny/`](vendor/pstack/automations/benny/README.md), and [Benny on Orca](docs/benny-orca.md) maps its settings.
- `install-bot` writes only what Orca reads from a bot's folder. It never replaces Orca's own files, keeps existing memory, and replaces an existing Soul only with `--replace-soul`, after saving it. See [bots.md](docs/bots.md) for each step, and [the bot layout](docs/harness/orca-bot-layout.md) for what Orca expects in the folder.
- To bring over a bot you have in another app, use Orca's own bot import (`orca skills get orca-cli --reference bot-import`).

## Automations

In Orca an automation is anything that starts a bot's run without a person typing: a schedule or an event rule. A template declares its automations, and `pstack.ts automations` registers them.

<!-- generated:automations -->

| Automation | Bot | Started by | Registered as |
| --- | --- | --- | --- |
| Triage issue reports | benny | what the owner chooses, such as `on:slack.message in=<#channel>` | disabled |
| Reproduce confirmed bugs | benny | what the owner chooses, such as `on:slack.message in=<#channel>` | disabled |
| Transcript healthcheck | Dr. EggBot | schedule `44 8 * * 1-5` | disabled |
| Automation healthcheck | Dr. EggBot | schedule `49 8 * * 1` | disabled |
| Chase tracked work | Engineering Lead | what the owner chooses, such as `trigger:0 10 * * 1-5` | disabled |
| Loom inbox | loom | what the owner chooses, such as `on:gmail.new_email` | disabled |
| Weekday collectibles scan | porshe | schedule `0 8 * * 1-5` | disabled |
| Garden the codebase | samwise | what the owner chooses, such as `on:github.pr_merged in=<owner/repo>` or `trigger:0 9 * * 1` | disabled |
| Evening shower reminder | stank | schedule `0 20 * * *` | disabled |

<!-- /generated:automations -->

- A schedule needs `--timezone <IANA zone>`. No timezone is guessed.
- Where the owner chooses, nothing is created until you pass `--choose "<automation>=trigger:<cron>"` or `--choose "<automation>=on:<source>.<event> …"`. For an event, `--apply` first asks Orca whether the bot has that connector.
- `--apply --receipt <file>` creates them and records their ids; a name already in the receipt is not created twice. Enable each one in Orca when you want it to run.

## Upstream

<!-- generated:upstream -->

| Source | Repository | Pinned commit | Files | License | Kept in |
| --- | --- | --- | --- | --- | --- |
| pstack 0.15.51 | [cursor/plugins](https://github.com/cursor/plugins), `pstack/` | [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) | 642 | MIT | [`vendor/pstack/`](vendor/pstack/) |
| how | [poteto/how](https://github.com/poteto/how) | [`b1ef429`](https://github.com/poteto/how/commit/b1ef42969ea7a2bb50aa26c2480274828a0385e7) | 9 | MIT | [`vendor/lauren/how/`](vendor/lauren/how/) |
| brainmaxxing | [poteto/brainmaxxing](https://github.com/poteto/brainmaxxing) | [`ec4d8e4`](https://github.com/poteto/brainmaxxing/commit/ec4d8e43dee639d6f5d94aed3ca16af7b298ecfc) | 35 | MIT | [`vendor/lauren/brainmaxxing/`](vendor/lauren/brainmaxxing/) |
| noodle | [poteto/noodle](https://github.com/poteto/noodle) | [`82d2921`](https://github.com/poteto/noodle/commit/82d2921c52370f23f29086de81ccfb600939c037) | 145 | MIT | [`vendor/lauren/noodle/`](vendor/lauren/noodle/) |

<!-- /generated:upstream -->

`vendor/` holds these files byte for byte, and the two lock files in it record the Git blob hash of each. Take in upstream changes with the sync script, never by editing `vendor/` or a lock:

```sh
deno run -A scripts/sync_upstream.ts --source all                # the latest commit of every upstream
deno run -A scripts/sync_upstream.ts --source pstack --ref "<sha>"  # pin one upstream to a commit
```

It replaces the vendored files, rewrites the locks, rebuilds, runs the tests and prints one JSON report. The exit code says what is left to do:

| Exit | Meaning | What to do |
| --- | --- | --- |
| 0 | Synced, rebuilt and verified | Review and commit the diff |
| 1 | The sync itself failed. Bad arguments or a failed fetch change nothing; `applied` in the report lists any source already replaced | Fix the command or the network, then run it again |
| 3 | The build rejected the new upstream, for example because upstream changed a file that has an Orca version. `vendor/` and the locks are already updated | Fix what `mismatches` names, then run it again |
| 4 | The build passed and the tests failed | Fix the failure under `checks` |

How the build adapts upstream, and what the checks do not cover: [maintaining.md](docs/maintaining.md).

## Repository layout

| Path | What it holds | Changed by |
| --- | --- | --- |
| `vendor/` | Upstream originals (including Benny in `pstack/automations/benny/`), two lock files, and the provenance notes in `research.json` | `scripts/sync_upstream.ts`; people for `research.json` |
| `skills/`, `agents/`, `bots/`, `docs/guide/` | Generated, except the hand-written Orca skills and Dr. EggBot that `HAND_WRITTEN` in `scripts/build.ts` lists. `skills/` is what gets installed | `scripts/build.ts`; people for the hand-written files |
| `docs/` | This package's documents; `docs/harness/` holds the host adapters and bot layout reference | People, except generated `docs/guide/` and tables between `generated` markers |
| `scripts/` | `build.ts` and `readme_tables.ts` with their inputs (`host-terms.json`, the wording table; `lauren-bots.json`, the bot summaries), `sync_upstream.ts`, the installer `pstack.ts`, `snapshot.ts` | People |
| `tests/`, `.github/` | The tests and the CI that runs them with `build.ts --check` | People |
| `.claude-plugin/plugin.json` | The package name, version, description and author | People |
| `.claude-plugin/marketplace.json`, `.cursor-plugin/plugin.json`, `gemini-extension.json` | Host manifests derived from `.claude-plugin/plugin.json` | `scripts/build.ts` |
| `GEMINI.md` | Instructions loaded by the Gemini extension | People |

After changing a hand-written skill or bot, a script, its input or a host mapping, run the build and the checks: the three commands are at the top of [maintaining.md](docs/maintaining.md).

`build.ts` calls `scripts/readme_tables.ts` to write the tables between `<!-- generated:… -->` markers. Change that script or its inputs, then rebuild; edit other prose and tables directly. Rules for working on this repository are in [AGENTS.md](AGENTS.md).

## License

MIT. Upstream pstack, How, Brainmaxxing and Noodle are Lauren Tan's, under their own MIT licenses. See [NOTICE.md](docs/NOTICE.md) for authors and sources.
