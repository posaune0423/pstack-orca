**Resolve models before the first spawn.** Select the role for the work from the playbook, even when the request does not name one. Use the resolved entries below as the starting models and efforts for this run. If preloading fails or produces no routes, run the resolver manually with the project root:

```sh
deno run --no-config --allow-read --allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE "<skill-directory>/scripts/resolve-models.ts" --host <agent-id> --project "<project-root>"
```

Use the directory containing this skill and the host's agent ID (for example, `claude`, `codex`, or `antigravity`). Claude Code's automatic preload requires Deno on the path. The resolver returns the selected configuration path and all roles so the playbook can choose a role after the file is read. If the resolver is unavailable or still fails, read the model configuration using the runtime adapter before spawning.

!`deno run --no-config --allow-read --allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE "${CLAUDE_SKILL_DIR}/scripts/resolve-models.ts" --host claude --project "${CLAUDE_PROJECT_DIR}" --preload`

**Orca launch.** The owner authorizes poteto-mode to use an Orca worker when an otherwise permitted delegate has an `orca` entry. An explicit restriction on delegation still applies. Follow the Orca adapter, check the selected model and effort with `orca agent models --agent <agent-id> --json`, then run `orca orchestration worker-start --agent <agent-id> --model <model-id> --effort <effort>` with the task and workspace options from that adapter. Pass the configured effort unchanged on this route, omitting the flag if the entry omits it. When the entry omits `model` (for an agent whose `orca agent models` reports `capability_unsupported`, such as `devin`), omit both `--model` and `--effort` so Orca launches that agent on its own default model.

**Native launch.** Use the entry's `model` and starting `effort` when the host supports them. If the entry has `requested` and `fallback`, or the Orca CLI or catalog cannot supply the Orca selection, `fallback` supplies the native launch values. Report the configured choice and the fallback once. A launch entry without a model inherits the parent's model. Skip an unavailable panel entry and report that limitation when there is no fallback.
