// Regenerate from the repository root:
// deno run --no-config --allow-net=raw.githubusercontent.com --allow-write=docs/assets/hero.svg docs/assets/hero.ts
// deno-lint-ignore no-import-prefix -- Keep the standalone artwork tool independent of the package build.
import { create } from "npm:fontkit@2.0.4";

const fontSource =
  "https://raw.githubusercontent.com/google/fonts/e1d6480102fed30739fead0faee463101f892c8f/ofl/inter/Inter%5Bopsz,wght%5D.ttf";
const response = await fetch(fontSource);
if (!response.ok) throw new Error(`Inter download failed: ${response.status}`);
const inter = create(new Uint8Array(await response.arrayBuffer()));

// Orca’s .text-display uses Inter Medium with -0.03em tracking.
function outline(
  text: string,
  x: number,
  y: number,
  size: number,
  weight: number,
  tracking: number,
) {
  const font = inter.getVariation({ wght: weight, opsz: Math.min(size, 32) });
  const scale = size / font.unitsPerEm;
  const run = font.layout(text);
  const paths: string[] = [];
  for (const [index, glyph] of run.glyphs.entries()) {
    const pos = run.positions[index];
    paths.push(
      glyph.path.scale(scale, -scale)
        .translate(x + pos.xOffset * scale, y - pos.yOffset * scale).toSVG(),
    );
    x += pos.xAdvance * scale + size * tracking;
  }
  return paths.join("");
}

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 248" width="960" height="248" role="img" aria-labelledby="title desc">
  <title id="title">Lauren Tan’s pstack for Orca</title>
  <desc id="desc">An orca breaching above three stacked sea charts.</desc>
  <!-- Original illustration. Inter outlines from the Inter Project Authors (SIL OFL 1.1). See hero.ts. -->
  <defs>
    <path id="chart" d="m578 153 148-49 163 43-149 52Z"/>
    <clipPath id="sea"><use href="#chart"/></clipPath>
    <path id="wave" d="M538 144q29-19 55-8t49-6 52-6 53-5 54-4 53-5 55-3"/>
    <radialGradient id="light"><stop stop-color="#1a1b1e"/><stop offset="1" stop-color="#08090a"/></radialGradient>
  </defs>
  <rect x=".5" y=".5" width="959" height="247" rx="12" fill="#08090a" stroke="#ffffff" stroke-opacity=".08"/>
  <ellipse cx="736" cy="127" rx="203" ry="119" fill="url(#light)"/>
  <path fill="#8a8f98" d="${outline("Lauren Tan’s", 56, 93, 24, 400, -.01)}"/>
  <path fill="#fff" d="${outline("pstack for Orca", 52, 169, 72, 500, -.03)}"/>
  <g stroke="#8a8f98" stroke-width="1" stroke-linejoin="round">
    <use href="#chart" transform="translate(-8 25)" fill="#0e0f11"/>
    <use href="#chart" transform="translate(-4 13)" fill="#141517"/>
    <use href="#chart" fill="#1a1b1e"/>
  </g>
  <g clip-path="url(#sea)" fill="none" stroke="#8a8f98" stroke-opacity=".55">
    <use href="#wave"/><use href="#wave" transform="translate(0 10)"/>
    <use href="#wave" transform="translate(0 20)"/><use href="#wave" transform="translate(0 30)"/>
    <use href="#wave" transform="translate(0 40)"/><use href="#wave" transform="translate(0 50)"/>
  </g>
  <g transform="translate(16 -6) rotate(-13 716 103)" stroke-linejoin="round">
    <path d="M636 133q-20-9-28-27 18 4 29 14-1-18 6-29 9 14 6 32 19-9 37-25 10-9 26-16 1-16-8-43 23 10 31 35 38-7 61 3 19 8 14 16-5 10-35 13-18 3-34 14-17 12-30 9-19-2-38 3-15 5-29 4Z" fill="#141517" stroke="#f7f8f8" stroke-width="1.8"/>
    <path d="M657 130q27-6 43-17 21-14 36-9 13 5 29 0-22 7-37 18-12 7-24 4-19 0-47 4Z M758 89q12-11 24-7-4 8-16 11-8 2-8-4Z" fill="#f7f8f8"/>
    <path d="M743 105q-1 20-19 31-2-17 4-26" fill="#141517" stroke="#8a8f98" stroke-width="1.3"/>
  </g>
</svg>
`;
await Deno.writeTextFile(new URL("hero.svg", import.meta.url), svg);
