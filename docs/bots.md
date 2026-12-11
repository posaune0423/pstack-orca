# Orca bot templates

Choose a [published bot](../README.md#bots) and follow the [setup guide](setup.md). For the mapping between templates and installed files, see the [bot layout](harness/orca-bot-layout.md).

## Benny

The full upstream [Benny sources](../vendor/pstack/automations/benny/README.md) are included, unchanged: Slack issue triage, reproduction, existing-fix verification, configuration examples and automation prompts. Read [Benny on Orca](benny-orca.md) for what changes when it runs in Orca. The engineering rubrics and the draft-fix policy are upstream's.

## Published bot recipes

The [recipe lock](../vendor/grok-bots.lock.json) records the source and SHA-256 for each of the [14 original JSON files](../vendor/grok-bots/). Profiles supply the Soul, published memory supplies its seed facts, and a getting-started skill becomes the first-use entry point. Five recipes contain skills. Each skill keeps its published description and uses its installed folder name in the frontmatter so Orca can share it. EggBot and Loom each install their own version of Make Bot UI from the template's skills folder. The other nine recipes install zero skills. The [port mapping](../scripts/lauren-bots.json) lists the installed folder names.

Dr. EggBot has two scheduled healthchecks. Porshe and Stank each have one schedule. Loom wakes on a webhook and needs the owner's Gmail connection and server-side webhook configuration. The four schedules need an explicit timezone. EggBot's memory mentions Pacific time, while the packed triggers request the importing owner's timezone. Samwise offers a weekly read-only PR scan at a time chosen during onboarding. Engineering Lead proposes a half-hourly weekday chase during the owner's working hours. Neither publishes a configured trigger.

Three recipes declare pstack and two declare Gmail. The package supplies pstack skills and leaves Gmail authorization to the owner. The template's source metadata records the original plugin IDs, display title and avatar values. Each installed memory fact retains its published text and date, when present. Its source label records whether it was a profile entry or a log entry. Orca treats both as notes. A paid worker model, external publishing account, fleet transcript access or deletion of a host's retained history cannot be supplied by a template. Tinkabot's publishing destinations are Cursor Marketplace and cursor.directory; performing a submission requires owner approval.

## Bringing over a bot from another app

Orca does this itself: see `orca skills get orca-cli --reference references/bot-import.md`. This package has no importer of its own.
