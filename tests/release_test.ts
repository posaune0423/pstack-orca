import { assert, command, temp } from "./helpers.ts";
import { join, jsonText, save } from "../scripts/package.ts";
import {
  changelog,
  groupCommits,
  parseCommit,
  previousTag,
  release,
  renderNotes,
  setVersion,
  tag,
  updateChangelog,
  verify,
} from "../scripts/release.ts";
import type { Exec } from "../scripts/release.ts";

const env = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_TERMINAL_PROMPT: "0",
  GIT_AUTHOR_DATE: "2026-01-02T03:04:05Z",
  GIT_COMMITTER_DATE: "2026-01-02T03:04:05Z",
};
function repo(d: string) {
  const git = (...args: string[]) => {
    const r = command(
      "git",
      [
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        ...args,
      ],
      d,
      env,
    );
    assert.equal(r.status, 0, r.err);
    return r.out.trim();
  };
  const commit = (subject: string, files: Record<string, string | null>) => {
    for (const [path, text] of Object.entries(files)) {
      if (text === null) Deno.removeSync(join(d, path), { recursive: true });
      else save(join(d, path), text);
    }
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "-m", subject);
  };
  const manifests = (version: string) => ({
    ".claude-plugin/plugin.json":
      '{\n  "name": "pstack-orca",\n  "version": "' + version + '"\n}\n',
    "orca-plugin.json": jsonText({ id: "pstack-orca", version }),
  });
  git("init", "-q", "-b", "main");
  commit("feat(skills): add the first skills (#1)", {
    ...manifests("0.1.0"),
    "skills/alpha/SKILL.md": "a",
    "skills/beta/SKILL.md": "b",
    "bots/den/template.json": "{}",
    "scripts/lauren-bots.json": jsonText({
      shareLinks: { den: "https://share.orca.dev/bots/share/den1" },
    }),
    "CHANGELOG.md": "# Changelog\n\nIntro.\n",
  });
  commit("feat(orca): add the plugin", { "orca/main.ts": "1" });
  commit("chore(release): v0.1.0", {});
  git("tag", "v0.1.0");
  commit("fix(skills)!: rename a field", {
    "skills/beta/SKILL.md": "b2",
    "skills/gamma/SKILL.md": "g",
  });
  commit("refactor(bots): drop alpha and add wing\n\nBREAKING CHANGE: alpha", {
    "skills/alpha": null,
    "bots/wing/template.json": "{}",
    "bots/den/template.json": '{"x":1}',
    "scripts/lauren-bots.json": jsonText({
      shareLinks: {
        den: "https://share.orca.dev/bots/share/den2",
        wing: "https://share.orca.dev/bots/share/wing",
      },
    }),
  });
  commit("perf: speed up", {});
  commit("docs(readme): 日本語の説明 (#7)", {});
  commit("test: more", {});
  commit("ci: run", {});
  commit("Update something", {});
  commit("docs(changelog): v0.1.0", {});
  commit("chore(release): v0.2.0", manifests("0.2.0"));
  git("tag", "v0.2.0");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  return { git, commit, manifests };
}

Deno.test("commit subjects parse into types, scopes and breaking changes", () => {
  const c = parseCommit("abcdef123456", "feat(orca)!: 追加 (#47)");
  assert.deepEqual(
    [c.type, c.scope, c.breaking, c.short],
    ["feat", "orca", true, "abcdef1"],
  );
  assert.equal(parseCommit("a", "Fix: x", "BREAKING CHANGE: y").breaking, true);
  assert.equal(parseCommit("a", "Merge branch x").type, null);
  const groups = groupCommits([
    parseCommit("1", "docs: a"),
    parseCommit("2", "feat: b"),
    parseCommit("3", "style: c"),
    parseCommit("4", "wip"),
  ]);
  assert.deepEqual(groups.map(([title, cs]) => [title, cs.length]), [
    ["Features", 1],
    ["Documentation", 1],
    ["Maintenance", 1],
    ["Other", 1],
  ]);
});

