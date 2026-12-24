# Devin CLI

Use the [shared project skills install](../../README.md#shared-project-skills) to put the skills in `.agents/skills/`. Devin discovers that directory in the project. Run `devin skills list` from the project to check discovery. See the [Devin skill locations](https://docs.devin.ai/cli/extensibility/skills/overview#where-skills-live).

When running the pstack model resolver manually in Devin, pass `--host devin`. For Orca launches, follow the [Orca worker dispatch rules](runtime.md#orca-worker-dispatch).

The skills are worded for Claude Code. On Devin CLI:

| In a skill | Devin CLI |
| --- | --- |
| "subagent" | An exposed, authorized subagent or Orca worker. With none, work in sequence and say so. |
| `poteto-agent`, `comment-sicko` | Include the agent file content in the delegate's prompt |
| The question tool | Ask in text when no structured question tool is exposed |
| A role value such as `opus xhigh` | For an explicit Devin model, confirm its UID with `devin models list`. Follow the runtime adapter when a selection is unavailable. |

Do not enable `dangerous` (also called `bypass` or `yolo`) or `autonomous` permission modes without explicit user approval.
