import { cpSync } from "node:fs";
import { join, ROOT, save } from "../scripts/package.ts";
import { assert, command, temp } from "./helpers.ts";

const skill = join(ROOT, "skills/poteto-mode");
const resolver = join(skill, "scripts/resolve-models.ts");
const role = "feature, refactoring";

function resolve(
  home: string,
  cwd: string,
  host: string,
  options: { inOrca?: boolean; resolver?: string; project?: string } = {},
) {
  const result = command(
    Deno.execPath(),
    [
      "run",
      "--no-config",
      "--allow-read",
      "--allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE",
      options.resolver ?? resolver,
      "--host",
      host,
      ...(options.project ? ["--project", options.project] : []),
    ],
    cwd,
    {
      HOME: home,
      USERPROFILE: home,
      ORCA_AGENT_SESSION_ID: options.inOrca ? "test-session" : "",
      ORCA_TERMINAL_HANDLE: "",
    },
  );
  assert.equal(result.status, 0, result.err);
  return JSON.parse(result.out);
}

Deno.test("routes an unprompted cross-provider role to Orca and resolves native fallbacks", () =>
  temp((project) => {
    const source = join(project, ".config/pstack-orca/models.json");
    const configured = { agent: "codex", model: "gpt-6.2-sol", effort: "high" };
    save(
      source,
      JSON.stringify({ budget: "large", roles: { [role]: configured } }),
    );

    const codex = resolve(project, project, "codex");
    assert.equal(codex.source, source);
    assert.deepEqual(codex.roles[role], configured);

    const claude = resolve(project, project, "claude");
    assert.deepEqual(claude.roles[role], {
      requested: configured,
      fallback: { agent: "claude", model: "opus", effort: "high" },
    });

    for (const host of ["claude", "antigravity", "gemini", "cursor"]) {
      const orca = resolve(project, project, host, { inOrca: true });
      assert.equal(orca.source, source);
      assert.deepEqual(orca.roles[role].orca, configured);
    }
    assert.deepEqual(
      resolve(project, project, "codex", { inOrca: true }).roles[role],
      configured,
    );

    for (const host of ["antigravity", "gemini", "cursor"]) {
      const other = resolve(project, project, host);
      assert.deepEqual(other.roles[role], {
        requested: configured,
        fallback: { agent: host, effort: "high" },
      });
    }
  }));

Deno.test("uses the explicit project root after the shell changes directory", () =>
  temp((project) => {
    const source = join(project, ".pstack/models.json");
    const model = { agent: "claude", model: "sonnet", effort: "medium" };
    save(source, JSON.stringify({ roles: { [role]: model } }));
    const cwd = join(project, "nested");
    Deno.mkdirSync(cwd);
    const result = resolve(project, cwd, "claude", { project });
    assert.equal(result.source, source);
    assert.deepEqual(result.roles[role], model);
  }));

Deno.test("resolves models and preserves the seats of a copied poteto-mode panel", () =>
  temp((project) => {
    const installed = join(project, ".agents/skills/poteto-mode");
    cpSync(skill, installed, { recursive: true });
    const native = { agent: "claude", model: "opus", effort: "high" };
    const cross = { agent: "codex", model: "gpt-6.2-sol", effort: "medium" };
    const panel = "arena runners";
    save(
      join(project, ".pstack/models.json"),
      JSON.stringify({
        roles: { [panel]: [native, cross, "auto"] },
      }),
    );
    const options = { resolver: join(installed, "scripts/resolve-models.ts") };
    assert.deepEqual(
      resolve(project, project, "claude", options).roles[panel],
      [native, { unavailable: cross }, { agent: "claude" }],
    );
    assert.deepEqual(
      resolve(project, project, "claude", { ...options, inOrca: true })
        .roles[panel],
      [native, { orca: cross }, { agent: "claude" }],
    );
  }));

Deno.test("Claude's injected resolver lets the skill load when preloading fails", () =>
  temp((project) => {
    const installed = join(project, ".agents/skills/poteto-mode");
    cpSync(skill, installed, { recursive: true });
    const source = join(project, ".pstack/models.json");
    const environment = {
      HOME: project,
      USERPROFILE: project,
    };
    const args = [
      "run",
      "--no-config",
      "--allow-read",
      "--allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE",
      join(installed, "scripts/resolve-models.ts"),
      "--host",
      "claude",
      "--project",
      project,
    ];
    const preload = (env = environment) =>
      command(Deno.execPath(), [...args, "--preload"], project, env);
    function assertFallback(overrides = environment) {
      const result = preload(overrides);
      assert.equal(result.status, 0, result.err);
      assert.match(result.out, /read the model configuration/i);
    }
    save(source, "invalid JSON");
    assertFallback();
    assert.notEqual(
      command(Deno.execPath(), args, project, environment).status,
      0,
    );
    Deno.removeSync(source);
    const result = preload();
    assert.equal(result.status, 0, result.err);
    assert.equal(JSON.parse(result.out).roles[role].model, "opus");
    assertFallback({ ...environment, HOME: "", USERPROFILE: "" });
    Deno.removeSync(join(installed, "model-defaults.json"));
    assertFallback();
  }));

