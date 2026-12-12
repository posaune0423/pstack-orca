// Tells the owner when a newer release is on GitHub.
//
// Orca itself updates a plugin installed from its community catalog when automatic plugin updates are on: it checks
// at startup and every 6 hours, and a community release becomes eligible 12 hours after that Orca first sees it. An
// update that asks for new access or comes from another repository waits for approval. The new worker then
// refreshes the installed skills (autoUpdate in skills.ts). A plugin installed straight from Git is never updated on its own, so the worker asks
// GitHub for the latest release and says how to update. The request carries nothing about the owner.
import { REPOSITORY } from "./catalog.ts";

export const PLUGIN_KEY = "posaune0423.pstack-orca";
export const RELEASES_API =
  "https://api.github.com/repos/posaune0423/pstack-orca/releases/latest";
export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

export type Update = {
  current: string;
  latest: string | null;
  url: string | null;
  available: boolean;
  checkedAt: number;
  error?: string;
};

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const VERSION = /^v?(\d+)\.(\d+)\.(\d+)$/;

// Whether release `a` is newer than version `b`. A tag that is not vX.Y.Z is never newer.
export function newer(a: string, b: string): boolean {
  const x = VERSION.exec(a), y = VERSION.exec(b);
  if (!x || !y) return false;
  for (let i = 1; i <= 3; i++) {
    if (Number(x[i]) !== Number(y[i])) return Number(x[i]) > Number(y[i]);
  }
  return false;
}

export async function checkForUpdate(
  current: string,
  get: Fetch = fetch,
  now: () => number = Date.now,
): Promise<Update> {
  const none = { current, latest: null, url: null, available: false };
  try {
    const response = await get(RELEASES_API, {
      headers: {
        accept: "application/vnd.github+json",
        "user-agent": "pstack-orca",
      },
      signal: AbortSignal.timeout(15_000),
    });
    // 404: nothing released yet.
    if (!response.ok) {
      await response.body?.cancel();
      return {
        ...none,
        checkedAt: now(),
        ...(response.status === 404
          ? {}
          : { error: `GitHub answered ${response.status}` }),
      };
    }
    const tag = String((await response.json())?.tag_name ?? "");
    const match = VERSION.exec(tag);
    if (!match) return { ...none, checkedAt: now() };
    const latest = match.slice(1).join(".");
    return {
      current,
      latest,
      url: `${REPOSITORY}/releases/tag/v${latest}`,
      available: newer(latest, current),
      checkedAt: now(),
    };
  } catch (error) {
    return { ...none, checkedAt: now(), error: (error as Error).message };
  }
}

// One line for the log and the status bar's tooltip, or null when there is nothing to do.
export function updateNotice(update: Update): string | null {
  if (!update.available) return null;
  return `pstack-orca ${update.latest} is out (this is ${update.current}). Orca installs it on its own when the plugin came from its community catalog; otherwise run "orca plugin update ${PLUGIN_KEY}".`;
}
