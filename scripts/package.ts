import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { basename, dirname, join, relative, resolve } from "node:path";
import { existsSync } from "node:fs";
export { basename, dirname, existsSync as exists, join, relative, resolve };
export const ROOT = resolve(import.meta.dirname!, "..");
export const SOURCE = join(ROOT, "vendor/pstack");
export const LOCKS = [
  "vendor/upstream.lock.json",
  "vendor/collections.lock.json",
] as const;
export const SKILL_FOLDERS = {
  cursor: ".cursor/skills",
  claude: ".claude/skills",
  codex: ".agents/skills",
  gemini: ".gemini/skills",
};
export class UsageError extends Error {}
export const FLAG = "disable-model-invocation: true";
export const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const junk = new Set([".DS_Store", "__pycache__"]);
export const encode = (s: string) => new TextEncoder().encode(s);
export const decode = (b: Uint8Array) =>
  new TextDecoder("utf-8", { ignoreBOM: true }).decode(b);
export type Files = Record<string, Uint8Array>;
export const jsonText = (v: unknown) => JSON.stringify(v, null, 2) + "\n";
export function readJson<T>(path: string): T {
  return JSON.parse(Deno.readTextFileSync(path));
}
export function save(path: string, data: string | Uint8Array) {
  Deno.mkdirSync(dirname(path), { recursive: true });
  Deno.writeFileSync(path, typeof data === "string" ? encode(data) : data);
}
// Compare path components, including shorter names before longer siblings.
// On POSIX a NUL cannot occur in a filename and sorts before every filename byte.
export function pathOrder(a: string, b: string) {
  return Buffer.compare(
    Buffer.from(a.replaceAll("/", "\0")),
    Buffer.from(b.replaceAll("/", "\0")),
  );
}
export function files(
  dir: string,
  options: { includeNodeModules?: boolean } = {},
): string[] {
  return Array.from(Deno.readDirSync(dir)).filter((d) =>
    !junk.has(d.name) &&
    (options.includeNodeModules || !d.isDirectory || d.name !== "node_modules")
  )
    .flatMap((d) =>
      d.isDirectory ? files(join(dir, d.name), options) : [join(dir, d.name)]
    ).sort(pathOrder);
}
export function entries(dir: string) {
  return Array.from(Deno.readDirSync(dir), (e) => e.name).sort();
}
export function info(path: string) {
  try {
    return Deno.lstatSync(path);
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) return null;
    throw e;
  }
}
export function inside(path: string, folder: string) {
  const p = relative(folder, path);
  return p !== ".." && !p.startsWith("../") && !p.startsWith("/");
}
export function trackedBytes(path: string) {
  return Deno.lstatSync(path).isSymlink
    ? encode(Deno.readLinkSync(path))
    : Deno.readFileSync(path);
}
export function blobSha(data: Uint8Array) {
  return createHash("sha1").update("blob " + data.length + "\0").update(data)
    .digest("hex");
}
export interface LockFile {
  path: string;
  mode: string;
  size: number;
  sha: string;
}
export interface Lock {
  repository: string;
  commit: string;
  version?: string;
  subdirectory?: string;
  license: string;
  include?: string[];
  omitted?: (string | { path: string })[];
  files: LockFile[];
}
export function loadSources(root = ROOT) {
  const upstream = readJson<Lock>(join(root, LOCKS[0])),
    collections = readJson<{ sources: (Lock & { id: string })[] }>(
      join(root, LOCKS[1]),
    );
  return [
    {
      name: "pstack",
      entry: upstream,
      folder: "vendor/pstack",
      lock: LOCKS[0],
      document: upstream,
    },
    ...collections.sources.map((entry) => ({
      name: entry.id,
      entry,
      folder: join("vendor/lauren", entry.id),
      lock: LOCKS[1],
      document: collections,
    })),
  ];
}
export function splitFront(text: string, path = ""): [string | null, string] {
  if (!text.startsWith("---\n")) return [null, text];
  const end = text.indexOf("\n---\n", 4);
  if (end < 0) throw Error("Invalid frontmatter: " + path);
  return [text.slice(4, end), text.slice(end + 5)];
}
export const joinFront = (front: string, body: string) =>
  "---\n" + front + "\n---\n" + body;
