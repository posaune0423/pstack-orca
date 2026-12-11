---
name: noodle-oops
description: "Infrastructure fix for broken builds, failed tests, stale state, and environment drift. Covers both user-project and Noodle-internal failures. Triggers when builds break, tests fail, state is stale, or environment drifts. Use on 'oops', 'fix the build', 'tests are failing', 'something broke', 'broken build'."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# noodle-oops

Read [the collection adapter](../../docs/harness/collections.md), then the [complete original workflow](../../vendor/lauren/noodle/.agents/skills/oops/SKILL.md). Follow that full workflow with the runtime mappings. Resolve resources relative to its real source file. Within this collection, original skill name `oops` means this entry point.
