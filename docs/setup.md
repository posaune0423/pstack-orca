# Set up pstack-orca

Show the owner the [bot table](../README.md#bots) with each bot’s purpose and requirements. Ask which bots they want, whether they also want pstack skills, and which coding agent they use. Use choices they already gave you. Run the commands for them and resolve relative links against the URL of this guide.

## 1. Install the selected skills and bots

- **Skills.** Follow the [README installation instructions](../README.md#installation) in the owner’s target workspace. With the Skills CLI, pass the chosen names after `--skill` and `--agent <agent>` for their host. For the full Claude Code plugin, use the two marketplace commands. Confirm the selected skills appear in the host. Resolve shared files on GitHub at the revision in `skills-lock.json` when the installed skill refers to them. The plugin includes those files.
- For skills alone, setup is complete. If the owner wants custom models, include `setup-pstack` in their skill selection and invoke it in the host.

For the selected bots:

1. Run `orca bot list --environment local --json`. Match each requested bot to a local entry by name and keep its ID. If the owner renamed a copy or a name is ambiguous, ask which entry to use. If listing fails, report the error and retry once Orca is available.
2. Send **one message** with the [Add to Orca links](../README.md#bots) for the missing bots. Ask the owner to open each link and approve the addition in Orca. Skip this step when all selected bots are present.
3. While copies are pending, recheck the list at intervals or when the owner replies. Continue setup as each bot appears, using its installed ID. From its own chat, read its Soul and first-use skill. Dr. EggBot, Samwise, Tinkabot and Benny reference pstack. Follow the pinned links in the copy for their shared workflows.

## 2. Set the inputs for this bot

| Bot | Configuration |
| --- | --- |
| Loom | Check Gmail access with `orca bot connectors --json`. Offer a missing Google connection with `orca bot connectors --offer google` and let the owner authorize it. Follow the [Loom webhook setup](../bots/loom/skills/loom-webhook-ui/SKILL.md) for the owner’s webhook and server-side sender key. Keep the inbox wake paused until both are ready. |
| Porshe | Check or offer the Google connection as for Loom. Confirm the Gmail account and timezone for the weekday inbox scan. |
| Benny | Use steps 1, 3 and 4 of [Benny on Orca](benny-orca.md#set-it-up) to choose a repository and tracker, connect the source Slack channel and write the project configuration. Reconcile the two automations below. |
| Dr. EggBot | Agree on which bots, automations and transcripts its healthchecks may inspect. Confirm the timezone before scheduling either check. |
| Samwise | Follow [Samwise’s first-use skill](../skills/samwise-getting-started/SKILL.md). A weekly PR scan is optional and needs a repository and an agreed time. |
| Engineering Lead | Follow the [onboarding skill](../skills/engineering-lead-onboard/SKILL.md) for repositories, tracker, review rules, identity, digest destination and working hours. Agree on a cadence before configuring the weekday check. |
| Stank | Confirm the owner’s timezone for the evening reminder. |
| Other bots | Use the inputs requested by the installed Soul for the task. These templates have no predefined automations. |

## 3. Reconcile the automations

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

1. Run `orca automations list --json` and look for these names on the **copied bot**. Inspect each match with `orca automations show <id> --json`. Reuse its ID. For an imported schedule, set the owner’s IANA timezone with `orca automations edit <id> --timezone '<zone>' --disabled`. For imported Benny events, run `orca automations edit <id> --on 'slack.message in=<channel-id>' --results-to 'thread' --disabled` with the approved channel ID. Leave existing owner-managed automations as configured unless the owner requested changes.
2. If an entry is missing, fetch its recipe at `https://raw.githubusercontent.com/posaune0423/pstack-orca/<revision>/bots/<template>/template.json`. Use the revision linked from the copied bot, or `main` for the current published template. In its `automations` array, find the matching name and fetch the `prompt` file relative to the template URL. Use the fetched text as the prompt for the new automation.
3. Register only the missing entry with `orca automations create --bot '<copied bot name>' --name '<recipe name>' --prompt '<fetched prompt text>' --trigger '<recipe cron>' --timezone '<owner’s IANA zone>' --disabled --json`. In Bash, zsh, or fish, write each apostrophe inside a single-quoted value as `'\''`. In fish, double literal backslashes first. For events, use `--on '<recipe event>'` instead of the schedule and timezone options. Check that the event source is connected with `orca automations trigger-options --bot '<copied bot name>' --json`. For Benny’s Slack rules, use `--on 'slack.message in=<approved channel ID>' --results-to 'thread'`. After an interrupted registration, list the copied bot’s automations again before retrying.
4. Keep imported automations paused until the owner asks to enable a specific one. Then run `orca automations edit <id> --enabled`. Verify each ID, trigger, destination, enabled state and timezone with `orca automations show <id> --json`. For command details, use `orca skills get orca-cli --reference automations`.

## 4. Report back

Verify the selected IDs in `orca bot list --environment local --json` and their automations in `orca automations list --environment local --json`. Report the skills installed and one line per requested bot with its copy status, connections, paused or enabled automations, and any step that still needs the owner.
