# Validation record

Verified locally on 2026-12-08. No real bot, automation, global skill installation or paid model session was created during verification.

| Check | Result |
| --- | --- |
| Public upstream source | 642 files match the pinned Git blob SHAs; original MIT license retained |
| Deterministic build | `python3 scripts/build.py --check` verifies 639 generated files |
| Behavioral tests | `python3 -m unittest discover -s tests -v`: 18 tests pass |
| Native Claude Code validator | `claude plugin validate .claude-plugin/plugin.json`: passes, recognizes 63 skills and 2 agents |
| Four discovery directories | Temporary projects resolve 63 skills each to the same real source; reinstall creates no new links |
| Bot installation | Temporary existing/new bot folders verify SOUL backup, memory preservation/initialization and untouched runtime-owned files |
| Schedule planning | Explicit timezone, disabled schedules, persisted creation receipts and duplicate refusal verified with subprocess fixtures |
| Recipe conversion | Exact original JSON bytes and original content retained; malformed inputs/colliding slugs refused before output |
| Independent local usage pass | Disposable four-host installation, fixture multi-provider panel and bot installation completed; misleading dry-run fields found there were corrected and covered by tests |

The Claude plugin-directory listing check also emits an optional missing-icon warning. It does not fail manifest validation.

`git diff --check` reports whitespace already present in the preserved upstream README and automate-me skill. Those bytes remain unchanged intentionally. Newly authored files pass the whitespace check with those source paths excluded, and upstream hashes/generated output checks cover them separately.

## Not established by these checks

- Gemini CLI was not installed on the implementation host. Its extension/discovery format is based on the official Gemini documentation, but live Gemini loading and model execution were not run.
- The session could read the installed Orca CLI help, but connecting to the running Orca runtime returned `runtime_access_denied` / `EPERM`. Live Bot creation, schedule registration and cross-provider workers were not exercised.
- Cursor and Codex discovery paths were checked through temporary installs; a paid live task in each CLI was not run.
- A fixture model catalog tests configuration validation only. It is not evidence that those fixture models exist.
- Dr. Eggbot's original recipe was not obtained. The included Orca counterpart is explicitly independent; it is not a fidelity-verified export.
- The GitHub repository has not been created or pushed. The user requested local completion first after the repository-creation/tooling limitation was reported.
