import { spawnSync } from "node:child_process";
import { Buffer } from "node:buffer";
import { isDeepStrictEqual, parseArgs } from "node:util";
import {
  blobSha,
  decode,
  dirname,
  exists,
  files,
  join,
  jsonText,
  loadSources,
  type LockFile,
  readJson,
  relative,
  ROOT,
  save,
  trackedBytes,
} from "./package.ts";
export class SyncError extends Error {
  constructor(message: string, readonly applied: string[] = []) {
    super(message);
  }
}
type Source = ReturnType<typeof loadSources>[number];
type Check = [string, string[], number];
const checks: Check[] = [["build", [
  Deno.execPath(),
  "run",
  "-A",
  "scripts/build.ts",
], 3], ["build-check", [
  Deno.execPath(),
  "run",
  "-A",
  "scripts/build.ts",
  "--check",
], 3], ["tests", [Deno.execPath(), "test", "-A", "tests"], 4]];
function git(cwd: string, args: string[], input?: string) {
  const env = Deno.env.toObject();
  for (
    const key of [
      "GIT_DIR",
      "GIT_WORK_TREE",
      "GIT_INDEX_FILE",
      "GIT_OBJECT_DIRECTORY",
      "GIT_COMMON_DIR",
      "GIT_PREFIX",
    ]
  ) delete env[key];
  const r = spawnSync("git", args, {
    cwd,
    env: { ...env, GIT_TERMINAL_PROMPT: "0" },
    input,
    maxBuffer: 512 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    throw new SyncError(
      "git " + args.join(" ") + " failed: " + decode(r.stderr).trim(),
    );
  }
  return r.stdout;
}
const rank = (path: string, rules: string[]) =>
  rules.findIndex((r) => path === r || r.endsWith("/") && path.startsWith(r));
function prepare(
  root: string,
  s: Source,
  ref: string | undefined,
  work: string,
) {
  const { entry: e, name } = s,
    history = join(work, name + "-history"),
    content = join(work, name + "-content"),
    stage = join(work, name + "-tree"),
    vendor = join(root, s.folder);
  for (const dir of [history, content]) {
    git(work, ["init", "--quiet", "--bare", dir]);
  }
  git(history, ["remote", "add", "origin", e.repository]);
  git(history, [
    "fetch",
    "--quiet",
    "--filter=blob:none",
    "origin",
    ref ?? "HEAD",
  ]);
  const commit = decode(
    git(
      history,
      ref || !e.subdirectory
        ? ["rev-parse", "FETCH_HEAD^{commit}"]
        : ["log", "-1", "--format=%H", "FETCH_HEAD", "--", e.subdirectory],
    ),
  ).trim();
  if (!commit) {
    throw new SyncError(
      "No upstream commit touches " + e.subdirectory + "/ in " + e.repository,
    );
  }
  git(content, ["fetch", "--quiet", "--depth=1", e.repository, commit]);
  const omitted = (e.omitted ?? []).map((r) =>
      typeof r === "string" ? r : r.path
    ),
    used = new Set<string>(),
    listing: LockFile[] = [];
  for (
    const record of decode(
      git(content, [
        "ls-tree",
        "-r",
        "-z",
        "-l",
        commit + (e.subdirectory ? ":" + e.subdirectory : ""),
      ]),
    ).split("\0").filter(Boolean)
  ) {
    const tab = record.indexOf("\t"),
      [mode, kind, sha, size] = record.slice(0, tab).trim().split(/\s+/),
      path = record.slice(tab + 1),
      skip = rank(path, omitted);
    if (skip >= 0) {
      used.add(omitted[skip]);
      continue;
    }
    if (e.include && rank(path, e.include) < 0) continue;
    if (kind !== "blob") {
      throw Error("Unsupported " + kind + " entry in upstream tree: " + path);
    }
    listing.push({ path, sha, mode, size: Number(size) });
  }
  listing.sort((a, b) =>
    (e.include ? rank(a.path, e.include) - rank(b.path, e.include) : 0) ||
    Buffer.compare(Buffer.from(a.path), Buffer.from(b.path))
  );
  const wanted = [...new Set(listing.map((f) => f.sha))].sort(),
    packed = git(
      content,
      ["cat-file", "--batch"],
      wanted.map((v) => v + "\n").join(""),
    ),
    blobs = new Map<string, Uint8Array>();
  let offset = 0;
  for (const sha of wanted) {
    const end = packed.indexOf(10, offset),
      [name, type, size] = decode(packed.subarray(offset, end)).split(" "),
      bytes = packed.subarray(end + 1, end + 1 + Number(size));
    if (name !== sha || type !== "blob" || blobSha(bytes) !== sha) {
      throw Error("Unexpected object for " + sha + ": " + type);
    }
    blobs.set(sha, bytes);
    offset = end + 2 + Number(size);
  }
  Deno.mkdirSync(stage);
  for (const f of listing) {
    const path = join(stage, f.path), bytes = blobs.get(f.sha)!;
    Deno.mkdirSync(dirname(path), { recursive: true });
    if (f.mode === "120000") Deno.symlinkSync(decode(bytes), path);
    else {
      Deno.writeFileSync(path, bytes);
      Deno.chmodSync(path, f.mode === "100755" ? 0o755 : 0o644);
    }
  }
  const before = new Map(
    (exists(vendor) ? files(vendor, { includeNodeModules: true }) : []).map(
      (p) => {
        const stat = Deno.lstatSync(p);
        return [
          relative(vendor, p),
          blobSha(trackedBytes(p)) + ":" +
          (stat.isSymlink
            ? "120000"
            : (stat.mode ?? 0) & 0o111
            ? "100755"
            : "100644"),
        ];
      },
    ),
  );
  const after = new Map(listing.map((f) => [f.path, f.sha + ":" + f.mode]));
  const changes = {
    added: [...after.keys()].filter((k) => !before.has(k)).sort(),
    removed: [...before.keys()].filter((k) => !after.has(k)).sort(),
    modified: [...after.keys()].filter((k) =>
      before.has(k) && before.get(k) !== after.get(k)
    ).sort(),
  };
  let commits: { sha: string; date: string; subject: string }[] | null = [];
  if (e.commit !== commit) {
    try {
      git(history, ["merge-base", "--is-ancestor", e.commit, commit]);
    } catch {
      commits = null;
    }
    if (commits) {
      const lines = decode(
        git(history, [
          "log",
          "--reverse",
          "--format=%H%x09%cI%x09%s",
          e.commit + ".." + commit,
          ...(e.subdirectory ? ["--", e.subdirectory] : []),
        ]),
      ).trimEnd();
      commits = lines
        ? lines.split("\n").map((l) => {
          const [sha, date, ...subject] = l.split("\t");
          return { sha, date, subject: subject.join("\t") };
        })
        : [];
    }
  }
  const manifest = join(stage, ".cursor-plugin/plugin.json");
  const version = e.version && exists(manifest)
    ? readJson<{ version: string }>(manifest).version
    : e.version;
  const report = {
    source: name,
    repository: e.repository,
    from: { commit: e.commit, version: e.version },
    to: { commit, version },
    changed: e.commit !== commit || !isDeepStrictEqual(e.files, listing) ||
      Object.values(changes).some((v) => v.length > 0),
    commits,
    files: changes,
    omittedMissingUpstream: omitted.filter((v) => !used.has(v)),
    subdirectory: e.subdirectory,
  };
  return { source: s, stage, vendor, listing, report };
}
type Report = ReturnType<typeof prepare>["report"];
function staleReferences(root: string, reports: Report[]) {
  const needles = new Map<string, { source: string; kind: string }>();
  for (const r of reports) {
    for (const kind of ["commit", "version"] as const) {
      const old = r.from[kind];
      if (old && old !== r.to[kind]) {
        needles.set(old, { source: r.source, kind });
      }
    }
  }
  if (!needles.size) return [];
  const r = spawnSync("git", [
    "grep",
    "-nIFz",
    ...Array.from(needles.keys()).flatMap((v) => ["-e", v]),
    "--",
    ".",
    ":!vendor",
  ], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (r.status !== 0) return [];
  return r.stdout.trimEnd().split("\n").flatMap((row) => {
    const [path, line, text] = row.split("\0");
    return Array.from(needles.entries()).filter(([needle]) =>
      text?.includes(needle)
    ).map(([value, orig]) => ({ path, line: Number(line), value, ...orig }));
  });
}
export function sync(
  root: string,
  names: string[],
  ref?: string,
  verify = checks,
) {
  const sources = loadSources(root),
    selected = names.includes("all")
      ? sources.map((s) => s.name)
      : [...new Set(names)],
    unknown = selected.filter((n) => !sources.some((s) => s.name === n));
  if (unknown.length) {
    throw new SyncError(
      "Unknown source: " + unknown.join(", ") + ". Known: " + sources.map((s) =>
        s.name
      ).join(", ") + ", all",
    );
  }
  if (ref && selected.length !== 1) {
    throw new SyncError(
      "--ref pins one repository; pass a single --source with it",
    );
  }
  const work = Deno.makeTempDirSync({ dir: root, prefix: ".sync-upstream-" }),
    applied: string[] = [];
  try {
    const batch = selected.map((n) =>
      prepare(root, sources.find((s) => s.name === n)!, ref, work)
    );
    try {
      for (const { source: s, stage, vendor, listing, report } of batch) {
        const lock = join(root, s.lock),
          next = join(work, s.name + ".lock"),
          backup = join(work, s.name + "-previous");
        s.entry.commit = report.to.commit;
        if (s.entry.version !== undefined) s.entry.version = report.to.version;
        s.entry.files = listing;
        save(next, jsonText(s.document));
        Deno.mkdirSync(dirname(vendor), { recursive: true });
        if (exists(vendor)) Deno.renameSync(vendor, backup);
        try {
          Deno.renameSync(stage, vendor);
          Deno.renameSync(next, lock);
        } catch (e) {
          if (exists(vendor)) Deno.renameSync(vendor, stage);
          if (exists(backup)) Deno.renameSync(backup, vendor);
          throw e;
        }
        applied.push(s.name);
      }
      const results = [], mismatches: { check: string; message: string }[] = [];
      let code = 0;
      for (const [name, command, failure] of verify) {
        if (code) {
          results.push({ name, command, status: "skipped" });
          continue;
        }
        const r = new Deno.Command(command[0], {
            args: command.slice(1),
            cwd: root,
            stdout: "piped",
            stderr: "piped",
          }).outputSync(),
          out = decode(r.stdout) + decode(r.stderr);
        results.push({
          name,
          command,
          status: r.success ? "passed" : "failed",
          exitCode: r.code,
          output: out.slice(-4000),
        });
        if (!r.success) {
          code = failure;
          if (code === 3) {
            for (const message of out.split(/\r?\n/).filter((s) => s.trim())) {
              mismatches.push({ check: name, message });
            }
          }
        }
      }
      const reports = batch.map((p) => p.report);
      return {
        status: code === 3
          ? "upstream-mismatch"
          : code === 4
          ? "tests-failed"
          : "ok",
        exitCode: code,
        changed: reports.some((r) => r.changed),
        sources: reports,
        staleReferences: staleReferences(root, reports),
        mismatches,
        checks: results,
      };
    } catch (e) {
      throw new SyncError(
        "Failed after replacing vendored sources: " + (e as Error).message,
        applied,
      );
    }
  } finally {
    Deno.removeSync(work, { recursive: true });
  }
}
if (import.meta.main) {
  if (Deno.args.includes("--help") || Deno.args.includes("-h")) {
    console.log(
      "Usage: sync_upstream.ts --source SOURCE [--source SOURCE ...] [--ref REF]",
    );
    Deno.exit(0);
  }
  try {
    const { values } = parseArgs({
      args: Deno.args,
      options: {
        source: { type: "string", multiple: true },
        ref: { type: "string" },
      },
    });
    if (!values.source?.length) throw Error("--source is required");
    const result = sync(ROOT, values.source, values.ref);
    console.log(jsonText(result).trimEnd());
    Deno.exit(result.exitCode);
  } catch (e) {
    console.log(
      jsonText({
        status: "error",
        exitCode: 1,
        error: e instanceof Error ? e.message : String(e),
        applied: e instanceof SyncError ? e.applied : [],
      }).trimEnd(),
    );
    Deno.exit(1);
  }
}
