<div align="center">

# pstack-orca

**Unofficial port of Lauren Tan's pstack for Orca, with engineering skills and single-purpose bots.**

Not affiliated with or endorsed by Lauren Tan or Cursor.

<img src="docs/assets/hero.svg" width="800" alt="An orca breaching above a stack of sea charts" />

[![CI](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml/badge.svg)](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml)
[![Package license: MIT](https://img.shields.io/badge/license-MIT-1a1b1e.svg?labelColor=141517)](LICENSE)

[Skills](#skills) · [Bots](#bots) · [日本語](docs/README.ja.md)

</div>

## Quick start

Paste this prompt into your agent.

```text
Read https://raw.githubusercontent.com/posaune0423/pstack-orca/main/docs/setup.md
and follow it step by step to set up pstack-orca for me.
Ask me which skills and bots I want before installing anything.
```

## How it works

Use Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) when you want your coding agent to follow a workflow, such as reviewing a PR. The skills work on their own. When you want an agent dedicated to one job, copy one of her published bots into [Orca](https://github.com/stablyai/orca). The collection also includes Benny, adapted from pstack's bug-triage workflows.

## Skills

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

[Browse every skill](docs/INVENTORY.md) or read the [pstack user guide](docs/guide/README.md).

### Install

In your project, run the Skills CLI and select `poteto-mode` and the agent you use in Orca.

```sh
npx skills add posaune0423/pstack-orca
```

| Where you work | Install | Start with |
| --- | --- | --- |
| Claude Code or Codex | Use the command above. | `/poteto-mode` in Claude Code or `$poteto-mode` in Codex |
| Claude Code plugin | Run `/plugin marketplace add posaune0423/pstack-orca` once, then `/plugin install pstack-orca@pstack-orca`. | `/pstack-orca:poteto-mode` |
| Orca plugin | Find **Unofficial pstack for Orca** in Orca's community plugin catalog, or run `orca plugin install posaune0423.pstack-orca`, and approve it. Then open the **pstack-orca** panel and choose **Install skills**. This installs skills for Claude Code, Codex, Gemini CLI, and Antigravity, plus Claude Code subagents. With automatic plugin updates enabled, Orca updates catalog installs automatically 12 hours after seeing a release, and the plugin then updates your installed skills. Running `orca plugin install posaune0423/pstack-orca` installs from Git instead. Orca does not auto-update Git installs, so the panel notifies you when a new release is available. | `/poteto-mode` in Claude Code or `$poteto-mode` in Codex |
| Google Antigravity | Run `npx skills add posaune0423/pstack-orca --agent antigravity` and select `poteto-mode`. | `/poteto-mode` |
| Gemini CLI | Run `npx skills add posaune0423/pstack-orca --agent gemini-cli`. | Ask Gemini to activate `poteto-mode`. |

Try asking your agent to use `poteto-mode` to review a pull request.

## Bots

Choose **Copy in Orca** to install a bot with its instructions and skills. With the Orca plugin installed, the **pstack-orca** panel lists the same links. The table lists the additional tools each original bot template uses.

<!-- generated:bots -->

| Bot | What it does | Needs | Install |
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

Ask your agent to **follow [docs/setup.md](docs/setup.md)** to check which bots you have, send the missing copy links together, and configure the bots you approve.

[Maintainer guide](docs/CONTRIBUTING.md) · [Credits and licenses](docs/NOTICE.md)
