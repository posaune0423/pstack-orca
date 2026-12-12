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
import process from "node:process";
import { fileURLToPath } from "node:url";
import { threadId } from "node:worker_threads";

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
// Siblings this plugin creates while it swaps an entry. The state file records each one before it exists; a later run
// removes a leftover only when it holds nothing but what this plugin wrote.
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
  journal: Txn[];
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

// Replaced in one rename, through a new temporary file next to it. `wx` creates the file or fails: it never writes
// through a link or into a file someone else made.
function writeJson(path: string, value: unknown) {
  const next = `${path}.${randomBytes(4).toString("hex")}.tmp`;
  writeFileSync(next, JSON.stringify(value, null, 2) + "\n", { flag: "wx" });
  try {
    renameSync(next, path);
  } catch (error) {
    rmSync(next, { force: true });
    throw error;
  }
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
  if (!isFolder(t.root)) return "foreign";
  const state = readJson<State>(join(t.root, MARKER));
  // Only the state file makes the folder this plugin's; an empty folder is free to take.
  if (state?.package !== PACKAGE) {
    return readdirSync(t.root).length ? "foreign" : null;
  }
  return {
    ...state,
    selection: state.selection ?? "all",
    links: state.links ?? [],
    agents: state.agents ?? {},
    journal: state.journal ?? [],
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

// A swap in progress, recorded in the state file before any of its paths exists, so that a later run can finish
// or undo it. Nothing is ever removed because of its name alone: only paths a journal entry names.
type Txn = {
  dest: string;
  staging: string;
  old: string | null;
  skill?: string;
  agent?: boolean;
  hash?: string;
};

// Builds `dest` in a recorded sibling and swaps it in. The old entry stays until the new one is in place, and comes
// back if that fails. Callers pass only a `dest` that is absent or that this plugin wrote and nobody changed.
function publish(
  state: State,
  save: () => void,
  dest: string,
  build: (staging: string) => void,
  extra: Partial<Txn> = {},
) {
  const txn: Txn = {
    dest,
    staging: sibling(dest, STAGING),
    // A file is replaced by one rename; a folder needs the old one moved aside first.
    old: extra.agent || kind(dest) === "none" ? null : sibling(dest, OLD),
    ...extra,
  };
  state.journal.push(txn);
  save();
  const forget = () => {
    state.journal = state.journal.filter((entry) => entry !== txn);
  };
  const undo = (error: unknown) => {
    rmSync(txn.staging, { recursive: true, force: true });
    forget();
    save();
    throw error;
  };
  try {
    build(txn.staging);
  } catch (error) {
    undo(error);
  }
  if (txn.old) renameSync(dest, txn.old);
  try {
    renameSync(txn.staging, dest);
  } catch (error) {
    if (txn.old) renameSync(txn.old, dest);
    undo(error);
  }
  if (txn.old) rmSync(txn.old, { recursive: true, force: true });
  forget();
}

// Whether a leftover of a swap holds only what this plugin wrote: a folder whose marker lists every file in it
// unchanged, or a subagent file with the recorded hash. A folder stopped half built has no marker yet, so nothing
// proves what is in it.
function disposable(path: string, hash?: string): boolean {
  const k = kind(path);
  if (k === "file") return !!hash && sha(readFileSync(path)) === hash;
  if (k !== "dir") return false;
  const m = readJson<{ package?: string; files?: Inventory }>(
    join(path, MARKER),
  );
  return m?.package === PACKAGE && typeof m.files === "object" &&
    changes(path, m.files).length === 0;
}

type Recovery = { interrupted: string[]; kept: Skipped[] };

// Finishes or undoes the swaps an interrupted run recorded. Returns the skills whose first copy never landed, and
// the leftovers it kept because they hold files this plugin did not write or did not finish writing.
function recover(state: State): Recovery {
  const interrupted: string[] = [];
  const kept: Skipped[] = [];
  const discard = (path: string, hash?: string) => {
    if (kind(path) === "none") return;
    if (disposable(path, hash)) rmSync(path, { recursive: true, force: true });
    else {
      kept.push({
        path,
        reason:
          "left by an interrupted install, with files pstack-orca did not write or did not finish writing",
      });
    }
  };
  for (const txn of state.journal) {
    const placed = kind(txn.dest) !== "none";
    if (txn.old && kind(txn.old) !== "none") {
      if (placed) discard(txn.old);
      else renameSync(txn.old, txn.dest);
    }
    discard(txn.staging, txn.hash);
    if (
      txn.agent && txn.hash && kind(txn.dest) === "file" &&
      sha(readFileSync(txn.dest)) === txn.hash
    ) {
      state.agents[txn.dest] = txn.hash;
    }
    if (txn.skill && kind(txn.dest) === "none") interrupted.push(txn.skill);
  }
  state.journal = [];
  return { interrupted, kept };
}

// Each run's lock is its own file, named by a random token that no later run reuses.
const LOCK = ".pstack-orca-lock-";
// A lock being written has no readable owner yet. Past this age, an unreadable file is not a lock.
const UNREADABLE_LOCK_MS = 60 * 1000;

function alive(pid: number): boolean {
  // Why: 0 and negative ids name process groups, not a process.
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process exists but belongs to someone else.
    return (error as { code?: string }).code === "EPERM";
  }
}

const freshState = (): State => ({
  package: PACKAGE,
  version: null,
  selection: [],
  links: [],
  agents: {},
  journal: [],
});

// Makes ~/.pstack-orca this plugin's before anything is written into it: creates it, or takes it when it is empty,
// by creating the state file. A folder holding anything else is the owner's.
function claim(t: Targets) {
  mkdirSync(t.root, { recursive: true });
  if (readState(t) === null) {
    try {
      writeFileSync(
        join(t.root, MARKER),
        JSON.stringify(freshState(), null, 2) + "\n",
        { flag: "wx" },
      );
    } catch (error) {
      if ((error as { code?: string }).code !== "EEXIST") throw error;
    }
  }
  if (readState(t) === "foreign") {
    throw new Error(
      `${t.root} was not created by pstack-orca. Move it away, then install again.`,
    );
  }
}

type LockOwner = { pid: number; thread: number };
type LockFile = LockOwner & { package: string; at: number };

// One install at a time. A run writes its own lock file, then looks at the others: it removes those of processes
// that have exited and stops, removing its own, if any other remains. Of two runs, the one that looks second always
// sees the other's file, so at most one goes on. Both may stop; neither then changes anything.
// Removing a dead process's lock is safe because no other run can ever own that file name; comparing a shared
// file's contents and then removing it is not, since another run may have replaced it in between.
// A peer whose lock disappears while this run looks at it has finished. Any failure removes this run's lock before
// it escapes, so a run that stops never leaves a lock behind a running process.
// `as` and `pause` let a test act as a second process at a chosen step: before reading a peer's lock, or before
// removing a dead one.
export function lock(
  t: Targets,
  as: LockOwner = { pid: process.pid, thread: threadId },
  pause: (step: "read" | "remove", path: string) => void = () => {},
): () => void {
  claim(t);
  const own = join(t.root, `${LOCK}${randomBytes(8).toString("hex")}`);
  const entry: LockFile = { package: PACKAGE, ...as, at: Date.now() };
  writeFileSync(own, JSON.stringify(entry), { flag: "wx" });
  const release = () => rmSync(own, { force: true });
  try {
    const running = runningPeer(t, own, as, pause);
    if (running) {
      throw new Error(
        `Another pstack-orca install is running (${running}). Try again when it finishes.`,
      );
    }
  } catch (error) {
    release();
    throw error;
  }
  return release;
}

// The first lock, other than `own`, held by a running process, described for the owner; null when there is none.
// Removes the locks of processes that have exited.
function runningPeer(
  t: Targets,
  own: string,
  as: LockOwner,
  pause: (step: "read" | "remove", path: string) => void,
): string | null {
  for (const name of readdirSync(t.root)) {
    const path = join(t.root, name);
    if (!name.startsWith(LOCK) || path === own) continue;
    pause("read", path);
    let raw: string, modified: number;
    try {
      if (!lstatSync(path).isFile()) continue;
      raw = readFileSync(path, "utf8");
      modified = statSync(path).mtimeMs;
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") continue;
      throw error;
    }
    let held: Partial<LockFile> | null = null;
    try {
      held = JSON.parse(raw);
    } catch {
      // Being written, or not a lock.
    }
    if (held?.package === PACKAGE && typeof held.pid === "number") {
      // Why: every operation is synchronous, so a lock naming this very thread is a leftover of an earlier process
      // that had the same id. Another thread of this process may be running.
      const leftover = held.pid === as.pid && held.thread === as.thread;
      if (leftover || !alive(held.pid)) {
        pause("remove", path);
        rmSync(path, { force: true });
        continue;
      }
      return `${path}, process ${held.pid}`;
    }
    if (Date.now() - modified < UNREADABLE_LOCK_MS) return path;
  }
  return null;
}

function ownedCopies(t: Targets) {
  if (!isFolder(t.shared)) return [];
  return readdirSync(t.shared).flatMap((name) => {
    const marker = copyMarker(join(t.shared, name));
    return marker ? [{ name, marker }] : [];
  });
}

// The library versions a file links into. Kept subagents and copies keep their libraries.
function linkedLibraries(t: Targets, files: string[]): Set<string> {
  const out = new Set<string>();
  if (!isFolder(t.versions)) return out;
  const versions = readdirSync(t.versions).map((name) =>
    join(t.versions, name)
  );
  for (const file of files) {
    if (!file.endsWith(".md")) continue;
    let text: string;
    try {
      // Follows links: the owner may keep a customized subagent in a dotfiles repository.
      if (!statSync(file).isFile()) continue;
      text = readFileSync(file, "utf8");
    } catch {
      // Why: what an unreadable subagent links to is unknown, so every library stays.
      for (const v of versions) out.add(v);
      continue;
    }
    for (const v of versions) {
      if (text.includes(v.split(sep).join("/") + "/")) out.add(v);
    }
  }
  return out;
}

function agentFiles(t: Targets): string[] {
  return isFolder(t.subagents.folder)
    ? readdirSync(t.subagents.folder).map((f) => join(t.subagents.folder, f))
    : [];
}

const symlinkType = process.platform === "win32" ? "junction" : "dir";

// Builds the library for this version beside the old one and swaps it in. Returns its path.
function placeLibrary(
  root: string,
  t: Targets,
  version: string,
  state: State,
  save: () => void,
): string {
  const library = join(t.versions, version);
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
  publish(state, save, library, (next) => {
    const files: Inventory = {};
    for (const item of SHIPPED) {
      if (existsSync(join(root, item))) copyEntry(root, next, item, files);
    }
    writeFileSync(
      join(next, MARKER),
      JSON.stringify({ package: PACKAGE, version, files }, null, 2) + "\n",
    );
  });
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
  if (readState(t) === "foreign") {
    throw new Error(
      `${t.root} was not created by pstack-orca. Move it away, then install again.`,
    );
  }
  const unlock = dryRun ? () => {} : lock(t);
  try {
    return installLocked(
      root,
      t,
      version,
      names,
      skills,
      dryRun,
      refresh,
      report,
    );
  } finally {
    unlock();
  }
}

function installLocked(
  root: string,
  t: Targets,
  version: string,
  names: string[],
  skills: string[] | undefined,
  dryRun: boolean,
  refresh: boolean,
  report: Report,
): Report {
  const found = readState(t) as State | null;
  const state: State = found ?? freshState();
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
    report.skipped.push(...recover(state).kept);
    mkdirSync(t.versions, { recursive: true });
    save();
    library = placeLibrary(root, t, version, state, save);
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
      publish(state, save, dest, (next) => {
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
        writeFileSync(
          join(next, MARKER),
          JSON.stringify(
            { package: PACKAGE, version, skill: name, library, files },
            null,
            2,
          ) + "\n",
        );
      }, { skill: name });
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
      // Recorded first, so a link made just before a crash is still known to be ours.
      state.links.push({ path: link, target: dest });
      save();
      if (!dryRun) {
        mkdirSync(target.skills, { recursive: true });
        symlinkSync(dest, link, symlinkType);
      }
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
      const hash = sha(text);
      if (!dryRun) {
        mkdirSync(t.subagents.folder, { recursive: true });
        publish(state, save, dest, (next) => writeFileSync(next, text), {
          agent: true,
          hash,
        });
      }
      state.agents[dest] = hash;
      save();
      report.agents.push(dest);
    }
  }

  state.version = version;
  save();
  if (!dryRun) pruneLibraries(t, library, report);
  return report;
}

