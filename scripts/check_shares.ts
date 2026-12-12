import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";
import { installBot } from "./bot_install.ts";
import {
  entries,
  exists,
  files,
  join,
  readJson,
  recipes,
  ROOT,
  save,
  SOURCE,
  splitFront,
  template,
} from "./package.ts";
import { downloadShare, transportPath } from "./share_download.ts";
import { pluginConnector } from "./published_bots.ts";

const botPath = "dev.orca.bot-sharing/bot.json";
type Schedule = { name: string; prompt: string; rrule: string };
export type ShareExpectation = {
  id: string;
  name: string;
  purpose: string;
  skills: string[];
  connectors: string[];
  schedules: Schedule[];
  files: Map<string, string>;
  originals: string[];
};

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, v]) => [key, ...strings(v)]);
  }
  return [];
}

function expectedShare(id: string, home: string): ShareExpectation {
  const t = template(id);
  save(join(home, "bot.json"), "{}");
  installBot(id, home, true, false, true);
  const topic = `memory/${id}.md`;
  const paths = ["SOUL.md", ...t.skills.map((s) => `skills/${s}/SKILL.md`)];
  if (exists(join(home, topic))) paths.push(topic);
  const originals = id === "benny"
    ? files(join(SOURCE, "automations/benny")).map((f) =>
      Deno.readTextFileSync(f)
    )
    : strings(readJson(join(ROOT, "vendor/grok-bots", id + ".json")));
  return {
    id,
    name: t.name,
    purpose: t.purpose.replace(/\s+/g, " ").slice(0, 200).trimEnd(),
    skills: t.skills,
    connectors: (t.source.plugins ?? []).flatMap(({ name, pluginId }) =>
      pluginConnector(name, pluginId) ?? []
    ),
    originals,
    files: new Map(paths.map((p) => [p, Deno.readTextFileSync(join(home, p))])),
    schedules: t.automations.flatMap((a) =>
      a.trigger
        ? [{
          name: a.name,
          rrule: a.trigger,
          prompt: Deno.readTextFileSync(join(ROOT, "bots", id, a.prompt)),
        }]
        : []
    ),
  };
}

function unpin(text: string) {
  return text.replace(
    /(https:\/\/github\.com\/posaune0423\/pstack-orca\/(?:blob|tree)\/)[0-9a-f]{40}(?=\/|[\s)`#>]|$)/g,
    (_, prefix) => prefix + "0".repeat(40),
  );
}

function urls(text: string) {
  return (text.match(
    /\b[a-z][a-z0-9+.-]*:\/\/(?:<[\w.-]+>|[^\s<>"'`\\)\]])+/gi,
  ) ?? [])
    .map((u) => u.replace(/[.,;:!?]+$/, ""));
}

function repoUrl(url: string) {
  const u = URL.parse(url);
  return u?.origin === "https://github.com" && !u.username && !u.password &&
    (u.pathname === "/posaune0423/pstack-orca" ||
      u.pathname.startsWith("/posaune0423/pstack-orca/"));
}

function skill(text: string) {
  const [head, body] = splitFront(text);
  if (!head) throw Error("missing skill frontmatter");
  const meta = parse(head, { maxAliasCount: 0 });
  if (
    !meta || typeof meta.name !== "string" ||
    (meta.description !== undefined && typeof meta.description !== "string")
  ) throw Error("invalid skill frontmatter");
  return {
    name: meta.name,
    description: meta.description?.replace(/\s+/g, " "),
    body: unpin(body),
    keys: Object.keys(meta),
  };
}

export function compareShare(
  expected: ShareExpectation,
  contents: Map<string, string>,
): string[] {
  const differences = new Set<string>();
  const allowed = new Set(
    [
      ...expected.originals,
      ...expected.files.values(),
      ...expected.schedules.map(({ prompt }) => prompt),
      expected.purpose,
    ].flatMap(urls),
  );
  for (const [path, text] of contents) {
    const json = path === botPath || path === transportPath;
    const values = json ? strings(JSON.parse(text)) : [text];
    if (values.some((s) => /\/(?:Users|home)\//.test(s))) {
      differences.add(path + " home path");
    }
    if (values.flatMap(urls).some((u) => !allowed.has(u) && !repoUrl(u))) {
      differences.add(path + " URL");
    }
    if (!json && !expected.files.has(path)) {
      differences.add(path + " unexpected");
    }
  }
  for (const [path, want] of expected.files) {
    const actual = contents.get(path);
    if (actual === undefined) differences.add(path + " missing");
    else if (path.startsWith("skills/")) {
      try {
        const left = skill(want), right = skill(actual);
        for (const k of ["name", "description", "body"] as const) {
          if (left[k] !== right[k]) differences.add(path + " " + k);
        }
        if (right.keys.some((k) => k !== "name" && k !== "description")) {
          differences.add(path + " frontmatter");
        }
      } catch {
        differences.add(path + " invalid frontmatter");
      }
    } else if (unpin(want) !== unpin(actual)) differences.add(path);
  }
  const text = contents.get(botPath);
  if (text === undefined) return [...differences, botPath + " missing"];
  const bot = JSON.parse(text);
  const topic = expected.files.has(`memory/${expected.id}.md`)
    ? [{ topic: expected.id }]
    : [];
  const schedules = (items: Schedule[]) =>
    items.map(({ name, prompt, rrule }) =>
      JSON.stringify([name, unpin(prompt), rrule])
    ).sort();
  const fields = {
    schemaVersion: 1,
    name: expected.name,
    purpose: expected.purpose,
    tools: [], // None of the vendor recipes declares an MCP tool server.
    eventSuggestions: [],
    memory: topic,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (!isDeepStrictEqual(bot[key], value)) differences.add("bot.json " + key);
  }
  if (!Array.isArray(bot.connectors)) differences.add("bot.json connectors");
  else {
    for (const { kind } of bot.connectors) {
      if (!expected.connectors.includes(kind)) {
        differences.add(`bot.json connectors (${kind})`);
      }
    }
  }
  if (
    !Array.isArray(bot.skills) || !isDeepStrictEqual(
      bot.skills.map((s: { name: string }) => s.name).sort(),
      expected.skills.toSorted(),
    )
  ) differences.add("bot.json skills");
  if (
    !Array.isArray(bot.schedules) ||
    !isDeepStrictEqual(schedules(bot.schedules), schedules(expected.schedules))
  ) differences.add("bot.json schedules");
  if (Array.isArray(bot.schedules)) {
    for (const { name, timezone } of bot.schedules) {
      if (timezone !== undefined && timezone !== "UTC") {
        differences.add(`bot.json schedule timezone (${name})`);
      }
    }
  }
  if (bot.setupNote) differences.add("bot.json unexpected setup note");
  return [...differences];
}

if (import.meta.main) {
  const { shareLinks } = recipes();
  for (const id of entries(join(ROOT, "bots"))) {
    const link = shareLinks[id];
    if (!link) {
      Deno.exitCode = 1;
      console.log(id + ": missing link");
      continue;
    }
    const dir = await Deno.makeTempDir();
    try {
      const expected = expectedShare(id, join(dir, "home"));
      const diff = compareShare(expected, await downloadShare(link, dir));
      if (diff.length) Deno.exitCode = 1;
      console.log(
        id + (diff.length ? ": stale (" + diff.join(", ") + ")" : ": matches"),
      );
    } catch (error) {
      Deno.exitCode = 1;
      console.log(
        id + ": check failed (" +
          (error instanceof Error ? error.message : "unknown error") + ")",
      );
    } finally {
      await Deno.remove(dir, { recursive: true });
    }
  }
}
