import { cpSync } from "node:fs";
import { homedir } from "node:os";
import { assert, cli, command, temp } from "./helpers.ts";
import {
  dirname,
  entries,
  exists,
  files,
  join,
  jsonText,
  loadSources,
  readJson,
  relative,
  resolve,
  ROOT,
  save,
  SKILL_FOLDERS,
  SOURCE,
} from "../scripts/package.ts";
import {
  dropBlock,
  HAND_WRITTEN,
  handWrittenFiles,
  modelDefaults,
  outputs,
  reword,
  validateVendor,
} from "../scripts/build.ts";
import { mergedMemory } from "../scripts/bot_install.ts";
Deno.test("package traversal excludes installed dependencies and keeps similarly named directories", () =>
  temp((d) => {
    const scripts = join(d, "skills/poteto-mode/scripts");
    const sibling = join(scripts, "node_modules_backup/stale.ts");
    save(join(scripts, "node_modules/commander/package.json"), "{}");
    save(sibling, "");
    assert.deepEqual(files(d), [sibling]);
  }));
Deno.test("vendor tree locks cover every file and exact upstream bytes", () =>
  temp((d) => {
    cpSync(join(ROOT, "vendor"), join(d, "vendor"), {
      recursive: true,
      verbatimSymlinks: true,
    });
    save(join(d, "vendor/pstack/.DS_Store"), "finder");
    validateVendor(d);
    for (
      const f of [
        "vendor/pstack/skills/added.md",
        "vendor/lauren/how/added.md",
        "vendor/lauren/extra/SKILL.md",
      ]
    ) {
      save(join(d, f), "new");
      assert.throws(() => validateVendor(d), /added.md|extra/);
      Deno.removeSync(join(d, f));
      if (f.includes("/extra/")) {
        Deno.removeSync(join(d, "vendor/lauren/extra"));
      }
    }
    validateVendor(d);
    const scopedTerms = readJson<{ terms: { path?: string }[] }>(
      join(ROOT, "scripts/host-terms.json"),
    ).terms;
    let count = 0;
    for (const dir of ["skills", "agents", "docs/guide"]) {
      for (const p of files(join(SOURCE, dir))) {
        const rel = relative(SOURCE, p);
        if (
          !p.endsWith(".md") && !Object.hasOwn(HAND_WRITTEN, rel) &&
          !scopedTerms.some((term) => term.path === rel)
        ) {
          assert.deepEqual(
            Deno.readFileSync(join(ROOT, rel)),
            Deno.readFileSync(p),
          );
          count++;
        }
      }
    }
    assert(count > 50);
    assert.deepEqual(
      Deno.readFileSync(join(ROOT, "LICENSE")),
      Deno.readFileSync(join(SOURCE, "LICENSE")),
    );
  }));
Deno.test("repository entry points, agent metadata, top level and hand-written links", () => {
  for (
    const f of [
      ...files(join(ROOT, "skills")).filter((p) => p.endsWith("/SKILL.md")),
      ...files(join(ROOT, "agents")),
    ]
  ) {
    const s = Deno.readTextFileSync(f),
      link = s.match(/\[the runtime adapter\]\(([^)]+)\)/)?.[1];
    assert(link, f);
    assert.equal(
      resolve(dirname(f), link),
      join(ROOT, "docs/harness/runtime.md"),
    );
    if (f.includes("/agents/")) {
      assert.doesNotMatch(s.split("---")[1], /^(model|is_background):/m);
    }
  }
  const top = new Set(
    command("git", ["ls-files"]).out.trimEnd().split("\n").map((l) =>
      l.split("/")[0]
    ),
  );
  assert.deepEqual(
    [...top].sort(),
    [
      ".claude-plugin",
      ".github",
      ".gitignore",
      "AGENTS.md",
      "CHANGELOG.md",
      "CLAUDE.md",
      "GEMINI.md",
      "LICENSE",
      "README.md",
      "agents",
      "bots",
      "deno.json",
      "deno.lock",
      "docs",
      "gemini-extension.json",
      "orca",
      "orca-plugin.json",
      "scripts",
      "skills",
      "tests",
      "vendor",
    ].sort(),
  );
  for (
    const f of [
      "README.md",
      "AGENTS.md",
      ...["docs", "docs/harness"].flatMap((d) =>
        entries(join(ROOT, d)).filter((n) => n.endsWith(".md")).map((n) =>
          join(d, n)
        )
      ),
    ]
  ) {
    for (
      const [, link] of Deno.readTextFileSync(join(ROOT, f)).matchAll(
        /\]\(([^)#\s]+)(#[^)]*)?\)/g,
      )
    ) {
      if (!link.includes("://") && !link.startsWith("mailto:")) {
        assert(exists(resolve(ROOT, dirname(f), link)), f + ": " + link);
      }
    }
  }
});
Deno.test("worktree audit reports missing transcript evidence", () =>
  temp((d) => {
    const repo = join(d, "repo"),
      wt = join(d, "worktree"),
      bin = join(d, "bin");
    const git = (...args: string[]) => {
      const r = command("git", args, d, {
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
      });
      assert.equal(r.status, 0, r.err);
    };
    git("init", "-b", "main", repo);
    git(
      "-C",
      repo,
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.invalid",
      "commit",
      "--allow-empty",
      "-m",
      "base",
    );
    git("-C", repo, "worktree", "add", "-b", "feature", wt);
    save(join(bin, "gh"), "#!/bin/sh\nprintf '[]\\n'\n");
    Deno.chmodSync(join(bin, "gh"), 0o755);
    const r = command(
      join(ROOT, "skills/poteto-mode/scripts/worktree-audit.sh"),
      ["-b", "main", repo],
      d,
      { PATH: bin + ":" + Deno.env.get("PATH"), PSTACK_TRANSCRIPTS_DIR: "" },
    );
    assert.equal(r.status, 0, r.err);
    assert.match(r.out, /review-no-chat-history/);
    assert.doesNotMatch(r.out, /\tsafe\t/);
  }));
