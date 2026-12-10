// deno-lint-ignore no-import-prefix -- these CLIs also run outside the checkout.
import { zipSync } from "npm:fflate@0.8.2";
import {
  basename,
  dirname,
  entries,
  exists,
  join,
  relative,
  resolve,
} from "../package.ts";
import { validate } from "./quick_validate.ts";
export function pack(args: string[], runtime = true) {
  const [dir, out] = args;
  if (!dir) {
    console.log(
      "Usage: package_skill.ts <path/to/skill-folder> [output-directory]",
    );
    return 1;
  }
  console.log("📦 Packaging skill: " + dir);
  if (out) console.log("   Output directory: " + out);
  console.log("");
  const root = resolve(dir), name = basename(root);
  if (!exists(root) || !Deno.statSync(root).isDirectory) {
    console.log("❌ Error: Skill folder not found: " + root);
    return 1;
  }
  console.log("🔍 Validating skill...");
  const [ok, msg] = validate(root);
  if (!ok) {
    console.log(
      "❌ Validation failed: " + msg +
        "\n   Please fix the validation errors before packaging.",
    );
    return 1;
  }
  console.log("✅ " + msg + "\n");
  const dest = resolve(out ?? ".", name + ".skill");
  Deno.mkdirSync(dirname(dest), { recursive: true });
  const content: Record<string, Uint8Array> = {};
  function walk(p: string) {
    for (const n of entries(p)) {
      const f = join(p, n), key = relative(dirname(root), f);
      if (
        runtime &&
        (["__pycache__", "node_modules", ".DS_Store"].includes(n) ||
          n.endsWith(".pyc") || p === root && n === "evals")
      ) continue;
      if (Deno.lstatSync(f).isDirectory) walk(f);
      else if (Deno.statSync(f).isFile && f !== dest) {
        content[key] = Deno.readFileSync(f);
        console.log("  Added: " + key);
      }
    }
  }
  walk(root);
  Deno.writeFileSync(dest, zipSync(content));
  console.log("\n✅ Successfully packaged skill to: " + dest);
  return 0;
}
if (import.meta.main) Deno.exit(pack(Deno.args));
