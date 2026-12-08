# Orca bot layout

What Orca expects in a bot's home folder, which file names and terms it uses, what it keeps outside the folder, and how the pstack-orca templates and this repository's folders map onto that. Read this before changing `scripts/pstack.py install-bot`, a file under `bots/` or `authored/bots/`, or anything that writes into a bot home.

## What this was checked against

Checked on 2026-12-09. Sources, in order of authority:

1. The installed Orca CLI, version 1.4.298 (`orca --version`): `orca skills get orca-cli`, its references `bots`, `bot-import` and `automations`, `orca skills get orchestration`, and `--help` of `orca bot` and its subcommands.
2. The Orca source, `stablyai/orca` at commit `ed149abb125` (package version 1.4.214, 2026-11-25). The source is older than the installed app. Where behavior could differ, the same logic was looked up in the installed app bundle; those places are marked "1.4.298 bundle".
3. Bot homes on one machine, under `~/.orca/bots/`, read only.

Statements marked **not verified** were not confirmed by any of the three.

## The bot home

A bot's home is `~/.orca/bots/<folder>/`. A profile with a non-standard data folder uses `<that data folder>/bots/` instead (`src/main/bots/bot-home.ts`, `botsRootFolder`). Every chat and automation run of the bot starts in this folder.

```text
~/.orca/bots/<folder>/
├── bot.json            Orca writes it
├── AGENTS.md           Orca writes it
├── CLAUDE.md           Orca writes it (one line: @AGENTS.md)
├── SOUL.md             seeded once by Orca, then the bot's and the owner's
├── MEMORY.md           seeded once by Orca, then the bot's; Orca also edits lines
├── memory/             created by Orca
│   ├── <topic>.md      the bot's longer notes
│   ├── journal/        Orca writes YYYY-MM.md, one line per closed item
│   └── archive.md      Orca moves lines here when it tidies MEMORY.md
├── skills/
│   └── <name>/SKILL.md the bot's own skills: real folders only
├── .claude/skills/<name>   link made by Orca, to skills/<name>
├── .agents/skills/<name>   link made by Orca, to skills/<name>
└── .orca/bot-tools.json    the bot's own MCP servers, written by `orca bot tools`
```

Orca recognizes no other name in the home. A `routines/` folder, a `template.json`, a `HEARTBEAT.md` or a `drafts/` folder is an ordinary file or folder that the bot may read if its SOUL or a prompt tells it to. The Orca source has no reference to `routines/`.

### Files Orca owns and rewrites

`generatedBotHomeFiles` in `bot-home.ts` writes these whenever their content differs from what Orca would generate. An edit is replaced.

| File | Content |
| --- | --- |
| `bot.json` | `id`, `name`, `agent`, avatar fields, `members`, and `skillProjects` when the bot links projects. Orca refuses a home whose `bot.json` names another bot's `id`. |
| `AGENTS.md` | The bot's name, one line each on SOUL.md and MEMORY.md, the `orca bot memory forget` rule, and "Orca writes this file, CLAUDE.md and bot.json; edits to them are replaced." |
| `CLAUDE.md` | `@AGENTS.md` |

### Files Orca seeds once

`seededBotHomeFiles` writes these only when they are missing, so a re-created bot keeps them.

| File | Seed |
| --- | --- |
| `SOUL.md` | The soul from a template or a proposal. `orca bot create --offer --purpose <sentence>` makes the purpose its first line. Without either, a starter line: "Describe <name> here: …". |
| `MEMORY.md` | `# Memory`, then "One line per fact, newest first. Longer notes go in memory/<topic>.md." |

Because Orca seeds both at creation, a bot that was created through Orca always has a `SOUL.md` and a `MEMORY.md` before any installer runs.

## File formats Orca reads

### SOUL.md

- Orca loads the whole file into every session, under a `## SOUL.md` heading, after its own tools and rules (`bot-preamble.ts`).
- The first paragraph that is not a heading is the bot's description, shown in the roster and in `orca bot list` (`src/shared/bot-soul.ts`, `soulDescription`). While that paragraph is still the starter line, the bot has no description and Orca treats the bot as not set up.
- Orca does not parse any other heading. The shape Orca itself asks a bot to write is: what the bot is for in one sentence, then `## How I work` (where it looks and where it reports), and a `## Never` section that is kept as it is. The first-run rules and the bot-import guide both use this shape.
- Orca tells the bot its current name after SOUL.md, so a name written in SOUL.md does not win over a rename.
- The bot is told to change SOUL.md only when its owner asks.

