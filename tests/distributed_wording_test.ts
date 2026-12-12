import { assert } from "./helpers.ts";
import { files, join, relative, ROOT } from "../scripts/package.ts";

// Source URLs identify archived recipes. The watcher literals identify the
// author and review-pass ID on comments already posted to GitHub.
const provenance: Record<string, (string | RegExp)[]> = {
  "bots/benny/template.json": [
    /^ {4}"url": "https:\/\/github\.com\/cursor\/plugins\/tree\/[0-9a-f]{40}\/pstack\/automations\/benny",$/,
  ],
  "bots/dr-eggbot/template.json": [
    '    "url": "https://grok.com/marketplace/bots/dr-eggbot-v2",',
  ],
  "bots/engineering-lead/template.json": [
    '    "url": "https://grok.com/marketplace/bots/engineering-lead",',
  ],
  "bots/tinkabot/template.json": [
    '    "url": "https://grok.com/marketplace/bots/tinkabot",',
  ],
  "skills/poteto-mode/scripts/watch-pr/github.ts": [
    '    (author === "cursor" &&',
    '        "cursor_automation_id",',
    String.raw`    /CURSOR_AUTOMATION_ID:\s*([a-zA-Z0-9_.:-]+)/,`,
  ],
  "skills/poteto-mode/scripts/watch-pr/github.test.ts": [
    '                      body: "CURSOR_AUTOMATION_ID: run-2 severity high",',
    '                      author: { login: "cursor" },',
  ],
};

Deno.test("distributed skills, bots and agents use Orca and its supported hosts", () => {
  const legacy =
    /(?<![a-z0-9])(?:grok(?:bot)?\d*|cursor|create[-_ ]?agent|cloud[-_ ]?agents?)(?![a-z0-9])/i;
  const findings: string[] = [];
  for (const dir of ["skills", "bots", "agents"]) {
    for (const file of files(join(ROOT, dir))) {
      const path = relative(ROOT, file);
      if (legacy.test(path)) findings.push(path);
      const allowed = provenance[path] ?? [];
      for (
        const [index, line] of Deno.readTextFileSync(file).split("\n").entries()
      ) {
        if (
          legacy.test(line) &&
          !allowed.some((span) =>
            typeof span === "string" ? span === line : span.test(line)
          )
        ) findings.push(`${path}:${index + 1}: ${line.trim()}`);
      }
    }
  }
  assert.equal(findings.join("\n"), "");
});
