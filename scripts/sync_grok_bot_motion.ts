/// <reference lib="dom" />
// Copies grok.com's animated bot avatar ("GrokBotMark" motion) into vendor/grok-bot-motion/, verbatim.
//
// It opens a public marketplace bot page, records every Turbopack module factory the page loads, and keeps the
// module the avatar lazily loads (708982: MotionMark, motionBodyForShape, motionCssAppearance, ...) with everything
// it imports, except React, which only its React wrapper uses. The wrapper and the page's sequencing are ported by
// hand in vendor/grok-bot-motion/port.js. It also keeps the stylesheet rules the avatar uses.
//
// The copied code and styles are xAI's. They are not covered by this package's MIT license; see
// vendor/grok-bot-motion/NOTICE.md. Needs Google Chrome and network access:
//   deno task sync-grok-bot-motion
import { chromium } from "playwright-core";
import { sha256 } from "./sync_grok_bots.ts";
import { join, jsonText, ROOT, save } from "./package.ts";

export const MOTION_DIR = "vendor/grok-bot-motion";
export const MOTION_LOCK = `${MOTION_DIR}/lock.json`;
const PAGE = "https://grok.com/marketplace/bots/engineering-lead";
const ENTRY = 708982;
// React, the React compiler runtime and the JSX runtime. Only the React wrappers import them.
export const REACT_STUBS = [122946, 398962, 552184];
// One public marketplace page per recipe colour, to read grok.com's colours for it. video-director's public
// listing names its colour "yellow"; the others are the Grok bots of this package or share their colour.
export const COLOR_PAGES: Record<string, string> = {
  red: "https://grok.com/marketplace/bots/engineering-lead",
  blue: "https://grok.com/marketplace/bots/tinkabot",
  green: "https://grok.com/marketplace/bots/seo-aeo-desk",
  orange: "https://grok.com/marketplace/bots/office-ops-desk",
  yellow: "https://grok.com/marketplace/bots/video-director",
};
const CSS_RULE =
  /[^{}]*(?:grok-bot-mark|grok-bot-lazy|marketplace-bot-mark|share-template-mark)[^{}]*\{[^{}]*\}/g;

type Dump = {
  factories: { ids: number[]; source: string; chunk: string | null }[];
  styles: { href: string; text: string }[];
};

async function dump(): Promise<Dump> {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      // Keep each pushed chunk before the runtime consumes it. The first entry is the chunk's script element.
      const seen: unknown[][] = [];
      // deno-lint-ignore no-explicit-any
      const g = globalThis as any;
      g.__motionChunks = seen;
      const watch = (target: { push: (...items: unknown[]) => unknown }) => {
        const push = target.push.bind(target);
        target.push = (...items: unknown[]) => {
          for (const item of items) if (Array.isArray(item)) seen.push(item);
          return push(...items);
        };
        return target;
      };
      let current = watch([] as unknown[]);
      Object.defineProperty(g, "TURBOPACK", {
        configurable: true,
        get: () => current,
        set: (value) => {
          if (Array.isArray(value)) {
            for (const item of value) if (Array.isArray(item)) seen.push(item);
          }
          current = watch(value);
        },
      });
    });
    await page.goto(PAGE, { waitUntil: "load", timeout: 90000 });
    await page.locator(".marketplace-bot-mark svg").first().waitFor({
      timeout: 60000,
    });
    await page.waitForTimeout(3000);
    return await page.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const chunks = (globalThis as any).__motionChunks as unknown[][];
      const factories: Dump["factories"] = [];
      for (const chunk of chunks) {
        const script = chunk[0] as HTMLScriptElement | undefined;
        let ids: number[] = [];
        for (const item of chunk.slice(1)) {
          if (typeof item === "number") ids.push(item);
          else if (typeof item === "function") {
            factories.push({
              ids,
              source: item.toString(),
              chunk: script?.src ?? null,
            });
            ids = [];
          }
        }
      }
      const styles = [...document.styleSheets].flatMap((sheet) => {
        try {
          return [{
            href: sheet.href ?? "",
            text: [...sheet.cssRules].map((r) => r.cssText).join("\n"),
          }];
        } catch {
          return [];
        }
      });
      return { factories, styles };
    });
  } finally {
    await browser.close();
  }
}

