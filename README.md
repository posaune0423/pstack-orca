<div align="center">

# <img src="docs/assets/hero.svg" width="480" alt="pstack for Orca" />

[Lauren Tan](https://github.com/poteto)'s [pstack](https://github.com/cursor/plugins/tree/main/pstack) for Orca · [日本語](docs/README.ja.md)

[![CI](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml/badge.svg)](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml)
[![Package license: MIT](https://img.shields.io/badge/license-MIT-1a1b1e.svg?labelColor=141517)](LICENSE)

[Skills](#skills) · [Bot templates](#bot-templates) · [Automations](#automations)

</div>

<a name="install"></a>
<a name="quick-start"></a>

## Installation

### Shared project skills

From the project root, use [Skills CLI](https://github.com/vercel-labs/skills/blob/v1.11.0/docs/commands.md) with Node.js 22.20 or later. Choose the skill names after `--skill`. Keep `poteto-mode` in the selection if you want to invoke it.

```sh
npx skills@1.11.0 add posaune0423/pstack-orca --project --skill poteto-mode principle-prove-it-works --agent universal claude-code --symlink --yes
```

Run one update from the same project root:

```sh
npx skills@1.11.0 update --project --source posaune0423/pstack-orca --yes
```

Codex, Antigravity, OpenCode, and other harnesses that discover project `.agents/skills/` read the same skill folders. Claude Code reads symlinks in `.claude/skills/` to those folders. Skills CLI records the selected skills in `skills-lock.json`. Keep the lock to track revisions and resolve [package resources](docs/harness/runtime.md#skills-cli-installs).

When only package resources outside the installed skill folders change, `update` can leave the recorded revisions unchanged. To refresh them, run `npx skills@1.11.0 check --project --source posaune0423/pstack-orca` and back up any local edits it reports. Rerun the `add` command above with the same skill names, then verify their `commit` values in `skills-lock.json`.

If you already use Skills CLI with these paths, use the update command. Before switching from host-specific copies, inspect `npx skills@1.11.0 list`, `npx skills@1.11.0 list --global`, and any active plugins or links. Back up local edits and move conflicting entries aside through their original installer or out of discovery. Start in a clean project if you want to try the shared layout first. Keep one installer responsible for each skill path.

### Optional plugins

**Claude Code marketplace** bundles skills, named subagents, and package resources under the plugin.

```text
/plugin marketplace add posaune0423/pstack-orca
/plugin install pstack-orca@pstack-orca
```

**[Orca plugin](https://orca.dev/plugins/posaune0423/pstack-orca)** lets you install skills and add bots. On Linux outside Orca, use `orca-ide` in place of `orca`.

```sh
orca plugin install posaune0423.pstack-orca
```

Review the permissions and run the displayed `--approve` command if you agree. For skills, select **Install skills** in the sidebar panel.

<a name="usage"></a>

## Skills

Start with `$poteto-mode` in [Codex](https://learn.chatgpt.com/docs/build-skills), `/poteto-mode` in [Claude Code](https://code.claude.com/docs/en/skills) or [Antigravity](https://antigravity.google/docs/skills/), or `@poteto-mode` in [OpenCode v2](https://opencode.ai/docs/skills/). On hosts with a different interface, ask it to read `poteto-mode/SKILL.md` from the shared skills folder. For the Claude Code marketplace plugin, use `/pstack-orca:poteto-mode`.

<!-- generated:skills -->

| Category | Skills | What you can do | Try |
| --- | --- | --- | --- |
| pstack workflows | 36 | Plan a change, compare implementations, or review a PR. | [`poteto-mode`](skills/poteto-mode/SKILL.md), [`arena`](skills/arena/SKILL.md) |
| pstack principles | 24 | Choose a design or decide what evidence a change needs. | [`principle-prove-it-works`](skills/principle-prove-it-works/SKILL.md) |
| Benny's workflows | 3 | Triage and reproduce bug reports. | [`benny-triage-issue-reports`](skills/benny-triage-issue-reports/SKILL.md) |
| How, standalone | 1 | Trace how a part of a codebase works. | [`how-standalone`](skills/how-standalone/SKILL.md) |
| Brainmaxxing | 6 | Turn project sessions into reusable notes. | [`brainmaxxing-reflect`](skills/brainmaxxing-reflect/SKILL.md) |
| Noodle | 36 | Plan and review work with Noodle's workflows. | [`noodle-plan`](skills/noodle-plan/SKILL.md) |
| Bot template skills | 15 | Run the individual skills bundled with bot templates. | [`samwise-garden`](skills/samwise-garden/SKILL.md) |
| **Total** | **121** |  |  |

<!-- /generated:skills -->

<a name="bots"></a>

## Bot templates

Select **Add to Orca** and approve the bot in Orca. No plugin required.

<!-- generated:bots -->

| Bot template | What it does | Needs | Install |
| --- | --- | --- | --- |
| [benny](bots/benny/) | Triage Slack bug reports and open draft pull requests for confirmed bugs. | pstack, Slack | [Add to Orca](https://share.orca.dev/bots/share/03b503a21cd344f6930caaca5799adf5) |
| [bond](bots/bond/) | Complete one confidential task and record where the result went. | None | [Add to Orca](https://share.orca.dev/bots/share/587ba80cdb9a48f2826cbbfb4cd1d097) |
| [den](bots/den/) | Relay a parent's requests to the family's bots. | None | [Add to Orca](https://share.orca.dev/bots/share/d8e0ebc608894ebe80b559f930efacd7) |
| [dr eggbot](bots/dr-eggbot/) | Design an Orca bot around one job and offer to create it. | pstack | [Add to Orca](https://share.orca.dev/bots/share/51741787032147d38f9a5d030fb1557e) |
| [Engineering Lead](bots/engineering-lead/) | Split development work into tasks and follow up on CI and reviews. | None | [Add to Orca](https://share.orca.dev/bots/share/38f4ad337b404064a5ea295b9880d841) |
| [foreman](bots/foreman/) | Pick the next steps for a construction business with a backlog. | None | [Add to Orca](https://share.orca.dev/bots/share/8af282e0abe645b8b2173829c54cf282) |
| [jobs](bots/jobs/) | Suggest product features and identify what to cut. | None | [Add to Orca](https://share.orca.dev/bots/share/fa68f9208f5a4210835b985dfe952307) |
| [koala](bots/koala/) | Plan how to reach developers for the kody.codes launch. | None | [Add to Orca](https://share.orca.dev/bots/share/574da44fd4bc41d8baacb3d453f318bf) |
| [loom](bots/loom/) | Read related Gmail threads and draft a reply. | Gmail | [Add to Orca](https://share.orca.dev/bots/share/d71813e8b7534dffbd7ae1dc77c0089d) |
| [porshe](bots/porshe/) | Find unpaid invoices and other collectible income in Gmail. | Gmail | [Add to Orca](https://share.orca.dev/bots/share/1178c17b36b643ab99240753c21ac567) |
| [samwise](bots/samwise/) | Find recurring code problems and add checks that catch them. | pstack | [Add to Orca](https://share.orca.dev/bots/share/41e4c69494c64ff3a8e024e7388fa2aa) |
| [stank](bots/stank/) | Send a short shower reminder at the chosen time. | None | [Add to Orca](https://share.orca.dev/bots/share/fec1fe9d7d884e3580d477987efce447) |
| [tinkabot](bots/tinkabot/) | Turn an API into an agent plugin and verify it locally. | pstack | [Add to Orca](https://share.orca.dev/bots/share/c3f195ebb93e4e118d532478d8aa4fd9) |
| [떡이](bots/tteoki/) | Review an X account and draft its next post. | None | [Add to Orca](https://share.orca.dev/bots/share/237e644ac53e4a0fb39923f624d45335) |
| [wing](bots/wing/) | Draft dating-app profiles and replies in your voice. | None | [Add to Orca](https://share.orca.dev/bots/share/ab288dcba6504ab3a7bae3ec337fd2fc) |

<!-- /generated:bots -->

## Automations

[Set up triggers](docs/setup.md#3-reconcile-the-automations) to run a bot on a schedule or when a Slack message arrives.

<!-- generated:automations -->

| Automation | Bot template | Trigger |
| --- | --- | --- |
| Triage issue reports | benny | Owner's choice of Slack channel |
| Reproduce confirmed bugs | benny | Owner's choice of Slack channel |
| transcript-healthcheck | dr eggbot | `44 8 * * 1-5` (local time) |
| routine-healthcheck | dr eggbot | `49 8 * * 1` (local time) |
| Email inbox wake | loom | `webhook.call` |
| Inbox money scan | porshe | `0 8 * * 1-5` (local time) |
| Shower reminder | stank | `0 20 * * *` (local time) |

<!-- /generated:automations -->

## Documentation

[Setup](docs/setup.md) · [Skill inventory](docs/INVENTORY.md) · [pstack guide](docs/guide/README.md) · [Bot template guide](docs/bots.md) · [Contributing](docs/CONTRIBUTING.md)

[MIT license](LICENSE) · [Credits](docs/NOTICE.md) · [Star history](https://www.star-history.com/?repos=posaune0423%2Fpstack-orca&type=date)
