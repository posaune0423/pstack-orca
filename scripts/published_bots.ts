// Render hash-verified recipes. build.py adds the package adapter to each skill.
import lock from "../vendor/grok-bots.lock.json" with { type: "json" };
import catalog from "./lauren-bots.json" with { type: "json" };
import terms from "./host-terms.json" with { type: "json" };

type Rules = { lines?: Record<string, string>; terms?: Record<string, string> };
type Port = {
  skills?: Record<string, string>;
  commands?: Record<string, string | null>;
  automations?: Record<string, { name: string; file: string }>;
  webhookSkillSha256?: string;
};
type Recipe = {
  profile: { name: string; title: string; description: string };
  memory: { content: string }[];
  skills: { name: string; description: string; content: string }[];
  routines: { slug: string; content: string }[];
  plugins: { name: string }[];
  gettingStarted?: { skill: string };
};

const ports: Record<string, Port> = catalog.ports;
const rules: Record<string, Rules> = terms.botRecipes;
const root = new URL("../", import.meta.url);

function slug(value: string) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(value)) {
    throw Error(`Invalid package slug: ${value}`);
  }
  return value;
}

function portable(text: string, rules: Rules) {
  for (const [prefix, replacement] of Object.entries(rules.lines ?? {})) {
    text = text.split("\n").map((line) =>
      line.startsWith(prefix) ? replacement : line
    ).join("\n");
  }
  for (const [from, to] of Object.entries(rules.terms ?? {})) {
    text = text.replaceAll(from, () => to);
  }
  return text.trim();
}

function startRule(content: string) {
  const rule = content.split("\nFires on:\n")[1]?.split("\n\n")[0].trim();
  if (rule === "- webhook") return { on: "webhook.call" };
  const match = rule?.match(/^- cron `([^`\n]+)`$/);
  if (!match) throw Error(`Unmapped published trigger: ${rule}`);
  return { trigger: match[1] };
}

async function digest(bytes: Uint8Array<ArrayBuffer>) {
  const sha = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(sha), (b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function sameInventory(left: string[], right: string[], label: string) {
  if (JSON.stringify(left.toSorted()) !== JSON.stringify(right.toSorted())) {
    throw Error(`Inventory differs from published recipes: ${label}`);
  }
}

export async function outputs() {
  const files: Record<string, string> = {};
  const skillNames = new Set<string>();
  function addSkill(name: string, summary: string, body: string) {
    if (skillNames.has(name)) {
      throw Error(`Duplicate packaged skill: ${name}`);
    }
    skillNames.add(name);
    files[`skills/${slug(name)}/SKILL.md`] =
      `---\nname: ${name}\ndescription: ${
        JSON.stringify(summary)
      }\n---\n\n${body}\n`;
  }

  sameInventory(Object.keys(ports), lock.map((row) => row.name), "bots");
  for (const row of lock) {
    const id = slug(row.name);
    const bytes = await Deno.readFile(
      new URL(`vendor/grok-bots/${id}.json`, root),
    );
    if (await digest(bytes) !== row.sha256) {
      throw Error(`${id}: recipe differs from its lock`);
    }
    const recipe: Recipe = JSON.parse(new TextDecoder().decode(bytes));
    const port = ports[id];
    const adapt = (value: string) => portable(value, rules[id] ?? {});
    const folder = `bots/${id}/`;
    const description = adapt(recipe.profile.description);
    const purpose = description.split("\n\n")[0];
    const soul = [`# ${recipe.profile.name}`, description];
    const names: string[] = [];
    const alias = (name: string) => slug(port.skills?.[name] ?? name);

    for (const skill of recipe.skills) {
      const name = alias(skill.name);
      names.push(name);
      if (name === "make-bot-ui") {
        // This public command already implements EggBot's webhook workflow for Orca.
        if (
          await digest(new TextEncoder().encode(skill.content)) !==
            port.webhookSkillSha256
        ) {
          throw Error(`${id}: review make-bot-ui against the updated source`);
        }
      } else {
        const body = skill.content.replace(/^---\n[\s\S]*?\n---\n/, "");
        addSkill(name, adapt(skill.description), adapt(body));
      }
    }

    sameInventory(
      Object.keys(port.automations ?? {}),
      recipe.routines.map((r) => r.slug),
      id,
    );
    const prompts = new Map<string, string>();
    const automations = recipe.routines.map((routine) => {
      const local = port.automations?.[routine.slug];
      if (!local) throw Error(`${id}: missing automation ${routine.slug}`);
      const prompt = `automations/${slug(local.file)}.md`;
      const body = adapt(routine.content.split("\n\nFires on:")[0]);
      prompts.set(routine.slug, body);
      if (folder + prompt in files) {
        throw Error(`${id}: duplicate prompt ${prompt}`);
      }
      files[folder + prompt] = body + "\n";
      return { name: local.name, prompt, ...startRule(routine.content) };
    });

    // Preserve public commands which invoked a profile or wake before its source skill list was available.
    for (const [name, wake] of Object.entries(port.commands ?? {})) {
      const body = wake === null ? description : prompts.get(wake);
      if (!body) throw Error(`${name}: unknown wake ${wake}`);
      names.push(name);
      addSkill(name, `Use for ${recipe.profile.title}. ${purpose}`, body);
    }
    if (names.length) {
      soul.push(
        "## Skills\n\n" +
          names.map((name) => `- \`skills/${name}/SKILL.md\``).join("\n"),
      );
    }
    if (recipe.gettingStarted) {
      const first = alias(recipe.gettingStarted.skill);
      if (!names.includes(first)) {
        throw Error(`${id}: missing first-run skill ${first}`);
      }
      soul.push(`On first use, read \`skills/${first}/SKILL.md\`.`);
    }
    const dependencies = recipe.plugins.map((plugin) => plugin.name);
    for (const dependency of dependencies) {
      if (dependency === "Gmail") {
        soul.push(
          "Use the owner's connected Gmail mailbox. If access is missing, ask the owner to connect Google for this bot.",
        );
      } else if (dependency === "pstack") {
        soul.push(
          "Use pstack skills from `<pstack>/skills/` when the job calls for them.",
        );
      } else throw Error(`${id}: unmapped dependency ${dependency}`);
    }
    const url = row.shareId
      ? `https://x.ai/bot/${row.shareId}`
      : `https://grok.com/marketplace/bots/${row.slug}`;
    const template = {
      name: recipe.profile.name,
      purpose,
      source: { url, creator: row.creator.name },
      includePstack: dependencies.includes("pstack"),
      skills: names,
      automations,
    };
    files[folder + "template.json"] = JSON.stringify(template, null, 2) + "\n";
    files[folder + "SOUL.md"] = soul.join("\n\n") + "\n";
    const facts = recipe.memory.map((m) =>
      "\n- " + adapt(m.content).split("\n").join(" ")
    );
    files[folder + "MEMORY.md"] = "# Memory\n" +
      (facts.length ? facts.join("") + "\n" : "");
  }
  return files;
}

if (import.meta.main) console.log(JSON.stringify(await outputs()));
