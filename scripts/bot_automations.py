"""`pstack.py automations`: turn a template's automations into `orca automations create` commands, disabled.

Without --apply it only prints the plan. With --apply it asks Orca whether each event exists and the bot has the
connector, creates what is not in the receipt yet, and appends each created id to the receipt.
"""

import json
from pathlib import Path
import re
import shlex
import subprocess
from zoneinfo import ZoneInfo

from package import BotTemplate

PLACEHOLDER = re.compile(r"<[^<>\s]+>")
THREAD_SOURCES = {"slack", "github", "linear"}
# The service `orca bot connectors --offer` takes for a source of events.
OFFER = {"gmail": "google", "calendar": "google"}
# Earlier releases recorded their display titles as the only identity in receipts.
PUBLISHED_NAMES = {
    "dr-eggbot": {"Transcript healthcheck": "transcript-healthcheck", "Automation healthcheck": "routine-healthcheck"},
    "loom": {"Loom inbox": "Email inbox wake"},
    "porshe": {"Weekday collectibles scan": "Inbox money scan"},
    "stank": {"Evening shower reminder": "Shower reminder"},
}


def owner_choices(pairs):
    """--choose "<automation name>=trigger:<cron>" or "...=on:<source>.<event> [filters]" -> {name: (kind, value)}."""
    choices = {}
    for pair in pairs or []:
        name, separator, rule = pair.partition("=")
        kind, colon, value = rule.partition(":")
        if not separator or not colon or kind not in {"trigger", "on"} or not value.strip():
            raise ValueError(f"--choose takes '<automation name>=trigger:<cron>' or '<automation name>=on:<source>.<event> ...', not {pair!r}")
        if name.strip() in choices:
            raise ValueError(f"--choose names {name.strip()!r} twice")
        choices[name.strip()] = (kind, value.strip())
    return choices


def automations(args):
    template = BotTemplate.load(args.template)
    choices = owner_choices(args.choose)
    unknown = sorted(set(choices) - {automation.name for automation in template.automations if automation.owner_chooses is not None})
    if unknown:
        raise ValueError("--choose names an automation this template does not leave to the owner: " + ", ".join(unknown))
    plan, undecided, sources = [], [], set()
    for automation in template.automations:
        name = automation.name
        start = choices.get(name) or automation.start
        if start is None:
            # What starts it is the owner's decision; nothing is guessed and nothing is created for it.
            undecided.append({"name": name, "ownerChooses": automation.owner_chooses, "suggest": list(automation.suggest)})
            continue
        kind, value = start
        command = ["orca", "automations", "create", "--bot", args.bot, "--name", name]
        if kind == "trigger":
            if not args.timezone:
                raise ValueError(f"Automation {name!r} runs on a schedule. Provide an explicit IANA timezone with --timezone")
            ZoneInfo(args.timezone)
            command += ["--trigger", value, "--timezone", args.timezone]
        else:
            placeholders = [token for token in PLACEHOLDER.findall(" ".join(automation.suggest)) if token in value]
            if placeholders:
                raise ValueError(f"Automation {name!r}: replace {placeholders[0]} in {value!r} with a real place")
            source = value.split(".", 1)[0]
            sources.add(source)
            command += ["--on", value]
            # Orca answers in the event's thread only for a Slack, GitHub or Linear event.
            if automation.results_to and (automation.results_to != "thread" or source in THREAD_SOURCES):
                command += ["--results-to", automation.results_to]
        prompt = (template.folder / automation.prompt).read_text()
        plan.append(command + ["--prompt", prompt, "--disabled", "--json"])
    check = ["orca", "automations", "trigger-options", "--bot", args.bot, "--json"] if sources else None
    done = []
    if args.apply:
        if not args.receipt:
            raise ValueError("--apply needs --receipt to record automation IDs and prevent duplicates")
        receipt = Path(args.receipt)
        try:
            done = [json.loads(line)["name"] for line in receipt.read_text().splitlines() if line.strip()] if receipt.exists() else []
        except (ValueError, KeyError, TypeError):
            raise ValueError(f"Receipt {receipt} has a line that is not an automation record. Fix or move the file; nothing was created.")
        aliases = PUBLISHED_NAMES.get(template.id, {})
        registered = {aliases.get(name, name) for name in done}
        todo = [command for command in plan if command[command.index("--name") + 1] not in registered]
        if check and any("--on" in command for command in todo):
            # An event reaches a bot only through a connector its owner set up, so ask Orca before creating the rule.
            options = json.loads(subprocess.run(check, check=True, capture_output=True, text=True).stdout)["result"]
            for command in todo:
                if "--on" not in command:
                    continue
                source, _, event = command[command.index("--on") + 1].split()[0].partition(".")
                if event not in options.get("events", {}).get(source, []):
                    raise ValueError(f"Orca has no event {source}.{event}. Run: {shlex.join(check[:-1])}")
                if source not in options.get("connected", []):
                    raise ValueError(f"The bot has no {source} connector yet. From the bot's chat run `orca bot connectors --offer {OFFER.get(source, source)}`, let the owner connect it, then run this again.")
        receipt.parent.mkdir(parents=True, exist_ok=True)
        with receipt.open("a") as handle:
            for command in todo:
                reply = subprocess.run(command, check=True, capture_output=True, text=True)
                handle.write(json.dumps({"name": command[command.index("--name") + 1], "response": json.loads(reply.stdout)}) + "\n")
                handle.flush()
    return {"dryRun": not args.apply, "commands": plan, "needsChoice": undecided, "connectorCheck": check, "alreadyRegistered": done}