// Reads the mark's coat colours, the card gradient's four stops and the avatar sequence from a page's data.
export function readPalette(html: string) {
  const at = html.indexOf("share-template-mark");
  const coat = html.match(
    /--share-coat-light\\":\\"(#[0-9A-Fa-f]{6})\\",\\"--share-coat-dark\\":\\"(#[0-9A-Fa-f]{6})/,
  );
  const stops = [
    ...html.slice(Math.max(0, at - 1500), at).matchAll(
      /light-dark\((#[0-9A-Fa-f]{6}), (#[0-9A-Fa-f]{6})\)/g,
    ),
  ];
  const sequence = html.match(/\\"sequence\\":(\[[^\]]*\])/);
  if (at < 0 || !coat || stops.length < 2 || !sequence) {
    throw Error("The page no longer has the avatar data this script reads");
  }
  return {
    coat: [coat[1], coat[2]],
    tile: [stops[0][1], stops[0][2], stops[1][1], stops[1][2]],
    sequence: JSON.parse(sequence[1].replaceAll('\\"', '"')) as {
      state: string;
      ms: number;
    }[],
  };
}

// The factories the entry needs: a factory defines each id it lists, and any id it exports with `e.s([...], id)`.
export function closure(factories: Dump["factories"], entry: number) {
  const byId = new Map<number, Dump["factories"][number]>();
  for (const f of factories) {
    const defined = [...f.source.matchAll(/\],\s*(\d+)\)/g)].map((m) =>
      Number(m[1])
    );
    for (const id of new Set([...f.ids, ...defined])) {
      if (!byId.has(id)) byId.set(id, f);
    }
  }
  const keep = new Set<Dump["factories"][number]>();
  const stack = [entry];
  const visited = new Set<number>();
  while (stack.length) {
    const id = stack.pop()!;
    if (visited.has(id) || REACT_STUBS.includes(id)) continue;
    visited.add(id);
    const f = byId.get(id);
    if (!f) throw Error(`The page loaded no factory for module ${id}`);
    keep.add(f);
    for (const m of f.source.matchAll(/\b\w\.i\((\d+)\)/g)) {
      stack.push(Number(m[1]));
    }
  }
  return [...keep];
}

if (import.meta.main) {
  const { factories, styles } = await dump();
  const kept = closure(factories, ENTRY);
  const header =
    "// Verbatim Turbopack module factories of grok.com's animated bot avatar. (c) xAI. Not covered by this\n" +
    "// package's MIT license: see NOTICE.md. Written by scripts/sync_grok_bot_motion.ts; do not edit.\n";
  const body = kept.map((f) => `  [${JSON.stringify(f.ids)}, ${f.source}],`)
    .join("\n");
  save(
    join(ROOT, MOTION_DIR, "modules.js"),
    `${header}globalThis.GROK_BOT_MOTION_MODULES = [\n${body}\n];\n`,
  );
  const rules = styles.flatMap((s) =>
    (s.text.match(CSS_RULE) ?? []).map((rule) => ({ href: s.href, rule }))
  );
  save(
    join(ROOT, MOTION_DIR, "motion.css"),
    "/* Verbatim rules from grok.com's stylesheets for the bot avatar. (c) xAI; see NOTICE.md. */\n" +
      [...new Set(rules.map((r) => r.rule.trim()))].join("\n") + "\n",
  );
  save(
    join(ROOT, MOTION_LOCK),
    jsonText({
      page: PAGE,
      entry: ENTRY,
      fetchedAt: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      factories: kept.map((f) => ({
        ids: f.ids,
        chunk: f.chunk,
        sha256: sha256(new TextEncoder().encode(f.source)),
      })),
      stylesheets: [...new Set(rules.map((r) => r.href))],
    }),
  );
  const colors: Record<string, unknown> = {};
  let sequence: unknown = null;
  for (const [color, source] of Object.entries(COLOR_PAGES)) {
    const html = await (await fetch(source)).text();
    const { coat, tile, sequence: seq } = readPalette(html);
    colors[color] = { source, coat, tile };
    sequence ??= seq;
  }
  save(
    join(ROOT, MOTION_DIR, "palettes.json"),
    jsonText({
      note:
        "Colours grok.com uses for a bot's avatar colour on its marketplace pages: `coat` fills the mark in light and dark themes (--share-coat-light, --share-coat-dark); `tile` are the four stops of the card gradient, light-dark(tile[0], tile[1]) and light-dark(tile[2], tile[3]). (c) xAI; see NOTICE.md.",
      fetchedAt: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      colors,
      sequence,
    }),
  );
  console.log(`${kept.length} factories, ${rules.length} style rules`);
}
