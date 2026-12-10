import { strict as assert } from "node:assert";
import { join } from "node:path";
import { outputs } from "../scripts/published_bots.ts";
import lock from "../vendor/grok-bots.lock.json" with { type: "json" };

Deno.test("published output matches the distributed files and preserves distinct source workflows", async () => {
  const files = await outputs();
  for (const [path, expected] of Object.entries(files)) {
    let distributed = await Deno.readTextFile(path);
    if (path.startsWith("skills/")) {
      distributed = distributed.replace(
        /Before following this file, read \[the runtime adapter\].*?\n\n/,
        "",
      );
    }
    assert.equal(distributed, expected, path);
  }
  assert.match(
    files["skills/samwise-garden/SKILL.md"],
    /only after the owner has said yes/,
  );
  assert.match(
    files["skills/engineering-lead-onboard/SKILL.md"],
    /every 30 minutes on weekdays/,
  );
  assert.match(
    files["skills/loom-webhook-ui/SKILL.md"],
    /automation card in Orca/,
  );
  assert.match(files["skills/publish-plugin/SKILL.md"], /cursor\.directory/);
  for (const action of ["ping", "gather", "draft", "refresh"]) {
    assert(files["bots/loom/automations/loom-inbox.md"].includes(action));
  }
  assert.match(
    files["skills/samwise-getting-started/SKILL.md"],
    /weekly offer/,
  );
});

Deno.test("installer and automation plans work for every published recipe in fresh homes", async () => {
  function cli(...args: string[]) {
    const run = new Deno.Command("python3", {
      args: ["scripts/pstack.py", ...args],
    }).outputSync();
    assert.equal(run.code, 0, new TextDecoder().decode(run.stderr));
    return JSON.parse(new TextDecoder().decode(run.stdout));
  }
  const temp = await Deno.makeTempDir();
  try {
    for (const { name } of lock) {
      const source = JSON.parse(
        await Deno.readTextFile(`vendor/grok-bots/${name}.json`),
      );
      const template = JSON.parse(
        await Deno.readTextFile(`bots/${name}/template.json`),
      );
      const home = join(temp, name);
      await Deno.mkdir(home);
      await Deno.writeTextFile(join(home, "bot.json"), "{}");
      const install = cli(
        "install-bot",
        "--template",
        name,
        "--bot-home",
        home,
        "--apply",
      );
      assert.equal(install.memoryLinesAdded, source.memory.length, name);
      assert.equal(
        cli("install-bot", "--template", name, "--bot-home", home, "--apply")
          .memoryLinesAdded,
        0,
        name,
      );
      const soul = await Deno.readTextFile(join(home, "SOUL.md"));
      for (const skill of template.skills) {
        assert(soul.includes(`skills/${skill}/SKILL.md`), name);
        assert(
          (await Deno.stat(join(home, "skills", skill, "SKILL.md"))).isFile,
        );
      }
      const plan = cli(
        "automations",
        "--template",
        name,
        "--bot",
        name,
        "--timezone",
        "Asia/Tokyo",
      );
      assert.equal(plan.commands.length, source.routines.length, name);
      for (const [i, cmd] of plan.commands.entries()) {
        assert(cmd.includes("--disabled"), name);
        const wake =
          source.routines[i].content.split("Fires on:\n- ")[1].split("\n")[0];
        if (wake === "webhook") {
          assert.equal(cmd[cmd.indexOf("--on") + 1], "webhook.call");
        } else {assert.equal(
            cmd[cmd.indexOf("--trigger") + 1],
            wake.split("`")[1],
          );}
      }
    }
  } finally {
    await Deno.remove(temp, { recursive: true });
  }
});
