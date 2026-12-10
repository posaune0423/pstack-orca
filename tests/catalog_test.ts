import { assert, cli, temp } from "./helpers.ts";
import {
  dirname,
  entries,
  exists,
  files,
  FLAG,
  join,
  linkedOriginal,
  metadata,
  recipes,
  relative,
  resolve,
  ROOT,
  save,
  SOURCE,
  splitFront,
  template,
} from "../scripts/package.ts";
import {
  collectionsCatalog,
  HAND_WRITTEN,
  handWrittenFiles,
} from "../scripts/build.ts";
import { snapshot } from "../scripts/snapshot.ts";
import { automations } from "../scripts/bot_automations.ts";
Deno.test("collection aliases preserve every original and user entry point", () => {
  const cs = collectionsCatalog().collections;
  assert.deepEqual(cs.map((c) => c.id).sort(), [
    "brainmaxxing",
    "how",
    "noodle",
  ]);
  const names = new Set<string>();
  for (const c of cs) {
    assert(c.skills.length);
    for (const s of c.skills) {
      const p = join(ROOT, "skills", s.name, "SKILL.md"),
        t = Deno.readTextFileSync(p);
      assert(t.includes(FLAG));
      assert(!names.has(s.name));
      names.add(s.name);
      assert.equal(
        resolve(dirname(p), linkedOriginal(t)!),
        join(ROOT, "vendor/lauren", c.id, s.originalPath),
      );
      assert(exists(join(ROOT, s.sourcePath)));
    }
  }
  for (
    const n of [
      "reflect",
      "brainmaxxing-reflect",
      "noodle-reflect",
      "how",
      "how-standalone",
    ]
  ) assert(exists(join(ROOT, "skills", n, "SKILL.md")));
});
Deno.test("brain preview and copy leave hooks and existing notes untouched", () =>
  temp((d) => {
    const args = ["init-brain", "--project", d];
    assert(cli(args).dryRun);
    assert.deepEqual(entries(d), []);
    const first = cli([...args, "--apply"]);
    assert(first.files.length > 0);
    assert(!exists(join(d, ".claude")));
    assert.deepEqual(cli([...args, "--apply"]).files, []);
    save(first.files[0], "owner notes");
    assert.throws(
      () => cli([...args, "--apply"]),
      /Existing brain content differs/,
    );
    assert.equal(Deno.readTextFileSync(first.files[0]), "owner notes");
  }));
