// A DOM port of grok.com's animated bot avatar, as its marketplace pages show it. (c) xAI for the behaviour and
// for the factories in modules.js it runs; see NOTICE.md. Not covered by this package's MIT license.
//
// modules.js holds grok.com's module factories verbatim. This file adds the three parts that were React:
//   1. a loader with the two Turbopack calls those factories make: `e.i(id)` imports, `e.s(bindings, id)` exports;
//   2. MotionMark (module 643666 export `e`): the controller its component kept in a ref, unchanged, attached to
//      plain DOM elements in place of React refs and effects;
//   3. what the marketplace page wraps around it: LazyGrokBot (module 275270) and its sequence hook (829375),
//      which step `idle -> happy -> idle -> curious` on the wall clock and stop playing 1.4 s into idle.
// Each part names the original module so a reader can compare the two side by side.
(() => {
  "use strict";

  // React, the React compiler runtime and the JSX runtime. The factories only reach them from React components,
  // which this port replaces; module initialisation calls `forwardRef` once.
  const STUBS = {
    552184: { jsx() {}, jsxs() {}, Fragment: null },
    398962: { c: (n) => new Array(n) },
    122946: { forwardRef: (render) => render },
  };

  // 1. Loader. A factory defines each id it is listed under and each id it names in `e.s([...], id)`.
  function createRuntime(entries, stubs = STUBS) {
    const owner = new Map();
    for (const entry of entries) {
      const [ids, factory] = entry;
      const named = [...factory.toString().matchAll(/\],\s*(\d+)\)/g)].map((
        m,
      ) => Number(m[1]));
      for (const id of [...ids, ...named]) if (!owner.has(id)) owner.set(id, entry);
    }
    const exports = new Map();
    const ran = new Set();
    const exportsOf = (id) => {
      let out = exports.get(id);
      if (!out) exports.set(id, out = {});
      return out;
    };
    function require(id) {
      if (id in stubs) return stubs[id];
      const entry = owner.get(id);
      if (!entry) throw new Error(`grok-bot-motion: no module ${id}`);
      if (!ran.has(entry)) {
        ran.add(entry);
        const [ids, factory] = entry;
        factory({
          i: require,
          // Bindings are `name, 0, value` or `name, getter`.
          s(bindings, target = ids[0]) {
            const out = exportsOf(target);
            for (let k = 0; k < bindings.length;) {
              const name = bindings[k];
              if (bindings[k + 1] === 0) {
                Object.defineProperty(out, name, {
                  value: bindings[k + 2],
                  enumerable: true,
                  configurable: true,
                  writable: true,
                });
                k += 3;
              } else {
                Object.defineProperty(out, name, {
                  get: bindings[k + 1],
                  enumerable: true,
                  configurable: true,
                });
                k += 2;
              }
            }
          },
        });
      }
      return exportsOf(id);
    }
    return require;
  }

  const require = createRuntime(globalThis.GROK_BOT_MOTION_MODULES);
  const n = require(158696); // createMotionCharacter as `f`
  const i = require(116492); // canvas scale `R`, avatar fill `S`
  const o = require(264605); // gaze `d`
  const g = require(43321); // frame to element tree `p`
  const f = require(439095); // default fill `w`
  const performer = require(501111).f; // `h` in module 643666
  const motion = require(708982); // the public API the page imports lazily

  // 2. MotionMark, module 643666.
  const m = new WeakMap();
  function k(e) {
    return {
      id: e.id,
      body: e.body,
      appearance: e.appearance,
      state: e.state,
      clip: e.clip ?? null,
      morph: e.morph ?? null,
      size: e.size,
      fill: e.fill ?? f.w,
      resolution: e.resolution,
      maxFrameRate: e.maxFrameRate ?? 60,
      isPlaying: e.isPlaying ?? !0,
      isEmphasized: e.isEmphasized ?? !1,
      isFollowingPointer: e.isFollowingPointer ?? !1,
      isStatic: e.isStatic ?? !1,
      isProof: e.isProof ?? !1,
    };
  }
  function hostStyle(e, t) {
    return {
      display: "inline-block",
      position: "relative",
      flexShrink: 0,
      width: e,
      height: e,
      lineHeight: 0,
      ...t,
    };
  }
  function canvasStyle(e) {
    const t = `${100 * i.R(e)}%`;
    return {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: t,
      height: t,
      transform: "translate(-50%, -50%)",
      pointerEvents: "none",
    };
  }
  function seedOf(e) {
    let t = 0x811c9dc5;
    for (let s = 0; s < e.length; s++) t = Math.imul(t ^ e.charCodeAt(s), 0x1000193);
    return t >>> 0;
  }
  // Writes an element tree into `e`, reusing the elements when only attribute values changed.
  function paint(e, t) {
    let s, a;
    const names = [], values = [];
    (function walk(t, s, a) {
      for (const [e, n] of (s.push(t.tag), Object.entries(t.attrs))) {
        s.push(e), a.push(String(n));
      }
      for (const n of t.children) walk(n, s, a);
      s.push("/");
    })(t, names, values);
    const kept = m.get(e);
    if (
      null != kept && e.firstChild === kept.root &&
      (s = kept.names,
        a = names,
        s.length === a.length && s.every((e, t) => e === a[t]))
    ) {
      for (let e = 0; e < values.length; e++) {
        values[e] !== kept.values[e] && (kept.slots[e].value = values[e]);
      }
      kept.values = values;
      return;
    }
    const root = (function build(t, s) {
      const a = t.createElementNS("http://www.w3.org/2000/svg", s.tag);
      for (const [e, t] of Object.entries(s.attrs)) a.setAttribute(e, String(t));
      for (const n of s.children) a.append(build(t, n));
      return a;
    })(e.ownerDocument, t);
    e.replaceChildren(root);
    const slots = [root, ...root.querySelectorAll("*")].flatMap((e) => [
      ...e.attributes,
    ]);
    m.set(e, { root, names, slots, values });
  }

  // The controller MotionMark created once per instance (`et.current ??= ...`), unchanged.
  function createMotionMark(M) {
    let z = k(M);
    const E = "function" == typeof window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const F = () => z.isPlaying && !(z.isStatic || E);
    const P = n.f({ body: z.body });
    const W = void 0 === z.state ? null : performer(P, z.state, {
      seed: seedOf(M.seed ?? M.id),
      isCompact: "number" != typeof z.size || z.size < 48,
      isResting: !F(),
    });
    let j = "number" == typeof z.size ? z.size : 0,
      O = null,
      L = null,
      G = null,
      N = null,
      T = null;
    const $ = () => {
      const e = O?.canvas,
        { appearance: t, fill: s, isProof: a, resolution: n } = z,
        r = n ?? Math.round(j * i.R(s) * 100) / 100;
      null == e || r <= 0 || paint(
        e,
        g.p(P.frame(), t, r, z.id, {
          isProof: a,
          displaySize: j > 0 ? j : r,
          extent: "100%",
        }),
      );
    };
    const H = () => {
      if (z.isStatic || E) {
        P.pause(), P.seek(0);
        for (let e = 0; e < 60; e++) P.advance(.1);
        $();
        return;
      }
      $(), L?.wake();
    };
    const K = (e) => {
      const { size: t } = z;
      if ("number" == typeof t) return j = t, W?.setCompact(t < 48), H(), null;
      if ("u" < typeof ResizeObserver) return null;
      const s = new ResizeObserver((e) => {
        const t = e.at(-1)?.contentRect.width ?? 0;
        t !== j && (j = t, W?.setCompact(t < 48), H());
      });
      return s.observe(e), () => s.disconnect();
    };
    const U = (e) => {
      if (P.setGazeAlways(z.isFollowingPointer), !z.isFollowingPointer) {
        return null;
      }
      const t = (t) => {
        P.setGaze(o.d(e.getBoundingClientRect(), { x: t.clientX, y: t.clientY })),
          L?.wake();
      };
      return window.addEventListener("pointermove", t, { passive: !0 }), () => {
        window.removeEventListener("pointermove", t), P.setGaze(null), L?.wake();
      };
    };
    const V = (e) => {
      if (z.isStatic || E) return null;
      let t = 1e3 / Math.max(1, z.maxFrameRate), s = 0, a = 0, n = !1, i = !0;
      const o = (e) => {
          if (s = 0, e - a < t - 1) {
            s = requestAnimationFrame(o);
            return;
          }
          const i = (e - a) / 1e3;
          if (
            a = e,
              document.hidden || (F() && W?.advance(i), P.advance(i)),
              $(),
              !F() && P.isSettled
          ) {
            n = !1;
            return;
          }
          s = requestAnimationFrame(o);
        },
        r = () => {
          !n && i && (n = !0, a = performance.now(), s = requestAnimationFrame(o));
        },
        l = "u" < typeof IntersectionObserver
          ? null
          : new IntersectionObserver((e) => {
            (i = e.at(-1)?.isIntersecting ?? !0)
              ? r()
              : (cancelAnimationFrame(s), s = 0, n = !1);
          });
      return l?.observe(e), L = { wake: r }, r(), () => {
        cancelAnimationFrame(s), l?.disconnect(), L = null;
      };
    };
    const X = () => {
      T?.(), N?.(), G?.(), T = null, N = null, G = null, O = null;
    };
    const Y = (e) => {
      const t = z;
      z = k({ ...z, ...e });
      const s = (e) => !Object.is(t[e], z[e]),
        a = t.isStatic || E,
        n = t.isPlaying && !a;
      s("body") && (P.setBody(z.body, { isInstant: z.isStatic || E }), H()),
        s("clip") &&
        (null == W && null != z.clip && P.load(z.clip, { isPlaying: F() }), H()),
        s("morph") &&
        (null == W && P.setMorph(z.morph, { isInstant: z.isStatic || E }), H()),
        s("state") && (void 0 !== z.state && W?.setState(z.state), H()),
        s("isEmphasized") && (W?.setEmphasis(z.isEmphasized), H()),
        n !== F() &&
        (null != W ? W.setResting(!F()) : F() ? P.play() : P.pause(), H()),
        a && !(z.isStatic || E) && null != W && (F() ? P.play() : P.rest()),
        (s("appearance") || s("fill") || s("resolution") || s("isProof")) && H(),
        s("size") && (G?.(), G = null == O ? null : K(O.host)),
        s("isFollowingPointer") &&
        (N?.(),
          N = null,
          null == O ? P.setGazeAlways(z.isFollowingPointer) : N = U(O.host)),
        (a !== (z.isStatic || E) || s("maxFrameRate")) &&
        (T?.(), T = null == O ? null : V(O.host));
    };
    P.setBody(z.body, { isInstant: z.isStatic || E }),
      null == W && null != z.clip && P.load(z.clip, { isPlaying: F() }),
      null == W && P.setMorph(z.morph, { isInstant: z.isStatic || E }),
      W?.setEmphasis(z.isEmphasized),
      null != W ? W.setResting(!F()) : F() ? P.play() : P.pause(),
      P.setGazeAlways(z.isFollowingPointer);
    return {
      attach: (e) => (X(),
        O = e,
        H(),
        G = K(e.host),
        N = U(e.host),
        T = V(e.host),
        () => {
          O === e && X();
        }),
      update: Y,
      setState: (e) => Y({ state: e }),
      setBody: (e) => Y({ body: e }),
      setPlaying: (e) => Y({ isPlaying: e }),
      setExpression: (e, t) => {
        P.setExpression(e, t), H();
      },
      blink: () => {
        P.blink(), H();
      },
      look: (e) => {
        P.look(e), H();
      },
      restart: () => {
        P.seek(0), P.play(), H();
      },
      poke: (e, t) => {
        E || (P.poke(e, t), H());
      },
      gaze: (e) => {
        E || (P.setGaze(e), H());
      },
    };
  }

  const styled = (tag, style, attrs = {}) => {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(style)) {
      el.style[key] = typeof value === "number" ? `${value}px` : value;
    }
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  };

  // MotionMark's DOM: a host span sized to the mark and the canvas span the controller paints into.
  function mountMotionMark(parent, props) {
    const host = styled("span", hostStyle(props.size, props.style), {
      "aria-hidden": "true",
    });
    if (props.className) host.className = props.className;
    const canvas = styled("span", canvasStyle(props.fill ?? f.w));
    host.append(canvas);
    parent.append(host);
    const controller = createMotionMark(props);
    const detach = controller.attach({ host, canvas });
    return { controller, detach, host };
  }

  // 3a. The sequence hook, module 829375: which step of `sequence` the wall clock is in.
  function step(e, t) {
    let r = e.slice(t), n = r.reduce((e, t) => e + t.ms, 0), i = Date.now() % n;
    for (const [e, n] of r.entries()) {
      if (i < n.ms) return { step: t + e, remainingMs: n.ms - i };
      i -= n.ms;
    }
    return { step: t, remainingMs: r[0].ms };
  }

  // 3b. LazyGrokBot, module 275270, with the props a marketplace page passes: shape, size, sequence, wallClockPhase.
  // A page instance gets its id from React's useId; pass the same `id` to reproduce one, or any string.
  function mountGrokBot(parent, options) {
    const {
      shape = "blob",
      size,
      sequence = [],
      loopFrom = 0,
      wallClockPhase = false,
      state: fixedState,
      id = "motion-grok-bot",
      className,
    } = options;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const outer = styled("span", size ? { width: size, height: size } : {}, {});
    outer.className = className ? `grok-bot-lazy ${className}` : "grok-bot-lazy";
    const inner = styled("span", {
      position: "relative",
      display: "block",
      width: size ?? "100%",
      height: size ?? "100%",
    });
    outer.append(inner);
    parent.append(outer);

    let current = sequence.length && wallClockPhase ? step(sequence, loopFrom).step : 0;
    const stateNow = () =>
      reduced || 0 === sequence.length
        ? fixedState ?? "idle"
        : sequence[Math.min(current, sequence.length - 1)].state;
    // In idle, LazyGrokBot stops playing 1.4 s after it got there; it starts out settled.
    let state = stateNow();
    let settled = state === "idle";
    let settleTimer = 0;
    const playing = () => !(state === "idle" && settled);
    const mark = mountMotionMark(inner, {
      id,
      appearance: appearance(),
      body: motion.motionBodyForShape(shape),
      fill: motion.MOTION_AVATAR_FILL,
      size,
      state,
      isPlaying: playing(),
      isFollowingPointer: false,
    });
    const render = () => {
      const next = stateNow();
      if (next !== "idle") settled = false;
      if (next !== state) {
        clearTimeout(settleTimer);
        if (next === "idle") {
          settleTimer = setTimeout(() => {
            settled = true;
            mark.controller.update({ isPlaying: playing() });
          }, 1400);
        }
      }
      state = next;
      mark.controller.update({ state, isPlaying: playing() });
    };
    let timer = 0;
    const schedule = () => {
      if (reduced || 0 === sequence.length) return;
      if (wallClockPhase) {
        const t = step(sequence, loopFrom);
        current = t.step, render();
        timer = setTimeout(() => {
          current = t.step + 1 >= sequence.length ? loopFrom : t.step + 1;
          render(), schedule();
        }, t.remainingMs);
        return;
      }
      timer = setTimeout(() => {
        current = current + 1 >= sequence.length ? loopFrom : current + 1;
        render(), schedule();
      }, sequence[Math.min(current, sequence.length - 1)].ms);
    };
    schedule();
    return {
      element: outer,
      destroy() {
        clearTimeout(timer), clearTimeout(settleTimer), mark.detach(), outer.remove();
      },
    };
  }

  // LazyGrokBot computes this once, when the motion module loads.
  let cached = null;
  function appearance() {
    return cached ??= motion.motionCssAppearance("var(--fg)", "var(--bg)");
  }

  globalThis.GrokBotMotion = {
    mountGrokBot,
    mountMotionMark,
    createMotionMark,
    motion,
    require,
    createRuntime,
  };
})();