Deno.test("release notes cover each part, group commits and handle the first tag", () =>
  temp((d) => {
    repo(d);
    assert.equal(previousTag(d, "v0.1.0"), null);
    assert.equal(previousTag(d, "v0.2.0"), "v0.1.0");
    assert.equal(previousTag(d, "v1.0.0"), "v0.2.0");

    const first = release(d, "v0.1.0");
    assert.equal(first.skills, 2);
    assert.deepEqual(first.bots, ["den"]);
    assert.deepEqual(first.commits.map((c) => c.subject), [
      "feat(orca): add the plugin",
      "feat(skills): add the first skills (#1)",
    ]);
    assert.equal(first.orca.changed, true);
    const firstNotes = renderNotes(first);
    assert.match(firstNotes, /First release with 2 skills/);
    assert.match(
      firstNotes,
      /\[`den`\]\(https:\/\/share\.orca\.dev\/bots\/share\/den1\)/,
    );
    assert.match(
      firstNotes,
      /orca plugin install posaune0423\/pstack-orca@v0\.1\.0/,
    );

    const r = release(d, "v0.2.0");
    assert.equal(r.date, "2026-01-02");
    assert.deepEqual(r.skills, {
      added: ["gamma"],
      removed: ["alpha"],
      updated: ["beta"],
    });
    assert.deepEqual(r.bots, {
      added: ["wing"],
      removed: [],
      updated: ["den"],
    });
    assert.equal(r.orca.changed, false);
    const text = renderNotes(r);
    assert.match(
      text,
      /- Added: `gamma`\n- Removed: `alpha`\n- Updated: `beta`/,
    );
    assert.match(
      text,
      /share\/wing\).*\n- Updated: \[`den`\]\(.*share\/den2\)/,
    );
    assert.match(text, /No changes to `orca\/`/);
    assert.match(
      text,
      /### Fixes\n\n- \*\*BREAKING\*\* fix\(skills\)!: rename a field \([0-9a-f]{7}\)/,
    );
    assert.match(
      text,
      /### Refactoring\n\n- \*\*BREAKING\*\* refactor\(bots\)/,
    );
    assert.match(text, /### Performance\n\n- perf: speed up/);
    assert.match(
      text,
      /### Documentation\n\n- docs\(readme\): 日本語の説明 \(#7\) \(/,
    );
    assert.match(text, /### Maintenance\n\n- ci: run .*\n- test: more/);
    assert.match(text, /### Other\n\n- Update something/);
    assert.doesNotMatch(text, /changelog\)|chore\(release\)|### Features/);
  }));

Deno.test("changelog inserts sections newest first and is idempotent", () =>
  temp((d) => {
    repo(d);
    assert.equal(changelog("v0.2.0", d), true);
    assert.equal(changelog("v0.1.0", d), true);
    const text = Deno.readTextFileSync(join(d, "CHANGELOG.md"));
    assert.match(text, /^# Changelog\n\nIntro\.\n\n## \[0\.2\.0\]\(https:/);
    assert.ok(text.indexOf("## [0.2.0]") < text.indexOf("## [0.1.0]"));
    assert.match(
      text,
      /\(https:\/\/github\.com\/posaune0423\/pstack-orca\/releases\/tag\/v0\.2\.0\) - 2026-01-02\n\n### What changed\n\n#### Skills/,
    );
    assert.doesNotMatch(text, /Install/);
    assert.equal(changelog("v0.2.0", d), false);
    assert.equal(changelog("v0.1.0", d), false);
    const edited = text.replace("- perf: speed up", "- stale");
    assert.equal(updateChangelog(edited, release(d, "v0.2.0")), text);
  }));

Deno.test("verify accepts a matching tag on main and rejects mismatches and old tags", () =>
  temp((d) => {
    const { git, commit, manifests } = repo(d);
    verify("v0.2.0", d);
    assert.throws(() => verify("0.2.0", d), /not vX\.Y\.Z/);
    assert.throws(
      () => verify("v0.1.0", d),
      /not greater than the existing tag v0\.2\.0/,
    );
    commit("feat: more", {});
    git("tag", "v0.3.0");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    assert.throws(
      () => verify("v0.3.0", d),
      /plugin\.json at v0\.3\.0 has version 0\.2\.0, not 0\.3\.0/,
    );
    git("checkout", "-q", "-b", "side");
    commit("chore(release): v0.4.0", manifests("0.4.0"));
    git("tag", "v0.4.0");
    assert.throws(() => verify("v0.4.0", d), /not on origin\/main/);
  }));

const skillsPart = (text: string) =>
  text.split("### Skills\n\n")[1].split("\n\n")[0];

Deno.test("notes report changed upstream sources and say No changes only when nothing changed", () =>
  temp((d) => {
    const { git, commit } = repo(d);
    commit("chore(sync): take in upstream", {
      "vendor/lauren/how/skills/how/SKILL.md": "h",
      "vendor/lauren/how/README.md": "r",
      "vendor/pstack/skills/tdd/SKILL.md": "t",
      "vendor/upstream.lock.json": "{}",
    });
    git("tag", "v0.3.0");
    const r = release(d, "v0.3.0");
    assert.deepEqual(r.skills, { added: [], removed: [], updated: [] });
    assert.deepEqual(r.upstream, {
      "vendor/lauren/how": 2,
      "vendor/pstack": 1,
    });
    assert.equal(
      skillsPart(renderNotes(r)),
      "- Upstream sources changed: vendor/lauren/how (2 files), vendor/pstack (1 file)",
    );

    commit("docs(readme): nothing for skills", {
      "README.md": "x",
      "vendor/upstream.lock.json": '{"a":1}',
    });
    git("tag", "v0.4.0");
    assert.deepEqual(release(d, "v0.4.0").upstream, {});
    assert.equal(
      skillsPart(renderNotes(release(d, "v0.4.0"))),
      "- No changes.",
    );
  }));

/** Real git for reads; fetch and push are recorded instead of reaching a remote. */
function stubGit(d: string, calls: string[][], pushOk = true): Exec {
  return (args) => {
    calls.push(args);
    if (args[0] === "fetch") return { ok: true, out: "", err: "" };
    if (args[0] === "push") {
      return { ok: pushOk, out: "", err: pushOk ? "" : "rejected" };
    }
    const r = command("git", args, d, env);
    return { ok: r.status === 0, out: r.out, err: r.err };
  };
}
type Run = { status: string; conclusion: string | null };
function stubGh(runs: Record<string, Run[]>, calls: string[][]): Exec {
  return (args) => {
    calls.push(args);
    const file = args[args.indexOf("--workflow") + 1];
    return { ok: true, out: JSON.stringify(runs[file] ?? []), err: "" };
  };
}
const passed: Run[] = [{ status: "completed", conclusion: "success" }];

Deno.test("tag pushes vX.Y.Z on origin/main only after CI passed on that commit", () =>
  temp((d) => {
    const { git, commit, manifests } = repo(d);
    commit("chore(release): v0.3.0", manifests("0.3.0"));
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    const sha = git("rev-parse", "HEAD");
    const green = { "validate.yml": passed, "check-shares.yml": passed };

    const attempt = (version: string, runs: Record<string, Run[]>) => {
      const gitCalls: string[][] = [], ghCalls: string[][] = [];
      const run = () =>
        tag(version, {
          root: d,
          git: stubGit(d, gitCalls),
          gh: stubGh(runs, ghCalls),
        });
      return { run, gitCalls, ghCalls };
    };
    const pushes = (calls: string[][]) =>
      calls.filter((a) => a[0] === "push" || a[0] === "tag");

    const mismatch = attempt("0.4.0", green);
    assert.throws(
      mismatch.run,
      /plugin\.json at origin\/main \([0-9a-f]{7}\) has version 0\.3\.0, not 0\.4\.0/,
    );
    assert.deepEqual(pushes(mismatch.gitCalls), []);

    const old = attempt("0.2.0", green);
    assert.throws(old.run, /Tag v0\.2\.0 already exists/);
    assert.throws(() => attempt("0.3", green).run(), /Not a version/);

    assert.throws(
      () => attempt("0.1.5", green).run(),
      /v0\.1\.5 is not greater than the existing tag v0\.2\.0/,
    );
    const failures: [Record<string, Run[]>, RegExp][] = [
      [{ "validate.yml": passed }, /No run of Check published bot shares/],
      [
        {
          "validate.yml": [{ status: "in_progress", conclusion: null }],
          "check-shares.yml": passed,
        },
        /Validate portable package \(validate\.yml\) on [0-9a-f]{7} is still in_progress/,
      ],
      [
        {
          "validate.yml": passed,
          "check-shares.yml": [
            { status: "completed", conclusion: "failure" },
            { status: "completed", conclusion: "success" },
          ],
        },
        /check-shares\.yml\) on [0-9a-f]{7} concluded failure/,
      ],
    ];
    for (const [runs, message] of failures) {
      const a = attempt("0.3.0", runs);
      assert.throws(a.run, message);
      assert.deepEqual(pushes(a.gitCalls), []);
      assert.equal(git("tag", "--list", "v0.3.0"), "");
    }

    const missing = attempt("0.3.0", green);
    assert.throws(
      () =>
        tag("0.3.0", {
          root: d,
          git: stubGit(d, missing.gitCalls),
          gh: () => {
            throw new Deno.errors.NotFound("gh: not found");
          },
        }),
      /Could not run gh.*Install the GitHub CLI/,
    );

    const ok = attempt("0.3.0", green);
    assert.match(ok.run(), /Pushed v0\.3\.0 at [0-9a-f]{7}/);
    assert.deepEqual(ok.gitCalls[0], ["fetch", "--tags", "origin", "main"]);
    assert.deepEqual(pushes(ok.gitCalls), [
      ["tag", "v0.3.0", sha],
      ["push", "origin", "refs/tags/v0.3.0"],
    ]);
    assert.deepEqual(
      ok.ghCalls.map((
        a,
      ) => [a[a.indexOf("--commit") + 1], a[a.indexOf("--workflow") + 1]]),
      [[sha, "validate.yml"], [sha, "check-shares.yml"]],
    );
    assert.equal(git("rev-parse", "v0.3.0^{commit}"), sha);
  }));

Deno.test("tag removes the local tag when the push fails", () =>
  temp((d) => {
    const { git, commit, manifests } = repo(d);
    commit("chore(release): v0.3.0", manifests("0.3.0"));
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    assert.throws(
      () =>
        tag("0.3.0", {
          root: d,
          git: stubGit(d, [], false),
          gh: stubGh(
            { "validate.yml": passed, "check-shares.yml": passed },
            [],
          ),
        }),
      /git push origin refs\/tags\/v0\.3\.0: rejected/,
    );
    assert.equal(git("tag", "--list", "v0.3.0"), "");
  }));

Deno.test("setVersion changes only the version value", () => {
  const text = '{\n  "name": "x",\n  "version": "0.1.0",\n  "a": {"b": 1}\n}\n';
  assert.equal(
    setVersion(text, "1.2.3"),
    text.replace('"0.1.0"', '"1.2.3"'),
  );
  assert.throws(() => setVersion(text, "1.2"), /Not a version/);
});
