import { sha256 } from "./sync_grok_bots.ts";
import lock from "../vendor/grok-bots.lock.json" with { type: "json" };
import catalog from "./lauren-bots.json" with { type: "json" };
import terms from "./host-terms.json" with { type: "json" };

type Port = { skills?: Record<string, string> };
type Recipe = {
  profile: {
    name: string;
    title: string;
    description: string;
    avatarShape: string;
    avatarColor: string;
  };
  memory: { kind: string; createdAt?: string; content: string }[];
  skills: { name: string; description: string; content: string }[];
  routines: {
    name: string;
    slug: string;
    description: string;
    content: string;
  }[];
  plugins: { name: string; pluginId: string; description: string }[];
  gettingStarted?: { skill: string };
};

const ports: Record<string, Port> = catalog.ports;
const rules: Record<string, Record<string, string>> = terms.botRecipes;
const root = new URL("../", import.meta.url);

function slug(value: string) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(value)) {
    throw Error(`Invalid package slug: ${value}`);
  }
  return value;
}

// Match original spans once. A host substitution must never rewrite its own output.
function adapter(id: string) {
  const replacements = rules[id];
  if (!replacements) return (text: string) => text;
  const spans = Object.keys(replacements).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(spans.map(RegExp.escape).join("|"), "g");
  return (text: string) => text.replace(pattern, (span) => replacements[span]);
}

function startRule(content: string) {
  const rule = content.split("\nFires on:\n")[1]?.split("\n\n")[0].trim();
  if (rule === "- webhook") return { on: "webhook.call" };
  const match = rule?.match(/^- cron `([^`\n]+)`$/);
  if (!match) throw Error(`Unmapped published trigger: ${rule}`);
  return { trigger: match[1] };
}

function sameInventory(left: string[], right: string[], label: string) {
  if (JSON.stringify(left.toSorted()) !== JSON.stringify(right.toSorted())) {
    throw Error(`Inventory differs from published recipes: ${label}`);
  }
}

// Gmail is carried by Orca's Google connector. The pstack plugin contributes skills.
export function pluginConnector(name: string, pluginId: string) {
  return name === "Gmail" && pluginId === "45893410" ? "google" : undefined;
}

export function outputs() {
  const files: Record<string, string> = {};
  const skillNames = new Set<string>();
  sameInventory(Object.keys(ports), lock.map((row) => row.name), "bots");
  for (const row of lock) {
    const id = slug(row.name);
    const bytes = Deno.readFileSync(
      new URL(`vendor/grok-bots/${id}.json`, root),
    );
    if (sha256(bytes) !== row.sha256) {
      throw Error(`${id}: recipe differs from its lock`);
    }
    const recipe: Recipe = JSON.parse(new TextDecoder().decode(bytes));
    const port = ports[id];
    const adapt = adapter(id);
    const folder = `bots/${id}/`;
    const description = adapt(recipe.profile.description);
    const purpose = description.split("\n\n")[0];
    const soul = [`# ${recipe.profile.name}`, description];
    if (recipe.profile.title !== recipe.profile.name) {
      soul.push(`Published title: ${recipe.profile.title}`);
    }
    const names: string[] = [];
    const alias = (name: string) => slug(port.skills?.[name] ?? name);

    for (const skill of recipe.skills) {
      const name = alias(skill.name);
      names.push(name);
      // Both recipes use the same declared name. Keep these in their own bot namespace.
      const base = skill.name === "Make Bot UI" ? folder : "";
      const path = base + `skills/${name}/SKILL.md`;
      if (skillNames.has(path)) throw Error(`Duplicate skill path: ${path}`);
      skillNames.add(path);
      const end = skill.content.indexOf("\n---\n", 4);
      if (!skill.content.startsWith("---\n") || end < 0) {
        throw Error(`Missing frontmatter: ${id}/${name}`);
      }
      files[path] = adapt(skill.content).replace(
        /^name: .+$/m,
        `name: ${name}`,
      );
    }

    const automations = recipe.routines.map((routine) => {
      const prompt = `automations/${slug(routine.slug)}.md`;
      if (folder + prompt in files) {
        throw Error(`Duplicate prompt: ${id}/${prompt}`);
      }
      const description = routine.description === routine.name
        ? ""
        : adapt(routine.description) + "\n\n";
      files[folder + prompt] = description + adapt(routine.content) + "\n";
      return { name: routine.name, prompt, ...startRule(routine.content) };
    });

    if (names.length) {
      soul.push(
        "## Skills\n\n" +
          recipe.skills.map(({ name }) => {
            const installed = alias(name);
            const label = adapt(name);
            return `- ${
              label === installed ? "" : label + ": "
            }\`skills/${installed}/SKILL.md\``;
          }).join("\n"),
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
    for (const { name, pluginId, description } of recipe.plugins) {
      if (pluginConnector(name, pluginId) === "google") {
        soul.push(
          `Gmail (published plugin ${pluginId}): ${
            adapt(description)
          } Use the owner's connected mailbox. If access is missing, ask the owner to connect Google for this bot.`,
        );
      } else if (name === "pstack" && pluginId === "9717366") {
        soul.push(
          `pstack (published plugin ${pluginId}): ${
            adapt(description)
          } Use skills from \`<pstack>/skills/\` when the job calls for them.`,
        );
      } else throw Error(`${id}: unmapped dependency ${name} (${pluginId})`);
    }
    const url = row.shareId
      ? `https://x.ai/bot/${row.shareId}`
      : `https://grok.com/marketplace/bots/${row.slug}`;
    const template = {
      name: recipe.profile.name,
      purpose,
      source: {
        url,
        creator: row.creator.name,
        title: recipe.profile.title,
        avatarShape: recipe.profile.avatarShape,
        avatarColor: recipe.profile.avatarColor,
        plugins: recipe.plugins.map((plugin) => ({
          ...plugin,
          description: adapt(plugin.description),
        })),
        ...(recipe.gettingStarted
          ? {
            gettingStarted: {
              ...recipe.gettingStarted,
              skill: alias(recipe.gettingStarted.skill),
            },
          }
          : {}),
        routines: recipe.routines.map(({ name, slug, description }) => ({
          name,
          slug,
          description: adapt(description),
        })),
      },
      includePstack: dependencies.includes("pstack"),
      skills: names,
      automations,
    };
    files[folder + "template.json"] = JSON.stringify(template, null, 2) + "\n";
    files[folder + "SOUL.md"] = soul.join("\n\n") + "\n";
    const facts = recipe.memory.map((m) =>
      `\n- ${m.createdAt ? m.createdAt + " " : ""}${
        adapt(m.content)
      } · from: published ${m.kind}`
    );
    const topic = `memory/${id}.md`;
    if (facts.length) {
      files[folder + topic] = `# ${recipe.profile.name}\n` + facts.join("") +
        "\n";
    }
    files[folder + "MEMORY.md"] = "# Memory\n" +
      (facts.length ? `\n- Published notes: [${id}](${topic}).\n` : "");
  }
  return files;
}

if (import.meta.main) console.log(JSON.stringify(outputs()));