Deno.test("host installs preview, detect conflicts before first write and reinstall idempotently", () =>
  temp((d) => {
    const args = ["install", "--target", "all", "--project", d];
    assert.equal(cli([...args, "--dry-run"]).created, 0);
    assert.deepEqual(entries(d), []);
    const conflict = join(d, ".gemini/skills/poteto-mode");
    save(join(conflict, "SKILL.md"), "owner");
    assert.throws(() => cli(args), /Refusing/);
    assert(!exists(join(d, ".agents")));
    Deno.removeSync(conflict, { recursive: true });
    const first = cli(args);
    assert(first.skillsPerTarget >= 63);
    for (const host of Object.values(SKILL_FOLDERS)) {
      const folder = join(d, host);
      assert.equal(entries(folder).length, first.skillsPerTarget);
      for (const n of entries(folder)) {
        assert.equal(
          Deno.realPathSync(join(folder, n)),
          Deno.realPathSync(join(ROOT, "skills", n)),
        );
      }
    }
    assert.equal(cli(args).created, 0);
  }));
Deno.test("model configuration validates provider catalog, persists choices through budgets and panel appends", () =>
  temp((d) => {
    const out = join(d, "config"), catalog = join(d, "catalog");
    const args = ["setup", "--output", out], large = cli(args).config.roles;
    const defaults = modelDefaults();
    for (const [r, values] of Object.entries(defaults.roles)) {
      const selections = [large[r]].flat();
      assert.deepEqual(
        selections.map((v) =>
          typeof v === "string" ? v : v.model + " " + v.effort
        ),
        values,
      );
    }
    save(
      catalog,
      jsonText({
        codex: [{ id: "known", efforts: ["high"] }],
        gemini: ["g"],
        claude: [{
          id: large["perf-issue"].model,
          efforts: [large["perf-issue"].effort],
        }],
      }),
    );
    const role = [
      ...args,
      "--role",
      "bug-fix",
      "--catalog",
      catalog,
      "--agent",
      "codex",
    ];
    const original = Deno.readTextFileSync(out);
    for (
      const bad of [["--model", "unknown"], [
        "--model",
        "known",
        "--effort",
        "invented",
      ], ["--inherit"]]
    ) {
      assert.throws(() => cli([...role, ...bad]));
      assert.equal(Deno.readTextFileSync(out), original);
    }
    cli([...role, "--model", "known", "--effort", "high"]);
    cli([...args, "--role", "hillclimb", "--inherit"]);
    cli([
      ...args,
      "--role",
      "perf-issue",
      "--agent",
      "claude",
      "--catalog",
      catalog,
      "--model",
      large["perf-issue"].model,
      "--effort",
      large["perf-issue"].effort,
    ]);
    const small = cli([...args, "--budget", "small"]).config.roles;
    assert.deepEqual(small["bug-fix"], {
      agent: "codex",
      model: "known",
      effort: "high",
    });
    assert.equal(small.hillclimb, "inherit-parent");
    assert.deepEqual(small["perf-issue"], large["perf-issue"]);
    const efforts = ["xhigh", "high", "medium", "low"];
    for (
      const r of Object.keys(small).filter((r) =>
        !["bug-fix", "hillclimb", "perf-issue"].includes(r)
      )
    ) {
      const prev = [large[r]].flat();
      [small[r]].flat().forEach((v, i) =>
        typeof v === "string" ? assert.equal(v, prev[i]) : assert.equal(
          v.effort,
          efforts[Math.min(efforts.indexOf(prev[i].effort) + 2, 3)],
        )
      );
    }
    assert.deepEqual(cli([...args, "--budget", "large"]).config.roles, {
      ...large,
      "bug-fix": small["bug-fix"],
      hillclimb: "inherit-parent",
    });
    const panel = [...args, "--role", "arena runners"];
    assert.deepEqual(
      cli([...panel, "--inherit", "--append"]).config.roles["arena runners"],
      [...large["arena runners"], "inherit-parent"],
    );
    cli([
      ...panel,
      "--agent",
      "codex",
      "--model",
      "known",
      "--catalog",
      catalog,
    ]);
    assert.deepEqual(
      cli([
        ...panel,
        "--agent",
        "gemini",
        "--model",
        "g",
        "--append",
        "--catalog",
        catalog,
      ]).config.roles["arena runners"].map((v: { agent: string }) => v.agent),
      ["codex", "gemini"],
    );
    for (
      const bad of [
        [...args, "--agent-default", "--agent", "devin"],
        [...args, "--role", "swarm workers", "--agent-default"],
        [
          ...args,
          "--role",
          "swarm workers",
          "--agent",
          "devin",
          "--agent-default",
          "--model",
          "swe-2-1",
        ],
        [
          ...args,
          "--role",
          "swarm workers",
          "--agent",
          "devin",
          "--agent-default",
          "--effort",
          "high",
        ],
        [
          ...args,
          "--role",
          "swarm workers",
          "--agent",
          "devin",
          "--agent-default",
          "--catalog",
          catalog,
        ],
      ]
    ) {
      assert.throws(() => cli(bad), /--agent-default/);
    }
    assert.throws(
      () =>
        cli([
          ...args,
          "--role",
          "swarm workers",
          "--agent",
          "devin",
          "--agent-default",
          "--inherit",
        ]),
      /--inherit/,
    );
    assert.deepEqual(
      cli([
        ...args,
        "--role",
        "swarm workers",
        "--agent",
        "devin",
        "--agent-default",
      ]).config.roles["swarm workers"],
      { agent: "devin" },
    );
    assert.deepEqual(
      cli([
        ...panel,
        "--agent",
        "devin",
        "--agent-default",
        "--append",
      ]).config.roles["arena runners"],
      [
        { agent: "codex", model: "known" },
        { agent: "gemini", model: "g" },
        { agent: "devin" },
      ],
    );
    assert.deepEqual(
      cli([...args, "--budget", "small"]).config.roles["swarm workers"],
      { agent: "devin" },
    );
    for (
      const f of ["skills/setup-pstack/SKILL.md", "docs/harness/claude-code.md"]
    ) {
      save(
        join(d, f),
        Deno.readTextFileSync(join(SOURCE, f)).replace(
          /^bug-fix: .*/m,
          "bug-fix: new-model-high",
        ),
      );
    }
    assert.throws(() => modelDefaults(d), /bug-fix.*new-model/);
  }));
