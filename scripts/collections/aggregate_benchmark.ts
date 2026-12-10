import { help } from "./cli.ts";
import { parseArgs } from "node:util";
import { extname } from "node:path";
import { entries, exists, fail, join, readJson, save } from "../package.ts";
interface Metric {
  pass_rate: number;
  passed: number;
  failed: number;
  total: number;
  time_seconds: number;
  tokens: number;
  tool_calls: number;
  errors: number;
}
interface Run {
  eval_id: number;
  configuration: string;
  run_number: number;
  result: Metric;
  expectations: unknown[];
  notes: string[];
}
interface Grade {
  summary?: Partial<Metric>;
  timing?: { total_duration_seconds?: number };
  execution_metrics?: {
    total_tool_calls?: number;
    output_chars?: number;
    errors_encountered?: number;
  };
  expectations?: unknown[];
  user_notes_summary?: {
    uncertainties?: string[];
    needs_review?: string[];
    workarounds?: string[];
  };
}
function stats(v: number[]) {
  const mean = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0,
    round = (n: number) => Number(n.toFixed(4));
  return {
    mean: round(mean),
    stddev: v.length > 1
      ? round(
        Math.sqrt(v.reduce((a, n) => a + (n - mean) ** 2, 0) / (v.length - 1)),
      )
      : 0,
    min: v.length ? round(Math.min(...v)) : 0,
    max: v.length ? round(Math.max(...v)) : 0,
  };
}
export function aggregate(dir: string, name?: string, path?: string) {
  const base = exists(join(dir, "runs")) ? join(dir, "runs") : dir,
    groups = new Map<string, Run[]>();
  for (
    const [i, n] of entries(base).filter((n) => n.startsWith("eval-")).entries()
  ) {
    const d = join(base, n);
    let id = Number(n.split("-")[1]);
    if (!Number.isInteger(id)) id = i;
    if (exists(join(d, "eval_metadata.json"))) {
      try {
        id = readJson<{ eval_id?: number }>(join(d, "eval_metadata.json"))
          .eval_id ?? i;
      } catch {
        id = i;
      }
    }
    for (const config of entries(d)) {
      const c = join(d, config);
      if (!Deno.statSync(c).isDirectory) continue;
      for (const run of entries(c).filter((n) => n.startsWith("run-"))) {
        if (!groups.has(config)) groups.set(config, []);
        const p = join(c, run), file = join(p, "grading.json");
        let grade: Grade;
        try {
          grade = readJson(file);
        } catch {
          console.log("Warning: missing or invalid grading.json in " + p);
          continue;
        }
        const s = grade.summary ?? {},
          m = grade.execution_metrics ?? {},
          notes = grade.user_notes_summary ?? {};
        let time = grade.timing?.total_duration_seconds ?? 0, tokens = 0;
        if (!time && exists(join(p, "timing.json"))) {
          try {
            const t = readJson<
              { total_duration_seconds?: number; total_tokens?: number }
            >(join(p, "timing.json"));
            time = t.total_duration_seconds ?? 0;
            tokens = t.total_tokens ?? 0;
          } catch { /* optional timing */ }
        }
        groups.get(config)!.push({
          eval_id: id,
          configuration: config,
          run_number: Number(run.split("-")[1]),
          result: {
            pass_rate: s.pass_rate ?? 0,
            passed: s.passed ?? 0,
            failed: s.failed ?? 0,
            total: s.total ?? 0,
            time_seconds: time,
            tokens: tokens || m.output_chars || 0,
            tool_calls: m.total_tool_calls ?? 0,
            errors: m.errors_encountered ?? 0,
          },
          expectations: grade.expectations ?? [],
          notes: [
            ...notes.uncertainties ?? [],
            ...notes.needs_review ?? [],
            ...notes.workarounds ?? [],
          ],
        });
      }
    }
  }
  const keys = ["pass_rate", "time_seconds", "tokens"] as const;
  const summary = Object.fromEntries(
    Array.from(
      groups,
      ([k, r]) => [
        k,
        Object.fromEntries(
          keys.map((m) => [m, stats(r.map((n) => n.result[m]))]),
        ),
      ],
    ),
  );
  const [a, b] = groups.keys(),
    delta = Object.fromEntries(keys.map((k, i) => {
      const n = (summary[a]?.[k].mean ?? 0) - (summary[b]?.[k].mean ?? 0);
      return [k, (n >= 0 ? "+" : "") + n.toFixed(2 - i)];
    }));
  const runs = Array.from(groups.values()).flat(),
    metadata = {
      skill_name: name || "<skill-name>",
      skill_path: path || "<path/to/skill>",
      executor_model: "<model-name>",
      analyzer_model: "<model-name>",
      timestamp: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      evals_run: [...new Set(runs.map((r) => r.eval_id))].sort((a, b) => a - b),
      runs_per_configuration: 3,
    };
  const label = (s: string) =>
      s.replaceAll("_", " ").replace(/\b\w/g, (v) => v.toUpperCase()),
    lines = [
      "# Skill Benchmark: " + metadata.skill_name,
      "",
      "**Model**: " + metadata.executor_model,
      "**Date**: " + metadata.timestamp,
      "**Evals**: " + metadata.evals_run.join(", ") +
      " (3 runs each per configuration)",
      "",
      "## Summary",
      "",
      "| Metric | " + label(a ?? "config_a") + " | " + label(b ?? "config_b") +
      " | Delta |",
      "|--------|------------|---------------|-------|",
    ];
  for (const [i, k] of keys.entries()) {
    const unit = ["%", "s", ""][i],
      format = (v: number) =>
        ((i === 0 ? 100 : 1) * v).toFixed(i === 1 ? 1 : 0) + unit;
    lines.push(
      "| " + ["Pass Rate", "Time", "Tokens"][i] + " | " + [a, b].map((c) =>
        format(summary[c]?.[k].mean ?? 0) + " ± " +
        format(summary[c]?.[k].stddev ?? 0)
      ).join(" | ") + " | " + delta[k] + (i === 1 ? "s" : "") + " |",
    );
  }
  return {
    data: { metadata, runs, run_summary: { ...summary, delta }, notes: [] },
    markdown: lines.join("\n"),
    summary,
  };
}
if (import.meta.main) {
  help(
    "aggregate_benchmark.ts BENCHMARK_DIR [--skill-name NAME] [--skill-path DIR] [--output FILE]",
  );
  try {
    const { positionals: [dir], values: v } = parseArgs({
      args: Deno.args,
      allowPositionals: true,
      options: {
        "skill-name": { type: "string" },
        "skill-path": { type: "string" },
        output: { type: "string", short: "o" },
      },
    });
    if (!dir) fail("Usage: aggregate_benchmark.ts BENCHMARK_DIR", 2);
    const { data, markdown, summary } = aggregate(
        dir,
        v["skill-name"],
        v["skill-path"],
      ),
      out = v.output ?? join(dir, "benchmark.json"),
      md = (extname(out) ? out.slice(0, -extname(out).length) : out) + ".md";
    save(out, JSON.stringify(data, null, 2));
    console.log("Generated: " + out);
    save(md, markdown);
    console.log("Generated: " + md + "\n\nSummary:");
    for (const [key, s] of Object.entries(summary)) {
      console.log(
        "  " + key + ": " + (s.pass_rate.mean * 100).toFixed(1) + "% pass rate",
      );
    }
    console.log("  Delta:         " + data.run_summary.delta.pass_rate);
  } catch (e) {
    fail(e);
  }
}
