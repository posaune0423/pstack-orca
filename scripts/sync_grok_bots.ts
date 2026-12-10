import { createHash } from "node:crypto";
import {
  decode,
  dirname,
  exists,
  fail,
  join,
  jsonText,
  readJson,
  ROOT,
  SLUG,
} from "./package.ts";
export interface Source {
  name: string;
  shareId?: string;
  slug?: string;
}
export interface Entry extends Source {
  sourceMethod?: string;
  activeVersion?: number;
  creator?: { name?: string; x?: string };
  storageKey?: string;
  sha256?: string;
  fetchedAt?: string;
  unavailable?: string;
}
export const sha256 = (b: Uint8Array) =>
  createHash("sha256").update(b).digest("hex");
type Download = (
  s: Source,
  token?: string,
) => Promise<[Entry, Uint8Array | null]>;
export async function download(
  source: Source,
  token?: string,
  request = fetch,
): Promise<[Entry, Uint8Array | null]> {
  const market = source.slug !== undefined,
    key = market ? "slug" : "shareId",
    method = market
      ? "GetPublicGrokBotMarketplaceListing"
      : "GetGrokBotTemplateImportDetails",
    entry: Entry = { ...source, sourceMethod: method };
  if (!market && !token) {
    return [{ ...entry, unavailable: "Cursor login unavailable" }, null];
  }
  const headers = new Headers({ "Content-Type": "application/json" });
  if (!market) headers.set("Authorization", "Bearer " + token);
  const details = await request(
    "https://api2.cursor.sh/aiserver.v1.GrokBotService/" + method,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ [key]: source[key] }),
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    },
  );
  if (details.status === 404 || (!market && details.status === 401)) {
    return [{
      ...entry,
      unavailable: method + " returned HTTP " + details.status,
    }, null];
  }
  if (!details.ok) throw Error(source.name + ": HTTP " + details.status);
  const d = await details.json(), item = market ? d.listing : d.template;
  if (item[key] !== source[key]) {
    throw Error(
      market ? "listing slug mismatch" : "template share ID mismatch",
    );
  }
  const name = market ? item.creator?.name : d.creatorDisplayName,
    x = market ? item.creator?.handles?.x : undefined;
  if (!market && "activeVersion" in item) {
    entry.activeVersion = item.activeVersion;
  }
  if (name || x) {
    entry.creator = { ...(name ? { name } : {}), ...(x ? { x } : {}) };
    if (
      (name &&
        !(market ? ["Lauren Tan"] : ["Lauren Tan", "lauren 🎀"]).includes(
          name,
        )) || (x && x.replace(/^@+/, "").toLowerCase() !== "poteto")
    ) return [{ ...entry, unavailable: "creator mismatch" }, null];
  }
  const url = new URL(market ? d.templateGetUrl : d.blobGetUrl);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".amazonaws.com")) {
    throw Error("expected an HTTPS S3 download");
  }
  entry.storageKey = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
  const response = await request(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(60000),
  });
  if ([403, 404].includes(response.status)) {
    return [{
      ...entry,
      unavailable: "template download returned HTTP " + response.status,
    }, null];
  }
  if (!response.ok) throw Error(source.name + ": HTTP " + response.status);
  const raw = new Uint8Array(await response.arrayBuffer()),
    recipe = JSON.parse(decode(raw));
  if (
    !recipe?.profile || Array.isArray(recipe.profile) ||
    typeof recipe.profile !== "object"
  ) throw Error("download has no template profile");
  entry.sha256 = sha256(raw);
  return [entry, raw];
}
export async function sync(
  root = ROOT,
  token?: string,
  fetchRecipe: Download = download,
  rename = Deno.renameSync,
) {
  if (token && !/^[!-~]+$/.test(token)) {
    throw Error("invalid Cursor access token format");
  }
  const sources = readJson<Source[]>(
      join(root, "scripts/grok-bot-sources.json"),
    ),
    folder = join(root, "vendor/grok-bots"),
    lock = folder + ".lock.json",
    prior = new Map(
      (exists(lock) ? readJson<Entry[]>(lock) : []).map((e) => [e.name, e]),
    ),
    now = new Date().toISOString().replace(/\.\d{3}Z$/, "+00:00"),
    rows = [];
  const stage = Deno.makeTempDirSync({ dir: dirname(folder) }),
    snap = join(stage, "snapshots"),
    backup = join(stage, "previous");
  try {
    Deno.mkdirSync(snap);
    for (const source of sources) {
      if (!SLUG.test(source.name)) throw Error("invalid source name");
      const [entry, raw] = await fetchRecipe(source, token),
        old = prior.get(source.name),
        name = source.name + ".json",
        target = join(folder, name);
      if (raw === null) {
        console.log(
          source.name + ": " + entry.unavailable,
          entry.creator ?? "",
        );
        if (old?.sha256) {
          if (
            Object.entries(source).some(([k, v]) =>
              old[k as keyof Source] !== v
            ) || sha256(Deno.readFileSync(target)) !== old.sha256
          ) throw Error(source.name + ": cannot verify the previous snapshot");
          console.log(
            source.name + ": retaining the previous verified snapshot",
          );
          Deno.linkSync(target, join(snap, name));
          rows.push(old);
          continue;
        }
      } else {
        entry.fetchedAt = old?.sha256 === entry.sha256 ? old?.fetchedAt : now;
        Deno.writeFileSync(join(snap, name), raw);
        console.log(source.name + ": " + entry.sha256);
      }
      rows.push(entry);
    }
    const next = join(stage, "lock");
    Deno.writeTextFileSync(next, jsonText(rows));
    if (exists(folder)) rename(folder, backup);
    try {
      rename(snap, folder);
      rename(next, lock);
    } catch (e) {
      if (exists(folder)) rename(folder, snap);
      if (exists(backup)) rename(backup, folder);
      throw e;
    }
  } finally {
    Deno.removeSync(stage, { recursive: true });
  }
}
function cursorToken(): string | undefined {
  const token = Deno.env.get("CURSOR_ACCESS_TOKEN");
  if (token || Deno.build.os !== "darwin") return token;
  const item = new Deno.Command("/usr/bin/security", {
    args: [
      "find-generic-password",
      "-s",
      "cursor-access-token",
      "-a",
      "cursor-user",
      "-w",
    ],
    stdout: "piped",
    stderr: "null",
  }).outputSync();
  return item.success ? decode(item.stdout).trim() : undefined;
}
if (import.meta.main) {
  try {
    await sync(ROOT, cursorToken());
  } catch (e) {
    fail("Grok Bot sync failed: " + (e instanceof Error ? e.message : e));
  }
}
