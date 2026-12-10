# Supplemental Lauren collections

Read the shared runtime adapter first. `deno run -A <pstack>/scripts/pstack.ts list --kind collections` prints the map from public activation names to complete original files and their pinned sources. These are retained workflows, not shortened replacements. Wrapper names avoid replacing pstack's existing `how`, `reflect`, `review`, `plan` and other skills.

| Collection | Public names | Full source | Runtime |
| --- | --- | --- | --- |
| Standalone How | `how-standalone` | `vendor/lauren/how/skills/how/` | Native exploration; multiple providers need authorized Orca workers |
| Brainmaxxing | `brainmaxxing-<name>` | `vendor/lauren/brainmaxxing/.agents/skills/` | A project-local `brain/` vault; hooks are retained sources, never auto-enabled |
| Noodle | `noodle-<name>` | `vendor/lauren/noodle/.agents/skills/` | Some workflows require Noodle's runtime/config; see below |
| Noodle runtime authoring | `noodle-runtime-skill-creator` | `vendor/lauren/noodle/skills/skill-creator/` | Authoring resources for Noodle's runtime |
| Noodle examples | `noodle-example-<example>-<name>` | `vendor/lauren/noodle/examples/` | Example-project scope only; do not deploy their sample orders/config automatically |

Within a collection, an original `Skill(brain)` or sibling-skill instruction means the corresponding namespaced wrapper in that same collection. Select the mapping with the closest source directory when an example repeats a production skill name. File references remain relative to the complete original source, not the wrapper. Do not resolve `reflect` to pstack's different workflow merely because its name matches.

Original project-root resource paths such as `.agents/skills/meditate/scripts/snapshot.sh` refer to the retained source skill directory for the current collection, not to an unprefixed skill in the installed project. Resolve that directory through the `sourcePath` in `pstack.ts list --kind collections`. Project-owned `brain/`, code, configuration and current transcripts remain in the target project; they are not redirected into the package.

## Brainmaxxing

The six original workflows and starter vault, hooks, settings examples and documentation are preserved. `deno run -A <pstack>/scripts/pstack.ts init-brain --project /absolute/project` previews the vault copy; `--apply` copies only missing files and refuses conflicting content. Existing project instructions, memory and hooks are not replaced. Hook installation is separate, explicit work and must use the actual host's supported mechanism.

Use the current conversation for reflect. For ruminate/meditate, read only the user-authorized workspace transcript scope. Claude transcript paths in the original text are host-specific and are mapped through the runtime adapter. A missing history API is reported as a coverage limit, not worked around by scanning other projects.

For meditate's two snapshot commands, use the portable helper instead of the original shell snippet. The original `find -type f` skips linked skill directories. The helper follows this package's installed links, includes the complete source behind namespaced wrappers, avoids loops and reports out-of-scope links it skipped:

```sh
deno run -A <pstack>/scripts/snapshot.ts /absolute/project/brain /tmp/brain-snapshot.md
deno run -A <pstack>/scripts/snapshot.ts /absolute/project/.agents/skills /tmp/skills-snapshot.md
```

For another host, select that project's actual `.claude/skills`, `.cursor/skills` or `.gemini/skills` directory. Do not snapshot a user's global skill/history tree by default. A missing or empty input must be reported as a coverage limit.

## Noodle

These are skills distributed in Lauren Tan's Noodle repository. Some were bundled from third parties; their notices and adjacent licenses are retained. Repository ownership is not a claim that Lauren authored every bundled dependency. See the per-file source lock and original notices.

Noodle-specific `.noodle.toml`, orders, scheduling and execution contracts remain Noodle contracts. This package does not include Noodle's compiled runtime. Do not pretend a `noodle` command exists. For an Orca-native task, first determine whether the installed `orca-cli` and `orchestration` guides cover the required operation. Map workspace isolation to Orca worktrees, supported scheduled wakes to Orca automations, and supervised worker lifecycle to Orca orchestration. Persist and report real Orca IDs; do not write fictional Noodle session/order results.

If a task requires Noodle's actual scheduler, resolver or generated skill API, report that dependency and install/use Noodle only when authorized. A skill link alone does not reproduce that runtime. General code/review/commit/design workflows can run with the actual host's native tools and the same verification requirements. Example skills are invoked only for their matching example project.

## Source changes

`vendor/lauren/` retains exact source bytes, including applicable MIT and bundled third-party licenses. There is no second copy. Each namespaced wrapper starts with the runtime adapter line and links to the original file in `vendor/lauren/`. An original opened directly, not through its wrapper, does not carry that line; enter through the wrapper named by `pstack.ts list --kind collections`. No hook, scheduler, global rule or connector is activated by the build or skill installation.

## Running collection helpers

Use `deno run -A <pstack>/scripts/collections/<entry>` with the arguments in the original workflow. The original filenames in the pinned instructions map to these entry points.

| Workflow | Original helper | Deno entry |
| --- | --- | --- |
| Brainmaxxing ruminate | extract-conversations | `brainmaxxing_extract.ts` |
| Noodle ruminate | extract-conversations | `extract_conversations.ts` |
| Noodle skill-creator | init_skill, quick_validate, package_skill | `init_skill.ts`, `quick_validate.ts`, `package_authored_skill.ts` |
| Noodle runtime skill-creator | quick_validate, package_skill | `quick_validate.ts`, `package_skill.ts` |
| Noodle runtime skill-creator | aggregate_benchmark, generate_review, generate_report | `aggregate_benchmark.ts`, `generate_review.ts`, `generate_report.ts` |
| Noodle runtime skill-creator | run_eval, improve_description, run_loop | `run_eval.ts`, `improve_description.ts`, `run_loop.ts` |

The two ruminate commands take explicit input folders. Use only transcript folders authorized for the current task. The evaluation loop uses the owner's Claude CLI and Anthropic API when invoked. The review viewer serves on loopback or writes a standalone file with `--static`.
