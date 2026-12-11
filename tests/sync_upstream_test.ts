import { assert, command, temp } from "./helpers.ts";
import {
  blobSha,
  exists,
  join,
  jsonText,
  type Lock,
  readJson,
  save,
  trackedBytes,
} from "../scripts/package.ts";
import { sync, SyncError } from "../scripts/sync_upstream.ts";
Deno.test("real Git sync pins commits, includes paths in rule order, repairs modes and reports stale references", () =>
  temp((d) => {
    const root = join(d, "project"),
      plugins = join(d, "plugins"),
      how = join(d, "how"),
      env = {
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_TERMINAL_PROMPT: "0",
      };
    const git = (cwd: string, ...args: string[]) => {
      const r = command(
        "git",
        [
          "-c",
          "user.name=Test",
          "-c",
          "user.email=test@example.invalid",
          ...args,
        ],
        cwd,
        env,
      );
      assert.equal(r.status, 0, r.err);
      return r.out.trim();
    };
    for (const p of [root, plugins, how]) {
      Deno.mkdirSync(p);
      git(p, "init", "-b", "main");
      git(p, "config", "uploadpack.allowFilter", "true");
      git(p, "config", "uploadpack.allowAnySHA1InWant", "true");
    }
    function commit(repo: string, msg: string) {
      git(repo, "add", "-A");
      git(repo, "commit", "-m", msg);
      return git(repo, "rev-parse", "HEAD");
    }
    save(
      join(plugins, "pstack/.cursor-plugin/plugin.json"),
      '{"version":"1.0.0"}',
    );
    save(join(plugins, "pstack/alpha"), new Uint8Array([0, 255, 10]));
    save(join(plugins, "pstack/assets/drop"), "omitted");
    save(join(plugins, "pstack/script"), "#!/bin/sh\n");
    Deno.chmodSync(join(plugins, "pstack/script"), 0o755);
    const first = commit(plugins, "initial");
    save(join(how, "skills/how/SKILL.md"), "skill");
    save(join(how, "README.md"), "how");
    save(join(how, "docs/excluded"), "skip");
    Deno.symlinkSync("skills", join(how, "link"));
    commit(how, "how");
    const lockPath = join(root, "vendor/upstream.lock.json"),
      colLock = join(root, "vendor/collections.lock.json");
    save(
      lockPath,
      jsonText({
        repository: plugins,
        commit: "0".repeat(40),
        subdirectory: "pstack",
        version: "0.0.0",
        omitted: ["assets/", { path: "absent", reason: "unused" }],
        files: [],
      }),
    );
    save(
      colLock,
      jsonText({
        sources: [{
          id: "how",
          repository: how,
          commit: "0".repeat(40),
          license: "MIT",
          include: ["skills/", "link", "README.md"],
          files: [],
        }],
      }),
    );
    const folder = join(root, "vendor/pstack");
    save(join(folder, "stale"), "old");
    const all = () => sync(root, ["all"], undefined, []);
    const result = all();
    assert.equal(result.exitCode, 0);
    assert(result.changed);
    const lock = () => readJson<Lock>(lockPath);
    assert.equal(lock().commit, first);
    assert.equal(lock().version, "1.0.0");
    assert.deepEqual(result.sources[0].files.removed, ["stale"]);
    assert.deepEqual(result.sources[0].omittedMissingUpstream, ["absent"]);
    assert(!exists(join(folder, "assets")));
    assert.equal(lock().files.find((f) => f.path === "script")?.mode, "100755");
    assert(Deno.statSync(join(folder, "script")).mode! & 0o111);
    function verify() {
      for (const f of lock().files) {
        const data = trackedBytes(join(folder, f.path));
        assert.equal(blobSha(data), f.sha);
        assert.equal(data.length, f.size);
      }
    }
    verify();
    const c = readJson<{ sources: Lock[] }>(colLock).sources[0];
    assert.deepEqual(c.files.map((f) => f.path), [
      "skills/how/SKILL.md",
      "link",
      "README.md",
    ]);
    assert.equal(
      Deno.readLinkSync(join(root, "vendor/lauren/how/link")),
      "skills",
    );
    const before = Deno.readTextFileSync(lockPath);
    assert(!all().changed);
    save(join(folder, "node_modules/local/package.json"), "{}");
    const removal = all();
    assert(removal.changed);
    assert.deepEqual(removal.sources[0].files.removed, [
      "node_modules/local/package.json",
    ]);
    assert.equal(Deno.readTextFileSync(lockPath), before);
    save(join(folder, "alpha"), "edit");
    assert.deepEqual(all().sources[0].files.modified, ["alpha"]);
    verify();
    save(join(root, "README.md"), "Upstream 1.0.0 at " + first);
    save(join(root, "no:te.md"), first);
    git(root, "add", "-A");
    save(
      join(plugins, "pstack/.cursor-plugin/plugin.json"),
      '{"version":"1.1.0"}',
    );
    save(join(plugins, "pstack/beta"), "new");
    Deno.removeSync(join(plugins, "pstack/script"));
    const second = commit(plugins, "advance");
    save(join(plugins, "outside"), "unrelated");
    commit(plugins, "outside");
    const updated = all();
    assert.equal(lock().commit, second);
    assert.deepEqual(
      updated.sources[0].commits?.map((c) => [c.sha, c.subject]),
      [[second, "advance"]],
    );
    assert.deepEqual(updated.sources[0].files, {
      added: ["beta"],
      modified: [".cursor-plugin/plugin.json"],
      removed: ["script"],
    });
    assert.deepEqual(
      updated.staleReferences.map((r) => [r.path, r.kind]).sort(),
      [["README.md", "commit"], ["README.md", "version"], [
        "no:te.md",
        "commit",
      ]].sort(),
    );
    sync(root, ["pstack"], first, []);
    assert.equal(lock().commit, first);
    assert.throws(() => sync(root, ["all"], first, []), /one repository/);
    assert.throws(
      () => sync(root, ["missing"], undefined, []),
      /Unknown source/,
    );
    assert.throws(() => sync(root, ["how"], "f".repeat(40), []), /git fetch/);
    assert.equal(Deno.readTextFileSync(lockPath), before);
    verify();
    save(
      join(root, "scripts/build.ts"),
      'console.error("Patch no longer matches upstream");Deno.exit(1);',
    );
    const rejected = sync(root, ["pstack"]);
    assert.equal(rejected.exitCode, 3);
    assert.equal(rejected.status, "upstream-mismatch");
    assert.deepEqual(rejected.mismatches, [{
      check: "build",
      message: "Patch no longer matches upstream",
    }]);
    assert.deepEqual(rejected.checks.map((c) => c.status), [
      "failed",
      "skipped",
      "skipped",
    ]);
    assert.equal(lock().commit, second);
    const failed = sync(root, ["pstack"], undefined, [["build", [
      Deno.execPath(),
      "eval",
      "true",
    ], 3], ["tests", [
      Deno.execPath(),
      "eval",
      'console.log("boom");Deno.exit(1)',
    ], 4]]);
    assert.equal(failed.exitCode, 4);
    assert.deepEqual(failed.mismatches, []);
    assert.match(failed.checks[1].output!, /boom/);
    assert.throws(
      () =>
        sync(root, ["all"], undefined, [["build", [
          join(d, "nonexistent-command"),
        ], 3]]),
      (e) => e instanceof SyncError && e.applied.join() === "pstack,how",
    );
    verify();
  }));
