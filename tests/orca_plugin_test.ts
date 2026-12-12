import { assert, command, temp } from "./helpers.ts";
import { join, readJson, ROOT, save } from "../scripts/package.ts";
import {
  autoUpdate,
  describe,
  install,
  lock,
  MARKER,
  packagedSkills,
  rewriteLinks,
  status,
  summarize,
  targets,
  uninstall,
} from "../orca/skills.ts";
import { bots, describeBots } from "../orca/bots.ts";
import { MOTION_LOCK } from "../scripts/sync_grok_bot_motion.ts";
import {
  LIMITS,
  measure,
  problems,
  report,
  treeEntries,
  workingEntries,
} from "../scripts/plugin_size.ts";
import { sha256 } from "../scripts/sync_grok_bots.ts";
import { encode } from "../scripts/package.ts";
import { pathToFileURL } from "node:url";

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
// Copies a folder; with `skill`, as that skill's copy, so its marker names it.
function copyTree(from: string, to: string, skill?: string) {
  Deno.mkdirSync(to, { recursive: true });
  for (const entry of Deno.readDirSync(from)) {
    const a = join(from, entry.name), b = join(to, entry.name);
    if (entry.isDirectory) copyTree(a, b);
    else Deno.copyFileSync(a, b);
  }
  if (skill) {
    const marker = readJson<Record<string, unknown>>(join(to, MARKER));
    Deno.writeTextFileSync(
      join(to, MARKER),
      JSON.stringify({ ...marker, skill }),
    );
  }
}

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

const lib = (home: string, version = "1.0.0") =>
  join(home, ".pstack-orca/versions", version);

Deno.test("orca plugin installs the library, skill copies, links and subagents", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    const report = install({ root, home });
    assert.deepEqual(report.added, ["alpha", "beta"]);
    const library = lib(home);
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
    assert.equal(
      text(join(home, ".claude/agents/helper.md")),
      `See [docs](${library}/docs/runtime.md).`,
    );
    const again = install({ root, home });
    assert.deepEqual(again.updated, ["alpha", "beta"]);
    assert.deepEqual(again.linked, []);
    assert.deepEqual(again.skipped, []);
  }));

Deno.test("orca plugin never replaces or removes what it did not write", () =>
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

Deno.test("orca plugin keeps files the owner added or changed inside its folders", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    const alpha = join(home, ".agents/skills/alpha");
    save(join(alpha, "private.md"), "notes");
    save(join(home, ".agents/skills/beta/SKILL.md"), "edited");
    save(join(lib(home), "my-notes.md"), "library notes");
    save(join(home, ".claude/agents/helper.md"), "edited agent");
    assert.throws(() => install({ root, home }), /my-notes\.md/);
    Deno.removeSync(join(lib(home), "my-notes.md"));
    const update = install({ root, home });
    assert.deepEqual(update.updated, []);
    assert.equal(update.skipped.length, 3);
    assert.equal(text(join(alpha, "private.md")), "notes");
    assert.equal(text(join(home, ".agents/skills/beta/SKILL.md")), "edited");
    const s = status({ root, home });
    assert.deepEqual(s.installed.filter((c) => c.changed).length, 2);
    save(join(lib(home), "later.md"), "library notes");
    const removed = uninstall({ root, home });
    assert.equal(text(join(alpha, "private.md")), "notes");
    assert.equal(text(join(home, ".claude/agents/helper.md")), "edited agent");
    assert.equal(text(join(lib(home), "later.md")), "library notes");
    assert.deepEqual(removed.skipped.map((s) => s.path).sort(), [
      alpha,
      join(home, ".agents/skills/beta"),
    ]);
  }));

Deno.test("orca plugin leaves the previous version working when an update fails", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    save(join(root, "orca-plugin.json"), JSON.stringify({ version: "1.1.0" }));
    const locked = join(root, "docs/locked.md");
    save(locked, "x");
    Deno.chmodSync(locked, 0o000);
    try {
      assert.throws(() => autoUpdate({ root, home }));
    } finally {
      Deno.chmodSync(locked, 0o644);
    }
    assert.equal(text(join(lib(home), "docs/runtime.md")), "adapter");
    assert(gone(lib(home, "1.1.0")));
    assert.equal(
      [...Deno.readDirSync(join(home, ".pstack-orca/versions"))].length,
      1,
      "no staging folder is left behind",
    );
    const retry = autoUpdate({ root, home });
    assert.deepEqual(retry?.updated, ["alpha", "beta"]);
    assert(gone(lib(home)), "the unused old version is removed");
    assert.match(
      text(join(home, ".agents/skills/alpha/SKILL.md")),
      /versions\/1\.1\.0\/docs\/runtime\.md/,
    );
  }));