export function metadata(text: string, key: string, fallback: string) {
  const lines = splitFront(text)[0]?.split("\n") ?? [];
  const i = lines.findIndex((l) => l.startsWith(key + ":"));
  if (i < 0) return fallback;
  const value = lines[i].slice(key.length + 1).trim();
  if ([">", ">-", "|", "|-"].includes(value)) {
    const continuation = [];
    for (const s of lines.slice(i + 1)) {
      if (/^\S/.test(s)) break;
      continuation.push(s.trim());
    }
    return continuation.join(" ");
  }
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value) as string;
    } catch { /* plain text */ }
  }
  return value.replace(/^['"]+|['"]+$/g, "") || fallback;
}
export const skillHead = (name: string, description: string, flag = false) =>
  joinFront(
    "name: " + name + "\ndescription: " + JSON.stringify(description) +
      (flag ? "\n" + FLAG : ""),
    "\n",
  );
export const originalLink = (target: string) =>
  "[complete original workflow](" + target + ")";
export function linkedOriginal(text: string) {
  const m = text.match(
    /\[complete original workflow\]\((?:<([^>]+)>|([^)]+))\)/,
  );
  return m?.[1] ?? m?.[2];
}
export interface Automation {
  name: string;
  prompt: string;
  trigger?: string;
  on?: string;
  ownerChooses?: string;
  suggest?: string[];
  resultsTo?: string;
}
export function automation(a: Automation, where: string): Automation {
  if (typeof a.name !== "string" || typeof a.prompt !== "string") {
    throw Error(where + ": not an automation with a name and a prompt");
  }
  if ([a.trigger, a.on, a.ownerChooses].filter((v) => v != null).length !== 1) {
    throw Error(
      where + ": automation '" + a.name +
        "' needs exactly one of trigger, on and ownerChooses",
    );
  }
  return {
    name: a.name,
    prompt: a.prompt,
    trigger: a.trigger,
    on: a.on,
    ownerChooses: a.ownerChooses,
    suggest: a.suggest?.length ? a.suggest : undefined,
    resultsTo: a.resultsTo,
  };
}
export interface Template {
  name: string;
  purpose: string;
  source: {
    url: string;
    creator: string;
    attribution: string;
    plugins?: { name: string; pluginId: string }[];
  };
  includePstack?: boolean;
  skills: string[];
  automations: Automation[];
}
export function skillFolder(id: string, name: string) {
  const scoped = join(ROOT, "bots", id, "skills", name);
  return existsSync(join(scoped, "SKILL.md"))
    ? scoped
    : join(ROOT, "skills", name);
}
export function template(id: string) {
  if (!SLUG.test(id)) throw Error("Invalid template slug");
  const path = join(ROOT, "bots", id, "template.json");
  if (!existsSync(path)) throw Error("Unknown template: " + id);
  const t = readJson<Template>(path);
  t.automations = t.automations.map((a) => automation(a, path));
  return t;
}
export interface Recipe {
  id: string;
  name: string;
  purpose: string;
  howIWork: string[];
  never: string[];
  skills: { name: string; description: string; steps: string[] }[];
  upstreamSkills?: { name: string; original: string; use: string }[];
  automations: (Omit<Automation, "prompt"> & { id: string; skill: string })[];
  includePstack?: boolean;
  sourcePath?: string;
  sourceUrl: string;
  attribution: string;
}
export const recipes = () =>
  readJson<
    {
      ports: Record<string, { skills?: Record<string, string> }>;
      bots: Recipe[];
      shareLinks: Partial<Record<string, string>>;
      summaries: Record<string, { en: string; ja: string }>;
    }
  >(
    join(ROOT, "scripts/lauren-bots.json"),
  );
export function fail(e: unknown, code = 1): never {
  console.error(e instanceof Error ? e.message : String(e));
  Deno.exit(code);
}
