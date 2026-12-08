# Validation record

Verified locally on 2026-12-08. No real bot, automation, global skill installation or paid model session was created during verification.

| Check | Result |
| --- | --- |
| Public upstream source | 831 source files/links match pinned Git blob SHAs across pstack, How, Brainmaxxing and Noodle; notices retained |
| Deterministic build | `python3 scripts/build.py --check` verifies 950 generated files |
| Behavioral tests | `python3 -m unittest discover -s tests -v`: 28 tests pass |
| Native Claude Code validator | `claude plugin validate .claude-plugin/plugin.json`: passes, recognizes 130 skills and 2 agents |
| Four discovery directories | Temporary projects resolve 130 skills each to the same real source; reinstall creates no new links |
| Bot installation | Temporary existing/new bot folders verify SOUL backup, memory preservation/initialization and untouched runtime-owned files |
| Schedule planning | Explicit timezone, disabled schedules, persisted creation receipts and duplicate refusal verified with subprocess fixtures |
| Recipe conversion | Exact original JSON bytes and original content retained; malformed inputs/colliding slugs refused before output |
| Independent local usage pass | Disposable four-host installation, fixture multi-provider panel and bot installation completed; misleading dry-run fields found there were corrected and covered by tests |
| Expanded collections | All 43 supplemental source skills retain full original bodies and have unique wrappers; original bundled license files retained |
| Bot catalog | All 15 templates refer to existing skills; schedules remain paused; unspecified event/cadence is refused rather than guessed |
| Brain vault | Explicit initialization is idempotent, refuses conflicting content, and does not install hooks or replace project instructions |
| Brain snapshots | Portable helper reads installed skill links and their complete originals, avoids symlink loops and skips links outside the selected/package scope |

The Claude plugin-directory listing check also emits an optional missing-icon warning. It does not fail manifest validation.

`git diff --check` reports whitespace already present in the preserved upstream README and automate-me skill. Those bytes remain unchanged intentionally. Newly authored files pass the whitespace check with those source paths excluded, and upstream hashes/generated output checks cover them separately.

## Not established by these checks

- Gemini CLI was not installed on the implementation host. Its extension/discovery format is based on the official Gemini documentation, but live Gemini loading and model execution were not run.
- The session could read the installed Orca CLI help, but connecting to the running Orca runtime returned `runtime_access_denied` / `EPERM`. Live Bot creation, schedule registration and cross-provider workers were not exercised.
- Cursor and Codex discovery paths were checked through temporary installs; a paid live task in each CLI was not run.
- A fixture model catalog tests configuration validation only. It is not evidence that those fixture models exist.
- Dr. Eggbot's original recipe was not obtained. The included Orca counterpart is explicitly independent; it is not a fidelity-verified export.
- The GitHub destination exists with verified owner write access. Publication status and the verified remote commit are reported separately at delivery.
- Normal `ghq get` to `/Users/asumayamada/ghq/...` failed with a filesystem permission error. Repeating with a task-local GHQ_ROOT reached Git but failed DNS resolution. Neither attempt is reported as a successful remote clone. The GitHub connector remains available for publishing Git objects and verifying the final remote tree.