Deno.test("sync argument errors print a JSON report and exit one", () => {
  for (const args of [[], ["--source", "all", "--bogus"]]) {
    const r = command(Deno.execPath(), [
      "run",
      "-A",
      "scripts/sync_upstream.ts",
      ...args,
    ]);
    assert.equal(r.status, 1);
    const data = JSON.parse(r.out);
    assert.equal(data.status, "error");
    assert.deepEqual(data.applied, []);
  }
});
import { cpSync } from "node:fs";
import { outputs as botOutputs } from "../scripts/bot_templates.ts";
import { decode, ROOT } from "../scripts/package.ts";
Deno.test("Benny attribution uses the current source lock on each generation", () =>
  temp((d) => {
    cpSync(
      join(ROOT, "vendor/pstack/automations/benny"),
      join(d, "vendor/pstack/automations/benny"),
      { recursive: true },
    );
    save(join(d, "vendor/collections.lock.json"), '{"sources":[]}');
    for (const commit of ["first", "second"]) {
      save(
        join(d, "vendor/upstream.lock.json"),
        jsonText({
          repository: "https://github.com/test/fixture",
          subdirectory: "pstack",
          commit,
          files: [],
        }),
      );
      const generated = JSON.parse(
        decode(botOutputs(d)["bots/benny/template.json"]),
      );
      assert.equal(
        generated.source.url,
        "https://github.com/test/fixture/tree/" + commit +
          "/pstack/automations/benny",
      );
    }
  }));
