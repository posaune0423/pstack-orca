/// <reference lib="dom" />
// Renders the Orca panel (orca/panel/) in Chrome with the worker's real state, computed for an empty home folder, and
// a stand-in for Orca's `window.orca` and theme variables. It fails when:
//   - at any of several sidebar widths, anything sticks out of its box (a button past its card, a row past its
//     list) or the page scrolls sideways;
//   - typing in the skill search does not keep what was typed, or does not filter;
//   - a failed first request leaves the panel loading, without an error and a way to retry.
//   deno task check-panel            # needs Google Chrome
//   deno task check-panel --shots <dir>
import { parseArgs } from "node:util";
import { Buffer } from "node:buffer";
import { chromium } from "playwright-core";
import { join, ROOT } from "./package.ts";
import { panelState } from "../orca/main.ts";

export const WIDTHS = [260, 300, 340, 380, 440, 520, 640, 800];
const TABS = ["skills", "bots", "sources"];
const PAGE = "https://plugin.invalid/";
const THEMES: Record<string, Record<string, string>> = {
  dark: {
    background: "#1b1b1b",
    foreground: "#e8e8e8",
    card: "#222222",
    "card-foreground": "#e8e8e8",
    muted: "#2c2c2c",
    "muted-foreground": "#9a9a9a",
    primary: "#8fb0d6",
    "primary-foreground": "#10161d",
    secondary: "#2a2a2a",
    "secondary-foreground": "#e8e8e8",
    accent: "#333333",
    "accent-foreground": "#ffffff",
    destructive: "#f05252",
    border: "#333333",
    input: "#3a3a3a",
    ring: "#6b8afd",
    radius: "10px",
  },
};

// Runs in the page: every element must stay inside its nearest box, and the page must not scroll sideways.
function overflowing() {
  const boxes =
    ".bot, .card, .list, .source, .follows, .hero, .links, .tabs, .row";
  const out: string[] = [];
  const label = (e: Element) =>
    `${e.tagName.toLowerCase()}.${[...e.classList].join(".")} "${
      (e.textContent ?? "").trim().slice(0, 30)
    }"`;
  for (const e of document.querySelectorAll("#app *")) {
    const box = e.parentElement?.closest(boxes);
    if (!box || e.closest(".tabs") === box && box !== e.parentElement) continue;
    const a = e.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.width === 0 && a.height === 0) continue;
    // Tabs scroll on their own when they do not fit; anything else must fit.
    if (box.classList.contains("tabs")) continue;
    if (a.left < b.left - 0.5 || a.right > b.right + 0.5) {
      out.push(
        `${label(e)} sticks out of ${label(box)} by ${
          Math.round(Math.max(b.left - a.left, a.right - b.right))
        }px`,
      );
    }
  }
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth + 0.5) {
    out.push(
      `the page scrolls sideways (${root.scrollWidth} > ${root.clientWidth})`,
    );
  }
  return out;
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: Deno.args,
    options: { shots: { type: "string" } },
  });
  const home = Deno.makeTempDirSync({ prefix: "pstack-panel-" });
  const state = JSON.stringify(panelState(home));
  Deno.removeSync(home, { recursive: true });
  const vars = Object.entries(THEMES.dark).map(([k, v]) => `--orca-${k}:${v}`)
    .join(";");
  const shim = (failFirst: boolean) =>
    `<script>let calls=0;window.orca={plugin:{request:async()=>{if(${failFirst}&&calls++===0)throw new Error("worker unavailable");return ${state}}},` +
    `shell:{openExternal:async()=>({opened:true})}};` +
    `document.documentElement.className="dark";` +
    `document.documentElement.setAttribute("style",${
      JSON.stringify(vars)
    })</script>`;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const failures: string[] = [];
  try {
    const open = async (width: number, tab: string, failFirst = false) => {
      const page = await browser.newPage({
        viewport: { width, height: 1400 },
        deviceScaleFactor: 1,
      });
      await page.route(`${PAGE}**`, async (route) => {
        const path = new URL(route.request().url()).pathname.slice(1);
        try {
          let body: string | Buffer = Buffer.from(
            Deno.readFileSync(join(ROOT, path)),
          );
          if (path === "orca/panel/index.html") {
            body = body.toString().replace(
              "<head>",
              `<head>${shim(failFirst)}`,
            );
          }
          if (path === "orca/panel/panel.js") {
            body = body.toString().replace(
              /let tab = "[a-z]+";/,
              `let tab = ${JSON.stringify(tab)};`,
            );
          }
          const type = path.endsWith(".js")
            ? "text/javascript"
            : path.endsWith(".css")
            ? "text/css"
            : path.endsWith(".png")
            ? "image/png"
            : "text/html";
          await route.fulfill({ body, contentType: type });
        } catch {
          await route.fulfill({ status: 404, body: "" });
        }
      });
      await page.goto(`${PAGE}orca/panel/index.html`);
      return page;
    };
    for (const width of WIDTHS) {
      for (const tab of TABS) {
        const page = await open(width, tab);
        await page.waitForSelector("#app:not([aria-busy])");
        await page.waitForTimeout(300);
        const found = await page.evaluate(overflowing);
        for (const f of found) failures.push(`${width}px ${tab}: ${f}`);
        if (values.shots) {
          await page.screenshot({
            path: join(values.shots, `${tab}-${width}.png`),
            fullPage: true,
          });
        }
        await page.close();
      }
    }

    // Typing keeps the caret where the person types, and filters as they go.
    const search = await open(380, "skills");
    await search.waitForSelector(".search");
    await search.locator(".search").pressSequentially("poteto");
    const typed = await search.locator(".search").inputValue();
    if (typed !== "poteto") {
      failures.push(`search: typing "poteto" gave "${typed}"`);
    }
    const rows = await search.locator(".list").last().locator(".row").count();
    const expected = JSON.parse(state).skills.filter((
      s: { name: string; description: string },
    ) =>
      s.name.includes("poteto") ||
      s.description.toLowerCase().includes("poteto")
    ).length;
    if (rows !== expected) {
      failures.push(`search: ${rows} rows shown, ${expected} expected`);
    }
    await search.close();

    // A failed first request shows the error and a retry that works.
    const failing = await open(380, "skills", true);
    const alert = await failing.waitForSelector("[role=alert]", {
      timeout: 5000,
    })
      .catch(() => null);
    if (!alert) failures.push("first request failed: no error shown");
    else {
      await failing.getByRole("button", { name: "Try again" }).click();
      const loaded = await failing.waitForSelector(".tabs", { timeout: 5000 })
        .catch(() => null);
      if (!loaded) {
        failures.push("first request failed: Try again did not load");
      }
    }
    await failing.close();
  } finally {
    await browser.close();
  }
  console.log(
    `Checked ${TABS.length} tabs at ${
      WIDTHS.join(", ")
    }px, skill search and a failed first request: ${
      failures.length ? `${failures.length} problems` : "no problems"
    }`,
  );
  for (const f of failures.slice(0, 40)) console.error(f);
  if (failures.length) Deno.exit(1);
}
