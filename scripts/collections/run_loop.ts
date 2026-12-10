import { help, openReport } from "./cli.ts";
import { parseArgs } from "node:util";
import { tmpdir } from "node:os";
import { basename, fail, join, readJson, save } from "../package.ts";
import {
  evaluate,
  evaluationOptions,
  type Query,
  skill,
  summary,
} from "./run_eval.ts";
import { improve } from "./improve_description.ts";
import { type Iteration, report } from "./generate_report.ts";
// Use the same MT19937 integer-seeding and rejection sampling as the pinned workflow.
function shuffleGenerator() {
  const a = new Uint32Array(624);
  a[0] = 19650218;
  for (let i = 1; i < 624; i++) {
    a[i] = Math.imul(a[i - 1] ^ (a[i - 1] >>> 30), 1812433253) + i;
  }
  let i = 1;
  for (let k = 0; k < 624; k++) {
    a[i] = (a[i] ^ Math.imul(a[i - 1] ^ (a[i - 1] >>> 30), 1664525)) + 42;
    if (++i === 624) {
      a[0] = a[623];
      i = 1;
    }
  }
  for (let k = 0; k < 623; k++) {
    a[i] = (a[i] ^ Math.imul(a[i - 1] ^ (a[i - 1] >>> 30), 1566083941)) - i;
    if (++i === 624) {
      a[0] = a[623];
      i = 1;
    }
  }
  a[0] = 0x80000000;
  let cursor = 624;
  function random() {
    if (cursor === 624) {
      for (let k = 0; k < 624; k++) {
        const y = (a[k] & 0x80000000) | (a[(k + 1) % 624] & 0x7fffffff);
        a[k] = a[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      cursor = 0;
    }
    let y = a[cursor++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    return (y ^ (y >>> 18)) >>> 0;
  }
  return (group: Query[]) => {
    for (let k = group.length - 1; k > 0; k--) {
      let j;
      do {
        j = random() >>> (32 - (32 - Math.clz32(k + 1)));
      } while (j > k);
      [group[k], group[j]] = [group[j], group[k]];
    }
  };
}
export function split(queries: Query[], holdout: number) {
  if (!(holdout > 0)) return { train: queries, test: [] };
  const train: Query[] = [], test: Query[] = [], shuffle = shuffleGenerator();
  for (const yes of [true, false]) {
    const group = queries.filter((q) => q.should_trigger === yes);
    shuffle(group);
    const count = Math.max(1, Math.floor(group.length * holdout));
    test.push(...group.slice(0, count));
    train.push(...group.slice(count));
  }
  return { train, test };
}
export async function loop(
  args: string[],
  evaluateQueries = evaluate,
  update = improve,
  show = openReport,
) {
  const { values: v } = parseArgs({
    args,
    options: {
      ...evaluationOptions,
      "max-iterations": { type: "string", default: "5" },
      holdout: { type: "string", default: "0.4" },
      report: { type: "string", default: "auto" },
      "results-dir": { type: "string" },
    },
  });
  if (!v.model || !v["skill-path"] || !v["eval-set"]) {
    throw Error("--eval-set, --skill-path and --model are required");
  }
  const s = skill(v["skill-path"]),
    holdout = Number(v.holdout),
    { train, test } = split(readJson(v["eval-set"]), holdout),
    trainNames = new Set(train.map((q) => q.query)),
    history: Iteration[] = [],
    max = Number(v["max-iterations"]);
  if (!Number.isInteger(max) || max < 1) {
    throw Error("max-iterations must be positive");
  }
  const stamp = new Date().toISOString().slice(0, 19).replace("T", "_")
      .replaceAll(":", ""),
    dir = v["results-dir"] && join(v["results-dir"], stamp),
    path = v.report === "none" ? null : v.report === "auto"
      ? join(
        tmpdir(),
        "skill_description_report_" + basename(v["skill-path"]) + "_" +
          stamp.replaceAll("-", "") + ".html",
      )
      : v.report;
  if (path) {
    save(
      path,
      "<html><body><h1>Starting optimization loop...</h1><meta http-equiv='refresh' content='5'></body></html>",
    );
    show(path);
  }
  let description = v.description || s.description, reason = "unknown";
  for (let i = 1; i <= max; i++) {
    const evals = await evaluateQueries(
      [...train, ...test],
      s.name,
      description,
      +v["num-workers"],
      +v.timeout,
      +v["runs-per-query"],
      +v["trigger-threshold"],
      v.model,
    );
    const results = evals.results.filter((r) => trainNames.has(r.query)),
      others = evals.results.filter((r) => !trainNames.has(r.query)),
      tr = summary(results),
      te = test.length ? summary(others) : null;
    history.push({
      iteration: i,
      description,
      train_passed: tr.passed,
      train_failed: tr.failed,
      train_total: tr.total,
      train_results: results,
      test_passed: te?.passed ?? null,
      test_failed: te?.failed ?? null,
      test_total: te?.total ?? null,
      test_results: te ? others : null,
      ...tr,
      results,
    });
    if (v.verbose) {
      console.error("Iteration " + i + ": train " + tr.passed + "/" + tr.total);
    }
    if (path) {
      save(
        path,
        report(
          {
            history,
            original_description: s.description,
            best_description: description,
            best_score: "in progress",
            iterations_run: i,
            train_size: train.length,
            test_size: test.length,
          },
          true,
          s.name,
        ),
      );
    }
    if (!tr.failed) {
      reason = "all_passed (iteration " + i + ")";
      break;
    }
    if (i === max) {
      reason = "max_iterations (" + max + ")";
      break;
    }
    description = await update(
      s,
      description,
      results,
      history.map((h) =>
        Object.fromEntries(
          Object.entries(h).filter(([k]) => !k.startsWith("test_")),
        )
      ),
      v.model,
      dir ? join(dir, "logs") : undefined,
      i,
    );
  }
  const key = test.length ? "test_passed" : "train_passed",
    best = history.reduce((a, b) => (a[key] ?? 0) >= (b[key] ?? 0) ? a : b),
    trainScore = best.train_passed + "/" + best.train_total,
    testScore = test.length ? best.test_passed + "/" + best.test_total : null;
  const result = {
    exit_reason: reason,
    original_description: s.description,
    best_description: best.description,
    best_score: testScore ?? trainScore,
    best_train_score: trainScore,
    best_test_score: testScore,
    final_description: description,
    iterations_run: history.length,
    holdout,
    train_size: train.length,
    test_size: test.length,
    history,
  };
  if (dir) save(join(dir, "results.json"), JSON.stringify(result, null, 2));
  if (path) {
    const html = report(result, false, s.name);
    save(path, html);
    if (dir) save(join(dir, "report.html"), html);
    console.error("Report: " + path);
  }
  return result;
}
if (import.meta.main) {
  help(
    "run_loop.ts --eval-set FILE --skill-path DIR --model MODEL [--description TEXT] [--max-iterations N] [--num-workers N] [--timeout SECONDS] [--runs-per-query N] [--trigger-threshold RATE] [--holdout FRACTION] [--report PATH|auto|none] [--results-dir DIR] [--verbose]",
  );
  try {
    console.log(JSON.stringify(await loop(Deno.args), null, 2));
  } catch (e) {
    fail(e);
  }
}
