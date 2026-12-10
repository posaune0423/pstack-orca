import { help } from "./cli.ts";
import { parseArgs } from "node:util";
import { fail, readJson, save } from "../package.ts";
import type { Result } from "./run_eval.ts";
export interface Iteration {
  iteration: number;
  description: string;
  train_passed: number;
  train_failed: number;
  train_total: number;
  train_results: Result[];
  test_passed: number | null;
  test_failed: number | null;
  test_total: number | null;
  test_results: Result[] | null;
  passed: number;
  failed: number;
  total: number;
  results: Result[];
}
interface Report {
  history: Iteration[];
  best_description: string;
  original_description: string;
  best_score: string;
  best_test_score?: string | null;
  iterations_run: number;
  train_size: number;
  test_size: number;
}
const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
export function report(data: Report, refresh = false, name = "") {
  const history = data.history ?? [],
    first = history[0],
    train = first?.train_results ?? first?.results ?? [],
    test = first?.test_results ?? [],
    title = name ? escape(name + " — ") : "",
    head = REPORT_HEADER.replaceAll("{{TITLE}}", () => title).replace(
      "{{REFRESH}}",
      refresh ? '    <meta http-equiv="refresh" content="5">\n' : "",
    );
  const cells = (queries: Result[], results: Result[], isTest: boolean) =>
    queries.map((q) => {
      const r = results.find((r) => r.query === q.query);
      return '                <td class="result ' +
        (isTest ? "test-result " : "") + (r?.pass ? "pass" : "fail") + '">' +
        (r?.pass ? "✓" : "✗") + '<span class="rate">' + (r?.triggers ?? 0) +
        "/" + (r?.runs ?? 0) + "</span></td>\n";
    }).join("");
  const best = history.reduce<Iteration | undefined>(
    (b, h) =>
      !b ||
        (test.length
          ? (h.test_passed ?? 0) > (b.test_passed ?? 0)
          : (h.train_passed ?? h.passed) > (b.train_passed ?? b.passed))
        ? h
        : b,
    undefined,
  );
  function score(rs: Result[]) {
    const total = rs.reduce((s, r) => s + r.runs, 0),
      correct = rs.reduce(
        (s, r) => s + (r.should_trigger ? r.triggers : r.runs - r.triggers),
        0,
      ),
      ratio = correct / total;
    return '<span class="score score-' +
      (ratio >= 0.8 ? "good" : ratio >= 0.5 ? "ok" : "bad") + '">' + correct +
      "/" + total + "</span>";
  }
  return head +
    '\n    <div class="summary">\n        <p><strong>Original:</strong> ' +
    escape(data.original_description ?? "N/A") +
    '</p>\n        <p class="best"><strong>Best:</strong> ' +
    escape(data.best_description ?? "N/A") +
    "</p>\n        <p><strong>Best Score:</strong> " +
    escape(data.best_score ?? "N/A") + " (" +
    (data.best_test_score ? "test" : "train") +
    ")</p>\n        <p><strong>Iterations:</strong> " +
    (data.iterations_run ?? 0) + " | <strong>Train:</strong> " +
    (data.train_size ?? "?") + " | <strong>Test:</strong> " +
    (data.test_size ?? "?") + "</p>\n    </div>\n" + TABLE_HEADER +
    [
      ...train.map((q) => [q, false] as const),
      ...test.map((q) => [q, true] as const),
    ].map(([q, t]) =>
      '                <th class="' + (t ? "test-col " : "") +
      (q.should_trigger ? "positive-col" : "negative-col") + '">' +
      escape(q.query) + "</th>\n"
    ).join("") + "            </tr>\n        </thead>\n        <tbody>\n" +
    history.map((h) => {
      const tr = h.train_results ?? h.results, te = h.test_results ?? [];
      return '            <tr class="' +
        (h.iteration === best?.iteration ? "best-row" : "") +
        '">\n                <td>' + h.iteration +
        "</td>\n                <td>" + score(tr) +
        "</td>\n                <td>" + score(te) +
        '</td>\n                <td class="description">' +
        escape(h.description) + "</td>\n" + cells(train, tr, false) +
        cells(test, te, true) + "            </tr>\n";
    }).join("") +
    "        </tbody>\n    </table>\n    </div>\n\n</body>\n</html>\n";
}
const REPORT_HEADER = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
{{REFRESH}}    <title>{{TITLE}}Skill Description Optimization</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600&family=Lora:wght@400;500&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Lora', Georgia, serif;
            max-width: 100%;
            margin: 0 auto;
            padding: 20px;
            background: #faf9f5;
            color: #141413;
        }
        h1 { font-family: 'Poppins', sans-serif; color: #141413; }
        .explainer {
            background: white;
            padding: 15px;
            border-radius: 6px;
            margin-bottom: 20px;
            border: 1px solid #e8e6dc;
            color: #b0aea5;
            font-size: 0.875rem;
            line-height: 1.6;
        }
        .summary {
            background: white;
            padding: 15px;
            border-radius: 6px;
            margin-bottom: 20px;
            border: 1px solid #e8e6dc;
        }
        .summary p { margin: 5px 0; }
        .best { color: #788c5d; font-weight: bold; }
        .table-container {
            overflow-x: auto;
            width: 100%;
        }
        table {
            border-collapse: collapse;
            background: white;
            border: 1px solid #e8e6dc;
            border-radius: 6px;
            font-size: 12px;
            min-width: 100%;
        }
        th, td {
            padding: 8px;
            text-align: left;
            border: 1px solid #e8e6dc;
            white-space: normal;
            word-wrap: break-word;
        }
        th {
            font-family: 'Poppins', sans-serif;
            background: #141413;
            color: #faf9f5;
            font-weight: 500;
        }
        th.test-col {
            background: #6a9bcc;
        }
        th.query-col { min-width: 200px; }
        td.description {
            font-family: monospace;
            font-size: 11px;
            word-wrap: break-word;
            max-width: 400px;
        }
        td.result {
            text-align: center;
            font-size: 16px;
            min-width: 40px;
        }
        td.test-result {
            background: #f0f6fc;
        }
        .pass { color: #788c5d; }
        .fail { color: #c44; }
        .rate {
            font-size: 9px;
            color: #b0aea5;
            display: block;
        }
        tr:hover { background: #faf9f5; }
        .score {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 4px;
            font-weight: bold;
            font-size: 11px;
        }
        .score-good { background: #eef2e8; color: #788c5d; }
        .score-ok { background: #fef3c7; color: #d97706; }
        .score-bad { background: #fceaea; color: #c44; }
        .train-label { color: #b0aea5; font-size: 10px; }
        .test-label { color: #6a9bcc; font-size: 10px; font-weight: bold; }
        .best-row { background: #f5f8f2; }
        th.positive-col { border-bottom: 3px solid #788c5d; }
        th.negative-col { border-bottom: 3px solid #c44; }
        th.test-col.positive-col { border-bottom: 3px solid #788c5d; }
        th.test-col.negative-col { border-bottom: 3px solid #c44; }
        .legend { font-family: 'Poppins', sans-serif; display: flex; gap: 20px; margin-bottom: 10px; font-size: 13px; align-items: center; }
        .legend-item { display: flex; align-items: center; gap: 6px; }
        .legend-swatch { width: 16px; height: 16px; border-radius: 3px; display: inline-block; }
        .swatch-positive { background: #141413; border-bottom: 3px solid #788c5d; }
        .swatch-negative { background: #141413; border-bottom: 3px solid #c44; }
        .swatch-test { background: #6a9bcc; }
        .swatch-train { background: #141413; }
    </style>
</head>
<body>
    <h1>{{TITLE}}Skill Description Optimization</h1>
    <div class="explainer">
        <strong>Optimizing your skill's description.</strong> This page updates automatically as Claude tests different versions of your skill's description. Each row is an iteration — a new description attempt. The columns show test queries: green checkmarks mean the skill triggered correctly (or correctly didn't trigger), red crosses mean it got it wrong. The "Train" score shows performance on queries used to improve the description; the "Test" score shows performance on held-out queries the optimizer hasn't seen. When it's done, Claude will apply the best-performing description to your skill.
    </div>
`;
const TABLE_HEADER = `
    <div class="legend">
        <span style="font-weight:600">Query columns:</span>
        <span class="legend-item"><span class="legend-swatch swatch-positive"></span> Should trigger</span>
        <span class="legend-item"><span class="legend-swatch swatch-negative"></span> Should NOT trigger</span>
        <span class="legend-item"><span class="legend-swatch swatch-train"></span> Train</span>
        <span class="legend-item"><span class="legend-swatch swatch-test"></span> Test</span>
    </div>

    <div class="table-container">
    <table>
        <thead>
            <tr>
                <th>Iter</th>
                <th>Train</th>
                <th>Test</th>
                <th class="query-col">Description</th>
`;
if (import.meta.main) {
  help("generate_report.ts INPUT [-o OUTPUT] [--skill-name NAME]");
  try {
    const { values: v, positionals: [input] } = parseArgs({
      args: Deno.args,
      allowPositionals: true,
      options: {
        output: { type: "string", short: "o" },
        "skill-name": { type: "string" },
      },
    });
    if (!input) fail("Usage: generate_report.ts INPUT [-o OUTPUT]", 2);
    const data = input === "-"
      ? await new Response(Deno.stdin.readable).json()
      : readJson<Report>(input);
    const html = report(data, false, v["skill-name"]);
    if (v.output) {
      save(v.output, html);
      console.error("Report written to " + v.output);
    } else console.log(html);
  } catch (e) {
    fail(e);
  }
}
