import {
  automation,
  basename,
  dirname,
  encode,
  type Files,
  join,
  jsonText,
  loadSources,
  metadata,
  originalLink,
  recipes,
  relative,
  ROOT,
  skillHead,
} from "./package.ts";
export function outputs(root = ROOT) {
  const result: Files = {},
    { bots } = recipes(),
    upstream = loadSources(root)[0].entry;
  const automated = new Set(
    bots.flatMap((b) => b.automations.map((a) => a.skill)),
  );
  function add(name: string, body: string) {
    const path = join("skills", name, "SKILL.md");
    if (result[path]) throw Error("Duplicate bot skill: " + name);
    result[path] = encode(body);
  }
  for (const b of bots) {
    const dir = join("bots", b.id);
    if (result[join(dir, "template.json")]) {
      throw Error("Duplicate bot: " + b.id);
    }
    const uses = new Map([
      ...b.skills.map((s) => [s.name, s.description] as const),
      ...(b.upstreamSkills ?? []).map((s) => [s.name, s.use] as const),
    ]);
    const automations = b.automations.map((a) => {
      const prompt = "automations/" + a.id + ".md";
      result[join(dir, prompt)] = encode(
        "Follow `skills/" + a.skill +
          "/SKILL.md` within the owner's recorded scope. Do not enable other automations or send messages beyond that scope. Report blocked access. Stay quiet when there is no actionable result.\n",
      );
      return automation({ ...a, prompt }, dir);
    });
    const source = {
      url: b.sourcePath
        ? [
          upstream.repository,
          "tree",
          upstream.commit,
          upstream.subdirectory,
          b.sourcePath,
        ].join("/")
        : b.sourceUrl,
      creator: "Lauren Tan (poteto)",
      attribution: b.attribution,
    };
    result[join(dir, "template.json")] = encode(
      jsonText({
        name: b.name,
        purpose: b.purpose,
        source,
        includePstack: b.includePstack ?? false,
        skills: [...uses.keys()],
        automations,
      }),
    );
    const lines = [
      "# " + b.name,
      "",
      b.purpose,
      "",
      "## How I work",
      "",
      ...b.howIWork.map((s) => "- " + s),
      "- I follow the owner's language and authorized scope.",
      "- Before acting, I read the skill file for the job. Paths are relative to this bot's folder.",
      "",
      "| Skill file | Use it for |",
      "| --- | --- |",
      ...Array.from(
        uses,
        ([k, v]) => "| `skills/" + k + "/SKILL.md` | " + v + " |",
      ),
    ];
    if (b.includePstack) {
      lines.push(
        "",
        "For code work, read `<pstack>/skills/poteto-mode/SKILL.md` and follow it. When it sends the task at hand to another pstack skill, read that skill from `<pstack>/skills/<name>/SKILL.md`.",
      );
    }
    lines.push(
      "",
      "## Never",
      "",
      ...b.never.map((s) => "- " + s),
      "- Turn on a scheduled or event automation the owner has not enabled.",
      "",
    );
    result[join(dir, "SOUL.md")] = encode(lines.join("\n"));
    result[join(dir, "MEMORY.md")] = encode(
      "# Memory\n\n- Scope, destinations and timezone must be chosen by the owner.\n",
    );

    for (const s of b.skills) {
      add(
        s.name,
        skillHead(
          s.name,
          s.description + " Use when the " + b.id +
            " bot is given this task, or when an automation prompt names this skill.",
        ) + "# " + s.name + "\n\n" + s.steps.map((v, i) =>
          (i + 1) + ". " + v
        ).join("\n") +
          "\n\nPreserve explicit anti-jobs and user authorization. Report only verified results.\n",
      );
    }
    for (const s of b.upstreamSkills ?? []) {
      add(
        s.name,
        skillHead(
          s.name,
          metadata(
            Deno.readTextFileSync(join(root, s.original)),
            "description",
            "Run Benny " + basename(dirname(s.original)),
          ),
          !automated.has(s.name),
        ) + "Read [Benny on Orca](../../docs/benny-orca.md), then the " +
          originalLink(relative(join("skills", s.name), s.original)) +
          ". Keep the original reproduction, thread-routing and draft-fix policy.\n",
      );
    }
  }
  return result;
}
