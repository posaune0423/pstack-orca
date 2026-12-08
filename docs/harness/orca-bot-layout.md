# Orca bot layout

What Orca expects in a bot's home folder, which file names and terms it uses, what it keeps outside the folder, and how the pstack-orca templates and this repository's folders map onto that. Read this before changing `scripts/pstack.py install-bot`, a file under `bots/` or `overlays/bots/`, or anything that writes into a bot home.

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

### Names in pstack-orca that differ

A list with a proposed name for each. Nothing is renamed by this document.

| Today | Where | Orca's term | Proposed |
| --- | --- | --- | --- |
| `routines/` folder | `bots/<slug>/routines/`, `overlays/bots/dr-eggbot/routines/` | automation | `automations/<name>.md`, kept in the package only and no longer copied into the home |
| `"routines"` key, `promptFile`, `"schedule": "requires-user-choice"`, `requiredChoice` | every `template.json`, `catalog/bot-index.json`, `catalog/lauren-bots.json` | automation; schedule, event rule or wait | `"automations"`, each with `name`, `prompt` file and one of `trigger`, `on` or `ownerChooses` |
| Routine names such as `routine-healthcheck`, `porshe-scan` | `template.json`, passed unchanged as `--name` | A readable title | A title per automation, for example `"Automation healthcheck"`, `"Weekday collectibles scan"` |
| `pstack.py schedules`, its `--receipt`, and the error "Routine … has no reviewed cron mapping" | `scripts/pstack.py` | automation | `pstack.py automations` (it can then also cover event rules), "Automation … has no trigger chosen" |
| Skill `routine-healthcheck` and its text | `overlays/skills/routine-healthcheck/` | automation | `automation-healthcheck` |
| "routine prompt" in generated skill descriptions and SOUL text | `scripts/build_catalog.py`, `overlays/bots/dr-eggbot/SOUL.md` | automation prompt | "automation prompt" |
| `routines` in a converted recipe | `scripts/import_recipe.py` output | automation | Keep the word only where it quotes the recipe's own field; write `automations` in what the bundle hands to Orca |
| "persona" | `README.md`, `scripts/import_recipe.py`, test names | Soul | "Soul" where it means `SOUL.md` |
| "workflow" for a bot's skill | `catalog/lauren-bots.json` (`workflows`), `README.md`, `docs/INVENTORY.md` | skill (ability to the owner) | `skills` in the catalog; "abilities" in owner-facing bot text |
| Top-level `automations/` | `automations/benny/`, generated from `vendor/pstack/automations/` | Not an Orca automation. It holds upstream Benny's Cursor Automations sources: skills, templates and an agent guide. | Leave the upstream name inside `vendor/`. Generate the copy to a name that does not read as Orca automations, for example `benny/`, and update the three `benny-*` skills that link to it. |

The last row matters once bot templates get an `automations/` folder: the same word would then mean two unrelated things in one repository.

### Catching the wrong word with a test, not with a reminder

Proposed for the follow-up work, not implemented here: a unittest that fails when a word Orca does not use appears in what a bot reads.

- **Scanned**: `overlays/`, `catalog/lauren-bots.json`, the strings in `scripts/build_catalog.py`, and the generated `bots/` and bot skills under `skills/` (the names listed in each `template.json`).
- **Forbidden**: `routine`, `routines`, `heartbeat`, `cron job`, `persona` as whole words, case-insensitive, in file names, JSON keys and text.
- **Not scanned**: `vendor/`, and files generated from it unchanged (the 60 upstream skills, `collections/`, the Benny sources). Upstream text keeps its own words.
- **Allowed by an explicit list**: a line that quotes Orca's rule about the word, and the field names of a foreign recipe in `scripts/import_recipe.py`.
- A second assertion: every automation name in a template contains a space or an uppercase letter, so a slug cannot be passed as `--name`.

The test goes in with the rename, so it starts green.

## How pstack-orca templates map onto this

A template is `bots/<slug>/`. Dr. EggBot is authored in `overlays/bots/dr-eggbot/` and copied to `bots/dr-eggbot/` by the build. The other templates are generated from `catalog/lauren-bots.json` by `scripts/build_catalog.py`.