type Journal = {
  journal: {
    dest: string;
    staging: string;
    old: string | null;
    skill?: string;
    agent?: boolean;
    hash?: string;
  }[];
  agents: Record<string, string>;
};
const stateFile = (home: string) => join(home, ".pstack-orca", MARKER);
const editState = (home: string, edit: (s: Journal) => void) => {
  const s = readJson<Journal>(stateFile(home));
  edit(s);
  Deno.writeTextFileSync(stateFile(home), JSON.stringify(s));
};

Deno.test("orca plugin never removes a path because of its name", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    const mine = join(
      home,
      ".agents/skills/.pstack-orca-old-my-backup/private.md",
    );
    save(mine, "keep");
    install({ root, home });
    save(join(lib(home), "..", ".pstack-orca-staging-notes/x.md"), "keep too");
    install({ root, home });
    uninstall({ root, home });
    assert.equal(text(mine), "keep");
    assert.equal(
      text(join(home, ".pstack-orca/versions/.pstack-orca-staging-notes/x.md")),
      "keep too",
    );
  }));

Deno.test("orca plugin finishes or undoes a swap an interrupted run left", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    const shared = join(home, ".agents/skills");
    // Stopped after moving alpha aside, before the new copy landed.
    const old = join(shared, ".pstack-orca-old-alpha-dead");
    const staging = join(shared, ".pstack-orca-staging-alpha-dead");
    Deno.renameSync(join(shared, "alpha"), old);
    copyTree(join(shared, "beta"), staging, "beta");
    // Stopped after beta's new copy landed, before the old one was removed.
    const oldBeta = join(shared, ".pstack-orca-old-beta-dead");
    copyTree(join(shared, "beta"), oldBeta);
    // Stopped before gamma's first copy landed.
    save(join(root, "skills/gamma/SKILL.md"), "new");
    editState(home, (s) => {
      s.journal = [
        { dest: join(shared, "alpha"), staging, old, skill: "alpha" },
        {
          dest: join(shared, "beta"),
          staging: join(shared, "x"),
          old: oldBeta,
          skill: "beta",
        },
        {
          dest: join(shared, "gamma"),
          staging: join(shared, "y"),
          old: null,
          skill: "gamma",
        },
      ];
    });
    save(join(root, "orca-plugin.json"), JSON.stringify({ version: "1.1.0" }));
    const report = autoUpdate({ root, home });
    assert.deepEqual(report?.updated, ["alpha", "beta"]);
    assert.deepEqual(report?.added, ["gamma"]);
    assert.deepEqual(report?.skipped, []);
    for (const p of [old, staging, oldBeta]) assert(gone(p), p);
    assert.equal(readJson<Journal>(stateFile(home)).journal.length, 0);
  }));

Deno.test("orca plugin keeps what the owner put in a swap an interrupted run left", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    const shared = join(home, ".agents/skills");
    // Beta's new copy landed; the owner wrote into the old one before the next run.
    const oldBeta = join(shared, ".pstack-orca-old-beta-dead");
    copyTree(join(shared, "beta"), oldBeta);
    save(join(oldBeta, "private.md"), "mine");
    // A copy stopped half built has no inventory to prove what is in it.
    const half = join(shared, ".pstack-orca-staging-alpha-dead");
    save(join(half, "SKILL.md"), "half");
    editState(home, (s) => {
      s.journal = [
        {
          dest: join(shared, "beta"),
          staging: join(shared, "x"),
          old: oldBeta,
          skill: "beta",
        },
        {
          dest: join(shared, "alpha"),
          staging: half,
          old: null,
          skill: "alpha",
        },
      ];
    });
    const report = install({ root, home });
    assert.equal(text(join(oldBeta, "private.md")), "mine");
    assert.equal(text(join(half, "SKILL.md")), "half");
    assert.deepEqual(
      report.skipped.map((s) => s.path).sort(),
      [oldBeta, half].sort(),
    );
    assert.equal(readJson<Journal>(stateFile(home)).journal.length, 0);
  }));

