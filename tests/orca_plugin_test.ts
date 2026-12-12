import { assert, command, temp } from "./helpers.ts";
import { join, readJson, ROOT, save } from "../scripts/package.ts";
import {
  AGENT_MARK,
  autoUpdate,
  describe,
  install,
  MARKER,
  packagedSkills,
  rewriteLinks,
  status,
  summarize,
  uninstall,
} from "../orca/skills.ts";
import { bots, describeBots } from "../orca/bots.ts";

type Manifest = {
  version: string;
  main: string;
  contributes: { panels: { entry: string }[] };
};

function fixture(d: string, version = "1.0.0") {
  const root = join(d, "plugin"), home = join(d, "home");
  save(join(root, "orca-plugin.json"), JSON.stringify({ version }));
  save(
    join(root, "skills/alpha/SKILL.md"),
    "Read [the adapter](../../docs/runtime.md#maps), [beta](../beta/SKILL.md), [own](scripts/run.sh) and [web](https://x.dev).",
  );
  save(join(root, "skills/alpha/scripts/run.sh"), "echo");
  save(join(root, "skills/alpha/__pycache__/x.pyc"), "");
  save(join(root, "skills/beta/SKILL.md"), "beta");
  save(join(root, "docs/runtime.md"), "adapter");
  save(join(root, "agents/helper.md"), "See [docs](../docs/runtime.md).");
  Deno.mkdirSync(join(home, ".grok"), { recursive: true });
  Deno.mkdirSync(join(home, ".claude"), { recursive: true });
  return { root, home };
}
const gone = (p: string) => {
  try {
    Deno.lstatSync(p);
    return false;
  } catch {
    return true;
  }
};
const text = (p: string) => Deno.readTextFileSync(p);

Deno.test("orca plugin rewrites links that leave a skill to the library copy", () => {
  assert.equal(
    rewriteLinks(
      "[a](../../docs/x.md#y) [b](./c.md) [c](#top) [d](mailto:a@b)",
      "/lib/skills/s",
      "/lib/skills/s",
    ),
    "[a](/lib/docs/x.md#y) [b](./c.md) [c](#top) [d](mailto:a@b)",
  );
  assert.equal(
    rewriteLinks("[a](../x y.md)", "/l i/b", null),
    "[a](../x y.md)",
    "a link with a space is not a Markdown link to begin with",
  );
  assert.equal(
    rewriteLinks("[a](../x.md)", "/l i/b", null),
    "[a](</l i/x.md>)",
  );
});

Deno.test("orca plugin installs the library, skill copies, links and subagents", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    const report = install({ root, home });
    assert.deepEqual(report.added, ["alpha", "beta"]);
    const library = join(home, ".pstack-orca");
    assert.equal(text(join(library, "docs/runtime.md")), "adapter");
    assert.equal(
      readJson<{ version: string }>(join(library, MARKER)).version,
      "1.0.0",
    );
    const alpha = join(home, ".agents/skills/alpha");
    assert.equal(
      text(join(alpha, "SKILL.md")),
      `Read [the adapter](${library}/docs/runtime.md#maps), [beta](${library}/skills/beta/SKILL.md), [own](scripts/run.sh) and [web](https://x.dev).`,
    );
    assert.equal(text(join(alpha, "scripts/run.sh")), "echo");
    assert(gone(join(alpha, "__pycache__")));
    assert.equal(Deno.realPathSync(join(home, ".grok/skills/alpha")), alpha);
    assert(gone(join(home, ".gemini")), "absent agents get no folder");
    const helper = text(join(home, ".claude/agents/helper.md"));
    assert(helper.startsWith(`See [docs](${library}/docs/runtime.md).`));
    assert(helper.trimEnd().endsWith(AGENT_MARK));
    const again = install({ root, home });
    assert.deepEqual(again.updated, ["alpha", "beta"]);
    assert.deepEqual(again.linked, []);
  }));

Deno.test("orca plugin never replaces entries it did not create", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    save(join(home, ".agents/skills/alpha/SKILL.md"), "mine");
    save(join(home, ".grok/skills/beta/SKILL.md"), "mine too");
    save(join(home, ".claude/agents/helper.md"), "my agent");
    const report = install({ root, home });
    assert.deepEqual(report.added, ["beta"]);
    assert.equal(report.skipped.length, 3);
    uninstall({ root, home });
    assert.equal(text(join(home, ".agents/skills/alpha/SKILL.md")), "mine");
    assert.equal(text(join(home, ".grok/skills/beta/SKILL.md")), "mine too");
    assert.equal(text(join(home, ".claude/agents/helper.md")), "my agent");
    assert(gone(join(home, ".agents/skills/beta")));
    assert(gone(join(home, ".pstack-orca")));
    save(join(home, ".pstack-orca/notes.md"), "unrelated");
    assert.throws(() => install({ root, home }), /not created by pstack-orca/);
  }));

