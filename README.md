<div align="center">

# pstack-orca

**Unofficial port of Lauren Tan's pstack with engineering skills and Orca bot templates.**

Not affiliated with or endorsed by Lauren Tan or Cursor.

<img src="docs/assets/hero.svg" width="800" alt="An orca breaching above a stack of sea charts" />

[![CI](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml/badge.svg)](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml)
[![Package license: MIT](https://img.shields.io/badge/license-MIT-1a1b1e.svg?labelColor=141517)](LICENSE)

[Install](#installation) · [Skills](#skills) · [Bot templates](#bot-templates) · [日本語](docs/README.ja.md)

<img src="docs/assets/orca/cover.png" width="620" alt="Unofficial pstack for Orca and its Bots tab" />

</div>

## Quick start

Paste this prompt into your agent.

```text
Read https://raw.githubusercontent.com/posaune0423/pstack-orca/main/docs/setup.md
and follow it step by step to set up pstack-orca for me.
Ask me which skills and bot templates I want before installing anything.
```

## Supported hosts

- **Skills** work in Claude Code, Codex, Gemini CLI, and Antigravity.
- **Bot templates** run in [Orca](https://github.com/stablyai/orca). Each copy includes its instructions and skills.

<a name="install"></a>

## Installation

### Orca plugin

1. Find [**Unofficial pstack for Orca**](https://orca.dev/plugins/posaune0423/pstack-orca) in Orca's plugin directory and choose **Open in Orca**. From the CLI, run `orca plugin install posaune0423.pstack-orca`.
2. Review the requested access and approve the install. If you use the CLI, rerun the approval command it prints.
3. Open the **pstack-orca** panel. On the **Skills** tab, choose **Install skills**. Claude Code also gets subagents.
4. Open the **Bots** tab, choose **Copy in Orca** on a bot template, and approve the copy.

With automatic plugin updates enabled, a catalog release becomes eligible for automatic installation 12 hours after Orca first sees it. The plugin then refreshes the skills it installed. If you installed from Git with `orca plugin install posaune0423/pstack-orca`, run `orca plugin update posaune0423.pstack-orca` when the panel shows a new release.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/orca/skills.png" />
  <img src="docs/assets/orca/skills-light.png" width="640" alt="Orca Skills tab with the Install skills button and Claude Code subagents" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/orca/bots.png" />
  <img src="docs/assets/orca/bots-light.png" width="640" alt="Orca Bots tab with Copy in Orca buttons on the bot templates" />
</picture>

### Skills CLI

Run this in your project and select your host and the skills you want.

```sh
npx skills add posaune0423/pstack-orca
```

Use `--agent gemini-cli` to target Gemini CLI or `--agent antigravity` to target Antigravity directly.

### Claude Code plugin marketplace

Run these commands inside Claude Code.

```text
/plugin marketplace add posaune0423/pstack-orca
/plugin install pstack-orca@pstack-orca
```

### Bot share links

Open **Copy in Orca** next to a [bot template](#bot-templates) and approve the copy in Orca. You can use the share links without installing the plugin.

## Usage

Use `/poteto-mode` in Claude Code or Antigravity, `$poteto-mode` in Codex, or ask Gemini CLI to activate `poteto-mode`. If you installed through the Claude Code marketplace, use `/pstack-orca:poteto-mode`.

Try asking your agent, “Use poteto-mode to review this pull request.”

For bot templates, follow the [setup guide](docs/setup.md) to check what you already have, get links for the copies you want, and configure each approved copy.

## Features

### Skills

Use Lauren Tan's [pstack workflows](https://github.com/cursor/plugins/tree/main/pstack) to plan changes, compare implementations, or review pull requests. The package also includes other skill collections and the workflows bundled with bot templates.

<!-- generated:skills -->

| Category | Skills | What you can do | Try |
| --- | --- | --- | --- |
| pstack workflows | 36 | Plan a change, compare implementations, or review a PR. | [`poteto-mode`](skills/poteto-mode/SKILL.md), [`arena`](skills/arena/SKILL.md) |
| pstack principles | 24 | Choose a design or decide what evidence a change needs. | [`principle-prove-it-works`](skills/principle-prove-it-works/SKILL.md) |
| Benny's workflows | 3 | Triage and reproduce bug reports. | [`benny-triage-issue-reports`](skills/benny-triage-issue-reports/SKILL.md) |
| How, standalone | 1 | Trace how a part of a codebase works. | [`how-standalone`](skills/how-standalone/SKILL.md) |
| Brainmaxxing | 6 | Turn project sessions into reusable notes. | [`brainmaxxing-reflect`](skills/brainmaxxing-reflect/SKILL.md) |
| Noodle | 36 | Plan and review work with Noodle’s workflows. | [`noodle-plan`](skills/noodle-plan/SKILL.md) |
| Skills of the bot templates | 15 | Run the individual workflows bundled with bots. | [`samwise-garden`](skills/samwise-garden/SKILL.md) |
| **Total** | **121** |  |  |

<!-- /generated:skills -->

<a name="bots"></a>

### Bot templates

Copy one of Lauren Tan's published bot templates or try Benny, which adapts pstack's bug-triage workflows for Orca. The table lists the extra tools each template uses.

<!-- generated:bots -->

| Bot template | What it does | Needs | Install |
| --- | --- | --- | --- |
| [benny](bots/benny/) | Triage Slack bug reports and open draft fixes for confirmed bugs. | pstack, Slack | [Copy in Orca](https://share.orca.dev/bots/share/03b503a21cd344f6930caaca5799adf5) |
| [bond](bots/bond/) | Complete one confidential task and record where the result went. | None | [Copy in Orca](https://share.orca.dev/bots/share/587ba80cdb9a48f2826cbbfb4cd1d097) |
| [den](bots/den/) | Relay a parent’s requests to the family’s bots. | None | [Copy in Orca](https://share.orca.dev/bots/share/d8e0ebc608894ebe80b559f930efacd7) |
| [dr eggbot](bots/dr-eggbot/) | Design an Orca bot around one job and offer to create it. | pstack | [Copy in Orca](https://share.orca.dev/bots/share/51741787032147d38f9a5d030fb1557e) |
| [Engineering Lead](bots/engineering-lead/) | Split development work into tasks and follow up on CI and reviews. | None | [Copy in Orca](https://share.orca.dev/bots/share/38f4ad337b404064a5ea295b9880d841) |
| [foreman](bots/foreman/) | Pick the next steps for a construction business with a backlog. | None | [Copy in Orca](https://share.orca.dev/bots/share/8af282e0abe645b8b2173829c54cf282) |
| [jobs](bots/jobs/) | Suggest product features and identify what to cut. | None | [Copy in Orca](https://share.orca.dev/bots/share/fa68f9208f5a4210835b985dfe952307) |
| [koala](bots/koala/) | Plan how to reach developers for the kody.codes launch. | None | [Copy in Orca](https://share.orca.dev/bots/share/574da44fd4bc41d8baacb3d453f318bf) |
| [loom](bots/loom/) | Read related Gmail threads and draft a reply. | Gmail | [Copy in Orca](https://share.orca.dev/bots/share/d71813e8b7534dffbd7ae1dc77c0089d) |
| [porshe](bots/porshe/) | Find unpaid invoices and other collectable income in Gmail. | Gmail | [Copy in Orca](https://share.orca.dev/bots/share/1178c17b36b643ab99240753c21ac567) |
| [samwise](bots/samwise/) | Find recurring code problems and add checks that catch them. | pstack | [Copy in Orca](https://share.orca.dev/bots/share/41e4c69494c64ff3a8e024e7388fa2aa) |
| [stank](bots/stank/) | Send a short shower reminder at the chosen time. | None | [Copy in Orca](https://share.orca.dev/bots/share/fec1fe9d7d884e3580d477987efce447) |
| [tinkabot](bots/tinkabot/) | Turn an API into an agent plugin and verify it locally. | pstack | [Copy in Orca](https://share.orca.dev/bots/share/c3f195ebb93e4e118d532478d8aa4fd9) |
| [떡이](bots/tteoki/) | Review an X account and draft its next post. | None | [Copy in Orca](https://share.orca.dev/bots/share/237e644ac53e4a0fb39923f624d45335) |
| [wing](bots/wing/) | Draft dating-app profiles and replies in your voice. | None | [Copy in Orca](https://share.orca.dev/bots/share/ab288dcba6504ab3a7bae3ec337fd2fc) |

<!-- /generated:bots -->

### Automations

Some bot templates include automations. The setup guide shows how to configure triggers and keep imported automations paused until you enable them.

<!-- generated:automations -->

| Automation | Bot | Trigger |
| --- | --- | --- |
| Triage issue reports | benny | Owner’s choice of channel or schedule |
| Reproduce confirmed bugs | benny | Owner’s choice of channel or schedule |
| transcript-healthcheck | dr eggbot | `44 8 * * 1-5` (local time) |
| routine-healthcheck | dr eggbot | `49 8 * * 1` (local time) |
| Email inbox wake | loom | `webhook.call` |
| Inbox money scan | porshe | `0 8 * * 1-5` (local time) |
| Shower reminder | stank | `0 20 * * *` (local time) |

<!-- /generated:automations -->

## Documentation

- [Setup guide](docs/setup.md)
- [Skill inventory](docs/INVENTORY.md)
- [pstack user guide](docs/guide/README.md)
- [Orca bot template guide](docs/bots.md)

## Development

See the [contributing guide](docs/CONTRIBUTING.md) for the repository layout, build, and release process.

## Star history

<a href="https://www.star-history.com/?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;legend=top-left" />
    <img src="https://api.star-history.com/chart?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;legend=top-left" alt="GitHub star history for pstack-orca" />
  </picture>
</a>

## License

The package uses the [MIT license](LICENSE). See [credits and upstream licenses](docs/NOTICE.md) for bundled material.
