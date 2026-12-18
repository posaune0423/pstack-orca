import type { ParseArgsConfig } from "node:util";
import { parseArgs } from "node:util";
import { homedir } from "node:os";
import { Buffer } from "node:buffer";
import { collectionsCatalog } from "./build.ts";
import { installBot } from "./bot_install.ts";
import { setup } from "./model_setup.ts";
import { automations, shell } from "./bot_automations.ts";
import {
  dirname,
  entries,
  exists,
  fail,
  files,
  info,
  join,
  jsonText,
  readJson,
  relative,
  resolve,
  ROOT,
  save,
  SKILL_FOLDERS,
  template,
  UsageError,
} from "./package.ts";

const string = { type: "string" } as const;
const boolean = { type: "boolean" } as const;
const specs: Record<string, NonNullable<ParseArgsConfig["options"]>> = {
  list: { kind: string },
  "init-brain": { project: string, apply: boolean },
  install: {
    target: string,
    project: string,
    user: boolean,
    "dry-run": boolean,
  },
  setup: {
    output: string,
    budget: string,
    role: string,
    agent: string,
    model: string,
    effort: string,
    catalog: string,
    append: boolean,
    inherit: boolean,
    "agent-default": boolean,
  },
  "offer-bot": { template: string, agent: string, on: string, apply: boolean },
  "install-bot": {
    template: string,
    "bot-home": string,
    portable: boolean,
    "replace-soul": boolean,
    apply: boolean,
  },
  automations: {
    template: string,
    bot: string,
    timezone: string,
    choose: { type: "string", multiple: true },
    receipt: string,
    apply: boolean,
  },
};
const expand = (p: string) =>
  p === "~" ? homedir() : p.startsWith("~/") ? join(homedir(), p.slice(2)) : p;

function choice(key: string, value: string, allowed: string[]): string {
  if (!allowed.includes(value)) {
    throw new UsageError(
      `Invalid --${key} '${value}'. Choose from ${allowed.join(", ")}`,
    );
  }
  return value;
}

