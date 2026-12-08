"""`pstack.py setup`: write the per-role model configuration, starting from upstream's defaults."""

from pathlib import Path

import build
from package import ROOT, json_text, read_json

# The roles and their defaults come from upstream; the build writes them from vendor/ into build.MODEL_DEFAULTS.
try:
    DEFAULTS = read_json(ROOT / build.MODEL_DEFAULTS)
except OSError:
    # Only `setup` needs it; the other commands work before the first build.
    DEFAULTS = None
ROLES = tuple(DEFAULTS["roles"]) if DEFAULTS else ()
PANELS = set(DEFAULTS["panels"]) if DEFAULTS else set()
BUDGETS = {"large": 0, "medium": 1, "small": 2}


def default_roles(budget):
    """Upstream's default per role as this package's selections, with each effort lowered by the budget."""
    def selection(value):
        if value in {"inherit-parent", "auto"}:
            return value
        model, effort = value.split()
        lowered = build.EFFORTS[min(build.EFFORTS.index(effort) + BUDGETS[budget], len(build.EFFORTS) - 1)]
        return {"agent": DEFAULTS["agent"], "model": model, "effort": lowered}
    return {role: [selection(value) for value in values] if role in PANELS else selection(values[0]) for role, values in DEFAULTS["roles"].items()}


def setup(args):
    if DEFAULTS is None:
        raise ValueError(f"{build.MODEL_DEFAULTS} is missing. Run python3 scripts/build.py first.")
    output = Path(args.output).expanduser()
    config = read_json(output) if output.exists() else {"version": 1, "budget": "large", "roles": default_roles("large"), "chosen": []}
    if config.get("budget", "large") not in BUDGETS:
        raise ValueError(f"{output} has the budget {config['budget']!r}; it must be one of {', '.join(BUDGETS)}")
    # Roles the user set. A budget never moves them.
    chosen = set(config.get("chosen", []))
    if args.inherit and (not args.role or args.agent or args.model or args.effort):
        raise ValueError("--inherit goes with --role alone: it runs that role on the parent chat's model")
    if args.role:
        previous = config["roles"].get(args.role)
        if args.inherit:
            selection = "inherit-parent"
        else:
            if not args.agent or not args.model or not args.catalog:
                raise ValueError("An explicit role needs --agent, --model and --catalog with detected model IDs")
            catalog = read_json(args.catalog)
            if not isinstance(catalog, dict) or not isinstance(catalog.get(args.agent), list):
                raise ValueError("Catalog must map agent IDs to lists of detected model IDs")
            models = {item if isinstance(item, str) else item["id"]: item for item in catalog[args.agent]}
            if args.model not in models:
                raise ValueError(f"Model {args.model!r} was not detected for {args.agent}")
            selection = {"agent": args.agent, "model": args.model}
            if args.effort:
                detected = models[args.model]
                if not isinstance(detected, dict) or args.effort not in detected.get("efforts", []):
                    raise ValueError("The catalog does not list that effort for this model")
                selection["effort"] = args.effort
        if args.role in PANELS:
            config["roles"][args.role] = (previous if args.append and isinstance(previous, list) else []) + [selection]
        else:
            config["roles"][args.role] = selection
        chosen.add(args.role)
    if args.budget and args.budget != config.get("budget", "large"):
        before, after = default_roles(config.get("budget", "large")), default_roles(args.budget)
        for role, value in after.items():
            # A file from before "chosen" existed: a role that differs from the default was set by the user.
            if role not in chosen and config["roles"].get(role, before[role]) == before[role]:
                config["roles"][role] = value
        config["budget"] = args.budget
    config["chosen"] = sorted(chosen)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json_text(config), encoding="utf-8")
    return {"path": str(output), "config": config}
