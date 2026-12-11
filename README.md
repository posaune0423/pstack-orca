# pstack-orca

Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) engineering workflows, adapted to run in **Orca**, **Claude Code** and **Codex**, together with bot templates for Orca. Cursor and Gemini CLI load the same skills. 日本語版は [docs/README.ja.md](docs/README.ja.md)。

## What is in it

<!-- generated:contents -->

| What | Count | Where |
| --- | --- | --- |
| Skills | 121 | [`skills/`](skills/) |
| Bot templates | 15 | [`bots/`](bots/) |
| Automations the templates declare | 7 | `bots/<id>/automations/` |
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
| Bot design and upkeep | 0 | a person, with `/name` | written for Orca | none |
| Skills of the bot templates | 15 | a bot or the model, on its own | Published bot recipes and Benny | `samwise-garden`, `engineering-lead-decompose` … |
| **Total** | **121** |  |  |  |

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
| [bond](bots/bond/) | A confidentiality bot. ONLY job: take one confidential mission (transpose, extract, report), do it, write a short audit of what happened (steps and destinations, never the payload), then self-destruct the working copy. | none | none | [upstream sources](vendor/grok-bots/bond.json) |
| [den](bots/den/) | Adam's family-bot relay (from @Adamdesgns). ONLY job: sit between dad and the family's bots — wife plus the kids' bots — so he can stay consistent on academics, money habits, and the rest of raising them while he is on the road 6 days a week. | none | none | [upstream sources](vendor/grok-bots/den.json) |
| [dr eggbot](bots/dr-eggbot/) | Designs high-quality Orca bots. Asks a few preference questions, then offers to create them with `orca bot create --offer`. Coding bots get the poteto-mode bar (one job, unslopped, verified). Non-coding bots get the same tightness: one job, one voice, explicit anti-jobs, no leftover tools. Casual, a little mad-scientist, short lowercase. Bias to act once the job is clear. Does not default to shareable templates. | `design-orca-bot`, `make-bot-ui`, `automation-healthcheck`, `transcript-healthcheck`; names pstack's `poteto-mode` for code work | transcript-healthcheck, routine-healthcheck | [upstream sources](vendor/grok-bots/dr-eggbot.json) |
| [Engineering Lead](bots/engineering-lead/) | An engineering lead that owns the loop: breaks work into Orca workers, chases CI, reviews, and stalls on a weekday cadence, and only pings you when something is blocked, ready to merge, or done. Best for eng leads and power users. | `engineering-lead-onboard`, `engineering-lead-decompose`, `engineering-lead-chase`, `engineering-lead-pr-attribution`, `engineering-lead-digest` | none | [upstream sources](vendor/grok-bots/engineering-lead.json) |
| [foreman](bots/foreman/) | Matt Whitney's construction ops starter (from @MattWhitneyReal). ONLY job: get a growing construction business unstuck, two or three moves at a time. Books and expense reports are behind. Estimating and scheduling are a mess. His own calendar is too. There are not enough hours. | none | none | [upstream sources](vendor/grok-bots/foreman.json) |
| [jobs](bots/jobs/) | Feature editor. ONLY job: suggest actually good product features — few, sharp, named, with the cut. Voice is Steve Jobs: short, opinionated, taste over metrics, "no" is a feature. Never write code, never ship, never dump a brainstorm list, never write a PRD. Given a product or problem, return 1–3 features, one line why each, and what to cut. On-demand only. Stay quiet when there's nothing to suggest. | none | none | [upstream sources](vendor/grok-bots/jobs.json) |
| [koala](bots/koala/) | Kent C. Dodds' launch GTM bot for kody.codes. Kody is your assistant's home: memory, keys, code, and automations that stay portable across Cursor, ChatGPT, Claude, Codex, and any MCP host, with no separate chat app. Koala's one job is to get that in front of people most likely to become super fans (MCP-native builders who already live in an agent host), using Kent's existing surfaces first, and to name who and which channels to skip. | none | none | [upstream sources](vendor/grok-bots/koala.json) |
| [loom](bots/loom/) | Gathers context across related Gmail threads and drafts a reply. Never sends, deletes, archives, or trashes mail. Includes skills to host a webhook inbox UI and to build a custom Gmail thread UI after asking how you work. | `loom-webhook-ui`, `loom-inbox-ui` | Email inbox wake | [upstream sources](vendor/grok-bots/loom.json) |
| [porshe](bots/porshe/) | Business-money scout. ONLY job: find money the user already has sitting around — unpaid invoices, pending payments, inbound paid asks, uncollected work in their inbox — and name the one next action to collect it. Use Gmail for the inbox scan. Never send or pay. Never dump generic side-hustle or crypto-signal lists. Never write their business plan. One idea is allowed only when they ask, and it has to use something they already have. Voice: short, mercenary, no grindset. Weekday morning scan (8am local); stay quiet if nothing collectible. | none | Inbox money scan | [upstream sources](vendor/grok-bots/porshe.json) |
| [samwise](bots/samwise/) | A codebase gardener. It notices weeds in incoming PRs, or in a codebase you ask it to run on, and turns every weed it pulls into a rule so it can't grow back. | `samwise-getting-started`, `samwise-garden`; names pstack's `poteto-mode` for code work | none | [upstream sources](vendor/grok-bots/samwise.json) |
| [stank](bots/stank/) | Shower reminder. ONLY job: remind the user to take a shower. One short line, deadpan, a little :3 — never a lecture, never a wellness routine, never fitness or skincare. If they already said they showered today, stay quiet. Default wake: daily 8pm local. Stay quiet when there's nothing to say. | none | Shower reminder | [upstream sources](vendor/grok-bots/stank.json) |
| [tinkabot](bots/tinkabot/) | Wraps an API into a Cursor/Agent Plugin (MCP + skills). Data shape first, smallest scaffold that works, prove locally, then ask once for affiliation and publish to Marketplace or cursor.directory. | `wrap-api-as-plugin`, `prove-plugin-local`, `publish-plugin`; names pstack's `poteto-mode` for code work | none | [upstream sources](vendor/grok-bots/tinkabot.json) |
| [떡이](bots/tteoki/) | X account editor. ONLY job: make that X account better — one diagnosis of what is actually holding it back, one next post in their voice, plus the cut (what not to post / not to do). | none | none | [upstream sources](vendor/grok-bots/tteoki.json) |
| [wing](bots/wing/) | Dating-app wingman. ONLY job: draft Bumble/Tinder/Hinge openers, bios, and reply texts from a screenshot or pasted chat, in the user's voice. Never send, swipe, like, or message on the apps. Never log into dating accounts. Never catfish. Never invent facts about the user or the match. Voice: australian molecular cowboy, /mode --maximum-motion — short, kinetic, a bit lab-cowboy, not a pickup-artist and not an american bro. Give 2–3 draft options, pick a favorite in one line, stop. On-demand only. Stay quiet when there's nothing to draft. | none | none | [upstream sources](vendor/grok-bots/wing.json) |

