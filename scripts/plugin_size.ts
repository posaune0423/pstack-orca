// Measures the Orca plugin as Orca counts it, and fails when it passes a limit Orca enforces.
//
// Orca installs a plugin from Git by listing `git ls-tree -r -t -l -z --full-tree <commit>` and refuses a tree with
// more than 2,000 entries (files and folders), more than 50 MiB of files, a path over 1,024 bytes or deeper than 64
// folders. A folder install applies the same entry and byte limits and skips `.git`, `.orca` and `node_modules`.
//
//   deno task plugin-size                 # HEAD, as Orca would install it
//   deno task plugin-size --base origin/main
//   deno task plugin-size --working-tree  # tracked and new files on disk, before committing
// The Markdown report also goes to $GITHUB_STEP_SUMMARY when it is set.
import { parseArgs } from "node:util";
import { ROOT } from "./package.ts";

export const LIMITS = {
  entries: 2000,
  bytes: 52_428_800,
  pathBytes: 1024,
  depth: 64,
};
// Warn before the limit is reached, so a release does not fail on the day it crosses.
const WARN_AT = 0.9;

export type Entry = { path: string; kind: "tree" | "blob"; size: number };
export type Measure = {
  ref: string;
  entries: number;
  files: number;
  folders: number;
  bytes: number;
  longestPath: number;
  deepest: number;
  byTop: Record<string, { entries: number; bytes: number }>;
  largest: Entry[];
};

function git(args: string[], cwd: string): Uint8Array {
  const r = new Deno.Command("git", { args, cwd }).outputSync();
  if (!r.success) {
    throw Error(`git ${args.join(" ")}: ${new TextDecoder().decode(r.stderr)}`);
  }
  return r.stdout;
}

// The entries Orca reads for a Git install of `ref`.
export function treeEntries(ref = "HEAD", cwd = ROOT): Entry[] {
  const out = new TextDecoder().decode(
    git(["ls-tree", "-r", "-t", "-l", "-z", "--full-tree", ref], cwd),
  );
  return out.split("\0").filter(Boolean).map((line) => {
    const m = line.match(/^\d+ (tree|blob) [0-9a-f]+ +(-|\d+)\t(.+)$/s);
    if (!m) throw Error(`Unexpected ls-tree line: ${line}`);
    return {
      path: m[3],
      kind: m[1] as Entry["kind"],
      size: m[2] === "-" ? 0 : Number(m[2]),
    };
  });
}

// The entries a commit of the working tree would have: tracked files still on disk and new files Git does not ignore.
export function workingEntries(cwd = ROOT): Entry[] {
  const paths = new TextDecoder().decode(
    git(["ls-files", "-z", "-c", "-o", "--exclude-standard"], cwd),
  ).split("\0").filter(Boolean);
  const entries = new Map<string, Entry>();
  for (const path of paths) {
    let size: number;
    try {
      const stat = Deno.lstatSync(`${cwd}/${path}`);
      if (!stat.isFile && !stat.isSymlink) continue;
      size = stat.size;
    } catch {
      continue; // deleted, not yet staged
    }
    entries.set(path, { path, kind: "blob", size });
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) {
      const dir = parts.slice(0, i).join("/");
      if (!entries.has(dir)) {
        entries.set(dir, { path: dir, kind: "tree", size: 0 });
      }
    }
  }
  return [...entries.values()];
}

export function measure(entries: Entry[], ref: string): Measure {
  const byTop: Measure["byTop"] = {};
  let bytes = 0, files = 0, longestPath = 0, deepest = 0;
  for (const e of entries) {
    const [first] = e.path.split("/");
    const top = e.path.includes("/") || e.kind === "tree" ? `${first}/` : first;
    const row = byTop[top] ??= { entries: 0, bytes: 0 };
    row.entries++;
    row.bytes += e.size;
    bytes += e.size;
    if (e.kind === "blob") files++;
    longestPath = Math.max(
      longestPath,
      new TextEncoder().encode(e.path).length,
    );
    deepest = Math.max(deepest, e.path.split("/").length);
  }
  return {
    ref,
    entries: entries.length,
    files,
    folders: entries.length - files,
    bytes,
    longestPath,
    deepest,
    byTop,
    largest: entries.filter((e) => e.kind === "blob").sort((a, b) =>
      b.size - a.size
    ).slice(0, 10),
  };
}

export function problems(m: Measure): string[] {
  const out: string[] = [];
  if (m.entries > LIMITS.entries) {
    out.push(
      `${m.entries} files and folders, over Orca's limit of ${LIMITS.entries}`,
    );
  }
  if (m.bytes > LIMITS.bytes) {
    out.push(
      `${mib(m.bytes)} of files, over Orca's limit of ${mib(LIMITS.bytes)}`,
    );
  }
  if (m.longestPath > LIMITS.pathBytes) {
    out.push(
      `a ${m.longestPath}-byte path, over Orca's limit of ${LIMITS.pathBytes}`,
    );
  }
  if (m.deepest > LIMITS.depth) {
    out.push(
      `a path ${m.deepest} folders deep, over Orca's limit of ${LIMITS.depth}`,
    );
  }
  return out;
}