// Removes library versions nothing links into, unless the owner added or changed files in one.
function pruneLibraries(t: Targets, keep: string | null, report: Report) {
  if (!isFolder(t.versions)) return;
  const used = new Set([
    ...ownedCopies(t).map(({ marker }) => marker.library),
    ...linkedLibraries(t, agentFiles(t)),
  ]);
  for (const name of readdirSync(t.versions)) {
    const path = join(t.versions, name);
    if (path === keep || used.has(path)) continue;
    const marker = libraryMarker(path);
    const changed = marker ? changes(path, marker.files) : ["(no marker)"];
    if (changed.length) {
      report.skipped.push({
        path,
        reason: marker
          ? `holds files you added or changed: ${
            changed.slice(0, 3).join(", ")
          }`
          : "not created by pstack-orca",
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
  const unlock = state && !dryRun ? lock(t) : () => {};
  try {
    if (state && !dryRun) {
      report.skipped.push(...recover(state).kept);
      writeJson(join(t.root, MARKER), state);
    }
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
    const removing = new Set<string>();
    for (const [path, hash] of Object.entries(state?.agents ?? {})) {
      if (kind(path) === "file" && sha(readFileSync(path)) === hash) {
        removing.add(path);
        remove(path);
      } else if (kind(path) !== "none") {
        report.skipped.push({
          path,
          reason: "changed since pstack-orca wrote it",
        });
      }
    }
    for (
      const v of linkedLibraries(
        t,
        agentFiles(t).filter((f) => !removing.has(f)),
      )
    ) kept.add(v);
    if (isFolder(t.versions)) {
      for (const name of readdirSync(t.versions)) {
        const path = join(t.versions, name);
        if (kept.has(path)) continue;
        const marker = libraryMarker(path);
        const changed = marker ? changes(path, marker.files) : ["(no marker)"];
        if (changed.length) {
          report.skipped.push({
            path,
            reason: marker
              ? "holds files you added or changed"
              : "not created by pstack-orca",
          });
        } else remove(path);
      }
    }
    if (state && !dryRun) {
      if (kept.size === 0) rmSync(join(t.root, MARKER), { force: true });
      removeIfEmpty(t.versions);
    }
  } finally {
    unlock();
  }
  if (state && !dryRun) removeIfEmpty(t.root);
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
  const found = readState(t);
  if (!found || found === "foreign") return null;
  // A folder claimed by an install that never got as far as a swap holds nothing to refresh.
  if (found.version === null && !found.journal.length) return null;
  // Why first: a swap an earlier worker left half done must not read as a skill the owner removed.
  const unlock = lock(t);
  let interrupted: string[];
  let kept: Skipped[];
  let state: State;
  try {
    state = readState(t) as State;
    ({ interrupted, kept } = recover(state));
    writeJson(join(t.root, MARKER), state);
  } finally {
    unlock();
  }
  const owned = ownedCopies(t);
  const stale = state.version !== version || interrupted.length > 0 ||
    owned.some(({ marker }) => marker.version !== version);
  if (!stale) {
    if (!kept.length) return null;
    const report = emptyReport("install", version, false);
    report.skipped.push(...kept);
    return report;
  }
  const packaged = packagedSkills(root);
  const names = new Set([...owned.map(({ name }) => name), ...interrupted]);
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
  const report = install({
    root,
    home,
    skills: packaged.filter((name) => names.has(name)),
    refresh: true,
  });
  report.skipped.unshift(...kept);
  return report;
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
