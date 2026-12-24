import { EFFORTS, MODEL_DEFAULTS } from "./build.ts";
import {
  exists,
  join,
  jsonText,
  readJson,
  ROOT,
  save,
  SLUG,
  UsageError,
} from "./package.ts";
import { isDeepStrictEqual } from "node:util";
type Selection = string | { agent: string; model?: string; effort?: string };
interface Config {
  version: number;
  budget?: string;
  roles: Record<string, Selection | Selection[]>;
  chosen?: string[];
}
interface Options {
  output: string;
  role?: string;
  model?: string;
  agent?: string;
  budget?: string;
  effort?: string;
  inherit?: boolean;
  agentDefault?: boolean;
  append?: boolean;
  catalog?: string;
}
const budgets = ["large", "medium", "small"];
export function setup(a: Options) {
  if (!exists(join(ROOT, MODEL_DEFAULTS))) {
    throw Error(MODEL_DEFAULTS + " is missing. Run deno task build first.");
  }
  const defaults = readJson<
    { agent: string; panels: string[]; roles: Record<string, string[]> }
  >(join(ROOT, MODEL_DEFAULTS));
  function roles(budget: string): Config["roles"] {
    return Object.fromEntries(
      Object.entries(defaults.roles).map(([k, values]) => {
        const arr = values.map((v) => {
          if (["inherit-parent", "auto"].includes(v)) return v;
          const [model, e] = v.split(" ");
          return {
            agent: defaults.agent,
            model,
            effort: EFFORTS[
              Math.min(
                EFFORTS.indexOf(e) + budgets.indexOf(budget),
                EFFORTS.length - 1,
              )
            ],
          };
        });
        return [k, defaults.panels.includes(k) ? arr : arr[0]];
      }),
    );
  }
  const c = exists(a.output)
    ? readJson<Config>(a.output)
    : { version: 1, budget: "large", roles: roles("large"), chosen: [] };
  const chosen = new Set(c.chosen ?? []);
  if (!budgets.includes(c.budget ?? "large")) {
    throw Error("Invalid budget in " + a.output);
  }
  const hasModelOptions = a.model !== undefined || a.effort !== undefined ||
    a.catalog !== undefined;
  if (
    a.inherit &&
    (!a.role || a.agent !== undefined || hasModelOptions || a.agentDefault)
  ) {
    throw Error(
      "--inherit goes with --role alone: it runs that role on the parent chat's model",
    );
  }
  if (
    a.agentDefault &&
    (!a.role || !a.agent || hasModelOptions)
  ) {
    throw Error(
      "--agent-default goes with --role and --agent alone: it runs that role on the agent's own default model",
    );
  }
  if (a.role) {
    if (!Object.hasOwn(defaults.roles, a.role)) {
      throw new UsageError("Unknown role: " + a.role);
    }
    let selection: Selection = "inherit-parent";
    if (a.agentDefault) {
      const agent = a.agent!;
      if (!SLUG.test(agent)) {
        throw Error("Invalid agent ID for --agent-default");
      }
      selection = { agent };
    } else if (!a.inherit) {
      if (!a.model || !a.agent || !a.catalog) {
        throw Error(
          "An explicit role needs --agent, --model and --catalog with detected model IDs",
        );
      }
      const opts = readJson<
        Record<string, (string | { id: string; efforts?: string[] })[]>
      >(a.catalog)[a.agent];
      if (!Array.isArray(opts)) {
        throw Error(
          "Catalog must map agent IDs to lists of detected model IDs",
        );
      }
      const m = opts.find((m) =>
        (typeof m === "string" ? m : m.id) === a.model
      );
      if (!m) {
        throw Error("Model '" + a.model + "' was not detected for " + a.agent);
      }
      selection = { agent: a.agent, model: a.model };
      if (a.effort) {
        if (typeof m === "string" || !m.efforts?.includes(a.effort)) {
          throw Error("The catalog does not list that effort for this model");
        }
        selection.effort = a.effort;
      }
    }
    const prev = c.roles[a.role];
    c.roles[a.role] = defaults.panels.includes(a.role)
      ? [...(a.append && Array.isArray(prev) ? prev : []), selection]
      : selection;
    chosen.add(a.role);
  }
  if (a.budget && a.budget !== (c.budget ?? "large")) {
    const before = roles(c.budget ?? "large");
    for (const [k, v] of Object.entries(roles(a.budget))) {
      if (
        !chosen.has(k) && isDeepStrictEqual(c.roles[k] ?? before[k], before[k])
      ) c.roles[k] = v;
    }
    c.budget = a.budget;
  }
  c.chosen = [...chosen].sort();
  save(a.output, jsonText(c));
  return { path: a.output, config: c };
}
