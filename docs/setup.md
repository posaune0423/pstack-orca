# Set up pstack-orca

Ask which skills and bots the owner wants and which coding agent they use. Install only their selections. Resolve relative links against the URL of this guide.

## 1. Install the selected skills and bots

- **Skills.** Use the [README install table](../README.md#install) in the owner’s target workspace. With the Skills CLI, pass the chosen names after `--skill` and `--agent <agent>` for their host. For the full Claude Code plugin, use the two marketplace commands in the table. Confirm the selected skills appear in the host. Resolve shared files on GitHub at the revision in `skills-lock.json` when the installed skill refers to them. The plugin includes those files.
- **Bots.** Open the selected [Copy in Orca links](../README.md#bots) and have the owner accept each copy in Orca. Continue from that bot’s chat with its installed Soul and first-use skill. Dr. EggBot, Samwise, Tinkabot and Benny reference pstack. Follow the pinned links in the copy when loading their shared workflows.
- For skills alone, setup is complete. If the owner wants custom models, include `setup-pstack` in their skill selection and invoke it in the host.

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

1. Run `orca automations list --json` and look for these names on the **copied bot**. Inspect each match with `orca automations show <id> --json`. Reuse its ID. For an imported schedule, set the owner’s IANA timezone with `orca automations edit <id> --timezone <zone> --disabled`. For imported Benny events, run `orca automations edit <id> --on "slack.message in=<channel-id>" --results-to thread --disabled` with the approved channel ID. Leave existing owner-managed automations as configured unless the owner requested changes.
2. If an entry is missing, fetch its recipe at `https://raw.githubusercontent.com/posaune0423/pstack-orca/<revision>/bots/<template>/template.json`. Use the revision linked from the copied bot, or `main` for the current published template. In its `automations` array, find the matching name and fetch the `prompt` file relative to the template URL. Use the fetched text as the prompt for the new automation.
3. Register only the missing entry with `orca automations create --bot "<copied bot name>" --name "<recipe name>" --prompt "<fetched prompt text>" --trigger "<recipe cron>" --timezone "<owner’s IANA zone>" --disabled --json`. Pass the prompt as one literal argument. For events, use `--on "<recipe event>"` instead of the schedule and timezone options. Check that the event source is connected with `orca automations trigger-options --bot "<copied bot name>" --json`. For Benny’s Slack rules, use `--on "slack.message in=<approved channel ID>" --results-to thread`. After an interrupted registration, list the copied bot’s automations again before retrying.
4. Read back each ID, trigger, destination, enabled state and timezone with `orca automations show <id> --json`. Summarize what is ready and any missing owner choices. Enable specific automations only when the owner requests it. Orca’s version-matched command reference is available with `orca skills get orca-cli --reference automations`.
