/* core.js · the DSA namespace and two APIs every screen uses:
 *   DSA.util    escaping and the html`` tag, DOM helpers, event delegation, local dates
 *               ("YYYY-MM-DD"), formatting, a seeded random generator, downloads, clipboard
 *   DSA.course  read-only lookups into the course data (DSA.C): modules, sessions, lessons,
 *               patterns, problems, links
 * Plain script (no modules, no eval). Reference: docs/APP-API.md. */
(function () {
  "use strict";
  const DSA = (window.DSA = window.DSA || {});
  DSA.screens = DSA.screens || {};

  // ------------------------------------------------------------ escaping and html``
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC[c]);

  /** Markup that is already safe. html`` returns it; String(x) or innerHTML = x unwraps it. */
  class SafeHTML {
    constructor(s) { this.s = s; }
    toString() { return this.s; }
  }
  const raw = s => (s instanceof SafeHTML ? s : new SafeHTML(s == null ? "" : String(s)));
  const isSafe = v => v instanceof SafeHTML;
  function part(v) {
    if (v == null || v === false) return "";
    if (v instanceof SafeHTML) return v.s;
    if (Array.isArray(v)) return v.map(part).join("");
    return esc(v);
  }
  /** Tagged template: interpolated values are escaped unless they are SafeHTML (raw(),
   *  html``, DSA.ui.*). Arrays are joined; null, undefined and false render nothing. */
  function html(strings, ...vals) {
    let out = strings[0];
    for (let i = 0; i < vals.length; i++) out += part(vals[i]) + strings[i + 1];
    return new SafeHTML(out);
  }
  /** attrs({ id: "a", disabled: true, hidden: false, "aria-label": "x" }) → safe attribute string. */
  function attrs(obj) {
    let out = "";
    for (const [k, v] of Object.entries(obj || {})) {
      if (v == null || v === false) continue;
      out += v === true ? " " + k : ` ${k}="${esc(v)}"`;
    }
    return new SafeHTML(out);
  }
  /** Removes tags from authored HTML (for search text and summaries). */
  function stripTags(s) {
    return String(s == null ? "" : s)
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
      .replace(/\s+/g, " ").trim();
  }

  // ------------------------------------------------------------ DOM helpers
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  /** Sets innerHTML from a string or SafeHTML and returns the node. */
  function setHTML(node, content) { node.innerHTML = String(content == null ? "" : content); return node; }
  /** Builds one element from markup: frag(html`<li>…</li>`) → the first element. */
  function frag(content) {
    const t = document.createElement("template");
    t.innerHTML = String(content).trim();
    return t.content.firstElementChild;
  }
  /**
   * Event delegation: on(root, "click", "[data-action]", (event, matched) => …).
   * The selector is optional: on(root, "input", fn). Returns a function that removes the
   * listener; pass { signal } (for example the router's ctx.signal) to remove it automatically.
   */
  function on(root, type, selector, fn, opts) {
    if (typeof selector === "function") { opts = fn; fn = selector; selector = null; }
    const handler = e => {
      if (!selector) return fn.call(root, e, root);
      const t = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
      const hit = t && t.closest(selector);
      if (hit && (root === document || root === window || root.contains(hit))) fn.call(hit, e, hit);
    };
    root.addEventListener(type, handler, opts);
    return () => root.removeEventListener(type, handler, opts);
  }
  /** A tiny event emitter: const bus = emitter(); bus.on("x", fn) → off(); bus.emit("x", data). */
  function emitter() {
    const map = new Map();
    return {
      on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => map.get(type).delete(fn); },
      emit(type, data) {
        for (const fn of Array.from(map.get(type) || [])) {
          try { fn(data); } catch (e) { console.error("DSA: listener for \"" + type + "\" failed", e); }
        }
      }
    };
  }

  // ------------------------------------------------------------ numbers and text
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const pct = (part, whole) => (whole > 0 ? Math.round((100 * part) / whole) : 0);
  const sum = (arr, fn) => (arr || []).reduce((a, x, i) => a + (fn ? fn(x, i) : x), 0);
  const uniq = arr => Array.from(new Set(arr));
  const pad2 = n => String(n).padStart(2, "0");
  function sortBy(arr, key) {
    const f = typeof key === "function" ? key : x => x[key];
    return arr.slice().sort((a, b) => { const x = f(a), y = f(b); return x < y ? -1 : x > y ? 1 : 0; });
  }
  /** groupBy(list, fn) → { key: [items] } (keys in first-seen order). */
  function groupBy(arr, key) {
    const f = typeof key === "function" ? key : x => x[key];
    const out = {};
    for (const x of arr || []) { const k = f(x); (out[k] || (out[k] = [])).push(x); }
    return out;
  }
  /** plural(3, "session") → "3 sessions"; plural(1, "box", "boxes") → "1 box". */
  const plural = (n, one, many) => `${fmtNum(n)} ${n === 1 ? one : many || one + "s"}`;
  const fmtNum = n => (typeof n === "number" && isFinite(n) ? n.toLocaleString("en-GB") : String(n));
  /** formatMinutes(95) → "1 h 35 min"; formatMinutes(40) → "40 min"; formatMinutes(120) → "2 h". */
  function formatMinutes(min) {
    const m = Math.max(0, Math.round(Number(min) || 0));
    if (m < 60) return m + " min";
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${h} h ${r} min` : `${h} h`;
  }
  /** formatClock(75) → "1:15"; formatClock(3725) → "1:02:05". */
  function formatClock(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? `${h}:${pad2(m)}:${pad2(r)}` : `${m}:${pad2(r)}`;
  }
  /** slug("Binary search on the answer") → "binary-search-on-the-answer". */
  const slug = s => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  /**
   * Normalises a typed answer for comparison: case, spaces, Unicode minus and dashes, × and
   * a trailing full stop are ignored ("Sum − K" equals "sum-k"). AUTHORING §3.1 relies on it.
   */
  function normAnswer(s) {
    return String(s == null ? "" : s)
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\u2212\u2010-\u2015]/g, "-")
      .replace(/\u00d7/g, "x")
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
      .replace(/\s+/g, "")
      .replace(/\.$/, "");
  }
  /** uid("att") → "att-lq2x9k4f8c" (unique enough for stored ids and DOM ids). */
  let uidCounter = 0;
  function uid(prefix) {
    const r = Math.floor(Math.random() * 1679616).toString(36).padStart(4, "0");
    return (prefix ? prefix + "-" : "") + Date.now().toString(36) + r + (uidCounter++ % 1296).toString(36);
  }
  function debounce(fn, ms) {
    let t = null, args = null, self = null;
    const run = () => { t = null; const a = args; args = null; fn.apply(self, a); };
    const d = function (...a) { args = a; self = this; if (t) clearTimeout(t); t = setTimeout(run, ms); };
    d.flush = () => { if (t) { clearTimeout(t); run(); } };
    d.cancel = () => { if (t) clearTimeout(t); t = null; args = null; };
    d.pending = () => t !== null;
    return d;
  }
  /** Deep copy of plain data (state, content entries). */
  const clone = v => (v == null ? v : typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v)));
  function parseJSON(text) { try { return { ok: true, value: JSON.parse(text) }; } catch (e) { return { ok: false, error: e }; } }
  /** get(obj, "settings.theme") and set(obj, "settings.theme", "dark") for dotted paths. */
  function getPath(obj, path) { return String(path).split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  function setPath(obj, path, value) {
    const keys = String(path).split("."), last = keys.pop();
    let o = obj;
    for (const k of keys) { if (o[k] == null || typeof o[k] !== "object") o[k] = {}; o = o[k]; }
    o[last] = value;
    return obj;
  }

  // ------------------------------------------------------------ dates (local calendar days)
  // Dates are stored as local "YYYY-MM-DD" strings. Parsing uses local noon, so adding days
  // never trips over daylight-saving changes.
  const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
  const iso = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const todayISO = () => iso(new Date());
  function parseISO(s) {
    if (s instanceof Date) return new Date(s.getFullYear(), s.getMonth(), s.getDate(), 12);
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
    return d.getMonth() === +m[2] - 1 ? d : null;          // rejects 2026-02-30
  }
  const isISODate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !!parseISO(s);
  function addDays(s, n) { const d = parseISO(s); if (!d) return null; d.setDate(d.getDate() + n); return iso(d); }
  /** Whole days from a to b (positive when b is later). */
  function diffDays(a, b) {
    const A = parseISO(a), B = parseISO(b);
    if (!A || !B) return NaN;
    return Math.round((Date.UTC(B.getFullYear(), B.getMonth(), B.getDate()) - Date.UTC(A.getFullYear(), A.getMonth(), A.getDate())) / 864e5);
  }
  /** The Monday of the week that contains s (weeks run Monday to Sunday). */
  function weekStart(s) { const d = parseISO(s); if (!d) return null; return addDays(iso(d), -((d.getDay() + 6) % 7)); }
  /** "mon" … "sun" for a date. */
  function dayKey(s) { const d = parseISO(s); return d ? DAY_KEYS[(d.getDay() + 6) % 7] : null; }
  const fmtCache = {};
  const fmtWith = (opts, d) => { const k = JSON.stringify(opts); return (fmtCache[k] || (fmtCache[k] = new Intl.DateTimeFormat("en-GB", opts))).format(d); };
  /** fmtDate("2026-01-05") → "Mon 5 Jan 2026"; fmtDate(s, { long: true }) → "Monday 5 January 2026". */
  function fmtDate(s, o = {}) {
    const d = parseISO(s); if (!d) return "";
    return o.long ? fmtWith({ weekday: "long", day: "numeric", month: "long", year: "numeric" }, d)
      : fmtWith({ weekday: o.noWeekday ? undefined : "short", day: "numeric", month: "short", year: "numeric" }, d);
  }
  /** fmtShort("2026-01-05") → "5 Jan". */
  function fmtShort(s) { const d = parseISO(s); return d ? fmtWith({ day: "numeric", month: "short" }, d) : ""; }
  /** fmtMonth("2026-01-05") → "January 2026". */
  function fmtMonth(s) { const d = parseISO(s); return d ? fmtWith({ month: "long", year: "numeric" }, d) : ""; }
  /** fmtDateTime(isoTimestamp or ms) → "5 Jan 2026, 19:05". */
  function fmtDateTime(t) {
    const d = new Date(t); if (isNaN(d)) return "";
    return fmtWith({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }, d);
  }
  /** relDay("2026-01-06", "2026-01-05") → "tomorrow"; also "today", "yesterday", "in 3 days", "3 days ago". */
  function relDay(s, from) {
    const n = diffDays(from || todayISO(), s);
    if (isNaN(n)) return "";
    if (n === 0) return "today";
    if (n === 1) return "tomorrow";
    if (n === -1) return "yesterday";
    return n > 0 ? `in ${n} days` : `${-n} days ago`;
  }

  // ------------------------------------------------------------ seeded random numbers
  function hashSeed(seed) {
    if (typeof seed === "number" && isFinite(seed)) return seed >>> 0;
    let h = 0x811c9dc5; const s = String(seed);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  /**
   * rng(seed) → a function returning floats in [0, 1) (mulberry32), deterministic per seed
   * (numbers or strings such as "week-12"). Helpers: r.int(n) in [0, n), r.int(lo, hi)
   * inclusive, r.pick(list), r.shuffle(list) (returns a shuffled copy).
   */
  function rng(seed) {
    let a = hashSeed(seed);
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = (lo, hi) => (hi === undefined ? Math.floor(next() * lo) : lo + Math.floor(next() * (hi - lo + 1)));
    next.pick = list => list[Math.floor(next() * list.length)];
    next.shuffle = list => { const x = list.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    return next;
  }

  // ------------------------------------------------------------ files and clipboard
  /** Saves text, bytes or a Blob as a file (no network: a blob: URL and an <a download>). */
  function download(name, data, mime) {
    const type = mime || (typeof data === "string" ? "text/plain;charset=utf-8" : "application/octet-stream");
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.rel = "noopener"; a.hidden = true;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  }
  /** Copies text to the clipboard. Resolves true on success. */
  async function copy(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(String(text)); return true; }
    } catch (e) { /* fall back below */ }
    const active = document.activeElement;
    const ta = document.createElement("textarea");
    ta.value = String(text); ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.top = "0"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    if (active && active.focus) active.focus({ preventScroll: true });
    return ok;
  }
  /** Reads a File chosen in an <input type="file"> as text. */
  const readFile = file => (file && file.text ? file.text() : new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); }));
  /** True when motion should be reduced (setting or system preference, see shell.js). */
  const reducedMotion = () => document.body.classList.contains("reduce-motion");

  DSA.util = {
    esc, html, raw, isSafe, attrs, stripTags, SafeHTML,
    $, $$, on, setHTML, frag, emitter,
    clamp, pct, sum, uniq, sortBy, groupBy, plural, fmtNum, formatMinutes, formatClock, slug, normAnswer, uid, debounce, clone, parseJSON, getPath, setPath, pad2,
    DAY_KEYS, DAY_NAMES, iso, todayISO, parseISO, isISODate, addDays, diffDays, weekStart, dayKey, fmtDate, fmtShort, fmtMonth, fmtDateTime, relDay,
    rng, hashSeed, download, copy, readFile, reducedMotion
  };

  // ------------------------------------------------------------ DSA.course: lookups into DSA.C
  const SESSION_KIND = [
    [/^m\d\d-l\d+$/, "lesson"], [/^m\d\d-p\d+$/, "practice"], [/^m\d\d-diag$/, "diagnostic"],
    [/^m\d\d-cp$/, "checkpoint"], [/^m\d\d-oa$/, "assessment"], [/^wk-\d+$/, "weekly"], [/^rp-\d+$/, "repair"]
  ];
  const sessionKind = id => { for (const [re, k] of SESSION_KIND) if (re.test(id)) return k; return null; };
  const PROBLEM_ID = /^(P\d{4}|CSES\d+|ATDP[A-Z]|RS\d\d)$/;
  let index = null;
  function build() {
    const C = DSA.C || {};
    if (index && index.C === C) return index;
    const o = C.outline || {};
    const sessions = new Map(), order = [], lessons = new Map();
    for (const m of o.modules || []) {
      const parts = {};
      for (const l of m.lessons || []) { parts[l.id] = Object.assign({ kind: "lesson" }, l); lessons.set(l.id, Object.assign({ module: m.id }, l)); }
      for (const p of m.practice || []) parts[p.id] = Object.assign({ kind: "practice" }, p);
      for (const k of ["diagnostic", "checkpoint", "assessment"]) if (m[k]) parts[m[k].id] = Object.assign({ kind: k }, m[k]);
      for (const sid of m.sessions || []) {
        const s = Object.assign({ id: sid, kind: sessionKind(sid), title: sid }, parts[sid], { module: m.id, moduleNum: m.num, phase: m.phase, index: order.length });
        sessions.set(sid, s); order.push(s);
      }
    }
    index = {
      C, sessions, order, lessons,
      modules: new Map((o.modules || []).map(m => [m.id, m])),
      patterns: new Map((o.patterns || []).map(p => [p.id, p])),
      originals: new Map((o.originals || []).map(p => [p.id, p])),
      extras: new Map((Array.isArray(C.extras) ? C.extras : []).map(x => [x.id, x]))
    };
    return index;
  }
  DSA.course = {
    /** Phases from the outline: [{ id, title, modules, sessions, focus, checkpoint }]. */
    phases: () => ((DSA.C && DSA.C.outline && DSA.C.outline.phases) || []),
    phase: n => DSA.course.phases().find(p => p.id === n) || null,
    /** Outline module entries in order. */
    modules: () => Array.from(build().modules.values()),
    module: mid => build().modules.get(mid) || null,
    /** Authored module content (DSA.C.modules[mid]) or null while it is not written yet. */
    moduleContent: mid => ((DSA.C && DSA.C.modules && DSA.C.modules[mid]) || null),
    /** The 175 module sessions in plan order: [{ id, kind, title, module, moduleNum, phase, index, ... }]. */
    sessions: () => build().order,
    session(id) {
      const s = build().sessions.get(id);
      if (s) return s;
      const k = sessionKind(id);
      if (k === "weekly") return { id, kind: k, title: "Weekly session, week " + id.slice(3), week: +id.slice(3) };
      if (k === "repair") return { id, kind: k, title: "Retry and repair, week " + id.slice(3), week: +id.slice(3) };
      return null;
    },
    sessionKind,
    totalSessions: () => build().order.length,
    /** Outline lesson entry plus { module, content } (content is null until authored). */
    lesson(lid) {
      const l = build().lessons.get(lid);
      if (!l) return null;
      const mc = DSA.course.moduleContent(l.module);
      return Object.assign({}, l, { content: (mc && mc.lessons && mc.lessons[lid]) || null });
    },
    pattern: id => build().patterns.get(id) || null,
    patterns: () => Array.from(build().patterns.values()),
    patternName: id => { const p = build().patterns.get(id); return p ? p.name : id; },
    /** A core page, an extra-bank entry or an original's brief, with kind "core" | "extra" | "original". */
    problem(pid) {
      const C = DSA.C || {};
      if (C.problems && C.problems[pid]) return Object.assign({ kind: "core" }, C.problems[pid]);
      const x = build().extras.get(pid);
      if (x) return Object.assign({ kind: "extra" }, x);
      const o = build().originals.get(pid);
      if (o) return Object.assign({ kind: "original", source: "Rail Saathi original" }, o);
      return null;
    },
    isProblemId: id => PROBLEM_ID.test(String(id || "")),
    /** The hash route for an id: module, lesson, session, problem; null when unknown. */
    link(id) {
      id = String(id || "");
      if (/^m\d\d$/.test(id)) return "#/learn/" + id;
      if (/^m\d\d-l\d+$/.test(id)) return "#/learn/" + id.slice(0, 3) + "/" + id;
      if (sessionKind(id)) return "#/session/" + id;
      if (PROBLEM_ID.test(id) || DSA.course.problem(id)) return "#/problem/" + id;
      return null;
    },
    /** A readable label for an id: "Lesson 5.4 Prefix sums…", "LeetCode 560 Subarray Sum Equals K". */
    label(id) {
      id = String(id || "");
      if (/^m\d\d$/.test(id)) { const m = DSA.course.module(id); return m ? `M${m.num} ${m.title}` : id; }
      const s = DSA.course.session(id);
      if (s) return s.kind === "lesson" ? `Lesson ${s.num} ${s.title}` : s.title;
      const p = DSA.course.problem(id);
      if (p) return [p.source, p.title].filter(Boolean).join(" · ");
      return id;
    },

    // ---------- pace (a quick estimate for Welcome and Settings; DSA.plan is the authority)
    /** outline.paces: { light: { label, perWeek, days }, standard, intensive }. */
    paces: () => ((DSA.C && DSA.C.outline && DSA.C.outline.paces) || {}),
    /**
     * Sessions per weekday for settings.pace ({ mon: 1, …, sat: 2, … }). Named paces put the
     * weekly day's two sessions on settings.weeklyDay (swapping with Saturday); custom is as set.
     */
    paceDays(settings, paceId) {
      const s = settings || {};
      const id = paceId || s.pace || "standard";
      if (id === "custom") return Object.assign({}, s.custom);
      const all = DSA.course.paces();
      const p = all[id] || all.standard;
      const days = Object.assign({ mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 1 }, p && p.days);
      const wd = s.weeklyDay || "sat";
      if (wd !== "sat" && days[wd] != null) { const t = days.sat; days.sat = days[wd]; days[wd] = t; }
      return days;
    },
    /** { days, perWeek, moduleSlots, weeklyDay }: the weekly day's first two sessions are the weekly and retry-and-repair sessions. */
    weekShape(settings, paceId) {
      const days = DSA.course.paceDays(settings, paceId);
      const wd = (settings && settings.weeklyDay) || "sat";
      const perWeek = sum(DAY_KEYS, k => +days[k] || 0);
      return { days, perWeek, moduleSlots: Math.max(0, perWeek - Math.min(2, +days[wd] || 0)), weeklyDay: wd };
    },
    /**
     * estimate(settings, startDate) → { weeks, finish, perWeek, moduleSlots }: walks the days from
     * the start date (quiet weeks at the Light pace, interview-mode weeks at half the module
     * slots) until every module session has a slot. weeks is total ÷ module slots per week.
     */
    estimate(settings, startDate) {
      const s = settings || {};
      const total = DSA.course.totalSessions() || 175;
      const normal = DSA.course.weekShape(s), light = DSA.course.weekShape(s, "light");
      const out = { total, perWeek: normal.perWeek, moduleSlots: normal.moduleSlots, weeks: normal.moduleSlots ? Math.round(total / normal.moduleSlots) : null, finish: null };
      if (!normal.moduleSlots) return out;
      const quiet = new Set(s.quietWeeks || []);
      const ivWeek = isISODate(s.interviewDate) ? weekStart(s.interviewDate) : null;
      const ivSpan = s.interviewWeeks || 4;
      let day = isISODate(startDate) ? startDate : todayISO(), done = 0;
      for (let guard = 0; guard < 3660; guard++) {
        const ws = weekStart(day), shape = quiet.has(ws) ? light : normal, k = dayKey(day);
        let slots = (+shape.days[k] || 0) - (k === shape.weeklyDay ? Math.min(2, +shape.days[k] || 0) : 0);
        if (ivWeek) { const before = diffDays(ws, ivWeek) / 7; if (before >= 0 && before < ivSpan) slots /= 2; }
        done += slots;
        if (done >= total - 1e-9) { out.finish = day; break; }
        day = addDays(day, 1);
      }
      return out;
    }
  };
})();
