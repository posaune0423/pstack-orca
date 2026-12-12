import { Buffer } from "node:buffer";
import {
  basename,
  blobSha,
  decode,
  dirname,
  encode,
  entries,
  exists,
  fail,
  type Files,
  files,
  join,
  joinFront,
  jsonText,
  junk,
  loadSources,
  metadata,
  originalLink,
  readJson,
  relative,
  ROOT,
  save,
  skillHead,
  SOURCE,
  splitFront,
  trackedBytes,
} from "./package.ts";
import { outputs as publishedBots } from "./published_bots.ts";
import * as bots from "./bot_templates.ts";
import { documents } from "./readme_tables.ts";
const copied = ["skills", "agents", "docs/guide"],
  generated = [...copied, "bots"];
export const HAND_WRITTEN: Record<string, string | null> = {
  "skills/make-bot-ui/SKILL.md": "446342ca35a46af771271e0cd901354a61997589",
  "skills/poteto-mode/scripts/resolve-models.ts": null,
  "skills/poteto-mode/scripts/worktree-audit.sh":
    "47e08919d7b08c32923a7bdaaa70b17ca708f5f6",
  "skills/setup-pstack/SKILL.md": "7358536071ed21b257da26adc1aec452c3d46466",
};
export const MODEL_DEFAULTS = "skills/setup-pstack/model-defaults.json",
  EFFORTS = ["xhigh", "high", "medium", "low"];
const panels = [
  "arena runners",
  "arena cross-judge pool",
  "interrogate reviewers",
];
interface Terms {
  terms: { path?: string; find: string; replace: string; regex?: boolean }[];
  dropBlocks: { path: string; startsWith: string }[];
}
const terms = () => readJson<Terms>(join(ROOT, "scripts/host-terms.json"));
export function dropBlock(text: string, prefix: string) {
  const lines = text.split("\n");
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], item = line.startsWith("- ");
    if (line.trimStart().startsWith("```")) {
      fence = !fence;
      continue;
    }
    if (
      fence || !line.startsWith(prefix) ||
      !(item || i === 0 || !lines[i - 1].trim())
    ) continue;
    let end = i + 1;
    while (
      end < lines.length && lines[end].trim() &&
      (!item || lines[end].startsWith(" "))
    ) end++;
    if (!item && end < lines.length) end++;
    return [...lines.slice(0, i), ...lines.slice(end)].join("\n");
  }
  return null;
}
export function reword(
  text: string,
  path: string,
  table: Terms,
  used: Set<string>,
) {
  for (const [i, t] of table.terms.entries()) {
    if (t.path ? t.path !== path : !path.endsWith(".md")) continue;
    const next = t.regex
      ? text.replace(new RegExp(t.find, "g"), t.replace)
      : text.replaceAll(t.find, () => t.replace);
    if (next !== text) used.add("terms" + i);
    text = next;
  }
  for (const [i, b] of table.dropBlocks.entries()) {
    if (b.path === path) {
      const s = dropBlock(text, b.startsWith);
      if (s !== null) {
        used.add("dropBlocks" + i);
        text = s.replace(/\n{3,}/g, "\n\n");
      }
    }
  }
  return text;
}
const matches = (key: string, path: string) =>
  key === path || key.endsWith("/") && path.startsWith(key);
const handKey = (path: string) =>
  Object.keys(HAND_WRITTEN).filter((k) => matches(k, path)).sort((a, b) =>
    b.length - a.length
  )[0];
