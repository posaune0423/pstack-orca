---
name: noodle-example-multi-skill-schedule
description: "Reads backlog and produces multi-stage work orders including test and deploy stages."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# noodle-example-multi-skill-schedule

Read [the collection adapter](../../docs/harness/collections.md), then the [complete original workflow](../../vendor/lauren/noodle/examples/multi-skill/.agents/skills/schedule/SKILL.md). Follow that full workflow with the runtime mappings. Resolve resources relative to its real source file. Within this collection, original skill name `schedule` means this entry point.