Deno.test("model setup accepts only plain IDs for an agent default", () =>
  temp((d) => {
    const out = join(d, "config");
    const role = "swarm workers";
    const args = ["setup", "--output", out, "--role", role, "--agent-default"];
    for (const agent of ["claude-agent-teams", "opencode2"]) {
      assert.deepEqual(cli([...args, "--agent", agent]).config.roles[role], {
        agent,
      });
    }
    const original = Deno.readTextFileSync(out);
    assert.throws(() => cli([...args, "--agent", "x; id"]), /Invalid agent ID/);
    assert.equal(Deno.readTextFileSync(out), original);
  }));
Deno.test("model setup rejects explicitly empty conflicting options", () =>
  temp((d) => {
    const out = join(d, "config");
    const setup = ["setup", "--output", out];
    cli(setup);
    const original = Deno.readTextFileSync(out);
    const role = [...setup, "--role", "swarm workers"];

    for (const flag of ["--model=", "--effort=", "--catalog="]) {
      assert.throws(
        () => cli([...role, "--agent", "devin", "--agent-default", flag]),
        /--agent-default/,
        flag,
      );
      assert.equal(Deno.readTextFileSync(out), original);
    }
    for (const flag of ["--agent=", "--model=", "--effort=", "--catalog="]) {
      assert.throws(() => cli([...role, "--inherit", flag]), /--inherit/, flag);
      assert.equal(Deno.readTextFileSync(out), original);
    }
  }));
