// Places this package on the machine for every coding agent Orca runs.
//
// - The library, ~/.pstack-orca/versions/<version>, holds one full copy of the package. Skills link to shared files
//   such as docs/harness/runtime.md by relative paths and run scripts/pstack.ts, which only work inside a full tree.
// - Each skill is copied into ~/.agents/skills, the shared folder Orca's own skill installer uses for Claude Code,
//   Codex, Cursor and Gemini CLI. Links that leave the skill folder are rewritten to absolute library paths.
// - Agents whose skills folder is elsewhere (Antigravity, Grok) get a link to the shared copy when they are present.
// - Claude Code subagents such as poteto-agent, which poteto-mode delegates to, go to ~/.claude/agents.
//
// Ownership is per file. Every copy records the SHA-256 of each file it wrote, and ~/.pstack-orca/.pstack-orca.json
// records the links and subagents. A copy holding a file the plugin did not write, or one changed since, is the
// owner's: it is reported and never replaced or removed. Updates build next to the old entry and swap it in with a
// rename, so a failure leaves the previous version working and the next install can retry.
import { createHash, randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";

export const PACKAGE = "pstack-orca";
export const MARKER = ".pstack-orca.json";
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Why these: skills and agents link into bots/, docs/ and vendor/, and setup-pstack and the collection adapters run
// scripts/pstack.ts with the Deno configuration next to it.
const SHIPPED = [
  "skills",
  "agents",
  "bots",
  "docs",
  "vendor",
  "scripts",
  ".claude-plugin",
  "deno.json",
  "deno.lock",
  "GEMINI.md",
  "README.md",
  "LICENSE",
];
const JUNK = new Set([".DS_Store", "__pycache__", "node_modules"]);
const LINK = /\]\(([^)\s]+)\)/g;
// Siblings this plugin creates while it swaps an entry. Leftovers from an interrupted run are removed by name.
const STAGING = ".pstack-orca-staging-";
const OLD = ".pstack-orca-old-";

export type Options = {
  root?: string;
  home?: string;
  skills?: string[];
  dryRun?: boolean;
};
export type Skipped = { path: string; reason: string };
export type Report = {
  action: "install" | "uninstall";
  dryRun: boolean;
  version: string;
  added: string[];
  updated: string[];
  linked: string[];
  agents: string[];
  removed: string[];
  skipped: Skipped[];
};
export type AgentLinks = {
  agent: string;
  skills: string;
  present: boolean;
  linked: number;
};
export type Status = {
  version: string;
  library: string;
  libraryVersion: string | null;
  shared: string;
  installed: { name: string; version: string; changed: boolean }[];
  missing: string[];
  agents: AgentLinks[];
  subagents: { folder: string; present: boolean; installed: string[] };
};
type Inventory = Record<string, string>;
type CopyMarker = {
  package: string;
  version: string;
  skill: string;
  library: string;
  files: Inventory;
};
type LibraryMarker = { package: string; version: string; files: Inventory };
type State = {
  package: string;
  version: string | null;
  selection: "all" | string[];
  links: { path: string; target: string }[];
  agents: Record<string, string>;
};
type Kind = "none" | "link" | "dir" | "file";
type Targets = ReturnType<typeof targets>;

export function targets(home = homedir()) {
  const root = join(home, ".pstack-orca");
  return {
    root,
    versions: join(root, "versions"),
    shared: join(home, ".agents", "skills"),
    links: [
      {
        agent: "antigravity",
        home: join(home, ".gemini"),
        skills: join(home, ".gemini", "config", "skills"),
      },
      {
        agent: "grok",
        home: join(home, ".grok"),
        skills: join(home, ".grok", "skills"),
      },
    ],
    subagents: {
      home: join(home, ".claude"),
      folder: join(home, ".claude", "agents"),
    },
  };
}

export function packageVersion(root = ROOT): string {
  return JSON.parse(readFileSync(join(root, "orca-plugin.json"), "utf8"))
    .version;
}

