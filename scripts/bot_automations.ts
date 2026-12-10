import { dirname, exists, join, ROOT, template } from "./package.ts";
export function shell(cmd: string[]) {
  return cmd.map((s) =>
    /^[\w@%+=:,./-]+$/.test(s) ? s : "'" + s.replaceAll("'", "'\"'\"'") + "'"
  ).join(" ");
}
export function run(cmd: string[]) {
  const r = new Deno.Command(cmd[0], {
    args: cmd.slice(1),
    stdout: "piped",
    stderr: "piped",
  }).outputSync();
  if (!r.success) {
    throw Error(
      cmd[0] + " exited " + r.code + ": " + new TextDecoder().decode(r.stderr),
    );
  }
  return JSON.parse(new TextDecoder().decode(r.stdout));
}
export function automations(
  id: string,
  bot: string,
  timezone: string | undefined,
  pairs: string[],
  apply: boolean,
  receipt?: string,
  exec = run,
) {
  const t = template(id), choices = new Map<string, [string, string]>();
  for (const pair of pairs) {
    const m = pair.match(/^([^=]*)=(trigger|on):([\s\S]+)$/);
    if (!m || !m[3].trim()) {
      throw Error(
        "--choose takes '<automation name>=trigger:<cron>' or '<automation name>=on:<source>.<event> ...', not '" +
          pair + "'",
      );
    }
    const n = m[1].trim();
    if (choices.has(n)) throw Error("--choose names '" + n + "' twice");
    choices.set(n, [m[2], m[3].trim()]);
  }
  for (const n of choices.keys()) {
    if (!t.automations.some((a) => a.name === n && a.ownerChooses != null)) {
      throw Error(
        "--choose names an automation this template does not leave to the owner: " +
          n,
      );
    }
  }
  const commands: string[][] = [],
    needsChoice = [],
    sources = new Set<string>(),
    alreadyRegistered: string[] = [];
  for (const a of t.automations) {
    const start = choices.get(a.name) ??
      (a.trigger != null
        ? ["trigger", a.trigger]
        : a.on != null
        ? ["on", a.on]
        : null);
    if (!start) {
      needsChoice.push({
        name: a.name,
        ownerChooses: a.ownerChooses,
        suggest: a.suggest ?? [],
      });
      continue;
    }
    const [kind, value] = start,
      c = ["orca", "automations", "create", "--bot", bot, "--name", a.name];
    if (kind === "trigger") {
      if (!timezone) {
        throw Error(
          "Automation '" + a.name +
            "' runs on a schedule. Provide an explicit IANA timezone with --timezone",
        );
      }
      new Intl.DateTimeFormat("en", { timeZone: timezone });
      c.push("--trigger", value, "--timezone", timezone);
    } else {
      const placeholder = a.suggest?.join(" ").match(/<[^<>\s]+>/g)?.find((s) =>
        value.includes(s)
      );
      if (placeholder) {
        throw Error(
          "Automation '" + a.name + "': replace " + placeholder + " in '" +
            value + "' with a real place",
        );
      }
      const source = value.split(".")[0];
      sources.add(source);
      c.push("--on", value);
      if (
        a.resultsTo &&
        (a.resultsTo !== "thread" ||
          ["slack", "github", "linear"].includes(source))
      ) c.push("--results-to", a.resultsTo);
    }
    commands.push([
      ...c,
      "--prompt",
      Deno.readTextFileSync(join(ROOT, "bots", id, a.prompt)),
      "--disabled",
      "--json",
    ]);
  }
  const connectorCheck = sources.size
    ? ["orca", "automations", "trigger-options", "--bot", bot, "--json"]
    : null;
  if (apply) {
    if (!receipt) {
      throw Error(
        "--apply needs --receipt to record automation IDs and prevent duplicates",
      );
    }
    if (exists(receipt)) {
      try {
        for (
          const l of Deno.readTextFileSync(receipt).split("\n").filter((l) =>
            l.trim()
          )
        ) {
          const r = JSON.parse(l);
          if (typeof r.name !== "string") throw Error();
          alreadyRegistered.push(r.name);
        }
      } catch {
        throw Error(
          "Receipt " + receipt +
            " has a line that is not an automation record. Fix or move the file; nothing was created.",
        );
      }
    }
    const todo = commands.filter((c) =>
      !alreadyRegistered.includes(c[c.indexOf("--name") + 1])
    );
    if (connectorCheck && todo.some((c) => c.includes("--on"))) {
      const options = exec(connectorCheck).result;
      for (const c of todo.filter((c) => c.includes("--on"))) {
        const [source, event] = c[c.indexOf("--on") + 1].split(/\s/)[0].split(
          /\.(.*)/,
        );
        if (!options.events?.[source]?.includes(event)) {
          throw Error(
            "Orca has no event " + source + "." + event + ". Run: " +
              shell(connectorCheck.slice(0, -1)),
          );
        }
        if (!options.connected?.includes(source)) {
          throw Error(
            "The bot has no " + source +
              " connector yet. From the bot's chat run `orca bot connectors --offer " +
              (["gmail", "calendar"].includes(source) ? "google" : source) +
              "`, let the owner connect it, then run this again.",
          );
        }
      }
    }
    Deno.mkdirSync(dirname(receipt), { recursive: true });
    Deno.writeTextFileSync(receipt, "", { append: true });
    for (const c of todo) {
      Deno.writeTextFileSync(
        receipt,
        JSON.stringify({
          name: c[c.indexOf("--name") + 1],
          response: exec(c),
        }) + "\n",
        { append: true },
      );
    }
  }
  return {
    dryRun: !apply,
    commands,
    needsChoice,
    connectorCheck,
    alreadyRegistered,
  };
}