Deno.test("bot install preserves reviewed content, memory, archives and skill ownership", () =>
  temp((d) => {
    save(join(d, "bot.json"), "{}");
    save(join(d, "AGENTS.md"), "runtime");
    save(join(d, "SOUL.md"), "mine");
    save(join(d, "MEMORY.md"), "# Memory\n\n- old\n");
    const args = ["install-bot", "--bot-home", d];
    assert.deepEqual(cli(args).requiredFlags, ["--replace-soul"]);
    assert.throws(() => cli([...args, "--apply"]), /Existing bot content/);
    const result = cli([...args, "--apply", "--replace-soul"]);
    assert(result.preservedExistingMemory);
    assert(result.files.includes("MEMORY.md"));
    assert.equal(
      Deno.readTextFileSync(join(d, ".pstack-orca/SOUL.original.md")),
      "mine",
    );
    assert.equal(Deno.readTextFileSync(join(d, "AGENTS.md")), "runtime");
    assert(Deno.readTextFileSync(join(d, "MEMORY.md")).endsWith("- old\n"));
    assert.equal(cli([...args, "--apply"]).memoryLinesAdded, 0);
    save(join(d, "MEMORY.md"), "- old\n");
    assert.equal(cli([...args, "--apply"]).memoryLinesAdded, 0);
    const s = join(d, "skills", entries(join(d, "skills"))[0], "SKILL.md"),
      rec = join(d, ".pstack-orca/install.json");
    const dependency = join(dirname(s), "node_modules/local/package.json");
    save(dependency, "{}");
    assert.throws(() => cli([...args, "--apply"]), /Existing skill differs/);
    assert.equal(Deno.readTextFileSync(dependency), "{}");
    Deno.removeSync(join(dirname(s), "node_modules"), { recursive: true });
    save(s, "owner edit");
    assert.throws(() => cli([...args, "--apply"]), /Existing skill differs/);
    assert.equal(Deno.readTextFileSync(s), "owner edit");
    save(rec, "[]");
    assert.throws(() => cli([...args, "--apply"]), /install record/);
  }));
Deno.test("upgrade moves intact published facts and keeps the owner's notes private", () =>
  temp((home) => {
    const id = "koala";
    const { memory } = readJson<
      { memory: { content: string; kind: string }[] }
    >(
      join(ROOT, "vendor/grok-bots", id + ".json"),
    );
    const lines = memory.map((m) =>
      `- ${m.content} · from: published ${m.kind}`
    );
    const index = join(home, "MEMORY.md");
    const topic = join(home, "memory", id + ".md");
    const receipt = join(home, ".pstack-orca/install.json");
    save(join(home, "bot.json"), "{}");
    save(
      receipt,
      jsonText({ skills: {}, memory: memory.map((m) => m.content) }),
    );
    const args = [
      "install-bot",
      "--template",
      id,
      "--bot-home",
      home,
      "--apply",
    ];
    save(index, lines.slice(1).join("\r\n") + "\r\n- Private note\r\n");
    assert.throws(() => cli(args), /archived, edited or forgotten/);
    assert(!exists(topic));
    save(index, lines.join("\r\n") + "\r\n- Private note\r\n");
    cli(args);
    const migrated = Deno.readTextFileSync(index);
    assert(migrated.endsWith("- Private note\r\n"));
    assert(migrated.includes("memory/koala.md"));
    for (const line of lines) assert(!migrated.includes(line));
    assert(!Deno.readTextFileSync(topic).includes("Private note"));
    save(topic, "Owner edit");
    assert.throws(() => cli(args), /Memory topic was edited/);
    assert.equal(Deno.readTextFileSync(topic), "Owner edit");
  }));
