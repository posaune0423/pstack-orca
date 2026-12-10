// deno-lint-ignore no-import-prefix -- use the same archive reader in isolated CLI fixtures.
import { unzipSync } from "npm:fflate@0.8.2";
import { assert, command, temp } from "./helpers.ts";
import {
  entries,
  exists,
  join,
  jsonText,
  ROOT,
  save,
} from "../scripts/package.ts";
import { aggregate } from "../scripts/collections/aggregate_benchmark.ts";
import { html } from "../scripts/collections/generate_review.ts";
import { evaluate } from "../scripts/collections/run_eval.ts";
import { loop, split } from "../scripts/collections/run_loop.ts";
import { improve } from "../scripts/collections/improve_description.ts";
function invoke(dir: string, script: string, ...args: string[]) {
  return command(Deno.execPath(), [
    "run",
    "-A",
    join(ROOT, "scripts/collections", script + ".ts"),
    ...args,
  ], dir);
}
Deno.test("two ruminate CLIs read only supplied fixture transcripts and write compatible manifests", () =>
  temp((d) => {
    const claude = join(d, "claude"),
      codex = join(d, "sessions"),
      out = join(d, "out");
    save(
      join(claude, "c.jsonl"),
      [
        "malformed",
        JSON.stringify({
          type: "user",
          cwd: d,
          message: { content: "this fixture should be included" },
        }),
        JSON.stringify({
          type: "user",
          isMeta: true,
          message: { content: "this metadata must be omitted" },
        }),
      ].join("\n"),
    );
    save(
      join(codex, "sub/x.jsonl"),
      [
        JSON.stringify({ type: "session_meta", payload: { cwd: d } }),
        JSON.stringify({
          type: "response_item",
          payload: {
            type: "message",
            role: "assistant",
            content: [{
              type: "output_text",
              text: "a synthetic assistant response",
            }],
          },
        }),
      ].join("\n"),
    );
    const a = invoke(d, "brainmaxxing_extract", claude, out, "--min-size", "0");
    assert.equal(a.status, 0, a.err);
    assert.equal(a.out.trim(), out);
    const f = join(out, "000_c.txt");
    assert.equal(
      Deno.readTextFileSync(f),
      "[USER]: this fixture should be included",
    );
    assert.equal(
      Deno.readTextFileSync(join(out, "batches/batch_0.txt")),
      f + "\n",
    );
    const b = invoke(
      d,
      "extract_conversations",
      out,
      "--cwd",
      d,
      "--claude-dir",
      claude,
      "--codex-dir",
      codex,
      "--min-size",
      "0",
    );
    assert.equal(b.status, 0, b.err);
    const n = entries(out).find((n) => n.includes("_codex_"));
    assert(n);
    assert.match(
      Deno.readTextFileSync(join(out, n)),
      /\[PROVIDER\]: codex[\s\S]*\[ASSISTANT\]: a synthetic assistant response/,
    );
    assert.equal(invoke(d, "extract_conversations", out).status, 2);
  }));
Deno.test("scaffolding produces a Deno example and both skill packagers retain their archive policies", () =>
  temp((d) => {
    assert.equal(invoke(d, "init_skill", "demo", "--path", d).status, 0);
    const dir = join(d, "demo");
    assert(exists(join(dir, "scripts/example.ts")));
    assert.equal(invoke(d, "init_skill", "demo", "--path", d).status, 1);
    assert.equal(
      command(Deno.execPath(), ["run", join(dir, "scripts/example.ts")], d)
        .status,
      0,
    );
    save(join(dir, "SKILL.md"), "---\nname: bad--name\ndescription: ok\n---\n");
    assert.equal(invoke(d, "quick_validate", dir).status, 1);
    save(
      join(dir, "SKILL.md"),
      "---\nname: demo\ndescription: |\n  a demo\nmetadata:\n  source: fixture\n---\n",
    );
    assert.equal(
      invoke(d, "quick_validate", dir).out.trim(),
      "Skill is valid!",
    );
    save(join(dir, "evals/a"), "excluded in runtime archive");
    for (
      const [script, keep] of [["package_authored_skill", true], [
        "package_skill",
        false,
      ]] as const
    ) {
      const r = invoke(d, script, dir, d);
      assert.equal(r.status, 0, r.err);
      const content = unzipSync(Deno.readFileSync(join(d, "demo.skill")));
      assert("demo/SKILL.md" in content);
      assert.equal("demo/evals/a" in content, keep);
    }
  }));