export function packagedSkills(root = ROOT): string[] {
  const dir = join(root, "skills");
  return readdirSync(dir)
    .filter((name) => existsSync(join(dir, name, "SKILL.md")))
    .sort();
}

export function packagedAgents(root = ROOT): string[] {
  const dir = join(root, "agents");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith(".md")).sort();
}

const sha = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

function kind(path: string): Kind {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return "link";
    return stat.isDirectory() ? "dir" : "file";
  } catch {
    return "none";
  }
}

// Follows links: the owner may keep ~/.agents/skills or ~/.claude in a dotfiles repository.
function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readJson<T>(path: string): T | null {
  if (kind(path) !== "file") return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function writeJson(path: string, value: unknown) {
  const next = sibling(path, STAGING);
  writeFileSync(next, JSON.stringify(value, null, 2) + "\n");
  renameSync(next, path);
}

const sibling = (path: string, prefix: string) =>
  join(
    dirname(path),
    `${prefix}${basename(path)}-${randomBytes(4).toString("hex")}`,
  );

function copyMarker(dir: string): CopyMarker | null {
  if (kind(dir) !== "dir") return null;
  const m = readJson<CopyMarker>(join(dir, MARKER));
  return m?.package === PACKAGE && m.skill === basename(dir) &&
      typeof m.files === "object"
    ? m
    : null;
}

function libraryMarker(dir: string): LibraryMarker | null {
  if (kind(dir) !== "dir") return null;
  const m = readJson<LibraryMarker>(join(dir, MARKER));
  return m?.package === PACKAGE && typeof m.files === "object" ? m : null;
}

function readState(t: Targets): State | null | "foreign" {
  if (kind(t.root) === "none") return null;
  const state = isFolder(t.root) ? readJson<State>(join(t.root, MARKER)) : null;
  if (state?.package !== PACKAGE) return "foreign";
  return {
    ...state,
    selection: state.selection ?? "all",
    links: state.links ?? [],
    agents: state.agents ?? {},
  };
}

// The files in `dir` that block replacing or removing it: anything not in the inventory, or changed since written.
// A missing file is not one: restoring it loses nothing.
export function changes(dir: string, files: Inventory): string[] {
  const out: string[] = [];
  const visit = (rel: string) => {
    for (const name of readdirSync(join(dir, rel))) {
      const r = rel ? `${rel}/${name}` : name;
      if (r === MARKER) continue;
      const path = join(dir, r);
      const k = kind(path);
      if (k === "dir") visit(r);
      else if (k !== "file" || files[r] !== sha(readFileSync(path))) {
        out.push(r);
      }
    }
  };
  visit("");
  return out;
}

function linksTo(path: string, target: string): boolean {
  if (kind(path) !== "link") return false;
  return resolve(dirname(path), readlinkSync(path)) === target;
}

function inside(path: string, folder: string): boolean {
  const rel = relative(folder, path);
  return rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel);
}

// Rewrites relative Markdown links that leave `keep` to absolute paths, as resolved from `from`, the folder of the
// file in the library. Links inside `keep` stay relative so they follow the copy.
export function rewriteLinks(
  text: string,
  from: string,
  keep: string | null,
): string {
  return text.replace(LINK, (whole, target: string) => {
    if (/^[a-z][a-z0-9+.-]*:|^[#/<]/i.test(target)) return whole;
    const hash = target.indexOf("#");
    const path = hash < 0 ? target : target.slice(0, hash);
    if (!path) return whole;
    const absolute = resolve(from, path);
    if (keep && inside(absolute, keep)) return whole;
    const out = absolute.split(sep).join("/") +
      (hash < 0 ? "" : target.slice(hash));
    return `](${/\s/.test(out) ? `<${out}>` : out})`;
  });
}

// Copies `rel` (a file or a folder) from `source` to `dest`, adding the SHA-256 of each written file to `files`.
function copyEntry(
  source: string,
  dest: string,
  rel: string,
  files: Inventory,
  transform?: (rel: string, text: string) => string,
) {
  const from = join(source, rel), to = join(dest, rel);
  const stat = lstatSync(from);
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) {
      if (!JUNK.has(name)) {
        copyEntry(
          source,
          dest,
          rel ? `${rel}/${name}` : name,
          files,
          transform,
        );
      }
    }
    return;
  }
  let data: string | Uint8Array = readFileSync(from);
  if (transform && rel.endsWith(".md")) {
    data = transform(rel, new TextDecoder().decode(data));
  }
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, data);
  chmodSync(to, stat.mode & 0o777);
  files[rel] = sha(data);
}

