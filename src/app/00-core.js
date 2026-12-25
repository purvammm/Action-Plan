/* SD core: the namespace, SD.util and the event bus (docs/APP-API.md §2).
   Classic script, concatenated with the others at the end of <body>. It also loads in Node unit tests
   (vm context), so nothing here touches the DOM at load time. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  SD.screens = SD.screens || {};

  // ---------------------------------------------------------------- HTML safety
  class SafeHtml {
    constructor(s) { this.s = s; }
    toString() { return this.s; }
  }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  /** Marks a string as trusted HTML so html`` does not escape it. */
  const raw = (s) => (s instanceof SafeHtml ? s : new SafeHtml(s == null ? '' : String(s)));
  function part(v) {
    if (v == null || v === false || v === true) return '';
    if (v instanceof SafeHtml) return v.s;
    if (Array.isArray(v)) return v.map(part).join('');
    return esc(v);
  }
  /** Tagged template: interpolations are escaped unless they are SafeHtml (raw() or another html``). */
  function html(strings, ...vals) {
    let out = strings[0];
    for (let i = 0; i < vals.length; i++) out += part(vals[i]) + strings[i + 1];
    return new SafeHtml(out);
  }
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };
  /** Plain text from an HTML string (our own content HTML; not a sanitiser). */
  function textOf(h) {
    return String(h == null ? '' : h)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
        if (e[0] === '#') {
          const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
          return Number.isFinite(n) ? String.fromCodePoint(n) : m;
        }
        return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m;
      })
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ---------------------------------------------------------------- DOM helpers
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  /** Event delegation: on(root, 'click', '[data-act]', (e, matched) => …) or on(root, 'input', fn). Returns off(). */
  function on(el, ev, selector, fn, opts) {
    if (typeof selector === 'function') { opts = fn; fn = selector; selector = null; }
    const h = (e) => {
      if (!selector) return fn(e, el);
      const t = e.target && e.target.closest ? e.target.closest(selector) : null;
      if (t && (el === window || el === document || el.contains(t))) fn(e, t);
    };
    el.addEventListener(ev, h, opts);
    return () => el.removeEventListener(ev, h, opts);
  }
  function setHTML(el, h) { el.innerHTML = String(h); return el; }

  // ---------------------------------------------------------------- small helpers
  let uidN = 0;
  const uid = (prefix) => `${prefix || 'sd'}-${(++uidN).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  function debounce(fn, ms) {
    let t = null;
    let args = [];
    const d = (...a) => {
      args = a;
      clearTimeout(t);
      t = setTimeout(() => { t = null; fn(...args); }, ms);
    };
    d.flush = () => { if (t) { clearTimeout(t); t = null; fn(...args); } };
    d.cancel = () => { clearTimeout(t); t = null; };
    d.pending = () => t !== null;
    return d;
  }
  const sum = (arr, f) => arr.reduce((n, x, i) => n + (f ? f(x, i) : x), 0);
  const uniq = (arr) => Array.from(new Set(arr));
  function groupBy(arr, f) {
    const m = new Map();
    for (const x of arr) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    return m;
  }
  const plural = (n, one, many) => `${fmtNum(n)} ${n === 1 ? one : many || one + 's'}`;
  const fmtNum = (n, digits) => (Number.isFinite(n)
    ? n.toLocaleString('en-GB', { maximumFractionDigits: digits == null ? 0 : digits })
    : '–');
  const pct = (x, digits) => (Number.isFinite(x) ? `${fmtNum(x * 100, digits || 0)}%` : '–');
  function fmtBytes(n) {
    if (!Number.isFinite(n)) return '–';
    if (n < 1000) return `${n} B`;
    if (n < 1e6) return `${fmtNum(n / 1e3, n < 1e4 ? 1 : 0)} KB`;
    return `${fmtNum(n / 1e6, 1)} MB`;
  }
  /** Minutes as "45 min", "1 h 5 min", "12 h". */
  function fmtMinutes(m) {
    m = Math.round(m || 0);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r && h < 10 ? `${h} h ${r} min` : `${fmtNum(h)} h`;
  }

  // ---------------------------------------------------------------- dates (learner's local time zone)
  // Dates are "YYYY-MM-DD" strings in local time. parseISO() returns local noon so DST never shifts the day.
  const pad = (n) => String(n).padStart(2, '0');
  const WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const WD_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const isDateStr = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  /** Local date string of a Date, timestamp or ISO timestamp. */
  function iso(d) {
    if (isDateStr(d)) return d;
    const x = d instanceof Date ? d : new Date(d);
    if (Number.isNaN(x.getTime())) return null;
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  }
  const now = () => (SD.util && SD.util.now ? SD.util.now() : new Date());
  const todayISO = () => iso(now());
  function parseISO(s) {
    if (!isDateStr(s)) return null;
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  function addDays(s, n) {
    const d = parseISO(s);
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  const utcDay = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
  /** Whole days from b to a (a − b). */
  const diffDays = (a, b) => Math.round(utcDay(a) - utcDay(b));
  /** Monday = 0 … Sunday = 6. */
  const weekday = (s) => (parseISO(s).getDay() + 6) % 7;
  const weekdayKey = (s) => WD[weekday(s)];
  const weekStart = (s) => addDays(s, -weekday(s));
  /** ISO 8601 week number and year. */
  function isoWeek(s) {
    const thursday = addDays(s, 3 - weekday(s));
    const year = Number(thursday.slice(0, 4));
    const week = 1 + Math.floor(diffDays(thursday, `${year}-01-01`) / 7);
    return { year, week };
  }
  const monthStart = (s) => `${s.slice(0, 7)}-01`;
  const addMonths = (s, n) => {
    const d = parseISO(monthStart(s));
    d.setMonth(d.getMonth() + n);
    return iso(d);
  };
  const daysInMonth = (s) => { const d = parseISO(monthStart(s)); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
  const dtf = {};
  const fmtWith = (opts) => {
    const k = JSON.stringify(opts);
    if (!dtf[k]) dtf[k] = new Intl.DateTimeFormat('en-GB', opts);
    return dtf[k];
  };
  /** "Thursday 7 January 2027" (options: { weekday: false, year: false }). */
  function fmtDate(s, o) {
    o = o || {};
    const d = parseISO(iso(s));
    if (!d) return '';
    const opts = { day: 'numeric', month: 'long' };
    if (o.weekday !== false) opts.weekday = 'long';
    if (o.year !== false) opts.year = 'numeric';
    return fmtWith(opts).format(d).replace(',', '');
  }
  /** "Thu 7 Jan" (or "Thu 7 Jan 2027" with { year: true }). */
  function fmtShort(s, o) {
    const d = parseISO(iso(s));
    if (!d) return '';
    const opts = { weekday: 'short', day: 'numeric', month: 'short' };
    if (o && o.year) opts.year = 'numeric';
    return fmtWith(opts).format(d).replace(',', '');
  }
  const fmtMonth = (s) => fmtWith({ month: 'long', year: 'numeric' }).format(parseISO(iso(s)));
  const fmtTime = (ts) => fmtWith({ hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
  /** "today", "yesterday", "tomorrow", "in 3 days", "4 days ago". */
  function fmtRelDay(s, from) {
    const n = diffDays(iso(s), from || todayISO());
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    return n > 0 ? `in ${n} days` : `${-n} days ago`;
  }

  // ---------------------------------------------------------------- seeded randomness
  /** FNV-1a 32-bit over UTF-8 bytes (same as SDModels.core.hash32). */
  function hash32(str) {
    let h = 0x811c9dc5;
    const bytes = new TextEncoder().encode(String(str));
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  /** mulberry32; seed may be a number or a string (hashed). Returns () => float in [0, 1). */
  function rng(seed) {
    let a = (typeof seed === 'number' ? seed : hash32(seed)) >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rand) {
    const a = arr.slice();
    const r = rand || Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------------------------------------------------------------- answers
  /** Tolerant form of a typed answer: case, spaces, punctuation, hyphens and accents ignored. */
  function normAnswer(s) {
    return String(s == null ? '' : s)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[\s\p{P}]+/gu, '');
  }
  const MULT = {
    k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, t: 1e12, trillion: 1e12,
    lakh: 1e5, lakhs: 1e5, lac: 1e5, cr: 1e7, crore: 1e7, crores: 1e7,
    kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, pb: 1e15,
  };
  /** Parses "1,500", "1.5e6", "2k", "3.2 million", "1.5 lakh", "20 GB". A trailing `unit` (if given) is ignored. */
  function parseNumber(input, unit) {
    if (typeof input === 'number') return input;
    let s = String(input == null ? '' : input).trim().toLowerCase().replace(/[₹$\u00a0]/g, '');
    if (unit) {
      const u = String(unit).trim().toLowerCase();
      if (u && s.endsWith(u)) s = s.slice(0, -u.length);
    }
    s = s.replace(/[,_\s]/g, '').replace(/^≈|^~/, '');
    const m = /^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)([a-z%]*)$/.exec(s);
    if (!m) return NaN;
    const suf = m[2];
    if (suf === '' || suf === '%') return Number(m[1]);
    return MULT[suf] ? Number(m[1]) * MULT[suf] : NaN;
  }

  // ---------------------------------------------------------------- files (work on file://)
  /** Saves text or bytes as a file. */
  function download(name, data, mime) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
    return true;
  }
  /** Copies text to the clipboard; resolves true or false. */
  async function copy(text) {
    text = String(text == null ? '' : text);
    try {
      if (navigator.clipboard && root.isSecureContext !== false) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall back below */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }
  /** Reads a File as text. */
  const readFile = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });

  // ---------------------------------------------------------------- event bus
  function emitter() {
    const m = new Map();
    return {
      on(ev, fn) {
        if (!m.has(ev)) m.set(ev, new Set());
        m.get(ev).add(fn);
        return () => m.get(ev).delete(fn);
      },
      off(ev, fn) { if (m.has(ev)) m.get(ev).delete(fn); },
      emit(ev, ...args) {
        if (!m.has(ev)) return;
        for (const fn of Array.from(m.get(ev))) fn(...args);
      },
    };
  }
  SD.bus = SD.bus || emitter();

  // Callbacks that run once the course data, store and shell are ready (scripts load before <body>).
  const readyFns = [];
  SD.isReady = false;
  SD.onReady = (fn) => { if (SD.isReady) fn(); else readyFns.push(fn); };
  SD._runReady = () => { SD.isReady = true; readyFns.splice(0).forEach((fn) => fn()); };

  SD.util = Object.assign(SD.util || {}, {
    SafeHtml, esc, raw, html, textOf, $, $$, on, setHTML,
    uid, clamp, debounce, sum, uniq, groupBy, plural, fmtNum, pct, fmtBytes, fmtMinutes,
    now: () => new Date(), todayISO, iso, isDateStr, parseISO, addDays, diffDays, weekday, weekdayKey, weekStart, isoWeek,
    monthStart, addMonths, daysInMonth, fmtDate, fmtShort, fmtMonth, fmtTime, fmtRelDay, WD, WD_LONG,
    hash32, rng, shuffle, normAnswer, parseNumber, download, copy, readFile, emitter,
  });
})(typeof window !== 'undefined' ? window : globalThis);
