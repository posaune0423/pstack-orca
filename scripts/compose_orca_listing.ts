// Run from the repo root with a directory of real Orca captures for one theme:
// deno run -A scripts/compose_orca_listing.ts <capture-dir> [dark|light]
// Use --width 960 for each tab (*-panel-wide.png), plus --width 700 for the dark cover (bots-panel.png).
import { Buffer } from "node:buffer";
import { chromium } from "playwright-core";
import { join, ROOT } from "./package.ts";

const [captures, theme = "dark"] = Deno.args;
if (!captures || (theme !== "dark" && theme !== "light")) {
  throw Error("Usage: compose_orca_listing.ts <capture-dir> [dark|light]");
}

const output = join(ROOT, "docs/assets/orca");
const tabs = [
  { name: "bots", cropHeight: 564 },
  { name: "skills", cropHeight: 575 },
  { name: "sources", cropHeight: 694 },
];

async function png(path: string) {
  return "data:image/png;base64," +
    Buffer.from(await Deno.readFile(path)).toString("base64");
}

const size = { width: 1600, height: 1000 };
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: size });
  await Deno.mkdir(output, { recursive: true });

  const render = async (name: string, content: string) => {
    await page.setContent(`<!DOCTYPE html>
      <style>
        * { box-sizing: border-box; }
        body { margin: 0; background: #101319; color: #f4f6fa;
          font: 500 32px system-ui, sans-serif; }
        main { width: 100vw; height: 100vh; display: grid; place-items: center; }
        img { display: block; width: 100%; }
        .panel { overflow: hidden; border: 1px solid #373c46;
          border-radius: 24px; background: #1a1a1a;
          box-shadow: 0 24px 64px #0006; }
        body.light { background: #edf0f5; }
        .light .panel { border-color: #c8ced8; background: #fff;
          box-shadow: 0 24px 64px #18243724; }
        .cover { display: grid; grid-template-columns: 460px 844px; gap: 80px;
          align-items: center; justify-content: center;
          background: radial-gradient(ellipse at 77% 33%,
            #263246, #161b24 47%, #101319 75%); }
        .identity { justify-self: start; }
        .identity img { width: 150px; margin-bottom: 44px; }
        .identity p { color: #a8c3e0; margin: 0 0 14px; }
        h1 { margin: 0; font-size: 100px; font-weight: 700;
          letter-spacing: -.04em; line-height: .99; }
        .cover .panel img { margin-top: -235px; }
      </style><body class="${theme}">${content}`);
    await page.screenshot({ path: join(output, `${name}.png`) });
  };

  for (const { name, cropHeight } of tabs) {
    const shot = await png(join(captures, `${name}-panel-wide.png`));
    const scale = Math.min(1440 / 960, 880 / cropHeight);
    await render(
      theme === "light" ? `${name}-light` : name,
      `<main><div class="panel" style="width:${960 * scale}px;height:${
        cropHeight * scale
      }px"><img src="${shot}"></div></main>`,
    );
  }

  if (theme === "dark") {
    const icon = await png(join(ROOT, "docs/assets/plugin-icon.png"));
    const bots = await png(join(captures, "bots-panel.png"));
    await render(
      "cover",
      `<main class="cover"><div class="identity"><img src="${icon}">
      <p>Unofficial</p><h1>pstack<br>for Orca</h1></div>
      <div class="panel" style="width:844px;height:752px"><img src="${bots}"></div>
    </main>`,
    );
  }
} finally {
  await browser.close();
}
