// deno-lint-ignore no-import-prefix -- these CLIs also run outside the checkout.
import { parse } from "npm:yaml@2.8.3";
import { exists, join } from "../package.ts";
export function validate(dir: string): [boolean, string] {
  const path = join(dir, "SKILL.md");
  if (!exists(path)) return [false, "SKILL.md not found"];
  const text = Deno.readTextFileSync(path);
  if (!text.startsWith("---")) return [false, "No YAML frontmatter found"];
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return [false, "Invalid frontmatter format"];
  let f;
  try {
    f = parse(match[1]);
  } catch (e) {
    return [false, "Invalid YAML in frontmatter: " + (e as Error).message];
  }
  if (!f || typeof f !== "object" || Array.isArray(f)) {
    return [false, "Frontmatter must be a YAML dictionary"];
  }
  const allowed = [
      "name",
      "description",
      "license",
      "allowed-tools",
      "metadata",
      "compatibility",
    ].sort(),
    extra = Object.keys(f).filter((k) => !allowed.includes(k)).sort();
  if (extra.length) {
    return [
      false,
      "Unexpected key(s) in SKILL.md frontmatter: " + extra.join(", ") +
      ". Allowed properties are: " + allowed.join(", "),
    ];
  }
  for (const k of ["name", "description"]) {
    if (!(k in f)) return [false, "Missing '" + k + "' in frontmatter"];
  }
  for (
    const [key, max] of [["name", 64], ["description", 1024], [
      "compatibility",
      500,
    ]] as const
  ) {
    if (key === "compatibility" && !f[key]) continue;
    const val = f[key], label = key[0].toUpperCase() + key.slice(1);
    if (typeof val !== "string") {
      return [
        false,
        label + " must be a string, got " +
        (Array.isArray(val)
          ? "list"
          : val === null
          ? "NoneType"
          : typeof val === "object"
          ? "dict"
          : typeof val === "number"
          ? "int"
          : "bool"),
      ];
    }
    const v = key === "compatibility" ? val : val.trim();
    if (key === "name" && v) {
      if (!/^[a-z0-9-]+$/.test(v)) {
        return [
          false,
          "Name '" + v +
          "' should be kebab-case (lowercase letters, digits, and hyphens only)",
        ];
      }
      if (/^-|-$|--/.test(v)) {
        return [
          false,
          "Name '" + v +
          "' cannot start/end with hyphen or contain consecutive hyphens",
        ];
      }
    }
    if (key === "description" && /[<>]/.test(v)) {
      return [false, "Description cannot contain angle brackets (< or >)"];
    }
    if ([...v].length > max) {
      return [
        false,
        label + " is too long (" + [...v].length + " characters). Maximum is " +
        max + " characters.",
      ];
    }
  }
  return [true, "Skill is valid!"];
}
if (import.meta.main) {
  if (Deno.args.length !== 1) {
    console.log("Usage: quick_validate.ts <skill_directory>");
    Deno.exit(1);
  }
  const [ok, msg] = validate(Deno.args[0]);
  console.log(msg);
  Deno.exit(ok ? 0 : 1);
}