// Puts `next` where `dest` is. The old entry stays until the new one is in place, and comes back if that fails.
// Callers pass only a `dest` that is absent or that this plugin wrote and nobody changed.
function swapIn(next: string, dest: string) {
  if (kind(dest) === "none") return renameSync(next, dest);
  const old = sibling(dest, OLD);
  renameSync(dest, old);
  try {
    renameSync(next, dest);
  } catch (error) {
    renameSync(old, dest);
    throw error;
  }
  rmSync(old, { recursive: true, force: true });
}

function removeLeftovers(dir: string) {
  if (!isFolder(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name.startsWith(STAGING) || name.startsWith(OLD)) {
      rmSync(join(dir, name), { recursive: true, force: true });
    }
  }
}

function ownedCopies(t: Targets) {
  if (!isFolder(t.shared)) return [];
  return readdirSync(t.shared).flatMap((name) => {
    const marker = copyMarker(join(t.shared, name));
    return marker ? [{ name, marker }] : [];
  });
}

const symlinkType = process.platform === "win32" ? "junction" : "dir";

// Builds the library for this version beside the old one and swaps it in. Returns its path.
function placeLibrary(root: string, t: Targets, version: string): string {
  const library = join(t.versions, version);
  const next = sibling(library, STAGING);
  const files: Inventory = {};
  try {
    for (const item of SHIPPED) {
      if (existsSync(join(root, item))) copyEntry(root, next, item, files);
    }
    writeJson(join(next, MARKER), { package: PACKAGE, version, files });
    if (kind(library) !== "none") {
      const old = libraryMarker(library);
      if (!old) {
        throw new Error(
          `${library} was not created by pstack-orca. Move it away, then install again.`,
        );
      }
      const changed = changes(library, old.files);
      if (changed.length) {
        throw new Error(
          `${library} holds files you added or changed (${
            changed.slice(0, 3).join(", ")
          }). Move them away, then install again.`,
        );
      }
    }
    swapIn(next, library);
  } finally {
    rmSync(next, { recursive: true, force: true });
  }
  return library;
}

function emptyReport(
  action: Report["action"],
  version: string,
  dryRun: boolean,
): Report {
  return {
    action,
    dryRun,
    version,
    added: [],
    updated: [],
    linked: [],
    agents: [],
    removed: [],
    skipped: [],
  };
}

type InstallOptions = Options & { refresh?: boolean };