export function warnings(m: Measure): string[] {
  const out: string[] = [];
  if (m.entries > LIMITS.entries * WARN_AT && m.entries <= LIMITS.entries) {
    out.push(`${m.entries} of ${LIMITS.entries} files and folders used`);
  }
  if (m.bytes > LIMITS.bytes * WARN_AT && m.bytes <= LIMITS.bytes) {
    out.push(`${mib(m.bytes)} of ${mib(LIMITS.bytes)} used`);
  }
  return out;
}

const mib = (b: number) =>
  b >= 1048576
    ? `${(b / 1048576).toFixed(2)} MiB`
    : `${(b / 1024).toFixed(b >= 10240 ? 0 : 1)} KiB`;
const pct = (n: number, of: number) => `${Math.round((100 * n) / of)}%`;
const num = (n: number) => n.toLocaleString("en-US");
const signed = (n: number, fmt: (n: number) => string) =>
  n === 0 ? "±0" : `${n > 0 ? "+" : "−"}${fmt(Math.abs(n))}`;

export function report(m: Measure, base?: Measure): string {
  const delta = (pick: (x: Measure) => number, fmt: (n: number) => string) =>
    base ? ` | ${signed(pick(m) - pick(base), fmt)}` : "";
  const head = base ? ` | vs \`${base.ref}\`` : "";
  const rule = base ? " | ---" : "";
  const lines = [
    `## Orca plugin size (\`${m.ref}\`)`,
    "",
    `| Measure | Now | Orca limit | Used${head} |`,
    `| --- | ---: | ---: | ---:${rule} |`,
    `| Files and folders | ${num(m.entries)} (${num(m.files)} files, ${
      num(m.folders)
    } folders) | ${num(LIMITS.entries)} | ${pct(m.entries, LIMITS.entries)}${
      delta((x) => x.entries, num)
    } |`,
    `| Size of files | ${mib(m.bytes)} | ${mib(LIMITS.bytes)} | ${
      pct(m.bytes, LIMITS.bytes)
    }${delta((x) => x.bytes, mib)} |`,
    `| Longest path | ${m.longestPath} bytes | ${LIMITS.pathBytes} bytes | ${
      pct(m.longestPath, LIMITS.pathBytes)
    }${delta((x) => x.longestPath, String)} |`,
    `| Deepest path | ${m.deepest} | ${LIMITS.depth} | ${
      pct(m.deepest, LIMITS.depth)
    }${delta((x) => x.deepest, String)} |`,
    "",
    "### By top-level entry",
    "",
    `| Entry | Files and folders | Size${base ? " | Change" : ""} |`,
    `| --- | ---: | ---:${base ? " | ---:" : ""} |`,
  ];
  const tops = [
    ...new Set([...Object.keys(m.byTop), ...Object.keys(base?.byTop ?? {})]),
  ].sort((a, b) =>
    (m.byTop[b]?.entries ?? 0) - (m.byTop[a]?.entries ?? 0) ||
    a.localeCompare(b)
  );
  for (const top of tops) {
    const now = m.byTop[top] ?? { entries: 0, bytes: 0 };
    const was = base?.byTop[top] ?? { entries: 0, bytes: 0 };
    const change = base
      ? ` | ${signed(now.entries - was.entries, num)} / ${
        signed(now.bytes - was.bytes, mib)
      }`
      : "";
    lines.push(
      `| \`${top}\` | ${num(now.entries)} | ${mib(now.bytes)}${change} |`,
    );
  }
  lines.push("", "### Largest files", "", "| File | Size |", "| --- | ---: |");
  for (const e of m.largest) lines.push(`| \`${e.path}\` | ${mib(e.size)} |`);
  return lines.join("\n") + "\n";
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: Deno.args,
    options: {
      ref: { type: "string", default: "HEAD" },
      base: { type: "string" },
      json: { type: "boolean", default: false },
      "working-tree": { type: "boolean", default: false },
    },
  });
  const now = values["working-tree"]
    ? measure(workingEntries(), "working tree")
    : measure(treeEntries(values.ref), values.ref);
  const base = values.base
    ? measure(treeEntries(values.base), values.base)
    : undefined;
  const text = report(now, base);
  if (values.json) console.log(JSON.stringify({ now, base }, null, 2));
  else console.log(text);
  const summary = Deno.env.get("GITHUB_STEP_SUMMARY");
  if (summary) Deno.writeTextFileSync(summary, text, { append: true });
  const inCi = Deno.env.get("GITHUB_ACTIONS") === "true";
  for (const w of warnings(now)) {
    console.error(
      inCi ? `::warning title=Orca plugin size::${w}` : `Warning: ${w}`,
    );
  }
  const failed = problems(now);
  for (const p of failed) {
    console.error(
      inCi ? `::error title=Orca plugin size::${p}` : `Error: ${p}`,
    );
  }
  if (failed.length) Deno.exit(1);
}
