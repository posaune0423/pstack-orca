# Model choices and multiple providers

Run `setup-pstack` in your agent, or write the model configuration from the command line:

```sh
deno run -A scripts/pstack.ts setup --budget large --output /absolute/path/to/project/.pstack/models.json
```

A new configuration starts from upstream pstack's default per role, in Claude Code's model names (`opus xhigh` for code and judgment; `fable high`, `opus high` and the parent model for the review panels). The build reads those defaults from `vendor/` into `skills/setup-pstack/model-defaults.json`, so they follow upstream.

| Option | What it does |
| --- | --- |
| `--budget medium`, `--budget small` | Lowers every role that is still at its default by one or two effort steps. A role you set stays as you set it. |
| `--role '<role>' --agent <id> --model <id> [--effort <effort>] --catalog <file>` | Sets one role. The model and effort must be in the catalog: a JSON file that maps each agent ID to the models detected for it, as strings or as objects with `id` and `efforts`. |
| `--role '<role>' --agent <id> --agent-default --output ~/.config/pstack-orca/models.json` | Saves a user-wide agent-only selection. The [Orca worker dispatch rules](harness/runtime.md#orca-worker-dispatch) govern when it can use the agent's default model. |
| `--role '<role>' --inherit` | Runs that role on the parent chat's model. |
| `--append` | Adds the model to a panel role instead of replacing the panel. |
| `--output <file>` | Where to write. The default is `.pstack/models.json` in the current folder. |

The project's `.pstack/models.json` replaces the user-wide file for role and budget selection. The resolver uses one file for all roles.

One agent-only entry in a supported role in `~/.config/pstack-orca/models.json` lets any project's configuration route any role to that agent, subject to the [Orca worker dispatch rules](harness/runtime.md#orca-worker-dispatch). To use the agent default in a project with its own file, save the same role and agent there as well.

For example, set `PSTACK_ROOT` to the absolute path to the package and run these commands from the project root. Run the first command for user-wide permission. Run the second if the project has its own file.

```sh
deno run -A "$PSTACK_ROOT/scripts/pstack.ts" setup --role bug-fix --agent devin --agent-default --output ~/.config/pstack-orca/models.json
deno run -A "$PSTACK_ROOT/scripts/pstack.ts" setup --role bug-fix --agent devin --agent-default --output .pstack/models.json
```

In Orca, find agents with `orca agent installed --json` and their models with `orca agent models --agent <returned-id> --json`. A panel that spans providers runs as Orca workers. Native Claude, Codex or Gemini subagents stay limited to what their host can start. A provider that is missing is reported; it is never silently replaced by another vendor's model.

Read the [runtime adapter](harness/runtime.md) and the [Orca mappings](harness/orca.md). The skills do not make a tool or a preview feature appear that the host lacks, and the user's own permission and delegation rules always win.