| Template file | What puts it into Orca | Where it ends up | Does Orca read it? |
| --- | --- | --- | --- |
| `template.json` → `name`, `purpose` | `pstack.py offer-bot` builds `orca bot create --offer --name … --purpose … --agent …` | The owner's Create bot card; the purpose becomes the first line of the seeded SOUL.md | Yes, through the command. The file itself is never copied. |
| `template.json` → `skills`, `includePstack` | `pstack.py install-bot` | A link per skill at `<home>/skills/<name>`, `.agents/skills/<name>`, `.claude/skills/<name>`, `.cursor/skills/<name>` and `.gemini/skills/<name>`, each pointing into the package's `skills/<name>` | Only through the agent's own discovery of `.claude/skills` or `.agents/skills`. Orca does not count a linked `skills/<name>` as the bot's own skill. |
| `template.json` → `routines[].cron` | `pstack.py schedules --bot <name> --timezone <zone>` builds one `orca automations create --bot … --trigger <cron> --timezone … --prompt … --disabled` per routine | An automation in Orca, disabled | Yes, once the command has run with `--apply` |
| `template.json` → `routines[]` without `cron` (`"schedule": "requires-user-choice"`) | Nothing. `schedules` refuses the whole template. | Nowhere | No |
| `routines/<name>.md` | `install-bot` copies it to `<home>/routines/<name>.md`. `schedules` reads the **package's** copy and passes its text as `--prompt`. | The automation's prompt (from the package copy) and an unused file in the home | The prompt, yes. The copied file, no. |
| `SOUL.md` | `install-bot` copies it. A bot created through Orca already has a different SOUL.md, so this needs `--replace-soul`; the old one is saved at `<home>/.pstack-orca/SOUL.original.md`. | `<home>/SOUL.md` | Yes |
| `MEMORY.md` | `install-bot` copies it only when the home has no `MEMORY.md` | Normally nowhere: Orca seeds `MEMORY.md` at creation, so the home already has one | Not installed for a bot created through Orca |
| `source` and other `template.json` keys | Nothing | Stay in the package | No |

**`routines/` is not an Orca folder.** Orca never reads it. A routine does something only after `pstack.py schedules --apply` (or a hand-written `orca automations create`) has turned it into an automation. Installing a template with `install-bot` alone creates no schedule and no event rule.

`.pstack-orca/` in a home is pstack-orca's own folder: the SOUL backup and, when the owner passes it as `--receipt`, the list of created automation ids. Orca ignores it.

`scripts/import_recipe.py` writes a review bundle. Nothing in it is read by Orca or by `install-bot` until a person registers the result under `bots/<slug>/`.

## Where pstack-orca differs from this layout today

A list only. Nothing here is fixed by this document. Items that the audit of 2026-12-09 already covers point to its section.

