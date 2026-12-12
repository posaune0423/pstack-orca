import { decode, fail, join, ROOT, UsageError } from "./package.ts";

export const REPOSITORY = "posaune0423/pstack-orca";
const URL = "https://github.com/" + REPOSITORY;
const TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const MAIN = "origin/main";
const PLUGIN = ".claude-plugin/plugin.json";
const ORCA = ["orca", "orca-plugin.json"];

export function parseTag(tag: string): [number, number, number] | null {
  const m = tag.match(TAG);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
export function compareTags(a: string, b: string) {
  const x = parseTag(a)!, y = parseTag(b)!;
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}
function tagOf(version: string) {
  const tag = "v" + version;
  if (!parseTag(tag)) throw new UsageError("Not a version X.Y.Z: " + version);
  return tag;
}

export interface Result {
  ok: boolean;
  out: string;
  err: string;
}
/** Runs one external command; `tag` takes these so tests can stub git and gh. */
export type Exec = (args: string[]) => Result;

function run(root: string, args: string[], cmd = "git"): Result {
  const r = new Deno.Command(cmd, { args, cwd: root, stderr: "piped" })
    .outputSync();
  return { ok: r.success, out: decode(r.stdout), err: decode(r.stderr) };
}
export function git(root: string, ...args: string[]) {
  const r = run(root, args);
  if (!r.ok) throw Error("git " + args.join(" ") + ": " + r.err.trim());
  return r.out;
}
const lines = (s: string) => s.split("\n").filter(Boolean);
function show(root: string, tag: string, path: string) {
  const r = run(root, ["show", tag + ":" + path]);
  return r.ok ? r.out : null;
}

export function tags(root: string) {
  return lines(git(root, "tag", "--list", "v*")).filter((t) => parseTag(t))
    .sort(compareTags);
}
/** The highest `vX.Y.Z` tag below `tag`, or null for the first release. */
export function previousTag(root: string, tag: string) {
  return tags(root).filter((t) => compareTags(t, tag) < 0).at(-1) ?? null;
}

export interface Commit {
  sha: string;
  short: string;
  subject: string;
  type: string | null;
  scope: string | null;
  breaking: boolean;
}
export function parseCommit(
  sha: string,
  subject: string,
  body = "",
): Commit {
  const m = subject.match(/^(\w+)(?:\(([^)]*)\))?(!)?: /);
  return {
    sha,
    short: sha.slice(0, 7),
    subject,
    type: m ? m[1].toLowerCase() : null,
    scope: m?.[2] ?? null,
    breaking: !!m?.[3] || /^BREAKING[ -]CHANGE:/m.test(body),
  };
}
/** Commits the release workflow writes itself never appear in notes. */
export const skipped = (c: Commit) =>
  (c.type === "docs" && c.scope === "changelog") ||
  (c.type === "chore" && c.scope === "release");

export function commits(root: string, range: string, paths: string[] = []) {
  const out = git(
    root,
    "log",
    "--no-merges",
    "--format=%H%x1f%s%x1f%b%x1e",
    range,
    "--",
    ...paths,
  );
  return out.split("\x1e").map((r) => r.trim()).filter(Boolean).map((r) => {
    const [sha, subject, body] = r.split("\x1f");
    return parseCommit(sha, subject, body);
  }).filter((c) => !skipped(c));
}

export const GROUPS: [string, string[]][] = [
  ["Features", ["feat"]],
  ["Fixes", ["fix"]],
  ["Performance", ["perf"]],
  ["Refactoring", ["refactor"]],
  ["Documentation", ["docs"]],
  ["Maintenance", ["test", "chore", "ci", "build", "style"]],
];
export function groupCommits(list: Commit[]) {
  const known = new Set(GROUPS.flatMap(([, types]) => types));
  return [
    ...GROUPS.map(([title, types]) =>
      [title, list.filter((c) => types.includes(c.type ?? ""))] as const
    ),
    ["Other", list.filter((c) => !known.has(c.type ?? ""))] as const,
  ].filter(([, cs]) => cs.length);
}
export const commitLine = (c: Commit) =>
  "- " + (c.breaking ? "**BREAKING** " : "") + c.subject + " (" + c.short +
  ")";

