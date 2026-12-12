// The plugin's worker. Orca strips the types when it loads this file, so it needs no build step.
import {
  autoUpdate,
  describe,
  install,
  type Options,
  status,
  summarize,
  uninstall,
} from "./skills.ts";
import { bots, describeBots } from "./bots.ts";
import {
  LOGO,
  palettes,
  REPOSITORY,
  skills,
  sources,
  START,
  subagents,
} from "./catalog.ts";

// The part of Orca's worker API this plugin uses (`orca/worker` in `orca plugin types`).
type Worker = {
  commands: { register(id: string, run: (input: unknown) => unknown): unknown };
  panels: { handle(name: string, run: (input: unknown) => unknown): unknown };
  log(message: string): void;
};

function options(input: unknown): Options {
  const value = (input ?? {}) as { dryRun?: unknown; skills?: unknown };
  return {
    dryRun: value.dryRun === true,
    skills: Array.isArray(value.skills) ? value.skills.map(String) : undefined,
  };
}

// Everything the panel draws, in one answer. The catalog is read from the plugin's own files.
export const panelState = (home?: string) => ({
  status: status({ home }),
  bots: bots(),
  skills: skills(),
  subagents: subagents(),
  logo: LOGO,
  start: START,
  repository: REPOSITORY,
  sources: sources(),
  avatars: palettes(),
});

export default function activate(orca: Worker) {
  orca.commands.register(
    "pstack-orca.install",
    (input) => summarize(install(options(input))),
  );
  orca.commands.register("pstack-orca.status", () => describe(status()));
  orca.commands.register(
    "pstack-orca.uninstall",
    (input) => summarize(uninstall(options(input))),
  );
  orca.commands.register("pstack-orca.bots", () => describeBots(bots()));

  // The panel's requests. Each action answers with its summary and the state the panel shows next.
  orca.panels.handle("state", () => panelState());
  orca.panels.handle("install", (input) => ({
    summary: summarize(install(options(input))),
    ...panelState(),
  }));
  orca.panels.handle("uninstall", (input) => ({
    summary: summarize(uninstall(options(input))),
    ...panelState(),
  }));

  // Why after registering, and caught: a failed update must leave the commands so the owner can rerun install.
  try {
    const result = autoUpdate();
    if (result) orca.log(`Updated the installed skills.\n${summarize(result)}`);
  } catch (error) {
    orca.log(
      `Could not update the installed skills: ${
        (error as Error).message
      }\nRun "pstack-orca: Install or update skills".`,
    );
  }
}
