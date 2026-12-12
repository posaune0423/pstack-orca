import { assert } from "./helpers.ts";
import {
  compareShare,
  type ShareExpectation,
} from "../scripts/check_shares.ts";

const repo = "https://github.com/posaune0423/pstack-orca";
const skillPath = "skills/greet/SKILL.md";
const botPath = "dev.orca.bot-sharing/bot.json";
const schedule = {
  name: "Morning",
  prompt: "Say hello.\n",
  rrule: "0 8 * * *",
};
const expected: ShareExpectation = {
  id: "example",
  name: "Example",
  purpose: "Say hello.",
  skills: ["greet"],
  connectors: ["google"],
  schedules: [schedule],
  originals: ["See https://example.org/help"],
  files: new Map([
    ["SOUL.md", `[guide](${repo}/blob/${"a".repeat(40)}/guide.md)\n`],
    ["memory/example.md", "- Be brief.\n"],
    [
      skillPath,
      "---\nname: greet\ndescription: >-\n  Say hello\n  politely.\nicon: sun\n---\n\nHello!\n",
    ],
  ]),
};

function fixture() {
  const files = new Map(expected.files);
  files.set("SOUL.md", `[guide](${repo}/blob/${"b".repeat(40)}/guide.md)\n`);
  files.set(
    skillPath,
    "---\nname: greet\ndescription: Say hello politely.\n---\n\nHello!\n",
  );
  files.set(
    botPath,
    JSON.stringify({
      schemaVersion: 1,
      name: "Example",
      purpose: "Say hello.",
      skills: [{ name: "greet" }],
      memory: [{ topic: "example" }],
      tools: [],
      connectors: [],
      eventSuggestions: [],
      schedules: [{ id: "s1", ...schedule, results: "chat" }],
    }),
  );
  return files;
}

Deno.test("a repinned portable link and Orca's folded skill description match", () => {
  assert.deepEqual(compareShare(expected, fixture()), []);
});

Deno.test("generated skill links pass while share-only URLs are flagged", () => {
  const guide = "https://code.claude.com/docs/en/plugins/create";
  const link = `\n[Plugin guide](${guide})\n`;
  const files = fixture();
  const installed = new Map(expected.files);
  installed.set(skillPath, installed.get(skillPath) + link);
  files.set(skillPath, files.get(skillPath) + link);
  const withGuide = { ...expected, files: installed };
  assert.deepEqual(compareShare(withGuide, files), []);

  files.set(skillPath, files.get(skillPath) + `\n${guide}?share-only=true\n`);
  assert.deepEqual(compareShare(withGuide, files), [
    skillPath + " URL",
    skillPath + " body",
  ]);
});

Deno.test("generated purpose and schedule links pass while share-only URLs are flagged", () => {
  const purpose = "See https://example.org/purpose";
  const guide = "https://example.org/schedule";
  const scheduled = { ...schedule, prompt: `Read [the guide](${guide}).\n` };
  const withLinks = { ...expected, purpose, schedules: [scheduled] };
  const files = fixture();
  const bot = JSON.parse(files.get(botPath)!);
  bot.purpose = purpose;
  bot.schedules[0].prompt = scheduled.prompt;
  files.set(botPath, JSON.stringify(bot));
  assert.deepEqual(compareShare(withLinks, files), []);

  bot.schedules[0].prompt += `\n${guide}?share-only=true\n`;
  files.set(botPath, JSON.stringify(bot));
  assert.deepEqual(compareShare(withLinks, files), [
    botPath + " URL",
    "bot.json schedules",
  ]);
});

Deno.test("a declared connector is optional and schedules may omit timezone or use UTC", () => {
  const files = fixture();
  const bot = JSON.parse(files.get(botPath)!);
  bot.connectors = [{ kind: "google" }];
  bot.schedules[0].timezone = "UTC";
  files.set(botPath, JSON.stringify(bot));
  assert.deepEqual(compareShare(expected, files), []);
  bot.schedules[0].timezone = "Europe/Paris";
  bot.connectors.push({ kind: "github" });
  files.set(botPath, JSON.stringify(bot));
  const diff = compareShare(expected, files);
  assert(diff.includes("bot.json schedule timezone (Morning)"));
  assert(diff.includes("bot.json connectors (github)"));
});

Deno.test("original and repository links pass while share-only URLs and home paths are flagged", () => {
  for (
    const [body, issue] of [
      ["https://example.org/help", ""],
      [repo + "/tree/main/docs", ""],
      ["https://example.org/helpful", "URL"],
      [repo + "-other/blob/main/file", "URL"],
      [repo + "/../other", "URL"],
      ["file:///Users/example/file", "home path"],
    ]
  ) {
    const files = fixture(), installed = new Map(expected.files);
    files.set("SOUL.md", body);
    if (issue === "home path") installed.set("SOUL.md", body);
    const diff = compareShare({ ...expected, files: installed }, files);
    if (issue) assert(diff.some((d) => d.includes(issue)), body);
    else assert.deepEqual(diff, ["SOUL.md"]);
  }
});

Deno.test("reports changed soul, memory, skill name, description, body and schedules", () => {
  for (
    const [path, from, to, label] of [
      ["SOUL.md", "guide.md", "other.md", "SOUL.md"],
      ["memory/example.md", "brief", "long", "memory/example.md"],
      [skillPath, "name: greet", "name: other", "name"],
      [skillPath, "politely.", "loudly.", "description"],
      [skillPath, "Hello!", "Bye!", "body"],
      [botPath, "Morning", "Evening", "schedules"],
      [botPath, "Say hello.\\n", "Say bye.\\n", "schedules"],
      [botPath, "0 8", "0 9", "schedules"],
    ]
  ) {
    const files = fixture();
    files.set(path, files.get(path)!.replace(from, to));
    assert(compareShare(expected, files).some((d) => d.includes(label)), from);
  }
});

Deno.test("checks the file inventory, declared parts and local data in metadata", () => {
  const files = fixture();
  files.delete("memory/example.md");
  files.delete(skillPath);
  files.set("memory/unselected.md", "private");
  const bot = JSON.parse(files.get(botPath)!);
  files.set(
    botPath,
    JSON.stringify({
      ...bot,
      skills: [],
      memory: [],
      tools: [{ name: "extra" }],
      connectors: [{ kind: "github" }],
      setupNote: "/home/example and https://example.org/help/private",
    }),
  );
  const differences = compareShare(expected, files).join("\n");
  for (
    const part of [
      "memory/example.md",
      skillPath,
      "memory/unselected.md",
      "bot.json skills",
      "bot.json memory",
      "bot.json tools",
      "bot.json connectors",
      "home path",
      "URL",
    ]
  ) {
    assert(differences.includes(part), part);
  }
});
