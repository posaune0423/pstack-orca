# pstack-orca development

[CLAUDE.md](CLAUDE.md) imports this hand-written repository guide. Orca manages the [instructions in each bot home](docs/harness/orca-bot-layout.md#files-orca-owns-and-rewrites).

## What to edit

- **Generated files.** For `skills/`, `agents/`, `bots/` and `docs/guide/`, edit the input in the [build map](docs/CONTRIBUTING.md#what-the-build-does).
- **Hand-written exceptions.** Register paths in `HAND_WRITTEN` in [scripts/build.ts](scripts/build.ts). Include the runtime adapter line in hand-written skills. When upstream changes, [review the affected files before updating their pins](docs/CONTRIBUTING.md#taking-in-upstream).
- **Host wording and bots.** Edit `scripts/host-terms.json` or `scripts/lauren-bots.json`. Preserve upstream engineering rules. Match host mappings to actual tool schemas and describe bots by their Orca tasks. Report only observed model availability, installs and live tests.
- **Upstream sources.** Keep originals, locks and provenance in `vendor/`. Use `scripts/sync_upstream.ts` for Git sources and `scripts/sync_grok_bots.ts` for published recipes. Preserve licensing and attribution.
- **Manifests and docs.** Edit package metadata in `.claude-plugin/plugin.json`. Put docs in `docs/` and match the Japanese README's sections to the English README. For tables inside `generated` markers, edit [scripts/readme_tables.ts](scripts/readme_tables.ts) or its inputs.

## Regenerate and verify

```sh
deno task fmt
deno task build
deno task lint
deno task check
deno task test
```

Use temporary project and bot folders for install tests. Leave global skills, real bots, schedules and paid sessions alone. Reading chats, sending messages, starting workers or enabling schedules requires separate authorization.
