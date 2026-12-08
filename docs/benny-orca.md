# Benny on Orca

The original [Benny source](../automations/benny/README.md), including its triage and reproduction rubrics, is preserved from pstack 0.15.51. Its Cursor setup steps need these Orca mappings; read the runtime and Orca adapters before running them.

1. Select the repository, source channels, issue tracker, triage destination, agent/model and existing-fix policy. Keep credentials outside the repo. Preserve the original rule that source-channel responses stay in the triggering thread.
2. Store project-owned setup under `.pstack/benny/`. Keep the upstream configuration's field meanings; map its deployment paths explicitly. Do not enable `.cursor/settings.json` for Claude, Codex or Gemini.
3. Run `orca skills get orca-cli --reference references/automations.md` and inspect `orca automations trigger-options` for the target bot. Configure supported Slack/issue events for triage. Use the installed orchestration guide for reproduction workers and their isolated target worktrees. Without supported source events, offer an explicit bounded polling schedule; do not silently poll.
4. Use the upstream triage and reproduce-automation prompt templates, with absolute paths to this package's adapted skills and references. Their bootstrap resolves the active host. Reproduction uses the project verification entry point and preserves the original draft-only fix policy.
5. Register new automations disabled, with the selected timezone where relevant. Read the saved settings back, then exercise a harmless sample when authorized. Enable only after the owner has chosen its scope and activation.

Orca can orchestrate a Claude triager, Codex reproducer and Gemini reviewer if all three agents are installed and the owner authorizes that arrangement. Native single-provider subagents are not a substitute for a three-provider check. Existing bots, project policies and connector restrictions remain authoritative.