Deno.test("project configuration takes precedence and inherit-parent omits overrides", () =>
  temp((project) => {
    const source = join(project, ".pstack/models.json");
    save(
      join(project, ".config/pstack-orca/models.json"),
      JSON.stringify({
        roles: {
          [role]: { agent: "codex", model: "gpt-6.2-sol", effort: "high" },
        },
      }),
    );
    save(source, JSON.stringify({ roles: { [role]: "inherit-parent" } }));
    const result = resolve(project, project, "claude");
    assert.equal(result.source, source);
    assert.deepEqual(result.roles[role], { agent: "claude" });
    assert.deepEqual(result.roles["bug-fix"], {
      agent: "claude",
      model: "opus",
      effort: "xhigh",
    });
  }));

Deno.test("preserves user-wide agent defaults across native, Orca, and panel routes", () =>
  temp((project) => {
    const source = join(project, ".config/pstack-orca/models.json");
    const devin = { agent: "devin" };
    const panel = "arena runners";
    save(
      source,
      JSON.stringify({
        roles: {
          [role]: devin,
          [panel]: [devin, "auto"],
        },
      }),
    );

    assert.deepEqual(resolve(project, project, "devin").roles[role], devin);
    assert.deepEqual(
      resolve(project, project, "claude", { inOrca: true }).roles[role],
      {
        orca: devin,
        fallback: { agent: "claude", model: "opus" },
      },
    );
    assert.deepEqual(resolve(project, project, "claude").roles[role], {
      requested: devin,
      fallback: { agent: "claude", model: "opus" },
    });
    assert.deepEqual(
      resolve(project, project, "claude", { inOrca: true }).roles[panel],
      [{ orca: devin }, { agent: "claude" }],
    );
    assert.deepEqual(resolve(project, project, "claude").roles[panel], [
      { unavailable: devin },
      { agent: "claude" },
    ]);

    for (
      const invalid of [
        { agent: "devin", effort: "high" },
        { agent: "devin", model: "" },
        { agent: "x; id" },
      ]
    ) {
      save(source, JSON.stringify({ roles: { [role]: invalid } }));
      const bad = command(
        Deno.execPath(),
        [
          "run",
          "--no-config",
          "--allow-read",
          "--allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE",
          resolver,
          "--host",
          "claude",
          "--project",
          project,
        ],
        project,
        { HOME: project, USERPROFILE: project },
      );
      assert.notEqual(bad.status, 0);
      assert.match(bad.err, /Invalid role 'feature, refactoring'/);
    }
  }));

Deno.test("project agent defaults require a matching user-wide selection for Orca dispatch", () =>
  temp((project) => {
    const source = join(project, ".pstack/models.json");
    const userConfig = join(project, ".config/pstack-orca/models.json");
    const devin = { agent: "devin" };
    const panel = "arena runners";
    const modeled = { agent: "codex", model: "gpt-6.2-sol" };
    const fallback = { agent: "claude", model: "opus" };
    save(
      source,
      JSON.stringify({
        roles: {
          [role]: devin,
          [panel]: [devin, "auto"],
          "bug-fix": modeled,
        },
      }),
    );

    function assertRoutes(allowed: boolean) {
      const result = resolve(project, project, "claude", { inOrca: true });
      assert.equal(result.source, source);
      assert.deepEqual([result.roles[role], result.roles[panel]], [
        allowed ? { orca: devin, fallback } : { requested: devin, fallback },
        [allowed ? { orca: devin } : { unavailable: devin }, {
          agent: "claude",
        }],
      ]);
      assert.deepEqual(result.roles["bug-fix"], { orca: modeled, fallback });
    }

    assertRoutes(false);
    assert.deepEqual(
      resolve(project, project, "devin", { inOrca: true }).roles[role],
      devin,
    );

    for (
      const userRoles of [
        { hillclimb: { agent: "opencode2" } },
        { hillclimb: { ...devin, model: "swe" } },
        { hillclimb: { ...devin, effort: "high" } },
        { disabled: devin },
      ]
    ) {
      save(userConfig, JSON.stringify({ roles: userRoles }));
      assertRoutes(false);
    }
    save(userConfig, "invalid JSON");
    assertRoutes(false);
    Deno.removeSync(userConfig);
    Deno.mkdirSync(userConfig);
    assertRoutes(false);
    Deno.removeSync(userConfig);

    save(
      userConfig,
      JSON.stringify({ roles: { "interrogate reviewers": ["auto", devin] } }),
    );
    assertRoutes(true);
  }));

Deno.test("rejects a project agent ID with shell metacharacters even with a model", () =>
  temp((project) => {
    save(
      join(project, ".pstack/models.json"),
      JSON.stringify({ roles: { [role]: { agent: "x; id", model: "y" } } }),
    );
    assert.throws(
      () => resolve(project, project, "claude", { inOrca: true }),
      /Invalid role 'feature, refactoring'/,
    );
  }));
