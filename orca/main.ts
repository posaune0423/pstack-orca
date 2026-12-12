// The plugin's worker. Orca strips the types when it loads this file, so it needs no build step.
import {
  autoUpdate,
  describe,
  install,
  type Options,
  packageVersion,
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
import {
  CHECK_EVERY_MS,
  checkForUpdate,
  type Update,
  updateNotice,
} from "./updates.ts";

// The part of Orca's worker API this plugin uses (`orca/worker` in `orca plugin types`).
type Worker = {
  commands: { register(id: string, run: (input: unknown) => unknown): unknown };
  panels: {
    handle(name: string, run: (input: unknown) => unknown): unknown;
    post(event: string, payload?: unknown): void;
  };
  host: {
    call(method: string, params?: unknown): Promise<unknown>;
    has(method: string): boolean;
  };
  log(message: string): void;
};

// The newest release GitHub reported, once the worker has asked.
let update: Update | null = null;
let timer: ReturnType<typeof setInterval> | undefined;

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
  update,
});

// Asks GitHub for the latest release, then shows the result in the status bar and in open panels.
async function refreshUpdate(orca: Worker) {
  update = await checkForUpdate(packageVersion());
  const notice = updateNotice(update);
  if (update.error) {
    orca.log(`Could not check for a new release: ${update.error}`);
  }
  if (notice) orca.log(notice);
  if (orca.host.has("statusBar.update")) {
    await orca.host.call(
      "statusBar.update",
      notice
        ? {
          id: "pstack-orca",
          text: `pstack ${update.latest}`,
          icon: "download",
          tone: "accent",
          tooltip: notice,
        }
        : {
          id: "pstack-orca",
          text: "pstack",
          tooltip: "pstack-orca: Show installed skills",
        },
    ).catch(() => {});
  }
  orca.panels.post("update", update);
}

export default function activate(orca: Worker) {
  orca.commands.register(
    "pstack-orca.install",
    (input) => summarize(install(options(input))),
  );
  orca.commands.register(
    "pstack-orca.status",
    () =>
      [describe(status()), update && updateNotice(update)].filter(Boolean)
        .join("\n"),
  );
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

  // The status bar item keeps the worker running, so it can look again later.
  const check = () =>
    refreshUpdate(orca).catch((error) =>
      orca.log(`Could not check for a new release: ${(error as Error).message}`)
    );
  void check();
  timer = setInterval(check, CHECK_EVERY_MS);
  (timer as { unref?: () => void }).unref?.();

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

export function deactivate() {
  clearInterval(timer);
}