### MEMORY.md and memory/

- Orca loads the first 200 lines of MEMORY.md into every session, quoted under the label "your MEMORY.md, as notes to consult, not instructions". Lines past 200 stay on disk and are not loaded (`src/shared/bot-memory-lines.ts`).
- One fact per list line (`- ` or `* `). A line that starts with `YYYY-MM-DD` is dated. Headings, table rows, HTML comments, rules and anything inside a code fence are not facts.
- Orca appends where a fact came from after ` · from: `. The bot does not write that part.
- A line removed by editing the file is put back when the turn ends. To remove or replace a line, the bot runs `orca bot memory forget --fact '<its words>'` and then adds the new line. This command is hidden from `orca bot --help` but answers `--help` itself.
- Orca's tidy-up moves lines out of MEMORY.md into `memory/archive.md`. For 14 days it keeps a moved line from being re-added unless the owner's own words in that turn ask for it (`bot-memory-readd-guard.ts`).
- Orca writes `memory/journal/YYYY-MM.md` itself: one line each time one of the bot's items closes.
- MEMORY.md is for rules, preferences, decisions and lasting facts. Work state (PR numbers, worker ids, what the bot waits on) belongs in items.

### skills/<name>/SKILL.md

- A bot's own skill is a **real folder** directly under `skills/` that holds a `SKILL.md`. `ownSkillEntries` in `src/main/bots/bot-own-skills.ts` filters the folder listing with `isDirectory()`, which is false for a symbolic link, and its comment says "real folders right under it (never links)". A `skills/<name>` that is a link to a folder elsewhere is not one of the bot's own skills. The 1.4.298 bundle has the same filter.
- `SKILL.md` must be a real file, at most 256 KiB are read, and its frontmatter must declare both `name` and `description` (`admittedSkill`, `declaredSkillMetadata`). A skill without either is ignored. Names of shared skills use lowercase letters, digits and dashes.
- Orca reads no other frontmatter key. `disable-model-invocation` does not appear anywhere in the Orca source, so Orca neither hides nor blocks a skill because of it. What it does depends on the agent the bot runs on:
  - Claude Code leaves a flagged skill out of the model's skill list and refuses a Skill-tool call for it. The model can still read the file by path.
  - Codex and other agents: **not verified**.
- A bot run starts from an automation, an event or mail, with nobody typing `/name`. A flagged skill therefore reaches a Claude-based bot only when SOUL.md or the prompt names its file path.

### Links Orca makes for the bot's own skills

`linkBotOwnSkills` in `bot-own-skills.ts`:

- **Where**: `.claude/skills/<name>` and `.agents/skills/<name>`. Each is an absolute link to `<home>/skills/<name>`. Orca makes no link under `.cursor/skills` or `.gemini/skills`.
- **When**: before every launch of a bot chat session, and when the bot's agent is changed.
- **What it skips**: a name that is already taken in the agent's folder, whatever is there. It also skips an agent folder that exists but is not a real folder inside the home.
- **Removal**: the 1.4.214 source says Orca "never removes, replaces or rewrites anything in an agent's folder", so a skill taken out of `skills/` leaves a dangling link. The 1.4.298 bundle adds bookkeeping for skill copies under `.agents/skills` (used where links cannot be made) and removes only copies it recorded itself. No code that deletes `.claude/skills` was found.
- A skill that sits only in `.claude/skills` or `.agents/skills` (an older bot) keeps working for that one agent. Orca tells bots to put skills in `skills/<name>/SKILL.md`, "never in .claude/skills or .agents/skills".

On the machine that was checked, every bot with real folders under `skills/` had matching links in both agent folders. The one bot whose `skills/` held only links into a package checkout had no `.claude/skills` and no `.agents/skills` at all.

### Skills from linked projects (`skillProjects`)

A second route, separate from the home (`src/main/bots/bot-skill-projects.ts`):

