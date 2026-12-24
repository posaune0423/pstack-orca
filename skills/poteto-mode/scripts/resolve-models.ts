import { dirname, join } from "node:path";
import { parseArgs } from "node:util";

// Match SLUG in scripts/package.ts without importing the package into the skill.
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

interface Model {
  agent: string;
  model?: string;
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
  if (value && typeof value === "object" && "agent" in value) {
    const { agent } = value;
    const model = "model" in value ? value.model : undefined;
    const effort = "effort" in value ? value.effort : undefined;
    if (
      typeof agent === "string" && SLUG.test(agent) &&
      (model === undefined || typeof model === "string" && model) &&
      (effort === undefined ||
        model !== undefined && typeof effort === "string" && effort)
    ) return { agent, model, effort };
  }
  throw Error(
    "Expected an agent (with optional model and effort), auto, or inherit-parent",
  );
}

function readConfig(source: string) {
  let data: string;
  try {
    data = Deno.readTextFileSync(source);
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return;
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

function readUserAgentDefaults(
  source: string,
  defaultRoles: Record<string, string[]>,
  panels: string[],
) {
  try {
    const config = readConfig(source);
    const agents = new Set<string>();
    for (const [role, value] of Object.entries(config?.roles ?? {})) {
      if (!Object.hasOwn(defaultRoles, role)) continue;
      const values = panels.includes(role) && Array.isArray(value)
        ? value
        : [value];
      for (const entry of values) {
        const selection = parseSelection(entry);
        if (typeof selection !== "string" && selection.model === undefined) {
          agents.add(selection.agent);
        }
      }
    }
    return agents;
  } catch {
    // User configuration is optional when the project supplies the roles.
    return new Set<string>();
  }
}

function resolveModels(
  host: string,
  project: string,
  home: string,
  inOrca: boolean,
) {
  const defaultsPath = join(
    dirname(import.meta.filename!),
    "../model-defaults.json",
  );
  const defaults = JSON.parse(Deno.readTextFileSync(defaultsPath)) as {
    agent: string;
    panels: string[];
    roles: Record<string, string[]>;
  };
  const userPath = join(home, ".config/pstack-orca/models.json");
  const projectConfig = readConfig(join(project, ".pstack/models.json"));
  const config = projectConfig ?? readConfig(userPath);
  let userAgentDefaults: Set<string> | undefined;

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
      if (
        inOrca && configuredRole &&
        (!projectConfig || selection.model !== undefined ||
          (userAgentDefaults ??= readUserAgentDefaults(
            userPath,
            defaults.roles,
            defaults.panels,
          ))
            .has(selection.agent))
      ) return { orca: selection, fallback };
      return fallback
        ? { requested: selection, fallback }
        : { unavailable: selection };
    });
    roles[role] = panel ? routes : routes[0];
  }
  return { source: config?.source ?? defaultsPath, roles };
}

if (import.meta.main) {
  const { values: { host, project, preload } } = parseArgs({
    args: Deno.args,
    options: {
      host: { type: "string" },
      project: { type: "string" },
      preload: { type: "boolean" },
    },
  });
  try {
    if (!host) throw Error("--host requires the current agent ID");
    const projectRoot = project ?? Deno.cwd();
    if (!projectRoot) throw Error("--project requires the project root");
    const home = Deno.env.get("HOME") || Deno.env.get("USERPROFILE");
    if (!home) {
      throw Error("HOME or USERPROFILE is required to locate models.json");
    }
    const inOrca = Boolean(
      Deno.env.get("ORCA_AGENT_SESSION_ID") ||
        Deno.env.get("ORCA_TERMINAL_HANDLE"),
    );
    console.log(
      JSON.stringify(resolveModels(host, projectRoot, home, inOrca), null, 2),
    );
  } catch (error) {
    if (!preload) throw error;
    console.log(
      "Could not preload model routes. Run the resolver manually for details or read the model configuration before spawning.",
    );
  }
}
