import templates from "./skill_templates.json" with { type: "json" };
import { exists, fail, join, resolve, save } from "../package.ts";
export function init(name: string, path: string) {
  const root = resolve(path, name);
  if (!name || name.includes("/") || name === "." || name === "..") {
    throw Error("Invalid skill name: " + name);
  }
  if (exists(root)) throw Error("Skill directory already exists: " + root);
  const title = name.split("-").map((w) =>
      w[0]?.toUpperCase() + w.slice(1).toLowerCase()
    ).join(" "),
    fill = (s: string) =>
      s.replaceAll("{skill_name}", name).replaceAll("{skill_title}", title);
  console.log(
    "🚀 Initializing skill: " + name + "\n   Location: " + path + "\n",
  );
  Deno.mkdirSync(root, { recursive: true });
  console.log("✅ Created skill directory: " + root);
  const items = {
    "SKILL.md": fill(templates.SKILL_TEMPLATE),
    "scripts/example.ts": "#!/usr/bin/env -S deno run\nconsole.log(" +
      JSON.stringify("This is an example script for " + name) + ");\n",
    "references/api_reference.md": fill(templates.EXAMPLE_REFERENCE),
    "assets/example_asset.txt": templates.EXAMPLE_ASSET,
  };
  for (const [p, text] of Object.entries(items)) {
    save(join(root, p), text);
    console.log("✅ Created " + p);
  }
  Deno.chmodSync(join(root, "scripts/example.ts"), 0o755);
  console.log(
    "\n✅ Skill '" + name + "' initialized successfully at " + root +
      "\n\nNext steps:\n1. Edit SKILL.md to complete the TODO items and update the description\n2. Customize or delete the example files in scripts/, references/, and assets/\n3. Run the validator when ready to check the skill structure",
  );
}
if (import.meta.main) {
  try {
    if (Deno.args.length < 3 || Deno.args[1] !== "--path") {
      throw Error("Usage: init_skill.ts <skill-name> --path <path>");
    }
    init(Deno.args[0], Deno.args[2]);
  } catch (e) {
    fail(e);
  }
}
