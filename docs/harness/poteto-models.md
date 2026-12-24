**Resolve models before the first spawn.** Select the role for the work from the playbook, even when the request does not name one. Use the resolved entries below as the starting models and efforts for this run. If preloading fails or produces no routes, run the resolver manually with the project root:

```sh
deno run --no-config --allow-read --allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE "<skill-directory>/scripts/resolve-models.ts" --host <agent-id> --project "<project-root>"
```

Use the directory containing this skill and the host's agent ID (for example, `claude`, `codex`, or `antigravity`). Claude Code's automatic preload requires Deno on the path. The resolver returns the selected configuration path and all roles so the playbook can choose a role after the file is read. If the resolver is unavailable or still fails, read the model configuration using the runtime adapter before spawning.

!`deno run --no-config --allow-read --allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE "${CLAUDE_SKILL_DIR}/scripts/resolve-models.ts" --host claude --project "${CLAUDE_PROJECT_DIR}" --preload`

**Orca launch.** The owner authorizes poteto-mode to use an Orca worker when an otherwise permitted delegate has an `orca` entry. An explicit restriction on delegation still applies. Validate the entry using the runtime adapter's Orca worker dispatch rules. Then run `orca orchestration worker-start --agent <agent-id>` with the task and workspace options from the Orca adapter. For an entry with a model, pass `--model <model-id>` and pass the configured `--effort <effort>` unchanged when present.

**Native launch.** Use the entry's `model` and starting `effort` when the host supports them. Apply the runtime adapter's Orca worker dispatch rules to a configured agent-only selection. If the resolver supplies `requested` and `fallback`, use the native `fallback` and report it. A fallback without a model inherits the parent's model. Use the runtime adapter's fallback rules when a route is unavailable.
