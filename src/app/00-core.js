/* 00-core.js — the core API every other script uses.
 *
 *   GA.data                      parsed #ga-data (see tools/build.py for the shape)
 *   GA.h(tag, attrs, ...kids)    element builder. attrs: class, id, style (str|obj), text, html (trusted build HTML),
 *                                on: {event: fn}, aria-*, data-*, role, tabindex, href, type, value, checked, disabled, for ...
 *   GA.esc(s)                    HTML-escape
 *   GA.icon(name, {size})        inline SVG markup string
 *   GA.fmt.{date, day, mins, pct, num, usd, inr, rel}
 *   GA.today()                   local date 'YYYY-MM-DD';  GA.dates.{add, parse, dow, iso}
 *   GA.store.state / update(fn) / on(evt, fn) / flush() / exportJSON() / importJSON(text, mode) / undo() / reset()
 *   GA.router.register(pattern, render, opts) / go(path) / current() / start()
 *   GA.ui.{card, badge, progressBar, ring, tabs, accordion, dialog, toast, callout, copyButton,
 *          downloadText, downloadBlob, enhance, empty, checklist, seg}
 *   GA.plan.{sessions, next, today, markSession, capacity, finishDate, missedDays, streak, paceOf}
 *   GA.log.{addMinutes, day, note}
 *   GA.on(evt, fn) / GA.emit(evt, payload)   tiny event bus ('route', 'change', 'lesson-done', 'session-done')
 */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});

  // ------------------------------------------------------------------ data
  try {
    // The start-up script in template.html unpacks the gzip+base64 data into window.__GA_DATA_TEXT__.
    GA.data = JSON.parse(window.__GA_DATA_TEXT__ || document.getElementById('ga-data').textContent);
    try { delete window.__GA_DATA_TEXT__; } catch (e) { window.__GA_DATA_TEXT__ = undefined; }
  } catch (e) {
    GA.data = { course: { title: 'Course', storage_key: 'genai-course:v1' }, modules: [], plan: [], matrix: { models: [] }, facts: {} };
    console.error('Could not parse course data', e);
  }
  const D = GA.data;
  D.modules = D.modules || [];
  D.plan = D.plan || [];
  // indexes
  GA.idx = { lesson: {}, lab: {}, module: {}, session: {} };
  for (const m of D.modules) {
    GA.idx.module[m.id] = m;
    for (const L of m.lessons || []) GA.idx.lesson[L.id] = L;
    for (const lab of m.labs || []) GA.idx.lab[lab.id] = lab;
  }
  for (const s of D.plan) GA.idx.session[s.id] = s;

  // ------------------------------------------------------------------ events
  const bus = {};
  GA.on = (evt, fn) => { (bus[evt] = bus[evt] || []).push(fn); return () => { bus[evt] = bus[evt].filter((f) => f !== fn); }; };
  GA.emit = (evt, payload) => { for (const fn of bus[evt] || []) { try { fn(payload); } catch (e) { console.error(e); } } };

  // ------------------------------------------------------------------ helpers
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  GA.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);

  GA.h = function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
        else if (k === 'style') { if (typeof v === 'string') el.setAttribute('style', v); else Object.assign(el.style, v); }
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'on') { for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn); }
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (k === 'disabled') el.disabled = !!v;
        else if (k === 'for') el.htmlFor = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) { c.forEach(add); return; }
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  };
  const h = GA.h;
  GA.frag = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };

  // ------------------------------------------------------------------ dates (local time, YYYY-MM-DD)
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  GA.dates = {
    iso, parse,
    add: (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); },
    dow: (s) => (parse(s).getDay() + 6) % 7, // Monday = 0 ... Sunday = 6
    diff: (a, b) => Math.round((parse(b) - parse(a)) / 86400000),
  };
  GA.today = () => iso(new Date());

  // ------------------------------------------------------------------ formatting
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  GA.fmt = {
    date: (s) => { if (!s) return ''; const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; },
    day: (s) => { if (!s) return ''; const d = parse(s); return `${DAYS[GA.dates.dow(s)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; },
    month: (y, m) => `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m]} ${y}`,
    mins: (n) => { n = Math.round(n || 0); if (n < 60) return `${n} min`; const hh = Math.floor(n / 60), mm = n % 60; return mm ? `${hh} h ${mm} min` : `${hh} h`; },
    pct: (x, d = 0) => `${(100 * (x || 0)).toFixed(d)}%`,
    num: (x, d = 0) => Number(x || 0).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d }),
    usd: (x, d = 2) => `USD ${Number(x || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`,
    inr: (x, d = 0) => `₹${Number(x || 0).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })}`,
    rel: (s) => { const n = GA.dates.diff(GA.today(), s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`; },
    DAYS,
  };

  // ------------------------------------------------------------------ icons (stroke icons, currentColor)
  const P = {
    today: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/><rect x="7" y="12" width="4" height="4" rx="1"/>',
    learn: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
    practice: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>',
    progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    plan: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 13h3M8 17h8M14 13h2"/>',
    projects: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><path d="M17 13v8M13 17h8"/>',
    interview: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 10h7M8.5 14h4"/>',
    reference: '<path d="M6 3h9l5 5v13H6z"/><path d="M14 3v6h6M9 13h7M9 17h7"/>',
    notes: '<path d="M4 4h12l4 4v12H4z"/><path d="M8 10h8M8 14h8M8 18h5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    right: '<path d="m9 6 6 6-6 6"/>', left: '<path d="m15 6-6 6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>', step: '<path d="M6 4v16l10-8zM18 4v16"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    flame: '<path d="M12 22c4.4 0 7-2.9 7-6.9C19 11 15 8 14 3c-2.5 2-4 4.5-4 7-1-1-1.5-2-1.6-3.3C6.2 8.4 5 11 5 14.9 5 19 7.6 22 12 22z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    warn: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
    print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="7"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    sim: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M8 11l2 2 4-4"/>',
    lab: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.5"/>',
  };
  GA.icon = function icon(name, opts) {
    const size = (opts && opts.size) || 20;
    if (!P[name] && GA.diagram && GA.diagram.icon) {
      const s = GA.diagram.icon(name);
      if (s) return s;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || P.info}</svg>`;
  };
  GA.iconEl = (name, opts) => { const s = document.createElement('span'); s.className = 'ic'; s.innerHTML = GA.icon(name, opts); return s.firstChild; };

  // ------------------------------------------------------------------ store
  const KEY = (D.course && D.course.storage_key) || 'genai-course:v1';
  const SCHEMA = 1;
  function defaultState() {
    const pace = ((D.course && D.course.paces) || []).find((p) => p.default) || { id: 'standard' };
    return {
      schemaVersion: SCHEMA,
      createdAt: new Date().toISOString(),
      profile: { name: (D.course && D.course.learner && D.course.learner.default_name) || 'Purvam', startDate: GA.today(), pace: pace.id,
        custom: { weekday: [1, 1, 1, 1, 1], weekend: [2, 2], restDow: [] }, targetDate: '', onboarded: false },
      settings: { theme: 'light', textSize: 'M', reducedMotion: false, revision: false, timer: 25 },
      sessions: {},      // id -> {status: done|partial|skipped, minutes, at: 'YYYY-MM-DD', ts}
      lessons: {},       // id -> {done: true, at: ISO}
      quiz: {},          // quizId -> [{at, score, total, secs, wrong: [qid]}] (last 5)
      cards: {},         // cardId -> {box, ease, interval, due, reps, lapses, last, src, front?, back?}
      tryit: {},         // `${lessonId}/${taskId}` -> {answer, correct, at}
      checks: {},        // checklist key -> {index: true}
      notes: {},         // lessonId -> text
      log: {},           // YYYY-MM-DD -> {m: minutes, s: [sessionIds], note: ''}
      plan: { rest: {}, ackMissed: '' },
      mocks: [],         // [{at, format, scores: {dim: 1-4}, avg, pass}]
      widgets: {},
      placement: {},
      ui: { lastRoute: '', scroll: {} },
    };
  }
  function migrate(s) {
    if (!s || typeof s !== 'object') throw new Error('not an object');
    if (!s.schemaVersion) s.schemaVersion = 1;
    if (s.schemaVersion > SCHEMA) throw new Error('This backup comes from a newer version of the course.');
    // v1 is current. Future: if (s.schemaVersion === 1) { ...; s.schemaVersion = 2; }
    const base = defaultState();
    for (const k of Object.keys(base)) if (s[k] == null) s[k] = base[k];
    s.profile = Object.assign(base.profile, s.profile);
    s.profile.custom = Object.assign(base.profile.custom, s.profile.custom || {});
    s.settings = Object.assign(base.settings, s.settings);
    s.plan = Object.assign(base.plan, s.plan);
    s.ui = Object.assign(base.ui, s.ui);
    return s;
  }
  const isQuota = (e) => e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);

  const store = {
    mode: 'local', blocked: '', corrupt: null, dirty: false, uiDirty: false, quiet: false, lastWritten: null, timer: null, listeners: {},
    state: null,
    on(evt, fn) { (this.listeners[evt] = this.listeners[evt] || []).push(fn); },
    emit(evt, p) { for (const fn of this.listeners[evt] || []) { try { fn(p); } catch (e) { console.error(e); } } },
    load() {
      let raw = null;
      try { raw = window.localStorage.getItem(KEY); } catch (e) { this.mode = 'memory'; this.blocked = (e && e.message) || 'Storage is blocked'; }
      if (raw) {
        try { this.state = migrate(JSON.parse(raw)); } catch (e) {
          this.corrupt = raw;
          this.state = defaultState();
          this.state._corrupt = { at: new Date().toISOString(), raw: raw.slice(0, 400000), error: String(e.message || e) };
        }
      } else this.state = defaultState();
      // First run: save the fresh state at once (this also tests that writes work). Otherwise do not write the value
      // just read back: right after a reload it can be one write behind (Chromium commits writes to the browser
      // asynchronously), and writing it back could undo the newer value; that value then arrives as a 'storage'
      // event, which onStorage adopts. The first real save tests writability.
      if (this.mode === 'local' && !raw) {
        try { const probe = JSON.stringify(this.state); window.localStorage.setItem(KEY, probe); this.lastWritten = probe; }
        catch (e) { if (isQuota(e)) this.emit('quota', e); else { this.mode = 'memory'; this.blocked = (e && e.message) || 'Storage is blocked'; } }
      } else if (raw) this.lastWritten = raw;
      if (this.state._corrupt && !this.corrupt) this.corrupt = this.state._corrupt.raw;
      window.addEventListener('storage', (e) => this.onStorage(e));
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flush(); });
      window.addEventListener('pagehide', () => this.flush());
      return this.state;
    },
    /** opts.silent: no 'change' event. opts.ui: only view state changed (route, scroll, tab), not progress.
     *  While `quiet` is set (re-rendering after another tab's write) changes are kept for the next save but do not
     *  schedule one, so two open tabs never echo each other's writes. */
    update(fn, opts) {
      try { fn(this.state); } catch (e) { console.error(e); }
      if ((opts && opts.ui) || this.quiet) this.uiDirty = true; else this.dirty = true;
      if (!this.quiet) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 300); }
      if (!(opts && opts.silent)) { this.emit('change', this.state); GA.emit('change', this.state); }
    },
    serialise() { return JSON.stringify(this.state); },
    flush() {
      clearTimeout(this.timer);
      if (!this.dirty && !this.uiDirty) return true;
      this.dirty = false; this.uiDirty = false;
      if (this.mode !== 'local') return false;
      let text = this.serialise();
      if (text.length > 480000) { this.compact(); text = this.serialise(); }
      try { window.localStorage.setItem(KEY, text); this.lastWritten = text; return true; }
      catch (e) {
        if (isQuota(e)) { this.emit('quota', e); GA.ui && GA.ui.toast('Browser storage is full. Export a backup in Settings now, then free space.', { tone: 'danger', action: { label: 'Export', fn: () => GA.store.downloadBackup() } }); }
        else { this.mode = 'memory'; this.blocked = e.message; this.emit('blocked', e); }
        return false;
      }
    },
    compact() { // keep data small: trim old quiz attempts, widget state and scroll positions
      const s = this.state;
      for (const k of Object.keys(s.quiz)) s.quiz[k] = (s.quiz[k] || []).slice(-3);
      s.ui.scroll = {};
      if (s._undo && JSON.stringify(s._undo).length > 200000) delete s._undo;
    },
    /** Another tab saved. Its view state (route, scroll, tabs) is not progress, so a write that changes only that is
     *  ignored. Otherwise this tab adopts the other tab's progress and keeps its own route and scroll; if this tab has
     *  unsaved progress of its own, both are merged (completed items win, this tab's notes and settings win) and the
     *  next save writes the union. Emits 'external' with {merged}. */
    onStorage(e) {
      if (e.key !== KEY || e.storageArea !== window.localStorage) return;
      if (e.newValue == null || e.newValue === this.lastWritten) return;
      let incoming;
      try { incoming = migrate(JSON.parse(e.newValue)); }
      catch (err) { console.warn('Ignored unreadable change from another tab', err); return; }
      const progress = (s) => JSON.stringify(Object.assign({}, s, { ui: null, _undo: null, _corrupt: null }));
      const own = this.state;
      if (progress(incoming) === progress(own)) return;
      if (this.dirty) {
        const merged = this.merge(own, incoming);
        merged.notes = Object.assign({}, incoming.notes || {}, own.notes || {});
        this.state = migrate(merged);
      } else {
        incoming.ui = Object.assign({}, incoming.ui, { lastRoute: own.ui.lastRoute, scroll: own.ui.scroll });
        this.state = incoming;
        this.lastWritten = e.newValue;
      }
      const info = { merged: this.dirty };
      this.emit('external', info); GA.emit('external', info);
    },
    snapshot() { const s = JSON.parse(this.serialise()); delete s._undo; delete s._corrupt; return s; },
    exportJSON() { return JSON.stringify({ app: 'genai-course', key: KEY, schemaVersion: SCHEMA, exportedAt: new Date().toISOString(), state: this.snapshot() }, null, 1); },
    downloadBackup() { GA.ui.downloadText(`genai-course-backup-${GA.today()}.json`, this.exportJSON(), 'application/json'); },
    /** Validate a backup file (the export wrapper or a bare state) before anything is replaced. Throws a readable Error. */
    parseBackup(text) {
      let obj;
      try { obj = JSON.parse(text); } catch (e) { throw new Error('This file is not valid JSON'); }
      const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
      if (isObj(obj) && 'app' in obj) {
        if (obj.app !== 'genai-course') throw new Error(`This backup belongs to another app ("${String(obj.app).slice(0, 40)}")`);
        obj = obj.state;
      }
      if (!isObj(obj) || !isObj(obj.profile) || !('schemaVersion' in obj)) throw new Error('This file does not look like a course backup');
      for (const k of ['sessions', 'lessons', 'quiz', 'cards', 'tryit', 'checks', 'notes', 'log', 'plan', 'settings', 'widgets']) {
        if (obj[k] != null && !isObj(obj[k])) throw new Error(`The backup's "${k}" section is damaged`);
      }
      return migrate(obj);
    },
    summarise(s) {
      const count = (o) => Object.keys(o || {}).length;
      return { lessons: Object.values(s.lessons || {}).filter((x) => x && x.done).length,
        sessions: Object.values(s.sessions || {}).filter((x) => x && x.status === 'done').length,
        cards: count(s.cards), notes: Object.values(s.notes || {}).filter(Boolean).length,
        quizzes: Object.values(s.quiz || {}).reduce((a, b) => a + (b ? b.length : 0), 0),
        minutes: Object.values(s.log || {}).reduce((a, b) => a + ((b && b.m) || 0), 0) };
    },
    merge(a, b) { // a = current, b = incoming; never loses progress
      const out = JSON.parse(JSON.stringify(a));
      for (const [id, v] of Object.entries(b.lessons || {})) if (v && v.done && !(out.lessons[id] && out.lessons[id].done)) out.lessons[id] = v;
      const rank = { done: 3, partial: 2, skipped: 1 };
      for (const [id, v] of Object.entries(b.sessions || {})) { const c = out.sessions[id]; if (!c || (rank[v.status] || 0) > (rank[c.status] || 0)) out.sessions[id] = v; }
      for (const [id, arr] of Object.entries(b.quiz || {})) { const have = new Set((out.quiz[id] || []).map((x) => x.at)); out.quiz[id] = (out.quiz[id] || []).concat((arr || []).filter((x) => !have.has(x.at))).sort((x, y) => (x.at > y.at ? 1 : -1)).slice(-5); }
      for (const [id, v] of Object.entries(b.cards || {})) { const c = out.cards[id]; if (!c || (v.reps || 0) > (c.reps || 0) || (v.last || '') > (c.last || '')) out.cards[id] = v; }
      for (const [id, v] of Object.entries(b.tryit || {})) if (!out.tryit[id]) out.tryit[id] = v;
      for (const [k, v] of Object.entries(b.checks || {})) out.checks[k] = Object.assign({}, v, out.checks[k] || {});
      for (const [id, v] of Object.entries(b.notes || {})) { const c = out.notes[id]; out.notes[id] = !c ? v : (c === v || !v ? c : `${c}\n\n---\n${v}`); }
      for (const [d, v] of Object.entries(b.log || {})) { const c = out.log[d]; if (!c) out.log[d] = v; else { c.m = Math.max(c.m || 0, v.m || 0); c.s = Array.from(new Set([...(c.s || []), ...(v.s || [])])); c.note = c.note || v.note; } }
      const atSet = new Set((out.mocks || []).map((m) => m.at)); out.mocks = (out.mocks || []).concat((b.mocks || []).filter((m) => !atSet.has(m.at)));
      Object.assign(out.plan.rest, (b.plan && b.plan.rest) || {});
      out.widgets = Object.assign({}, b.widgets || {}, out.widgets || {});
      return out;
    },
    applyImport(incoming, mode) {
      const prev = this.snapshot();
      const next = mode === 'merge' ? this.merge(prev, incoming) : incoming;
      next._undo = { kind: 'import', at: new Date().toISOString(), data: prev };
      this.state = migrate(next);
      this.dirty = true; this.flush(); this.emit('change', this.state); GA.emit('change', this.state);
    },
    reset() {
      const prev = this.snapshot();
      const keep = { theme: prev.settings.theme, textSize: prev.settings.textSize, reducedMotion: prev.settings.reducedMotion };
      this.state = defaultState();
      Object.assign(this.state.settings, keep);
      this.state._undo = { kind: 'reset', at: new Date().toISOString(), data: prev };
      this.dirty = true; this.flush(); this.emit('change', this.state); GA.emit('change', this.state);
    },
    canUndo() { return !!(this.state && this.state._undo && this.state._undo.data); },
    undo() {
      if (!this.canUndo()) return false;
      const data = this.state._undo.data;
      this.state = migrate(data);
      this.dirty = true; this.flush(); this.emit('change', this.state); GA.emit('change', this.state);
      return true;
    },
    dismissCorrupt() { delete this.state._corrupt; this.corrupt = null; this.update(() => {}, { silent: true }); },
    sizeBytes() { return this.serialise().length; },
  };
  GA.store = store;
  store.load();

  // ------------------------------------------------------------------ router
  const routes = [];
  let current = { path: '', params: {}, query: {} };
  let cleanup = null;
  let firstRender = true;
  GA.router = {
    register(pattern, render, opts) {
      const keys = [];
      const re = new RegExp('^' + pattern.replace(/\/:([a-zA-Z_]+)/g, (_, k) => { keys.push(k); return '/([^/?#]+)'; }) + '/?$');
      routes.push({ pattern, re, keys, render, opts: opts || {} });
    },
    parse(hash) {
      const raw = (hash || '').replace(/^#/, '') || '/today';
      const [path, qs] = raw.split('?');
      const query = {};
      if (qs) for (const part of qs.split('&')) { const [k, v] = part.split('='); if (k) query[decodeURIComponent(k)] = decodeURIComponent((v || '').replace(/\+/g, ' ')); }
      return { path: path || '/today', query };
    },
    go(path) { if (location.hash === '#' + path) this.resolve(); else location.hash = path; },
    current: () => current,
    /** Render the screen named by the hash. opts.keepScroll: a redraw of the same screen (after another tab's
     *  write), so the scroll position stays and focus is not moved to the heading. */
    resolve(opts) {
      const keep = !!(opts && opts.keepScroll);
      const keptY = window.scrollY;
      const { path, query } = this.parse(location.hash);
      const main = document.getElementById('main');
      if (!main) return;
      if (current.path && !firstRender) store.state.ui.scroll[current.path] = Math.round(window.scrollY);
      let match = null, params = {};
      for (const r of routes) { const m = r.re.exec(path); if (m) { match = r; r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); }); break; } }
      if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
      cleanup = null;
      main.innerHTML = '';
      GA.layout && GA.layout.setToc && GA.layout.setToc(null);
      current = { path, params, query, route: match };
      if (!match) {
        main.appendChild(h('div', { class: 'page' }, h('h1', { tabindex: '-1' }, 'Page not found'),
          h('p', null, 'That address does not match a screen. '), h('a', { class: 'btn primary', href: '#/today' }, 'Go to Today')));
      } else {
        try { cleanup = match.render(params, main, query) || null; }
        catch (e) {
          console.error(e);
          main.appendChild(h('div', { class: 'page' }, h('h1', { tabindex: '-1' }, 'Something went wrong'), h('p', null, String(e && e.message || e)),
            h('a', { class: 'btn', href: '#/today' }, 'Go to Today')));
        }
      }
      const title = (match && (typeof match.opts.title === 'function' ? match.opts.title(params) : match.opts.title)) || '';
      const h1 = main.querySelector('h1');
      document.title = `${title || (h1 && h1.textContent) || 'Course'} · ${(D.course && D.course.short_title) || 'GenAI Engineering'}`;
      store.update((s) => { s.ui.lastRoute = location.hash; }, { silent: true, ui: true });
      GA.emit('route', current);
      // scroll handling
      const wanted = query.h && document.getElementById(query.h);
      if (keep) window.scrollTo(0, keptY);
      else if (wanted) { wanted.scrollIntoView(); }
      else if (firstRender && store.state.ui.scroll[path] != null) { const y = store.state.ui.scroll[path]; requestAnimationFrame(() => window.scrollTo(0, y)); }
      else window.scrollTo(0, 0);
      if (!firstRender && h1 && !keep) { if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
      firstRender = false;
    },
    start() {
      window.addEventListener('hashchange', () => {
        // In-page anchors (the skip link's #main, a heading id) are not routes: restore the route, focus the target.
        if (location.hash && !location.hash.startsWith('#/')) {
          const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          const back = current.path ? '#' + current.path + (Object.keys(current.query || {}).length ? '?' + new URLSearchParams(current.query).toString() : '') : '#/today';
          history.replaceState(null, '', back);
          if (target) { if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1'); target.focus(); }
          else this.resolve();
          return;
        }
        this.resolve();
      });
      if (!location.hash && store.state.ui.lastRoute && store.state.profile.onboarded) history.replaceState(null, '', store.state.ui.lastRoute);
      this.resolve();
    },
  };

  // ------------------------------------------------------------------ UI components
  let uid = 0;
  const nextId = (p) => `${p || 'id'}-${++uid}`;
  const ui = {
    id: nextId,
    card({ title, sub, body, actions, tone, tag } = {}) {
      return h(tag || 'section', { class: ['card', tone] },
        (title || actions) ? h('div', { class: 'card-head' }, h('div', null, title ? h('h2', null, title) : null, sub ? h('p', { class: 'card-sub' }, sub) : null), actions || null) : null,
        body || null);
    },
    badge(text, tone) { return h('span', { class: ['badge', tone] }, text); },
    progressBar(v, label) {
      const pct = Math.max(0, Math.min(1, v || 0));
      return h('div', null, label ? h('div', { class: 'progress-label' }, h('span', null, label), h('span', { class: 'num' }, GA.fmt.pct(pct))) : null,
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(pct * 100)), 'aria-label': label || 'Progress' },
          h('i', { style: { width: `${pct * 100}%` } })));
    },
    ring(v, { size = 64, label, stroke = 7 } = {}) {
      const r = (size - stroke) / 2, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, v || 0));
      const wrap = h('div', { class: 'ring', role: 'img', 'aria-label': `${label || 'Progress'}: ${Math.round(pct * 100)}%` });
      wrap.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--border)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--accent)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg><span class="ring-label">${Math.round(pct * 100)}%</span>`;
      return wrap;
    },
    tabs(container, tabs, { key } = {}) {
      const id = nextId('tabs');
      const saved = key && store.state.ui['tab:' + key];
      let active = Math.max(0, tabs.findIndex((t) => t.id === saved));
      const list = h('div', { class: 'tabs-list', role: 'tablist' });
      const panels = [];
      const btns = tabs.map((t, i) => h('button', { type: 'button', role: 'tab', id: `${id}-t${i}`, 'aria-controls': `${id}-p${i}`, 'aria-selected': String(i === active), tabindex: i === active ? '0' : '-1',
        on: { click: () => select(i), keydown: (e) => {
          const n = tabs.length; let j = null;
          if (e.key === 'ArrowRight') j = (i + 1) % n; else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = n - 1;
          if (j != null) { e.preventDefault(); select(j); btns[j].focus(); }
        } } }, t.label));
      btns.forEach((b) => list.appendChild(b));
      container.appendChild(list);
      tabs.forEach((t, i) => { const p = h('div', { role: 'tabpanel', id: `${id}-p${i}`, 'aria-labelledby': `${id}-t${i}`, tabindex: '0', hidden: i !== active }); panels.push(p); container.appendChild(p); });
      const rendered = new Set();
      function select(i) {
        active = i;
        btns.forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
        panels.forEach((p, j) => { p.hidden = j !== i; });
        if (!rendered.has(i)) { rendered.add(i); tabs[i].render(panels[i]); }
        if (key) store.update((s) => { s.ui['tab:' + key] = tabs[i].id; }, { silent: true, ui: true });
      }
      select(active);
      return { select };
    },
    accordion({ title, open, render, className }) {
      const d = h('details', { class: ['acc', className] });
      if (open) d.open = true;
      const body = h('div', { class: 'acc-body' });
      d.appendChild(h('summary', null, title));
      d.appendChild(body);
      let done = false;
      const fill = () => { if (!done) { done = true; render(body); } };
      if (open) fill();
      d.addEventListener('toggle', () => { if (d.open) fill(); });
      // print: expand everything
      window.addEventListener('beforeprint', () => { fill(); d.dataset.wasOpen = d.open ? '1' : ''; d.open = true; });
      window.addEventListener('afterprint', () => { if (!d.dataset.wasOpen) d.open = false; });
      return d;
    },
    dialog({ title, body, actions, className }) {
      return new Promise((resolve) => {
        const dlg = h('dialog', { class: ['dlg', className], 'aria-labelledby': 'dlg-title' });
        const bodyEl = h('div', { class: 'dlg-body' });
        dlg.appendChild(h('div', { class: 'dlg-head' }, h('h2', { id: 'dlg-title' }, title || '')));
        dlg.appendChild(bodyEl);
        if (typeof body === 'function') body(bodyEl, (v) => close(v)); else if (body) bodyEl.appendChild(body instanceof Node ? body : h('p', null, String(body)));
        const foot = h('div', { class: 'dlg-foot' });
        for (const a of actions || [{ label: 'Close', value: null }]) {
          foot.appendChild(h('button', { type: 'button', class: ['btn', a.tone], on: { click: () => close(typeof a.value === 'function' ? a.value(bodyEl) : a.value) } }, a.label));
        }
        dlg.appendChild(foot);
        document.body.appendChild(dlg);
        const prev = document.activeElement;
        function close(v) { if (v === false) return; dlg.close(); dlg.remove(); if (prev && prev.focus) prev.focus(); resolve(v); }
        dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
        dlg.showModal();
      });
    },
    toast(text, { tone, action, ms } = {}) {
      let box = document.querySelector('.toasts');
      if (!box) { box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(box); }
      const t = h('div', { class: ['toast', tone] }, h('span', null, text));
      if (action) t.appendChild(h('button', { type: 'button', on: { click: () => { action.fn(); t.remove(); } } }, action.label));
      box.appendChild(t);
      setTimeout(() => t.remove(), ms || (action ? 8000 : 3500));
    },
    callout(kind, content) {
      const labels = { tip: 'Tip', watch: 'Watch out', interview: 'Interview', prod: 'In production', note: 'Note', simplified: 'Simplified' };
      const el = h('div', { class: `callout callout-${kind}`, role: 'note' }, h('p', { class: 'callout-title' }, labels[kind] || kind));
      if (typeof content === 'string') el.appendChild(GA.frag(content)); else if (content) el.appendChild(content);
      return el;
    },
    copyButton(getText, label) {
      const b = h('button', { type: 'button', class: 'copy-btn', 'aria-label': label || 'Copy to clipboard' }, 'Copy');
      b.addEventListener('click', async () => {
        const text = typeof getText === 'function' ? getText() : String(getText);
        let ok = false;
        try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
          const ta = h('textarea', { style: 'position:fixed;left:-9999px' }, text); document.body.appendChild(ta); ta.select();
          try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove();
        }
        b.textContent = ok ? 'Copied' : 'Press Ctrl+C';
        setTimeout(() => { b.textContent = 'Copy'; }, 1600);
      });
      return b;
    },
    downloadBlob(filename, blob) {
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: filename, style: 'display:none' });
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
    },
    downloadText(filename, text, mime) { ui.downloadBlob(filename, new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' })); },
    /** An intentional empty state: what is missing and, optionally, where to go meanwhile ({href, label}). */
    empty(msg, link) { return h('div', { class: 'empty' }, h('p', { style: 'margin:0' }, msg), link ? h('p', { style: 'margin:.5em 0 0' }, h('a', { href: link.href }, link.label)) : null); },
    seg(options, value, onChange, label) {
      const g = h('div', { class: 'seg seg-fill', role: 'group', 'aria-label': label || '' });
      for (const o of options) {
        g.appendChild(h('button', { type: 'button', 'aria-pressed': String(o.value === value), on: { click: () => {
          g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
          g.querySelector(`button[data-v="${o.value}"]`).setAttribute('aria-pressed', 'true');
          onChange(o.value);
        } }, 'data-v': o.value }, o.label));
      }
      return g;
    },
    /** A saved checklist. key: store key; items: array of HTML strings. */
    checklist(key, items, { onChange } = {}) {
      const wrap = h('div', { class: 'checklist' });
      const st = store.state.checks[key] || {};
      items.forEach((itemHtml, i) => {
        const id = nextId('chk');
        const input = h('input', { type: 'checkbox', id, checked: !!st[i] });
        const row = h('label', { class: ['check-row', st[i] && 'done'], for: id }, input, h('span', { html: itemHtml }));
        input.addEventListener('change', () => {
          store.update((s) => { s.checks[key] = s.checks[key] || {}; if (input.checked) s.checks[key][i] = true; else delete s.checks[key][i]; });
          row.classList.toggle('done', input.checked);
          if (onChange) onChange(ui.checkCount(key), items.length);
        });
        wrap.appendChild(row);
      });
      return wrap;
    },
    checkCount(key) { return Object.keys(store.state.checks[key] || {}).length; },
    /** Highlight code blocks, add copy buttons, render diagrams and mount widgets inside build HTML. */
    enhance(root) {
      if (!root) return root;
      root.querySelectorAll('pre > code').forEach((code) => {
        const pre = code.parentElement;
        if (pre.closest('.code') || pre.dataset.enhanced) return;
        pre.dataset.enhanced = '1';
        const lang = ((code.className.match(/language-([\w+-]+)/) || [])[1] || 'text').toLowerCase();
        const text = code.textContent;
        if (GA.highlight) { try { code.innerHTML = GA.highlight(text, lang); } catch (e) { console.warn(e); } }
        else if (lang === 'console') code.innerHTML = text.split('\n').map((l) => l.startsWith('$ ') ? `<span class="tk-prompt">$ </span>${GA.esc(l.slice(2))}` : `<span class="tk-out">${GA.esc(l)}</span>`).join('\n');
        const box = h('div', { class: 'code' });
        const copyText = lang === 'console' ? text.split('\n').filter((l) => l.startsWith('$ ')).map((l) => l.slice(2)).join('\n') || text : text;
        box.appendChild(h('div', { class: 'code-head' }, h('span', null, lang === 'console' ? 'terminal' : lang), ui.copyButton(() => copyText)));
        pre.replaceWith(box);
        box.appendChild(pre);
      });
      root.querySelectorAll('.ga-diagram[data-diagram]').forEach((el) => GA.renderDiagram(el));
      // Widgets: an embed whose widget is not in this build yet stays hidden and silent (widgets arrive later).
      root.querySelectorAll('.ga-widget[data-widget]').forEach((el) => {
        if (el.dataset.mounted) return;
        el.dataset.mounted = '1';
        if (GA.widgets && GA.widgets.has && GA.widgets.has(el.dataset.widget)) GA.widgets.mount(el, el.dataset.widget);
        else { el.hidden = true; el.dataset.missing = '1'; }
      });
      return root;
    },
  };
  GA.ui = ui;

  /** Render a .ga-diagram placeholder: data-diagram="<lessonId>/<diagramId>". */
  GA.findDiagram = function (ref) {
    const [lid, did] = String(ref).split('/');
    const L = GA.idx.lesson[lid];
    if (L && L.diagrams && L.diagrams[did]) return L.diagrams[did];
    return null;
  };
  /** The SVG is laid out for the figure's measured content width, so its text keeps its nominal size (never below
   *  12 px), and is redrawn when that width changes by 12 px or more. Layouts below 520 px are narrow (vertical). */
  GA.renderDiagram = function (el, spec) {
    spec = spec || GA.findDiagram(el.dataset.diagram);
    if (!spec) return;
    const fig = h('figure', { class: 'diagram-fig' });
    const inner = () => {
      const w = fig.clientWidth;
      if (!w) return 0;
      const cs = window.getComputedStyle(fig);
      return Math.floor(w - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0));
    };
    let drawn = 0;
    const draw = (measured) => {
      // not laid out yet (detached or hidden): estimate from the viewport, then redraw once measured
      const width = measured || Math.max(260, Math.min(684, (document.documentElement.clientWidth || window.innerWidth) - 46));
      fig.innerHTML = '';
      if (GA.diagram && GA.diagram.render) {
        try { fig.innerHTML = GA.diagram.render(spec, { narrow: width < 520, width }); }
        catch (e) { console.warn('diagram', e); fig.innerHTML = ''; fig.appendChild(h('p', null, spec.alt || '')); }
      } else fig.appendChild(h('p', { class: 'muted' }, spec.alt || spec.title || ''));
      fig.appendChild(h('figcaption', null, spec.title || ''));
      drawn = measured || 0;
    };
    el.innerHTML = '';
    el.appendChild(fig);
    draw(inner());
    if (window.ResizeObserver) {
      let raf = 0;
      const ro = new ResizeObserver(() => {
        if (!el.isConnected) { ro.disconnect(); return; }
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { const w = inner(); if (w && Math.abs(w - drawn) >= 12) draw(w); });
      });
      ro.observe(fig);
    }
  };

  // ------------------------------------------------------------------ daily log
  GA.log = {
    day(date) { return store.state.log[date || GA.today()] || { m: 0, s: [], note: '' }; },
    addMinutes(n, sessionId) {
      const d = GA.today();
      store.update((s) => {
        const e = (s.log[d] = s.log[d] || { m: 0, s: [], note: '' });
        e.m = Math.round((e.m || 0) + (n || 0));
        if (sessionId && !e.s.includes(sessionId)) e.s.push(sessionId);
      });
    },
    note(text) { const d = GA.today(); store.update((s) => { const e = (s.log[d] = s.log[d] || { m: 0, s: [], note: '' }); e.note = text; }); },
    active(date) { const e = store.state.log[date]; return !!(e && ((e.m || 0) > 0 || (e.s && e.s.length))); },
    totalMinutes() { return Object.values(store.state.log).reduce((a, b) => a + ((b && b.m) || 0), 0); },
  };

  // ------------------------------------------------------------------ plan
  GA.plan = {
    paceOf(id) { return ((D.course && D.course.paces) || []).find((p) => p.id === (id || store.state.profile.pace)); },
    /** Sessions the pace allows on a date. */
    capacity(date) {
      const s = store.state;
      if (s.plan.rest[date]) return 0;
      const dow = GA.dates.dow(date);
      let wk, we;
      if (s.profile.pace === 'custom') {
        const c = s.profile.custom || {};
        if ((c.restDow || []).includes(dow)) return 0;
        wk = c.weekday || [1, 1, 1, 1, 1]; we = c.weekend || [2, 2];
      } else {
        const p = this.paceOf() || { weekday: [1, 1, 1, 1, 1], weekend: [2, 2] };
        wk = p.weekday; we = p.weekend;
      }
      return dow < 5 ? (wk[dow] || 0) : (we[dow - 5] || 0);
    },
    perWeek() { let n = 0; for (let i = 0; i < 7; i++) n += this.capacity(GA.dates.add('2027-01-04', i)); return n; },
    statusOf(entry) {
      const s = store.state.sessions[entry.id];
      if (s) return s;
      if (entry.kind === 'lesson' && store.state.lessons[entry.id] && store.state.lessons[entry.id].done) {
        return { status: 'done', at: (store.state.lessons[entry.id].at || '').slice(0, 10) || GA.today(), via: 'lesson' };
      }
      return null;
    },
    /** Ordered plan with status and actual/projected dates. */
    sessions() {
      const today = GA.today();
      const start = store.state.profile.startDate && store.state.profile.startDate > today ? store.state.profile.startDate : today;
      const out = [];
      let doneToday = 0;
      for (const e of D.plan) { const st = this.statusOf(e); if (st && st.status === 'done' && st.at === today) doneToday++; }
      let day = start, used = start === today ? doneToday : 0, guard = 0;
      for (const e of D.plan) {
        const st = this.statusOf(e);
        if (st && st.status === 'done') { out.push(Object.assign({}, e, { status: 'done', date: st.at, minutesDone: st.minutes })); continue; }
        while (this.capacity(day) - used <= 0 && guard < 3000) { day = GA.dates.add(day, 1); used = 0; guard++; }
        out.push(Object.assign({}, e, { status: st ? st.status : 'todo', date: day, projected: true }));
        used++;
      }
      return out;
    },
    next() { return this.sessions().find((x) => x.status !== 'done') || null; },
    today() { const t = GA.today(); return this.sessions().filter((x) => x.date === t); },
    finishDate() { const ss = this.sessions(); return ss.length ? ss[ss.length - 1].date : null; },
    doneCount() { return D.plan.filter((e) => { const st = this.statusOf(e); return st && st.status === 'done'; }).length; },
    markSession(id, status, minutes) {
      store.update((s) => { s.sessions[id] = { status: status || 'done', minutes: Math.round(minutes || 0), at: GA.today(), ts: Date.now() }; });
      if (minutes) GA.log.addMinutes(minutes, id); else GA.log.addMinutes(0, id);
      GA.emit('session-done', { id, status });
      GA.checkCelebrations && GA.checkCelebrations();
    },
    /** Scheduled days with no activity since the last active day (yesterday backwards). */
    missedDays() {
      const s = store.state, today = GA.today();
      const anyActivity = Object.keys(s.log).length > 0;
      const start = s.profile.startDate || today;
      if (!anyActivity && start >= today) return [];
      const out = [];
      let d = GA.dates.add(today, -1);
      for (let i = 0; i < 60 && d >= start; i++, d = GA.dates.add(d, -1)) {
        if (GA.log.active(d)) break;
        if (this.capacity(d) > 0) out.push(d);
      }
      return out.filter((x) => !(s.plan.ackMissed && x <= s.plan.ackMissed));
    },
    /** "Never miss twice": a single missed scheduled day keeps the streak; two in a row break it. */
    streak() {
      const today = GA.today();
      let count = 0, misses = 0, d = today, risk = false;
      for (let i = 0; i < 400; i++, d = GA.dates.add(d, -1)) {
        if (d < (store.state.profile.startDate || today) && !GA.log.active(d)) break;
        const cap = this.capacity(d);
        if (GA.log.active(d)) { count++; misses = 0; continue; }
        if (d === today) continue;           // today is still open
        if (cap === 0) continue;             // rest day
        misses++;
        if (i <= 1) risk = true;
        if (misses >= 2) break;
      }
      return { days: count, atRisk: risk && !GA.log.active(today) };
    },
  };
})();