Deno.test("orca plugin keeps ownership of a subagent written just before a stop", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    const helper = join(home, ".claude/agents/helper.md");
    save(helper, "the new text the plugin wrote");
    const hash = sha256(encode("the new text the plugin wrote"));
    editState(home, (s) => {
      s.journal = [{
        dest: helper,
        staging: helper + ".gone",
        old: null,
        agent: true,
        hash,
      }];
    });
    save(join(root, "orca-plugin.json"), JSON.stringify({ version: "1.1.0" }));
    const report = autoUpdate({ root, home });
    assert.deepEqual(report?.agents, [helper]);
    assert.deepEqual(status({ root, home }).subagents.installed, ["helper.md"]);
  }));

Deno.test("orca plugin keeps the library a changed subagent links to", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    const helper = join(home, ".claude/agents/helper.md");
    Deno.writeTextFileSync(helper, text(helper) + "\nMy own rule.\n");
    save(join(root, "orca-plugin.json"), JSON.stringify({ version: "1.1.0" }));
    autoUpdate({ root, home });
    assert(!gone(join(lib(home), "docs/runtime.md")), "1.0.0 stays for helper");
    assert(gone(join(lib(home, "1.0.0"), "skills")) === false);
    uninstall({ root, home });
    assert(!gone(join(lib(home), "docs/runtime.md")), "and survives uninstall");
    assert.equal(text(helper).endsWith("My own rule.\n"), true);
  }));

const locks = (home: string) =>
  [...Deno.readDirSync(join(home, ".pstack-orca"))].map((e) => e.name)
    .filter((n) => n.startsWith(".pstack-orca-lock-")).sort();
const holdLock = (home: string, name: string, pid: number) =>
  Deno.writeTextFileSync(
    join(home, ".pstack-orca", `.pstack-orca-lock-${name}`),
    JSON.stringify({ package: "pstack-orca", pid, thread: 0, at: 0 }),
  );

Deno.test("orca plugin runs one install at a time", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    // A running process holds it, however long it has been running.
    holdLock(home, "theirs", Deno.ppid);
    assert.throws(() => install({ root, home }), /Another pstack-orca install/);
    assert.deepEqual(locks(home), [".pstack-orca-lock-theirs"]);
    // A process that has exited does not.
    Deno.removeSync(join(home, ".pstack-orca/.pstack-orca-lock-theirs"));
    holdLock(home, "dead", 999999);
    install({ root, home });
    assert.deepEqual(locks(home), [], "the dead lock is gone, ours released");
  }));

Deno.test("orca plugin lets only one of two runs take over a dead lock", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    holdLock(home, "dead", 999999);
    const t = targets(home);
    // A stops just before removing the dead lock; B, another running process, tries meanwhile.
    let second: unknown = null;
    const release = lock(t, undefined, (step) => {
      if (step !== "remove") return;
      try {
        lock(t, { pid: Deno.ppid, thread: 0 })();
      } catch (error) {
        second = error;
      }
    });
    assert.match(String(second), /Another pstack-orca install/);
    assert.equal(locks(home).length, 1, "only A's lock is left");
    release();
    assert.deepEqual(locks(home), []);
    // And the other way round: B looked first and holds the lock, so A stops and leaves B's lock alone.
    holdLock(home, "b", Deno.ppid);
    assert.throws(() => lock(t), /Another pstack-orca install/);
    assert.deepEqual(locks(home), [".pstack-orca-lock-b"]);
  }));

Deno.test("orca plugin goes on when another run releases its lock meanwhile", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    holdLock(home, "b", Deno.ppid);
    const t = targets(home);
    // B finishes and removes its lock just as A comes to read it.
    const release = lock(t, undefined, (step, path) => {
      if (step === "read") Deno.removeSync(path);
    });
    assert.equal(locks(home).length, 1, "A holds the lock");
    release();
    // A failure while A looks at the others leaves no lock of A's behind.
    holdLock(home, "b", Deno.ppid);
    assert.throws(
      () =>
        lock(t, undefined, () => {
          throw new Error("disk gone");
        }),
      /disk gone/,
    );
    assert.deepEqual(locks(home), [".pstack-orca-lock-b"]);
  }));