1. **Skills are installed as links, and Orca's own-skill scan takes real folders only.** `install-bot` links `<home>/skills/<name>` into the package. Orca does not list those as the bot's skills, does not link them for the agents, and would not include them when the bot is shared. Discovery depends on the links `install-bot` makes itself in the agent folders. On the checked machine the Dr. EggBot home had none of those agent folders left (audit §2, items 5 and 6).
2. **`install-bot` writes into `.claude/skills` and `.agents/skills`**, which Orca tells bots never to use for their own skills. It also writes `.cursor/skills` and `.gemini/skills`, which Orca does not manage.
3. **The copied `routines/` folder is read by nothing.** The prompt comes from the package.
4. **Routines without a cron are never registered.** Samwise, Engineering Lead, Loom and Benny have routines marked `requires-user-choice`. No command turns them into an event rule or a wait, and `schedules` refuses a template that has one (audit §1, row 15).
5. **Routine prompts and SOUL text name skills without a path** ("Read the installed X skill"). With the flag from item 6, a Claude-based bot has no reliable way to find the file (audit §2).
6. **`disable-model-invocation: true` on bot skills.** This is being changed in a separate pull request and is out of scope here (audit §2).
7. **The seed `MEMORY.md` is never installed** for a bot created through Orca, because Orca has already written one. Its format also differs: `# Seed memory` and undated lines, where Orca uses `# Memory` and dated one-line facts (audit §3, P3).
8. **Template SOULs do not use Orca's shape.** They have no `## How I work` and no `## Never`; the anti-jobs are a paragraph or bullets. The first paragraph is the purpose, so the description Orca shows is correct.
9. **`--replace-soul` discards what the bot or the owner added to SOUL.md.** The live Dr. EggBot has a hand-written skill table and a `## How I work` section that the template lacks (audit §2, item 7). The backup is created exclusively, so a second replacement of a changed SOUL stops on the existing `.pstack-orca/SOUL.original.md`.
10. **`offer-bot` passes only name, purpose and agent.** `--watches`, `--does` and `--reports` are unused (audit §3, P3).
11. **The linked-project route cannot be used.** Orca looks for `<project>/.agents/skills` or `<project>/.claude/skills`; this package keeps its skills in `skills/` at the root.
12. **Generated skills point at `../../docs/harness/runtime.md` by relative path.** That resolves only while `skills/<name>` is a link into the package. A real copy in a bot home, which item 1 would need, breaks it (audit §3, P3).
13. **Templates are not in Orca's shared-bot format**, and neither is the output of `import_recipe.py` (audit §1, row 23).
14. **The adapter does not mention** `orca bot memory forget`, `orca bot item`, `orca bot tools`, `orca bot connectors --offer`, `orca automations watch-pr` or bot-to-bot mail (audit §1, rows 7, 18 and 19).

## The repository's top level

What each top-level entry is for, who reads it, and whether it could go. "Build" is `scripts/build.py`. "Installer" is `scripts/pstack.py`. Counts are tracked files on 2026-12-09.