// Installs every packaged skill, or the named ones. With `refresh`, as on a version update, it only refreshes what
// an earlier install left: it recreates no link and no subagent the owner removed.
export function install(
  {
    root = ROOT,
    home = homedir(),
    skills,
    dryRun = false,
    refresh = false,
  }: InstallOptions = {},
): Report {
  const version = packageVersion(root);
  const t = targets(home);
  const report = emptyReport("install", version, dryRun);
  const packaged = packagedSkills(root);
  const names = skills ?? packaged;
  const unknown = names.filter((name) => !packaged.includes(name));
  if (unknown.length) throw new Error(`Unknown skills: ${unknown.join(", ")}`);

  const found = readState(t);
  if (found === "foreign") {
    throw new Error(
      `${t.root} was not created by pstack-orca. Move it away, then install again.`,
    );
  }
  const state: State = found ?? {
    package: PACKAGE,
    version: null,
    selection: "all",
    links: [],
    agents: {},
  };
  if (!refresh) {
    // Why: a later partial install keeps "all", so updates still bring new skills to an owner who took them all.
    state.selection = !skills || (found && state.selection === "all")
      ? "all"
      : [
        ...new Set([
          ...(state.selection === "all" ? [] : state.selection),
          ...skills,
        ]),
      ];
  }
  const save = () => {
    if (!dryRun) writeJson(join(t.root, MARKER), state);
  };
  let library = join(t.versions, version);
  if (!dryRun) {
    mkdirSync(t.versions, { recursive: true });
    save();
    removeLeftovers(t.versions);
    removeLeftovers(t.shared);
    library = placeLibrary(root, t, version);
  }

  const agentHomes = t.links.filter((target) => isFolder(target.home));
  for (const name of names) {
    const dest = join(t.shared, name);
    const marker = copyMarker(dest);
    if (kind(dest) !== "none" && !marker) {
      report.skipped.push({ path: dest, reason: "not created by pstack-orca" });
      continue;
    }
    const changed = marker ? changes(dest, marker.files) : [];
    if (changed.length) {
      report.skipped.push({
        path: dest,
        reason: `holds files you added or changed: ${
          changed.slice(0, 3).join(", ")
        }`,
      });
      continue;
    }
    if (!dryRun) {
      mkdirSync(t.shared, { recursive: true });
      const next = sibling(dest, STAGING);
      try {
        const inLibrary = join(library, "skills", name);
        const files: Inventory = {};
        copyEntry(
          join(root, "skills", name),
          next,
          "",
          files,
          (rel, text) =>
            rewriteLinks(text, join(inLibrary, dirname(rel)), inLibrary),
        );
        writeJson(join(next, MARKER), {
          package: PACKAGE,
          version,
          skill: name,
          library,
          files,
        });
        swapIn(next, dest);
      } finally {
        rmSync(next, { recursive: true, force: true });
      }
    }
    report[marker ? "updated" : "added"].push(name);

    for (const target of agentHomes) {
      const link = join(target.skills, name);
      const recorded = state.links.findIndex((l) => l.path === link);
      if (linksTo(link, dest)) continue;
      if (recorded >= 0) state.links.splice(recorded, 1);
      if (kind(link) !== "none") {
        report.skipped.push({ path: link, reason: "already exists" });
        continue;
      }
      // Why: on refresh, an updated skill without its link means the owner removed the link.
      if (refresh && marker) continue;
      if (!dryRun) {
        mkdirSync(target.skills, { recursive: true });
        symlinkSync(dest, link, symlinkType);
      }
      state.links.push({ path: link, target: dest });
      report.linked.push(link);
    }
    save();
  }

  if (isFolder(t.subagents.home)) {
    for (const file of packagedAgents(root)) {
      const dest = join(t.subagents.folder, file);
      const recorded = state.agents[dest];
      const state0 = kind(dest);
      if (state0 !== "none") {
        if (
          !recorded || state0 !== "file" ||
          sha(readFileSync(dest)) !== recorded
        ) {
          delete state.agents[dest];
          report.skipped.push({
            path: dest,
            reason: recorded
              ? "changed since pstack-orca wrote it"
              : "not created by pstack-orca",
          });
          continue;
        }
      } else if (refresh) {
        delete state.agents[dest];
        continue;
      }
      const text = rewriteLinks(
        readFileSync(join(root, "agents", file), "utf8"),
        join(library, "agents"),
        null,
      );
      if (!dryRun) {
        mkdirSync(t.subagents.folder, { recursive: true });
        const next = sibling(dest, STAGING);
        writeFileSync(next, text);
        renameSync(next, dest);
      }
      state.agents[dest] = sha(text);
      report.agents.push(dest);
    }
  }

  state.version = version;
  save();
  if (!dryRun) pruneLibraries(t, library, report);
  return report;
}

