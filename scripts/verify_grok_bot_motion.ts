/// <reference lib="dom" />
// Checks that vendor/grok-bot-motion/port.js draws exactly what grok.com's own MotionMark component draws.
//
// In one Chrome page on a fixed clock it mounts, side by side:
//   - the original: module 643666's MotionMark component, called as React would call it, through a minimal hooks
//     implementation (refs, effects with dependencies, an imperative handle);
//   - the port: createMotionMark from port.js on plain elements.
// Both get the props a marketplace page gives them over one sequence (idle, happy, idle, curious, with playback
// stopping 1.4 s into idle), and the script compares their SVG markup every frame for every shape the bots use.
// Needs Google Chrome; `--live` also needs network access to grok.com:
//   deno task verify-grok-bot-motion
//   deno task verify-grok-bot-motion --live
import { chromium } from "playwright-core";
import { join, readJson, ROOT } from "./package.ts";

const HARNESS = "https://harness.invalid/";
const read = (path: string) => Deno.readTextFileSync(join(ROOT, path));

// Runs inside the page. Returns, per shape, the number of frames compared and the frames that differed.
function harness(shapes: string[], only = "both") {
  // deno-lint-ignore no-explicit-any
  const g = globalThis as any;
  const { createRuntime, createMotionMark, mountMotionMark } = g.GrokBotMotion;
  // Frames are delivered by the harness: every callback in a frame gets the same timestamp, the fixed clock's now.
  const queue = new Map<number, (t: number) => void>();
  let nextFrame = 1;
  g.requestAnimationFrame = (cb: (t: number) => void) => {
    queue.set(nextFrame, cb);
    return nextFrame++;
  };
  g.cancelAnimationFrame = (id: number) => queue.delete(id);
  const tick = () => {
    const now = performance.now(), callbacks = [...queue.values()];
    queue.clear();
    for (const cb of callbacks) cb(now);
  };

  // A minimal React: hooks by call order per component instance, effects run after each render when deps change.
  function hooksRuntime() {
    type Instance = {
      slots: unknown[];
      index: number;
      pending: (() => void)[];
    };
    let active: Instance = { slots: [], index: 0, pending: [] };
    const React = {
      forwardRef: (render: unknown) => render,
      useId: () => "_r_0_",
      useRef(initial: unknown) {
        const at = active.index++;
        if (!(at in active.slots)) active.slots[at] = { current: initial };
        return active.slots[at];
      },
      useImperativeHandle() {
        active.index++;
      },
      useEffect(fn: () => unknown, deps?: unknown[]) {
        const self = active, at = self.index++;
        const prev = self.slots[at] as
          | { deps?: unknown[]; cleanup?: unknown }
          | undefined;
        const changed = !prev || !deps || !prev.deps ||
          deps.some((d, i) => !Object.is(d, prev.deps![i]));
        if (!changed) return;
        self.pending.push(() => {
          if (typeof prev?.cleanup === "function") prev.cleanup();
          self.slots[at] = { deps, cleanup: fn() };
        });
      },
    };
    const jsx = (type: unknown, props: Record<string, unknown>) => ({
      type,
      props,
    });
    return {
      React,
      jsx: { jsx, jsxs: jsx, Fragment: null },
      instance: (): Instance => ({ slots: [], index: 0, pending: [] }),
      render(
        instance: Instance,
        component: (p: unknown, ref: unknown) => unknown,
        props: unknown,
      ) {
        active = instance;
        instance.index = 0;
        const tree = component(props, null);
        return {
          tree,
          flush: () => instance.pending.splice(0).forEach((f) => f()),
        };
      },
    };
  }

  const hooks = hooksRuntime();
  const original = createRuntime(g.GROK_BOT_MOTION_MODULES, {
    552184: hooks.jsx,
    398962: { c: (n: number) => new Array(n) },
    122946: hooks.React,
  });
  const MotionMark = original(643666).e;
  const api = original(708982);

  // Mounts the original component's host and canvas spans and connects its refs, as react-dom would.
  function mountOriginal(parent: HTMLElement, props: Record<string, unknown>) {
    const self = hooks.instance();
    let host: HTMLElement | null = null,
      canvas: HTMLElement | null = null,
      refs: { current: HTMLElement | null }[] = [];
    const draw = (p: Record<string, unknown>) => {
      const { tree, flush } = hooks.render(self, MotionMark, p);
      // deno-lint-ignore no-explicit-any
      const t = tree as any;
      if (!host) {
        host = document.createElement("span");
        canvas = document.createElement("span");
        Object.assign(host.style, t.props.style);
        host.style.width = host.style.height = `${t.props.style.width}px`;
        Object.assign(canvas.style, t.props.children[0].props.style);
        host.append(canvas);
        parent.append(host);
        refs = [t.props.ref, t.props.children[0].props.ref];
      }
      refs[0].current = host, refs[1].current = canvas;
      flush();
    };
    draw(props);
    return {
      update: (p: Record<string, unknown>) => draw({ ...props, ...p }),
      canvas: () => canvas!,
    };
  }

  const appearance = api.motionCssAppearance("var(--fg)", "var(--bg)");
  const results: Record<string, { frames: number; differ: number[] }> = {};
  const runs = shapes.map((shape) => {
    const base = {
      id: "motion-_r_0_",
      appearance,
      body: api.motionBodyForShape(shape),
      fill: api.MOTION_AVATAR_FILL,
      size: 132,
      state: "idle",
      isPlaying: false,
      isFollowingPointer: false,
    };
    const row = document.createElement("div");
    document.body.append(row);
    const a = only === "port" ? null : mountOriginal(row, base);
    const b = only === "original" ? null : mountMotionMark(row, base);
    results[shape] = { frames: 0, differ: [], log: [] } as never;
    return { shape, a, b };
  });
  void createMotionMark;
  const updateAll = (p: Record<string, unknown>) =>
    runs.forEach(({ a, b }) => (a?.update(p), b?.controller.update(p)));
  const compare = () =>
    runs.forEach(({ shape, a, b }) => {
      const r = results[shape];
      if (!a || !b) {
        // deno-lint-ignore no-explicit-any
        (r as any).log.push(
          (a ? a.canvas() : b!.host.firstElementChild!).innerHTML,
        );
        r.frames++;
        return;
      }
      const x = a.canvas().innerHTML, y = b.host.firstElementChild!.innerHTML;
      if (x !== y) {
        if (!r.differ.length) {
          let i = 0;
          while (x[i] === y[i]) i++;
          // deno-lint-ignore no-explicit-any
          (r as any).sample = [
            x.slice(Math.max(0, i - 80), i + 120),
            y.slice(Math.max(0, i - 80), i + 120),
          ];
        }
        r.differ.push(r.frames);
      }
      r.frames++;
    });
  return { updateAll, compare, results, tick };
}

