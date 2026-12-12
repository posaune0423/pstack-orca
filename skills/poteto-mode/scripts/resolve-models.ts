import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

interface Model {
  agent: string;
  model: string;
  effort?: string;
}

type Selection = Model | "inherit-parent" | "auto";

type Native = {
  agent: string;
  model?: string;
  effort?: string;
};

type Route =
  | Native
  | { requested: Model; fallback: Native }
  | { orca: Model; fallback?: Native }
  | { unavailable: Model };

function parseSelection(value: unknown): Selection {
  if (value === "inherit-parent" || value === "auto") return value;
  if (
    value && typeof value === "object" && "agent" in value && "model" in value
  ) {
    const { agent, model } = value;
    const effort = "effort" in value ? value.effort : undefined;
    if (
      typeof agent === "string" && agent && typeof model === "string" &&
      model &&
      (effort === undefined || typeof effort === "string" && effort)
    ) return { agent, model, effort };
  }
  throw Error("Expected an agent and model, auto, or inherit-parent");
}

function readConfig(paths: string[]) {
  for (const source of paths) {
    let data: string;
    try {
      data = Deno.readTextFileSync(source);
    } catch (error) {
      if (error instanceof Deno.errors.NotFound) continue;
      throw error;
    }
    const config = JSON.parse(data);
    if (
      !config?.roles || typeof config.roles !== "object" ||
      Array.isArray(config.roles)
    ) {
      throw Error("Invalid roles in " + source);
    }
    return { source, roles: config.roles as Record<string, unknown> };
  }
}

function resolveModels(
  host: string,
  project: string,
  home: string,
  inOrca: boolean,
) {
  const root = resolve(
    dirname(Deno.realPathSync(import.meta.filename!)),
    "../../..",
  );
  const defaultsPath = join(root, "skills/setup-pstack/model-defaults.json");
  const defaults = JSON.parse(Deno.readTextFileSync(defaultsPath)) as {
    agent: string;
    panels: string[];
    roles: Record<string, string[]>;
  };
  const config = readConfig([
    join(project, ".pstack/models.json"),
    join(home, ".config/pstack-orca/models.json"),
  ]);

  const roles: Record<string, Route | Route[]> = {};
  for (const [role, defaultsForRole] of Object.entries(defaults.roles)) {
    const defaultSelections = defaultsForRole.map((value): Selection => {
      if (value === "inherit-parent" || value === "auto") return value;
      const [model, effort] = value.split(" ");
      return { agent: defaults.agent, model, effort };
    });
    const panel = defaults.panels.includes(role);
    let selections = defaultSelections;
    const configuredRole = config && Object.hasOwn(config.roles, role);
    if (configuredRole) {
      const configured = config.roles[role];
      const values = Array.isArray(configured) && panel
        ? configured
        : [configured];
      try {
        selections = values.map(parseSelection);
      } catch (cause) {
        throw new Error(`Invalid role '${role}' in ${config.source}`, {
          cause,
        });
      }
    }
    const routes = selections.map((selection): Route => {
      if (typeof selection === "string") return { agent: host };
      if (selection.agent === host) return selection;
      const [nativeDefault] = defaultSelections;
      const fallback = panel ? undefined : {
        agent: host,
        model: typeof nativeDefault !== "string" && nativeDefault.agent === host
          ? nativeDefault.model
          : undefined,
        effort: selection.effort,
      };
      if (inOrca && configuredRole) return { orca: selection, fallback };
      return fallback
        ? { requested: selection, fallback }
        : { unavailable: selection };
    });
    roles[role] = panel ? routes : routes[0];
  }
  return { source: config?.source ?? defaultsPath, roles };
}

if (import.meta.main) {
  const { values: { host } } = parseArgs({
    args: Deno.args,
    options: { host: { type: "string" } },
  });
  if (!host) throw Error("--host requires the current agent ID");
  const home = Deno.env.get("HOME") ?? Deno.env.get("USERPROFILE");
  if (!home) {
    throw Error("HOME or USERPROFILE is required to locate models.json");
  }
  const inOrca = Boolean(
    Deno.env.get("ORCA_AGENT_SESSION_ID") ||
      Deno.env.get("ORCA_TERMINAL_HANDLE"),
  );
  console.log(
    JSON.stringify(resolveModels(host, Deno.cwd(), home, inOrca), null, 2),
  );
}
