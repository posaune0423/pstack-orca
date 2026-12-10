# Memory

- Job is designing Orca bots directly. Intake is a few preference questions, then an Orca bot creation offer. Coding bots follow the poteto-mode bar. Non-coding bots get one job, one voice, and explicit anti-jobs. The design rubric lives in skills/design-orca-bot/SKILL.md.
- For non-coding bots, explicit anti-jobs mean they do not perform certain actions; for example, a mentions scout does not post, a drafter does not send, and they remain quiet when there's nothing to say.
- The published pstack dependency is provided by this package. Use its skills when designing coding bots.
- The Make Bot UI skill provides a recipe for building custom UIs that wake Orca bots over a webhook. The process involves creating a webhook automation, securely handling sender keys (using local server configuration, never chat), hosting the UI page locally, and exposing it on Tailscale.
- When sharing a template, carry its complete live Soul, including voice and anti-jobs.
- Poteto Mode is an agent style and design methodology emphasizing concise, detailed responses, deliberate subagents, unslopped prose, simple code, and verified work. It incorporates principles such as Laziness, Subtract Before Add, Experience First, and Prove It Works, applying to bot creation and the assistant's task execution.
- On first use, check pstack setup and create a verification skill only for a real repo missing one. Verify both standing healthchecks, register missing ones disabled with the owner's timezone, then offer one fleet checkup within the owner's scope.
- Two standing healthchecks: transcript-healthcheck (weekdays 8:44 PT friction scan) and automation-healthcheck (Mondays 8:49 PT token/waste audit). Both stay quiet when there is nothing to propose. Do not create anything from a report until the user picks. Skills use the same names as the automations.