// Inside a live grok.com marketplace page, mounts the port's whole LazyGrokBot next to the page's own avatar with the
// props the page gives it, and compares both every 50 ms through two sequences on a paused clock. This covers what
// the frame check above does not: the wall-clock sequence, the idle settle and the React wrapper.
async function live() {
  const page = "https://grok.com/marketplace/bots/engineering-lead";
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const tab = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    await tab.clock.install({ time: 0 });
    await tab.goto(page, { waitUntil: "load", timeout: 90000 });
    await tab.clock.pauseAt(1000);
    await tab.clock.runFor(500);
    await tab.locator(".marketplace-bot-mark svg").first().waitFor({
      timeout: 60000,
    });
    await tab.addScriptTag({
      content: read("vendor/grok-bot-motion/modules.js"),
    });
    await tab.addScriptTag({ content: read("vendor/grok-bot-motion/port.js") });
    const sequence = readJson<{ sequence: unknown }>(
      join(ROOT, "vendor/grok-bot-motion/palettes.json"),
    ).sequence;
    await tab.evaluate((seq) => {
      const real = document.querySelector(
        ".share-template-mark",
      ) as HTMLElement;
      const twin = document.createElement("span");
      twin.className = "share-template-mark";
      twin.id = "port-twin";
      twin.setAttribute("style", real.getAttribute("style") ?? "");
      real.parentElement!.append(twin);
      // deno-lint-ignore no-explicit-any
      (globalThis as any).GrokBotMotion.mountGrokBot(twin, {
        shape: "shield",
        size: 132,
        sequence: seq,
        wallClockPhase: true,
        id: "motion-_r_0_", // the id React's useId gives the page's only avatar
        className: "marketplace-bot-mark marketplace-bot-mark--flat",
      });
    }, sequence);
    const now = await tab.evaluate(() => Date.now());
    await tab.clock.runFor(9400 * 2 - (now % 9400));
    let same = 0, total = 0;
    for (let t = 0; t < 9400 * 2; t += 50) {
      await tab.clock.runFor(50);
      await tab.waitForTimeout(5); // React renders on a real-time task after the clock fires
      const [a, b] = await tab.evaluate(() => [
        document.querySelector(".share-template-mark:not(#port-twin) svg")!
          .innerHTML,
        document.querySelector("#port-twin svg")!.innerHTML,
      ]);
      total++;
      if (a === b) same++;
    }
    console.log(`live grok.com page: ${same} of ${total} samples identical`);
    if (same !== total) Deno.exit(1);
  } finally {
    await browser.close();
  }
}

