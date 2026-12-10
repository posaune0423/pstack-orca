import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const read = (path: string) => Deno.readTextFile(new URL(path, root));
const json = async (path: string) => JSON.parse(await read(path));

Deno.test("every published persona, memory, skill, app and wake reaches its bot", async () => {
  const rules = (await json("scripts/host-terms.json")).botTerms ?? [];
  const port = (text: string): string =>
    rules.reduce(
      (value: string, rule: { find: string; replace: string }) =>
        value.replaceAll(rule.find, rule.replace),
      text,
    );
  for (const row of await json("vendor/grok-bots.lock.json")) {
    if (row.unavailable) continue;
    const bot = await json(`vendor/grok-bots/${row.name}.json`);
    const home = `bots/${row.name}`;
    const template = await json(`${home}/template.json`);
    assert.equal(
      (await read(`${home}/SOUL.md`)).trimEnd(),
      port(bot.profile.description).trimEnd(),
      row.name,
    );
    const facts = (await read(`${home}/MEMORY.md`)).split("\n").filter((line) =>
      line.startsWith("- ")
    ).map((line) => line.slice(2));
    assert.deepEqual(
      facts,
      bot.memory.map((fact: { content: string }) => port(fact.content)),
    );
    assert.deepEqual(
      template.memory,
      bot.memory.map((fact: { content: string }) => ({
        ...fact,
        content: port(fact.content),
      })),
    );
    assert.deepEqual(template.plugins, bot.plugins);
    assert.equal(template.skills.length, bot.skills.length);
    for (const [i, name] of template.skills.entries()) {
      const content = await read(`${home}/skills/${name}/SKILL.md`);
      assert.equal(content, port(bot.skills[i].content));
      assert.doesNotMatch(
        content.split("\n---\n", 1)[0],
        /disable-model-invocation:/,
      );
    }
    assert.equal(template.automations.length, bot.routines.length);
    for (const [i, automation] of template.automations.entries()) {
      const routine = bot.routines[i];
      assert.equal(automation.name, routine.name);
      assert.equal(
        await read(`${home}/${automation.prompt}`),
        port(routine.content),
      );
      const wake = routine.content.split("Fires on:\n- ")[1].split("\n")[0];
      assert.equal(
        automation.trigger
          ? "cron `" + automation.trigger + "`"
          : automation.on,
        wake === "webhook" ? "webhook.call" : wake,
      );
    }
  }
});
