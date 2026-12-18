# Devin CLI

Devin discovers skills managed with `devin skills`. It also exposes its own account model catalog via `devin models` and headless execution via `devin --model <UID> -p "<prompt>"`.

The skills are worded for Claude Code. On Devin CLI:

| In a skill | Devin CLI |
| --- | --- |
| "subagent" | A bounded local delegation or Orca worker when authorized. With none, work in sequence and say so. |
| `poteto-agent`, `comment-sicko` | Include the agent file content in the delegate's prompt |
| The question tool | Ask in text when no structured question tool is exposed |
| A role value such as `opus xhigh` | Map to a confirmed UID from `devin models` (or `/model` in an interactive session); otherwise inherit the current model |

## Orca worker dispatch

Orca currently reports `capability_unsupported` for `orca agent models --agent devin --json` ("Agent devin does not support --model at launch"). Because Orca cannot pass `--model` when launching a `devin` worker:

- Configure a `devin` role in `.pstack/models.json` or `~/.config/pstack-orca/models.json` with `--agent devin --agent-default`, which stores `{ "agent": "devin" }` without `model` or `effort`.
- When running `resolve-models.ts` manually inside Devin, pass `--host devin`.
- When launching `devin` through Orca, omit `--model` and `--effort`; the worker runs on whatever default model is active in Devin.
- Do not enable `dangerous` or `autonomous` permission modes without explicit user approval. A multi-vendor panel needs Orca workers.