| Entry | Kind | Read by | Verdict |
| --- | --- | --- | --- |
| `vendor/pstack/` (642) | Upstream original, byte-for-byte | Build (source of `skills/`, `agents/`, `automations/` and `docs/guide/`); `upstream.lock.json` check; `install-bot` (list of upstream skill names) | Keep. It is the only untouched copy and the input for every upstream update. |
| `vendor/lauren/` (190) | Upstream original: How, Brainmaxxing, Noodle | Build; `collections.lock.json` check | Keep. |
| `upstream.lock.json`, `collections.lock.json` | Record: Git blob hash per vendored file | Build (`validate_vendor`), tests | Keep. Could move into `vendor/` next to what they pin. |
| `patches.json` | Hand-written: exact-text replacements applied to generated files | Build, tests | Keep. Could move into the hand-written folder (see `overlays/`). |
| `overlays/` (8) | Hand-written for Orca: Dr. EggBot's template and three skills | Build, which copies it over the output tree | Keep; **rename**. "Overlay" says how the build uses it, not what it holds. `orca/` or `authored/` would say it. |
| `catalog/lauren-bots.json`, `catalog/research.json` | Hand-written: the 14 bot summaries the templates are generated from; sources and exclusions | Build (`build_catalog.py`); one test; `NOTICE.md` and `docs/INVENTORY.md` link to `research.json` | Keep; **move** next to the other hand-written input, so `catalog/` holds generated files only. |
| `catalog/bot-index.json`, `catalog/collections.json` | Generated indexes | `pstack.py list`, `scripts/snapshot.py`, `docs/harness/collections.md`, tests. `bot-index.json` has no reader in this repository. | `collections.json`: keep. `bot-index.json`: **remove** unless something outside reads it; `pstack.py list --kind bots` builds the same list from `bots/*/template.json`. |
| `skills/` (675) | Generated. 543 files are identical to `vendor/pstack/`, 62 are upstream files with the adapter line or a patch, 70 are new (wrappers, bot skills, Orca skills). | The Cursor and Claude plugin manifests (`./skills/`), `pstack.py install` and `install-bot` (link targets), Gemini | Keep. This is the published payload. It has to be a real tree at this path because plugin loaders and installed links point at it. |
| `agents/` (2) | Generated from `vendor/pstack/agents/`, minus Cursor-only frontmatter | Plugin manifests; the runtime adapter | Keep. |
| `automations/` (12) | Generated copy of upstream Benny's Cursor Automations sources | The three `benny-*` skills, by relative link | Keep the content; **rename** the generated folder (see the names table). |
| `collections/` (188) | Generated copy of `vendor/lauren/`: 145 files identical, 43 `SKILL.md` files with the adapter line added | The 43 wrapper skills (relative link), `pstack.py init-brain`, `scripts/snapshot.py`, `docs/harness/collections.md`, tests | **Removable**, with work. See below. |
| `bots/` (54) | Generated templates | `pstack.py offer-bot`, `install-bot`, `schedules`, `list` | Keep. |
| `docs/guide/` (17) | Generated: upstream docs copied by the build, one of them patched. Not in the `GENERATED` list the build cleans. | People | Keep. Worth marking as upstream copies, since `docs/` also holds hand-written files. |
| `docs/harness/`, `docs/benny-orca.md`, `docs/INVENTORY.md` | Hand-written | Every generated skill (the adapter line), people | Keep. |
| `scripts/`, `tests/`, `.github/` | Hand-written | People, CI | Keep. |
| `.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `GEMINI.md` | Hand-written manifests | The Claude Code, Cursor and Gemini plugin loaders | Keep. Their paths are fixed by each host. |
| `AGENTS.md` | Hand-written rules for working on this repository | Coding agents | Keep. |
| `README.md`, `README.ja.md` | Hand-written | People | Keep. |
| `LICENSE` | MIT text | People, package tooling | Keep. |
| `NOTICE.md` | Record: who wrote what, upstream commit and version, what was changed | People | Keep as its own file. See below. |
| `VALIDATION.md` | Record of one verification run on 2026-12-08 | People | **Remove or move.** See below. |

### `collections/`

It exists so each wrapper skill can point at a copy of the original whose `SKILL.md` starts with the adapter line. The wrapper already starts with that line, and the wrapper is the documented way in, so the line in the copy is a repeat for anyone who enters through a wrapper.

Pointing the wrappers at `vendor/lauren/` and deleting `collections/` would need:

- `scripts/build.py`: wrappers link to `vendor/lauren/<id>/…`; `catalog/collections.json` records that path as `sourcePath`.
- `scripts/pstack.py init-brain`: copy from `vendor/lauren/brainmaxxing/brain`.
- `scripts/snapshot.py`, `docs/harness/collections.md` and the tests that compare `collections/` with `vendor/lauren/`.
- One behavior change to accept: a sibling skill opened directly from the original tree, not through its wrapper, no longer shows the adapter line. `docs/harness/collections.md` already tells the reader to resolve sibling names through `catalog/collections.json`, which leads to wrappers.

Effect: 188 fewer generated files and one tree fewer to explain. Upstream updates get simpler, since a Lauren update then changes `vendor/lauren/` and the wrappers only. Installed environments are unaffected as long as `skills/` stays in place, because installed links point at `skills/<name>` and each wrapper resolves its target relative to its real path. A checkout that is updated in place picks the change up on the next read.

The same argument does not remove `skills/`: its 543 identical files sit beside skill files that must differ from upstream, in folders the plugin loaders read whole.

### `VALIDATION.md`

A record of one run on 2026-12-08. It is out of date in two places: it says 28 tests (the count changes with every test added), and it says bot creation and schedule registration "were not exercised", while a Dr. EggBot with two registered automations exists on the owner's machine. Nothing reads the file.

Options, in order of preference: delete it and let CI be the record of what passes, moving the "Not established by these checks" list into `README.md`; or move it to `docs/validation/2026-12-08.md` so the date is in the name and nobody reads it as current.

### `NOTICE.md`

`LICENSE` is the MIT text with the upstream author's copyright line. `NOTICE.md` adds what the license does not: the upstream repository, commit and version, which parts are by whom, and what was changed. Keeping modification and provenance notes in a `NOTICE` file beside `LICENSE` is the usual convention, and `README.md` and `README.ja.md` link to it.

It should stay a separate file. Two things would make it cheaper to keep right: its last paragraph describes the build (adapter line, `patches.json`) and repeats `README.md`, so it can go; and the upstream version and commit are also written in `README.md` and `docs/INVENTORY.md`, so all three need the same edit on every upstream update unless they are generated from `upstream.lock.json`.

## Order of the follow-up work

Removal first, additions after, one pull request per row, in this order. Each row assumes the ones above it.

| # | Change | Kind | Touches upstream updates | Touches the build | Touches installed environments |
| --- | --- | --- | --- | --- | --- |
| 1 | Delete `collections/`; wrappers point at `vendor/lauren/` | Remove | Simpler | `build.py`, `snapshot.py`, `init-brain`, tests | None while `skills/` stays in place |
| 2 | Delete or move `VALIDATION.md`; trim `NOTICE.md`; drop `catalog/bot-index.json` if unused | Remove | None | One line in `build.py` for the index | None |
| 3 | Stop copying `routines/` into the home; stop writing `.cursor/skills` and `.gemini/skills` in a bot home | Remove | None | None | Existing homes keep their old files; nothing reads them |
| 4 | Rename to Orca's terms: `routines` → `automations` in templates and `pstack.py`, automation titles, `routine-healthcheck` → `automation-healthcheck`, the generated `automations/` → `benny/`; add the forbidden-word test | Rename | None for `vendor/`; the Benny links are regenerated | `build_catalog.py`, `build.py`, `pstack.py`, overlays, tests | Automations already registered keep their old names. A bot home that links `routine-healthcheck` needs `install-bot` run again. |
| 5 | Rename `overlays/`; move the hand-written catalog files and `patches.json` beside it | Rename | None | Paths in `build.py`, `build_catalog.py`, `AGENTS.md`, `README.md` | None |
| 6 | Install the bot's own skills as real folders under `skills/<name>/` and let Orca link them; write skill paths into SOUL and automation prompts | Add | None | `pstack.py`, `build_catalog.py`, tests | Existing homes need `install-bot` run again |
| 7 | Register automations that have no cron: event rules and waits, after `trigger-options` and the connector | Add | None | `pstack.py` | New automations only, created disabled |
| 8 | Write the seed memory in Orca's format and merge it into an existing `MEMORY.md`; give template Souls `## How I work` and `## Never` | Add | None | Overlays, `build_catalog.py`, `pstack.py` | Existing homes change only when `install-bot` is run again |