export function main(argv: string[]) {
  const [cmd, ...args] = argv;
  if (!cmd || !Object.hasOwn(specs, cmd)) {
    throw new UsageError(
      "Usage: pstack.ts {" + Object.keys(specs).join(",") + "}",
    );
  }
  const options = specs[cmd];
  let values;
  try {
    values = parseArgs({ args, options }).values;
  } catch (e) {
    throw new UsageError((e as Error).message);
  }
  const str = (key: string): string | undefined => {
    const value = values[key];
    return typeof value === "string" ? value : undefined;
  };
  const flag = (key: string): boolean => values[key] === true;
  const required = (key: string): string => {
    const value = str(key);
    if (!value) throw new UsageError("--" + key + " is required");
    return value;
  };
  const id = str("template") ?? "dr-eggbot",
    apply = flag("apply"),
    project = resolve(str("project") ?? ".");
  switch (cmd) {
    case "list": {
      const kind = choice("kind", str("kind") ?? "bots", [
        "bots",
        "skills",
        "collections",
      ]);
      if (kind === "collections") return collectionsCatalog();
      return entries(join(ROOT, kind)).flatMap((name): object[] => {
        const path = join(
          ROOT,
          kind,
          name,
          kind === "bots" ? "template.json" : "SKILL.md",
        );
        if (!exists(path)) return [];
        return [
          kind === "bots"
            ? { id: name, ...readJson<object>(path) }
            : { name, path },
        ];
      });
    }
    case "install": {
      const base = flag("user") ? homedir() : project;
      const dryRun = flag("dry-run");
      const target = choice("target", required("target"), [
        ...Object.keys(SKILL_FOLDERS),
        "all",
      ]);
      const hosts = Object.entries(SKILL_FOLDERS).filter(([host]) =>
        target === "all" || host === target
      );
      const skills = join(ROOT, "skills");
      const names = entries(skills).filter((name) =>
        exists(join(skills, name, "SKILL.md"))
      );
      const plans = [];
      for (const [, folder] of hosts) {
        for (const name of names) {
          const src = join(skills, name);
          const dest = join(base, folder, name);
          const stat = info(dest);
          if (
            stat?.isSymlink && exists(dest) &&
            Deno.realPathSync(dest) === Deno.realPathSync(src)
          ) continue;
          if (stat) {
            throw Error("Refusing to replace an existing skill: " + dest);
          }
          plans.push({ src, dest });
        }
      }
      if (!dryRun) {
        for (const { src, dest } of plans) {
          Deno.mkdirSync(dirname(dest), { recursive: true });
          Deno.symlinkSync(src, dest);
        }
      }
      return {
        dryRun,
        targets: hosts.map(([host]) => host),
        skillsPerTarget: names.length,
        planned: plans.length,
        created: dryRun ? 0 : plans.length,
        package: ROOT,
      };
    }
    case "init-brain": {
      const base = join(ROOT, "vendor/lauren/brainmaxxing/brain"), plans = [];
      for (const f of files(base)) {
        const dest = join(project, "brain", relative(base, f));
        if (exists(dest)) {
          if (
            !Buffer.from(Deno.readFileSync(f)).equals(Deno.readFileSync(dest))
          ) throw Error("Existing brain content differs: " + dest);
        } else plans.push({ f, dest });
      }
      if (apply) {
        for (const { dest, f } of plans) save(dest, Deno.readFileSync(f));
      }
      return { dryRun: !apply, files: plans.map((p) => p.dest) };
    }
    case "offer-bot": {
      const t = template(id),
        command = [
          "orca",
          "bot",
          "create",
          "--offer",
          "--name",
          t.name,
          "--purpose",
          t.purpose,
          "--agent",
          str("agent") ?? "codex",
          "--json",
        ];
      if (str("on")) command.push("--on", str("on")!);
      if (apply) {
        const r = new Deno.Command("orca", {
          args: command.slice(1),
          stdout: "inherit",
          stderr: "inherit",
        }).outputSync();
        if (!r.success) throw Error("orca exited " + r.code);
        return;
      }
      return {
        command,
        shell: shell(command),
        next:
          "Run with --apply from an Orca bot chat, accept its Create bot card, then use install-bot with the created bot folder.",
      };
    }
    case "install-bot":
      return installBot(
        id,
        expand(required("bot-home")),
        apply,
        flag("replace-soul"),
        flag("portable"),
      );
    case "setup":
      return setup({
        output: expand(str("output") ?? ".pstack/models.json"),
        role: str("role"),
        model: str("model"),
        agent: str("agent"),
        effort: str("effort"),
        catalog: str("catalog"),
        budget: str("budget") &&
          choice("budget", str("budget")!, ["large", "medium", "small"]),
        inherit: flag("inherit"),
        agentDefault: flag("agent-default"),
        append: flag("append"),
      });
    case "automations":
      return automations(
        id,
        required("bot"),
        str("timezone"),
        values.choose as string[] ?? [],
        apply,
        str("receipt"),
      );
  }
}
if (import.meta.main) {
  if (Deno.args.includes("--help") || Deno.args.includes("-h")) {
    console.log(
      "Usage: pstack.ts " +
        (specs[Deno.args[0]]
          ? Deno.args[0] + " " +
            Object.entries(specs[Deno.args[0]]).map(([name, option]) =>
              "[--" + name + (option.type === "string" ? " VALUE" : "") + "]"
            ).join(" ")
          : Object.keys(specs).join(" | ")),
    );
    Deno.exit(0);
  }
  try {
    const v = main(Deno.args);
    if (v !== undefined) console.log(jsonText(v).trimEnd());
  } catch (e) {
    fail(e, e instanceof UsageError ? 2 : 1);
  }
}