// Removes library versions no copy uses, unless the owner added or changed files in one.
function pruneLibraries(t: Targets, keep: string | null, report: Report) {
  if (!isFolder(t.versions)) return;
  const used = new Set(ownedCopies(t).map(({ marker }) => marker.library));
  for (const name of readdirSync(t.versions)) {
    const path = join(t.versions, name);
    if (path === keep || used.has(path)) continue;
    const marker = libraryMarker(path);
    const changed = marker ? changes(path, marker.files) : ["(no marker)"];
    if (changed.length) {
      report.skipped.push({
        path,
        reason: `holds files you added or changed: ${
          changed.slice(0, 3).join(", ")
        }`,
      });
      continue;
    }
    if (!report.dryRun) rmSync(path, { recursive: true, force: true });
    report.removed.push(path);
  }
}

function removeIfEmpty(path: string) {
  try {
    if (kind(path) === "dir" && readdirSync(path).length === 0) rmdirSync(path);
  } catch {
    // Someone else is using the folder; leaving it is harmless.
  }
}

// Removes what install wrote and nobody changed since: links, copies, subagents and library versions.
export function uninstall(
  { root = ROOT, home = homedir(), dryRun = false }: Options = {},
): Report {
  const t = targets(home);
  const report = emptyReport("uninstall", packageVersion(root), dryRun);
  const found = readState(t);
  const state = found === "foreign" ? null : found;
  const remove = (path: string) => {
    if (!dryRun) rmSync(path, { recursive: true, force: true });
    report.removed.push(path);
  };
  for (const link of state?.links ?? []) {
    if (linksTo(link.path, link.target)) remove(link.path);
  }
  const kept = new Set<string>();
  for (const { name, marker } of ownedCopies(t)) {
    const dest = join(t.shared, name);
    const changed = changes(dest, marker.files);
    if (changed.length) {
      kept.add(marker.library);
      report.skipped.push({
        path: dest,
        reason: `holds files you added or changed: ${
          changed.slice(0, 3).join(", ")
        }`,
      });
    } else remove(dest);
  }
  for (const [path, hash] of Object.entries(state?.agents ?? {})) {
    if (kind(path) === "file" && sha(readFileSync(path)) === hash) {
      remove(path);
    } else if (kind(path) !== "none") {
      report.skipped.push({
        path,
        reason: "changed since pstack-orca wrote it",
      });
    }
  }
  if (isFolder(t.versions)) {
    for (const name of readdirSync(t.versions)) {
      const path = join(t.versions, name);
      if (kept.has(path) || name.startsWith(STAGING) || name.startsWith(OLD)) {
        continue;
      }
      const marker = libraryMarker(path);
      const changed = marker ? changes(path, marker.files) : ["(no marker)"];
      if (changed.length) {
        report.skipped.push({
          path,
          reason: "holds files you added or changed",
        });
      } else remove(path);
    }
  }
  if (state && !dryRun) {
    removeLeftovers(t.versions);
    removeLeftovers(t.shared);
    if (kept.size === 0) rmSync(join(t.root, MARKER), { force: true });
    removeIfEmpty(t.versions);
    removeIfEmpty(t.root);
  }
  return report;
}

