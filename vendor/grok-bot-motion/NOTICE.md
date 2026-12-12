# Grok bot avatar motion

This folder holds the animated avatar that grok.com draws for a bot on its marketplace pages, so the Orca panel can show each Grok bot as Grok shows it.

**The contents are xAI's work.** They are not covered by this package's MIT license, and this package claims no rights to them. The maintainer chose to include them with this attribution. If xAI or the rights holder asks, remove this folder; the panel then shows bots without avatars.

| File | What it is | How it is made |
| --- | --- | --- |
| `modules.js` | grok.com's Turbopack module factories for the avatar (module 708982 and what it imports, without React), verbatim | `deno task sync-grok-bot-motion` records them from a public marketplace page |
| `motion.css` | The stylesheet rules grok.com applies to the avatar, verbatim | The same script |
| `palettes.json` | The colours and the state sequence the marketplace pages give each avatar colour | The same script, from the public pages it names |
| `lock.json` | The page, the time of copying, each factory's chunk URL and SHA-256 | The same script; `tests/orca_plugin_test.ts` checks `modules.js` against it |
| `port.js` | The parts that were React, ported to plain DOM: a loader for the factories, MotionMark's controller, and LazyGrokBot's sequencing | By hand, keeping the original code and naming each original module |

`deno task verify-grok-bot-motion` runs grok.com's own MotionMark component next to `port.js` on a fixed clock and checks that both draw the same SVG in every frame, for every shape the bots use. With `--live` it mounts the whole port next to the avatar on a live grok.com page and compares them through two sequences.