function copies(table: Terms, used: Set<string>) {
  const out: Files = {};
  for (const dir of copied) {
    for (const file of files(join(SOURCE, dir))) {
      const path = relative(SOURCE, file);
      if (handKey(path)) continue;
      let data: Uint8Array = Deno.readFileSync(file);
      if (path.endsWith(".md")) {
        let text = decode(data).replaceAll(
          "](../../automations/benny/",
          "](../../vendor/pstack/automations/benny/",
        );
        if (text.includes("](../automations/benny/")) {
          throw Error("Unrewritten Benny link: " + path);
        }
        text = reword(text, path, table, used);
        if (dir === "agents") {
          const [front, body] = splitFront(text, path);
          if (front !== null) {
            text = joinFront(
              front.split("\n").filter((l) =>
                !l.startsWith("model:") && !l.startsWith("is_background:")
              ).join("\n"),
              body,
            );
          }
        }
        data = encode(text);
      } else if (table.terms.some((term) => term.path === path)) {
        data = encode(reword(decode(data), path, table, used));
      }
      out[path] = data;
    }
  }
  return out;
}
export function handWrittenFiles(upstreamFiles = loadSources()[0].entry.files) {
  const result: Files = {}, stale: string[] = [];
  for (const key of Object.keys(HAND_WRITTEN)) {
    const dir = join(ROOT, key);
    const local = !exists(dir) ? [] : key.endsWith("/") ? files(dir) : [dir];
    if (!local.length) stale.push(key + " (listed, but no such file)");
    for (const f of local) result[relative(ROOT, f)] = Deno.readFileSync(f);
  }
  const upstream = new Map(
    upstreamFiles.filter((f) => copied.some((d) => f.path.startsWith(d + "/")))
      .map((f) => [f.path, f.sha]),
  );
  for (
    const path of new Set([
      ...Object.keys(result),
      ...Array.from(upstream.keys()).filter(handKey),
    ])
  ) {
    if ((upstream.get(path) ?? null) !== HAND_WRITTEN[handKey(path)]) {
      stale.push(
        path + " (recorded " + HAND_WRITTEN[handKey(path)] + ", upstream has " +
          (upstream.get(path) ?? "None") + ")",
      );
    }
  }
  if (stale.length) {
    throw Error(
      "Upstream differs under a hand-written file. Review the file against vendor/pstack/, then record the upstream blob in HAND_WRITTEN in scripts/build.ts: " +
        stale.join("; "),
    );
  }
  return result;
}
export function modelDefaults(source = SOURCE) {
  const text = (p: string) => Deno.readTextFileSync(join(source, p));
  const mapped = new Map(
    Array.from(
      text("docs/harness/claude-code.md").matchAll(
        /`([a-z0-9-]+)` is `([a-z -]+)`/g,
      ),
      (m) => [m[1], m[2]],
    ),
  );
  const shape = text("skills/setup-pstack/SKILL.md").match(
    /\n# budget:[^\n]*\n((?:[a-z, -]+: [a-z0-9, -]+\n)+)```/,
  );
  if (!shape || !mapped.size) {
    throw Error(
      "Upstream changed how setup-pstack or docs/harness/claude-code.md states the model defaults",
    );
  }
  const roles: Record<string, string[]> = {};
  for (const line of shape[1].trimEnd().split("\n")) {
    const [role, slugs] = line.split(": ");
    roles[role] = slugs.split(", ").map((s) => {
      const m = mapped.get(s);
      if (!m) {
        throw Error(
          "Upstream's default for '" + role +
            "' has no Claude Code mapping in vendor/pstack/docs/harness/claude-code.md: " +
            s,
        );
      }
      if (
        !["auto", "inherit-parent"].includes(m) &&
        !(m.split(" ").length === 2 && EFFORTS.includes(m.split(" ")[1]))
      ) throw Error("Invalid default for " + role + ": " + m);
      return m;
    });
    if (roles[role].length > 1 && !panels.includes(role)) {
      throw Error("Unexpected panel role: " + role);
    }
  }
  for (const p of panels) {
    if (!roles[p]) throw Error("Upstream no longer has the panel role " + p);
  }
  return { agent: "claude", panels, roles };
}
export function collectionsCatalog() {
  return {
    collections: loadSources().slice(1).map(({ name: id, entry, folder }) => ({
      id,
      repository: entry.repository,
      commit: entry.commit,
      license: entry.license,
      skills: entry.files.filter((f) =>
        basename(f.path) === "SKILL.md" && f.mode !== "120000"
      ).map((f) => {
        const parts = f.path.split("/"),
          n = basename(dirname(f.path)),
          sourcePath = join(folder, f.path);
        return {
          name: id === "how"
            ? "how-standalone"
            : id + "-" + (parts[0] === "examples"
              ? "example-" + parts[1] + "-"
              : parts[0] === "skills"
              ? "runtime-"
              : "") +
              n,
          originalName: metadata(
            Deno.readTextFileSync(join(ROOT, sourcePath)),
            "name",
            n,
          ),
          sourcePath,
          originalPath: f.path,
        };
      }),
    })),
  };
}
function wrappers() {
  const out: Files = {};
  for (const c of collectionsCatalog().collections) {
    for (const s of c.skills) {
      const path = join("skills", s.name, "SKILL.md");
      const desc = metadata(
        Deno.readTextFileSync(join(ROOT, s.sourcePath)),
        "description",
        "Run " + s.originalName,
      );
      out[path] = encode(
        skillHead(s.name, desc, true) + "# " + s.name +
          "\n\nRead [the collection adapter](../../docs/harness/collections.md), then the " +
          originalLink(relative(dirname(path), s.sourcePath)) +
          ". Follow that full workflow with the runtime mappings. Resolve resources relative to its real source file. Within this collection, original skill name `" +
          s.originalName + "` means this entry point.\n",
      );
    }
  }
  return out;
}
function manifests() {
  const p = readJson<
    { name: string; version: string; description: string; author: object }
  >(join(ROOT, ".claude-plugin/plugin.json"));
  const shared = {
    name: p.name,
    version: p.version,
    description: p.description,
  };
  if (!exists(join(ROOT, "GEMINI.md"))) throw Error("Missing GEMINI.md");
  const orca = orcaManifest(p.version);
  checkOrcaListingImages(orca);
  return {
    ".claude-plugin/marketplace.json": encode(
      jsonText({
        name: p.name,
        description: p.description,
        owner: p.author,
        plugins: [Object.assign({ name: p.name, source: "./" }, shared)],
      }),
    ),
    "gemini-extension.json": encode(
      jsonText({ ...shared, contextFileName: "GEMINI.md" }),
    ),
    "orca-plugin.json": encode(jsonText(orca)),
  };
}
// The Orca plugin's manifest. Orca refuses unknown keys, so only fields from its manifest reference belong here.
function orcaManifest(version: string) {
  return {
    manifestVersion: 2,
    execution: "trusted-worker",
    id: "pstack-orca",
    name: "Unofficial pstack for Orca",
    version,
    description:
      "Unofficial port of Lauren Tan's pstack for Orca. Installs skills for Claude Code, Codex, Gemini CLI, and Antigravity, plus Claude Code subagents. Includes copy links for bot templates.",
    author: { name: "posaune0423", url: "https://github.com/posaune0423" },
    repository: "https://github.com/posaune0423/pstack-orca",
    homepage: "https://github.com/posaune0423/pstack-orca",
    license: "MIT",
    icon: "docs/assets/plugin-icon.png",
    cover: {
      path: "docs/assets/orca/cover.png",
      alt:
        "Unofficial pstack for Orca icon and title beside the Bots tab showing colored bot template tiles.",
    },
    screenshots: [
      {
        name: "bots",
        alt:
          "The Bots tab shows colored bot template tiles, descriptions, and Copy buttons.",
        caption: "Browse bot templates and copy them into Orca.",
      },
      {
        name: "skills",
        alt:
          "The Skills tab shows the Install skills button and the bundled subagents.",
        caption: "Install skills and Claude Code subagents.",
      },
      {
        name: "sources",
        alt:
          "The Sources tab lists upstream projects, pinned revisions, and lock links.",
        caption: "See where the skills and bot templates come from.",
      },
    ].flatMap(({ name, alt, caption }) =>
      (["dark", "light"] as const).map((theme) => ({
        path: `docs/assets/orca/${name}${
          theme === "light" ? "-light" : ""
        }.png`,
        alt,
        caption,
        theme,
      }))
    ),
    engines: { orca: ">=1.4.248" },
    pluginApi: 1,
    main: "orca/main.ts",
    contributes: {
      panels: [{
        id: "pstack-orca",
        title: "pstack-orca",
        icon: "package",
        entry: "orca/panel/index.html",
      }],
      commands: [
        ["install", "Install or update skills"],
        ["status", "Show installed skills"],
        ["uninstall", "Remove installed skills"],
        ["bots", "Show bot copy links"],
      ].map(([id, title]) => ({
        id: "pstack-orca." + id,
        title: "pstack-orca: " + title,
      })),
      statusBarItems: [{
        id: "pstack-orca",
        text: "pstack-orca",
        tooltip: "pstack-orca: Show installed skills",
        command: "pstack-orca.status",
      }],
    },
  };
}
function checkOrcaListingImages(
  { cover, screenshots }: ReturnType<typeof orcaManifest>,
) {
  if (screenshots.length > 6) {
    throw Error("Orca allows at most six screenshots");
  }
  const images = [
    { path: cover.path, minWidth: 800, minHeight: 500, maxKiB: 1024 },
    ...screenshots.map(({ path }) => ({
      path,
      minWidth: 1280,
      minHeight: 800,
      maxKiB: 1536,
    })),
  ];
  const pngHeader = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  let totalBytes = 0;
  for (const { path, minWidth, minHeight, maxKiB } of images) {
    const bytes = Buffer.from(Deno.readFileSync(join(ROOT, path)));
    if (bytes.length > maxKiB * 1024) {
      throw Error(`${path} exceeds Orca's ${maxKiB} KiB limit`);
    }
    if (bytes.length < 24 || !bytes.subarray(0, 16).equals(pngHeader)) {
      throw Error(`${path} must be a PNG with an IHDR chunk`);
    }
    const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
    if (width < minWidth || height < minHeight) {
      throw Error(
        `${path} is ${width}×${height}, below ${minWidth}×${minHeight}`,
      );
    }
    totalBytes += bytes.length;
  }
  if (totalBytes > 8 * 1024 * 1024) {
    throw Error("Orca listing images exceed the combined 8 MiB limit");
  }
}
export function outputs(used = new Set<string>()) {
  const result: Files = {};
  const defaults = encode(jsonText(modelDefaults()));
  for (
    const step of [
      copies(terms(), used),
      {
        [MODEL_DEFAULTS]: defaults,
        "skills/poteto-mode/model-defaults.json": defaults,
      },
      wrappers(),
      Object.fromEntries(
        Object.entries(publishedBots()).map((
          [path, body],
        ) => [path, encode(body)]),
      ),
      bots.outputs(),
      manifests(),
    ]
  ) {
    for (const [path, data] of Object.entries(step)) {
      if (handKey(path) || result[path]) {
        throw Error(
          path +
            " is written by two build steps, or by a build step and by hand",
        );
      }
      result[path] = data;
      if (
        ["SKILL.md", "worker.md"].includes(basename(path)) ||
        path.startsWith("agents/")
      ) {
        const adapter = relative(dirname(path), "docs/harness/runtime.md"),
          line = "Before following this file, read [the runtime adapter](" +
            adapter +
            "). Apply its mappings to host-specific tools, models and paths; retain the remaining workflow." +
            (path.startsWith("skills/")
              ? " If the Skills CLI copy lacks a package file, resolve it from this skill's original path in the source checkout or GitHub commit recorded in the project's `skills-lock.json`."
              : "") +
            "\n\n";
        let [f, b] = splitFront(decode(data), path);
        if (path === "skills/poteto-mode/SKILL.md") {
          const heading = "## Subagents\n\n";
          const modelAdapter = Deno.readTextFileSync(
            join(ROOT, "docs/harness/poteto-models.md"),
          ).trimEnd();
          const command = modelAdapter.match(/^!`([^`]+)`$/m)?.[1];
          if (!command) throw Error("Poteto-mode resolver command is missing");
          if (f === null || !b.includes(heading)) {
            throw Error("Upstream poteto-mode changed its subagent section");
          }
          f += "\nallowed-tools: Bash(" + command + "), PowerShell(" + command +
            ")";
          b = b.replace(heading, () => heading + modelAdapter + "\n\n");
        }
        result[path] = encode(
          f === null
            ? line + b
            : joinFront(f, "\n" + line + b.replace(/^\n+/, "")),
        );
      }
    }
  }
  return result;
}
export function validateVendor(root = ROOT) {
  const sources = loadSources(root);
  const strays = entries(join(root, "vendor/lauren")).filter((n) =>
    !junk.has(n) && !sources.some((s) => s.folder === "vendor/lauren/" + n)
  );
  if (strays.length) {
    throw Error(
      "vendor/lauren/ holds entries that vendor/collections.lock.json does not list: " +
        strays.join(", "),
    );
  }
  for (const { entry, folder, lock } of sources) {
    const dir = join(root, folder);
    for (const f of entry.files) {
      if (blobSha(trackedBytes(join(dir, f.path))) !== f.sha) {
        throw Error(
          "A vendored file differs from its lock: " + join(folder, f.path),
        );
      }
    }
    const allowed = new Set(entry.files.map((f) => f.path));
    const extra = files(dir).map((p) => relative(dir, p)).filter((p) =>
      !allowed.has(p)
    );
    if (extra.length) {
      throw Error(
        folder + "/ holds files that " + lock + " does not list: " +
          extra.join(", "),
      );
    }
  }
}
export function build(check = false, used = new Set<string>()) {
  validateVendor();
  const expected = outputs(used), hand = handWrittenFiles();
  Object.assign(
    expected,
    documents(
      { ...expected, ...hand },
      Object.fromEntries(
        collectionsCatalog().collections.flatMap((c) =>
          c.skills.map((s) => [s.name, c.id])
        ),
      ),
    ),
  );
  const extra = generated.flatMap((d) => files(join(ROOT, d))).map((p) =>
    relative(ROOT, p)
  ).filter((p) => !expected[p] && !hand[p]);
  const stale = Object.entries(expected).filter(([p, data]) =>
    !exists(join(ROOT, p)) ||
    !Buffer.from(data).equals(Deno.readFileSync(join(ROOT, p)))
  ).map(([p]) => p);
  if (check && (extra.length || stale.length)) {
    throw Error("Generated files differ: " + [...stale, ...extra].join(", "));
  }
  if (!check) {
    for (const p of extra) Deno.removeSync(join(ROOT, p));
    for (const [p, data] of Object.entries(expected)) {
      const path = join(ROOT, p);
      save(path, data);
      const src = join(SOURCE, p);
      if (copied.some((d) => p.startsWith(d + "/")) && exists(src)) {
        Deno.chmodSync(path, Deno.statSync(src).mode! & 0o777);
      }
    }
  }
  return Object.keys(expected).length + Object.keys(hand).length;
}
if (import.meta.main) {
  if (Deno.args.includes("--help") || Deno.args.includes("-h")) {
    console.log("Usage: build.ts [--check]");
    Deno.exit(0);
  }
  if (Deno.args.some((a) => a !== "--check")) {
    fail("Usage: build.ts [--check]", 2);
  }
  try {
    const check = Deno.args.includes("--check"), used = new Set<string>();
    console.log(
      (check ? "Verified " : "Generated ") + build(check, used) +
        " portable files",
    );
    const t = terms();
    for (const k of ["terms", "dropBlocks"] as const) {
      t[k].forEach((v, i) => {
        if (!used.has(k + i)) {
          console.log(
            "Unused entry in scripts/host-terms.json: " +
              JSON.stringify("find" in v ? v.find : v.startsWith),
          );
        }
      });
    }
  } catch (e) {
    fail(e);
  }
}
