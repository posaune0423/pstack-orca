# pstack-orca development

Keep `vendor/pstack/` byte-for-byte identical to `vendor/upstream.lock.json` and `vendor/lauren/` identical to `vendor/collections.lock.json`. Change portable adapters, the hand-written input in `authored/`, scripts and package metadata, then run `python3 scripts/build.py`. Do not hand-edit generated `skills/`, `agents/`, `benny/`, `bots/`. Keep the top level to what a host or GitHub reads from there; documents go in `docs/`. The original license and attribution must remain.

Keep platform-independent engineering rules unchanged. Add only the host-specific mappings required by real tool schemas. Never invent a model, tool, successful installation or live test. Describe bots and skills by their Orca tasks and usage; keep migration history out of runtime instructions and descriptions. A template is not permission to read chats, send messages, start workers or enable schedules.

Verify with `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py --check`. Use temporary project/bot folders for install tests. Do not install into a user's global skills, modify a real bot, activate an automation or start a paid model session merely to test this repo.
