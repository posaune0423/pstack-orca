// Places this package on the machine for every coding agent Orca runs.
//
// - The library, ~/.pstack-orca, holds one full copy of the skills, agents, docs and vendored sources. Skills link
//   to shared files such as docs/harness/runtime.md by relative paths, which only resolve inside a full tree.
// - Each skill is copied into ~/.agents/skills, the shared folder Orca's own skill installer uses for Claude Code,
//   Codex, Cursor and Gemini CLI. Links that leave the skill folder are rewritten to absolute library paths.
// - Agents whose skills folder is elsewhere (Antigravity, Grok) get a link to the shared copy when they are present.
// - Claude Code subagents such as poteto-agent, which poteto-mode delegates to, go to ~/.claude/agents.
//
// A marker records what this plugin wrote. Anything else is the owner's: it is reported and never replaced.
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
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
export const AGENT_MARK =
  "<!-- Installed by the pstack-orca Orca plugin. Delete this line to keep the file out of its updates. -->";
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Why these: skills and agents link into bots/, docs/ and vendor/, and the README and license travel with them.
const SHIPPED = [
  "skills",
  "agents",
  "bots",
  "docs",
  "vendor",
  "README.md",
  "LICENSE",
];
const JUNK = new Set([".DS_Store", "__pycache__", "node_modules"]);
const LINK = /\]\(([^)\s]+)\)/g;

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
  installed: { name: string; version: string }[];
  missing: string[];
  agents: AgentLinks[];
  subagents: { folder: string; present: boolean; installed: string[] };
};
type Marker = { package: string; version: string; skill?: string };
type Kind = "none" | "link" | "dir" | "file";

export function targets(home = homedir()) {
  return {
    library: join(home, ".pstack-orca"),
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

function kind(path: string): Kind {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return "link";
    return stat.isDirectory() ? "dir" : "file";
  } catch {
    return "none";
  }
}

function readMarker(dir: string): Marker | null {
  if (kind(dir) !== "dir" || kind(join(dir, MARKER)) !== "file") return null;
  try {
    const marker = JSON.parse(readFileSync(join(dir, MARKER), "utf8"));
    return marker?.package === PACKAGE && typeof marker.version === "string"
      ? marker
      : null;
  } catch {
    return null;
  }
}

// The marker of a skill copy this plugin wrote, or null for anything the owner put there.
export function ownMarker(dir: string): Marker | null {
  const marker = readMarker(dir);
  return marker?.skill === basename(dir) ? marker : null;
}

function libraryMarker(dir: string): Marker | null {
  const marker = readMarker(dir);
  return marker && marker.skill === undefined ? marker : null;
}

function ownsAgent(path: string): boolean {
  return kind(path) === "file" &&
    readFileSync(path, "utf8").trimEnd().endsWith(AGENT_MARK);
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

function markdownFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.isFile() && entry.name.endsWith(".md") ? [path] : [];
  });
}

const copy = (source: string, dest: string) =>
  cpSync(source, dest, {
    recursive: true,
    filter: (path) => !JUNK.has(basename(path)),
  });

function writeMarker(dir: string, marker: Marker) {
  writeFileSync(join(dir, MARKER), JSON.stringify(marker, null, 2) + "\n");
}