if (import.meta.main && Deno.args.includes("--live")) {
  await live();
} else if (import.meta.main) {
  const shapes = [
    ...new Set(
      [...Deno.readDirSync(join(ROOT, "vendor/grok-bots"))]
        .filter((e) => e.isFile && e.name.endsWith(".json"))
        .map((e) =>
          readJson<{ profile: { avatarShape: string } }>(
            join(ROOT, "vendor/grok-bots", e.name),
          ).profile.avatarShape
        ),
    ),
  ].sort();
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  type Result = { frames: number; differ: number[]; log: string[] };
  // Runs the same prop schedule on a fixed clock and returns, per shape, what each frame drew.
  const run = async (only: "original" | "port") => {
    const page = await browser.newPage({
      viewport: { width: 800, height: 3000 },
    });
    await page.route(HARNESS, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><style>${
          read("vendor/grok-bot-motion/motion.css")
        } body{--fg:#ff3e51;--bg:#fff}</style><body><script>${
          read("vendor/grok-bot-motion/modules.js")
        }</script><script>${read("vendor/grok-bot-motion/port.js")}</script>`,
      }));
    // Why: IntersectionObserver reports on real rendering frames, outside the fixed clock, so it would restart
    // the frame loop at a moment the clock does not control.
    await page.addInitScript(() => {
      // deno-lint-ignore no-explicit-any
      delete (globalThis as any).IntersectionObserver;
    });
    await page.clock.install({ time: 0 });
    await page.goto(HARNESS);
    // Why: an installed clock still follows real time until paused, which would leak into performance.now().
    await page.clock.pauseAt(1000);
    await page.evaluate(
      `globalThis.__h = (${harness.toString()})(${JSON.stringify(shapes)}, ${
        JSON.stringify(only)
      })`,
    );
    const steps: [number, Record<string, unknown>][] = [
      [2200, { state: "happy", isPlaying: true }],
      [2600, { state: "idle", isPlaying: true }],
      [1400, { isPlaying: false }],
      [400, { state: "curious", isPlaying: true }],
      [2800, { state: "idle", isPlaying: true }],
      [1400, { isPlaying: false }],
      [800, { state: "happy", isPlaying: true }],
    ];
    const frame = 1000 / 60;
    for (const [wait, props] of steps) {
      for (let t = 0; t < wait; t += frame) {
        await page.clock.runFor(frame);
        await page.evaluate("globalThis.__h.tick(), globalThis.__h.compare()");
      }
      await page.evaluate(`globalThis.__h.updateAll(${JSON.stringify(props)})`);
    }
    const results = await page.evaluate("globalThis.__h.results") as Record<
      string,
      Result
    >;
    await page.close();
    return results;
  };
  try {
    // Each implementation runs alone in its own page, so nothing one does can reach the other.
    const original = await run("original");
    const port = await run("port");
    let failed = false;
    for (const shape of shapes) {
      const a = original[shape].log, b = port[shape].log;
      const differ = a.flatMap((x, i) => x === b[i] ? [] : [i]);
      const moving = new Set(a).size;
      console.log(
        `${shape}: ${a.length} frames (${moving} distinct), ${differ.length} differ${
          differ.length ? ` (first at frame ${differ[0]})` : ""
        }`,
      );
      failed ||= differ.length > 0 || a.length !== b.length;
    }
    if (failed) Deno.exit(1);
  } finally {
    await browser.close();
  }
}