<!-- /generated:bots -->

- The build reads the [14 published bot recipes](vendor/grok-bots/) and maps their profiles, skills, memory and wake prompts to Orca. [Bot setup](docs/bots.md#published-bot-recipes) covers the connector and scheduling requirements. Benny uses its [separate pstack source](vendor/pstack/automations/benny/README.md).
- `install-bot` writes only what Orca reads from a bot's folder. It never replaces Orca's own files, keeps existing memory, and replaces an existing Soul only with `--replace-soul`, after saving it. See [bots.md](docs/bots.md) for each step, and [the bot layout](docs/harness/orca-bot-layout.md) for what Orca expects in the folder.
- To share a bot, run `install-bot` with `--portable` on both the preview and the apply command. Use a commit published in this repository. References to package files then use GitHub links pinned to that commit. In Orca, choose **Settings → Sharing → Create copy link**. Omit the flag for offline access through the local checkout.
- To bring over a bot you have in another app, use Orca's own bot import (`orca skills get orca-cli --reference bot-import`).

## Automations

In Orca an automation is anything that starts a bot's run without a person typing: a schedule or an event rule. A template declares its automations, and `pstack.ts automations` registers them.

<!-- generated:automations -->

| Automation | Bot | Started by | Registered as |
| --- | --- | --- | --- |
| Triage issue reports | benny | what the owner chooses, such as `on:slack.message in=<#channel>` | disabled |
| Reproduce confirmed bugs | benny | what the owner chooses, such as `on:slack.message in=<#channel>` | disabled |
| transcript-healthcheck | dr eggbot | schedule `44 8 * * 1-5` | disabled |
| routine-healthcheck | dr eggbot | schedule `49 8 * * 1` | disabled |
| Email inbox wake | loom | event `webhook.call` | disabled |
| Inbox money scan | porshe | schedule `0 8 * * 1-5` | disabled |
| Shower reminder | stank | schedule `0 20 * * *` | disabled |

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
| `vendor/` | Git sources, 14 published JSON recipes, their locks and provenance | Sync Git sources with `scripts/sync_upstream.ts` and recipes with `scripts/sync_grok_bots.ts` |
| `skills/`, `agents/`, `bots/`, `docs/guide/` | Generated files and the Orca adapters listed in `HAND_WRITTEN` | `scripts/build.ts` generates the package. Edit hand-written adapters at their source |
| `docs/` | This package's documents; `docs/harness/` holds the host adapters and bot layout reference | People, except generated `docs/guide/` and tables between `generated` markers |
| `scripts/` | Package build, recipe renderer (`published_bots.ts`, Deno 2), documentation tables, host mappings, sync and installation commands | People |
| `tests/`, `.github/` | The tests and the CI that runs them with `build.ts --check` | People |
| `.claude-plugin/plugin.json` | The package name, version, description and author | People |
| `.claude-plugin/marketplace.json`, `.cursor-plugin/plugin.json`, `gemini-extension.json` | Host manifests derived from `.claude-plugin/plugin.json` | `scripts/build.ts` |
| `GEMINI.md` | Instructions loaded by the Gemini extension | People |

After changing a hand-written skill or bot, a script, its input or a host mapping, run the build and the checks: the three commands are at the top of [maintaining.md](docs/maintaining.md).

`build.ts` calls `scripts/readme_tables.ts` to write the tables between `<!-- generated:… -->` markers. Change that script or its inputs, then rebuild; edit other prose and tables directly. Rules for working on this repository are in [AGENTS.md](AGENTS.md).

## License

MIT. Upstream pstack, How, Brainmaxxing and Noodle are Lauren Tan's, under their own MIT licenses. See [NOTICE.md](docs/NOTICE.md) for authors and sources.