Deno.test("benchmark timing and grading, previous feedback and static HTML survive the port", () =>
  temp((d) => {
    const run = join(d, "eval-1/with_skill/run-1");
    save(join(run, "outputs/demo.txt"), "fixture </script>");
    save(
      join(run, "eval_metadata.json"),
      jsonText({ eval_id: 1, prompt: "fixture prompt" }),
    );
    save(
      join(run, "grading.json"),
      jsonText({
        summary: { pass_rate: 0.5, passed: 1, failed: 1, total: 2 },
        expectations: [{ text: "x", passed: true, evidence: "fixture" }],
      }),
    );
    save(
      join(run, "timing.json"),
      jsonText({ total_duration_seconds: 8, total_tokens: 12 }),
    );
    const bench = aggregate(d, "demo");
    assert.equal(bench.data.runs[0].result.tokens, 12);
    assert.equal(bench.summary.with_skill.time_seconds.mean, 8);
    assert(bench.markdown.includes("50% ± 0%"));
    const r = invoke(d, "aggregate_benchmark", d, "--skill-name", "demo");
    assert.equal(r.status, 0, r.err);
    save(
      join(d, "feedback.json"),
      jsonText({
        reviews: [{ run_id: "eval-1-with_skill-run-1", feedback: "good" }],
      }),
    );
    const text = html(d, "demo", d, join(d, "benchmark.json"));
    assert(text.includes("good"));
    assert(!text.includes("fixture </script>"));
    const out = join(d, "static.html"),
      v = invoke(
        d,
        "generate_review",
        d,
        "--static",
        out,
        "--skill-name",
        "demo",
        "--previous-workspace",
        d,
        "--benchmark",
        join(d, "benchmark.json"),
      );
    assert.equal(v.status, 0, v.err);
    assert.equal(Deno.readTextFileSync(out), text);
  }));
Deno.test("description eval, optimization loop and report run against deterministic provider responses", async () => {
  const d = Deno.makeTempDirSync();
  try {
    const q = [{ query: "yes", should_trigger: true }, {
        query: "no",
        should_trigger: false,
      }],
      desc = "A fixture skill";
    save(
      join(d, "SKILL.md"),
      "---\nname: demo\ndescription: " + desc + "\n---\nBody",
    );
    save(join(d, "queries.json"), jsonText(q));
    const fake = () => Promise.resolve(true);
    const ev = await evaluate(q, "demo", desc, 2, 2, 3, 0.5, undefined, fake);
    assert.deepEqual(ev.summary, { total: 2, passed: 1, failed: 1 });
    let calls = 0;
    const next = await improve(
      { name: "demo", description: desc, content: "body" },
      desc,
      ev.results,
      [],
      "fixture",
      d,
      1,
      () =>
        Promise.resolve(
          ++calls === 1
            ? "x".repeat(1025)
            : "<new_description>short</new_description>",
        ),
    );
    assert.equal(next, "short");
    assert.equal(calls, 2);
    assert(exists(join(d, "improve_iter_1.json")));
    const rep = join(d, "report.html"),
      result = await loop(
        [
          "--eval-set",
          join(d, "queries.json"),
          "--skill-path",
          d,
          "--model",
          "fixture",
          "--holdout",
          "0",
          "--max-iterations",
          "3",
          "--report",
          rep,
        ],
        (qs, n, desc, w, t, r, th) =>
          evaluate(
            qs,
            n,
            desc,
            w,
            t,
            r,
            th,
            undefined,
            (item) =>
              Promise.resolve(
                desc === "optimized" ? item.should_trigger : true,
              ),
          ),
        () => Promise.resolve("optimized"),
        (path) => {
          assert.equal(path, rep);
          assert(exists(path));
        },
      );
    assert.equal(result.exit_reason, "all_passed (iteration 2)");
    assert.equal(result.best_description, "optimized");
    assert.equal(result.best_score, "2/2");
    assert(Deno.readTextFileSync(rep).includes("optimized"));
    save(join(d, "result.json"), jsonText(result));
    const r = invoke(
      d,
      "generate_report",
      join(d, "result.json"),
      "-o",
      join(d, "output.html"),
    );
    assert.equal(r.status, 0, r.err);
    assert.deepEqual(split([...q, ...q], 0.5).test.length, 2);
  } finally {
    Deno.removeSync(d, { recursive: true });
  }
});
Deno.test("real eval CLI detects a fixture CLI tool call and removes its temporary command", () =>
  temp((d) => {
    const bin = join(d, "bin"),
      skill = join(d, "demo"),
      query = join(d, "queries.json"),
      cmds = join(d, ".claude/commands");
    Deno.mkdirSync(cmds, { recursive: true });
    save(
      join(skill, "SKILL.md"),
      "---\nname: demo\ndescription: fixture\n---\nBody",
    );
    save(query, jsonText([{ query: "fixture", should_trigger: true }]));
    save(
      join(bin, "claude"),
      `#!/bin/sh
for f in .claude/commands/demo-skill-*.md; do
  key=\${f##*/}; key=\${key%.md}
  printf '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"%s"}}]}}\\n' "$key"
done
`,
    );
    Deno.chmodSync(join(bin, "claude"), 0o755);
    const r = command(
      Deno.execPath(),
      [
        "run",
        "-A",
        join(ROOT, "scripts/collections/run_eval.ts"),
        "--eval-set",
        query,
        "--skill-path",
        skill,
        "--runs-per-query",
        "1",
      ],
      d,
      { PATH: bin },
    );
    assert.equal(r.status, 0, r.err);
    assert.deepEqual(JSON.parse(r.out).summary, {
      total: 1,
      passed: 1,
      failed: 0,
    });
    assert.deepEqual(entries(cmds), []);
  }));