Deno.test("orca plugin does not take over a folder it did not create", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    const folder = join(home, ".pstack-orca");
    save(join(folder, ".lock"), "my own lock");
    assert.throws(() => install({ root, home }), /not created by pstack-orca/);
    assert.equal(text(join(folder, ".lock")), "my own lock");
    Deno.removeSync(join(folder, ".lock"));
    const secret = join(d, "secret.txt");
    save(secret, "private");
    Deno.symlinkSync(secret, join(folder, `${MARKER}.tmp`));
    assert.throws(() => install({ root, home }), /not created by pstack-orca/);
    assert.equal(text(secret), "private");
    Deno.removeSync(join(folder, `${MARKER}.tmp`));
    install({ root, home });
    assert.equal(text(secret), "private");
  }));

Deno.test("orca plugin keeps the library a linked subagent uses", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    const helper = join(home, ".claude/agents/helper.md");
    const mine = join(d, "dotfiles/helper.md");
    save(mine, text(helper) + "\nMy own rule.\n");
    Deno.removeSync(helper);
    Deno.symlinkSync(mine, helper);
    save(join(root, "orca-plugin.json"), JSON.stringify({ version: "1.1.0" }));
    autoUpdate({ root, home });
    assert(Deno.lstatSync(helper).isSymlink);
    assert(!gone(join(lib(home), "docs/runtime.md")), "1.0.0 stays for helper");
    uninstall({ root, home });
    assert(Deno.lstatSync(helper).isSymlink);
    assert(!gone(join(lib(home), "docs/runtime.md")), "and survives uninstall");
  }));

Deno.test("orca plugin removes only the links it created", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    Deno.mkdirSync(join(home, ".grok/skills"), { recursive: true });
    Deno.symlinkSync(
      join(home, ".agents/skills/alpha"),
      join(home, ".grok/skills/alpha"),
    );
    const report = install({ root, home });
    assert.deepEqual(report.linked, [join(home, ".grok/skills/beta")]);
    uninstall({ root, home });
    assert(Deno.lstatSync(join(home, ".grok/skills/alpha")).isSymlink);
    assert(gone(join(home, ".grok/skills/beta")));
  }));

Deno.test("orca plugin tracks copies through a linked shared skills folder", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    const real = join(d, "dotfiles/skills");
    Deno.mkdirSync(real, { recursive: true });
    Deno.mkdirSync(join(home, ".agents"), { recursive: true });
    Deno.symlinkSync(real, join(home, ".agents/skills"));
    install({ root, home });
    assert.equal(status({ root, home }).installed.length, 2);
    uninstall({ root, home });
    assert.deepEqual([...Deno.readDirSync(real)], []);
  }));

Deno.test("orca plugin dry run writes nothing and uninstall removes everything", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    const dry = install({ root, home, dryRun: true });
    assert.deepEqual(dry.added, ["alpha", "beta"]);
    assert.match(summarize(dry), /^Would add 2 skills/);
    assert(gone(join(home, ".agents")) && gone(join(home, ".pstack-orca")));
    install({ root, home });
    const planned = uninstall({ root, home, dryRun: true }).removed.length;
    assert(!gone(join(home, ".agents/skills/alpha")));
    assert.equal(uninstall({ root, home }).removed.length, planned);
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
    save(join(root, "skills/gamma/SKILL.md"), "new");
    Deno.removeSync(join(home, ".grok/skills/alpha"));
    Deno.removeSync(join(home, ".claude/agents/helper.md"));
    const report = autoUpdate({ root, home });
    assert.deepEqual(report?.updated, ["alpha"]);
    assert.deepEqual(report?.added, [], "a partial install gets no new skills");
    assert.deepEqual(
      report?.linked,
      [],
      "a link the owner removed stays removed",
    );
    assert.deepEqual(report?.agents, [], "so does a subagent");
    assert.equal(
      text(join(lib(home, "1.1.0"), "docs/runtime.md")),
      "adapter 1.1",
    );
    const s = status({ root, home });
    assert.equal(s.libraryVersion, "1.1.0");
    assert.deepEqual(s.missing, ["beta", "gamma"]);
    assert.match(describe(s), /grok: 0 links/);
  }));