Deno.test("orca plugin dry run writes nothing and uninstall removes everything", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    const dry = install({ root, home, dryRun: true });
    assert.deepEqual(dry.added, ["alpha", "beta"]);
    assert.match(summarize(dry), /^Would add 2 skills/);
    assert(gone(join(home, ".agents")) && gone(join(home, ".pstack-orca")));
    install({ root, home });
    assert.equal(uninstall({ root, home, dryRun: true }).removed.length, 6);
    assert(!gone(join(home, ".agents/skills/alpha")));
    assert.equal(uninstall({ root, home }).removed.length, 6);
    for (
      const p of [
        ".grok/skills/alpha",
        ".agents/skills/alpha",
        ".claude/agents/helper.md",
        ".pstack-orca",
      ]
    ) assert(gone(join(home, p)), p);
  }));

Deno.test("orca plugin refreshes what an older version installed", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    assert.equal(autoUpdate({ root, home }), null, "no install, no update");
    install({ root, home, skills: ["alpha"] });
    assert.equal(autoUpdate({ root, home }), null, "same version");
    save(join(root, "orca-plugin.json"), JSON.stringify({ version: "1.1.0" }));
    save(join(root, "docs/runtime.md"), "adapter 1.1");
    const report = autoUpdate({ root, home });
    assert.deepEqual(report?.updated, ["alpha"]);
    assert.deepEqual(report?.added, [], "skills the owner left out stay out");
    assert.equal(
      text(join(home, ".pstack-orca/docs/runtime.md")),
      "adapter 1.1",
    );
    const s = status({ root, home });
    assert.equal(s.libraryVersion, "1.1.0");
    assert.deepEqual(s.missing, ["beta"]);
    assert.deepEqual(s.subagents.installed, ["helper.md"]);
    assert.match(describe(s), /grok: 1 links/);
  }));

Deno.test("orca plugin installs the real package with every link resolving", () =>
  temp((d) => {
    const home = join(d, "home");
    Deno.mkdirSync(join(home, ".claude"), { recursive: true });
    const report = install({ home });
    assert.equal(report.added.length, packagedSkills().length);
    assert.equal(report.skipped.length, 0);
    assert(report.agents.some((p) => p.endsWith("poteto-agent.md")));
    const broken: string[] = [];
    const check = (file: string) => {
      for (
        const [, target] of text(file).matchAll(/\]\(([^)\s#]+)[^)\s]*\)/g)
      ) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
        const path = target.startsWith("/") ? target : join(file, "..", target);
        if (gone(path)) broken.push(`${file}: ${target}`);
      }
    };
    const shared = join(home, ".agents/skills");
    for (const name of packagedSkills()) check(join(shared, name, "SKILL.md"));
    for (const p of report.agents) check(p);
    assert.deepEqual(broken, [], broken.join("\n"));
  }));

Deno.test("orca plugin offers a copy link for every published bot", () => {
  const list = bots();
  const templates = [...Deno.readDirSync(join(ROOT, "bots"))].filter((e) =>
    e.isDirectory
  );
  assert.equal(list.length, templates.length);
  for (const bot of list) {
    assert.match(bot.copy ?? "", /^https:\/\/share\.orca\.dev\//);
  }
  assert.match(describeBots(list), /benny: /);
});

Deno.test("orca plugin manifest matches the package and Orca's content rules", () => {
  const manifest = readJson<Manifest>(join(ROOT, "orca-plugin.json"));
  const claude = readJson<Manifest>(join(ROOT, ".claude-plugin/plugin.json"));
  assert.equal(manifest.version, claude.version);
  for (
    const file of [
      manifest.main,
      ...manifest.contributes.panels.map((p) => p.entry),
    ]
  ) {
    assert(Deno.statSync(join(ROOT, file)).isFile, file);
  }
  const tracked = command("git", ["ls-files", "-s"]).out.trim().split("\n");
  assert.deepEqual(
    tracked.filter((line) => line.startsWith("120000 ")),
    [],
    "Orca refuses symlinks in a plugin",
  );
  assert(tracked.length < 2000, "Orca loads at most 2,000 files");
});