Deno.test("portable bot installs contain pinned references and no installer paths", () =>
  temp((dir) => {
    const head = command("git", ["rev-parse", "HEAD"]).out.trim();
    const repo = "https://github.com/posaune0423/pstack-orca";
    for (const id of entries(join(ROOT, "bots"))) {
      const home = join(dir, id);
      save(join(home, "bot.json"), "{}");
      cli([
        "install-bot",
        "--portable",
        "--template",
        id,
        "--bot-home",
        home,
        "--apply",
      ]);
      for (const file of files(home)) {
        const content = Deno.readTextFileSync(file);
        for (const path of [ROOT, homedir(), home, "<pstack>"]) {
          assert(
            !content.includes(path),
            relative(home, file) + " contains " + path,
          );
        }
        if (file.endsWith("/SKILL.md")) {
          assert(
            content.includes(
              `[the runtime adapter](${repo}/blob/${head}/docs/harness/runtime.md)`,
            ),
          );
        }
      }
      const soul = Deno.readTextFileSync(join(home, "SOUL.md"));
      if (id === "dr-eggbot") {
        assert(soul.includes(`${repo}/tree/${head}/skills/`));
        assert(soul.includes("skills/design-orca-bot/SKILL.md"));
      }
      if (id === "benny") {
        assert(
          soul.includes(`${repo}/blob/${head}/skills/poteto-mode/SKILL.md`),
        );
        const setup = Deno.readTextFileSync(
          join(home, "skills/benny-setup/SKILL.md"),
        );
        assert(
          setup.includes(
            `${repo}/blob/${head}/vendor/pstack/automations/benny/skills/setup-benny/SKILL.md`,
          ),
        );
      }
    }
  }));
Deno.test("converting a local bot keeps its old Soul only in the private backup", () =>
  temp((home) => {
    save(join(home, "bot.json"), "{}");
    const args = ["install-bot", "--template", "benny", "--bot-home", home];
    cli([...args, "--apply"]);
    const soul = join(home, "SOUL.md");
    const before = Deno.readTextFileSync(soul);
    assert(before.includes(ROOT));
    const preview = cli([...args, "--portable"]);
    assert.deepEqual(preview.requiredFlags, ["--replace-soul"]);
    assert(
      preview.shareNotice.includes(
        "https://github.com/posaune0423/pstack-orca/tree/",
      ),
    );
    cli([...args, "--portable", "--apply", "--replace-soul"]);
    assert.equal(
      Deno.readTextFileSync(join(home, ".pstack-orca/SOUL.original.md")),
      before,
    );
    for (const file of [soul, ...files(join(home, "skills"))]) {
      assert(!Deno.readTextFileSync(file).includes(ROOT), relative(home, file));
    }
  }));
Deno.test("older installed hashes refresh untouched skills and preserve owner links", () =>
  temp((d) => {
    save(join(d, "bot.json"), "{}");
    const args = [
        "install-bot",
        "--template",
        "benny",
        "--bot-home",
        d,
        "--apply",
      ],
      n = "benny-setup",
      target = join(d, "skills", n);
    Deno.mkdirSync(dirname(target), { recursive: true });
    Deno.symlinkSync(join(ROOT, "skills", n), target);
    Deno.mkdirSync(join(d, ".agents/skills"), { recursive: true });
    Deno.symlinkSync(join(ROOT, "skills", n), join(d, ".agents/skills", n));
    Deno.symlinkSync(d, join(d, "skills/foreign"));
    const first = cli(args);
    assert.equal(first.removedPackageLinks.length, 2);
    assert(!first.preservedExistingMemory);
    assert(!Deno.lstatSync(target).isSymlink);
    assert(Deno.lstatSync(join(d, "skills/foreign")).isSymlink);
    for (
      const name of entries(join(d, "skills")).filter((n) => n !== "foreign")
    ) {
      for (
        const [, wrapped, plain] of Deno.readTextFileSync(
          join(d, "skills", name, "SKILL.md"),
        ).matchAll(/\]\((?:<([^>]+)>|([^)]+))\)/g)
      ) {
        const dest = wrapped ?? plain;
        if (!dest.includes("://")) {
          assert(exists(resolve(d, "skills", name, dest)));
        }
      }
    }
    const f = join(target, "SKILL.md");
    save(f, "old installed bytes");
    const record = join(d, ".pstack-orca/install.json"),
      r = readJson<{ skills: Record<string, string> }>(record);
    r.skills[n] = "b33";
    save(record, jsonText(r));
    assert.throws(() => cli(args));
    r.skills[n] = createHash("sha256").update("SKILL.md\0old installed bytes\0")
      .digest("hex");
    save(record, jsonText(r));
    cli(args);
    assert.match(Deno.readTextFileSync(f), /runtime adapter/);
  }));
