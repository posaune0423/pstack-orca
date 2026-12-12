import { assert } from "./helpers.ts";
import {
  checkForUpdate,
  newer,
  PLUGIN_KEY,
  RELEASES_API,
  type Update,
  updateNotice,
} from "../orca/updates.ts";

const reply = (status: number, body: unknown) => (url: string) => {
  assert.equal(url, RELEASES_API);
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
};

Deno.test("orca updates compare release versions by number", () => {
  assert(newer("v0.10.0", "0.9.9"));
  assert(newer("1.0.0", "0.99.0"));
  assert(!newer("v0.1.0", "0.1.0"));
  assert(!newer("0.1.0", "0.2.0"));
  assert(
    !newer("not-a-version", "0.1.0"),
    "a tag that is not X.Y.Z is ignored",
  );
});

Deno.test("orca updates find a newer GitHub release", async () => {
  const update = await checkForUpdate(
    "0.1.0",
    reply(200, {
      tag_name: "v0.2.0",
      html_url:
        "https://github.com/posaune0423/pstack-orca/releases/tag/v0.2.0",
    }),
    () => 1000,
  );
  assert.deepEqual(update, {
    current: "0.1.0",
    latest: "0.2.0",
    url: "https://github.com/posaune0423/pstack-orca/releases/tag/v0.2.0",
    available: true,
    checkedAt: 1000,
  });
  assert.match(updateNotice(update)!, /0\.2\.0/);
  assert.match(updateNotice(update)!, new RegExp(PLUGIN_KEY));
});

Deno.test("orca updates report nothing when the release is not newer or GitHub fails", async () => {
  const same = await checkForUpdate(
    "0.2.0",
    reply(200, { tag_name: "v0.2.0", html_url: "https://x" }),
  );
  assert.equal(same.available, false);
  assert.equal(updateNotice(same), null);
  // No release yet: GitHub answers 404.
  const none = await checkForUpdate("0.1.0", reply(404, {}));
  assert.equal(none.available, false);
  assert.equal(none.latest, null);
  const offline: Update = await checkForUpdate("0.1.0", () => {
    throw new TypeError("network down");
  });
  assert.equal(offline.available, false);
  assert.match(offline.error ?? "", /network down/);
  const odd = await checkForUpdate(
    "0.1.0",
    reply(200, { tag_name: "v0.2.0", html_url: "javascript:alert(1)" }),
  );
  assert.equal(
    odd.url,
    "https://github.com/posaune0423/pstack-orca/releases/tag/v0.2.0",
    "the link is built from the tag, never taken from the answer",
  );
});
