# Attribution and provenance

The upstream pstack code, agent definitions, workflows, principles and Benny automation sources were authored by **Lauren Tan (poteto)** and are distributed under her MIT license. See [LICENSE](LICENSE).

- Source: https://github.com/cursor/plugins/tree/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack
- Upstream version: **0.15.51**
- Commit: `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`
- Snapshot: `vendor/pstack/`; every included file is verified against its upstream Git blob SHA in `upstream.lock.json`.
- The upstream brand image `assets/logo.png` is omitted. Plugin metadata for this distribution does not reference it.

Orca bot templates, host integration, packaging and build/install tools are by Asuma Yamada, under MIT.

The additional pinned How, Brainmaxxing and Noodle collections come from Lauren Tan's public repositories under their included licenses. Their 189 source files/links are preserved in `vendor/lauren/` and verified by `collections.lock.json`. Some Noodle skills are bundled third-party dependencies; their adjacent license notices are retained, and repository ownership is not presented as original authorship of every such file. Namespaced wrappers load the full originals without overwriting pstack's same-name workflows.

Bot references and author attribution are recorded in each template manifest and [catalog/research.json](catalog/research.json). Foreman's attribution remains provisional. Benny includes Lauren Tan's MIT-licensed automation workflows.

Generated entry points load the runtime guide. The two agent frontmatters omit Cursor-only fixed model/background fields. `patches.json` records scoped transcript handling and Orca webhook instructions. Other upstream resources remain byte-for-byte copies. The build is deterministic and `python3 scripts/build.py --check` detects drift.