The audit's remaining points (adapter commands, model defaults, Benny, the make-bot-ui patch, Grok originals) come after row 8 and are not reordered here.

## Checking this document after an Orca update

Run these and compare with the sections above. When something differs, update this document first, then decide whether pstack-orca has to change.

| Compare | With |
| --- | --- |
| `orca --version` | The version at the top |
| `orca skills get orca-cli --reference references/bots.md` | The command table and "What Orca keeps outside the home" |
| `orca skills get orca-cli --reference references/bot-import.md`, step 4 | SOUL shape, memory format, `skills/<name>/` and "Orca links it for every agent" |
| `orca skills get orca-cli --reference references/automations.md` | The automations row and the `schedules` mapping |
| `orca bot --help`, `orca bot create --help`, `orca automations create --help` | Flags used by `offer-bot` and `schedules` in `scripts/pstack.py` |
| `AGENTS.md` in any bot home | "Files Orca owns and rewrites" and the memory rule |
| In the Orca source: `src/main/bots/bot-home.ts`, `bot-own-skills.ts`, `bot-skill-projects.ts`, `bot-preamble.ts`, `src/shared/bot-soul.ts`, `src/shared/bot-memory-lines.ts`, `src/shared/bots/bot-package.ts` | The file lists, the link rules and the formats |
| A bot home with real `skills/<name>/` folders: `ls -la skills .claude/skills .agents/skills` | "Links Orca makes for the bot's own skills" |

`tests/test_orca_docs.py` runs every `orca …` command written in this file and in [orca.md](orca.md) with `--help` and fails when Orca no longer knows the subcommand. It is skipped where `orca` is not installed, which includes CI.