Deno.test("orca plugin brings new skills to an owner who installed them all", () =>
  temp((d) => {
    const { root, home } = fixture(d);
    install({ root, home });
    Deno.removeSync(join(home, ".agents/skills/beta"), { recursive: true });
    save(join(root, "orca-plugin.json"), JSON.stringify({ version: "1.1.0" }));
    save(join(root, "skills/gamma/SKILL.md"), "new");
    const report = autoUpdate({ root, home });
    assert.deepEqual(report?.added, ["gamma"]);
    assert.deepEqual(report?.updated, ["alpha"]);
    assert.deepEqual(status({ root, home }).missing, ["beta"]);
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
    const library = join(home, ".pstack-orca/versions", report.version);
    const listed = command(Deno.execPath(), [
      "run",
      "-A",
      join(library, "scripts/pstack.ts"),
      "list",
      "--kind",
      "collections",
    ], d);
    assert.equal(listed.status, 0, listed.err);
    const models = join(d, "models.json");
    const setup = command(Deno.execPath(), [
      "run",
      "-A",
      join(library, "scripts/pstack.ts"),
      "setup",
      "--budget",
      "medium",
      "--output",
      models,
    ], d);
    assert.equal(setup.status, 0, setup.err);
    assert(Deno.statSync(models).isFile);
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
  for (const bot of list) {
    assert.match(bot.original.url, /^https:\/\//, bot.id);
    if (bot.id !== "benny") assert(bot.avatar, `${bot.id} has a recipe avatar`);
  }
});

Deno.test("grok bot motion is grok.com's code as locked, and draws every bot's avatar", async () => {
  type MotionLock = { factories: { ids: number[]; sha256: string }[] };
  const lock = readJson<MotionLock>(join(ROOT, MOTION_LOCK));
  // deno-lint-ignore no-explicit-any
  const g = globalThis as any;
  await import(
    pathToFileURL(join(ROOT, "vendor/grok-bot-motion/modules.js")).href
  );
  const entries = g.GROK_BOT_MOTION_MODULES as [number[], () => void][];
  assert.equal(entries.length, lock.factories.length);
  entries.forEach(([ids, factory], i) => {
    assert.deepEqual(ids, lock.factories[i].ids);
    assert.equal(sha256(encode(factory.toString())), lock.factories[i].sha256);
  });
  await import(
    pathToFileURL(join(ROOT, "vendor/grok-bot-motion/port.js")).href
  );
  const motion = g.GrokBotMotion.motion;
  const palettes = readJson<{ colors: Record<string, unknown> }>(
    join(ROOT, "vendor/grok-bot-motion/palettes.json"),
  );
  for (const bot of bots()) {
    if (!bot.avatar) continue;
    assert(
      motion.MOTION_BODIES.includes(
        motion.motionBodyForShape(bot.avatar.shape),
      ),
      `${bot.id}: ${bot.avatar.shape}`,
    );
    assert(palettes.colors[bot.avatar.color], `${bot.id}: ${bot.avatar.color}`);
  }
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
  assert.deepEqual(
    problems(measure(workingEntries(), "working tree")),
    [],
    "within Orca's plugin limits",
  );
});

Deno.test("plugin size counts files and folders the way Orca does", () =>
  temp((d) => {
    command("git", ["init", "-q"], d);
    save(join(d, "a/b/c.txt"), "12345");
    save(join(d, "top.md"), "x");
    command("git", ["add", "-A"], d);
    command("git", [
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@t",
      "commit",
      "-qm",
      "t",
    ], d);
    const m = measure(treeEntries("HEAD", d), "HEAD");
    assert.deepEqual([m.entries, m.files, m.folders, m.bytes, m.deepest], [
      4,
      2,
      2,
      6,
      3,
    ]);
    assert.deepEqual(m.byTop["a/"], { entries: 3, bytes: 5 });
    assert.equal(measure(workingEntries(d), "w").entries, 4);
    const over = { ...m, entries: LIMITS.entries + 1, bytes: LIMITS.bytes + 1 };
    assert.equal(problems(over).length, 2);
    assert.match(report(m, m), /Files and folders \| 4 /);
  }));
