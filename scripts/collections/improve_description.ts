import { help } from "./cli.ts";
import { parseArgs } from "node:util";
import { fail, join, jsonText, readJson, save } from "../package.ts";
import { type Result, skill, summary } from "./run_eval.ts";
type Message = { role: "user" | "assistant"; content: string };
async function respond(model: string, messages: Message[]) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw Error("ANTHROPIC_API_KEY is required");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 16000,
      thinking: { type: "enabled", budget_tokens: 10000 },
      messages,
    }),
  });
  if (!r.ok) throw Error("Anthropic returned HTTP " + r.status);
  const d = await r.json();
  return (d.content as { type: string; text?: string }[]).filter((c) =>
    c.type === "text"
  ).map((c) => c.text).join("");
}
interface Attempt {
  description?: string;
  train_passed?: number;
  passed?: number;
  train_total?: number;
  total?: number;
  test_passed?: number;
  test_total?: number;
  results?: Result[];
  note?: string;
}
export async function improve(
  s: ReturnType<typeof skill>,
  description: string,
  results: Result[],
  history: Attempt[],
  model: string,
  dir?: string,
  iteration?: number,
  call = respond,
) {
  const score = summary(results);
  let prompt =
    `You are optimizing a skill description for a Claude Code skill called "${s.name}". A "skill" is sort of like a prompt, but with progressive disclosure -- there's a title and description that Claude sees when deciding whether to use the skill, and then if it does use the skill, it reads the .md file which has lots more details and potentially links to other resources in the skill folder like helper files and scripts and additional documentation or examples.

The description appears in Claude's "available_skills" list. When a user sends a query, Claude decides whether to invoke the skill based solely on the title and on this description. Your goal is to write a description that triggers for relevant queries, and doesn't trigger for irrelevant ones.

Here's the current description:
<current_description>
"${description}"
</current_description>

Current scores (Train: ${score.passed}/${score.total}):
<scores_summary>
`;
  for (const positive of [true, false]) {
    const failures = results.filter((r) =>
      r.should_trigger === positive && !r.pass
    );
    if (!failures.length) continue;
    prompt += (positive
      ? "FAILED TO TRIGGER (should have triggered but didn't):"
      : "FALSE TRIGGERS (triggered but shouldn't have):") + "\n";
    for (const r of failures) {
      prompt += '  - "' + r.query + '" (triggered ' + r.triggers + "/" +
        r.runs + " times)\n";
    }
    prompt += "\n";
  }
  if (history.length) {
    prompt +=
      "PREVIOUS ATTEMPTS (do NOT repeat these — try something structurally different):\n\n";
  }
  for (const h of history) {
    const train = (h.train_passed ?? h.passed ?? 0) + "/" +
      (h.train_total ?? h.total ?? 0);
    const test = h.test_passed != null
      ? ", test=" + h.test_passed + "/" + (h.test_total ?? "?")
      : "";
    prompt += "<attempt train=" + train + test + '>\nDescription: "' +
      h.description + '"\n';
    if (h.results) {
      prompt += "Train results:\n";
      for (const r of h.results) {
        prompt += "  [" + (r.pass ? "PASS" : "FAIL") + '] "' +
          [...r.query].slice(0, 80).join("") + '" (triggered ' + r.triggers +
          "/" + r.runs + ")\n";
      }
    }
    if (h.note) prompt += "Note: " + h.note + "\n";
    prompt += "</attempt>\n\n";
  }
  prompt += `</scores_summary>

Skill content (for context on what the skill does):
<skill_content>
${s.content}
</skill_content>

Based on the failures, write a new and improved description that is more likely to trigger correctly. When I say "based on the failures", it's a bit of a tricky line to walk because we don't want to overfit to the specific cases you're seeing. So what I DON'T want you to do is produce an ever-expanding list of specific queries that this skill should or shouldn't trigger for. Instead, try to generalize from the failures to broader categories of user intent and situations where this skill would be useful or not useful. The reason for this is twofold:

1. Avoid overfitting
2. The list might get loooong and it's injected into ALL queries and there might be a lot of skills, so we don't want to blow too much space on any given description.

Concretely, your description should not be more than about 100-200 words, even if that comes at the cost of accuracy.

Here are some tips that we've found to work well in writing these descriptions:
- The skill should be phrased in the imperative -- "Use this skill for" rather than "this skill does"
- The skill description should focus on the user's intent, what they are trying to achieve, vs. the implementation details of how the skill works.
- The description competes with other skills for Claude's attention — make it distinctive and immediately recognizable.
- If you're getting lots of failures after repeated attempts, change things up. Try different sentence structures or wordings.

I'd encourage you to be creative and mix up the style in different iterations since you'll have multiple opportunities to try different approaches and we'll just grab the highest-scoring one at the end.

Please respond with only the new description text in <new_description> tags, nothing else.`;
  const messages: Message[] = [{ role: "user", content: prompt }];
  const response = await call(model, messages);
  const parse = (s: string) =>
    (s.match(/<new_description>([\s\S]*?)<\/new_description>/)?.[1] ?? s).trim()
      .replace(/^"+|"+$/g, "");
  let next = parse(response);
  const log: Record<string, unknown> = {
    iteration: iteration ?? null,
    prompt,
    thinking: "",
    response,
    parsed_description: next,
    char_count: [...next].length,
    over_limit: [...next].length > 1024,
  };
  if (log.over_limit) {
    const shorter =
      "Rewrite this description in fewer than 1024 characters while preserving its intent. Return only <new_description>...</new_description>.";
    const r = await call(model, [...messages, {
      role: "assistant",
      content: response,
    }, { role: "user", content: shorter }]);
    next = parse(r);
    Object.assign(log, {
      rewrite_prompt: shorter,
      rewrite_thinking: "",
      rewrite_response: r,
      rewrite_description: next,
      rewrite_char_count: [...next].length,
    });
  }
  if (dir) {
    save(
      join(dir, "improve_iter_" + (iteration ?? "unknown") + ".json"),
      JSON.stringify({ ...log, final_description: next }, null, 2),
    );
  }
  return next;
}
if (import.meta.main) {
  help(
    "improve_description.ts --eval-results FILE --skill-path DIR --model MODEL [--history FILE] [--verbose]",
  );
  try {
    const { values: v } = parseArgs({
      args: Deno.args,
      options: {
        "eval-results": { type: "string" },
        "skill-path": { type: "string" },
        model: { type: "string" },
        history: { type: "string" },
        verbose: { type: "boolean" },
      },
    });
    if (!v["eval-results"] || !v["skill-path"] || !v.model) {
      fail("--eval-results, --skill-path and --model are required", 2);
    }
    const s = skill(v["skill-path"]),
      result = readJson<{ results: Result[]; description?: string }>(
        v["eval-results"],
      );
    const history = v.history ? readJson<Attempt[]>(v.history) : [];
    const previous = result.description ?? s.description;
    const next = await improve(s, previous, result.results, history, v.model);
    console.log(
      jsonText({
        description: next,
        history: [...history, {
          description: previous,
          ...summary(result.results),
          results: result.results,
        }],
      }).trimEnd(),
    );
  } catch (e) {
    fail(e);
  }
}
