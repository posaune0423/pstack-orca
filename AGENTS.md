# pstack-orca development

## What to edit

- Edit the sources in the [build map](docs/CONTRIBUTING.md#what-the-build-does) for generated files under `skills/`, `agents/`, `bots/`, and `docs/guide/`. Register hand-written exceptions in `HAND_WRITTEN` in [scripts/build.ts](scripts/build.ts) and include the runtime adapter line in hand-written skills. [Review upstream changes before updating the pins](docs/CONTRIBUTING.md#taking-in-upstream).
- Edit `scripts/host-terms.json` or `scripts/lauren-bots.json` for host wording and bots. Preserve upstream engineering rules, check mappings against actual tool schemas, and describe bots by their Orca tasks. Report only observed model availability, installs, and live tests.
- Use `scripts/sync_upstream.ts` for Git sources and `scripts/sync_grok_bots.ts` for published recipes. Keep originals, locks, and provenance in `vendor/`. Preserve licensing and attribution.
- Edit package metadata in `.claude-plugin/plugin.json`. Put docs in `docs/` and match the Japanese README's sections to the English README. Edit [scripts/readme_tables.ts](scripts/readme_tables.ts) or its inputs for tables inside `generated` markers.

## Regenerate and verify

```sh
deno task fmt
deno task build
deno task lint
deno task check
deno task test
```

Use temporary project and bot folders for install tests. Orca manages its [bot-home instructions](docs/harness/orca-bot-layout.md#files-orca-owns-and-rewrites). Leave global skills, real bots, schedules, and paid sessions alone. Get separate authorization to read chats, send messages, start workers, or enable schedules.
