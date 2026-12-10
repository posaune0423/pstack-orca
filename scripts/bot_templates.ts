// Emit the build's path-to-content map. Each bot owns its skills' namespace.
import { join } from "node:path";

type Template = {
  profile: { name: string; description: string };
  memory: { content: string; kind: string; createdAt?: string }[];
  skills: { name: string; content: string }[];
  routines: {
    name: string;
    slug: string;
    description: string;
    content: string;
  }[];
  plugins: { name: string; pluginId: string; description: string }[];
};
type Source = {
  name: string;
  sha256: string;
  creator: { name: string };
  shareId?: string;
  slug?: string;
  unavailable?: string;
};
type Term = { find: string; replace: string };

function slug(name: string) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    throw new Error(`Invalid folder name: ${name}`);
  }
  return name;
}

function trigger(routine: Template["routines"][number]) {
  const wake = routine.content.match(/^Fires on:\n- ([^\n]+)$/m)?.[1];
  if (wake === "webhook") return { on: "webhook.call" };
  const cron = wake?.match(/^cron `([^`]+)`$/)?.[1];
  if (cron && cron.split(/\s+/).length === 5) return { trigger: cron };
  throw new Error(`Unrecognized wake for ${routine.name}: ${wake}`);
}

export async function templates(root: string) {
  const read = (file: string) => Deno.readTextFile(join(root, file));
  const lock: Source[] = JSON.parse(await read("vendor/grok-bots.lock.json"));
  const terms: Term[] =
    JSON.parse(await read("scripts/host-terms.json")).botTerms;
  const port = (text: string) =>
    terms.reduce((s, rule) => s.replaceAll(rule.find, rule.replace), text);
  const files: Record<string, string> = {};
  const names = new Set<string>();
  for (const entry of lock) {
    if (entry.unavailable) continue;
    const home = `bots/${slug(entry.name)}`;
    const filename = entry.name + ".json";
    if (names.has(filename)) throw new Error(`Duplicate source: ${filename}`);
    names.add(filename);
    const path = `vendor/grok-bots/${filename}`;
    const raw = await Deno.readFile(join(root, path));
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", raw))
      .toHex();
    if (hash !== entry.sha256) {
      throw new Error(`Source differs from lock: ${path}`);
    }
    const bot: Template = JSON.parse(new TextDecoder().decode(raw));
    const soul = port(bot.profile.description);
    files[home + "/SOUL.md"] = soul.endsWith("\n") ? soul : soul + "\n";
    const memory = bot.memory.map((fact) => ({
      ...fact,
      content: port(fact.content),
    }));
    files[home + "/MEMORY.md"] = [
      "# Memory",
      ...memory.map((fact, index) =>
        (index === 0 ? "\n- " : "- ") + fact.content
      ),
    ].join("\n") + "\n";
    const skills = bot.skills.map((skill) => {
      const name = slug(port(skill.name).toLowerCase().replaceAll(" ", "-"));
      const path = `${home}/skills/${name}/SKILL.md`;
      if (Object.hasOwn(files, path)) {
        throw new Error(`Duplicate skill: ${path}`);
      }
      files[path] = port(skill.content);
      return name;
    });
    const automations = bot.routines.map((routine) => {
      const prompt = `automations/${slug(routine.slug)}.md`;
      if (Object.hasOwn(files, home + "/" + prompt)) {
        throw new Error(`Duplicate routine: ${prompt}`);
      }
      files[home + "/" + prompt] = port(routine.content);
      return { name: routine.name, prompt, ...trigger(routine) };
    });
    const url = entry.shareId
      ? `https://x.ai/bot/${entry.shareId}`
      : `https://grok.com/marketplace/bots/${entry.slug}`;
    files[home + "/template.json"] = JSON.stringify(
      {
        name: bot.profile.name,
        purpose: soul.split("\n")[0],
        source: { url, creator: entry.creator.name, path },
        skills,
        automations,
        memory,
        plugins: bot.plugins,
      },
      null,
      2,
    ) + "\n";
  }
  for await (const entry of Deno.readDir(join(root, "vendor/grok-bots"))) {
    if (entry.name !== ".DS_Store" && !names.has(entry.name)) {
      throw new Error(`Unlisted bot: ${entry.name}`);
    }
  }
  return files;
}

if (import.meta.main) console.log(JSON.stringify(await templates(Deno.cwd())));
