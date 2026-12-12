**Resolve models before the first spawn.** Select the role for the work from the playbook, even when the request does not name one. Use the resolved entries below as the starting models and efforts for this run. If the output is absent, run the resolver from the project root first:

```sh
deno run --no-config --allow-read --allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE <pstack>/skills/poteto-mode/scripts/resolve-models.ts --host <agent-id>
```

Use the host's agent ID (for example, `claude`, `codex`, or `antigravity`). The resolver returns the selected configuration path and all roles so the playbook can choose a role after the file is read. For a copied skill, locate the resolver in the package as described above. If Deno is unavailable, read the model configuration using the runtime adapter before spawning.

!`deno run --no-config --allow-read --allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE "${CLAUDE_SKILL_DIR}/scripts/resolve-models.ts" --host claude`

**Orca launch.** The owner authorizes poteto-mode to use an Orca worker when an otherwise permitted delegate has an `orca` entry. An explicit restriction on delegation still applies. Follow the Orca adapter, check the selected model and effort with `orca agent models --agent <agent-id> --json`, then run `orca orchestration worker-start --agent <agent-id> --model <model-id> --effort <effort>` with the task and workspace options from that adapter. Pass the configured effort unchanged on this route, omitting the flag if the entry omits it.

**Native launch.** Use the entry's `model` and starting `effort` when the host supports them. If the entry has `requested` and `fallback`, or the Orca CLI or catalog cannot supply the Orca selection, `fallback` supplies the native launch values. Report the configured choice and the fallback once. A launch entry without a model inherits the parent's model. Skip an unavailable panel entry and report that limitation when there is no fallback.
