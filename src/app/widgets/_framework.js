/* _framework.js · the visualiser framework, DSA.widgets. It loads before the family files
 * (array.js, binary-search.js, …), which register their renderer and engines with it.
 *
 *   DSA.widgets.mount(container, { widget, engine, input, mode, onEvent }) → { destroy(), … }
 *   DSA.widgets.engines["array/prefix-count"](input) → { code, steps }
 *   DSA.widgets.engine(widget, id, spec)      register an engine (see docs/WIDGETS.md §4)
 *   DSA.widgets.renderer(widget, spec)        register a family renderer (§5)
 *
 * Every engine mirrors a Java method in practice/widgets/<widget>/<engine>.java, and
 * tools/verify-widgets.mjs proves that both record the same (subgoal, line, variables) steps.
 * The stepper asks the learner to predict each step before revealing it. Plain script (no
 * modules, no eval, no inline handlers); it uses DSA.util and DSA.ui when they exist and works
 * without them (the standalone harness and Node load it with only a stub window). */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const DSA = (G.DSA = G.DSA || {});
  const W = (DSA.widgets = DSA.widgets || {});
  const hasDOM = typeof document !== "undefined" && !!document.createElement;

  // ------------------------------------------------------------ small helpers (DSA.widgets._h)
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC[c]);
  /** attrs({ id: "x", hidden: true, title: null }) → ' id="x" hidden' (values escaped). */
  function attrs(o) {
    let s = "";
    for (const k of Object.keys(o || {})) {
      const v = o[k];
      if (v == null || v === false) continue;
      s += v === true ? " " + k : ` ${k}="${esc(v)}"`;
    }
    return s;
  }
  /** el("p", { class: "x" }, "<b>html</b>") → an element (attributes escaped, html trusted). */
  function el(tag, a, html) {
    const e = document.createElement(tag);
    for (const k of Object.keys(a || {})) if (a[k] != null && a[k] !== false) e.setAttribute(k, a[k] === true ? "" : String(a[k]));
    if (html != null) e.innerHTML = String(html);
    return e;
  }
  let uidN = 0;
  const uid = p => (p || "wg") + "-" + (++uidN).toString(36);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  /** A number for prose: Unicode minus, at most 3 decimals ("−2", "5.333"). */
  const num = n => (typeof n !== "number" ? String(n) : (Number.isInteger(n) ? String(n) : String(Math.round(n * 1000) / 1000)).replace(/^-/, "\u2212"));
  /** Escapes text and turns `code spans` into <code>. Used for prompts, notes and invariants. */
  const rich = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
  const fmtKey = k => (typeof k === "string" ? (k.length === 1 ? `'${k}'` : `"${k}"`) : String(k));
  /** A recorded value as Java would print it (maps as {k=v}, sets as [a, b], Integer.MAX_VALUE by name). */
  function fmt(v, opt) {
    opt = opt || {};
    if (v === null || v === undefined) return "null";
    if (typeof v === "number") {
      if (v === 2147483647) return "Integer.MAX_VALUE";
      if (v === -2147483648) return "Integer.MIN_VALUE";
      // A long[] filled with Long.MAX_VALUE (Dijkstra, Bellman-Ford) reaches JavaScript as 2^63,
      // because a double cannot hold 2^63 - 1. Only array elements are named, so a double that
      // really is 2^63 (an operation count) still prints as a number.
      if (opt.element && v === 9223372036854775807) return "Long.MAX_VALUE";
      return String(v);
    }
    if (typeof v === "boolean") return String(v);
    if (typeof v === "string") return opt.char ? `'${v}'` : `"${v}"`;
    if (Array.isArray(v)) return "[" + v.map(x => fmt(x, { char: opt.char, element: true })).join(", ") + "]";
    if (Array.isArray(v.$map)) return "{" + v.$map.map(([k, x]) => fmtKey(k) + "=" + fmt(x)).join(", ") + "}";
    if (Array.isArray(v.$set)) return "[" + v.$set.map(fmtKey).join(", ") + "]";
    return String(v);
  }
  /** A canonical JSON text for comparisons (object keys sorted; arrays and $map order kept). */
  function canon(v) {
    if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
    return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
  }
  W._h = { esc, attrs, el, uid, clamp, plural, num, rich, fmt, fmtKey, canon };

  // ------------------------------------------------------------ Java arithmetic and values
  /** Java int division (truncates toward zero) and Math.floorMod. */
  W.idiv = (a, b) => { if (b === 0) throw new Error("/ by zero"); return Math.trunc(a / b); };
  W.floorMod = (a, b) => ((a % b) + b) % b;
  const cmpKey = (a, b) => {
    const na = typeof a === "number", nb = typeof b === "number";
    if (na && nb) return a - b;
    if (na) return -1;
    if (nb) return 1;
    const x = String(a), y = String(b);
    return x < y ? -1 : x > y ? 1 : 0;
  };
  /** Encoders that record Java collections the way practice/widgets/Steps.java prints them. */
  W.enc = {
    /** A Map (or plain object) → { $map: [[key, value], …] } sorted by key (TreeMap order). */
    map(m) {
      const entries = m instanceof Map ? Array.from(m.entries()) : Object.entries(m || {});
      return { $map: entries.map(([k, v]) => [k, snapValue(v, "map value")]).sort((x, y) => cmpKey(x[0], y[0])) };
    },
    /** A Set or array → { $set: […] } sorted. */
    set(s) { return { $set: Array.from(s || []).sort(cmpKey) }; },
    /** A count array indexed by character code (Java int[128]) → its non-zero entries as a map (Steps.nonZero). */
    nonZero(counts) {
      const out = [];
      for (let c = 0; c < counts.length; c++) if (counts[c]) out.push([String.fromCharCode(c), counts[c]]);
      return { $map: out };
    }
  };
  function snapValue(v, path) {
    if (v === null) return null;
    const t = typeof v;
    if (t === "number") {
      if (!isFinite(v)) throw new TypeError(`${path} is ${v}; record only finite numbers`);
      return v;
    }
    if (t === "boolean" || t === "string") return v;
    if (t === "undefined") throw new TypeError(`${path} is undefined`);
    if (Array.isArray(v) || ArrayBuffer.isView(v)) return Array.from(v, (x, i) => snapValue(x, `${path}[${i}]`));
    if (v instanceof Map || v instanceof Set) throw new TypeError(`${path}: record a Map or Set with DSA.widgets.enc.map(…) or enc.set(…)`);
    if (t === "object" && Array.isArray(v.$map)) return { $map: v.$map.map(([k, x]) => [k, snapValue(x, path)]) };
    if (t === "object" && Array.isArray(v.$set)) return { $set: v.$set.slice() };
    throw new TypeError(`${path}: cannot record ${Object.prototype.toString.call(v)}`);
  }
  function snapVars(vars) {
    const out = {};
    for (const k of Object.keys(vars || {})) out[k] = snapValue(vars[k], k);
    return out;
  }
  const cloneData = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

  // ------------------------------------------------------------ registries
  W.engines = W.engines || {};
  W.renderers = W.renderers || {};
  /** Default limits for learner input; an engine's spec.limits overrides any of them. */
  W.LIMITS = { len: 20, str: 24, abs: 99999, items: 10, steps: 600 };

  /**
   * engine("array", "prefix-count", { title, code, example, run(input, S), validate?, limits?, chars?, format? })
   * registers DSA.widgets.engines["array/prefix-count"] = input => ({ code, steps }).
   */
  W.engine = function (widget, id, spec) {
    const key = widget + "/" + id;
    if (!spec || typeof spec.run !== "function" || typeof spec.code !== "string") throw new Error(`DSA.widgets.engine("${key}"): spec.code (Java source) and spec.run(input, S) are required`);
    const full = Object.assign({ widget, id, key, title: id, limits: {} }, spec);
    full.code = normCode(spec.code);
    const fn = input => runEngine(full, input);
    fn.spec = full;
    W.engines[key] = fn;
    return fn;
  };
  /** renderer("array", { render(step, ctx) → html, describe?(step, ctx) → text }). */
  W.renderer = function (widget, spec) {
    if (!spec || typeof spec.render !== "function") throw new Error(`DSA.widgets.renderer("${widget}"): render(step, ctx) is required`);
    W.renderers[widget] = spec;
    return spec;
  };
  /** Code as the panel shows it: \n line ends, no trailing spaces, no blank first or last lines. */
  function normCode(code) {
    return String(code).replace(/\r\n?/g, "\n").split("\n").map(l => l.replace(/\s+$/, "")).join("\n").replace(/^\n+|\n+$/g, "");
  }
  W.normCode = normCode;

  // ------------------------------------------------------------ the step builder
  const lineCache = new Map();
  /** line(code, "left++;") → the 1-based line: an exact trimmed match first, then a substring; nth picks among several. */
  function findLine(code, snippet, nth) {
    let lines = lineCache.get(code);
    if (!lines) { lines = code.split("\n"); lineCache.set(code, lines); }
    const want = String(snippet).trim();
    let hits = [];
    lines.forEach((t, i) => { if (t.trim() === want) hits.push(i + 1); });
    if (!hits.length) lines.forEach((t, i) => { if (t.includes(want)) hits.push(i + 1); });
    if (!hits.length) throw new Error(`no line of the code contains "${want}"`);
    if (nth != null) {
      if (nth < 1 || nth > hits.length) throw new Error(`"${want}" occurs ${hits.length} time(s); occurrence ${nth} does not exist`);
      return hits[nth - 1];
    }
    if (hits.length > 1) throw new Error(`"${want}" matches lines ${hits.join(", ")}: use a longer snippet or [snippet, occurrence]`);
    return hits[0];
  }
  W.findLine = findLine;

  class TraceTooLong extends Error {}
  function runEngine(spec, input) {
    const steps = [];
    const sticky = {};
    const limit = (spec.limits && spec.limits.steps) || W.LIMITS.steps;
    const S = {
      input,
      /** The line number of a snippet of the engine's code. */
      line: (snippet, nth) => findLine(spec.code, snippet, nth),
      /** Sticky defaults for later steps, for example S.set({ invariant: "…" }). */
      set(o) { Object.assign(sticky, o); return S; },
      /**
       * Records one step. where: a code snippet, [snippet, occurrence] or a line number.
       * o: { ask, note, invariant, view, mark }.
       */
      step(subgoal, where, vars, o) {
        o = o || {};
        const line = typeof where === "number" ? where : Array.isArray(where) ? S.line(where[0], where[1]) : S.line(where);
        const step = {
          index: steps.length, subgoal: String(subgoal), line, vars: snapVars(vars),
          invariant: o.invariant != null ? String(o.invariant) : sticky.invariant || "",
          note: o.note != null ? String(o.note) : "",
          ask: o.ask || null,
          view: o.view || null
        };
        if (o.mark) step.mark = o.mark;
        steps.push(step);
        if (steps.length > limit) throw new TraceTooLong(`This input needs more than ${limit} steps. Try a smaller input.`);
        return step;
      },
      get count() { return steps.length; },
      last: () => steps[steps.length - 1] || null
    };
    spec.run(input, S);
    return { code: spec.code, steps };
  }

  /** Builders for step.ask. The prompt and the explanation may use `code spans`. */
  W.ask = {
    choice: (prompt, options, answer, why) => ({ kind: "choice", prompt: String(prompt), options: options.map(String), answer: String(answer), why: why || "" }),
    number: (prompt, answer, why, tolerance) => ({ kind: "number", prompt: String(prompt), answer: Number(answer), why: why || "", tolerance: tolerance || 0 }),
    /** o: { accept: [other right answers], exact: true (case and spaces matter, for single characters) }. */
    text: (prompt, answer, why, o) => ({ kind: "text", prompt: String(prompt), answer: String(answer), why: why || "", accept: ((o && o.accept) || []).map(String), exact: !!(o && o.exact) })
  };
  /** Parses a typed number ("−3", "2.5"); null when it is not a number. */
  function parseNum(s) {
    const t = String(s == null ? "" : s).trim().replace(/[\u2212\u2013]/g, "-").replace(/\s+/g, "");
    if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t)) return null;
    const n = Number(t);
    return isFinite(n) ? n : null;
  }
  function normText(s) {
    let t = String(s == null ? "" : s).trim();
    if (t.length >= 2 && /^(['"`]).*\1$/.test(t)) t = t.slice(1, -1);
    const U = DSA.util;
    return U && U.normAnswer ? U.normAnswer(t) : t.toLowerCase().replace(/\s+/g, "");
  }
  /** true, false, or null when the given answer cannot be read (empty, not a number). */
  function checkAnswer(a, given) {
    if (a.kind === "choice") return given == null ? null : given === a.answer;
    if (a.kind === "number") {
      const g = parseNum(given);
      if (g == null) return null;
      return Math.abs(g - a.answer) <= Math.max(a.tolerance || 0, 1e-9);
    }
    const raw = String(given == null ? "" : given);
    if (!raw.length) return null;
    const unq = raw.length >= 2 && /^(['"`]).*\1$/.test(raw) ? raw.slice(1, -1) : raw;
    if (unq === a.answer) return true;
    if (a.exact) return (a.accept || []).includes(unq);
    const g = normText(raw);
    if (!g && !/\S/.test(unq)) return unq === a.answer;
    return [a.answer].concat(a.accept || []).some(x => normText(x) === g && g !== "");
  }
  W.checkAnswer = checkAnswer;

  // ------------------------------------------------------------ catalogue and input formats
  /** The catalogue (src/content/widgets.js) as the build provides it in DSA.C.widgets. */
  W.catalogue = () => (DSA.C && Array.isArray(DSA.C.widgets) ? DSA.C.widgets : []);
  /** { widget: { id, name }, engine: { id, input, desc } } from the catalogue (fields may be null). */
  W.info = function (key) {
    const [wid, eid] = String(key).split("/");
    const w = W.catalogue().find(x => x.id === wid) || null;
    const e = w && (w.engines || []).find(x => x.id === eid) || null;
    return { widget: w, engine: e };
  };

  function splitTop(s) {
    const out = [];
    let depth = 0, q = null, cur = "";
    for (const ch of s) {
      if (q) { cur += ch; if (ch === q) q = null; continue; }
      if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
      if ("([{".includes(ch)) depth++;
      else if (")]}".includes(ch)) depth--;
      if (ch === "," && depth === 0) { out.push(cur); cur = ""; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out;
  }
  function closeIdx(s, open) {
    let depth = 0, q = null;
    for (let i = open; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === q) q = null; continue; }
      if (c === "'" || c === '"') { q = c; continue; }
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) { depth--; if (depth === 0) return i; }
    }
    return s.length - 1;
  }
  const isListType = t => t && (t.t === "array" || t.t === "tuples" || t.t === "string");

  /**
   * Parses a catalogue input format such as "{ nums: int[] sorted, target: int }" into
   * { text, fields: [{ name, text, type, hint, checks, optional, default }], cross: [{ fields, max }] }.
   * Types: int, number, boolean, string, T[] (nested), (int | string)[], 'a' | 'b' enums,
   * [[l, r, delta], ...] tuple lists, level-order arrays (int or null), anything else "any".
   * Qualifiers it checks: sorted, positive, of 0, 1, 2, of brackets, (\u2264 N) or (<= N), (a + b \u2264 N),
   * power of two, default N, quoted characters in parentheses; other words become the hint.
   */
  function parseFormat(text) {
    const src = String(text == null ? "" : text).trim();
    let s = src;
    if (s[0] === "{" && s[s.length - 1] === "}") s = s.slice(1, -1);
    const raw = [];
    for (const seg of splitTop(s)) {
      const m = /^\s*([A-Za-z_$][\w$]*)\s*:\s*([\s\S]*)$/.exec(seg);
      if (m) raw.push({ name: m[1], text: m[2].trim() });
      else if (raw.length && seg.trim()) raw[raw.length - 1].text += "," + seg;
    }
    const out = { text: src, fields: [], cross: [] };
    for (const r of raw) out.fields.push(parseField(r.name, r.text.trim(), out));
    return out;
  }
  function parseField(name, text, out) {
    const f = { name, text, type: { t: "any" }, hint: "", checks: {}, optional: false };
    let rest = text, m;
    if (/^\[\s*\[/.test(rest)) {
      const end = closeIdx(rest, 0);
      const inner = rest.slice(1, end).replace(/,\s*\.\.\.\s*$/, "").trim();
      const alts = inner.split("|").map(a => {
        a = a.trim();
        const e = closeIdx(a, 0);
        return splitTop(a.slice(1, e)).map(x => x.trim()).filter(Boolean).map(it => {
          const q = /^'([^']*)'$/.exec(it);
          return q ? { tag: q[1] } : { name: it.split(/\s+/)[0], hint: it };
        });
      });
      f.type = { t: "tuples", alts };
      rest = rest.slice(end + 1);
    } else if ((m = /^('[^']*'(?:\s*\|\s*'[^']*')+)/.exec(rest))) {
      f.type = { t: "enum", values: m[1].split("|").map(x => x.trim().slice(1, -1)) };
      rest = rest.slice(m[0].length);
    } else if ((m = /^\(([^)]*)\)((?:\[\])+)/.exec(rest))) {
      let ty = { t: "union", of: m[1].split("|").map(x => ({ t: x.trim() })) };
      for (let k = 0; k < m[2].length / 2; k++) ty = { t: "array", of: ty };
      f.type = ty;
      rest = rest.slice(m[0].length);
    } else if ((m = /^(int|number|boolean|string)((?:\[\])*)/.exec(rest))) {
      let ty = { t: m[1] };
      for (let k = 0; k < m[2].length / 2; k++) ty = { t: "array", of: ty };
      f.type = ty;
      rest = rest.slice(m[0].length);
    } else if ((m = /^level-order array/.exec(rest))) {
      f.type = { t: "array", of: { t: "union", of: [{ t: "int" }, { t: "null" }] } };
      rest = rest.slice(m[0].length);
    }
    rest = rest.trim();
    f.hint = rest;
    const c = f.checks;
    if (/\brotated\b/.test(rest)) c.rotated = true;
    else if (/\bsorted\b/.test(rest)) c.sorted = true;
    if (/\bpositive\b/.test(rest)) c.positive = true;
    if ((m = /\bof\s+(-?\d+(?:\s*,\s*-?\d+)+)/.exec(rest))) c.allowed = m[1].split(",").map(Number);
    if (/\bof brackets\b/.test(rest)) c.chars = "()[]{}";
    if ((m = /\((?:\u2264|<=)\s*(\d+)\)/.exec(rest))) { if (isListType(f.type)) c.maxLen = +m[1]; else c.max = +m[1]; }
    if ((m = /\(([A-Za-z_]\w*(?:\s*\+\s*[A-Za-z_]\w*)+)\s*(?:\u2264|<=)\s*(\d+)\)/.exec(rest))) out.cross.push({ fields: m[1].split("+").map(x => x.trim()), max: +m[2], text: m[0].slice(1, -1) });
    if (/power of two/.test(rest)) c.pow2 = true;
    if ((m = /\bdefault\s+(-?\d+)/.exec(rest))) { f.default = +m[1]; f.optional = true; }
    if ((m = /\(([^()]*'.'[^()]*)\)/.exec(rest))) { const chars = (m[1].match(/'(.)'/g) || []).map(x => x[1]).join(""); if (chars) c.chars = chars; }
    if ((m = /e\.g\.\s*(\[[\s\S]*\])/.exec(rest))) f.example = m[1];
    return f;
  }
  W.parseFormat = parseFormat;
  const formatCache = new Map();
  /** The parsed format of an engine: the catalogue's text, or spec.format when the catalogue lacks it. */
  W.format = function (key) {
    const info = W.info(key);
    const fn = W.engines[key];
    const text = (info.engine && info.engine.input) || (fn && fn.spec.format) || null;
    if (!text) return null;
    if (!formatCache.has(text)) formatCache.set(text, parseFormat(text));
    return formatCache.get(text);
  };

  // ------------------------------------------------------------ validation
  const typeName = t => (t.t === "array" ? typeName(t.of) + "[]" : t.t === "union" ? t.of.map(typeName).join(" | ") : t.t === "tuples" ? "list" : t.t);
  function checkType(t, v, path, lim) {
    switch (t.t) {
      case "int":
        if (typeof v !== "number" || !Number.isInteger(v)) return `${path} must be a whole number`;
        if (Math.abs(v) > lim.abs) return `${path} must be between ${num(-lim.abs)} and ${lim.abs}`;
        return null;
      case "number":
        if (typeof v !== "number" || !isFinite(v)) return `${path} must be a number`;
        if (Math.abs(v) > lim.abs) return `${path} must be between ${num(-lim.abs)} and ${lim.abs}`;
        return null;
      case "boolean": return typeof v === "boolean" ? null : `${path} must be true or false`;
      case "string":
        if (typeof v !== "string") return `${path} must be text`;
        if (v.length > lim.str) return `${path} can have at most ${lim.str} characters`;
        return null;
      case "null": return v === null ? null : `${path} must be null`;
      case "union": return t.of.some(x => checkType(x, v, path, lim) === null) ? null : `${path} must be ${t.of.map(typeName).join(" or ")}`;
      case "enum": return t.values.includes(v) ? null : `${path} must be one of ${t.values.map(x => `'${x}'`).join(", ")}`;
      case "array": {
        if (!Array.isArray(v)) return `${path} must be a list in [ ]`;
        if (v.length > lim.len) return `${path} can have at most ${lim.len} values`;
        for (let i = 0; i < v.length; i++) { const e = checkType(t.of, v[i], `${path}[${i}]`, lim); if (e) return e; }
        return null;
      }
      case "tuples": {
        if (!Array.isArray(v)) return `${path} must be a list in [ ]`;
        if (v.length > lim.items) return `${path} can have at most ${lim.items} entries`;
        for (let i = 0; i < v.length; i++) {
          const row = v[i];
          const shapes = t.alts.map(a => "[" + a.map(x => (x.tag != null ? `'${x.tag}'` : x.name)).join(", ") + "]").join(" or ");
          if (!Array.isArray(row)) return `${path}[${i}] must be a list like ${shapes}`;
          const ok = t.alts.some(a => a.length === row.length && a.every((x, j) => (x.tag != null ? row[j] === x.tag : typeof row[j] === "number" ? Number.isInteger(row[j]) && Math.abs(row[j]) <= lim.abs : typeof row[j] === "string")));
          if (!ok) return `${path}[${i}] must look like ${shapes}${t.alts[0].every(x => x.tag == null) ? " with whole numbers" : ""}`;
        }
        return null;
      }
      default: return null;
    }
  }
  function checkField(f, v, lim) {
    const e = checkType(f.type, v, f.name, lim);
    if (e) return e;
    const c = f.checks, arr = Array.isArray(v) ? v : null;
    if (c.maxLen != null && (arr || typeof v === "string") && v.length > c.maxLen) return `${f.name} can have at most ${c.maxLen} ${arr ? "values" : "characters"}`;
    if (c.max != null && typeof v === "number" && v > c.max) return `${f.name} can be at most ${c.max}`;
    if (c.sorted && arr) for (let i = 1; i < arr.length; i++) if (arr[i] < arr[i - 1]) return `${f.name} must be sorted from smallest to largest (${num(arr[i - 1])} comes before ${num(arr[i])})`;
    if (c.positive) {
      if (arr) { const i = arr.findIndex(x => !(x > 0)); if (i >= 0) return `${f.name} may contain only positive numbers (${num(arr[i])} at index ${i} is not)`; }
      else if (typeof v === "number" && !(v > 0)) return `${f.name} must be positive`;
    }
    if (c.allowed && arr) { const i = arr.findIndex(x => !c.allowed.includes(x)); if (i >= 0) return `${f.name} may contain only ${c.allowed.join(", ")} (${num(arr[i])} at index ${i} is not allowed)`; }
    if (c.chars) {
      const strs = typeof v === "string" ? [v] : arr && arr.every(x => typeof x === "string") ? arr : [];
      for (const s of strs) for (const ch of s) if (!c.chars.includes(ch)) return `${f.name} may contain only the characters ${c.chars.split("").join(" ")} ("${ch}" is not allowed)`;
    }
    if (c.pow2 && typeof v === "number" && !(v > 0 && (v & (v - 1)) === 0)) return `${f.name} must be a power of two (1, 2, 4, 8, 16, …)`;
    return null;
  }
  /**
   * validate("array/prefix-count", input) → { ok, errors: [{ field, message }], input }.
   * Checks the catalogue format (types, qualifiers, unknown and missing fields), the size
   * limits, and the engine's own validate(input) (a message, { field, message } or null).
   */
  W.validate = function (key, input) {
    const fn = W.engines[key];
    const errors = [];
    if (!fn) return { ok: false, errors: [{ field: null, message: `There is no visualiser engine "${key}".` }], input };
    if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, errors: [{ field: null, message: "The input must be an object such as { nums: [1, 2, 3] }." }], input };
    const lim = Object.assign({}, W.LIMITS, fn.spec.limits);
    const value = cloneData(input);
    const f = W.format(key);
    if (f && f.fields.length) {
      const names = f.fields.map(x => x.name);
      for (const k of Object.keys(value)) if (!names.includes(k)) errors.push({ field: null, message: `"${k}" is not part of this input. Expected: ${names.join(", ")}.` });
      for (const fd of f.fields) {
        if (!(fd.name in value)) {
          if (fd.default !== undefined) { value[fd.name] = fd.default; continue; }
          errors.push({ field: fd.name, message: `${fd.name} is missing` });
          continue;
        }
        const e = checkField(fd, value[fd.name], lim);
        if (e) errors.push({ field: fd.name, message: e });
      }
      if (!errors.length) for (const c of f.cross) {
        const total = c.fields.reduce((a, k) => a + (Number(value[k]) || 0), 0);
        if (total > c.max) errors.push({ field: c.fields[c.fields.length - 1], message: `${c.fields.join(" + ")} can be at most ${c.max}` });
      }
    }
    if (!errors.length && typeof fn.spec.validate === "function") {
      let r = null;
      try { r = fn.spec.validate(value, lim); } catch (e) { r = String((e && e.message) || e); }
      if (r) errors.push(typeof r === "string" ? { field: null, message: r } : { field: r.field || null, message: r.message });
    }
    return { ok: !errors.length, errors, input: value };
  };
  /** trace(key, input) → { ok: true, input, code, steps } or { ok: false, errors }. */
  W.trace = function (key, input) {
    const v = W.validate(key, input);
    if (!v.ok) return { ok: false, errors: v.errors, input: v.input };
    try {
      const r = W.engines[key](cloneData(v.input));
      return { ok: true, input: v.input, code: r.code, steps: r.steps };
    } catch (e) {
      if (!(e instanceof TraceTooLong) && typeof console !== "undefined") console.error(`DSA.widgets: the engine ${key} failed`, e);
      return { ok: false, errors: [{ field: null, message: e instanceof TraceTooLong ? e.message : `This input could not be traced: ${(e && e.message) || e}` }], input: v.input };
    }
  };

  // ------------------------------------------------------------ loose values for the input editor
  /**
   * parseLoose(text) → { ok, value } or { ok: false, error }. JSON, plus bare object keys,
   * single quotes, trailing commas and the Unicode minus, so { nums: [1, −2], k: 1 } works.
   */
  function parseLoose(text) {
    const s = String(text == null ? "" : text);
    let i = 0;
    const fail = msg => { const e = new Error(msg); e.loose = true; throw e; };
    const near = () => (i >= s.length ? "at the end" : `at "${s.slice(i, i + 8)}" (character ${i + 1})`);
    const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    function str() {
      const q = s[i++];
      let out = "";
      while (i < s.length) {
        const c = s[i++];
        if (c === q) return out;
        if (c === "\\" && i < s.length) {
          const e = s[i++];
          out += e === "n" ? "\n" : e === "t" ? "\t" : e === "u" ? String.fromCharCode(parseInt(s.slice(i, (i += 4)), 16)) : e;
        } else out += c;
      }
      fail("a text value is missing its closing quote");
    }
    function value() {
      ws();
      if (i >= s.length) fail("a value is missing at the end");
      const c = s[i];
      if (c === "[") {
        i++;
        const arr = [];
        for (;;) {
          ws();
          if (s[i] === "]") { i++; return arr; }
          arr.push(value());
          ws();
          if (s[i] === ",") { i++; continue; }
          if (s[i] === "]") { i++; return arr; }
          fail(`expected a comma or ] ${near()}`);
        }
      }
      if (c === "{") {
        i++;
        const obj = {};
        for (;;) {
          ws();
          if (s[i] === "}") { i++; return obj; }
          let k;
          if (s[i] === '"' || s[i] === "'") k = str();
          else { const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i)); if (!m) fail(`expected a field name ${near()}`); k = m[0]; i += k.length; }
          ws();
          if (s[i] !== ":") fail(`expected ":" after ${k}`);
          i++;
          obj[k] = value();
          ws();
          if (s[i] === ",") { i++; continue; }
          if (s[i] === "}") { i++; return obj; }
          fail(`expected a comma or } ${near()}`);
        }
      }
      if (c === '"' || c === "'") return str();
      const m = /^[-\u2212]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/.exec(s.slice(i));
      if (m) { i += m[0].length; return Number(m[0].replace("\u2212", "-")); }
      for (const [w, v] of [["true", true], ["false", false], ["null", null]]) if (s.startsWith(w, i)) { i += w.length; return v; }
      fail(`unexpected "${c}" ${near()}: write numbers like 3 or -1, text in quotes like 'pop', and lists in [ ]`);
    }
    try {
      const v = value();
      ws();
      if (i < s.length) fail(`unexpected text ${near()}`);
      return { ok: true, value: v };
    } catch (e) {
      if (e && e.loose) return { ok: false, error: e.message };
      throw e;
    }
  }
  W.parseLoose = parseLoose;
  const simpleList = t => t.t === "array" && (t.of.t === "int" || t.of.t === "number");
  /** Text for an editor field. */
  function toText(f, v) {
    if (v === undefined) return f.default !== undefined ? String(f.default) : "";
    if (f.type.t === "string") return String(v);
    if (simpleList(f.type) && Array.isArray(v)) return v.join(", ");
    return compact(v);
  }
  function compact(v) {
    if (Array.isArray(v)) return "[" + v.map(compact).join(", ") + "]";
    if (v && typeof v === "object") return "{ " + Object.keys(v).map(k => k + ": " + compact(v[k])).join(", ") + " }";
    return typeof v === "string" ? JSON.stringify(v) : String(v);
  }
  /** Reads an editor field: { value } or { error }. */
  function fromText(f, text) {
    const t = String(text);
    const ty = f.type;
    if (ty.t === "string") return { value: t };
    if (ty.t === "int" || ty.t === "number") {
      const n = parseNum(t);
      if (n == null || (ty.t === "int" && !Number.isInteger(n))) return { error: `${f.name}: write ${ty.t === "int" ? "a whole number" : "a number"}, for example 7 or -3` };
      return { value: n };
    }
    if (simpleList(ty) && !/^\s*\[/.test(t)) {
      const parts = t.split(/[\s,;]+/).filter(Boolean);
      const out = [];
      for (const p of parts) {
        const n = parseNum(p);
        if (n == null) return { error: `${f.name}: "${p}" is not a number. Separate the numbers with commas, for example 1, 3, 5` };
        out.push(n);
      }
      return { value: out };
    }
    if (ty.t === "array" && ty.of.t === "string" && !/^\s*\[/.test(t)) return { value: t.split(",").map(x => x.trim()).filter(x => x.length) };
    if (!t.trim()) return { error: `${f.name} is empty` };
    const r = parseLoose(t);
    return r.ok ? { value: r.value } : { error: `${f.name}: ${r.error}` };
  }

  // ------------------------------------------------------------ drawing parts (DSA.widgets.parts)
  const P = (W.parts = {});
  const cellText = v => (v == null ? "" : typeof v === "string" ? (v === " " ? "\u00b7" : v) : fmt(v));
  const findStrip = (step, name) => (step && step.view && (step.view.strips || []).find(s => s.name === name)) || null;
  const SHADES = { hatch: 1, dots: 1, cross: 1, solid: 1, plain: 1 };
  /**
   * strip(spec, ctx) → a strip of cells with index labels. spec: { name, values, base (label of
   * index 0), extra (phantom cells after the end), pointers: [{ name, at, kind }], regions:
   * [{ from, to, label, shade }], marks: [{ at, text, tone }], below: [{ at, text, tone }],
   * belowLabel, bars, max, water: [amount per index], overlay: { from, to, level, label },
   * emptyText }. Pointers outside the cells get phantom cells. Pointer moves animate from the
   * previously shown step (ctx.from); values that changed since ctx.prev are outlined.
   */
  P.strip = function (sp, ctx) {
    ctx = ctx || {};
    const vals = sp.values || [];
    const n = vals.length, base = sp.base || 0, name = sp.name || "";
    const ptrs = (sp.pointers || []).filter(p => p && Number.isInteger(p.at));
    let lo = 0, hi = n - 1 + (sp.extra || 0);
    for (const p of ptrs) { lo = Math.min(lo, p.at); hi = Math.max(hi, p.at); }
    const head = name || sp.caption ? `<p class="wg-strip-name">${esc(name)}${sp.caption ? ` <span class="wg-strip-cap">${rich(sp.caption)}</span>` : ""}</p>` : "";
    if (hi < lo) return `<div class="wg-strip is-empty" data-strip="${esc(name)}">${head}<p class="wg-empty">${esc(sp.emptyText || "The array is empty.")}</p></div>`;
    const col = i => i - lo + 1;
    let maxChars = 1;
    for (const v of vals) maxChars = Math.max(maxChars, cellText(v).length);
    maxChars = Math.max(maxChars, String(hi + base).length, String(lo + base).length);
    for (const b of sp.below || []) maxChars = Math.max(maxChars, String(b.text).length * 0.8);
    const cellW = Math.max(2.5, Math.round((0.6 * maxChars + 1.15) * 100) / 100);
    const prevS = findStrip(ctx.prev, name), fromS = findStrip(ctx.from, name);
    const marks = sp.marks || [], below = sp.below || [];
    // region lanes: overlapping regions get separate band rows
    const regions = (sp.regions || []).filter(r => r && r.to >= r.from).map(r => Object.assign({}, r, { from: Math.max(r.from, lo), to: Math.min(r.to, hi) })).filter(r => r.to >= r.from);
    const laneEnds = [];
    for (const r of regions) {
      let lane = laneEnds.findIndex(end => end < r.from);
      if (lane < 0) { lane = laneEnds.length; laneEnds.push(r.to); } else laneEnds[lane] = r.to;
      r.lane = lane;
    }
    // pointer lanes: a group of tags wider than its cell must not touch the next group
    const byAt = new Map();
    for (const p of ptrs) { if (!byAt.has(p.at)) byAt.set(p.at, []); byAt.get(p.at).push(p); }
    const groups = Array.from(byAt.entries()).sort((a, b) => a[0] - b[0]).map(([at, list]) => {
      const rem = Math.max(...list.map(p => String(p.name).length)) * 0.5 + 1.25;   // estimated tag width in rem
      const half = Math.max(0, (rem / (cellW + 0.25) - 1) / 2);
      return { at, list, from: at - half, to: at + half };
    });
    const ptrLaneEnds = [];
    for (const g of groups) {
      let lane = ptrLaneEnds.findIndex(end => end + 0.08 < g.from);
      if (lane < 0) { lane = ptrLaneEnds.length; ptrLaneEnds.push(g.to); } else ptrLaneEnds[lane] = g.to;
      g.lane = lane;
    }
    let row = 1;
    const rMarks = marks.length ? row++ : 0, rCells = row++, rIdx = row++, rBelow = below.length ? row++ : 0;
    const rBand0 = row; row += laneEnds.length;
    const rPtr = row; row += ptrLaneEnds.length;
    const shadeAt = i => { const r = regions.find(x => i >= x.from && i <= x.to); return r ? r.shade || "solid" : ""; };
    const out = [];
    for (const m of marks) if (m.at >= lo && m.at <= hi) out.push(`<span class="wg-mark tone-${esc(m.tone || "accent")}" style="grid-column:${col(m.at)};grid-row:${rMarks}">${esc(m.text)}</span>`);
    const max = sp.bars ? Math.max(1, sp.max || 0, ...vals.map(v => Number(v) || 0), ...(sp.water || []).map((w, i) => (Number(vals[i]) || 0) + (Number(w) || 0))) : 0;
    for (let i = lo; i <= hi; i++) {
      const inside = i >= 0 && i < n;
      const changed = inside && prevS && prevS.values && prevS.values.length === n && canon(prevS.values[i]) !== canon(vals[i]);
      const shade = shadeAt(i);
      const cls = "wg-cell" + (inside ? "" : " is-ghost") + (changed ? " is-changed" : "") + (shade ? " in-" + (SHADES[shade] ? shade : "solid") : "") + (sp.bars ? " is-bar" : "");
      let inner = inside ? esc(cellText(vals[i])) : "";
      if (sp.bars && inside) {
        const h = clamp((Number(vals[i]) || 0) / max, 0, 1) * 100;
        const w = clamp((Number((sp.water || [])[i]) || 0) / max, 0, 1) * 100;
        inner = `<span class="wg-bar-val">${esc(cellText(vals[i]))}</span><span class="wg-bar-stack">${w ? `<span class="wg-water shade-dots" style="height:${w.toFixed(2)}%"></span>` : ""}<span class="wg-bar" style="height:${h.toFixed(2)}%"></span></span>`;
      }
      out.push(`<span class="${cls}" style="grid-column:${col(i)};grid-row:${rCells}"${changed ? ' data-changed=""' : ""}>${inner}</span>`);
      out.push(`<span class="wg-idx" style="grid-column:${col(i)};grid-row:${rIdx}">${i + base}</span>`);
    }
    if (sp.bars && sp.overlay && sp.overlay.to >= sp.overlay.from) {
      const ov = sp.overlay, h = clamp((Number(ov.level) || 0) / max, 0, 1) * 100;
      out.push(`<span class="wg-overlay shade-hatch" style="grid-column:${col(Math.max(lo, ov.from))}/${col(Math.min(hi, ov.to)) + 1};grid-row:${rCells};height:${h.toFixed(2)}%"><span>${esc(ov.label || "")}</span></span>`);
    }
    for (const b of below) if (b.at >= lo && b.at <= hi) out.push(`<span class="wg-below tone-${esc(b.tone || "muted")}" style="grid-column:${col(b.at)};grid-row:${rBelow}">${esc(b.text)}</span>`);
    for (const r of regions) out.push(`<span class="wg-band shade-${SHADES[r.shade] ? r.shade : "solid"}" title="${esc(r.label || "")}" style="grid-column:${col(r.from)}/${col(r.to) + 1};grid-row:${rBand0 + r.lane}"><span>${esc(r.label || "")}</span></span>`);
    for (const { at, list, lane } of groups) {
      const tags = list.map(p => {
        const old = fromS && (fromS.pointers || []).find(q => q.name === p.name);
        const dx = old && Number.isInteger(old.at) ? old.at - p.at : 0;
        const anim = !ctx.reduced && ctx.from ? (dx ? " is-moved" : old ? "" : " is-new") : "";
        return `<span class="wg-ptr kind-${esc(p.kind || "a")}${anim}"${dx ? ` style="--dx:${dx}"` : ""}><span class="wg-ptr-arrow" aria-hidden="true"></span>${esc(p.name)}</span>`;
      }).join("");
      out.push(`<span class="wg-ptrs" style="grid-column:${col(at)};grid-row:${rPtr + lane}">${tags}</span>`);
    }
    const legend = sp.belowLabel ? `<p class="wg-strip-legend">${rich(sp.belowLabel)}</p>` : "";
    return `<div class="wg-strip${sp.bars ? " is-bars" : ""}" data-strip="${esc(name)}">${head}<div class="wg-scroll" data-wg-scroll="${esc(name || "cells")}"><div class="wg-cells" style="--cell:${cellW}rem;grid-template-columns:repeat(${hi - lo + 1},var(--cell))">${out.join("")}</div></div>${legend}</div>`;
  };
  /** numberLine({ name, min, max, pointers, regions, caption }) → a scaled line for ranges too long for cells. */
  P.numberLine = function (ln, ctx) {
    const span = Math.max(1, ln.max - ln.min);
    const pos = v => clamp(((v - ln.min) / span) * 100, 0, 100).toFixed(2);
    const regs = (ln.regions || []).filter(r => r.to >= r.from).map(r => `<span class="wg-nl-reg shade-${SHADES[r.shade] ? r.shade : "solid"}" style="left:${pos(r.from)}%;width:${Math.max(0.6, pos(r.to) - pos(r.from)).toFixed(2)}%"><span>${esc(r.label || "")}</span></span>`).join("");
    const ptrs = (ln.pointers || []).map(p => `<span class="wg-nl-ptr kind-${esc(p.kind || "a")}" style="left:${pos(p.at)}%"><span class="wg-ptr-arrow" aria-hidden="true"></span>${esc(p.name)} = ${esc(p.at)}</span>`).join("");
    return `<div class="wg-nl">${ln.name ? `<p class="wg-strip-name">${esc(ln.name)}${ln.caption ? ` <span class="wg-strip-cap">${rich(ln.caption)}</span>` : ""}</p>` : ""}<div class="wg-nl-track"><span class="wg-nl-axis"></span>${regs}<span class="wg-nl-end is-min">${esc(ln.min)}</span><span class="wg-nl-end is-max">${esc(ln.max)}</span></div><div class="wg-nl-ptrs">${ptrs}</div></div>`;
  };
  /** meter({ label, value, max, text }) → a bar that shows how much of the search space is left. */
  P.meter = function (m) {
    const pct = m.max > 0 ? clamp(m.value / m.max, 0, 1) * 100 : 0;
    return `<div class="wg-meter"><span class="wg-meter-label">${esc(m.label || "Left to search")}</span><span class="wg-meter-track"><span class="wg-meter-fill shade-hatch" style="width:${pct.toFixed(2)}%"></span></span><span class="wg-meter-text">${rich(m.text || `${m.value} of ${m.max}`)}</span></div>`;
  };
  /** facts([[label, value, tone?], …]) → a row of labelled values. */
  P.facts = list => `<dl class="wg-facts">${list.map(([k, v, tone]) => `<div class="wg-fact${tone ? " tone-" + esc(tone) : ""}"><dt>${rich(k)}</dt><dd>${rich(String(v))}</dd></div>`).join("")}</dl>`;
  /** table({ caption, head, rows, marks: { rowIndex: { text, tone } } }) → a small table (for maps). */
  P.table = function (t) {
    const marks = t.marks || {};
    const head = (t.head || []).map(h => `<th scope="col">${rich(h)}</th>`).join("") + (Object.keys(marks).length ? '<th scope="col"><span class="sr-only">Note</span></th>' : "");
    const rows = (t.rows || []).map((r, i) => `<tr${marks[i] ? ` class="tone-${esc(marks[i].tone || "accent")}"` : ""}>${r.map((c, j) => (j === 0 ? `<th scope="row">${esc(cellText(c))}</th>` : `<td>${esc(cellText(c))}</td>`)).join("")}${Object.keys(marks).length ? `<td class="wg-tmark">${marks[i] ? esc(marks[i].text) : ""}</td>` : ""}</tr>`).join("");
    return `<div class="wg-table">${t.caption ? `<p class="wg-strip-name" aria-hidden="true">${rich(t.caption)}</p>` : ""}<table><caption class="sr-only">${rich(t.caption || "")}</caption><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td colspan="${(t.head || []).length || 1}">${esc(t.emptyText || "empty")}</td></tr>`}</tbody></table></div>`;
  };
  /** list({ caption, items: [{ text, tone, mark }] }) → a numbered list (for example loop states). */
  P.list = l => `<div class="wg-list"><p class="wg-strip-name">${rich(l.caption || "")}</p><ol>${(l.items || []).map(it => `<li class="${it.tone ? "tone-" + esc(it.tone) : ""}">${rich(it.text)}${it.mark ? ` <span class="wg-tag tone-${esc(it.tone || "accent")}">${esc(it.mark)}</span>` : ""}</li>`).join("")}</ol></div>`;
  /** callout({ tone: "info" | "warn" | "bad" | "ok", title, text }). */
  P.callout = c => `<div class="wg-callout tone-${esc(c.tone || "info")}"><p>${c.title ? `<b>${rich(c.title)}</b> ` : ""}${rich(c.text || "")}</p></div>`;
  /** view(view, ctx) → strips, number line, meter, facts, table, list and callout, in that order. */
  P.view = function (view, ctx) {
    if (!view) return "";
    let h = "";
    for (const sp of view.strips || []) h += P.strip(sp, ctx);
    if (view.line) h += P.numberLine(view.line, ctx);
    if (view.meter) h += P.meter(view.meter);
    if (view.facts && view.facts.length) h += P.facts(view.facts);
    if (view.table) h += P.table(view.table);
    if (view.list) h += P.list(view.list);
    if (view.callout) h += P.callout(view.callout);
    return h;
  };
  /** describe(view) → a plain-text summary of the view for screen readers. */
  P.describe = function (view) {
    if (!view) return "";
    if (view.caption) return view.caption;
    const out = [];
    for (const sp of view.strips || []) {
      const base = sp.base || 0;
      let t = (sp.name ? sp.name + ": " : "") + ((sp.values || []).length ? sp.values.map(cellText).join(", ") : "empty");
      const ptr = (sp.pointers || []).filter(p => Number.isInteger(p.at)).map(p => `${p.name} at ${p.at + base}`);
      if (ptr.length) t += "; " + ptr.join(", ");
      const reg = (sp.regions || []).filter(r => r.to >= r.from && r.label).map(r => `${r.label} from ${r.from + base} to ${r.to + base}`);
      if (reg.length) t += "; " + reg.join(", ");
      const mk = (sp.marks || []).map(m => `${m.text} at ${m.at + base}`);
      if (mk.length) t += "; " + mk.join(", ");
      out.push(t);
    }
    if (view.line) out.push(`${view.line.name || "range"} ${view.line.min} to ${view.line.max}; ` + (view.line.pointers || []).map(p => `${p.name} = ${p.at}`).join(", "));
    if (view.meter) out.push(view.meter.text || "");
    if (view.facts) out.push(view.facts.map(([k, v]) => `${k} ${v}`).join(", "));
    if (view.table) out.push(`${view.table.caption || "table"}: ` + ((view.table.rows || []).map(r => r.map(cellText).join(" ")).join("; ") || "empty"));
    if (view.list) out.push(`${view.list.caption || ""}: ` + (view.list.items || []).map(it => it.text + (it.mark ? " (" + it.mark + ")" : "")).join("; "));
    if (view.callout) out.push((view.callout.title || "") + " " + (view.callout.text || ""));
    return out.filter(Boolean).join(". ").replace(/`/g, "") + ".";
  };

  // ------------------------------------------------------------ more shared parts: matrix, bits, intervals
  // Added with the third round of engines (docs/WIDGETS.md §17). P.view and P.describe do not
  // call them, so every view drawn before is drawn exactly as before; a renderer calls them for
  // view.matrix, view.bits or view.intervals (array.js does).
  const MX_SHADES = { hatch: 1, dots: 1, cross: 1, solid: 1, plain: 1 };
  const MX_TONES = { ok: 1, bad: 1, warn: 1, accent: 1, muted: 1, info: 1 };
  const MX_KEYS = { hatch: 1, dots: 1, cross: 1, solid: 1, plain: 1, ring: 1, box: 1, strike: 1 };
  /** The same-named matrix in a step's view (view.matrix or one of view.matrices). */
  function findMatrix(step, name) {
    const v = step && step.view;
    if (!v) return null;
    return [].concat(v.matrix || [], v.matrices || []).find(m => m && (m.name || "") === (name || "")) || null;
  }
  const mxLegend = list => ((list || []).length ? `<ul class="wg-mx-legend">${list.map(([key, text]) => `<li><span class="wg-mx-sw sw-${MX_KEYS[key] ? key : "plain"}" aria-hidden="true"></span>${rich(text)}</li>`).join("")}</ul>` : "");
  /**
   * matrix(spec, ctx) → a grid of cells with row and column labels: boards, small tables, bit
   * rows. spec: { name, caption, rows: [[value, …], …], rowLabels, colLabels, corner,
   * cells: [[{ shade, tone, ring, strike, muted, sub } | null, …], …] (parallel to rows),
   * rowPointers: [{ name, at, kind }] (tags left of a row), colPointers: [{ name, at, kind }]
   * (tags above a column), colMarks: [{ at, text, tone }], rowEnd: [text, …], rowEndHead,
   * regions: [{ top, left, bottom, right, label }] (dashed boxes; name them in the legend),
   * legend: [[key, text]] (keys: hatch, dots, cross, solid, plain, ring, box, strike), variant,
   * noLabels (no row and column labels, for grids whose cells say where they are), emptyText, prev (the spec to compare with; default: the same-named matrix of ctx.prev),
   * from (default: the same-named matrix of ctx.from), describe }. Pointers outside the grid get
   * dashed phantom rows or columns. Values that changed since prev are outlined; pointer tags
   * that moved since from fade in (not under reduced motion).
   */
  P.matrix = function (sp, ctx) {
    ctx = ctx || {};
    const rows = sp.rows || [];
    const name = sp.name || "";
    const variant = sp.variant ? " wg-mx-" + esc(sp.variant) : "";
    const head = name || sp.caption ? `<p class="wg-strip-name">${esc(name)}${sp.caption ? ` <span class="wg-strip-cap">${rich(sp.caption)}</span>` : ""}</p>` : "";
    const R = rows.length, C = rows.reduce((m, r) => Math.max(m, (r || []).length), 0);
    if (!R || !C) return `<div class="wg-mx is-empty${variant}" data-matrix="${esc(name)}">${head}<p class="wg-empty">${esc(sp.emptyText || "The grid is empty.")}</p></div>`;
    const rowLabels = sp.rowLabels || rows.map((_, i) => i);
    const colLabels = sp.colLabels || Array.from({ length: C }, (_, j) => j);
    const cells = sp.cells || [];
    const rp = (sp.rowPointers || []).filter(p => p && Number.isInteger(p.at));
    const cp = (sp.colPointers || []).filter(p => p && Number.isInteger(p.at));
    let rLo = 0, rHi = R - 1, cLo = 0, cHi = C - 1;
    for (const p of rp) { rLo = Math.min(rLo, p.at); rHi = Math.max(rHi, p.at); }
    for (const p of cp) { cLo = Math.min(cLo, p.at); cHi = Math.max(cHi, p.at); }
    let chars = 1;
    for (const r of rows) for (const v of r || []) chars = Math.max(chars, cellText(v).length);
    for (const l of colLabels) chars = Math.max(chars, String(l).length * 0.8);
    for (const row of cells) for (const c of row || []) if (c && c.sub) chars = Math.max(chars, String(c.sub).length * 0.75);
    const cellW = Math.max(2.5, Math.round((0.6 * chars + 1.15) * 100) / 100);
    const labels = !sp.noLabels;
    let col = 1;
    const cRP = rp.length ? col++ : 0, cRL = labels ? col++ : 0, cC0 = col;
    col += cHi - cLo + 1;
    const cRE = sp.rowEnd ? col++ : 0;
    let row = 1;
    const rCP = cp.length ? row++ : 0, rCM = (sp.colMarks || []).length ? row++ : 0, rCL = labels || cRE ? row++ : 0, rR0 = row;
    const gc = j => cC0 + j - cLo, gr = i => rR0 + i - rLo;
    const prev = sp.prev !== undefined ? sp.prev : findMatrix(ctx.prev, name);
    const from = ctx.reduced || !ctx.from ? null : sp.from !== undefined ? sp.from : findMatrix(ctx.from, name);
    const sameCols = prev && prev.rows && canon(prev.colLabels || null) === canon(sp.colLabels || null);
    const prevRow = i => {
      if (!sameCols || sp.diff === false) return null;
      const k = prev.rowLabels && sp.rowLabels ? prev.rowLabels.map(String).indexOf(String(rowLabels[i])) : i;
      return k >= 0 && prev.rows[k] ? prev.rows[k] : null;
    };
    const anim = (list, p) => {
      if (!from) return "";
      const old = (list || []).find(q => q && q.name === p.name);
      return !old ? " is-new" : old.at !== p.at ? " is-moved" : "";
    };
    const tag = (p, list) => `<span class="wg-ptr kind-${esc(p.kind || "a")}${anim(list, p)}">${esc(p.name)}<span class="wg-ptr-arrow" aria-hidden="true"></span></span>`;
    const out = [];
    if (labels) out.push(`<span class="wg-mx-corner" style="grid-column:${cRL};grid-row:${rCL}">${esc(sp.corner || "")}</span>`);
    if (labels) for (let j = cLo; j <= cHi; j++) out.push(`<span class="wg-mx-cl${j < 0 || j >= C ? " is-ghost" : ""}" style="grid-column:${gc(j)};grid-row:${rCL}">${esc(j >= 0 && j < C ? colLabels[j] : j)}</span>`);
    if (cRE) out.push(`<span class="wg-mx-cl is-end" style="grid-column:${cRE};grid-row:${rCL}">${esc(sp.rowEndHead || "")}</span>`);
    const byAt = list => { const m = new Map(); for (const p of list) { if (!m.has(p.at)) m.set(p.at, []); m.get(p.at).push(p); } return m; };
    for (const [at, list] of byAt(cp)) out.push(`<span class="wg-mx-cptrs" style="grid-column:${gc(at)};grid-row:${rCP}">${list.map(p => tag(p, from && from.colPointers)).join("")}</span>`);
    for (const m of sp.colMarks || []) if (m.at >= cLo && m.at <= cHi) out.push(`<span class="wg-mark tone-${esc(m.tone || "accent")}" style="grid-column:${gc(m.at)};grid-row:${rCM}">${esc(m.text)}</span>`);
    for (const [at, list] of byAt(rp)) out.push(`<span class="wg-mx-rptrs" style="grid-column:${cRP};grid-row:${gr(at)}">${list.map(p => tag(p, from && from.rowPointers)).join("")}</span>`);
    for (let i = rLo; i <= rHi; i++) {
      const real = i >= 0 && i < R;
      if (labels) out.push(`<span class="wg-mx-rl${real ? "" : " is-ghost"}" style="grid-column:${cRL};grid-row:${gr(i)}">${esc(real ? rowLabels[i] : i)}</span>`);
      const pr = real ? prevRow(i) : null;
      for (let j = cLo; j <= cHi; j++) {
        const inside = real && j >= 0 && j < (rows[i] || []).length;
        if (!inside) {
          if (!real || j < 0 || j >= C) out.push(`<span class="wg-cell wg-mx-c is-ghost" style="grid-column:${gc(j)};grid-row:${gr(i)}"></span>`);
          continue;                                       // a short row simply ends
        }
        const v = rows[i][j], c = (cells[i] && cells[i][j]) || {};
        const changed = !!pr && j < pr.length && canon(pr[j]) !== canon(v);
        const cls = "wg-cell wg-mx-c" + (c.shade && MX_SHADES[c.shade] ? " sh-" + c.shade : "") + (c.tone && MX_TONES[c.tone] ? " tone-" + c.tone : "") +
          (c.ring ? " is-ring" : "") + (c.strike ? " is-strike" : "") + (c.muted ? " is-muted" : "") + (changed ? " is-changed" : "");
        out.push(`<span class="${cls}" style="grid-column:${gc(j)};grid-row:${gr(i)}"${changed ? ' data-changed=""' : ""}><span class="wg-mx-v">${esc(cellText(v))}</span>${c.sub != null && c.sub !== "" ? `<span class="wg-mx-sub">${esc(c.sub)}</span>` : ""}</span>`);
      }
      if (cRE && real) out.push(`<span class="wg-mx-end" style="grid-column:${cRE};grid-row:${gr(i)}">${rich(sp.rowEnd[i] == null ? "" : String(sp.rowEnd[i]))}</span>`);
    }
    for (const g of sp.regions || []) {
      const t = Math.max(g.top, rLo), b = Math.min(g.bottom, rHi), l = Math.max(g.left, cLo), r = Math.min(g.right, cHi);
      if (t > b || l > r) continue;
      out.push(`<span class="wg-mx-box" title="${esc(g.label || "")}" style="grid-column:${gc(l)}/${gc(r) + 1};grid-row:${gr(t)}/${gr(b) + 1}"></span>`);
    }
    return `<div class="wg-mx${variant}" data-matrix="${esc(name)}">${head}<div class="wg-scroll" data-wg-scroll="${esc(name || "grid")}"><div class="wg-mx-grid" style="--cell:${cellW}rem;grid-template-columns:${[cRP ? "auto" : "", cRL ? "auto" : "", `repeat(${cHi - cLo + 1},var(--cell))`, cRE ? "auto" : ""].filter(Boolean).join(" ")}">${out.join("")}</div></div>${mxLegend(sp.legend)}</div>`;
  };
  /** A plain-text summary of a matrix spec, for screen readers (spec.describe wins). */
  P.describeMatrix = function (sp) {
    if (sp.describe) return sp.describe;
    const rows = sp.rows || [];
    if (!rows.length) return `${sp.name || "Grid"}: empty`;
    const labels = sp.rowLabels || rows.map((_, i) => i);
    const ptr = (sp.rowPointers || []).map(p => `${p.name} at row ${p.at}`).concat((sp.colPointers || []).map(p => `${p.name} at column ${p.at}`));
    return `${sp.name || "Grid"}: ` + rows.map((r, i) => `${labels[i]}: ${(r || []).map(cellText).join(" ")}${sp.rowEnd && sp.rowEnd[i] != null ? " (" + String(sp.rowEnd[i]).replace(/`/g, "") + ")" : ""}`).join("; ") + (ptr.length ? "; " + ptr.join(", ") : "");
  };

  /** The low width bits of v, most significant first (two's complement for a negative v). */
  const bitsOf = (v, width) => Array.from({ length: width }, (_, k) => (v >>> (width - 1 - k)) & 1);
  W.bitsOf = bitsOf;
  function bitsMatrix(sp) {
    const width = Math.max(1, Math.min(32, sp.width || 8));
    const rows = sp.rows || [];
    const lead = rows.some(r => r.value < 0);
    const marks = sp.marks || [];
    const colOf = bit => width - 1 - bit + (lead ? 1 : 0);
    const marked = new Set(marks.map(m => colOf(m.bit)));
    return {
      name: sp.name || "bits", caption: sp.caption, variant: "bits", corner: "bit",
      colLabels: (lead ? ["\u2026"] : []).concat(Array.from({ length: width }, (_, k) => width - 1 - k)),
      rowLabels: rows.map(r => r.label),
      rows: rows.map(r => (lead ? [r.value < 0 ? "\u20261" : "\u20260"] : []).concat(bitsOf(r.value, width))),
      cells: rows.map(r => (lead ? [{ muted: true }] : []).concat(bitsOf(r.value, width).map((b, k) => ({ shade: b ? "solid" : null, muted: !b, ring: marked.has(k + (lead ? 1 : 0)), tone: r.tone })))),
      colMarks: marks.map(m => ({ at: colOf(m.bit), text: m.text, tone: m.tone })),
      rowEnd: rows.map(r => "= " + num(r.value)), rowEndHead: "value",
      legend: sp.legend, describe: sp.describe
    };
  }
  /**
   * bits(spec, ctx) → numbers as rows of bit cells, the most significant bit on the left and
   * aligned by bit position, so that x, x − 1 and x & (x − 1) can be read column by column.
   * spec: { name, caption, width, rows: [{ label, value, tone }], marks: [{ bit, text, tone }],
   * legend, describe }. Set bits are shaded and bold; a marked bit's column is ringed in every
   * row and labelled above. A negative row shows its low width bits after a "…1" cell (every
   * higher bit is 1 in two's complement). Draws through matrix; the previous step's view.bits
   * of the same name is the one compared for changed cells.
   */
  P.bits = function (sp, ctx) {
    ctx = ctx || {};
    const same = step => { const b = step && step.view && step.view.bits; return b && (b.name || "bits") === (sp.name || "bits") ? b : null; };
    const m = bitsMatrix(sp);
    const pb = same(ctx.prev), fb = same(ctx.from);
    m.prev = pb && (pb.width || 8) === (sp.width || 8) ? bitsMatrix(pb) : null;
    m.from = fb ? bitsMatrix(fb) : null;
    return P.matrix(m, ctx);
  };
  P.describeBits = function (sp) {
    if (sp.describe) return sp.describe;
    const width = sp.width || 8;
    return `${sp.name || "bits"}: ` + (sp.rows || []).map(r => `${r.label} = ${num(r.value)} = ${bitsOf(r.value, width).join("")}`).join("; ") + ((sp.marks || []).length ? "; " + sp.marks.map(m => `${m.text}: bit ${m.bit}`).join(", ") : "");
  };

  const IV_STATES = { plain: 1, active: 1, done: 1, kept: 1, removed: 1, merged: 1, muted: 1 };
  /** A tick step for a number line from min to max: 1, 2, 5, 10, 20, 25, 50, … with at most 6 ticks, so they stay apart at 320 px. */
  function tickStep(span) {
    for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000]) if (span / s <= 5) return s;
    return Math.pow(10, Math.ceil(Math.log10(span / 5)));
  }
  /**
   * intervals(spec, ctx) → intervals as bars over one shared number line, one lane each and in
   * groups (for example "sorted by start" and "merged"). spec: { name, caption, min, max,
   * groups: [{ label, items: [{ from, to, label, state, tag, tone, current }], emptyText }],
   * marks: [{ at, text, tone }] (a dashed line across every lane, labelled above), legend:
   * [[state, text]], describe }. States, each with a pattern or a border style as well as a
   * colour: plain (not looked at yet), active (the current interval), done, kept, removed,
   * merged, muted. Bars are placed by percentage, so the drawing fits any width.
   */
  P.intervals = function (sp, ctx) {
    const name = sp.name || "";
    const head = name || sp.caption ? `<p class="wg-strip-name">${esc(name)}${sp.caption ? ` <span class="wg-strip-cap">${rich(sp.caption)}</span>` : ""}</p>` : "";
    const groups = (sp.groups || []).filter(Boolean);
    const min = Number(sp.min) || 0, max = Math.max(Number(sp.max) || 0, min + 1), span = max - min;
    const pct = v => clamp(((v - min) / span) * 100, 0, 100);
    const at = (v, edge) => { const p = pct(v); return `left:${p.toFixed(2)}%${edge && p > 82 ? ";transform:translateX(-100%)" : edge && p < 18 ? ";transform:none" : ""}`; };
    const out = [];
    let row = 1;
    const marks = (sp.marks || []).filter(m => isFinite(m.at));
    const rMarks = marks.length ? row++ : 0;
    const first = row;
    for (const g of groups) {
      if (g.label) out.push(`<span class="wg-iv-group" style="grid-row:${row++}">${rich(g.label)}</span>`);
      if (!(g.items || []).length) { out.push(`<span class="wg-iv-none" style="grid-row:${row++}">${esc(g.emptyText || "none")}</span>`); continue; }
      for (const it of g.items) {
        const st = IV_STATES[it.state] ? it.state : "plain";
        const a = Math.min(it.from, it.to), b = Math.max(it.from, it.to);
        const point = b === a;
        out.push(`<span class="wg-iv-label${st === "active" || it.current ? " is-active" : ""}" style="grid-row:${row}">${esc(it.label != null ? it.label : `[${num(it.from)}, ${num(it.to)}]`)}</span>`);
        out.push(`<span class="wg-iv-track" style="grid-row:${row}"><span class="wg-iv-bar st-${st}${point ? " is-point" : ""}" style="left:${pct(a).toFixed(2)}%;width:${(pct(b) - pct(a)).toFixed(2)}%"></span></span>`);
        out.push(`<span class="wg-iv-tag${it.tone && MX_TONES[it.tone] ? " tone-" + it.tone : ""}" style="grid-row:${row}">${esc(it.tag || "")}</span>`);
        row++;
      }
    }
    const last = row;
    const step = tickStep(span);
    let ticks = "";
    for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks += `<span class="wg-iv-tick" style="left:${pct(t).toFixed(2)}%">${esc(num(t))}</span>`;
    out.push(`<span class="wg-iv-axis" style="grid-row:${row}">${ticks}</span>`);
    if (marks.length) {
      out.push(`<span class="wg-iv-marks" style="grid-row:${rMarks}">${marks.map(m => `<span class="wg-iv-mtag tone-${esc(m.tone || "accent")}" style="${at(m.at, true)}">${esc(m.text)}</span>`).join("")}</span>`);
      if (last > first) out.push(`<span class="wg-iv-lines" style="grid-row:${first}/${last}">${marks.map(m => `<span class="wg-iv-line tone-${esc(m.tone || "accent")}" style="left:${pct(m.at).toFixed(2)}%"></span>`).join("")}</span>`);
    }
    const legend = (sp.legend || []).length ? `<ul class="wg-mx-legend">${sp.legend.map(([st, text]) => `<li><span class="wg-iv-sw st-${IV_STATES[st] ? st : "plain"}" aria-hidden="true"></span>${rich(text)}</li>`).join("")}</ul>` : "";
    return `<div class="wg-iv" data-intervals="${esc(name)}">${head}<div class="wg-iv-grid">${out.join("")}</div>${legend}</div>`;
  };
  P.describeIntervals = function (sp) {
    if (sp.describe) return sp.describe;
    const groups = (sp.groups || []).map(g => `${g.label ? g.label.replace(/`/g, "") + ": " : ""}${(g.items || []).length ? g.items.map(it => `${it.label != null ? it.label : `[${it.from}, ${it.to}]`}${it.tag ? " (" + it.tag + ")" : ""}`).join(", ") : g.emptyText || "none"}`);
    const marks = (sp.marks || []).map(m => m.text);
    return `${sp.name || "Intervals"}: ${groups.join("; ")}${marks.length ? "; marks: " + marks.join(", ") : ""}`;
  };

  // ------------------------------------------------------------ environment
  function reducedMotion() {
    if (!hasDOM) return false;
    const b = document.body;
    if (b && b.classList.contains("reduce-motion")) return true;
    if (DSA.shell) return false;                        // the shell folds the system setting into the class
    return !!(G.matchMedia && G.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  W.reducedMotion = reducedMotion;
  const FALLBACK_ICONS = {
    back: '<path d="M15 18l-6-6 6-6"/>', step: '<path d="M9 18l6-6-6-6"/>', reset: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    play: '<path d="M7 5l12 7-12 7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7"/><path d="M6 18H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-2"/>',
    check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>', "arrow-left": '<path d="M19 12H5M11 6l-6 6 6 6"/>', "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>', bug: '<path d="M8 8h8v9a4 4 0 0 1-8 0zM12 8V5M4 13h4M16 13h4M5 7l3 2M19 7l-3 2"/>'
  };
  function icon(name) {
    const ui = DSA.ui;
    if (ui && typeof ui.icon === "function" && ui.icons && ui.icons.includes(name)) return String(ui.icon(name));
    return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${FALLBACK_ICONS[name] || FALLBACK_ICONS.info}</svg>`;
  }
  function highlight(code) {
    const ui = DSA.ui;
    if (ui && typeof ui.highlightLines === "function") { try { return ui.highlightLines(code, "java").map(String); } catch (e) { /* plain below */ } }
    return code.split("\n").map(esc);
  }

  // ------------------------------------------------------------ the stepper
  const live = new Set();
  W.instances = live;
  let globalHooks = false;
  function installGlobalHooks() {
    if (globalHooks || !hasDOM) return;
    globalHooks = true;
    const each = f => { for (const i of Array.from(live)) { if (!i.handle.el.isConnected) { live.delete(i); continue; } f(i); } };
    G.addEventListener("beforeprint", () => each(i => i.preparePrint()));
    G.addEventListener("afterprint", () => each(i => i.afterPrint()));
    let resizeTimer = 0;
    G.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => each(i => i.refit()), 200); });
    if (G.matchMedia) {
      const mq = G.matchMedia("(prefers-reduced-motion: reduce)");
      const f = () => each(i => i.applyMotion());
      if (mq.addEventListener) mq.addEventListener("change", f); else if (mq.addListener) mq.addListener(f);
    }
  }
  const SPEEDS = [["2000", "Slow"], ["1200", "Normal"], ["600", "Fast"]];

  /**
   * mount(container, { widget, engine, input, mode: "predict" | "explore", onEvent, title,
   *   headingLevel: 3, editable: true }) → { el, destroy(), state(), go(i), setMode(m), setInput(v), steps }.
   * Events (onEvent): prediction, complete, input, mode, print. See docs/WIDGETS.md §3.
   */
  W.mount = function (container, opts) {
    if (!hasDOM) throw new Error("DSA.widgets.mount needs a browser document");
    if (!container || !container.appendChild) throw new Error("DSA.widgets.mount(container, options): container must be an element");
    if (container.__wg) { try { container.__wg.destroy(); } catch (e) { /* already gone */ } }
    installGlobalHooks();
    const inst = createInstance(container, Object.assign({ mode: "predict", headingLevel: 3, editable: true }, opts || {}));
    container.__wg = inst.handle;
    return inst.handle;
  };

  function createInstance(container, o) {
    const key = o.widget + "/" + o.engine;
    const fn = W.engines[key];
    const spec = fn ? fn.spec : null;
    const info = W.info(key);
    const renderer = W.renderers[o.widget] || { render: (s, c) => P.view(s.view, c), describe: s => P.describe(s.view) };
    const id = uid("wg");
    const chars = new Set((spec && spec.chars) || []);
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    const listen = (node, type, f) => node.addEventListener(type, f, ac ? { signal: ac.signal } : false);
    const st = {
      input: null, original: null, code: "", steps: [], idx: 0, phase: "idle",
      mode: o.mode === "explore" ? "explore" : "predict", answers: [], pass: 1, max: 0, completed: false,
      playing: false, timer: 0, speed: 1200, shown: null, editor: false, printTimer: 0
    };
    const title = o.title || (spec && spec.title) || (info.engine && info.engine.desc) || key;
    const family = (info.widget && info.widget.name) || o.widget;
    const hl = clamp(parseInt(o.headingLevel, 10) || 3, 2, 6);

    const root = el("section", { class: "wg", id, "data-widget": o.widget, "data-engine": o.engine, "data-mode": st.mode, "data-no-enhance": true, "aria-labelledby": id + "-title", "data-testid": "widget" });
    root.innerHTML = `
<div class="wg-head">
  <div class="wg-titles"><p class="wg-eyebrow">${esc(family)}</p><h${hl} class="wg-title" id="${id}-title">${esc(title)}</h${hl}></div>
  <fieldset class="wg-modes"><legend class="sr-only">Mode</legend>
    <label class="wg-mode"><input type="radio" name="${id}-mode" value="predict" data-testid="widget-mode-predict"><span>Predict</span></label>
    <label class="wg-mode"><input type="radio" name="${id}-mode" value="explore" data-testid="widget-mode-explore"><span>Explore</span></label>
  </fieldset>
</div>
<div class="wg-live">
  <div class="wg-error" role="alert" hidden></div>
  <div class="wg-main">
    <div class="wg-progress">
      <ol class="wg-subgoals" aria-label="Subgoals"></ol>
      <p class="wg-track"><span class="wg-stepno" data-testid="widget-stepno"></span><span class="wg-dots" aria-hidden="true"></span></p>
    </div>
    <div class="wg-stage"><p class="sr-only wg-stage-desc"></p><div class="wg-view" aria-hidden="true"></div></div>
    <div class="wg-panel"></div>
    <div class="wg-toolbar" role="group" aria-label="Step controls">
      <button type="button" class="btn btn-secondary btn-sm" data-act="back" aria-keyshortcuts="ArrowLeft" data-testid="widget-back">${icon("back")}<span>Back</span></button>
      <button type="button" class="btn btn-primary btn-sm" data-act="next" aria-keyshortcuts="ArrowRight" data-testid="widget-next"><span class="wg-next-label">Next</span>${icon("step")}</button>
      <button type="button" class="btn btn-ghost btn-sm" data-act="reset" data-testid="widget-reset">${icon("reset")}<span>Reset</span></button>
      <span class="wg-play" hidden>
        <button type="button" class="btn btn-secondary btn-sm" data-act="play" aria-pressed="false" data-testid="widget-play">${icon("play")}<span>Play</span></button>
        <label class="wg-speed"><span>Speed</span><select class="wg-speed-select" data-act="speed">${SPEEDS.map(([v, l]) => `<option value="${v}"${v === "1200" ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      </span>
      <span class="wg-spacer"></span>
      <button type="button" class="btn btn-ghost btn-sm" data-act="edit" aria-expanded="false" aria-controls="${id}-editor" data-testid="widget-edit"${o.editable === false ? " hidden" : ""}>${icon("edit")}<span>Edit input</span></button>
      <button type="button" class="btn btn-ghost btn-sm" data-act="print" data-testid="widget-print">${icon("print")}<span>Print snapshot</span></button>
    </div>
    <p class="wg-keys">Keys: <kbd>${icon("arrow-left")}<span class="sr-only">Left arrow</span></kbd> <kbd>${icon("arrow-right")}<span class="sr-only">Right arrow</span></kbd> step, <kbd>Enter</kbd> checks your answer.</p>
    <div class="wg-editor" id="${id}-editor" hidden></div>
    <div class="wg-grid">
      <section class="wg-box wg-code" aria-labelledby="${id}-code-h">
        <p class="wg-box-head"><span class="wg-label" id="${id}-code-h">Java</span><span class="wg-code-where"></span></p>
        <div class="wg-code-scroll" tabindex="0" role="region" aria-label="Java code"><pre class="wg-pre"><code class="wg-lines"></code></pre></div>
      </section>
      <div class="wg-side">
        <section class="wg-box wg-inv" aria-labelledby="${id}-inv-h"><p class="wg-box-head"><span class="wg-label" id="${id}-inv-h">Invariant</span></p><p class="wg-inv-text"></p></section>
        <section class="wg-box wg-vars" aria-labelledby="${id}-vars-h"><p class="wg-box-head"><span class="wg-label" id="${id}-vars-h">Variables</span></p><table class="wg-vars-table"><caption class="sr-only">Variables after this step</caption><tbody></tbody></table></section>
      </div>
    </div>
  </div>
  <p class="wg-status sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="widget-status"></p>
</div>
<div class="wg-print"></div>`;
    if (container.replaceChildren) container.replaceChildren(root); else { container.innerHTML = ""; container.appendChild(root); }
    const q = sel => root.querySelector(sel);
    const E = {
      error: q(".wg-error"), main: q(".wg-main"), subgoals: q(".wg-subgoals"), stepno: q(".wg-stepno"), dots: q(".wg-dots"),
      desc: q(".wg-stage-desc"), view: q(".wg-view"), panel: q(".wg-panel"), toolbar: q(".wg-toolbar"),
      back: q('[data-act="back"]'), next: q('[data-act="next"]'), nextLabel: q(".wg-next-label"), reset: q('[data-act="reset"]'),
      playBox: q(".wg-play"), play: q('[data-act="play"]'), speed: q('[data-act="speed"]'), edit: q('[data-act="edit"]'), print: q('[data-act="print"]'),
      editor: q(".wg-editor"), lines: q(".wg-lines"), codeScroll: q(".wg-code-scroll"), where: q(".wg-code-where"),
      inv: q(".wg-inv-text"), vars: q(".wg-vars-table tbody"), status: q(".wg-status"), printBox: q(".wg-print")
    };

    // ---------------- events to the host
    function emit(type, data) {
      if (typeof o.onEvent !== "function") return;
      try { o.onEvent(Object.assign({ type, key, widget: o.widget, engine: o.engine, at: Date.now() }, data)); }
      catch (e) { if (typeof console !== "undefined") console.error("DSA.widgets: onEvent failed", e); }
    }
    let announceTimer = 0;
    function announce(text) {
      E.status.textContent = "";
      clearTimeout(announceTimer);
      announceTimer = setTimeout(() => { E.status.textContent = String(text).replace(/`/g, ""); }, 40);
    }
    const n = () => st.steps.length;
    const needsAsk = k => st.mode === "predict" && k > 0 && k < n() && !!st.steps[k].ask && !st.answers[k];
    const rightCount = () => st.answers.filter(a => a && a.correct).length;
    const askedCount = () => st.answers.filter(Boolean).length;
    function stepText(i) {
      const s = st.steps[i];
      if (!s) return "";
      const prev = st.steps[i - 1];
      const changed = Object.keys(s.vars).filter(k => !prev || canon(prev.vars[k]) !== canon(s.vars[k])).map(k => `${k} = ${fmt(s.vars[k], { char: chars.has(k) })}`);
      const lineText = (st.code.split("\n")[s.line - 1] || "").trim();
      return `Step ${i + 1} of ${n()}: ${s.subgoal}. Line ${s.line}: ${lineText}${changed.length ? ". " + changed.join(", ") : ""}. ${s.note || ""}`;
    }

    // ---------------- loading an input
    function load(input, why) {
      pause();
      const res = W.trace(key, input);
      if (!res.ok) {
        showErrors(res.errors);
        if (!st.steps.length) { E.main.hidden = false; openEditor(input, res.errors); E.main.querySelector(".wg-grid").hidden = true; E.toolbar.querySelectorAll("button:not([data-act=edit])").forEach(b => { b.hidden = true; }); q(".wg-keys").hidden = true; q(".wg-progress").hidden = true; q(".wg-stage").hidden = true; }
        return false;
      }
      E.error.hidden = true;
      E.main.querySelector(".wg-grid").hidden = false;
      for (const sel of [".wg-keys", ".wg-progress", ".wg-stage"]) q(sel).hidden = false;
      E.toolbar.querySelectorAll("button").forEach(b => { b.hidden = b === E.edit && o.editable === false; });
      st.input = res.input;
      if (!st.original) st.original = cloneData(res.input);
      st.code = res.code;
      st.steps = res.steps;
      st.idx = 0; st.max = 0; st.answers = []; st.completed = false; st.shown = null;
      if (why) st.pass++;
      st.phase = needsAsk(1) ? "ask" : "idle";
      renderCode();
      renderSubgoals();
      render();
      E.printBox.innerHTML = "";
      return true;
    }
    function showErrors(errors) {
      E.error.innerHTML = `<p class="wg-error-title">${icon("alert")}<span>This input cannot be used</span></p><ul>${errors.map(e => `<li>${esc(e.message)}</li>`).join("")}</ul>`;
      E.error.hidden = false;
    }

    // ---------------- rendering
    function renderCode() {
      E.lines.innerHTML = highlight(st.code).map((h, i) => `<span class="wg-line" data-n="${i + 1}">${h || " "}</span>`).join("");
    }
    function renderSubgoals() {
      const seen = [];
      for (const s of st.steps) if (!seen.includes(s.subgoal)) seen.push(s.subgoal);
      E.subgoals.innerHTML = seen.map((g, i) => `<li class="wg-sg" data-sg="${esc(g)}"><span class="wg-sg-n" aria-hidden="true">${i + 1}</span><span>${esc(g)}</span></li>`).join("");
    }
    function applyMotion() { root.classList.toggle("wg-reduced", reducedMotion()); }
    function render() {
      applyMotion();
      root.setAttribute("data-mode", st.mode);
      for (const r of root.querySelectorAll(`input[name="${id}-mode"]`)) r.checked = r.value === st.mode;
      const s = st.steps[st.idx];
      if (!s) return;
      st.max = Math.max(st.max, st.idx);
      E.stepno.textContent = `Step ${st.idx + 1} of ${n()}`;
      for (const li of E.subgoals.children) {
        const cur = li.getAttribute("data-sg") === s.subgoal;
        li.classList.toggle("is-current", cur);
        if (cur) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      }
      if (n() <= 90) {
        E.dots.innerHTML = st.steps.map((x, i) => {
          const a = st.answers[i];
          const c = "wg-dot" + (i === st.idx ? " is-current" : "") + (i <= st.max ? " is-seen" : "") + (a ? (a.correct ? " is-right" : " is-wrong") : "") + (x.mark && i <= st.max ? " is-mark" : "");
          return `<span class="${c}"></span>`;
        }).join("");
      } else E.dots.innerHTML = `<span class="wg-bar-progress"><span style="width:${(((st.idx + 1) / n()) * 100).toFixed(1)}%"></span></span>`;
      if (st.shown !== st.idx) renderStage();
      // code
      const prevCur = E.lines.querySelector(".is-current");
      if (prevCur) { prevCur.classList.remove("is-current"); prevCur.removeAttribute("aria-current"); }
      const cur = E.lines.querySelector(`[data-n="${s.line}"]`);
      if (cur) { cur.classList.add("is-current"); cur.setAttribute("aria-current", "true"); scrollCode(cur); }
      E.where.textContent = `line ${s.line}`;
      E.inv.innerHTML = rich(s.invariant || "");
      renderVars(s, st.steps[st.idx - 1] || null);
      renderPanel();
      renderToolbar();
    }
    function renderStage() {
      const s = st.steps[st.idx];
      const ctx = { prev: st.steps[st.idx - 1] || null, from: st.shown != null ? st.steps[st.shown] || null : null, index: st.idx, total: n(), input: st.input, steps: st.steps, reduced: reducedMotion(), h: W._h, parts: P };
      let html = "", desc = "";
      try {
        html = renderer.render(s, ctx);
        desc = renderer.describe ? renderer.describe(s, ctx) : P.describe(s.view);
      } catch (e) {
        if (typeof console !== "undefined") console.error(`DSA.widgets: the ${o.widget} renderer failed`, e);
        html = `<p class="wg-empty">This step could not be drawn.</p>`;
      }
      E.view.innerHTML = String(html);
      E.desc.textContent = String(desc || "").replace(/`/g, "");
      st.shown = st.idx;
      hideStage();
      markScrollers();
    }
    /**
     * The stage is a picture: screen readers get E.desc instead. Everything in it is aria-hidden
     * except the boxes that scroll sideways ([data-wg-scroll]), which get a tab stop when they
     * overflow and so must not sit inside an aria-hidden subtree (axe: aria-hidden-focus).
     */
    function hideStage() {
      if (!E.view.querySelector("[data-wg-scroll]")) { E.view.setAttribute("aria-hidden", "true"); return; }
      E.view.removeAttribute("aria-hidden");
      (function hide(node) {
        for (const child of Array.from(node.children)) {
          if (child.hasAttribute("data-wg-scroll")) { for (const c of Array.from(child.children)) c.setAttribute("aria-hidden", "true"); }
          else if (child.querySelector("[data-wg-scroll]")) hide(child);
          else child.setAttribute("aria-hidden", "true");
        }
      })(E.view);
    }
    function markScrollers() {
      for (const box of E.view.querySelectorAll("[data-wg-scroll]")) {
        const scrolls = box.scrollWidth > box.clientWidth + 1;
        if (scrolls) { box.tabIndex = 0; box.setAttribute("role", "region"); box.setAttribute("aria-label", `${box.getAttribute("data-wg-scroll")} (scrolls sideways)`); }
        else { box.removeAttribute("tabindex"); box.removeAttribute("role"); box.removeAttribute("aria-label"); }
      }
    }
    function scrollCode(line) {
      const box = E.codeScroll;
      const top = line.offsetTop, bottom = top + line.offsetHeight;
      if (top < box.scrollTop + 4 || bottom > box.scrollTop + box.clientHeight - 4) box.scrollTop = Math.max(0, top - box.clientHeight / 3);
    }
    function renderVars(s, prev) {
      const names = Object.keys(s.vars);
      if (!names.length) { E.vars.innerHTML = `<tr><td class="wg-muted" colspan="2">No variables yet.</td></tr>`; return; }
      E.vars.innerHTML = names.map(k => {
        const changed = !!prev && canon(prev.vars[k]) !== canon(s.vars[k]);
        return `<tr${changed ? ' class="is-changed"' : ""}><th scope="row"><code>${esc(k)}</code></th><td><code>${esc(fmt(s.vars[k], { char: chars.has(k) }))}</code>${changed ? ' <span class="wg-changed">changed</span>' : ""}</td></tr>`;
      }).join("");
    }
    function answerText(a) { return a.kind === "number" ? num(a.answer) : a.answer; }
    function noteHTML(s, i) {
      const prevAns = st.answers[i];
      const mine = prevAns && st.phase !== "feedback" ? `<p class="wg-mine">${icon(prevAns.correct ? "check" : "x")}<span>Your prediction for this step: ${esc(prevAns.givenText)} (${prevAns.correct ? "right" : "not right"}).</span></p>` : "";
      const mark = s.mark ? `<div class="wg-markbox tone-${esc(s.mark.tone || "bad")}" data-testid="widget-mark"><p>${icon(s.mark.tone === "warn" ? "alert" : "bug")}<b>${esc(s.mark.label || "Note")}</b></p>${s.mark.text ? `<p>${rich(s.mark.text)}</p>` : ""}</div>` : "";
      return `${mark}${s.note ? `<div class="wg-note"><p class="wg-kicker">${i === 0 ? "Start" : "What happened"}</p><p>${rich(s.note)}</p></div>` : ""}${mine}`;
    }
    function renderPanel() {
      const s = st.steps[st.idx];
      let h = "";
      if (st.phase === "ask") {
        const k = st.idx + 1, a = st.steps[k].ask;
        const qid = `${id}-q${k}`;
        let control;
        if (a.kind === "choice") control = `<fieldset class="wg-choices"><legend class="sr-only">${esc(a.prompt.replace(/`/g, ""))}</legend>${a.options.map((op, j) => `<label class="wg-choice"><input type="radio" name="${id}-ans" value="${j}"><span>${rich(op)}</span></label>`).join("")}</fieldset>`;
        else control = `<div class="wg-answer"><label class="wg-answer-label" for="${id}-ans">Your answer</label><input class="input wg-answer-input" id="${id}-ans" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="${qid} ${id}-err" data-testid="widget-answer"></div>`;
        h = `${s.note || s.mark ? noteHTML(s, st.idx) : ""}<form class="wg-ask" novalidate data-k="${k}" data-testid="widget-ask"><p class="wg-kicker">Predict step ${k + 1}</p><p class="wg-q" id="${qid}">${rich(a.prompt)}</p>${control}<p class="wg-ask-err" id="${id}-err" hidden></p><p class="wg-ask-actions"><button type="submit" class="btn btn-primary btn-sm" data-testid="widget-check">${icon("check")}<span>Check</span></button></p></form>`;
      } else if (st.phase === "feedback") {
        const a = s.ask, ans = st.answers[st.idx];
        h = `<div class="wg-feedback ${ans.correct ? "is-right" : "is-wrong"}" data-testid="widget-feedback"><p class="wg-verdict">${icon(ans.correct ? "check" : "x")}<span>${ans.correct ? "Right" : "Not quite"}</span></p><p>${ans.correct ? `${rich(answerText(a))}.` : `You said ${esc(ans.givenText)}; the answer is ${rich(answerText(a))}.`}${a.why ? " " + rich(a.why) : ""}</p></div>${noteHTML(s, st.idx)}`;
      } else h = noteHTML(s, st.idx);
      if (st.idx === n() - 1) {
        const total = st.steps.filter((x, i) => i > 0 && x.ask).length;
        const right = rightCount();
        h += st.mode === "predict" && askedCount() ? `<div class="wg-done" data-testid="widget-done"><p><b>End of the trace.</b> You predicted ${right} of ${plural(total, "step")} correctly${right === total ? ": every one." : "."}</p><p class="btn-row"><button type="button" class="btn btn-secondary btn-sm" data-act="retry">${icon("reset")}<span>Try the predictions again</span></button><button type="button" class="btn btn-ghost btn-sm" data-act="explore">${icon("play")}<span>Watch it in Explore mode</span></button></p></div>`
          : `<div class="wg-done" data-testid="widget-done"><p><b>End of the trace.</b> ${plural(n(), "step")}.</p></div>`;
      }
      E.panel.innerHTML = h;
    }
    function renderToolbar() {
      const atEnd = st.idx >= n() - 1;
      E.back.disabled = st.idx === 0;
      const blocked = st.phase === "ask" || atEnd;
      E.next.setAttribute("aria-disabled", String(blocked));
      E.next.classList.toggle("is-blocked", blocked);
      E.nextLabel.textContent = st.mode === "explore" ? "Step" : st.phase === "ask" ? "Next step" : needsAsk(st.idx + 1) ? "Next question" : "Next";
      E.next.title = st.phase === "ask" ? "Answer the question first" : atEnd ? "This is the last step" : "";
      E.playBox.hidden = st.mode !== "explore";
      E.play.setAttribute("aria-pressed", String(st.playing));
      E.play.innerHTML = `${icon(st.playing ? "pause" : "play")}<span>${st.playing ? "Pause" : "Play"}</span>`;
    }

    // ---------------- actions
    function go(i, quiet) {
      st.idx = clamp(i, 0, n() - 1);
      render();
      if (!quiet) announce(stepText(st.idx));
    }
    function focusAsk(nudge) {
      const first = E.panel.querySelector('.wg-ask input[type="radio"]:checked') || E.panel.querySelector(".wg-ask input");
      if (first) first.focus();
      if (nudge) {
        const err = E.panel.querySelector(".wg-ask-err");
        if (err) { err.textContent = "Answer this question first; the step is revealed after you check."; err.hidden = false; }
        announce("Answer the question first.");
      }
    }
    function next() {
      if (!n()) return;
      if (st.phase === "ask") { focusAsk(true); return; }
      const k = st.idx + 1;
      if (k >= n()) { announce("This is the last step."); return; }
      if (needsAsk(k)) {
        st.phase = "ask";
        renderPanel(); renderToolbar();
        focusAsk(false);
        announce(`Predict step ${k + 1}: ${st.steps[k].ask.prompt}`);
        return;
      }
      st.phase = "idle";
      go(k);
    }
    function back() {
      pause();
      if (st.idx === 0) { if (st.phase === "ask") return; return; }
      st.phase = "idle";
      go(st.idx - 1);
    }
    function reset(focus) {
      pause();
      st.idx = 0; st.max = 0; st.answers = []; st.pass++; st.completed = false; st.shown = null;
      st.phase = needsAsk(1) ? "ask" : "idle";
      render();
      announce("Back to the first step." + (st.phase === "ask" ? " Predict step 2." : ""));
      if (focus && st.phase === "ask") focusAsk(false);
    }
    function commit(form) {
      const k = +form.getAttribute("data-k");
      if (k !== st.idx + 1 || st.phase !== "ask") return;
      const a = st.steps[k].ask;
      const err = form.querySelector(".wg-ask-err");
      let given = null, givenText = "";
      if (a.kind === "choice") {
        const r = form.querySelector('input[type="radio"]:checked');
        if (r) { given = a.options[+r.value]; givenText = given.replace(/`/g, ""); }
      } else {
        const inp = form.querySelector(".wg-answer-input");
        given = inp.value; givenText = inp.value.trim();
      }
      const verdict = checkAnswer(a, given);
      if (verdict === null) {
        err.textContent = a.kind === "choice" ? "Choose one of the answers first." : a.kind === "number" && String(given || "").trim() ? "Type a number, for example 3 or -1." : "Type your answer first.";
        err.hidden = false;
        const inp = form.querySelector(".wg-answer-input");
        if (inp) inp.setAttribute("aria-invalid", "true");
        focusAsk(false);
        return;
      }
      st.answers[k] = { given, givenText, correct: verdict };
      const s = st.steps[k];
      emit("prediction", { step: k, subgoal: s.subgoal, line: s.line, kind: a.kind, prompt: a.prompt, answer: a.answer, given, correct: verdict, mode: st.mode, pass: st.pass });
      st.phase = "feedback";
      st.idx = k;
      render();
      if (k === n() - 1 && !st.completed) {
        st.completed = true;
        const total = st.steps.filter((x, i) => i > 0 && x.ask).length;
        emit("complete", { right: rightCount(), wrong: askedCount() - rightCount(), total, pass: st.pass });
      }
      const target = k === n() - 1 ? E.panel.querySelector(".wg-done button") || E.next : E.next;
      target.focus();
      announce(`${verdict ? "Right" : "Not quite, the answer is " + answerText(a).replace(/`/g, "")}. ${stepText(k)}`);
    }
    function setMode(m, fromUser) {
      if (m !== "predict" && m !== "explore") return;
      pause();
      st.mode = m;
      st.phase = m === "predict" && needsAsk(st.idx + 1) ? "ask" : "idle";
      render();
      if (fromUser) { emit("mode", { mode: m }); announce(m === "explore" ? "Explore mode: step freely or press Play." : "Predict mode: answer each question to reveal the next step."); }
    }
    function play() {
      if (st.mode !== "explore" || !n()) return;
      if (st.playing) { pause(); return; }
      if (st.idx >= n() - 1) go(0, true);
      st.playing = true;
      renderToolbar();
      const tick = () => {
        if (!st.playing) return;
        if (st.idx >= n() - 1) { pause(); announce("End of the trace."); return; }
        go(st.idx + 1);
        st.timer = setTimeout(tick, st.speed);
      };
      st.timer = setTimeout(tick, Math.min(st.speed, 600));
    }
    function pause() {
      if (!st.playing && !st.timer) return;
      st.playing = false;
      clearTimeout(st.timer);
      st.timer = 0;
      if (st.steps.length) renderToolbar();
    }

    // ---------------- input editor
    function openEditor(values, errors) {
      const f = W.format(key);
      const val = values || st.input || (spec && spec.example) || {};
      const errOf = name => (errors || []).filter(e => e.field === name).map(e => e.message);
      const formErr = (errors || []).filter(e => !e.field || !(f && f.fields.some(x => x.name === e.field))).map(e => e.message);
      let fields = "";
      if (f && f.fields.length) {
        fields = f.fields.map(fd => {
          const fid = `${id}-f-${fd.name}`, errs = errOf(fd.name), errId = fid + "-err", hintId = fid + "-hint";
          const hint = fieldHint(fd);
          const describedby = [hint ? hintId : "", errs.length ? errId : ""].filter(Boolean).join(" ");
          const common = `id="${fid}" name="${esc(fd.name)}"${describedby ? ` aria-describedby="${describedby}"` : ""}${errs.length ? ' aria-invalid="true"' : ""}`;
          let control;
          if (fd.type.t === "boolean") control = `<label class="wg-check"><input type="checkbox" ${common}${val[fd.name] ? " checked" : ""}><span>${esc(fd.name)} <span class="wg-type">${esc(fd.text)}</span></span></label>`;
          else if (fd.type.t === "enum") control = `<select class="select wg-input" ${common}>${fd.type.values.map(v => `<option${v === val[fd.name] ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
          else control = `<input class="input wg-input" type="text" autocomplete="off" spellcheck="false" ${common} value="${esc(toText(fd, val[fd.name]))}">`;
          const label = fd.type.t === "boolean" ? "" : `<label class="wg-flabel" for="${fid}">${esc(fd.name)} <span class="wg-type">${esc(fd.text)}</span></label>`;
          return `<div class="wg-field${errs.length ? " has-error" : ""}" data-field="${esc(fd.name)}">${label}${control}${hint ? `<p class="wg-hint" id="${hintId}">${esc(hint)}</p>` : ""}<p class="wg-field-err" id="${errId}"${errs.length ? "" : " hidden"}>${esc(errs.join(" "))}</p></div>`;
        }).join("");
      } else {
        fields = `<div class="wg-field" data-field="*"><label class="wg-flabel" for="${id}-f-all">Input (JSON)</label><textarea class="textarea wg-input" id="${id}-f-all" rows="4" spellcheck="false">${esc(compact(val))}</textarea></div>`;
      }
      const lim = Object.assign({}, W.LIMITS, spec && spec.limits);
      E.editor.innerHTML = `<form class="wg-edit-form" novalidate data-testid="widget-editor"><p class="wg-kicker">Edit the input</p>${f ? `<p class="wg-format">Format: <code>${esc(f.text)}</code></p>` : ""}<p class="wg-format">Limits: lists up to ${lim.len} values, numbers between ${num(-lim.abs)} and ${lim.abs}, text up to ${lim.str} characters.</p><div class="wg-form-err" role="alert"${formErr.length ? "" : " hidden"}>${formErr.map(m => `<p>${esc(m)}</p>`).join("")}</div><div class="wg-fields">${fields}</div><p class="btn-row"><button type="submit" class="btn btn-primary btn-sm" data-testid="widget-apply">Run with this input</button><button type="button" class="btn btn-secondary btn-sm" data-act="restore">Use the original input</button>${st.steps.length ? '<button type="button" class="btn btn-ghost btn-sm" data-act="close-editor">Cancel</button>' : ""}</p></form>`;
      E.editor.hidden = false;
      st.editor = true;
      E.edit.setAttribute("aria-expanded", "true");
    }
    function fieldHint(fd) {
      const t = fd.type;
      const bits = [];
      if (simpleList(t)) bits.push("Numbers separated by commas, for example 1, 3, 5.");
      else if (t.t === "int") bits.push("A whole number.");
      else if (t.t === "string") bits.push("Text, typed as it is (no quotes).");
      else if (t.t === "tuples") bits.push("A list of lists, for example " + (fd.text.match(/\[\[[^\]]*\]/) ? "[[1, 4, 20], [3, 6, 15]]" : "[[…], […]]") + ".");
      else if (t.t === "array" && t.of.t === "string") bits.push("Items separated by commas, or a list in [ ] with quotes.");
      if (fd.hint && !/^e\.g\./.test(fd.hint)) bits.push(`Must be: ${fd.hint.replace(/^\(|\)$/g, "")}.`);
      return bits.join(" ");
    }
    function closeEditor(focus) {
      E.editor.hidden = true;
      E.editor.innerHTML = "";
      st.editor = false;
      E.edit.setAttribute("aria-expanded", "false");
      if (focus) E.edit.focus();
    }
    function applyEditor(form) {
      const f = W.format(key);
      const input = {};
      const errors = [];
      if (f && f.fields.length) {
        for (const fd of f.fields) {
          const ctl = form.querySelector(`[name="${fd.name}"]`);
          if (!ctl) continue;
          if (fd.type.t === "boolean") { input[fd.name] = ctl.checked; continue; }
          if (fd.type.t === "enum") { input[fd.name] = ctl.value; continue; }
          if (fd.optional && !ctl.value.trim()) continue;
          const r = fromText(fd, ctl.value);
          if (r.error) errors.push({ field: fd.name, message: r.error }); else input[fd.name] = r.value;
        }
      } else {
        const r = parseLoose(form.querySelector("textarea").value);
        if (!r.ok) errors.push({ field: null, message: r.error }); else Object.assign(input, r.value);
      }
      if (!errors.length) {
        const v = W.validate(key, input);
        if (!v.ok) errors.push(...v.errors);
      }
      if (errors.length) {
        openEditor(input, errors);
        const bad = E.editor.querySelector('[aria-invalid="true"]') || E.editor.querySelector(".wg-form-err:not([hidden])");
        if (bad) { if (bad.tabIndex < 0 && !/INPUT|SELECT|TEXTAREA/.test(bad.tagName)) bad.tabIndex = -1; bad.focus(); }
        announce("The input has problems: " + errors.map(e => e.message).join(". "));
        return;
      }
      const ok = load(input, "input");
      if (ok) {
        closeEditor(false);
        E.next.focus();
        emit("input", { input: cloneData(st.input) });
        announce(`New input: ${plural(n(), "step")}. ` + (st.phase === "ask" ? "Predict step 2." : stepText(0)));
      } else openEditor(input, []);
    }

    // ---------------- print snapshot
    function snapshotHTML() {
      const lines = st.code.split("\n");
      const rows = st.steps.map((s, i) => {
        const prev = st.steps[i - 1];
        const vars = Object.keys(s.vars).map(k => {
          const changed = !!prev && canon(prev.vars[k]) !== canon(s.vars[k]);
          const t = `${esc(k)} = ${esc(fmt(s.vars[k], { char: chars.has(k) }))}`;
          return changed ? `<b>${t}</b>` : t;
        }).join("<br>");
        const a = s.ask;
        const ans = st.answers[i];
        const q = a ? `<p class="wg-pq"><b>Predict:</b> ${rich(a.prompt)} <b>Answer:</b> ${rich(answerText(a))}${ans ? ` (you: ${esc(ans.givenText)}, ${ans.correct ? "right" : "not right"})` : ""}</p>` : "";
        const mark = s.mark ? `<p class="wg-pq"><b>${esc(s.mark.label || "Note")}:</b> ${rich(s.mark.text || "")}</p>` : "";
        return `<tr><th scope="row">${i + 1}</th><td>${esc(s.subgoal)}</td><td><span class="wg-pline">${s.line}</span> <code>${esc((lines[s.line - 1] || "").trim())}</code></td><td><code class="wg-pvars">${vars || "\u2014"}</code></td><td>${q}${mark}${rich(s.note || "")}</td></tr>`;
      }).join("");
      const asked = askedCount();
      return `<div class="wg-print-inner"><p class="wg-print-title"><b>Every step of the trace</b> (${plural(n(), "step")})</p><p class="wg-print-meta">Input: <code>${esc(compact(st.input))}</code>${asked ? ` \u00b7 your predictions: ${rightCount()} of ${asked} right` : ""} \u00b7 Java mirror: practice/widgets/${esc(o.widget)}/${esc(o.engine)}.java</p><pre class="wg-print-code"><code>${lines.map((l, i) => `<span class="wg-pl" data-n="${i + 1}">${esc(l) || " "}</span>`).join("")}</code></pre><table class="wg-print-table"><caption class="sr-only">Every step of the trace</caption><thead><tr><th scope="col">Step</th><th scope="col">Subgoal</th><th scope="col">Line</th><th scope="col">Variables</th><th scope="col">What happens</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    function preparePrint() { if (st.steps.length) E.printBox.innerHTML = snapshotHTML(); }
    function afterPrint() {
      clearTimeout(st.printTimer);
      document.documentElement.classList.remove("wg-printing");
      root.classList.remove("wg-print-target");
    }
    function printSnapshot() {
      preparePrint();
      document.documentElement.classList.add("wg-printing");
      root.classList.add("wg-print-target");
      emit("print", {});
      try { G.print(); } catch (e) { /* printing unavailable */ }
      clearTimeout(st.printTimer);
      st.printTimer = setTimeout(afterPrint, 1500);
    }

    // ---------------- wiring
    listen(root, "click", e => {
      const t = e.target.closest && e.target.closest("[data-act]");
      if (!t || !root.contains(t) || t.tagName === "SELECT") return;
      const act = t.getAttribute("data-act");
      if (act === "next") { if (st.mode === "explore") pause(); next(); }
      else if (act === "back") back();
      else if (act === "reset") reset(true);
      else if (act === "retry") reset(true);
      else if (act === "explore") { setMode("explore", true); E.play.focus(); }
      else if (act === "play") play();
      else if (act === "edit") { if (st.editor) closeEditor(true); else { pause(); openEditor(); const first = E.editor.querySelector(".wg-input, input"); if (first) first.focus(); } }
      else if (act === "close-editor") closeEditor(true);
      else if (act === "restore") { openEditor(st.original || (spec && spec.example) || {}, []); const first = E.editor.querySelector(".wg-input, input"); if (first) first.focus(); }
      else if (act === "print") printSnapshot();
    });
    listen(root, "submit", e => {
      e.preventDefault();
      const f = e.target;
      if (f.classList.contains("wg-ask")) commit(f);
      else if (f.classList.contains("wg-edit-form")) applyEditor(f);
    });
    listen(root, "change", e => {
      const t = e.target;
      if (t.name === `${id}-mode`) setMode(t.value, true);
      else if (t.matches && t.matches('[data-act="speed"]')) { st.speed = +t.value || 1200; if (st.playing) { pause(); play(); } }
      else if (t.name === `${id}-ans`) { const err = E.panel.querySelector(".wg-ask-err"); if (err) err.hidden = true; }
    });
    listen(root, "input", e => {
      if (e.target.classList && e.target.classList.contains("wg-answer-input")) { e.target.removeAttribute("aria-invalid"); const err = E.panel.querySelector(".wg-ask-err"); if (err) err.hidden = true; }
    });
    listen(root, "keydown", e => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      const tag = t.tagName;
      const typing = tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && !/^(radio|checkbox|button|submit)$/i.test(t.type));
      const radio = tag === "INPUT" && t.type === "radio";
      if (e.key === "Escape" && st.editor && t.closest(".wg-editor")) { e.preventDefault(); closeEditor(true); return; }
      if (e.key === "Enter" && radio && t.closest(".wg-ask")) { e.preventDefault(); commit(t.closest(".wg-ask")); return; }
      if (typing || radio || t.closest(".wg-editor")) return;
      if (t.hasAttribute && t.hasAttribute("data-wg-scroll")) return;      // a focused drawing scrolls with the arrow keys
      if (e.key === "ArrowRight") { e.preventDefault(); if (st.mode === "explore") pause(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
    });

    function destroy() {
      pause();
      clearTimeout(announceTimer);
      afterPrint();
      if (ac) ac.abort();
      live.delete(inst);
      if (root.parentNode) root.parentNode.removeChild(root);
      if (container.__wg === handle) container.__wg = null;
    }
    const handle = {
      el: root,
      destroy,
      /** For tests and hosts: the current position and answers. */
      state: () => ({ key, index: st.idx, total: n(), phase: st.phase, mode: st.mode, pass: st.pass, answers: st.answers.map((a, i) => (a ? { step: i, correct: a.correct, given: a.given } : null)).filter(Boolean), input: cloneData(st.input) }),
      get steps() { return st.steps; },
      go: i => { st.phase = "idle"; go(i, true); },
      setMode: m => setMode(m, false),
      setInput: v => load(v, "input"),
      snapshot: () => { preparePrint(); return E.printBox; }
    };
    const inst = { handle, preparePrint, afterPrint, applyMotion, refit: markScrollers };
    live.add(inst);

    if (!fn) {
      E.main.hidden = true;
      E.error.innerHTML = `<p class="wg-error-title">${icon("alert")}<span>This visualiser is not available</span></p><p>There is no engine <code>${esc(key)}</code> in this build.</p>`;
      E.error.hidden = false;
      root.querySelector(".wg-modes").hidden = true;
      return inst;
    }
    const first = o.input != null ? o.input : spec.example;
    if (!load(first) && o.input != null && spec.example) {
      E.error.insertAdjacentHTML("beforeend", `<p><button type="button" class="btn btn-secondary btn-sm" data-act="restore">Use the example input instead</button></p>`);
      st.original = cloneData(spec.example);
    }
    return inst;
  }
})();
