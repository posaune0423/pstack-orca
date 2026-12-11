---
name: noodle-runtime-skill-creator
description: "Create new skills, modify and improve existing skills, and measure skill performance. Use when users want to create a skill from scratch, update or optimize an existing skill, run evals to test a skill, benchmark skill performance with variance analysis, or optimize a skill's description for better triggering accuracy."
disable-model-invocation: true
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

# noodle-runtime-skill-creator

Read [the collection adapter](../../docs/harness/collections.md), then the [complete original workflow](../../vendor/lauren/noodle/skills/skill-creator/SKILL.md). Follow that full workflow with the runtime mappings. Resolve resources relative to its real source file. Within this collection, original skill name `skill-creator` means this entry point.
