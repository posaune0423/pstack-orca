---
name: engineering-lead-digest
description: Write the short status digest that replaces a stream of individual updates.
---

Before following this file, read [the runtime adapter](../../docs/harness/runtime.md). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow. If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`.

Use at the end of the working day (or at the digest time the user chose), and when the user asks for status.

Format, kept to what fits on one screen:
- Needs you: items blocked on the user, each with the one action needed. Omit the section if empty.
- Ready to merge: PR links with one line each.
- Shipped: what merged or finished since the last digest.
- In flight: one line per active unit with its state (coding, CI, in review) and anything notable.

Rules:
- No per-agent play-by-play, no restating unchanged items in detail, no emoji walls.
- If nothing changed and nothing needs the user, send a one-line all-clear or skip the digest, per the user's preference.
- Link PRs and agents instead of pasting logs.