export function status(
  { root = ROOT, home = homedir() }: Options = {},
): Status {
  const t = targets(home);
  const found = readState(t);
  const state = found === "foreign" ? null : found;
  const owned = ownedCopies(t);
  const names = new Set(owned.map(({ name }) => name));
  const ownedAgent = ([path, hash]: [string, string]) =>
    kind(path) === "file" && sha(readFileSync(path)) === hash;
  return {
    version: packageVersion(root),
    library: t.root,
    libraryVersion: state?.version ?? null,
    shared: t.shared,
    installed: owned.map(({ name, marker }) => ({
      name,
      version: marker.version,
      changed: changes(join(t.shared, name), marker.files).length > 0,
    })),
    missing: packagedSkills(root).filter((name) => !names.has(name)),
    agents: t.links.map((target) => ({
      agent: target.agent,
      skills: target.skills,
      present: isFolder(target.home),
      linked:
        (state?.links ?? []).filter((l) =>
          inside(l.path, target.skills) && linksTo(l.path, l.target)
        ).length,
    })),
    subagents: {
      folder: t.subagents.folder,
      present: isFolder(t.subagents.home),
      installed: Object.entries(state?.agents ?? {}).filter(ownedAgent).map((
        [path],
      ) => basename(path)),
    },
  };
}

// Refreshes what an older version installed. Orca replaces the plugin's files on update but runs none of them, so
// the worker starting is the first moment the new skills can reach the agents. Does nothing before an install.
// Skills new in this version are added when the owner installed all of them; ones the owner removed stay removed.
export function autoUpdate(
  { root = ROOT, home = homedir() }: Options = {},
): Report | null {
  const version = packageVersion(root);
  const t = targets(home);
  const state = readState(t);
  if (!state || state === "foreign") return null;
  const owned = ownedCopies(t);
  const stale = state.version !== version ||
    owned.some(({ marker }) => marker.version !== version);
  if (!stale) return null;
  const packaged = packagedSkills(root);
  const names = new Set(owned.map(({ name }) => name));
  const previous = state.version
    ? libraryMarker(join(t.versions, state.version))
    : null;
  if (state.selection === "all" && previous) {
    const before = new Set(
      Object.keys(previous.files).filter((f) => f.startsWith("skills/")).map((
        f,
      ) => f.split("/")[1]),
    );
    for (const name of packaged) if (!before.has(name)) names.add(name);
  }
  return install({
    root,
    home,
    skills: packaged.filter((name) => names.has(name)),
    refresh: true,
  });
}

export function summarize(report: Report): string {
  const lines: string[] = [];
  const count = (
    [past, base]: [string, string],
    items: string[],
    noun: string,
  ) => {
    if (!items.length) return;
    const verb = report.dryRun ? `Would ${base}` : past;
    lines.push(`${verb} ${items.length} ${noun}`);
  };
  count(["Added", "add"], report.added, "skills");
  count(["Updated", "update"], report.updated, "skills");
  count(["Linked", "link"], report.linked, "skill folders");
  count(["Wrote", "write"], report.agents, "Claude Code subagents");
  count(["Removed", "remove"], report.removed, "entries");
  if (!lines.length) lines.push("Nothing to change.");
  for (const { path, reason } of report.skipped) {
    lines.push(`Kept ${path}: ${reason}`);
  }
  return lines.join("\n");
}

export function describe(s: Status): string {
  const lines = [
    `pstack-orca ${s.version}: ${s.installed.length} skills in ${s.shared}`,
  ];
  const stale = s.installed.filter((copy) => copy.version !== s.version);
  if (stale.length || (s.libraryVersion && s.libraryVersion !== s.version)) {
    lines.push(
      'Installed files are from an older version. Run "pstack-orca: Install or update skills".',
    );
  }
  const changed = s.installed.filter((copy) => copy.changed);
  if (changed.length) {
    lines.push(
      `Kept as you changed them: ${changed.map((c) => c.name).join(", ")}`,
    );
  }
  if (s.missing.length) lines.push(`Not installed: ${s.missing.join(", ")}`);
  for (const agent of s.agents) {
    lines.push(
      agent.present
        ? `${agent.agent}: ${agent.linked} links in ${agent.skills}`
        : `${agent.agent}: not found on this machine`,
    );
  }
  if (s.subagents.present) {
    lines.push(
      `Claude Code subagents: ${
        s.subagents.installed.join(", ") || "none"
      } in ${s.subagents.folder}`,
    );
  }
  return lines.join("\n");
}
