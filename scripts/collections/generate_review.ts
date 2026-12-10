import { help, openReport } from "./cli.ts";
import { parseArgs } from "node:util";
import { Buffer } from "node:buffer";
import { extname } from "node:path";
import {
  basename,
  dirname,
  entries,
  exists,
  fail,
  join,
  jsonText,
  readJson,
  relative,
  resolve,
  ROOT,
  save,
} from "../package.ts";
const viewer = join(
  ROOT,
  "vendor/lauren/noodle/skills/skill-creator/eval-viewer/viewer.html",
);
function optional<T>(p: string) {
  try {
    return readJson<T>(p);
  } catch {
    return null;
  }
}
function embed(p: string) {
  const name = basename(p), ext = extname(p).toLowerCase();
  try {
    if (
      /\.(txt|md|json|csv|py|js|ts|tsx|jsx|yaml|yml|xml|html|css|sh|rb|go|rs|java|c|cpp|h|hpp|sql|r|toml)$/
        .test(ext)
    ) return { name, type: "text", content: Deno.readTextFileSync(p) };
    const b64 = Buffer.from(Deno.readFileSync(p)).toString("base64");
    if (ext === ".xlsx") return { name, type: "xlsx", data_b64: b64 };
    const mime = ({
      ".svg": "image/svg+xml",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".pdf": "application/pdf",
      ".docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".pptx":
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    } as Record<string, string>)[ext] ?? "application/octet-stream";
    return {
      name,
      type: ext === ".pdf"
        ? "pdf"
        : mime.startsWith("image/")
        ? "image"
        : "binary",
      ...(ext !== ".pdf" ? { mime } : {}),
      data_uri: "data:" + mime + ";base64," + b64,
    };
  } catch {
    return { name, type: "error", content: "(Error reading file)" };
  }
}
export function runs(root: string) {
  const result: {
    id: string;
    prompt: string;
    eval_id: number | null;
    outputs: ReturnType<typeof embed>[];
    grading: unknown;
  }[] = [];
  function walk(dir: string) {
    const out = join(dir, "outputs");
    if (!exists(out) || !Deno.statSync(out).isDirectory) {
      for (const n of entries(dir)) {
        if (
          !["node_modules", ".git", "__pycache__", "skill", "inputs"].includes(
            n,
          ) && Deno.lstatSync(join(dir, n)).isDirectory
        ) walk(join(dir, n));
      }
      return;
    }
    const bases = [dir, dirname(dir)];
    const meta = bases.map((b) =>
      optional<{ prompt?: string; eval_id?: number }>(
        join(b, "eval_metadata.json"),
      )
    ).find((m) => m?.prompt);
    let prompt = meta?.prompt;
    for (const d of [dir, out]) {
      if (!prompt && exists(join(d, "transcript.md"))) {
        prompt = Deno.readTextFileSync(join(d, "transcript.md")).match(
          /## Eval Prompt\n\n([\s\S]*?)(?=\n##|$)/,
        )?.[1].trim();
      }
    }
    result.push({
      id: (relative(root, dir) || ".").replace(/[/\\]/g, "-"),
      prompt: prompt || "(No prompt found)",
      eval_id: meta?.eval_id ?? null,
      outputs: entries(out).filter((n) =>
        !["transcript.md", "user_notes.md", "metrics.json"].includes(n) &&
        Deno.lstatSync(join(out, n)).isFile
      ).map((n) => embed(join(out, n))),
      grading: bases.map((b) =>
        optional(join(b, "grading.json"))
      ).find(Boolean) ?? null,
    });
  }
  walk(root);
  return result.sort((a, b) =>
    (a.eval_id ?? Infinity) - (b.eval_id ?? Infinity) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
export function html(
  root: string,
  name: string,
  previous?: string,
  bench?: string,
) {
  const old = previous ? runs(previous) : [],
    reviews = previous
      ? optional<{ reviews: { run_id: string; feedback: string }[] }>(
        join(previous, "feedback.json"),
      )?.reviews ?? []
      : [],
    benchmark = bench ? optional(bench) : null;
  const data = {
    skill_name: name,
    runs: runs(root),
    previous_feedback: Object.fromEntries(
      reviews.filter((r) => r.feedback?.trim()).map(
        (r) => [r.run_id, r.feedback],
      ),
    ),
    previous_outputs: Object.fromEntries(
      old.filter((r) => r.outputs.length).map((r) => [r.id, r.outputs]),
    ),
    ...(benchmark ? { benchmark } : {}),
  };
  return Deno.readTextFileSync(viewer).replace(
    "/*__EMBEDDED_DATA__*/",
    () =>
      "const EMBEDDED_DATA = " +
      JSON.stringify(data).replaceAll("<", "\\u003c") + ";",
  );
}
if (import.meta.main) {
  help(
    "generate_review.ts WORKSPACE [-p PORT] [-n NAME] [--previous-workspace DIR] [--benchmark FILE] [-s HTML]",
  );
  try {
    const { positionals: [dir], values: v } = parseArgs({
      args: Deno.args,
      allowPositionals: true,
      options: {
        "skill-name": { type: "string", short: "n" },
        "previous-workspace": { type: "string" },
        benchmark: { type: "string" },
        static: { type: "string", short: "s" },
        port: { type: "string", short: "p", default: "3117" },
      },
    });
    if (!dir) fail("Usage: generate_review.ts WORKSPACE", 2);
    const root = resolve(dir),
      name = v["skill-name"] ?? basename(root).replace("-workspace", ""),
      render = () => html(root, name, v["previous-workspace"], v.benchmark);
    if (!runs(root).length) throw Error("No runs found in " + root);
    if (v.static) {
      save(v.static, render());
      console.log("\n  Static viewer written to: " + v.static + "\n");
    } else {
      const feedback = join(root, "feedback.json");
      const serve = (port: number) =>
        Deno.serve({
          hostname: "127.0.0.1",
          port,
          onListen: ({ port }) => {
            const url = "http://localhost:" + port;
            console.log("Eval Viewer: " + url);
            openReport(url);
          },
        }, async (req) => {
          const path = new URL(req.url).pathname;
          if (req.method === "GET" && ["/", "/index.html"].includes(path)) {
            return new Response(render(), {
              headers: { "Content-Type": "text/html; charset=utf-8" },
            });
          }
          if (path === "/api/feedback") {
            if (req.method === "GET") {
              return Response.json(optional(feedback) ?? {});
            }
            if (req.method === "POST") {
              try {
                const d = await req.json();
                if (!d || !Array.isArray(d.reviews)) {
                  throw Error("Expected JSON object with 'reviews' key");
                }
                save(feedback, jsonText(d));
                return Response.json({ ok: true });
              } catch (e) {
                return Response.json({ error: (e as Error).message }, {
                  status: 500,
                });
              }
            }
          }
          return new Response("Not found", { status: 404 });
        });
      try {
        serve(Number(v.port));
      } catch (e) {
        if (!(e instanceof Deno.errors.AddrInUse)) throw e;
        serve(0);
      }
    }
  } catch (e) {
    fail(e);
  }
}
