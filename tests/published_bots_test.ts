import { strict as assert } from "node:assert";
import { cli as invoke } from "./helpers.ts";
import { join, resolve } from "node:path";
import lock from "../vendor/grok-bots.lock.json" with { type: "json" };
import terms from "../scripts/host-terms.json" with { type: "json" };

type Recipe = {
  profile: {
    name: string;
    description: string;
    title: string;
    avatarShape: string;
    avatarColor: string;
  };
  skills: { name: string; content: string }[];
  routines: {
    name: string;
    slug: string;
    description: string;
    content: string;
  }[];
  plugins: { name: string; pluginId: string; description: string }[];
  memory: { kind: string; createdAt?: string; content: string }[];
  gettingStarted?: { skill: string };
};

// The installed public paths are independent of the generator's catalog.
const paths: Record<string, Record<string, string>> = {
  "dr-eggbot": {
    "Design a Grok Bot": "design-orca-bot",
    "Make Bot UI": "make-bot-ui",
    "Routine healthcheck": "automation-healthcheck",
    "Transcript healthcheck": "transcript-healthcheck",
  },
  loom: {
    "Make Bot UI": "loom-webhook-ui",
    "Custom Gmail thread UI": "loom-inbox-ui",
  },
  samwise: { "samwise-gardening": "samwise-garden" },
  tinkabot: { "publish-cursor-plugin": "publish-plugin" },
};

function cli(...args: string[]) {
  return invoke(args);
}

// Only spans explicitly mapped in host-terms may differ. Protect replacement
// text with indices so overlapping keys cannot accidentally rewrite a result.
function translated(id: string, text: string) {
  const rules: Record<string, Record<string, string>> = terms.botRecipes;
  const entries = Object.entries(rules[id] ?? {}).sort(([a], [b]) =>
    b.length - a.length
  );
  for (const [i, [from]] of entries.entries()) {
    text = text.replaceAll(from, "\0" + i + "\0");
  }
  return text.replace(/\0(\d+)\0/g, (_, index) => entries[Number(index)][1]);
}

function parts(markdown: string) {
  const end = markdown.indexOf("\n---\n", 4);
  assert(markdown.startsWith("---\n") && end > 0);
  return [
    markdown.slice(0, end + 5),
    markdown.slice(end + 5).replace(/^\n+/, ""),
  ];
}

