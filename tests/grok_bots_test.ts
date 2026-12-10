import { assert } from "./helpers.ts";
import {
  entries,
  exists,
  join,
  jsonText,
  readJson,
  ROOT,
  save,
} from "../scripts/package.ts";
import {
  download,
  type Entry,
  sha256,
  type Source,
  sync,
} from "../scripts/sync_grok_bots.ts";
Deno.test("all archived recipe bytes and sources match the committed lock", () => {
  const rows = readJson<Entry[]>(join(ROOT, "vendor/grok-bots.lock.json")),
    sources = readJson<Source[]>(join(ROOT, "scripts/grok-bot-sources.json")),
    dir = join(ROOT, "vendor/grok-bots");
  assert.deepEqual(
    rows.map(({ name, shareId, slug }) =>
      JSON.parse(JSON.stringify({ name, shareId, slug }))
    ),
    sources,
  );
  assert.deepEqual(
    Object.fromEntries(
      rows.filter((r) => !r.unavailable).map(
        (r) => [r.name + ".json", r.sha256],
      ),
    ),
    Object.fromEntries(
      entries(dir).map((n) => [n, sha256(Deno.readFileSync(join(dir, n)))]),
    ),
  );
});
Deno.test("fixture downloads bind identity, validate the payload and never forward authentication to storage", async () => {
  const src = { name: "example", shareId: "x" };
  assert.equal((await download(src))[1], null);
  const request: typeof fetch = (req, opts) => {
    assert.equal(opts?.redirect, "manual");
    if (String(req).startsWith("https://api2.cursor.sh/")) {
      assert.equal(
        new Headers(opts?.headers).get("authorization"),
        "Bearer fixture",
      );
      return Promise.resolve(Response.json({
        template: { shareId: "x" },
        creatorDisplayName: "Lauren Tan",
        blobGetUrl: "https://fixtures.s3.amazonaws.com/key",
      }));
    }
    assert.equal(new Headers(opts?.headers).get("authorization"), null);
    return Promise.resolve(Response.json({ profile: { title: "fixture" } }));
  };
  const [row, bytes] = await download(src, "fixture", request);
  assert.equal(row.sha256, sha256(bytes!));
  assert.equal(row.storageKey, "key");
  assert.equal(
    (await download(
      src,
      "fixture",
      () => Promise.resolve(new Response(null, { status: 401 })),
    ))[1],
    null,
  );
  await assert.rejects(
    () =>
      download(
        src,
        "fixture",
        () =>
          Promise.resolve(Response.json({ template: { shareId: "other" } })),
      ),
    /ID mismatch/,
  );
});
Deno.test("archive publishes lock and snapshots together, retaining verified unavailable copies", async () => {
  const root = Deno.makeTempDirSync();
  try {
    Deno.mkdirSync(join(root, "vendor"));
    const inventory = join(root, "scripts/grok-bot-sources.json"),
      lock = join(root, "vendor/grok-bots.lock.json"),
      dir = join(root, "vendor/grok-bots"),
      sources = ["keep", "remove", "update"].map((name) => ({
        name,
        slug: name,
      }));
    save(inventory, jsonText(sources));
    let rev = "old";
    const fetch = async (s: Source): Promise<[Entry, Uint8Array | null]> => {
      await Promise.resolve();
      const bytes = new TextEncoder().encode(rev);
      return rev === "new" && s.name === "keep"
        ? [{ ...s, unavailable: "offline" }, null]
        : [{ ...s, sha256: sha256(bytes) }, bytes];
    };
    await sync(root, undefined, fetch);
    const before = Deno.readTextFileSync(lock);
    rev = "new";
    save(inventory, jsonText([sources[0], sources[2]]));
    await assert.rejects(() =>
      sync(root, undefined, fetch, (a, b) => {
        if (b === lock) throw Error("lock failed");
        Deno.renameSync(a, b);
      }), /lock failed/);
    assert.equal(Deno.readTextFileSync(lock), before);
    for (const s of sources) {
      assert.equal(Deno.readTextFileSync(join(dir, s.name + ".json")), "old");
    }
    await sync(root, undefined, fetch);
    assert(!exists(join(dir, "remove.json")));
    assert.equal(Deno.readTextFileSync(join(dir, "keep.json")), "old");
    assert.equal(Deno.readTextFileSync(join(dir, "update.json")), "new");
  } finally {
    Deno.removeSync(root, { recursive: true });
  }
});