function folders(root: string, rev: string, dir: string) {
  return new Set(
    lines(git(root, "ls-tree", "-d", "--name-only", rev, dir + "/")).map((p) =>
      p.slice(dir.length + 1)
    ),
  );
}
export interface PartChanges {
  added: string[];
  removed: string[];
  updated: string[];
}
/** Changed folders under `dir` between two tags, by name. */
export function partChanges(
  root: string,
  previous: string,
  tag: string,
  dir: string,
): PartChanges {
  const before = folders(root, previous, dir), after = folders(root, tag, dir);
  const touched = new Set(
    lines(git(root, "diff", "--name-status", previous, tag, "--", dir + "/"))
      .flatMap((l) => l.split("\t").slice(1))
      .map((p) => p.split("/"))
      .filter((p) => p[0] === dir && p.length > 2).map((p) => p[1]),
  );
  const names = [...touched].sort();
  return {
    added: names.filter((n) => after.has(n) && !before.has(n)),
    removed: names.filter((n) => before.has(n) && !after.has(n)),
    updated: names.filter((n) => before.has(n) && after.has(n)),
  };
}

/**
 * Changed files per upstream source under `vendor/` between two tags. Skills
 * wrap these originals, so a change here changes the skills without touching
 * `skills/`.
 */
export function upstreamChanges(root: string, previous: string, tag: string) {
  const counts: Record<string, number> = {};
  for (
    const path of lines(
      git(root, "diff", "--name-only", previous, tag, "--", "vendor/"),
    )
  ) {
    const p = path.split("/");
    const source = ["pstack", "grok-bots", "grok-bot-motion"].includes(p[1]) &&
        p.length > 2
      ? p.slice(0, 2).join("/")
      : p[1] === "lauren" && p.length > 3
      ? p.slice(0, 3).join("/")
      : null;
    if (source) counts[source] = (counts[source] ?? 0) + 1;
  }
  return counts;
}

/** The version bump alone does not count as a change to the plugin. */
function orcaChanged(root: string, previous: string, tag: string) {
  const manifest = (rev: string) => {
    const text = show(root, rev, "orca-plugin.json");
    return text ? JSON.stringify({ ...JSON.parse(text), version: null }) : null;
  };
  return git(root, "diff", "--name-only", previous, tag, "--", "orca/")
        .trim() !== "" || manifest(previous) !== manifest(tag);
}

export interface Release {
  tag: string;
  previous: string | null;
  date: string;
  commits: Commit[];
  skills: PartChanges | number;
  /** Changed files per upstream source in `vendor/`; empty for the first tag. */
  upstream: Record<string, number>;
  bots: PartChanges | string[];
  shareLinks: Record<string, string>;
  orca: { present: boolean; changed: boolean; commits: Commit[] };
}
export function release(root: string, tag: string): Release {
  if (!parseTag(tag)) throw new UsageError("Not a release tag vX.Y.Z: " + tag);
  git(root, "rev-parse", "--verify", "--quiet", tag + "^{commit}");
  const previous = previousTag(root, tag),
    range = previous ? previous + ".." + tag : tag;
  const links = show(root, tag, "scripts/lauren-bots.json");
  const orcaCommits = commits(root, range, ORCA);
  return {
    tag,
    previous,
    date: git(root, "log", "-1", "--format=%cs", tag).trim(),
    commits: commits(root, range),
    skills: previous
      ? partChanges(root, previous, tag, "skills")
      : folders(root, tag, "skills").size,
    upstream: previous ? upstreamChanges(root, previous, tag) : {},
    bots: previous
      ? partChanges(root, previous, tag, "bots")
      : [...folders(root, tag, "bots")].sort(),
    shareLinks: links ? JSON.parse(links).shareLinks ?? {} : {},
    orca: {
      present: show(root, tag, "orca-plugin.json") !== null,
      changed: previous
        ? orcaChanged(root, previous, tag)
        : orcaCommits.length > 0,
      commits: orcaCommits,
    },
  };
}

