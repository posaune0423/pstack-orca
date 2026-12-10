import { help } from "./cli.ts";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline";
import { spawn } from "node:child_process";
import {
  basename,
  dirname,
  exists,
  fail,
  join,
  jsonText,
  metadata,
  readJson,
  save,
} from "../package.ts";
export interface Query {
  query: string;
  should_trigger: boolean;
}
export interface Result extends Query {
  trigger_rate: number;
  triggers: number;
  runs: number;
  pass: boolean;
}
export const evaluationOptions = {
  "eval-set": { type: "string" },
  "skill-path": { type: "string" },
  description: { type: "string" },
  "num-workers": { type: "string", default: "10" },
  timeout: { type: "string", default: "30" },
  "runs-per-query": { type: "string", default: "3" },
  "trigger-threshold": { type: "string", default: "0.5" },
  model: { type: "string" },
  verbose: { type: "boolean" },
} as const;
export function skill(dir: string) {
  const content = Deno.readTextFileSync(join(dir, "SKILL.md"));
  if (!content.startsWith("---\n")) {
    throw Error("SKILL.md missing frontmatter (no opening ---)");
  }
  return {
    name: metadata(content, "name", basename(dir)),
    description: metadata(content, "description", ""),
    content,
  };
}
function projectRoot() {
  for (let dir = Deno.cwd();; dir = dirname(dir)) {
    if (exists(join(dir, ".claude"))) return dir;
    if (dir === dirname(dir)) return Deno.cwd();
  }
}
async function query(
  item: Query,
  name: string,
  desc: string,
  timeout: number,
  model?: string,
) {
  const root = projectRoot(),
    key = name + "-skill-" + crypto.randomUUID().slice(0, 8);
  if (basename(key) !== key) throw Error("Invalid skill name: " + name);
  const f = join(root, ".claude/commands", key + ".md");
  save(
    f,
    "---\ndescription: |\n  " + desc.replaceAll("\n", "\n  ") + "\n---\n\n# " +
      name + "\n\nThis skill handles: " + desc + "\n",
  );
  try {
    const env = Deno.env.toObject();
    delete env.CLAUDECODE;
    const proc = spawn("claude", [
      "-p",
      item.query,
      "--output-format",
      "stream-json",
      "--verbose",
      "--include-partial-messages",
      ...(model ? ["--model", model] : []),
    ], { env, cwd: root, stdio: ["ignore", "pipe", "ignore"] });
    const ended = new Promise<void>((resolve, reject) => {
      proc.on("error", reject);
      proc.on("close", () => resolve());
    });
    ended.catch(() => {});
    const timer = setTimeout(() => proc.kill("SIGKILL"), timeout * 1000);
    try {
      let pending = false, partial = "";
      for await (const line of createInterface({ input: proc.stdout })) {
        let e;
        try {
          e = JSON.parse(line);
        } catch {
          continue;
        }
        if (e.type === "stream_event") {
          const s = e.event;
          if (
            s?.type === "content_block_start" &&
            s.content_block.type === "tool_use"
          ) {
            pending = ["Skill", "Read"].includes(s.content_block.name);
            if (!pending) return false;
            partial = "";
          } else if (pending && s?.type === "content_block_delta") {
            partial += s.delta?.partial_json ?? "";
            if (partial.includes(key)) return true;
          } else if (
            (s?.type === "content_block_stop" && pending) ||
            s?.type === "message_stop"
          ) return partial.includes(key);
        } else if (e.type === "assistant") {
          for (const c of e.message?.content ?? []) {
            if (c.type === "tool_use") {
              return c.name === "Skill"
                ? !!c.input?.skill?.includes(key)
                : c.name === "Read" && !!c.input?.file_path?.includes(key);
            }
          }
        } else if (e.type === "result") return false;
      }
      return false;
    } finally {
      clearTimeout(timer);
      proc.kill("SIGKILL");
      await ended;
    }
  } finally {
    Deno.removeSync(f);
  }
}
export function summary(results: Result[]) {
  const passed = results.filter((r) => r.pass).length;
  return { total: results.length, passed, failed: results.length - passed };
}
export async function evaluate(
  queries: Query[],
  name: string,
  description: string,
  workers: number,
  timeout: number,
  runs: number,
  threshold: number,
  model?: string,
  invoke = query,
) {
  if (
    !Number.isInteger(workers) || workers < 1 || !Number.isInteger(runs) ||
    runs < 1 || !(timeout > 0)
  ) throw Error("workers, timeout and runs must be positive");
  const jobs = queries.flatMap((q) => Array.from({ length: runs }, () => q)),
    scores = new Map<string, { item: Query; hits: number; runs: number }>();
  let i = 0;
  async function worker() {
    while (i < jobs.length) {
      const item = jobs[i++];
      let hit = false;
      try {
        hit = await invoke(item, name, description, timeout, model);
      } catch (e) {
        console.error("Warning: query failed: " + (e as Error).message);
      }
      const s = scores.get(item.query) ?? { item, hits: 0, runs: 0 };
      s.runs++;
      s.hits += Number(hit);
      scores.set(item.query, s);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(workers, jobs.length) }, worker),
  );
  const results = Array.from(
    scores.values(),
    ({ item, hits, runs }) => ({
      ...item,
      trigger_rate: hits / runs,
      triggers: hits,
      runs,
      pass: (hits / runs >= threshold) === item.should_trigger,
    }),
  );
  return { skill_name: name, description, results, summary: summary(results) };
}
if (import.meta.main) {
  help(
    "run_eval.ts --eval-set FILE --skill-path DIR [--description TEXT] [--num-workers N] [--timeout SECONDS] [--runs-per-query N] [--trigger-threshold RATE] [--model MODEL] [--verbose]",
  );
  try {
    const { values: v } = parseArgs({
      args: Deno.args,
      options: evaluationOptions,
    });
    if (!v["eval-set"] || !v["skill-path"]) {
      fail("--eval-set and --skill-path are required", 2);
    }
    const s = skill(v["skill-path"]), desc = v.description || s.description;
    const result = await evaluate(
      readJson(v["eval-set"]),
      s.name,
      desc,
      +v["num-workers"],
      +v.timeout,
      +v["runs-per-query"],
      +v["trigger-threshold"],
      v.model,
    );
    if (v.verbose) {
      console.error(
        "Results: " + result.summary.passed + "/" + result.summary.total +
          " passed",
      );
    }
    console.log(jsonText(result).trimEnd());
  } catch (e) {
    fail(e);
  }
}
