import { isDeepStrictEqual } from "node:util";
import { createHash } from "node:crypto";
import { UntarStream } from "@std/tar/untar-stream";
import { decode, join } from "./package.ts";
import { sha256 } from "./sync_grok_bots.ts";

export const transportPath = "dev.orca.bot-sharing/manifest.json";

async function request(url: string, stage: string, options?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: "omit",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    // A download grant URL is short-lived and must not be printed in CI logs.
    throw Error(`${stage}: request failed`);
  }
  if (!response.ok) throw Error(`${stage}: HTTP ${response.status}`);
  return response;
}

export async function downloadShare(link: string, dir: string) {
  const id = /^https:\/\/share\.orca\.dev\/bots\/share\/([a-zA-Z0-9_-]+)$/.exec(
    link,
  )?.[1];
  if (!id) throw Error("invalid Orca share link");
  const base = "https://share.onorca.dev/v1/bot-shares/" + id;
  const { share: { version } } = await (await request(base, "resolve")).json();
  if (
    typeof version.versionId !== "string" ||
    version.manifest.versionId !== version.versionId
  ) {
    throw Error("invalid share version");
  }
  const { grant } = await (await request(base + "/download-grants", "grant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ versionId: version.versionId }),
  })).json();
  if (new URL(grant.url).protocol !== "https:") {
    throw Error("invalid download grant");
  }
  const archive = join(dir, "share.tar.gz");
  const response = await request(grant.url, "download");
  const digest = createHash("sha256");
  let compressed = 0;
  const verify = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      compressed += chunk.length;
      if (
        compressed > 40 * 1024 * 1024 || compressed > version.compressedBytes
      ) {
        throw Error("archive exceeds download size");
      }
      digest.update(chunk);
      controller.enqueue(chunk);
    },
  });
  await response.body!.pipeThrough(verify).pipeTo(
    (await Deno.create(archive)).writable,
  );
  if (
    compressed !== version.compressedBytes ||
    digest.digest("hex") !== version.archiveSha256
  ) {
    throw Error("archive checksum differs");
  }

  const declared = new Map<string, string>();
  for (const file of version.manifest.files) {
    if (declared.has(file.path) || file.path === transportPath) {
      throw Error("invalid file inventory");
    }
    declared.set(file.path, file.sha256);
  }
  const contents = new Map<string, string>();
  const stream = (await Deno.open(archive)).readable.pipeThrough(
    new DecompressionStream("gzip"),
  ).pipeThrough(new UntarStream());
  // Read entries into memory. A remote path is never used as a filesystem path.
  let size = 0;
  for await (const entry of stream) {
    size += entry.header.size;
    if (
      entry.header.typeflag !== "0" || !entry.readable ||
      contents.has(entry.path) || size > 33 * 1024 * 1024
    ) {
      throw Error("invalid archive entry or size");
    }
    const bytes = new Uint8Array(
      await new Response(entry.readable).arrayBuffer(),
    );
    const text = decode(bytes);
    if (entry.path === transportPath) {
      if (!isDeepStrictEqual(JSON.parse(text), version.manifest)) {
        throw Error("transport manifest differs");
      }
    } else {
      if (sha256(bytes) !== declared.get(entry.path)) {
        throw Error("file checksum or inventory differs");
      }
      declared.delete(entry.path);
    }
    contents.set(entry.path, text);
  }
  if (declared.size || !contents.has(transportPath)) {
    throw Error("incomplete archive");
  }
  return contents;
}
