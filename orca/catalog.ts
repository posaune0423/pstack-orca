// What the panel lists: the skills and subagents this package ships, read from their frontmatter, and where each
// part comes from, read from the locks in vendor/ that the build verifies.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { packagedAgents, packagedSkills, ROOT } from "./skills.ts";

export type Entry = { name: string; description: string };
export type Source = {
  name: string;
  detail: string;
  url: string;
  // Where the copy and its lock live in this repository.
  path: string;
};

export const REPOSITORY = "https://github.com/posaune0423/pstack-orca";
// The upstream logo, kept in vendor/ with the rest of pstack. Panel images must be files in the plugin.
export const LOGO = "vendor/pstack/assets/logo.png";
// The skill a newcomer should try first.
export const START = "poteto-mode";

// Reads one scalar from YAML frontmatter: plain, quoted, or a folded or literal block.
export function frontmatterField(text: string, key: string): string {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return "";
  const lines = match[1].split(/\r?\n/);
  const at = lines.findIndex((line) => line.startsWith(`${key}:`));
  if (at < 0) return "";
  const value = lines[at].slice(key.length + 1).trim();
  if (/^[>|][+-]?$/.test(value)) {
    const block: string[] = [];
    for (const line of lines.slice(at + 1)) {
      if (line.trim() && !/^\s/.test(line)) break;
      block.push(line.trim());
    }
    return value.startsWith(">")
      ? block.join(" ").replace(/\s+/g, " ").trim()
      : block.join("\n").trim();
  }
  if (/^".*"$/.test(value)) {
    try {
      return JSON.parse(value);
    } catch {
      return value.slice(1, -1);
    }
  }
  if (/^'.*'$/.test(value)) return value.slice(1, -1).replaceAll("''", "'");
  return value;
}

const describe = (path: string) =>
  existsSync(path)
    ? frontmatterField(readFileSync(path, "utf8"), "description")
    : "";

export function skills(root = ROOT): Entry[] {
  return packagedSkills(root).map((name) => ({
    name,
    description: describe(join(root, "skills", name, "SKILL.md")),
  }));
}

export function subagents(root = ROOT): Entry[] {
  return packagedAgents(root).map((file) => ({
    name: file.replace(/\.md$/, ""),
    description: describe(join(root, "agents", file)),
  }));
}

function json<T>(root: string, path: string): T | null {
  try {
    return JSON.parse(readFileSync(join(root, path), "utf8"));
  } catch {
    return null;
  }
}
const short = (commit: string) => commit.slice(0, 7);
const day = (time: string) => time.slice(0, 10);

type Pinned = {
  id?: string;
  repository: string;
  commit: string;
  subdirectory?: string;
  version?: string;
  files: unknown[];
};

// Each upstream with the commit or time it is pinned to.
export function sources(root = ROOT): Source[] {
  const out: Source[] = [];
  const pstack = json<Pinned>(root, "vendor/upstream.lock.json");
  if (pstack) {
    out.push({
      name: `pstack ${pstack.version ?? ""}`.trim(),
      detail: `cursor/plugins @ ${
        short(pstack.commit)
      }, ${pstack.files.length} files`,
      url: `${pstack.repository}/tree/${pstack.commit}/${
        pstack.subdirectory ?? ""
      }`,
      path: "vendor/upstream.lock.json",
    });
  }
  const collections = json<{ sources: Pinned[] }>(
    root,
    "vendor/collections.lock.json",
  );
  for (const s of collections?.sources ?? []) {
    out.push({
      name: s.id ?? s.repository,
      detail: `${s.repository.replace("https://github.com/", "")} @ ${
        short(s.commit)
      }, ${s.files.length} files`,
      url: `${s.repository}/tree/${s.commit}`,
      path: "vendor/collections.lock.json",
    });
  }
  const recipes = json<{ fetchedAt?: string }[]>(
    root,
    "vendor/grok-bots.lock.json",
  );
  if (recipes?.length) {
    const fetched = recipes.map((r) => r.fetchedAt ?? "").sort().at(-1) ?? "";
    out.push({
      name: "Grok bot recipes",
      detail:
        `${recipes.length} recipes by Lauren Tan, SHA-256 locked, fetched ${
          day(fetched)
        }`,
      url: `${REPOSITORY}/tree/main/vendor/grok-bots`,
      path: "vendor/grok-bots.lock.json",
    });
  }
  const motion = json<
    { page: string; fetchedAt: string; factories: unknown[] }
  >(root, "vendor/grok-bot-motion/lock.json");
  if (motion) {
    out.push({
      name: "Grok bot avatars",
      detail:
        `grok.com's own animation, ${motion.factories.length} modules copied ${
          day(motion.fetchedAt)
        }, (c) xAI`,
      url: motion.page,
      path: "vendor/grok-bot-motion/NOTICE.md",
    });
  }
  return out;
}

export type Palette = { coat: [string, string]; tile: string[] };
export type Avatars = {
  colors: Record<string, Palette>;
  sequence: { state: string; ms: number }[];
};
export function palettes(root = ROOT): Avatars {
  return json<Avatars>(root, "vendor/grok-bot-motion/palettes.json") ??
    { colors: {}, sequence: [] };
}
