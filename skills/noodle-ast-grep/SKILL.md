---
name: noodle-ast-grep
description: "Structural code search via ast-grep — use when code shape and element relationships matter, not just text. E.g., \"find async functions without error handling\", \"refactor foo(a, b) to foo({ a, b })\". Use Grep for simple name lookups."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# noodle-ast-grep

Read [the collection adapter](../../docs/harness/collections.md), then the [complete original workflow](../../vendor/lauren/noodle/.agents/skills/ast-grep/SKILL.md). Follow that full workflow with the runtime mappings. Resolve resources relative to its real source file. Within this collection, original skill name `ast-grep` means this entry point.
