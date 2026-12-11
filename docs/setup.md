# Set up pstack-orca after installation

Follow the steps for the skills or bot the owner installed. Work in the target workspace for skills and in the copied bot’s own Orca chat for its connections. Use the owner’s existing choices when available.

## 1. Locate the installed files

- **Skills only.** Confirm the host can find `poteto-mode`. With a Skills CLI install, use the revision in the project’s `skills-lock.json` to resolve shared files in a matching checkout or on GitHub. The Claude Code plugin includes the shared files. Read the [runtime adapter](harness/runtime.md). For custom role or model choices, follow [model setup](models.md). For Brainmaxxing’s starter vault or Noodle’s runtime, follow the [collection guide](harness/collections.md). Skills-only setup ends here.
- **Copied bot.** Identify its template in the [bot table](../README.md#bots) and read its installed Soul and first-use skill, if specified. For Dr. EggBot, Samwise, Tinkabot and Benny, verify that the pstack paths referenced by the installed bot resolve. Portable copies use links pinned to a published revision.
- **Bot from a checkout.** Use the [template installer](bots.md#1-propose-the-bot) if the owner chose a local install.

If you need the registration script, use Deno 2.9 or later. Run the script from a separate pstack-orca checkout. Find the commit SHA in a pinned pstack-orca link in the copied Soul or a skill. Reuse a checkout at that SHA, or run the following in a temporary directory after replacing the placeholder. If the copy contains no pinned link, confirm the source revision with the publisher before registering missing entries.

```sh
git clone https://github.com/posaune0423/pstack-orca.git
cd pstack-orca
git switch --detach "<published commit SHA>"
```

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
2. For missing entries, preview the template’s commands. Substitute the actual template folder name, bot name and owner’s timezone. Omit `--timezone` for event-only templates. For Benny, pass both named `--choose` values from its guide with the agreed Slack channel.

   ```sh
   deno run -A scripts/pstack.ts automations --template <template> --bot "<bot name>" --timezone "<IANA zone>"
   ```
3. Inspect `commands` and `needsChoice` in the preview. If all planned entries are missing, repeat the command with `--apply --receipt "<bot-home>/.pstack-orca/automations.jsonl"`. Reuse that receipt on retries. If only some entries are missing, use the preview’s `connectorCheck` to verify availability and connection for any event trigger, then execute only the missing create commands from the preview, including `--disabled`. The receipt tracks script-created entries and cannot recognize imported copies by itself.
4. Read back each ID, trigger, destination, enabled state and timezone with `orca automations show <id> --json`. Summarize what is ready and any missing owner choices. Enable specific automations only when the owner requests it. Orca’s version-matched command reference is available with `orca skills get orca-cli --reference automations`.