import { createHash } from "node:crypto";
Deno.test("fact merging respects original line endings, fences, comments and archived facts", () => {
  const seed = "# Memory\n\n- First\n- Second\n", date = "2026-01-01";
  assert.deepEqual(mergedMemory(null, seed, date), [
    "# Memory\n\n- 2026-01-01 First\n- 2026-01-01 Second\n",
    2,
  ]);
  assert.equal(
    mergedMemory("# Memory\r\n\r\n- Old\r\n", seed, date)[0],
    "# Memory\r\n\r\n- 2026-01-01 First\r\n- 2026-01-01 Second\r\n- Old\r\n",
  );
  const old = "\n```\n- First\n```\n<!--\n- Second\n-->\n\n- Real\n";
  assert(
    mergedMemory(old, seed, date)[0].endsWith(
      "-->\n\n- 2026-01-01 First\n- 2026-01-01 Second\n- Real\n",
    ),
  );
  assert.deepEqual(mergedMemory("- Old · from: chat", seed, date, ["First"]), [
    "- 2026-01-01 Second\n- Old · from: chat",
    1,
  ]);
});
Deno.test("generation stops at hand-written collisions and consumes all wording rules", () => {
  function override(k: string, value: string | null, check: () => void) {
    const old = HAND_WRITTEN[k];
    try {
      HAND_WRITTEN[k] = value;
      check();
    } finally {
      if (old === undefined) delete HAND_WRITTEN[k];
      else HAND_WRITTEN[k] = old;
    }
  }
  override(
    "skills/make-bot-ui/SKILL.md",
    "0".repeat(40),
    () => assert.throws(handWrittenFiles, /recorded 0000/),
  );
  override(
    "skills/poteto-help/",
    null,
    () => assert.throws(handWrittenFiles, /upstream has [a-f0-9]{40}/),
  );
  override(
    "skills/no-such-skill/",
    null,
    () => assert.throws(handWrittenFiles, /listed, but no such file/),
  );
  override(
    "skills/samwise-garden/",
    null,
    () => assert.throws(outputs, /written by/),
  );
  const used = new Set<string>();
  outputs(used);
  const table = readJson<{ terms: unknown[]; dropBlocks: unknown[] }>(
    join(ROOT, "scripts/host-terms.json"),
  );
  assert.equal(used.size, table.terms.length + table.dropBlocks.length);
  assert.equal(
    dropBlock("- a\n- remove\n  child\n- b\n", "- remove"),
    "- a\n- b\n",
  );
  assert.equal(dropBlock("first\nsecond\n", "second"), null);
  assert.equal(dropBlock("```\nsecond\n```", "second"), null);
  assert.equal(
    reword("A 42\n\nDelete\n\nB", "f.md", {
      terms: [{ find: "(\\d+)", replace: "[$1]", regex: true }],
      dropBlocks: [{ path: "f.md", startsWith: "Delete" }],
    }, new Set()),
    "A [42]\n\nB",
  );
});
Deno.test("new lock files inside a hand-written folder require an explicit reviewed blob and local file", () => {
  const tracked = loadSources()[0].entry.files;
  const newPath = "skills/design-orca-bot/references/new.md",
    existing = "skills/design-orca-bot/SKILL.md";
  const file = (path: string) => ({
    path,
    sha: "1".repeat(40),
    mode: "100644",
    size: 0,
  });
  HAND_WRITTEN["skills/design-orca-bot/"] = null;
  try {
    assert.throws(
      () => handWrittenFiles([...tracked, file(newPath)]),
      /references\/new.md \(recorded/,
    );
    HAND_WRITTEN[newPath] = file(newPath).sha;
    assert.throws(
      () => handWrittenFiles([...tracked, file(newPath)]),
      /listed, but no such file/,
    );
    delete HAND_WRITTEN[newPath];
    HAND_WRITTEN[existing] = file(existing).sha;
    assert(existing in handWrittenFiles([...tracked, file(existing)]));
  } finally {
    delete HAND_WRITTEN[newPath];
    delete HAND_WRITTEN[existing];
    delete HAND_WRITTEN["skills/design-orca-bot/"];
  }
});
