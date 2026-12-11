import {
  basename,
  decode,
  dirname,
  encode,
  entries,
  type Files,
  FLAG,
  join,
  loadSources,
  metadata,
  pathOrder,
  recipes,
  relative,
  ROOT,
  SOURCE,
  splitFront,
  type Template,
} from "./package.ts";
const groups = [{
  "key": "pstack",
  "label": { "en": "pstack workflows", "ja": "pstack のワークフロー" },
  "source": { "en": "pstack", "ja": "pstack" },
  "examples": ["poteto-mode", "arena", "interrogate", "swarm"],
}, {
  "key": "principle",
  "label": { "en": "pstack principles", "ja": "pstack の原則" },
  "source": { "en": "pstack", "ja": "pstack" },
  "examples": [
    "principle-subtract-before-you-add",
    "principle-test-behavior-not-implementation",
  ],
}, {
  "key": "benny",
  "label": { "en": "Benny's workflows", "ja": "Benny のワークフロー" },
  "source": { "en": "pstack (Benny)", "ja": "pstack（Benny）" },
  "examples": [],
}, {
  "key": "how",
  "label": { "en": "How, standalone", "ja": "How（単独版）" },
  "source": { "en": "how", "ja": "how" },
  "examples": [],
}, {
  "key": "brainmaxxing",
  "label": { "en": "Brainmaxxing", "ja": "Brainmaxxing" },
  "source": { "en": "brainmaxxing", "ja": "brainmaxxing" },
  "examples": ["brainmaxxing-reflect", "brainmaxxing-meditate"],
}, {
  "key": "noodle",
  "label": { "en": "Noodle", "ja": "Noodle" },
  "source": { "en": "noodle", "ja": "noodle" },
  "examples": ["noodle-plan", "noodle-review"],
}, {
  "key": "orca",
  "label": { "en": "Bot design and upkeep", "ja": "bot の設計と点検" },
  "source": { "en": "written for Orca", "ja": "Orca 用" },
  "examples": [],
}, {
  "key": "bot",
  "label": {
    "en": "Skills of the bot templates",
    "ja": "bot テンプレートの skill",
  },
  "source": {
    "en": "Published bot recipes and Benny",
    "ja": "公開 bot 原本と Benny",
  },
  "examples": ["samwise-garden", "engineering-lead-decompose"],
}] as const;
const locales = {
  "en": {
    "contents": ["What", "Count", "Where"],
    "skills-row": "Skills",
    "bots-row": "Bot templates",
    "automations-row": "Automations the templates declare",
    "agents-row": "Subagent definitions",
    "sources-row": "Upstream sources, pinned",
    "skills": ["Group", "Skills", "Started by", "Source", "For example"],
    "total": "Total",
    "person": "a person, with `/name`",
    "own": "a bot or the model, on its own",
    "mixed": "{flagged} by a person with `/name`, {own} by a bot or the model",
    "bots": [
      "Bot",
      "Install",
      "What it does",
      "Skills it gets",
      "Automations",
      "Based on",
    ],
    "copy-bot": "Copy in Orca",
    "link-coming": "Link coming",
    "plus-pstack": "; names pstack's `poteto-mode` for code work",
    "listing": "public listing",
    "upstream-source": "upstream sources",
    "automations": ["Automation", "Bot", "Started by", "Registered as"],
    "schedule": "schedule `{value}`",
    "event": "event `{value}`",
    "choice": "what the owner chooses, such as {examples}",
    "disabled": "disabled",
    "upstream": [
      "Source",
      "Repository",
      "Pinned commit",
      "Files",
      "License",
      "Kept in",
    ],
    "all-skills": ["Skill", "Group", "Started by", "What it is for"],
    "short-person": "`/name`",
    "short-own": "on its own",
    "none": "none",
    "join": ", ",
    "or": " or ",
  },
  "ja": {
    "contents": ["種類", "数", "場所"],
    "skills-row": "skill",
    "bots-row": "bot テンプレート",
    "automations-row": "テンプレートが定義する automation",
    "agents-row": "サブエージェント定義",
    "sources-row": "固定している上流",
    "skills": ["分類", "数", "呼ばれ方", "出典", "例"],
    "total": "合計",
    "person": "人が `/名前` で呼ぶ",
    "own": "bot やモデルが自分で使う",
    "mixed":
      "{flagged} 個は人が `/名前` で呼ぶ、{own} 個は bot やモデルが自分で使う",
    "bots": [
      "Bot",
      "導入",
      "何をする",
      "入る skill",
      "Automation",
      "もとにしたもの",
    ],
    "copy-bot": "Orca でコピー",
    "link-coming": "公開予定",
    "plus-pstack": "。コード作業には pstack の `poteto-mode` を使う",
    "listing": "公開ページ",
    "upstream-source": "上流のソース",
    "automations": ["Automation", "Bot", "起動", "登録時の状態"],
    "schedule": "スケジュール `{value}`",
    "event": "イベント `{value}`",
    "choice": "オーナーが選ぶ（例: {examples}）",
    "disabled": "停止中",
    "upstream": [
      "上流",
      "リポジトリ",
      "固定しているコミット",
      "ファイル数",
      "ライセンス",
      "置き場所",
    ],
    "none": "なし",
    "join": "、",
    "or": "、",
  },
} as const;
type Lang = keyof typeof locales;
function tables(
  outputs: Files,
  collections: Record<string, string>,
  lang: Lang,
  document: string,
) {
  const t = locales[lang],
    upstream = new Set(entries(join(SOURCE, "skills"))),
    r = recipes();
  const paths = Object.keys(outputs).sort(pathOrder);
  const bots = paths.filter((p) => /^bots\/[^/]+\/template\.json$/.test(p)).map(
    (p) => ({
      id: basename(dirname(p)),
      ...JSON.parse(decode(outputs[p])) as Template,
    }),
  );
  for (const id of Object.keys(r.shareLinks)) {
    if (!outputs[`bots/${id}/template.json`]) {
      throw Error("Share link has no matching bot template: " + id);
    }
  }
  const wrapped = new Set(
      r.bots.flatMap((b) => (b.upstreamSkills ?? []).map((s) => s.name)),
    ),
    botSkills = new Set(bots.flatMap((b) => b.skills));
  const group = (n: string) =>
    upstream.has(n)
      ? n.startsWith("principle-") ? "principle" : "pstack"
      : wrapped.has(n)
      ? "benny"
      : botSkills.has(n)
      ? "bot"
      : collections[n] ?? "orca";
  const skills = paths.filter((p) => /^skills\/[^/]+\/SKILL\.md$/.test(p)).map(
    (p) => {
      const n = basename(dirname(p)), text = decode(outputs[p]);
      return {
        n,
        g: group(n),
        desc: metadata(text, "description", ""),
        flag: splitFront(text)[0]?.includes(FLAG),
      };
    },
  );
  const link = (path: string) =>
    relative(dirname(document), path) + (path.endsWith("/") ? "/" : "");
  const code = (names: string[]) =>
    names.length ? names.map((s) => "`" + s + "`").join(t.join) : t.none;
  const table = (header: readonly string[], rows: (string | number)[][]) =>
    [header, header.map(() => "---"), ...rows].map((row) =>
      "| " + row.map((c) =>
        String(c).replaceAll("\n", " ").replaceAll("|", "\\|")
      ).join(" | ") + " |"
    ).join("\n") + "\n";
  const src = loadSources(),
    dir = (s: string) => "[`" + s + "/`](" + link(s + "/") + ")";
  return {
    contents: () =>
      table(t.contents, [[t["skills-row"], skills.length, dir("skills")], [
        t["bots-row"],
        bots.length,
        dir("bots"),
      ], [
        t["automations-row"],
        bots.reduce((n, b) => n + b.automations.length, 0),
        "`bots/<id>/automations/`",
      ], [
        t["agents-row"],
        paths.filter((p) => p.startsWith("agents/")).length,
        dir("agents"),
      ], [t["sources-row"], src.length, dir("vendor")]]),
    skills: () =>
      table(t.skills, [
        ...groups.map(({ key, label, source, examples }) => {
          const members = skills.filter((s) => s.g === key),
            names = members.map((s) => s.n),
            flag = members.filter((s) => s.flag).length;
          for (const n of examples) {
            if (!names.includes(n)) {
              throw Error("Missing example in " + key + ": " + n);
            }
          }
          const shown = [...new Set([...examples, ...names])];
          return [
            label[lang],
            members.length,
            flag === members.length
              ? t.person
              : !flag
              ? t.own
              : t.mixed.replace("{flagged}", String(flag)).replace(
                "{own}",
                String(members.length - flag),
              ),
            source[lang],
            code(shown.slice(0, 2)) + (shown.length > 2 ? " …" : ""),
          ];
        }),
        ["**" + t.total + "**", "**" + skills.length + "**", "", "", ""],
      ]),
    bots: () =>
      table(
        t.bots,
        bots.map((b) => {
          if (lang === "ja" && !r.purposeJa[b.id]) {
            throw Error(
              "scripts/lauren-bots.json has no purposeJa for: " + b.id,
            );
          }
          const shareLink = r.shareLinks[b.id];
          return [
            "[" + b.name + "](" + link("bots/" + b.id + "/") + ")",
            shareLink ? `[${t["copy-bot"]}](${shareLink})` : t["link-coming"],
            lang === "ja" ? r.purposeJa[b.id] : b.purpose,
            code(b.skills) + (b.includePstack ? t["plus-pstack"] : ""),
            b.automations.map((a) => a.name).join(t.join) || t.none,
            b.id in r.ports
              ? "[" + t["upstream-source"] + "](" +
                link("vendor/grok-bots/" + b.id + ".json") + ")"
              : "[" + t[
                new URL(b.source.url).host === "github.com"
                  ? "upstream-source"
                  : "listing"
              ] + "](" + b.source.url + ")",
          ];
        }),
      ),
    automations: () =>
      table(
        t.automations,
        bots.flatMap((b) =>
          b.automations.map((a) => [
            a.name,
            b.name,
            a.trigger
              ? t.schedule.replace("{value}", a.trigger)
              : a.on
              ? t.event.replace("{value}", a.on)
              : t.choice.replace(
                "{examples}",
                (a.suggest ?? []).map((s) => "`" + s + "`").join(t.or),
              ),
            t.disabled,
          ])
        ),
      ),
    upstream: () =>
      table(
        t.upstream,
        src.map((
          { name, entry: e, folder },
        ) => [
          e.version ? "pstack " + e.version : name,
          "[" + new URL(e.repository).pathname.replace(/^\/+|\/+$/g, "") +
          "](" + e.repository + ")" +
          (e.subdirectory ? t.join + "`" + e.subdirectory + "/`" : ""),
          "[`" + e.commit.slice(0, 7) + "`](" + e.repository + "/commit/" +
          e.commit + ")",
          e.files.length,
          e.license,
          dir(folder),
        ]),
      ),
    "all-skills": () =>
      table(
        locales.en["all-skills"],
        [
          ...skills.map((s) => ({ ...s, path: "skills/" + s.n + "/SKILL.md" })),
          ...paths.filter((p) =>
            /^bots\/[^/]+\/skills\/[^/]+\/SKILL\.md$/.test(p)
          ).map((path) => {
            const [, bot, , name] = path.split("/"),
              text = decode(outputs[path]);
            return {
              n: bot + "/" + name,
              path,
              g: "bot",
              flag: splitFront(text)[0]?.includes(FLAG),
              desc: metadata(text, "description", ""),
            };
          }),
        ].map((s) => {
          const g = groups.find((g) => s.g === g.key);
          if (!g) throw Error("Unknown group " + s.g);
          return [
            "[`" + s.n + "`](" + link(s.path) + ")",
            g.label[lang],
            locales.en[s.flag ? "short-person" : "short-own"],
            s.desc.trim().replace(/\s+/g, " "),
          ];
        }),
      ),
  };
}
export function documents(outputs: Files, collections: Record<string, string>) {
  const result: Files = {};
  for (const doc of ["README.md", "docs/README.ja.md", "docs/INVENTORY.md"]) {
    const inventory = doc.endsWith("INVENTORY.md"),
      required = inventory
        ? ["all-skills"]
        : ["contents", "skills", "bots", "automations", "upstream"],
      seen: string[] = [];
    const made = tables(
      outputs,
      collections,
      doc.includes(".ja.") ? "ja" : "en",
      doc,
    );
    const next = Deno.readTextFileSync(join(ROOT, doc)).replace(
      /(<!-- generated:([a-z-]+) -->\n)[\s\S]*?(<!-- \/generated:\2 -->)/g,
      (_, head, key: string, tail) => {
        seen.push(key);
        return head + "\n" + made[key as keyof typeof made]?.() + "\n" + tail;
      },
    );
    if (seen.sort().join() !== required.sort().join()) {
      throw Error(
        doc + " must hold one marked table each for " + required.join(", "),
      );
    }
    result[doc] = encode(next);
  }
  return result;
}
