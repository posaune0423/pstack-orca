---
name: setup-pstack
description: Configure which models pstack uses per role and at what reasoning budget. Detects the models this host or Orca can run and writes the pstack model configuration. Use for /setup-pstack, "configure pstack models", "pstack budget", or changing pstack's model choices.
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# Setup pstack

Write the pstack model configuration in `.pstack/models.json` for the project or in `~/.config/pstack-orca/models.json` for all projects. A project file replaces the user-wide file for role and budget selection. The resolver uses one file for all roles.

## Steps

### 1. Detect available models

In Orca, run `orca agent installed --json`, then `orca agent models --agent <returned-id> --json` for each agent. The model IDs are under `result.models[].id`. Offer an agent default only if the detection results satisfy the [Orca worker dispatch rules](../../docs/harness/runtime.md#orca-worker-dispatch). Outside Orca, use the `model` and `effort` values the host's subagent tool accepts. If you cannot detect any, ask the user which models they have. Never write a model you have not confirmed is available. The aliases `inherit-parent` and `auto` are always valid.

### 2. Load current state

Read `.pstack/models.json`, then `~/.config/pstack-orca/models.json`. Treat the `budget` and the role values in the first one that exists as the current choices. With neither file, every role starts at its default in [`model-defaults.json`](model-defaults.json), which the build writes from upstream's defaults in Claude Code's model names. Drop a role that step 5 does not list.

### 3. Budget, map, and confirm

**(a) Ask for a budget.** Use the host's question tool when it has one. Offer these three options with these exact labels, and name the current budget when the configuration records one.

- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

**(b) Apply it.** Each role has a target effort, which is its default's effort moved by the budget. `large` keeps it, `medium` lowers it one step, and `small` lowers it two steps, on the ladder `xhigh` > `high` > `medium` > `low`. A target at the bottom of the ladder stays there. `pstack.ts setup --budget` applies this to every role that is still at its default. A role the user set keeps its value, so for each of those ask whether its effort should move too, and if so set it again in step 5 with the target effort. If the detected model does not list that effort, use its highest listed effort at or below the target, else mark the role as needing a choice. Agent defaults, `inherit-parent`, and `auto` have no effort to adjust. No role runs above `xhigh`.

**(c) Show the roles and confirm.** Show every role with its value, marking any model not in the detected set as needing a choice. The defaults name Claude models; on a host that cannot run them, and with no Orca worker to run them, offer a detected model or `inherit-parent` for that role. Ask whether to accept as-is or change specific roles. Offer the detected models, eligible agent defaults, and the parent model aliases `inherit-parent` and `auto`. Each entry in a panel role is one seat, including aliases. `arena cross-judge pool` is also a list, but Arena runs one judge. It tries only entries with a known model vendor other than the parent's, in list order, so order it by preference. A panel with more than one vendor needs Orca workers; say so when the user picks one outside Orca.

### 4. Validate

Every real model written must be in the detected set, with an effort that model lists. `inherit-parent` and `auto` always pass. If a chosen model is not available, stop and ask again.

### 5. Write the configuration

Set `PSTACK_ROOT` to the absolute path to the package directory containing `skills/` and `scripts/`. Run these commands from the project root. Initialize project defaults with the chosen budget. This example uses `large`.

```sh
deno run -A "$PSTACK_ROOT/scripts/pstack.ts" setup --budget large
```

Changing the budget moves every role that is still at its default. A role set with `--role` is recorded under `chosen` in the file and is never moved by a budget.

One agent-only entry in a supported role in `~/.config/pstack-orca/models.json` lets any project's configuration route any role to that agent, subject to the [Orca worker dispatch rules](../../docs/harness/runtime.md#orca-worker-dispatch). For an eligible agent from step 1, save the user-wide entry first. If the project has its own file, save the same role and agent there as well. This example sets `bug-fix` to Devin.

```sh
deno run -A "$PSTACK_ROOT/scripts/pstack.ts" setup --role bug-fix --agent devin --agent-default --output ~/.config/pstack-orca/models.json
deno run -A "$PSTACK_ROOT/scripts/pstack.ts" setup --role bug-fix --agent devin --agent-default --output .pstack/models.json
```

For roles with an explicit model or the parent model, use these templates:

```sh
deno run -A "$PSTACK_ROOT/scripts/pstack.ts" setup --role '<role>' --agent <agent-id> --model <detected-id> --effort <effort> --catalog <catalog.json>
deno run -A "$PSTACK_ROOT/scripts/pstack.ts" setup --role '<role>' --inherit
```

`--catalog` is a JSON file that maps each agent ID to the models detected in step 1, as strings or as `{"id": "...", "efforts": ["..."]}` objects. The script refuses a model or an effort that is not in it. Add `--append` to add another entry to a panel role. Add `--output ~/.config/pstack-orca/models.json` for the user-wide file. The roles are `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb`, `judgment and prose`, `arena runners`, `arena cross-judge pool`, `swarm workers` and `interrogate reviewers`.

### 6. Confirm

Tell the user where the configuration was written and the effective value of each role. Every pstack skill reads it when it starts, so it applies from the next skill run. Re-running this skill updates it.

### 7. Offer a verification skill (optional)

Check whether the project has a way to drive the real app for proof (a `verify-*` skill, or an existing harness). If not, offer once: "want a project-local verification skill, so agents can drive the app the way a user does and prove changes work? I can generate one with /create-verification-skill." On yes, read and follow `<pstack>/skills/create-verification-skill/SKILL.md`. On no, move on without pushing.

### 8. Offer a formal verification skill (optional)

Check whether the project already has a formal verification skill (a project skill that runs a model checker, a proof, or another verifier against the code). If not, offer once: "want a formal verification skill, so agents can prove a key property of your code holds in every case in scope, not only the cases tests reach? I can generate one with /create-formal-verification-skill." On yes, read and follow `<pstack>/skills/create-formal-verification-skill/SKILL.md`. On no, move on without pushing.
