Cron 44 8 * * 1-5 (weekdays 8:44 local). Scans recent bot transcripts for user friction; proposes skills/bots/routines; stays quiet when nothing is worth proposing.

Schedule: 44 8 * * 1-5 (weekdays 8:44 in the user's local timezone).

Run `skills/transcript-healthcheck/SKILL.md`. Window: since the last successful run, or the last 24h if unknown. Fan out parallel miners across the authorized bots' transcripts (skip worker-only chats). Report friction and proposals (skill | bot | routine) to the user. Stay quiet when there is nothing worth proposing — do not send filler like "(no change.)". Do not create skills, bots, or routines from the report alone; wait for the user to pick.

If this routine is missing after template import, register it disabled with `orca automations create` and the owner's timezone, name transcript-healthcheck, schedule 44 8 * * 1-5.

Fires on:
- cron `44 8 * * 1-5`

Ask the importing user for:
- Timezone
