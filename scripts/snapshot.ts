import { closeSync, openSync, writeFileSync } from "node:fs";
import {
  dirname,
  entries,
  exists,
  fail,
  inside,
  join,
  jsonText,
  linkedOriginal,
  pathOrder,
  resolve,
  ROOT,
} from "./package.ts";
export function snapshot(directory: string, output: string) {
  if (!exists(directory) || !Deno.statSync(directory).isDirectory) {
    throw Error("Snapshot directory is unavailable: " + directory);
  }
  const allowed = [
      Deno.realPathSync(directory),
      ...["skills", "vendor/lauren", "vendor/pstack/automations/benny"].map(
        (p) => join(ROOT, p),
      ),
    ],
    visited = new Set<string>(),
    paths: string[] = [],
    skippedOutsideScope: string[] = [];
  function walk(path: string) {
    let real;
    try {
      real = Deno.realPathSync(path);
    } catch (e) {
      if (e instanceof Deno.errors.NotFound) return;
      throw e;
    }
    if (!allowed.some((d) => inside(real, d))) {
      skippedOutsideScope.push(path);
      return;
    }
    if (visited.has(real)) return;
    visited.add(real);
    if (Deno.statSync(real).isFile) {
      if (
        real.endsWith(".md") &&
        real !== (exists(output) ? Deno.realPathSync(output) : resolve(output))
      ) paths.push(real);
      return;
    }
    if (!Deno.statSync(real).isDirectory) return;
    const skill = join(real, "SKILL.md");
    if (exists(skill)) {
      const link = linkedOriginal(Deno.readTextFileSync(skill));
      if (link) walk(dirname(resolve(real, link)));
    }
    for (const n of entries(real)) {
      if (n !== ".git" && n !== "node_modules") walk(join(real, n));
    }
  }
  walk(directory);
  Deno.mkdirSync(dirname(output), { recursive: true });
  const fd = openSync(output, "w");
  try {
    for (const p of paths.sort(pathOrder)) {
      writeFileSync(fd, "=== " + p + " ===\n");
      writeFileSync(fd, Deno.readTextFileSync(p).replace(/\r\n?/g, "\n"));
      writeFileSync(fd, "\n\n");
    }
  } finally {
    closeSync(fd);
  }
  return {
    output,
    files: paths.length,
    bytes: Deno.statSync(output).size,
    skippedOutsideScope,
  };
}
if (import.meta.main) {
  if (Deno.args.includes("--help") || Deno.args.includes("-h")) {
    console.log("Usage: snapshot.ts DIRECTORY OUTPUT");
    Deno.exit(0);
  }
  if (Deno.args.length !== 2) fail("Usage: snapshot.ts DIRECTORY OUTPUT", 2);
  try {
    console.log(jsonText(snapshot(Deno.args[0], Deno.args[1])).trimEnd());
  } catch (e) {
    fail(e);
  }
}
