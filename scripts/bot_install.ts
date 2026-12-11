import { createHash } from "node:crypto";
import { sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  decode,
  dirname,
  encode,
  entries,
  exists,
  type Files,
  files,
  info,
  inside,
  join,
  jsonText,
  pathOrder,
  readJson,
  relative,
  resolve,
  ROOT,
  save,
  SKILL_FOLDERS,
  skillFolder,
  template,
} from "./package.ts";

const repository = "https://github.com/posaune0423/pstack-orca";

function checkoutCommit() {
  const result = new Deno.Command("git", {
    cwd: ROOT,
    args: ["--git-dir=.git", "rev-parse", "--verify", "HEAD^{commit}"],
  }).outputSync();
  if (!result.success) {
    throw Error(
      "--portable requires a Git checkout of pstack-orca with a commit.",
    );
  }
  return decode(result.stdout).trim();
}

function folderFiles(
  folder: string,
  kind: "package" | "installed",
  commit?: string,
) {
  const result: Files = {};
  for (const p of files(folder, { includeNodeModules: kind === "installed" })) {
    if (!Deno.statSync(p).isFile) continue;
    let data: Uint8Array = Deno.readFileSync(p);
    if (kind === "package" && p.endsWith(".md")) {
      data = encode(
        decode(data).replace(
          /\]\(([^)#\s]+)(#[^)\s]*)?\)/g,
          (match, target, hash = "") => {
            if (
              target.includes("://") || target.startsWith("/") ||
              target.startsWith("mailto:")
            ) return match;
            const path = resolve(dirname(p), target);
            if (inside(path, folder)) return match;
            let destination = path + hash;
            if (commit) {
              if (!inside(path, ROOT)) {
                throw Error("Skill link leaves pstack-orca: " + target);
              }
              const route = Deno.statSync(path).isDirectory ? "tree" : "blob";
              const urlPath = relative(ROOT, path).split(sep).map(
                encodeURIComponent,
              ).join("/");
              destination =
                `${repository}/${route}/${commit}/${urlPath}${hash}`;
            }
            return /[\s()]/.test(destination)
              ? "](<" + destination + ">)"
              : "](" + destination + ")";
          },
        ),
      );
    }
    result[relative(folder, p)] = data;
  }
  return result;
}
function digest(files: Files) {
  const h = createHash("sha256");
  for (
    const key of Object.keys(files).sort(pathOrder)
  ) h.update(key).update("\0").update(files[key]).update("\0");
  return h.digest("hex");
}
function packageLink(path: string) {
  if (!info(path)?.isSymlink) return false;
  const target = resolve(dirname(path), Deno.readLinkSync(path));
  return target !== join(ROOT, "skills") &&
    inside(target, join(ROOT, "skills"));
}
export function facts(text: string) {
  let fenced = false, commented = false;
  const found: { i: number; fact: string }[] = [];
  for (const [i, line] of text.split("\n").entries()) {
    if (line.trimStart().startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    commented ||= line.includes("<!--");
    const match = !fenced && !commented &&
      line.replace(/\r$/, "").match(
        /^[-*] (?:\d{4}-\d{2}-\d{2} )?(.*?)(?: · from: .*)?$/,
      );
    if (match) found.push({ i, fact: match[1].trim() });
    commented &&= !line.includes("-->");
  }
  return found;
}
export function mergedMemory(
  existing: string | null,
  seed: string,
  today: string,
  skip: string[] = [],
): [string, number] {
  const seeds = facts(seed), linesOfSeed = seed.split("\n");
  const seedLine = (index: number) => {
    const original = linesOfSeed[index].slice(2);
    return "- " +
      (/^\d{4}-\d{2}-\d{2} /.test(original) || original.includes(" · from: ")
        ? original
        : today + " " + original);
  };
  if (existing === null) {
    return [
      (seeds.length
        ? linesOfSeed.slice(0, seeds[0].i).map((l) => l + "\n").join("")
        : seed) + seeds.map((s) => seedLine(s.i) + "\n").join(""),
      seeds.length,
    ];
  }
  const found = facts(existing),
    known = new Set([...skip, ...found.map((s) => s.fact)]),
    end = existing.includes("\r\n") ? "\r" : "",
    added = seeds.filter((s) => !known.has(s.fact)).map((s) =>
      seedLine(s.i) + end
    );
  if (!added.length) return [existing, 0];
  const lines = existing.split("\n");
  if (found.length) lines.splice(found[0].i, 0, ...added);
  else {
    while (lines.length && !lines.at(-1)?.trim()) lines.pop();
    if (lines.length) lines.push(end);
    lines.push(...added, "");
  }
  return [lines.join("\n"), added.length];
}
export function installBot(
  id: string,
  home: string,
  apply: boolean,
  replace: boolean,
  portable = false,
) {
  const t = template(id),
    source = join(ROOT, "bots", id),
    dest = resolve(home),
    names = [...t.skills].sort(),
    folders = Object.fromEntries(names.map((n) => [n, skillFolder(id, n)]));
  for (const n of names) {
    if (!exists(join(folders[n], "SKILL.md"))) {
      throw Error("Template refers to missing skills: " + n);
    }
  }
  if (
    !exists(join(dest, "bot.json")) ||
    !Deno.statSync(join(dest, "bot.json")).isFile
  ) {
    throw Error(
      "--bot-home must be an existing Orca bot folder containing bot.json; create it through Orca first",
    );
  }
  const commit = portable ? checkoutCommit() : undefined;
  const packageSource = commit ? `${repository}/tree/${commit}` : ROOT;
  const soul = join(dest, "SOUL.md"),
    soulBytes = encode(
      Deno.readTextFileSync(join(source, "SOUL.md")).replace(
        /<pstack>(\/[^`\s]*)?/g,
        (_, path = "") => {
          if (!commit) return ROOT + path;
          const route = !path || path.endsWith("/") ? "tree" : "blob";
          return `${repository}/${route}/${commit}${path}`;
        },
      ),
    ),
    replaceSoul = exists(soul) &&
      !isDeepStrictEqual(Deno.readFileSync(soul), soulBytes);
  const record = join(dest, ".pstack-orca/install.json");
  let previous: { skills: Record<string, string>; memory?: string[] } = {
    skills: {},
  };
  if (exists(record)) {
    try {
      previous = readJson(record);
      if (
        !previous.skills || typeof previous.skills !== "object" ||
        Array.isArray(previous.skills) || !Array.isArray(previous.memory ?? [])
      ) throw Error();
    } catch {
      throw Error(
        record +
          " is not an install record. Move it aside and run again; skills it listed will then count as changed.",
      );
    }
  }
  const memory = join(dest, "MEMORY.md"),
    archive = join(dest, "memory/archive.md"),
    preserved = exists(memory),
    seed = Deno.readTextFileSync(join(source, "MEMORY.md")),
    now = new Date(),
    today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  const [memoryText, added] = mergedMemory(
    preserved ? Deno.readTextFileSync(memory) : null,
    seed,
    today,
    [
      ...(previous.memory ?? []),
      ...(exists(archive)
        ? facts(Deno.readTextFileSync(archive)).map((s) => s.fact)
        : []),
    ],
  );
  if (replaceSoul && apply && !replace) {
    throw Error(
      "Existing bot content differs: " + soul +
        ". Review and merge it; the installer never overwrites it.",
    );
  }
  const changed = [
      ...(!exists(soul) || replaceSoul ? ["SOUL.md"] : []),
      ...(added ? ["MEMORY.md"] : []),
    ],
    copies: Record<string, Files> = {},
    written = { ...previous.skills };
  for (const n of names) {
    const target = join(dest, "skills", n);
    copies[n] = folderFiles(folders[n], "package", commit);
    written[n] = digest(copies[n]);
    const stat = info(target);
    if (!stat || packageLink(target)) continue;
    if (
      !stat.isDirectory ||
      ![written[n], previous.skills[n]].includes(
        digest(folderFiles(target, "installed")),
      )
    ) {
      throw Error(
        "Existing skill differs: " + target +
          ". It was changed after it was installed, or it is not from this package. Review it; the installer never overwrites it.",
      );
    }
  }
  const oldLinks = ["skills", ...Object.values(SKILL_FOLDERS)].flatMap((d) =>
    exists(join(dest, d))
      ? entries(join(dest, d)).map((n) => join(dest, d, n)).filter(packageLink)
      : []
  );
  if (apply) {
    if (replaceSoul) {
      let backup = join(dirname(record), "SOUL.original.md");
      if (exists(backup)) {
        backup = join(
          dirname(record),
          "SOUL.replaced-" + now.toISOString().replace(/[-:.]/g, "") + ".md",
        );
      }
      Deno.mkdirSync(dirname(backup), { recursive: true });
      Deno.writeFileSync(backup, Deno.readFileSync(soul), { createNew: true });
    }
    save(soul, soulBytes);
    if (added) save(memory, memoryText);
    for (const l of oldLinks) Deno.removeSync(l);
    for (const [name, content] of Object.entries(copies)) {
      const target = join(dest, "skills", name);
      Deno.mkdirSync(dirname(target), { recursive: true });
      const stage = Deno.makeTempDirSync({
        dir: dirname(target),
        prefix: "." + name + "-",
      });
      try {
        for (const [p, data] of Object.entries(content)) {
          const f = join(stage, p);
          save(f, data);
          Deno.chmodSync(
            f,
            Deno.statSync(join(folders[name], p)).mode! & 0o777,
          );
        }
        if (exists(target)) Deno.removeSync(target, { recursive: true });
        Deno.renameSync(stage, target);
      } finally {
        if (exists(stage)) Deno.removeSync(stage, { recursive: true });
      }
    }
    save(
      record,
      jsonText({
        template: id,
        package: packageSource,
        skills: written,
        memory: [
          ...new Set([
            ...(previous.memory ?? []),
            ...facts(seed).map((s) => s.fact),
          ]),
        ].sort(),
      }),
    );
  }
  return {
    dryRun: !apply,
    template: id,
    botHome: dest,
    shareNotice: commit
      ? `Before sharing, confirm ${packageSource} is public. Links omit uncommitted edits, and unpublished commits cannot be opened by recipients.`
      : undefined,
    files: changed,
    preservedExistingMemory: preserved,
    memoryLinesAdded: added,
    requiredFlags: replaceSoul && !apply ? ["--replace-soul"] : [],
    skills: names.map((n) => "skills/" + n),
    removedPackageLinks: oldLinks.map((l) => relative(dest, l)),
  };
}
