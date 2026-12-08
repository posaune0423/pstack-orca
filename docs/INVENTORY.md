# Skills and bot inventory

The package includes **130 skills and 15 Orca bot templates**. Choose a workflow or bot by the job below.

## Full source workflows

| Collection | Included skill entry points | Source status |
| --- | ---: | --- |
| pstack 0.15.51 | 60 | Complete pinned MIT source; original resources retained |
| Benny automation workflows | 3 | Complete original setup, triage and reproduction workflows, now exposed as namespaced skills |
| Standalone How | 1 | Complete pinned `poteto/how`; invoked as `how-standalone` |
| Brainmaxxing | 6 | Complete workflows and starter vault/hooks/docs; hooks are not activated |
| Noodle | 36 | All skill files in the pinned repository's shipped, development and minimal/multi-skill example collections; applicable bundled notices retained |
| **Total retained source workflows** | **106** | Full source and resources included |
| Orca bot workflows | 24 | Bot design, maintenance and task-specific workflows |
| **Total discoverable entry points** | **130** | Shared by all four supported host layouts |

Noodle repository ownership does not establish original authorship of every bundled third-party dependency. The code collection retains adjacent license files and reports the runtime requirements. Original bodies live in `vendor/pstack/` and `vendor/lauren/`; active mappings are printed by `python3 scripts/pstack.py list --kind collections`. All 831 included upstream source files/links are pinned by Git blob SHA.

List every actual skill or source mapping:

```sh
python3 scripts/pstack.py list --kind skills
python3 scripts/pstack.py list --kind collections
```

## Orca bot templates

| Bot | Job |
| --- | --- |
| [Dr. EggBot](../bots/dr-eggbot/template.json) | Bot design and fleet maintenance |
| [samwise](../bots/samwise/template.json) | Code gardening with lasting prevention rules |
| [Engineering Lead](../bots/engineering-lead/template.json) | Decompose, supervise, chase and report engineering work |
| [tinkabot](../bots/tinkabot/template.json) | API wrapping, local plugin proof and publishing preparation |
| [loom](../bots/loom/template.json) | Contextual email reply drafting and inbox UI |
| [bond](../bots/bond/template.json) | One confidential transformation and a bounded cleanup audit |
| [den](../bots/den/template.json) | An explicitly authorized family-bot relay |
| [wing](../bots/wing/template.json) | Truthful dating-app text drafts |
| [jobs](../bots/jobs/template.json) | A few product feature choices and their cuts |
| [koala](../bots/koala/template.json) | Focused developer-product launch planning |
| [porshe](../bots/porshe/template.json) | Existing collectible business income |
| [stank](../bots/stank/template.json) | A short shower reminder |
| [떡이 / tteoki](../bots/tteoki/template.json) | Social account editing and a next-post draft |
| [foreman](../bots/foreman/template.json) | A few construction-business operations actions |
| [benny](../bots/benny/template.json) | Report triage, reproduction and draft-fix coordination |

Bot templates are generated from `authored/lauren-bots.json` and `authored/bots/`. Each template lists its skills, automations and references.

**The 13 templates from samwise to foreman are summaries, not the original bots.** Each was written for Orca from the public listing of one of Lauren Tan's Grok bots (name, description, advertised behavior); Foreman's attribution to her is provisional. The original Souls, skills, memory and automation prompts were not obtained and are not included. The listing each one is based on is the `source.url` in its `template.json`, and [authored/research.json](../authored/research.json) lists the source URLs. Dr. EggBot's template is likewise written for Orca. Benny's upstream sources are kept unchanged in `vendor/pstack/automations/benny/`; [`benny/`](../benny/README.md) is the copy the build makes from them.

Automations are registered disabled. Preset schedules include Dr. EggBot's two healthchecks, Porshe's weekday 08:00 scan, and Stank's daily 20:00 reminder. Samwise, Engineering Lead, Loom and Benny keep an explicit owner-choice marker for their unspecified schedule/event configuration. No timezone is guessed.

```sh
python3 scripts/pstack.py list --kind bots
python3 scripts/pstack.py offer-bot --template samwise --agent codex
```

## Sources

Author attribution, reference URLs and collection selection are recorded in [authored/research.json](../authored/research.json). License notices are in [NOTICE.md](NOTICE.md).