const templates: Record<string, ReturnType<typeof cli>> = Object.fromEntries(
  cli("list", "--kind", "bots").map((t: { id: string }) => [t.id, t]),
);
const read = Deno.readTextFile;
for (const row of lock) {
  const id = row.name;
  Deno.test(`${id}: canonical recipe matches fresh install and reinstall`, async () => {
    const source: Recipe = JSON.parse(
      await read(`vendor/grok-bots/${id}.json`),
    );
    const template = templates[id];
    const alias = (n: string) => paths[id]?.[n] ?? n;
    const expectedNames = source.skills.map((s) => alias(s.name));
    assert.deepEqual(template.skills, expectedNames);
    assert.equal(template.name, source.profile.name);
    assert.equal(template.source.creator, row.creator.name);
    for (const key of ["title", "avatarShape", "avatarColor"] as const) {
      assert.equal(template.source[key], source.profile[key]);
    }
    assert.deepEqual(
      template.source.plugins,
      source.plugins.map((plugin) => ({
        ...plugin,
        description: translated(id, plugin.description),
      })),
    );
    assert.deepEqual(
      template.source.gettingStarted,
      source.gettingStarted && { skill: alias(source.gettingStarted.skill) },
    );
    assert.deepEqual(
      template.source.routines,
      source.routines.map(({ slug, name, description }) => ({
        slug,
        name,
        description: translated(id, description),
      })),
    );
    assert.equal(
      template.includePstack,
      source.plugins.some((p) => p.name === "pstack"),
    );
    const plan = cli(
      "automations",
      "--template",
      id,
      "--bot",
      id,
      "--timezone",
      "Asia/Tokyo",
    );
    assert.equal(plan.commands.length, source.routines.length);
    for (const [i, routine] of source.routines.entries()) {
      const command: string[] = plan.commands[i];
      const value = (flag: string) => {
        assert(command.includes(flag));
        return command[command.indexOf(flag) + 1];
      };
      assert.equal(value("--name"), routine.name);
      const prompt = value("--prompt");
      assert(prompt.includes(translated(id, routine.content)));
      assert(
        prompt.includes(translated(id, routine.description)) ||
          routine.description === routine.name,
      );
      const [, fires] = routine.content.split("\nFires on:\n");
      assert(fires && prompt.endsWith(fires.trimEnd() + "\n"));
      if (fires.startsWith("- webhook")) {
        assert.equal(value("--on"), "webhook.call");
      } else {
        assert.equal(value("--trigger"), fires.match(/^- cron `([^`]+)`/)![1]);
        assert.equal(value("--timezone"), "Asia/Tokyo");
      }
      assert(command.includes("--disabled"));
    }
    const home = await Deno.makeTempDir();
    try {
      await Deno.writeTextFile(join(home, "bot.json"), "{}");
      for (const first of [true, false]) {
        const result = cli(
          "install-bot",
          "--template",
          id,
          "--bot-home",
          home,
          "--apply",
        );
        assert.equal(
          result.memoryLinesAdded,
          first && source.memory.length ? 1 : 0,
        );
        const installed: string[] = [];
        if (
          expectedNames.length || await exists(join(home, "skills"))
        ) {
          for await (const d of Deno.readDir(join(home, "skills"))) {
            installed.push(d.name);
          }
        }
        assert.deepEqual(installed.sort(), expectedNames.toSorted());
        const soul = await read(join(home, "SOUL.md"));
        const description = translated(id, source.profile.description);
        assert(
          soul.startsWith(
            "# " + source.profile.name + "\n\n" + description + "\n",
          ),
        );
        assert.equal(template.purpose, description.split("\n\n")[0]);
        assert(soul.includes(source.profile.title));
        const firstRun = soul.match(
          /^On first use, read `skills\/(.+?)\/SKILL\.md`\.$/m,
        )?.[1];
        assert.equal(
          firstRun,
          source.gettingStarted && alias(source.gettingStarted.skill),
        );
        for (const plugin of source.plugins) {
          assert(soul.includes(translated(id, plugin.description)));
          assert(
            soul.includes(
              `${plugin.name} (published plugin ${plugin.pluginId})`,
            ),
          );
          assert(
            soul.includes(
              plugin.name === "pstack" ? resolve("skills") : "connect Google",
            ),
          );
        }
        const facts = source.memory.map((m) =>
          `- ${m.createdAt ? m.createdAt + " " : ""}${
            translated(id, m.content)
          } · from: published ${m.kind}`
        );
        const memory = join(home, "MEMORY.md");
        const topic = `memory/${id}.md`;
        if (facts.length) {
          const note = await read(join(home, topic));
          const index = await read(memory);
          assert(index.includes(topic));
          for (const fact of facts) {
            assert(note.includes(fact));
            assert(!index.includes(fact));
          }
        } else assert(!await exists(join(home, topic)));
        for (const skill of source.skills) {
          const path = `skills/${alias(skill.name)}/SKILL.md`;
          assert(soul.includes("`" + path + "`"));
          const [front, body] = parts(skill.content);
          const [gotFront, withAdapter] = parts(await read(join(home, path)));
          assert.equal(
            gotFront,
            translated(id, front).replace(
              /^name: .+$/m,
              "name: " + alias(skill.name),
            ),
            skill.name,
          );
          const adapterEnd = withAdapter.indexOf("\n\n");
          assert.match(
            withAdapter.slice(0, adapterEnd),
            /^Before following this file, read \[the runtime adapter\]/,
          );
          assert(
            withAdapter.slice(0, adapterEnd).includes(
              resolve("docs/harness/runtime.md"),
            ),
          );
          const gotBody = withAdapter.slice(adapterEnd + 2);
          const packaged = "bots/loom/skills/loom-webhook-ui/SKILL.md";
          let expectedBody = translated(id, body);
          if (id === "loom" && skill.name === "Custom Gmail thread UI") {
            const absolute = resolve(packaged);
            expectedBody = expectedBody.replace(
              "../../" + packaged,
              /[\s()]/.test(absolute) ? "<" + absolute + ">" : absolute,
            );
            assert(await exists(absolute));
          }
          assert.equal(gotBody, expectedBody, path);
          if (skill.name === "Make Bot UI") {
            assert(gotBody.includes("append the same JSON to a local log"));
            assert(gotBody.includes("Drain that log from the automation"));
            assert.equal(
              gotBody.includes("sudo tailscale up"),
              id === "dr-eggbot",
            );
          }
        }
        assert.equal(await read(join(home, "bot.json")), "{}");
      }
    } finally {
      await Deno.remove(home, { recursive: true });
    }
  });
}

async function exists(path: string) {
  try {
    await Deno.stat(path);
    return true;
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return false;
    throw error;
  }
}

Deno.test("project install excludes retired commands and keeps the independent pstack workflow", async () => {
  const names = cli("list", "--kind", "skills").map((s: { name: string }) =>
    s.name
  );
  for (
    const name of [
      "loom-context-draft",
      "bond-mission",
      "den-relay",
      "wing-draft",
      "koala-launch",
      "porshe-collectibles",
      "stank-reminder",
      "tteoki-account-edit",
      "foreman-ops",
      "jobs-feature-edit",
    ]
  ) {
    assert(!names.includes(name), name);
  }
  assert(names.includes("make-bot-ui"));
  assert(templates.benny.skills.includes("benny-setup"));
  const project = await Deno.makeTempDir();
  try {
    cli("install", "--target", "codex", "--project", project);
    const installed = [];
    for await (const item of Deno.readDir(join(project, ".agents/skills"))) {
      installed.push(item.name);
    }
    assert.deepEqual(installed.sort(), names.toSorted());
    assert.equal(
      await Deno.realPath(join(project, ".agents/skills/make-bot-ui")),
      await Deno.realPath("skills/make-bot-ui"),
    );
  } finally {
    await Deno.remove(project, { recursive: true });
  }
});