function copySkill(
  source: string,
  dest: string,
  inLibrary: string,
  marker: Marker,
) {
  copy(source, dest);
  for (const file of markdownFiles(dest)) {
    const from = join(inLibrary, relative(dest, dirname(file)));
    const text = readFileSync(file, "utf8");
    const next = rewriteLinks(text, from, inLibrary);
    if (next !== text) writeFileSync(file, next);
  }
  writeMarker(dest, marker);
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

function ownedCopies(home: string) {
  const { shared } = targets(home);
  if (kind(shared) !== "dir") return [];
  return readdirSync(shared).flatMap((name) => {
    const marker = ownMarker(join(shared, name));
    return marker ? [{ name, version: marker.version }] : [];
  });
}

const symlinkType = process.platform === "win32" ? "junction" : "dir";

export function install(
  { root = ROOT, home = homedir(), skills, dryRun = false }: Options = {},
): Report {
  const version = packageVersion(root);
  const t = targets(home);
  const report = emptyReport("install", version, dryRun);
  const packaged = packagedSkills(root);
  const names = skills ?? packaged;
  const unknown = names.filter((name) => !packaged.includes(name));
  if (unknown.length) throw new Error(`Unknown skills: ${unknown.join(", ")}`);
  if (kind(t.library) !== "none" && !libraryMarker(t.library)) {
    throw new Error(
      `${t.library} was not created by pstack-orca. Move it away, then install again.`,
    );
  }
  if (!dryRun) {
    rmSync(t.library, { recursive: true, force: true });
    mkdirSync(t.library, { recursive: true });
    for (const item of SHIPPED) {
      if (existsSync(join(root, item))) {
        copy(join(root, item), join(t.library, item));
      }
    }
    writeMarker(t.library, { package: PACKAGE, version });
  }

  const linkTargets = t.links.filter((link) => kind(link.home) === "dir");
  for (const name of names) {
    const dest = join(t.shared, name);
    const state = kind(dest);
    if (state !== "none" && !ownMarker(dest)) {
      report.skipped.push({ path: dest, reason: "not created by pstack-orca" });
      continue;
    }
    if (!dryRun) {
      mkdirSync(t.shared, { recursive: true });
      rmSync(dest, { recursive: true, force: true });
      copySkill(
        join(root, "skills", name),
        dest,
        join(t.library, "skills", name),
        {
          package: PACKAGE,
          version,
          skill: name,
        },
      );
    }
    report[state === "none" ? "added" : "updated"].push(name);
    for (const target of linkTargets) {
      const link = join(target.skills, name);
      if (linksTo(link, dest)) continue;
      if (kind(link) !== "none") {
        report.skipped.push({ path: link, reason: "already exists" });
        continue;
      }
      if (!dryRun) {
        mkdirSync(target.skills, { recursive: true });
        symlinkSync(dest, link, symlinkType);
      }
      report.linked.push(link);
    }
  }

  if (kind(t.subagents.home) === "dir") {
    for (const file of packagedAgents(root)) {
      const dest = join(t.subagents.folder, file);
      if (kind(dest) !== "none" && !ownsAgent(dest)) {
        report.skipped.push({
          path: dest,
          reason: "not created by pstack-orca",
        });
        continue;
      }
      if (!dryRun) {
        const text = readFileSync(join(root, "agents", file), "utf8");
        const body = rewriteLinks(text, join(t.library, "agents"), null);
        mkdirSync(t.subagents.folder, { recursive: true });
        writeFileSync(dest, `${body.trimEnd()}\n\n${AGENT_MARK}\n`);
      }
      report.agents.push(dest);
    }
  }
  return report;
}

// Removes what install wrote: links to the shared copies, the copies, the subagents and the library.
export function uninstall(
  { root = ROOT, home = homedir(), dryRun = false }: Options = {},
): Report {
  const t = targets(home);
  const report = emptyReport("uninstall", packageVersion(root), dryRun);
  const remove = (path: string, recursive = false) => {
    if (!dryRun) rmSync(path, { recursive, force: true });
    report.removed.push(path);
  };
  for (const { name } of ownedCopies(home)) {
    const dest = join(t.shared, name);
    for (const target of t.links) {
      const link = join(target.skills, name);
      if (linksTo(link, dest)) remove(link);
    }
    remove(dest, true);
  }
  if (kind(t.subagents.folder) === "dir") {
    for (const file of readdirSync(t.subagents.folder)) {
      const path = join(t.subagents.folder, file);
      if (ownsAgent(path)) remove(path);
    }
  }
  if (libraryMarker(t.library)) remove(t.library, true);
  return report;
}

export function status(
  { root = ROOT, home = homedir() }: Options = {},
): Status {
  const t = targets(home);
  const owned = ownedCopies(home);
  const names = new Set(owned.map(({ name }) => name));
  const folder = t.subagents.folder;
  return {
    version: packageVersion(root),
    library: t.library,
    libraryVersion: libraryMarker(t.library)?.version ?? null,
    shared: t.shared,
    installed: owned,
    missing: packagedSkills(root).filter((name) => !names.has(name)),
    agents: t.links.map((target) => ({
      agent: target.agent,
      skills: target.skills,
      present: kind(target.home) === "dir",
      linked:
        owned.filter(({ name }) =>
          linksTo(join(target.skills, name), join(t.shared, name))
        ).length,
    })),
    subagents: {
      folder,
      present: kind(t.subagents.home) === "dir",
      installed: kind(folder) === "dir"
        ? readdirSync(folder).filter((f) => ownsAgent(join(folder, f)))
        : [],
    },
  };
}

// Refreshes what an older version installed. Orca replaces the plugin's files on update but runs none of them, so
// the worker starting is the first moment the new skills can reach the agents. Does nothing before an install.
export function autoUpdate(
  { root = ROOT, home = homedir() }: Options = {},
): Report | null {
  const version = packageVersion(root);
  const owned = ownedCopies(home);
  const library = libraryMarker(targets(home).library);
  const stale = library && library.version !== version ||
    owned.some((copy) => copy.version !== version);
  if (!stale) return null;
  const packaged = new Set(packagedSkills(root));
  return install({
    root,
    home,
    skills: owned.map(({ name }) => name).filter((name) => packaged.has(name)),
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
    lines.push(`Skipped ${path}: ${reason}`);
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
