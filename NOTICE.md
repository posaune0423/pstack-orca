# Attribution and provenance

The upstream pstack code, agent definitions, workflows, principles and Benny automation sources were authored by **Lauren Tan (poteto)** and are distributed under her MIT license. See [LICENSE](LICENSE).

- Source: https://github.com/cursor/plugins/tree/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack
- Upstream version: **0.15.51**
- Commit: `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`
- Snapshot: `vendor/pstack/`; every included file is verified against its upstream Git blob SHA in `upstream.lock.json`.
- The upstream brand image `assets/logo.png` is omitted. Plugin metadata for this distribution does not reference it.

Orca/harness adapters, packaging, generation/install tools and the independently authored Dr. Eggbot counterpart are adaptations by Asuma Yamada, also under MIT. This is an unofficial port, not a Lauren Tan, Cursor, Anthropic, OpenAI, Google or Orca release.

Dr. Eggbot's public description is at https://grok.com/marketplace/bots/dr-eggbot-v2. The original installed bot's full recipe was not accessible from this session. Third-party converted exports were found, but are not included or presented as verified originals. `bots/dr-eggbot/` and the three new design/healthcheck skills are explicitly identified as independent implementations. An owner-supplied recipe can be preserved with the importer for subsequent review.

Generated entry points only add a runtime-adapter bootstrap. The two agent frontmatters also omit Cursor-only fixed model/background fields. Two exact replacements in `patches.json` make the worktree-audit script take an explicitly scoped transcript directory and avoid labeling missing chat evidence safe. Other upstream files remain byte-for-byte copies, including the original guides and executable resources. The build is deterministic and `python3 scripts/build.py --check` detects drift.
