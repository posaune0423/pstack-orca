// The pstack-orca panel: an HTML frame that asks the plugin's worker (orca/main.ts) for its state and draws it.
// Bot avatars are grok.com's own animation, run by vendor/grok-bot-motion/port.js.
(() => {
  "use strict";
  const ROOT = "../../"; // the plugin folder, from orca/panel/
  const app = document.getElementById("app");
  let state = null;
  let tab = "skills";
  let query = "";
  let busy = false;
  let notice = null;
  let botsView = null; // built once, so the avatars keep running across re-renders

  const ICONS = {
    book:
      '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5v-15Z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/>',
    agent:
      '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 7V4M9 12h.01M15 12h.01"/>',
    external: '<path d="M14 4.5h6v6M20 4.5l-9 9M18 14.5v5H5V6.5h5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    github:
      '<path d="M9 19c-4 1.5-4-2-6-2.5m12 4.5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    copy:
      '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  };
  const icon = (name) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${
      ICONS[name]
    }</svg>`;

  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
      else if (key === "html") el.innerHTML = value;
      else if (key === "style" && typeof value === "object") {
        for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
      } else el.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      el.append(child instanceof Node ? child : document.createTextNode(child));
    }
    return el;
  }

  // Opening a link needs the click that asked for it, so this runs inside the click handler.
  function open(url) {
    if (orca.shell) void orca.shell.openExternal(url);
  }
  const linkButton = (label, url, iconName = "external", cls = "btn small") =>
    h(
      "button",
      { class: cls, type: "button", title: label, onclick: () => open(url) },
      h("span", { class: "icon", html: icon(iconName) }),
      h("span", { class: "label" }, label),
    );

  async function request(name) {
    busy = true;
    render();
    try {
      const next = await orca.plugin.request(name);
      state = next;
      notice = next.summary ? { text: next.summary } : null;
    } catch (error) {
      notice = { text: error?.message ?? String(error), error: true };
    } finally {
      busy = false;
      render();
    }
  }

  function header() {
    const { status, repository } = state;
    return h(
      "div",
      {},
      h(
        "header",
        { class: "hero" },
        h("img", { class: "logo", src: ROOT + state.logo, alt: "pstack" }),
        h(
          "div",
          {},
          h(
            "div",
            { class: "title-row" },
            h("h1", {}, "pstack"),
            h("span", { class: "badge" }, `v${status.version}`),
          ),
          h(
            "p",
            { class: "lede" },
            "Lauren Tan's engineering skills and single-purpose bots, ported to Orca.",
          ),
        ),
      ),
      h(
        "div",
        { class: "links" },
        linkButton("GitHub", repository, "github"),
        linkButton(
          "Changelog",
          `${repository}/blob/main/CHANGELOG.md`,
          "external",
        ),
        linkButton("Releases", `${repository}/releases`, "external"),
      ),
      updateBanner(),
      follows(),
    );
  }

  // A newer release on GitHub, and how it arrives: on its own from Orca's catalog, or by one command.
  function updateBanner() {
    const update = state.update;
    if (!update?.available) return null;
    return h(
      "div",
      { class: "update", role: "status" },
      h("span", { html: icon("download") }),
      h(
        "div",
        {},
        h(
          "p",
          {},
          h("strong", {}, `pstack-orca ${update.latest} is out`),
          ` (this is ${update.current}).`,
        ),
        h(
          "p",
          { class: "muted" },
          "If you installed the plugin from Orca's catalog and automatic plugin updates are on, Orca installs it on its own, 12 hours after it first sees the release. If you installed it from Git, run ",
          h("code", {}, "orca plugin update posaune0423.pstack-orca"),
          ". Your installed skills follow when the plugin restarts.",
        ),
        h(
          "div",
          { class: "update-actions" },
          linkButton("Release notes", update.url, "external"),
        ),
      ),
    );
  }

  // How the contents track their originals, in one sentence, with the evidence one click away.
  function follows() {
    const pstack = state.sources.find((s) => s.name.startsWith("pstack"));
    const recipes = state.sources.find((s) => s.name === "Grok bot recipes");
    return h(
      "div",
      { class: "follows" },
      h("span", { html: icon("check") }),
      h(
        "div",
        {},
        h(
          "p",
          {},
          "Follows the originals: ",
          pstack ? `${pstack.name} (${pstack.detail.split(",")[0]})` : "pstack",
          recipes ? ` and ${recipes.detail.split(",")[0]}.` : ".",
        ),
        h(
          "p",
          { class: "muted" },
          "Every file is copied from a pinned commit or a SHA-256-locked recipe, and CI rebuilds the package and checks it against those locks. ",
          h("button", {
            class: "linkish muted",
            type: "button",
            onclick: () => setTab("sources"),
          }, "See sources"),
        ),
      ),
    );
  }

  function tabs() {
    const entries = [
      ["skills", "Skills", state.skills.length],
      ["bots", "Bots", state.bots.length],
      ["sources", "Sources", state.sources.length],
    ];
    return h(
      "nav",
      { class: "tabs", role: "tablist" },
      entries.map(([id, label, count]) =>
        h(
          "button",
          {
            class: "tab",
            role: "tab",
            type: "button",
            "aria-selected": String(tab === id),
            onclick: () => setTab(id),
          },
          label,
          h("span", { class: "count" }, String(count)),
        )
      ),
    );
  }

  function setTab(next) {
    tab = next;
    render();
  }

  function installCard() {
    const { status } = state;
    const count = status.installed.length;
    const stale = status.installed.some((s) => s.version !== status.version) ||
      (status.libraryVersion !== null &&
        status.libraryVersion !== status.version);
    const changed = status.installed.filter((s) => s.changed);
    const agents = [
      "Claude Code",
      "Codex",
      "Cursor",
      "Gemini CLI",
      ...status.agents.filter((a) => a.present).map((a) =>
        a.agent === "antigravity" ? "Antigravity" : "Grok"
      ),
    ];
    return h(
      "div",
      { class: "card" },
      h(
        "div",
        { class: "install-head" },
        h(
          "div",
          {},
          h(
            "strong",
            {},
            `${state.skills.length} skills · ${state.subagents.length} subagents`,
          ),
          h(
            "span",
            { class: "muted" },
            count
              ? `${count} installed for ${agents.join(", ")}`
              : `For ${agents.join(", ")}`,
          ),
        ),
        count
          ? h(
            "span",
            { class: `badge ${stale ? "warn" : "ok"}` },
            stale ? "Update ready" : "Installed",
          )
          : null,
      ),
      h(
        "div",
        { class: "install-actions" },
        h(
          "button",
          {
            class: "btn primary",
            type: "button",
            disabled: busy,
            onclick: () => request("install"),
          },
          h("span", { class: "icon", html: icon("download") }),
          h(
            "span",
            { class: "label" },
            busy
              ? "Working…"
              : !count
              ? "Install skills"
              : stale
              ? "Update skills"
              : "Reinstall",
          ),
        ),
      ),
      h(
        "p",
        { class: "hint" },
        "Then try ",
        h("code", {}, `/${state.start}`),
        " in Claude Code or ",
        h("code", {}, `$${state.start}`),
        " in Codex, for example to review a pull request.",
      ),
      changed.length
        ? h(
          "div",
          { class: "notice" },
          `Kept as you changed them: ${changed.map((c) => c.name).join(", ")}`,
        )
        : null,
      notice
        ? h(
          "div",
          { class: `notice${notice.error ? " error" : ""}` },
          notice.text,
        )
        : null,
    );
  }

  const rows = (items, iconName) =>
    items.map((item) =>
      h(
        "div",
        { class: "row" },
        h("span", { html: icon(iconName) }),
        h("div", {}, h("b", {}, item.name), h("p", {}, item.description)),
      )
    );

  function skillList() {
    const q = query.trim().toLowerCase();
    const shown = state.skills.filter((s) =>
      !q || s.name.includes(q) || s.description.toLowerCase().includes(q)
    );
    const list = h("div", { class: "list" }, rows(shown, "book"));
    if (!shown.length) {
      list.append(h("div", { class: "empty" }, "No skill matches."));
    }
    return list;
  }

  function skillsView() {
    let list = skillList();
    // Typing replaces only the results, so the field keeps its caret, selection and IME composition.
    const search = h("input", {
      class: "search",
      type: "search",
      placeholder: "Search skills",
      "aria-label": "Search skills",
      value: query,
      oninput: (event) => {
        query = event.target.value;
        const next = skillList();
        list.replaceWith(next);
        list = next;
      },
    });
    return h(
      "div",
      {},
      installCard(),
      h(
        "div",
        { class: "section-title" },
        "Subagents",
        h("span", { class: "muted" }, String(state.subagents.length)),
      ),
      h("div", { class: "list" }, rows(state.subagents, "agent")),
      h(
        "div",
        { class: "section-title" },
        "Skills",
        h("span", { class: "muted" }, String(state.skills.length)),
      ),
      search,
      list,
      state.status.installed.length
        ? h(
          "div",
          { class: "footer-actions" },
          h("button", {
            class: "btn small danger",
            type: "button",
            disabled: busy,
            onclick: () => request("uninstall"),
          }, "Remove from my agents"),
        )
        : null,
    );
  }

  function avatar(bot) {
    const palette = bot.avatar && state.avatars.colors[bot.avatar.color];
    if (!palette || !globalThis.GrokBotMotion) {
      return h(
        "div",
        { class: "tile plain" },
        h("img", { src: ROOT + state.logo, alt: "" }),
      );
    }
    const size = 72;
    const mark = h("span", {
      class: "share-template-mark",
      style: {
        width: `${size}px`,
        height: `${size}px`,
        "--share-coat-light": palette.coat[0],
        "--share-coat-dark": palette.coat[1],
        display: "inline-flex",
      },
    });
    const tile = h("div", {
      class: "tile",
      style: Object.fromEntries(palette.tile.map((c, i) => [`--tile-${i}`, c])),
    }, mark);
    GrokBotMotion.mountGrokBot(mark, {
      shape: bot.avatar.shape,
      size,
      sequence: state.avatars.sequence,
      wallClockPhase: true,
      id: `motion-${bot.id}`,
      className: "marketplace-bot-mark marketplace-bot-mark--flat",
    });
    return tile;
  }

  function buildBots() {
    return h(
      "div",
      {},
      h(
        "p",
        { class: "muted", style: { margin: "0 0 12px" } },
        "Each bot does one job. Copying one brings its instructions and skills into Orca; nothing runs until you set it up.",
      ),
      h(
        "div",
        { class: "bots" },
        state.bots.map((bot) =>
          h(
            "article",
            { class: "bot" },
            avatar(bot),
            h("div", {}, h("h3", {}, bot.name), h("p", {}, bot.summary)),
            bot.needs.length
              ? h(
                "div",
                { class: "chips" },
                bot.needs.map((need) => h("span", { class: "chip" }, need)),
              )
              : null,
            h(
              "div",
              { class: "bot-actions" },
              bot.copy
                ? h(
                  "button",
                  {
                    class: "btn small primary",
                    type: "button",
                    title: "Copy in Orca",
                    onclick: () => open(bot.copy),
                  },
                  h("span", { class: "icon", html: icon("copy") }),
                  h(
                    "span",
                    { class: "label" },
                    h("span", { class: "long" }, "Copy in Orca"),
                    h("span", { class: "short" }, "Copy"),
                  ),
                )
                : h(
                  "button",
                  { class: "btn small", disabled: true },
                  "Coming soon",
                ),
              h("button", {
                class: "btn small ghost square",
                type: "button",
                title: `Original: ${bot.original.label}`,
                "aria-label": `Open the original: ${bot.original.label}`,
                onclick: () => open(bot.original.url),
                html: icon("external"),
              }),
            ),
          )
        ),
      ),
    );
  }

  function sourcesView() {
    const { repository } = state;
    return h(
      "div",
      {},
      h(
        "div",
        { class: "list" },
        state.sources.map((source) =>
          h(
            "div",
            { class: "source" },
            h("b", {}, source.name),
            h(
              "div",
              { class: "source-links" },
              linkButton("Original", source.url),
              linkButton(
                "Lock",
                `${repository}/blob/main/${source.path}`,
                "github",
                "btn small ghost",
              ),
            ),
            h("span", { class: "muted" }, source.detail),
          )
        ),
      ),
      h(
        "p",
        { class: "fineprint" },
        "The build regenerates skills/, agents/ and bots/ from vendor/ and fails if any file differs from its lock. Published bot share links are compared with the originals every day. ",
        h("button", {
          class: "linkish",
          type: "button",
          onclick: () => open(`${repository}/actions`),
        }, "See the checks on GitHub"),
        ".",
      ),
      h(
        "p",
        { class: "fineprint" },
        "Skills and bots: MIT, from Lauren Tan's pstack and published recipes. Bot avatars: grok.com's animation, (c) xAI, kept with attribution outside the MIT license.",
      ),
    );
  }

  // Before the worker has answered once: loading, or what went wrong and a way to try again.
  function renderWaiting() {
    if (!notice?.error) return;
    app.removeAttribute("aria-busy");
    app.replaceChildren(
      h(
        "div",
        { class: "card", role: "alert" },
        h("strong", {}, "pstack-orca could not load"),
        h("div", { class: "notice error" }, notice.text),
        h(
          "div",
          { class: "install-actions" },
          h("button", {
            class: "btn primary",
            type: "button",
            disabled: busy,
            onclick: () => request("state"),
          }, busy ? "Trying again…" : "Try again"),
        ),
      ),
    );
  }

  function render() {
    if (!state) return renderWaiting();
    app.removeAttribute("aria-busy");
    botsView ??= buildBots();
    const body = tab === "skills"
      ? skillsView()
      : tab === "bots"
      ? botsView
      : sourcesView();
    app.replaceChildren(header(), tabs(), body);
  }

  // The worker looks for a new release after it starts and every few hours.
  window.orca?.plugin?.on?.("update", (update) => {
    if (!state) return;
    state.update = update;
    render();
  });

  void request("state");
})();
