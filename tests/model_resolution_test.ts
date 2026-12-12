import { join, ROOT, save } from "../scripts/package.ts";
import { assert, command, temp } from "./helpers.ts";

const resolver = join(ROOT, "skills/poteto-mode/scripts/resolve-models.ts");
const role = "feature, refactoring";

function resolve(home: string, project: string, host: string, inOrca = false) {
  const result = command(
    Deno.execPath(),
    [
      "run",
      "--no-config",
      "--allow-read",
      "--allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE",
      resolver,
      "--host",
      host,
    ],
    project,
    {
      HOME: home,
      USERPROFILE: home,
      ORCA_AGENT_SESSION_ID: inOrca ? "test-session" : "",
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
      const orca = resolve(project, project, host, true);
      assert.equal(orca.source, source);
      assert.deepEqual(orca.roles[role].orca, configured);
    }
    assert.deepEqual(
      resolve(project, project, "codex", true).roles[role],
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
