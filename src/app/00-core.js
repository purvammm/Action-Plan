/* Core: shared helpers, data, router, event bus, store API and widget registry.
 * Every other file builds on the names defined here. See src/APP-SPEC.md.
 * Owned by the course lead; extend through the documented hooks rather than editing. */
'use strict';
(function () {
  const App = (window.App = window.App || {});
  App.KEY = 'k8s-course:v1';
  App.SCHEMA_VERSION = 1;

  // ------------------------------------------------------------- DOM helpers
  /** h('div.card#id', {onclick, class, html, ...attrs}, ...children) */
  function h(sel, attrs, ...kids) {
    const m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(sel || 'div');
    const el = document.createElement((m && m[1]) || 'div');
    if (m && m[2]) for (const part of m[2].match(/[.#][\w-]+/g) || []) part[0] === '.' ? el.classList.add(part.slice(1)) : (el.id = part.slice(1));
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) return c.forEach(add);
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  }
  App.h = h;
  App.$ = (s, r) => (r || document).querySelector(s);
  App.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  App.esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  App.raw = (html) => { const t = document.createElement('template'); t.innerHTML = html || ''; return t.content; };
  App.text = (html) => { const d = document.createElement('div'); d.innerHTML = html || ''; return d.textContent || ''; };

  // ------------------------------------------------------------- small utils
  App.util = {
    debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
    clamp: (n, a, b) => Math.max(a, Math.min(b, n)),
    uid: (p = 'id') => p + '-' + Math.random().toString(36).slice(2, 9),
    shuffle(arr, seed) {
      const a = arr.slice();
      let s = seed == null ? Math.random() * 1e9 : seed;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    /** Local calendar date key, YYYY-MM-DD, in the learner's time zone. */
    dayKey(d = new Date()) { const z = new Date(d); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; },
    parseDay(k) { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d); },
    addDays(k, n) { const d = App.util.parseDay(k); d.setDate(d.getDate() + n); return App.util.dayKey(d); },
    diffDays(a, b) { return Math.round((App.util.parseDay(b) - App.util.parseDay(a)) / 86400000); },
    weekday(k) { return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][App.util.parseDay(k).getDay()]; },
    fmtDate(k, opts) { return App.util.parseDay(k).toLocaleDateString('en-IN', opts || { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); },
    fmtMin(n) { n = Math.round(n || 0); return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ' ' + (n % 60) + ' min' : ''}`; },
    /** Tolerant answer matching for typed answers: case, spaces, quotes and trailing dots are ignored; "/re/i" entries are regexes. */
    matches(input, answers) {
      const norm = (s) => String(s || '').trim().toLowerCase().replace(/[`'"“”‘’]/g, '').replace(/\s+/g, ' ').replace(/[.;]+$/, '');
      const v = norm(input);
      if (!v) return false;
      return (answers || []).some((a) => {
        const m = /^\/(.*)\/([a-z]*)$/.exec(a);
        if (m) { try { return new RegExp(m[1], m[2].includes('i') ? m[2] : m[2] + 'i').test(String(input).trim()); } catch (e) { return false; } }
        return norm(a) === v;
      });
    },
    /** Kubernetes quantity to a number (CPU in cores, memory in bytes). */
    quantity(q) {
      if (typeof q === 'number') return q;
      const m = /^([0-9.]+)\s*([a-zA-Z]*)$/.exec(String(q || '').trim());
      if (!m) return NaN;
      const n = parseFloat(m[1]);
      const u = { '': 1, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12, Ki: 1024, Mi: 1024 ** 2, Gi: 1024 ** 3, Ti: 1024 ** 4 }[m[2]];
      return u == null ? NaN : n * u;
    },
  };

  // ------------------------------------------------------------- data
  try {
    App.C = JSON.parse(document.getElementById('course-data').textContent);
  } catch (e) {
    App.C = null;
    App.bootError = e;
  }

  // ------------------------------------------------------------- event bus
  const listeners = {};
  App.on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); return () => { listeners[ev] = listeners[ev].filter((f) => f !== fn); }; };
  App.emit = (ev, data) => { for (const fn of listeners[ev] || []) { try { fn(data); } catch (e) { console.error(e); } } };

  // ------------------------------------------------------------- store
  // The full store (migrations, quota handling, export/import, undo, reset,
  // blocked-storage banner, cross-tab sync) lives in 01-store.js. This base
  // gives every module the same API from the start.
  App.defaultState = function () {
    const today = App.util.dayKey();
    return {
      schemaVersion: App.SCHEMA_VERSION,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      profile: { name: (App.C && App.C.meta.defaultName) || 'Purvam', startDate: today, pace: 'standard', custom: null, restDays: [], targetDate: null, onboarded: false },
      settings: { theme: 'light', textSize: 'm', reducedMotion: 'system', revision: false, timerMinutes: 25 },
      sessions: {}, lessons: {}, tries: {}, attempts: [], qstats: {}, cards: {}, customCards: [],
      labs: {}, projects: {}, checkpoints: {}, exams: {}, drills: {}, interview: { seen: {}, self: {}, mocks: [], stars: {} },
      notes: {}, log: {}, placement: {}, ui: { route: '#/today', scroll: {}, lastSeen: today },
    };
  };
  App.store = {
    state: null,
    available: true,
    /** Mutate state inside fn(state); saves (debounced 300 ms) and emits 'change'. */
    update(fn, opts) {
      fn(App.store.state);
      App.store.state.updatedAt = new Date().toISOString();
      App.store.queueSave();
      if (!(opts && opts.silent)) App.emit('change', opts && opts.what);
    },
    queueSave: null,
    save() {
      if (!App.store.available) return false;
      try { localStorage.setItem(App.KEY, JSON.stringify(App.store.state)); return true; } catch (e) { App.emit('storage-error', e); return false; }
    },
    load() {
      let raw = null;
      try { raw = localStorage.getItem(App.KEY); } catch (e) { App.store.available = false; }
      let st = null;
      if (raw) { try { st = JSON.parse(raw); } catch (e) { App.store.corruptRaw = raw; } }
      App.store.state = Object.assign(App.defaultState(), st || {});
      return App.store.state;
    },
  };
  App.store.queueSave = App.util.debounce(() => App.store.save(), 300);

  // ------------------------------------------------------------- router
  // Routes are hash paths such as #/today or #/learn/m06/l6.2.
  const routes = [];
  /** App.route('/learn/:module/:item', (params, main) => Node|void, {title, tab}) */
  App.route = (pattern, handler, opts = {}) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/\/:([\w]+)\??/g, (m, k) => { keys.push(k); return m.endsWith('?') ? '(?:/([^/]*))?' : '/([^/]+)'; }) + '/?$');
    routes.push({ pattern, re, keys, handler, opts });
  };
  App.match = (path) => {
    for (const r of routes) {
      const m = r.re.exec(path);
      if (m) return { route: r, params: Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1] ? decodeURIComponent(m[i + 1]) : undefined])) };
    }
    return null;
  };
  App.go = (hash) => { if (location.hash === hash) App.render(); else location.hash = hash; };
  App.currentPath = () => (location.hash || '#/today').replace(/^#/, '') || '/today';

  // ------------------------------------------------------------- widgets
  // App.registerWidget('rollout', { title, mount(el, config, api) { ...; return {destroy()} } })
  App.widgets = {};
  App.registerWidget = (name, def) => { App.widgets[name] = def; };
  App.mountWidget = (el, name, config) => {
    const def = App.widgets[name];
    if (!def) { el.appendChild(h('p.muted', `Simulator "${name}" is not available.`)); return null; }
    try { return def.mount(el, config || {}, App.widgetApi) || null; } catch (e) { console.error(e); el.appendChild(h('p.error', 'This simulator failed to load.')); return null; }
  };
  App.widgetApi = {
    h, store: App.store,
    data: (key) => (App.C && App.C.widgets ? App.C.widgets[key] : null),
    reducedMotion: () => App.prefersReducedMotion ? App.prefersReducedMotion() : window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    record: (name, result) => App.store.update((s) => { s.drills[name] = s.drills[name] || { attempts: [] }; s.drills[name].attempts.push({ at: new Date().toISOString(), ...result }); }),
  };
})();
