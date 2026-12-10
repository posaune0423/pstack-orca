import { help } from "./cli.ts";
import { parseArgs } from "node:util";
import {
  basename,
  entries,
  exists,
  fail,
  join,
  resolve,
  save,
} from "../package.ts";
export function extract(args: string[], brain = false) {
  const { values: v, positionals: p } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      batches: { type: "string", default: "5" },
      from: { type: "string" },
      to: { type: "string" },
      "min-size": { type: "string", default: "500" },
      ...(!brain
        ? {
          "claude-dir": { type: "string" as const, multiple: true as const },
          "codex-dir": { type: "string" as const, multiple: true as const },
          cwd: { type: "string" as const },
        }
        : {}),
    },
  });
  const out = p[brain ? 1 : 0];
  if (!out || p.length !== (brain ? 2 : 1)) {
    throw Error(
      "Expected " + (brain ? "PROJECT_DIR OUTPUT_DIR" : "OUTPUT_DIR"),
    );
  }
  const claude = brain
      ? [p[0]]
      : Array.isArray(v["claude-dir"])
      ? v["claude-dir"]
      : [],
    codex = Array.isArray(v["codex-dir"]) ? v["codex-dir"] : [];
  if (!claude.length && !codex.length) {
    throw Error(
      "at least one input source is required (--claude-dir or --codex-dir)",
    );
  }
  const batches = Number(v.batches), min = Number(v["min-size"]);
  if (!Number.isInteger(batches) || batches < 1 || !Number.isInteger(min)) {
    throw Error("Invalid batch count or minimum size");
  }
  for (const d of [v.from, v.to]) {
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(String(d))) {
      throw Error("Invalid date: " + d);
    }
  }
  const found = new Set<string>();
  function walk(dir: string, recursive: boolean) {
    if (!exists(dir)) return;
    for (const n of entries(dir)) {
      if (n.startsWith(".")) continue;
      const f = join(dir, n), st = Deno.lstatSync(f);
      if (st.isDirectory) { if (recursive) walk(f, true); }
      else if (n.endsWith(".jsonl") && st.isFile) {
        found.add(Deno.realPathSync(f));
      }
    }
  }
  for (const d of claude) walk(d, false);
  for (const d of codex) walk(d, true);
  const candidates = Array.from(found).map((p) => ({ p, st: Deno.statSync(p) }))
    .filter(({ st }) => {
      const date = st.mtime!,
        d = [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, "0"),
          String(date.getDate()).padStart(2, "0"),
        ].join("-");
      return st.size >= min && (!v.from || d >= v.from) && (!v.to || d <= v.to);
    }).sort((a, b) => +b.st.mtime! - +a.st.mtime!);
  const range = [v.from && "from " + v.from, v.to && "to " + v.to].filter(
    Boolean,
  ).join(" ");
  console.error(
    "Found " + candidates.length + (brain ? " non-empty" : " candidate") +
      " conversations" + (range ? " (" + range + ")" : ""),
  );
  Deno.mkdirSync(join(out, "batches"), { recursive: true });
  const extracted: string[] = [],
    counts: Record<string, number> = { claude: 0, codex: 0, unknown: 0 };
  for (const [i, { p }] of candidates.entries()) {
    let cwd = "", provider = "unknown";
    const messages: string[] = [];
    for (const line of Deno.readTextFileSync(p).split("\n")) {
      let row;
      try {
        row = JSON.parse(line);
      } catch {
        continue;
      }
      if (!row || typeof row !== "object") continue;
      if (!cwd && typeof row.cwd === "string") {
        cwd = row.cwd;
        provider = "claude";
      }
      if (!brain && row.type === "session_meta" && row.payload) {
        provider = "codex";
        cwd ||= row.payload.cwd ?? "";
        continue;
      }
      const c = !brain && row.type === "response_item" &&
        row.payload?.type === "message";
      const role = c ? row.payload.role : row.type;
      if (!["user", "assistant"].includes(role)) continue;
      provider = c ? "codex" : "claude";
      if (!c && role === "user" && row.isMeta) continue;
      const content = c ? row.payload.content : row.message?.content;
      const texts = typeof content === "string"
        ? [content]
        : Array.isArray(content)
        ? content.filter((s) =>
          s &&
          (c ? ["input_text", "output_text", "text"] : ["text"]).includes(
            s.type,
          )
        ).map((s) => s.text)
        : [];
      for (const text of texts) {
        if (typeof text !== "string") continue;
        const clean = text.trim();
        if (
          [...clean].length <= 10 ||
          clean.startsWith("<system-reminder>") &&
            clean.endsWith("</system-reminder>")
        ) continue;
        messages.push(
          "[" + role.toUpperCase() + "]: " +
            [...text].slice(0, role === "user" ? 3000 : 800).join(""),
        );
      }
    }
    if (
      !messages.length ||
      v.cwd && cwd && resolve(cwd) !== resolve(String(v.cwd))
    ) continue;
    counts[provider]++;
    const path = join(
      out,
      String(i).padStart(3, "0") + "_" + (brain ? "" : provider + "_") +
        basename(p, ".jsonl") + ".txt",
    );
    const head = brain
      ? ""
      : "[PROVIDER]: " + provider + "\n" + (cwd ? "[CWD]: " + cwd + "\n" : "") +
        "[SOURCE_FILE]: " + p + "\n\n";
    save(path, head + messages.join("\n\n") + (brain ? "" : "\n"));
    extracted.push(path);
  }
  console.error(
    "Extracted " + extracted.length + " conversations with content" +
      (brain ? "" : " (" +
        Object.entries(counts).map(([k, v]) => k + "=" + v).join(", ") + ")"),
  );
  const size = Math.max(1, Math.ceil(extracted.length / batches));
  for (let i = 0; i < batches; i++) {
    const part = extracted.slice(i * size, (i + 1) * size);
    if (part.length) {
      save(join(out, "batches", "batch_" + i + ".txt"), part.join("\n") + "\n");
      console.error("Batch " + i + ": " + part.length + " conversations");
    }
  }
  console.log(out);
}
if (import.meta.main) {
  help(
    "extract_conversations.ts OUTPUT_DIR [--claude-dir DIR] [--codex-dir DIR] [--cwd PATH] [--batches N] [--from DATE] [--to DATE] [--min-size BYTES]",
  );
  try {
    extract(Deno.args);
  } catch (e) {
    fail(e, 2);
  }
}
