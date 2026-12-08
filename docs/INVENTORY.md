# Lauren Tan collection inventory

Checked on **2026-12-08**. This inventory covers the publicly discoverable bot/skill material identified from Lauren Tan's repositories, current pstack, official Grok listings and cross-checked creator directories. It does not assert access to private bots, deleted exports, unlisted shares or every item Lauren may ever have created.

## Full source workflows

| Collection | Included skill entry points | Source status |
| --- | ---: | --- |
| pstack 0.15.51 | 60 | Complete pinned MIT source; original resources retained |
| Benny automation workflows | 3 | Complete original setup, triage and reproduction workflows, now exposed as namespaced skills |
| Standalone How | 1 | Complete pinned `poteto/how`; invoked as `how-standalone` |
| Brainmaxxing | 6 | Complete workflows and starter vault/hooks/docs; hooks are not activated |
| Noodle | 36 | All skill files in the pinned repository's shipped, development and minimal/multi-skill example collections; applicable bundled notices retained |
| **Total retained source workflows** | **106** | Full source available, rather than reconstructed skill bodies |
| Orca counterpart workflows | 24 | Independently authored bot-design, maintenance and other bot workflows |
| **Total discoverable entry points** | **130** | Shared by all four supported host layouts |

Noodle repository ownership does not establish original authorship of every bundled third-party dependency. The code collection retains adjacent license files and reports the runtime requirements. Original bodies live in `vendor/pstack/` and `vendor/lauren/`; active mappings are in `catalog/collections.json`. All 831 included upstream source files/links are pinned by Git blob SHA.

List every actual skill or source mapping:

```sh
python3 scripts/pstack.py list --kind skills
python3 scripts/pstack.py list --kind collections
```

## Orca bot templates

| Bot | Job | Fidelity |
| --- | --- | --- |
| [dr eggbot](../bots/dr-eggbot/template.json) | Bot design and fleet maintenance | Independent counterpart; original recipe unavailable |
| [samwise](../bots/samwise/template.json) | Code gardening with lasting prevention rules | Independent counterpart; primary public share verified |
| [Engineering Lead](../bots/engineering-lead/template.json) | Decompose, supervise, chase and report engineering work | Independent counterpart; official maker listing verified |
| [tinkabot](../bots/tinkabot/template.json) | API wrapping, local plugin proof and publishing preparation | Independent counterpart; official maker listing verified |
| [loom](../bots/loom/template.json) | Contextual email reply drafting and inbox UI | Independent counterpart; public share verified |
| [bond](../bots/bond/template.json) | One confidential transformation and a bounded cleanup audit | Independent counterpart; no promise of deleting provider history |
| [den](../bots/den/template.json) | An explicitly authorized family-bot relay | Independent counterpart; public share verified |
| [wing](../bots/wing/template.json) | Truthful dating-app text drafts | Independent counterpart; public share verified |
| [jobs](../bots/jobs/template.json) | A few product feature choices and their cuts | Independent counterpart; public share verified |
| [koala](../bots/koala/template.json) | Focused developer-product launch planning | Independent counterpart; public share verified |
| [porshe](../bots/porshe/template.json) | Existing collectible business income | Independent counterpart; public share verified |
| [stank](../bots/stank/template.json) | A short shower reminder | Independent counterpart; public share verified |
| [떡이 / tteoki](../bots/tteoki/template.json) | Social account editing and a next-post draft | Independent counterpart; public share verified |
| [foreman](../bots/foreman/template.json) | A few construction-business operations actions | Provisional attribution: matching primary display name and secondary catalog, without an account-ID proof |
| [benny](../bots/benny/template.json) | Report triage, reproduction and draft-fix coordination | Orca persona over complete original MIT automation workflows |

Every template declares its source and fidelity. Grok recipe bodies from an unverified third-party mirror were not represented as original source. The bot counterparts preserve the publicly described job boundaries while using real supported Orca operations. Their generated files come from `catalog/lauren-bots.json`, with Dr. Eggbot's reviewed files in `overlays/bots/`.

Newly imported schedules remain disabled. Only publicly specified cadences are carried over: Dr. Eggbot's two healthchecks, Porshe's weekday 08:00 scan, and Stank's daily 20:00 reminder. Samwise, Engineering Lead, Loom and Benny keep an explicit owner-choice marker for their unspecified schedule/event configuration. No timezone is guessed.

```sh
python3 scripts/pstack.py list --kind bots
python3 scripts/pstack.py offer-bot --template samwise --agent codex
```

## Duplicates, exclusions and remaining gaps

- Multiple Dr. Eggbot and Tinkabot share IDs are cataloged as aliases, not inflated into separate authored bots. The current official share is the canonical reference.
- **Point Peddler is excluded as a Lauren-authored bot.** A directory mapped its handle to `poteto`, but its listed creator is Daniel Xu. A conflicting handle alone is insufficient attribution.
- Other plugin packs in the `poteto/plugins` fork whose manifests name Cursor are not relabeled as Lauren's original work. Current pstack is retained from `cursor/plugins`; the fork's older pstack 0.9.0 is not installed over 0.15.51.
- `poteto/verification-skill-example` is linked in the research catalog, but its snapshot has no repository license. Its example workflow body is not redistributed as MIT. pstack's original verification-skill generators are already included.
- Private/unavailable original Grok recipes remain a real gap. Use the recipe importer when the owner supplies an export; do not replace these fidelity labels with a claim of a verified original export.

Machine-readable discovery and exclusions are in [catalog/research.json](../catalog/research.json). The latest directory snapshot used for candidate discovery predates Samwise; Samwise was added from its December public share and creator post instead of assuming that older snapshot was complete.