const names = (list: string[]) => list.map((n) => "`" + n + "`").join(", ");
function changeLines(c: PartChanges, item: (n: string) => string) {
  return ([["Added", c.added], ["Removed", c.removed], [
    "Updated",
    c.updated,
  ]] as const).filter(([, l]) => l.length).map(([label, l]) =>
    "- " + label + ": " + l.map(item).join(", ")
  );
}

/** Release notes in Markdown. `level` is the depth of the top headings. */
export function renderNotes(
  r: Release,
  options: { install?: boolean; level?: number } = {},
) {
  const h = (n: number, title: string) =>
    "#".repeat((options.level ?? 2) + n) + " " + title;
  const out: string[] = [];
  if (options.install ?? true) {
    out.push(
      h(0, "Install"),
      "",
      "- Skills: `npx skills add " + REPOSITORY +
        "`, or in Claude Code `/plugin marketplace add " + REPOSITORY +
        "` and then `/plugin install pstack-orca@pstack-orca`.",
      "- Orca plugin: `orca plugin install " + REPOSITORY + "@" + r.tag + "`.",
      "- Bots: open a share link from the [bot table in the README](" + URL +
        "/blob/" + r.tag + "/README.md#bots).",
      "",
    );
  }
  const link = (id: string) =>
    r.shareLinks[id] ? "[`" + id + "`](" + r.shareLinks[id] + ")" : "`" + id +
      "` (no share link)";
  const upstream = Object.entries(r.upstream).sort(([a], [b]) => a < b ? -1 : 1)
    .map(([source, n]) => source + " (" + n + (n === 1 ? " file)" : " files)"));
  const skills = typeof r.skills === "number"
    ? ["- First release with " + r.skills + " skills."]
    : changeLines(r.skills, (n) => "`" + n + "`");
  if (upstream.length) {
    skills.push("- Upstream sources changed: " + upstream.join(", "));
  }
  const changed = r.bots;
  const bots = Array.isArray(changed)
    ? [
      "- First release with " + changed.length + " bot templates: " +
      changed.map(link).join(", ") + ".",
    ]
    : changeLines(
      changed,
      (n) => changed.removed.includes(n) ? names([n]) : link(n),
    );
  const orca = !r.orca.present
    ? ["- No Orca plugin at this tag."]
    : !r.orca.changed
    ? ["- No changes to `orca/` or `orca-plugin.json`."]
    : [
      r.previous
        ? "- `orca/` or `orca-plugin.json` changed in these commits:"
        : "- First release of the Orca plugin, built in these commits:",
      ...r.orca.commits.map((c) => "  " + commitLine(c)),
    ];
  out.push(
    h(0, "What changed"),
    "",
    h(1, "Skills"),
    "",
    ...(skills.length ? skills : ["- No changes."]),
    "",
    h(1, "Bots"),
    "",
    ...(bots.length ? bots : ["- No changes."]),
    "",
    h(1, "Orca plugin"),
    "",
    ...orca,
    "",
    h(0, "Commits"),
    "",
  );
  const groups = groupCommits(r.commits);
  if (!groups.length) out.push("- No commits.", "");
  for (const [title, list] of groups) {
    out.push(h(1, title), "", ...list.map(commitLine), "");
  }
  return out.join("\n");
}

export const notes = (tag: string, root = ROOT) =>
  renderNotes(release(root, tag));