Deno.test("snapshots follow installed and relocated package links and skip out-of-scope links and cycles", () =>
  temp((d) => {
    cli(["install", "--project", d, "--target", "codex"]);
    const output = join(d, "out.md");
    const s = snapshot(join(d, ".agents/skills"), output);
    assert(s.files > 130 && s.bytes > 0);
    assert.match(Deno.readTextFileSync(output), /### 2\. Auditor/);
    assert.match(
      Deno.readTextFileSync(output),
      /vendor\/lauren\/brainmaxxing\/.agents\/skills\/meditate\/SKILL.md/,
    );
    const original = join(
        SOURCE,
        "automations/benny/skills/setup-benny/SKILL.md",
      ),
      copy = join(d, "copy");
    save(
      join(copy, "SKILL.md"),
      "Read [complete original workflow](<" + original + ">)",
    );
    snapshot(copy, output);
    assert(Deno.readTextFileSync(output).includes("=== " + original + " ==="));
    const scoped = join(d, "scope");
    save(join(scoped, "own.md"), "visible");
    Deno.symlinkSync(d, join(scoped, "outside"));
    Deno.symlinkSync(scoped, join(scoped, "loop"));
    const result = snapshot(scoped, output);
    assert.equal(result.files, 1);
    assert.deepEqual(result.skippedOutsideScope, [join(scoped, "outside")]);
    assert.throws(() => snapshot(join(d, "absent"), output));
  }));
Deno.test("bot skills, titled prompts, source attribution, Soul and invocation flags match their runtime", () => {
  const upstream = new Set(entries(join(SOURCE, "skills"))), r = recipes();
  const owned = new Set([
    ...Object.keys(HAND_WRITTEN).filter((k) =>
      k.startsWith("skills/") && (k.endsWith("/") || k.endsWith("/SKILL.md"))
    ).map((p) => p.split("/")[1]),
    ...r.bots.flatMap((b) => [
      ...b.skills.map((s) => s.name),
      ...b.automations.map((a) => a.skill),
    ]),
    ...template("dr-eggbot").skills,
  ]);
  for (const n of owned) {
    const t = Deno.readTextFileSync(join(ROOT, "skills", n, "SKILL.md"));
    assert(!splitFront(t)[0]?.includes("disable-model-invocation"));
    assert.match(
      metadata(t, "description", ""),
      /\bUse (when|for|only from)\b/,
    );
  }
  for (const n of upstream) {
    const src = join(SOURCE, "skills", n, "SKILL.md");
    if (
      exists(src) && Deno.readTextFileSync(src).includes(FLAG) && !owned.has(n)
    ) {
      assert(
        Deno.readTextFileSync(join(ROOT, "skills", n, "SKILL.md")).includes(
          FLAG,
        ),
      );
    }
  }
  assert(
    Deno.readTextFileSync(join(ROOT, "skills/benny-setup/SKILL.md")).includes(
      FLAG,
    ),
  );
  for (const id of entries(join(ROOT, "bots"))) {
    const t = template(id), dir = join(ROOT, "bots", id);
    assert(t.source.url.startsWith("https://"));
    for (const n of t.skills) {
      assert(exists(join(ROOT, "skills", n, "SKILL.md")));
    }
    const soul = Deno.readTextFileSync(join(dir, "SOUL.md"));
    assert.equal(soul.split("\n\n").find((b) => !b.startsWith("#")), t.purpose);
    assert(soul.indexOf("## How I work") < soul.indexOf("## Never"));
    assert.match(soul.split("\n## Never\n")[1], /^\n(- \S.*\n)+$/);
    for (const a of t.automations) {
      assert.match(a.name, /[A-Z ]/);
      const matches = [
        ...Deno.readTextFileSync(join(dir, a.prompt)).matchAll(
          /`skills\/([a-z0-9-]+)\/SKILL\.md`/g,
        ),
      ];
      assert(matches.length);
      assert(matches.every((m) => t.skills.includes(m[1])));
    }
  }
});
Deno.test("bot offer, scoped installation, timezone and disabled plans", () =>
  temp((d) => {
    assert(cli(["offer-bot", "--agent", "gemini"]).command.includes("--offer"));
    save(join(d, "bot.json"), "{}");
    cli(["install-bot", "--template", "wing", "--bot-home", d, "--apply"]);
    assert.deepEqual(entries(join(d, "skills")), ["wing-draft"]);
    for (const id of ["porshe", "stank", "dr-eggbot"]) {
      const args = ["automations", "--template", id, "--bot", id];
      assert.throws(() => cli(args), /timezone/);
      const cs = cli([...args, "--timezone", "Asia/Tokyo"]).commands;
      for (const c of cs) {
        assert(c.includes("--disabled"));
        assert.equal(c[c.indexOf("--timezone") + 1], "Asia/Tokyo");
      }
      if (id !== "dr-eggbot") {
        assert.equal(
          cs[0][cs[0].indexOf("--trigger") + 1],
          id === "porshe" ? "0 8 * * 1-5" : "0 20 * * *",
        );
      }
    }
  }));
Deno.test("owner choices, connector discovery, receipts, retries and malformed input", () =>
  temp((d) => {
    const receipt = join(d, "receipt"), calls: string[][] = [];
    let connected: string[] = [];
    const exec = (cmd: string[]) => {
      calls.push(cmd);
      return {
        id: "created",
        result: { connected, events: { slack: ["message"] } },
      };
    };
    const garden = (pairs: string[], zone?: string) =>
      automations("samwise", "bot", zone, pairs, true, receipt, exec);
    assert.equal(garden([]).needsChoice[0].name, "Garden the codebase");
    assert.equal(calls.length, 0);
    for (
      const bad of [
        "Garden the codebase=on:github.pr_merged in=<owner/repo>",
        "No such automation=trigger:0 9 * * 1",
        "Garden the codebase=trigger:0 9 * * 1",
        "Garden the codebase=daily",
      ]
    ) assert.throws(() => garden([bad]));
    assert.equal(calls.length, 0);
    const b = (rule: string) =>
      automations(
        "benny",
        "bot",
        undefined,
        ["Triage issue reports=on:" + rule],
        true,
        receipt,
        exec,
      );
    assert.throws(
      () => b("slack.message in=#bugs"),
      /connectors --offer slack/,
    );
    assert.throws(
      () => b("slack.no_such_event"),
      /no event slack.no_such_event/,
    );
    assert(!calls.some((c) => c.includes("create")));
    connected = ["slack"];
    const plan = b("slack.message in=#bugs");
    assert.deepEqual(plan.needsChoice.map((v) => v.name), [
      "Reproduce confirmed bugs",
    ]);
    assert(
      plan.commands[0].includes("--disabled") &&
        plan.commands[0].includes("thread"),
    );
    assert(!plan.commands[0].includes("--trigger"));
    const count = calls.length;
    assert.deepEqual(b("slack.message in=#bugs").alreadyRegistered, [
      "Triage issue reports",
    ]);
    assert.equal(calls.length, count);
    assert(
      !automations("benny", "bot", "Asia/Tokyo", [
        "Triage issue reports=trigger:0 9 * * 1",
      ], false).commands[0].includes("--results-to"),
    );
    save(receipt, "broken");
    assert.throws(() => b("slack.message"), /nothing was created/);
    assert.equal(calls.length, count);
  }));
Deno.test("bot-facing text uses Orca terms", () => {
  const upstream = new Set(entries(join(SOURCE, "skills"))),
    inputs = [
      ...Object.keys(handWrittenFiles()).filter((p) =>
        p.startsWith("skills/") && p.endsWith(".md")
      ).map((p) => join(ROOT, p)),
      join(ROOT, "scripts/lauren-bots.json"),
      ...files(join(ROOT, "bots")),
      ...entries(join(ROOT, "scripts")).filter((n) => n.endsWith(".ts")).map(
        (n) => join(ROOT, "scripts", n),
      ),
      ...entries(join(ROOT, "bots")).flatMap((id) =>
        template(id).skills.filter((n) => !upstream.has(n)).flatMap((n) =>
          files(join(ROOT, "skills", n))
        )
      ),
    ];
  assert(inputs.length > 80);
  for (const f of new Set(inputs)) {
    assert.doesNotMatch(
      (relative(ROOT, f) + "\n" + Deno.readTextFileSync(f)).replace(
        /[-_/]/g,
        " ",
      ),
      /\b(routines?|heartbeats?|cron jobs?|personas?)\b/i,
      f,
    );
  }
});
Deno.test("generated skills agents and bots have no host-specific upstream wording", () => {
  let checked = 0;
  const forbidden =
    /\bCursor\b|\bGrok\b|\.cursor\b|\.mdc\b|`Task`|\bTask (tool|subagent|call|spawn)|AskQuestion|generalPurpose|cursor-team-kit|\bBugbot\b|cloud[ -]agent|Custom Mode|claude-(opus|fable|sonnet|haiku)-\d|gemini-\d|SendToUser|update_state|cursor\.(sh|com)|\/add-plugin/;
  for (const d of ["skills", "agents", "bots", "docs/guide"]) {
    for (const f of files(join(ROOT, d))) {
      if (f.includes("/scripts/watch-pr/")) {
        continue;
      }
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(
          Deno.readFileSync(f),
        );
      } catch {
        continue;
      }
      checked++;
      assert.doesNotMatch(relative(ROOT, f), /cursor|grok/i);
      for (const l of text.split("\n")) {
        if (!l.includes('"url": "https://')) {
          assert.doesNotMatch(l, forbidden, f);
        }
      }
    }
  }
  assert(checked > 500);
});
Deno.test("snapshot bytes sort directory components and normalize CRLF", () =>
  temp((root) => {
    const source = join(root, "selected"), output = join(root, "out");
    const first = join(source, "how", "SKILL.md"),
      second = join(source, "how-standalone", "SKILL.md");
    save(second, "b\n");
    save(first, "a\r\n");
    snapshot(source, output);
    assert.equal(
      Deno.readTextFileSync(output),
      "=== " + first + " ===\na\n\n\n=== " + second + " ===\nb\n\n\n",
    );
  }));