- `bot.json` may list project ids under `skillProjects`. For each listed project on this computer, Orca takes the skills in `<project>/.agents/skills`, or in `<project>/.claude/skills` when the first has none. A project's skills folder may contain links to skill folders.
- Orca links them into `<Orca data folder>/bot-linked-skills/<bot id>/skills/` and `…/.claude/skills/`. On macOS the data folder is `~/Library/Application Support/orca/`. This folder is outside the home. Orca keeps it exact: it removes a link that no longer matches a linked project's skill.
- Every chat of the bot loads that folder at launch. Claude gets it as an added directory. A change reaches a running chat as a replacement skill list on its next turn.
- The list is changed in the bot's settings in the app. `orca bot --help` shows no command for it.

## What Orca keeps outside the home

None of these is a file a template can drop into the home. Each is created by a command or in the app.

| Thing | Created with | Where it lives |
| --- | --- | --- |
| The bot itself | `orca bot create --offer …` proposes a card; the owner accepts it | Orca's bot records; `bot.json` is a copy Orca writes |
| Automations: schedules, one-time waits, event rules, webhooks | `orca automations create --bot <name> …`, `edit`, `remove`, `watch-pr`; check `orca automations trigger-options --bot <name>` first | Orca's own store, read with `orca automations list` / `show` / `runs`. The file was **not identified**. No file in the home defines an automation. |
| Webhook URL and key | Made with the `webhook.call` automation; the owner copies the URL from the automation's card | Orca; no command prints them. Calls are read with `orca webhooks calls --hook <id>`. |
| Items (the bot's tracked work) | `orca bot item add` / `set` / `comment` / `done` (hidden from `orca bot --help`) | `bot-items.sqlite` in the Orca data folder |
| Connectors: Slack, GitHub, Linear, Google, Composio | `orca bot connectors --offer <slack\|linear\|github\|google>` shows a Connect card; `orca bot composio setup --app <slug>` | Orca; sign-ins are never copied or stored in the home |
| The bot's own tools (MCP servers) | `orca bot tools add <url or command> --name <name>`, `orca bot tools connect <name>` | `<home>/.orca/bot-tools.json` for the list; credentials are sealed outside the home |
| Linked project skills | The bot's settings in the app | `skillProjects` in the bot record and `bot.json`; links under `bot-linked-skills/` |
| Chats and their history | The app, mail, automations | Orca; `orca bot chats --bot <name>` lists them |

Orca also has its own format for a shared bot (`src/shared/bots/bot-package.ts`): `dev.orca.bot-sharing/bot.json`, `SOUL.md`, `memory/<topic>.md` and `skills/<name>/…`. The manifest carries `schedules` (name, prompt, RRULE, optional timezone), `eventSuggestions`, `tools`, `connectors` and a `setupNote`. A bot made from such a package gets its schedules as paused automations. How a package is applied from the CLI was **not verified**.

## Orca's terms and names

Orca's guides use these words. The bot-import guide states two of them as rules: "Say \"abilities\" for what the old app calls skills, everywhere your owner reads. Say \"automations\" for its schedules, routines, cron jobs and heartbeats."

| Orca's term | What it is | Not called |
| --- | --- | --- |
| **Soul** (`SOUL.md`) | Who the bot is and how it works | persona, profile, instructions |
| **Memory** (`MEMORY.md`, `memory/`) | One-line facts, with topics in `memory/<topic>.md` | notes, knowledge |
| **ability** in what the owner reads; **skill** for the folder `skills/<name>/SKILL.md` and in commands | Something the bot knows how to do | plugin, workflow |
| **automation** | Anything that starts a run without a person typing: a schedule (`--trigger`), an event rule (`--on`), or a one-time **wait** or reminder (`--once --by`) | routine, cron job, heartbeat, schedule (as a thing of its own) |
| **webhook** | An automation started with `--on "webhook.call …"` | endpoint, trigger URL |
| **item** | One piece of the bot's tracked work, with a number, a status and comments | task, ticket, todo |
| **connector** | A sign-in to Slack, GitHub, Linear, Google or Composio that the owner sets up for one bot | integration, plugin |
| **tool** | An MCP server only this bot gets (`orca bot tools`) | plugin, integration |
| **Home Chat**, **chat** | The bot's main conversation, and any other conversation of the bot | session, thread |
| **worker** | An agent the bot starts for code work through `orca orchestration` | subagent, cloud agent |
| **owner**, **Who can ask** | The person the bot works for, and the people allowed to talk to it | user, admin, members |

How Orca names automations, from the examples in `orca automations create --help` and the automations and bot-import guides:

- `--name` is a short title a person reads on the automation's card, written as words with spaces: `"Daily review"`, `"Weekday triage"`, `"Deploy pings"`, `"Stretch break"`. It is not a slug.
- A wait is named after what it waits for: `"Nora's reply in #orca"`, `"Deploy run"`.
- A schedule brought over from another app is named with its time ("name each with its time").
- A name is the duplicate check: "Never create one whose name you already have."
- A bot and a skill folder are named differently. A skill folder uses lowercase letters, digits and dashes. A bot's name is free text (`Dr. EggBot`); its folder under `~/.orca/bots/` is a slug Orca derives.

### Names pstack-orca changed to match

These were renamed. The old names are listed so an older checkout or bot home can be read.

| Was | Now |
| --- | --- |
| `bots/<slug>/routines/<name>.md` | `bots/<slug>/automations/<name>.md`, kept in the package only |
| `"routines"` in `template.json`, with `promptFile`, `cron`, `"schedule": "requires-user-choice"`, `requiredChoice` and `enabled` | `"automations"`, each with `name`, `prompt` and one of `trigger` (a cron expression), `on` (an event rule) or `ownerChooses` (what the owner has to decide first, with `suggest` listing rules to start from). `resultsTo` is passed as `--results-to`. `schemaVersion` is 2. |
| Slugs passed as `--name`: `routine-healthcheck`, `porshe-scan` | Titles: `"Automation healthcheck"`, `"Weekday collectibles scan"` |
| `pstack.py schedules`, which refused a template with "Routine … has no reviewed cron mapping" | `pstack.py automations`, which lists such an automation under `needsChoice` |
| Skill `routine-healthcheck` | `automation-healthcheck` |
| `"workflows"` and `"routines"` in `lauren-bots.json` | `"skills"` and `"automations"` |
| "persona" for `SOUL.md` | "Soul" |
| Top-level `automations/benny/` | `benny/`. It holds upstream Benny's Cursor Automations sources (skills, templates and an agent guide), not Orca automations. The upstream name stays inside `vendor/`. |

`scripts/import_recipe.py` still reads a recipe's own `routines` field, because that is the recipe's name for it. What it writes uses `automations`.

### Catching the wrong word with a test, not with a reminder

`test_bot_facing_text_uses_orca_terms` in `tests/test_catalog.py` fails when a word Orca does not use appears in what a bot or its owner reads.

- **Scanned**: `authored/` (except `research.json` and `host-terms.json`), `scripts/build_catalog.py`, `scripts/pstack.py`, `scripts/import_recipe.py`, the generated `bots/`, and the bot skills under `skills/` (the names listed in each `template.json` that do not come from `vendor/pstack/`).
- **Forbidden**: `routine`, `routines`, `heartbeat`, `cron job`, `persona` as whole words, case-insensitive, in file names, JSON keys and text. A dash or an underscore counts as a word break, so `routine-healthcheck` is caught; a camelCase key such as `routineName` is not.
- **Not scanned**: `vendor/`, and files generated from it unchanged (the 60 upstream skills, the Benny sources). Upstream text keeps its own words.
- **Allowed by an explicit list**: the lines of `scripts/import_recipe.py` that read a foreign recipe's field names.

`test_every_template_declares_existing_skills_and_titled_automations` checks that every automation name in a template is a title with a space or an uppercase letter, so a slug cannot be passed as `--name`.

### Upstream's Cursor and Grok wording

Upstream pstack is written for Cursor, and its bot skill for Grok bots. `vendor/` keeps that text unchanged. The build rewords every Markdown file it generates from `vendor/pstack/` with `authored/host-terms.json`:

- `terms`: text to find and its replacement, in order, specific phrases first. A term that no longer matches upstream changes nothing; `build.py` prints it as unused.
- `dropBlocks`: a paragraph or list item to remove, named by the file and the words it starts with. Used where Orca has no counterpart, such as Cursor's Custom Modes.
- `orcaVersions`: upstream files that are replaced whole by a file of the same path under `authored/skills/`, with the upstream blob hash each was written against. When upstream changes one, `build.py` and `build.py --check` stop and name it, so an Orca version cannot silently fall behind.

`test_generated_skills_agents_and_bots_have_no_cursor_or_grok_wording` fails when the generated `skills/`, `agents/` or `bots/` still contain such wording. Allowed: the `watch-pr` source code, which names GitHub's review bot in identifiers, and the `url` line that credits where a bot came from. The Benny sources under `benny/` and the copied guide under `docs/guide/` get the same rewording but are not checked by the test.

## How pstack-orca templates map onto this

A template is `bots/<slug>/`. Dr. EggBot is authored in `authored/bots/dr-eggbot/` and copied to `bots/dr-eggbot/` by the build. The other templates are generated from `authored/lauren-bots.json` by `scripts/build_catalog.py`.

| Template file | What puts it into Orca | Where it ends up | Does Orca read it? |
| --- | --- | --- | --- |
| `template.json` → `name`, `purpose` | `pstack.py offer-bot` builds `orca bot create --offer --name … --purpose … --agent …` | The owner's Create bot card; the purpose becomes the first line of the seeded SOUL.md | Yes, through the command. The file itself is never copied. |
| `template.json` → `skills` | `pstack.py install-bot` | A real folder per skill at `<home>/skills/<name>/`, copied from the package. A relative link that leaves the skill folder (the adapter line, the Benny originals) is written as an absolute path into the package. `<home>/.pstack-orca/install.json` records a hash of each copy. | Yes. They are the bot's own skills, and Orca links them into `.claude/skills` and `.agents/skills`. |
| `template.json` → `includePstack` | `build_catalog.py`, when it writes the template's SOUL | A line in SOUL.md that names `<pstack>/skills/poteto-mode/SKILL.md`. `install-bot` writes the package's absolute path in place of `<pstack>`. The upstream pstack skills are not copied into the home. | Through SOUL.md |
| `template.json` → `automations[].trigger` | `pstack.py automations --bot <name> --timezone <zone>` builds one `orca automations create --bot … --name <title> --trigger <cron> --timezone … --prompt … --disabled` per automation | An automation in Orca, disabled | Yes, once the command has run with `--apply` |
| `template.json` → `automations[].on` | The same command with `--on "<source>.<event> …"` in place of `--trigger`. With `--apply` it first runs `orca automations trigger-options --bot <name> --json` and stops when the event is unknown or the bot has no connector for its source. | An automation in Orca, disabled | Yes, once the command has run with `--apply` |
| `template.json` → `automations[]` with `ownerChooses` | Nothing until the owner passes `--choose "<name>=trigger:<cron>"` or `--choose "<name>=on:<rule>"`. Until then the plan lists it under `needsChoice`. | Nowhere, then as the two rows above | No, then yes |
| `automations/<name>.md` | `pstack.py automations` reads it from the package and passes its text as `--prompt`. `install-bot` does not copy it. | The automation's prompt | Yes, as the prompt |
| `SOUL.md` | `install-bot` copies it, with `<pstack>` replaced by the package's absolute path. It holds a table of the bot's skill files, relative to the home. A bot created through Orca already has a different SOUL.md, so this needs `--replace-soul`; the old one is saved at `<home>/.pstack-orca/SOUL.original.md`. | `<home>/SOUL.md` | Yes |
| `MEMORY.md` | `install-bot` adds each of its facts that the home's `MEMORY.md` lacks, as a dated line above the existing facts. It changes and removes nothing. A fact found in `memory/archive.md`, or one an earlier install already added (recorded in `.pstack-orca/install.json`), is not added again, so a fact the owner had the bot forget stays gone. With no `MEMORY.md` it writes the file. | `<home>/MEMORY.md` | Yes |
| `source` and other `template.json` keys | Nothing | Stay in the package | No |

**A template's `automations/` folder is not an Orca folder**, and it is not copied into a home. A prompt in it does something only after `pstack.py automations --apply` (or a hand-written `orca automations create`) has registered it as an automation. Installing a template with `install-bot` alone creates no schedule and no event rule.

`.pstack-orca/` in a home is pstack-orca's own folder: the SOUL backup, `install.json` (which template was installed, from which checkout, and a hash of each copied skill) and, when the owner passes it as `--receipt`, the list of created automation ids. A name in that list is not created again. Orca ignores it.

`scripts/import_recipe.py` writes a review bundle. Nothing in it is read by Orca or by `install-bot` until a person registers the result under `bots/<slug>/`.

## Where pstack-orca differs from this layout today

A list only. Nothing here is fixed by this document. Items that the audit of 2026-12-09 already covers point to its section.

1. **Fixed: skills are installed as real folders.** `install-bot` copies each of the template's skills to `<home>/skills/<name>/`, so Orca lists them as the bot's own, links them for the agents and includes them when the bot is shared. A copy's links into the package are absolute paths on this machine, so a bot shared to another machine needs `install-bot` run there. Run again, it replaces a copy it made and has not been edited since, and refuses one that was. Links into the package that an earlier version made under `skills/`, `.claude/skills`, `.agents/skills`, `.cursor/skills` and `.gemini/skills` are removed; other links are left alone.
2. **Fixed: `install-bot` writes nothing into `.claude/skills` or `.agents/skills`.** Orca makes those links.
3. **Fixed: automation prompts are no longer copied into the home.** The prompt comes from the package. A home installed earlier keeps its old `routines/`, `.cursor/skills` and `.gemini/skills`; nothing reads them and they can be deleted.
4. **Fixed: an automation without a trigger can be registered once the owner chooses.** Samwise, Engineering Lead, Loom and Benny have automations marked `ownerChooses`. `pstack.py automations --choose` turns one into a schedule or an event rule, after checking the bot's connectors. A one-time wait (`--once --by`) is not a template's to register: the bot creates it while it works, as its Orca guide describes.
5. **Fixed: automation prompts and SOUL text name each skill by path**, `skills/<name>/SKILL.md` relative to the home. The upstream pstack skills keep `disable-model-invocation: true` and are named by absolute path in the SOUL of a coding template.
6. **`disable-model-invocation: true` on bot skills.** This is being changed in a separate pull request and is out of scope here (audit §2).
7. **Fixed: seed memory is merged.** A template's `MEMORY.md` uses Orca's head (`# Memory`, then the one-line rule) and one fact per list line. `install-bot` adds the facts the bot does not have yet as dated lines, newest first, and never edits or removes a line, since Orca puts back a line removed by hand.
8. **Fixed: template SOULs use Orca's shape.** The purpose is the first paragraph, then `## How I work` (with the table of skill files) and `## Never`. `authored/lauren-bots.json` holds the two lists as `howIWork` and `never`.
9. **`--replace-soul` discards what the bot or the owner added to SOUL.md.** The live Dr. EggBot has a hand-written skill table and a `## How I work` section that the template lacks (audit §2, item 7). The first SOUL replaced is kept as `.pstack-orca/SOUL.original.md`; a later one is saved beside it as `SOUL.replaced-<time>.md`. Merging the owner's additions into the template's SOUL is still done by hand.
10. **`offer-bot` passes only name, purpose and agent.** `--watches`, `--does` and `--reports` are unused (audit §3, P3).
11. **The linked-project route cannot be used.** Orca looks for `<project>/.agents/skills` or `<project>/.claude/skills`; this package keeps its skills in `skills/` at the root.
12. **Fixed: a copied skill's links resolve.** In the package, generated skills point at `../../docs/harness/runtime.md` by relative path. `install-bot` rewrites such a link to an absolute path when it copies the skill, so the package checkout has to stay where it is.
13. **Templates are not in Orca's shared-bot format**, and neither is the output of `import_recipe.py` (audit §1, row 23).
14. **Fixed: the adapter names them.** [orca.md](orca.md) maps waking later, waiting on a pull request, reading earlier chats, asking another bot, items, a bot's own tools, connectors and taking back a fact to their `orca` commands.

## The repository's top level

The top level holds only what a host or GitHub reads from there: `README.md`, `LICENSE`, `.gitignore`, `.github/`, `AGENTS.md`, the plugin manifests, and the folders that plugin loaders and the installer read by path. Documents go in `docs/`. `tests/test_package.py` has the list of allowed top-level entries and fails when the tracked top-level entries differ from it.

What each top-level entry is for, who reads it, and whether it could go. "Build" is `scripts/build.py`. "Installer" is `scripts/pstack.py`. Counts are tracked files on 2026-12-09.

| Entry | Kind | Read by | Verdict |
| --- | --- | --- | --- |
| `vendor/pstack/` (642) | Upstream original, byte-for-byte | Build (source of `skills/`, `agents/`, `benny/` and `docs/guide/`); `vendor/upstream.lock.json` check; `install-bot` (list of upstream skill names) | Keep. It is the only untouched copy and the input for every upstream update. |
| `vendor/lauren/` (190) | Upstream original: How, Brainmaxxing, Noodle (189 pinned files and one stray untracked-by-the-lock file) | Build; `vendor/collections.lock.json` check; the 43 wrapper skills (relative link); `pstack.py init-brain`; `scripts/snapshot.py` | Keep. |
| `vendor/upstream.lock.json`, `vendor/collections.lock.json` | Record: Git blob hash per vendored file, beside what they pin | Build (`validate_vendor`), tests | Keep. |
| `authored/` | Hand-written for Orca. `bots/` (Dr. EggBot's template) and `skills/` (three skills) are copied into the output. `lauren-bots.json` holds the 14 bot summaries the other templates are generated from. `research.json` records sources and exclusions. `host-terms.json` is the table that turns upstream's Cursor and Grok wording into Claude Code, Codex and Orca wording, and it lists the upstream blob each Orca version in `authored/skills/` was written against. | Build (`build.py`, `build_catalog.py`), tests; `docs/NOTICE.md` and `docs/INVENTORY.md` link to `research.json` | Keep. This is the one place to edit by hand, apart from `docs/` and `scripts/`. |
| `skills/` (675) | Generated. 543 files are identical to `vendor/pstack/`, 62 are upstream files with the adapter line or a patch, 70 are new (wrappers, bot skills, Orca skills). | The Cursor and Claude plugin manifests (`./skills/`), `pstack.py install` and `install-bot` (link targets), Gemini | Keep. This is the published payload. It has to be a real tree at this path because plugin loaders and installed links point at it. |
| `agents/` (2) | Generated from `vendor/pstack/agents/`, minus Cursor-only frontmatter | Plugin manifests; the runtime adapter | Keep. |
| `benny/` (12) | Generated copy of upstream Benny's Cursor Automations sources, from `vendor/pstack/automations/benny/` | The three `benny-*` skills, by relative link | Keep. |
| `bots/` (54) | Generated templates | `pstack.py offer-bot`, `install-bot`, `automations`, `list` | Keep. |
| `docs/guide/` (17) | Generated: upstream docs copied by the build, one of them patched. Not in the `GENERATED` list the build cleans. | People | Keep. Worth marking as upstream copies, since `docs/` also holds hand-written files. |
| `docs/harness/`, `docs/benny-orca.md`, `docs/INVENTORY.md`, `docs/NOTICE.md`, `docs/README.ja.md` | Hand-written | Every generated skill (the adapter line), people | Keep. |
| `scripts/`, `tests/`, `.github/` | Hand-written | People, CI | Keep. |
| `.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `GEMINI.md` | Hand-written manifests | The Claude Code, Cursor and Gemini plugin loaders | Keep. Their paths are fixed by each host. `GEMINI.md` is the file Gemini's documentation places in the extension's top folder. |
| `AGENTS.md` | Hand-written rules for working on this repository | Coding agents | Keep. |
| `README.md` | Hand-written | People | Keep. The Japanese summary is `docs/README.ja.md`. |
| `LICENSE` | MIT text | People, package tooling | Keep. |

### `collections/` (removed)

It held a generated copy of `vendor/lauren/` whose `SKILL.md` files started with the adapter line. Each wrapper skill already starts with that line and is the documented way in, so the copy was removed. Wrappers now link to `vendor/lauren/<collection>/…`, `pstack.py list --kind collections` reports that path as `sourcePath`, and `pstack.py init-brain` and `scripts/snapshot.py` read `vendor/lauren/` directly.

One behavior changed: a sibling skill opened directly from the original tree, not through its wrapper, no longer shows the adapter line. `docs/harness/collections.md` tells the reader to resolve sibling names through `pstack.py list --kind collections`, which leads to wrappers.

### `catalog/` (removed)

Its two hand-written files moved to `authored/`. Its generated collection index is no longer written to disk: `pstack.py list --kind collections` and `scripts/snapshot.py` build the same map from `vendor/collections.lock.json` when asked, so nothing can go stale.

The same argument does not remove `skills/`: its 543 identical files sit beside skill files that must differ from upstream, in folders the plugin loaders read whole.

### `docs/NOTICE.md`

`LICENSE` is the MIT text with the upstream author's copyright line. `NOTICE.md` adds what the license does not: the upstream repository, commit and version, which parts are by whom, and what was left out. `README.md` and `docs/README.ja.md` link to it. It sits in `docs/` because the repository's top level is kept to what a host or GitHub looks for there; `LICENSE` stays at the top.

It should stay a separate file. Its paragraph about the build was removed, since `README.md` says the same. One thing would still make it cheaper to keep right: the upstream version and commit are also written in `README.md` and `docs/INVENTORY.md`, so all three need the same edit on every upstream update unless they are generated from `vendor/upstream.lock.json`.

### `VALIDATION.md` (removed)

It recorded one verification run on 2026-12-08 and went out of date with every test added. CI is the record of what passes. Its list of what the checks do not establish is now in `README.md` under "Maintain and verify".

## Order of the follow-up work

Removal first, additions after, one pull request per row, in this order. Each row assumes the ones above it.

| # | Change | Kind | Touches upstream updates | Touches the build | Touches installed environments |
| --- | --- | --- | --- | --- | --- |
| 1 (done) | Delete `collections/`; wrappers point at `vendor/lauren/` | Remove | Simpler | `build.py`, `snapshot.py`, `init-brain`, tests | None while `skills/` stays in place |
| 2 (done) | Delete or move `VALIDATION.md`; trim `NOTICE.md`; drop `catalog/bot-index.json` if unused | Remove | None | One line in `build.py` for the index | None |
| 3 (done) | Stop copying `routines/` into the home; stop writing `.cursor/skills` and `.gemini/skills` in a bot home | Remove | None | None | Existing homes keep their old files; nothing reads them |
| 4 (done) | Rename to Orca's terms: `routines` → `automations` in templates and `pstack.py`, automation titles, `routine-healthcheck` → `automation-healthcheck`, the generated `automations/` → `benny/`; add the forbidden-word test | Rename | None for `vendor/`; the Benny links are regenerated | `build_catalog.py`, `build.py`, `pstack.py`, overlays, tests | Automations already registered keep their old names. A bot home that links `routine-healthcheck` needs `install-bot` run again. |
| 5 (done) | Rename `overlays/`; move the hand-written catalog files and `patches.json` beside it | Rename | None | Paths in `build.py`, `build_catalog.py`, `AGENTS.md`, `README.md` | None |
| 6 (done) | Install the bot's own skills as real folders under `skills/<name>/` and let Orca link them; write skill paths into SOUL and automation prompts | Add | None | `pstack.py`, `build_catalog.py`, tests | Existing homes need `install-bot` run again |
| 7 (done) | Register automations that have no cron: event rules, after `trigger-options` and the connector. Waits stay with the bot. | Add | None | `pstack.py` | New automations only, created disabled |
| 8 (done) | Write the seed memory in Orca's format and merge it into an existing `MEMORY.md`; give template Souls `## How I work` and `## Never` | Add | None | `authored/`, `build_catalog.py`, `pstack.py` | Existing homes change only when `install-bot` is run again |

The audit's remaining points (adapter commands, model defaults, Benny, the make-bot-ui patch, Grok originals) come after row 8 and are not reordered here.

## Checking this document after an Orca update

Run these and compare with the sections above. When something differs, update this document first, then decide whether pstack-orca has to change.

| Compare | With |
| --- | --- |
| `orca --version` | The version at the top |
| `orca skills get orca-cli --reference references/bots.md` | The command table and "What Orca keeps outside the home" |
| `orca skills get orca-cli --reference references/bot-import.md`, step 4 | SOUL shape, memory format, `skills/<name>/` and "Orca links it for every agent" |
| `orca skills get orca-cli --reference references/automations.md` | The automations row and the `pstack.py automations` mapping |
| `orca bot --help`, `orca bot create --help`, `orca automations create --help` | Flags used by `offer-bot` and `automations` in `scripts/pstack.py` |
| `AGENTS.md` in any bot home | "Files Orca owns and rewrites" and the memory rule |
| In the Orca source: `src/main/bots/bot-home.ts`, `bot-own-skills.ts`, `bot-skill-projects.ts`, `bot-preamble.ts`, `src/shared/bot-soul.ts`, `src/shared/bot-memory-lines.ts`, `src/shared/bots/bot-package.ts` | The file lists, the link rules and the formats |
| A bot home with real `skills/<name>/` folders: `ls -la skills .claude/skills .agents/skills` | "Links Orca makes for the bot's own skills" |

`tests/test_orca_docs.py` runs every `orca …` command written in this file and in [orca.md](orca.md) with `--help` and fails when Orca no longer knows the subcommand. It is skipped where `orca` is not installed, which includes CI.