const SECTION = /^## \[(\d+\.\d+\.\d+)\]/;
/** Insert or replace the section for `r.tag`, newest version first. */
export function updateChangelog(text: string, r: Release) {
  const version = r.tag.slice(1);
  const parts = text.split(/^(?=## \[)/m);
  const head = SECTION.test(parts[0]) ? "" : parts.shift()!;
  const sections = new Map(
    parts.map((p) => [p.match(SECTION)?.[1] ?? "", p.trimEnd() + "\n"]),
  );
  sections.set(
    version,
    "## [" + version + "](" + URL + "/releases/tag/" + r.tag + ") - " +
      r.date + "\n\n" + renderNotes(r, { install: false, level: 3 }).trimEnd() +
      "\n",
  );
  const order = [...sections.keys()].sort((a, b) =>
    compareTags("v" + b, "v" + a)
  );
  return [head.trimEnd() + "\n", ...order.map((v) => sections.get(v)!)]
    .join("\n");
}
export function changelog(tag: string, root = ROOT) {
  const path = join(root, "CHANGELOG.md"),
    before = Deno.readTextFileSync(path),
    after = updateChangelog(before, release(root, tag));
  if (after !== before) Deno.writeTextFileSync(path, after);
  return after !== before;
}

/**
 * Problems with releasing `tag` from `rev`: both manifests at `rev` must carry
 * the tag's version, and the tag must be higher than every other `v*` tag.
 * `label` names `rev` in the messages.
 */
function releaseProblems(root: string, rev: string, tag: string, label = rev) {
  const problems: string[] = [];
  for (const path of [PLUGIN, "orca-plugin.json"]) {
    const text = show(root, rev, path);
    const version = text ? JSON.parse(text).version : undefined;
    if ("v" + version !== tag) {
      problems.push(
        path + " at " + label + " has version " + version + ", not " +
          tag.slice(1),
      );
    }
  }
  const latest = tags(root).filter((t) => t !== tag).at(-1);
  if (latest && compareTags(tag, latest) <= 0) {
    problems.push(tag + " is not greater than the existing tag " + latest);
  }
  return problems;
}

export function verify(tag: string, root = ROOT, main = MAIN) {
  if (!parseTag(tag)) {
    throw Error("Tag " + tag + " is not vX.Y.Z with a semantic version");
  }
  if (!run(root, ["rev-parse", "--verify", "--quiet", tag + "^{commit}"]).ok) {
    throw Error("Tag " + tag + " does not exist");
  }
  const problems = releaseProblems(root, tag, tag);
  if (!run(root, ["merge-base", "--is-ancestor", tag + "^{commit}", main]).ok) {
    problems.push("The commit of " + tag + " is not on " + main);
  }
  if (problems.length) throw Error(problems.join("\n"));
}

/** CI on main that must have succeeded on the exact commit before tagging. */
export const WORKFLOWS: [file: string, name: string][] = [
  ["validate.yml", "Validate portable package"],
  ["check-shares.yml", "Check published bot shares"],
];

/** Why CI does not allow tagging `sha`, or null when every workflow passed. */
function ciProblem(gh: Exec, sha: string, [file, name]: [string, string]) {
  let r: Result;
  try {
    r = gh([
      "run",
      "list",
      "--repo",
      REPOSITORY,
      "--commit",
      sha,
      "--workflow",
      file,
      "--json",
      "status,conclusion",
    ]);
  } catch (e) {
    throw Error(
      "Could not run gh, which checks CI before tagging (" +
        (e instanceof Error ? e.message : String(e)) +
        "). Install the GitHub CLI and run gh auth login.",
    );
  }
  if (!r.ok) {
    throw Error("gh run list --workflow " + file + " failed: " + r.err.trim());
  }
  const runs: { status: string; conclusion: string | null }[] = JSON.parse(
    r.out || "[]",
  );
  const where = name + " (" + file + ") on " + sha.slice(0, 7);
  // gh lists the newest run first; a later rerun or scheduled run decides.
  const latest = runs[0];
  if (!latest) return "No run of " + where + " yet; wait for CI on main";
  if (latest.status !== "completed") {
    return where + " is still " + latest.status + "; wait for it to finish";
  }
  if (latest.conclusion !== "success") {
    return where + " concluded " + latest.conclusion + "; fix main first";
  }
  return null;
}

/**
 * Tag the head of origin/main as `vX.Y.Z` and push the tag, only when its
 * manifests carry that version, the tag is new and highest, and CI passed on
 * that commit. Pushing the tag is what Orca installs, so nothing bypasses this.
 */
export function tag(
  version: string,
  options: { root?: string; git?: Exec; gh?: Exec } = {},
) {
  const root = options.root ?? ROOT, name = tagOf(version);
  const git = options.git ?? ((args) => run(root, args));
  const gh = options.gh ?? ((args) => run(root, args, "gh"));
  const must = (args: string[]) => {
    const r = git(args);
    if (!r.ok) throw Error("git " + args.join(" ") + ": " + r.err.trim());
    return r.out.trim();
  };
  must(["fetch", "--tags", "origin", "main"]);
  const sha = must(["rev-parse", "--verify", MAIN + "^{commit}"]);
  if (git(["rev-parse", "--verify", "--quiet", "refs/tags/" + name]).ok) {
    throw Error("Tag " + name + " already exists");
  }
  const problems = releaseProblems(
    root,
    sha,
    name,
    MAIN + " (" + sha.slice(0, 7) + ")",
  );
  for (const w of WORKFLOWS) {
    const problem = ciProblem(gh, sha, w);
    if (problem) problems.push(problem);
  }
  if (problems.length) throw Error(problems.join("\n"));
  must(["tag", name, sha]);
  const pushed = git(["push", "origin", "refs/tags/" + name]);
  if (!pushed.ok) {
    git(["tag", "-d", name]);
    throw Error("git push origin refs/tags/" + name + ": " + pushed.err.trim());
  }
  return "Pushed " + name + " at " + sha.slice(0, 7) +
    ". release.yml now publishes it.";
}

/** Set the version in plugin.json, keeping its formatting. */
export function setVersion(text: string, version: string) {
  tagOf(version);
  const field = /("version"\s*:\s*)"[^"]*"/;
  const next = text.replace(field, (_, key) => key + JSON.stringify(version));
  if (JSON.parse(next).version !== version) {
    throw Error(PLUGIN + " has no top-level version field");
  }
  return next;
}
export function bump(version: string, root = ROOT) {
  const tag = tagOf(version), path = join(root, PLUGIN);
  Deno.writeTextFileSync(
    path,
    setVersion(Deno.readTextFileSync(path), version),
  );
  const r = new Deno.Command("deno", { args: ["task", "build"], cwd: root })
    .outputSync();
  if (!r.success) throw Error("deno task build failed:\n" + decode(r.stderr));
  return [
    "Set the version to " + version + " and rebuilt the manifests. Next:",
    '1. git commit -am "chore(release): ' + tag + '" and land it on main',
    "2. Wait for " + WORKFLOWS.map(([, name]) => name).join(" and ") +
    " to pass on that commit",
    "3. deno task release tag " + version,
  ].join("\n");
}

const USAGE = "Usage: release.ts bump X.Y.Z | tag X.Y.Z | verify TAG | " +
  "notes TAG | changelog TAG";
if (import.meta.main) {
  const [cmd, arg, ...rest] = Deno.args;
  if (cmd === "--help" || cmd === "-h") {
    console.log(USAGE);
    Deno.exit(0);
  }
  try {
    if (!arg || rest.length) throw new UsageError(USAGE);
    if (cmd === "bump") console.log(bump(arg));
    else if (cmd === "tag") console.log(tag(arg));
    else if (cmd === "verify") {
      verify(arg);
      console.log(arg + " is ready to release");
    } else if (cmd === "notes") console.log(notes(arg).trimEnd());
    else if (cmd === "changelog") {
      console.log(
        changelog(arg) ? "Updated CHANGELOG.md" : "CHANGELOG.md is up to date",
      );
    } else throw new UsageError(USAGE);
  } catch (e) {
    fail(e, e instanceof UsageError ? 2 : 1);
  }
}
