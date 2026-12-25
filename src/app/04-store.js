/* SD.store: all progress in one localStorage key (ARCHITECTURE §4, BRIEF B6).
   Reads and writes only SD.store.key; never touches other keys. Saves are debounced (300 ms) and flushed on
   visibilitychange/pagehide. Handles blocked storage (memory mode), a full quota, unreadable data, changes made
   in another tab, export/import (Replace or Merge) with one undo, and a guarded reset with one undo.
   Other tabs: the store remembers the raw text it last read or wrote. Before every write (debounced, flushed or
   immediate) it reads the key again; when the text differs, another tab wrote it, so nothing is written and the
   "changed in another tab" banner opens (the storage event opens it too, usually earlier). Writing again needs the
   learner's choice: reload, or keep this tab's version (keepMine). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const SCHEMA = 1;
  const KEEP_ATTEMPTS = 10;
  const ENUMS = {
    pace: ['standard', 'light', 'intensive', 'custom'],
    order: ['standard', 'lldFirst'],
    theme: ['light', 'dark', 'system'],
    textSize: ['m', 's', 'l'],
    motion: ['system', 'reduce', 'full'],
    timerMinutes: [25, 50],
  };
  const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const nowISO = () => new Date(U.now()).toISOString();

  /** A fresh state object (ARCHITECTURE §4). `ui` holds small UI preferences (documented in APP-API.md). */
  function defaults() {
    const t = nowISO();
    return {
      schemaVersion: SCHEMA, createdAt: t, updatedAt: t,
      profile: { name: 'Purvam', startDate: U.todayISO(), targetDate: null, onboarded: false },
      settings: {
        pace: 'standard', custom: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 }, restDays: [], order: 'standard',
        theme: 'light', textSize: 'm', motion: 'system', revision: false, timerMinutes: 25,
      },
      sessions: {}, lessons: {}, placement: {}, quizzes: {}, cards: {}, userCards: [], labs: {}, projects: {}, canvases: {},
      mocks: [], mockActive: null, estimates: {}, predictions: {}, interview: {}, notes: {}, daily: {},
      streak: { current: 0, best: 0, lastDay: null, missedOnce: false },
      last: { route: null, scroll: 0 },
      ui: { welcomeSeen: null },
    };
  }
  const FILL = ['profile', 'settings', 'streak', 'last', 'ui'];

  // Future schema changes: MIGRATIONS[n] turns version n into n + 1.
  const MIGRATIONS = {};

  /** Brings any stored or imported object up to the current schema and repairs wrong types. Never throws. */
  function migrate(input) {
    const def = defaults();
    if (!isObj(input)) return def;
    let d = Object.assign({}, input);
    let v = Number(d.schemaVersion) || 1;
    while (v < SCHEMA && MIGRATIONS[v]) { d = MIGRATIONS[v](d); v++; }
    d.schemaVersion = Math.max(v, SCHEMA);
    for (const k of Object.keys(def)) {
      const dv = def[k];
      const cv = d[k];
      if (cv === undefined || (cv === null && dv !== null)) d[k] = dv;
      else if (dv !== null && Array.isArray(dv) !== Array.isArray(cv)) d[k] = dv;
      else if (isObj(dv) && !isObj(cv)) d[k] = dv;
      else if (FILL.includes(k)) d[k] = Object.assign({}, dv, cv);
    }
    if (d.mockActive != null && !isObj(d.mockActive)) d.mockActive = null;
    const s = d.settings;
    for (const k of Object.keys(ENUMS)) if (!ENUMS[k].includes(s[k])) s[k] = def.settings[k];
    s.revision = !!s.revision;
    const c = isObj(s.custom) ? s.custom : {};
    s.custom = {};
    for (const w of WEEK) s.custom[w] = U.clamp(Math.round(Number(c[w]) || 0), 0, 3);
    s.restDays = Array.isArray(s.restDays) ? U.uniq(s.restDays.filter(U.isDateStr)).sort() : [];
    const p = d.profile;
    p.name = String(p.name == null ? 'Purvam' : p.name).slice(0, 60);
    if (!U.isDateStr(p.startDate)) p.startDate = U.todayISO();
    if (!U.isDateStr(p.targetDate)) p.targetDate = null;
    p.onboarded = !!p.onboarded;
    for (const id of Object.keys(d.quizzes)) {
      if (!Array.isArray(d.quizzes[id])) delete d.quizzes[id];
      else if (d.quizzes[id].length > KEEP_ATTEMPTS) d.quizzes[id] = d.quizzes[id].slice(-KEEP_ATTEMPTS);
    }
    d.userCards = d.userCards.filter((c2) => isObj(c2) && c2.id);
    d.mocks = d.mocks.filter(isObj);
    return d;
  }

  const bus = U.emitter();
  const store = {
    key: 'system-design-course:v1',
    schema: SCHEMA,
    data: defaults(),
    ok: false,          // the last read or write succeeded
    blocked: false,     // localStorage is unavailable: memory mode
    conflict: false,    // another tab changed the key; saving is paused until the learner chooses
    newer: false,       // stored data came from a newer schema
    rev: 0,             // increases on every change (cheap memo key)
    bytes: 0,           // size of the last saved JSON
    lastSavedAt: null,
    on: bus.on, off: bus.off, emit: bus.emit,
    defaults, migrate, clone,
  };
  let lastRaw = null;   // the raw text this tab last read from or wrote to the key (null: the key was absent)
  let everSaved = false;
  let memUndo = null;   // undo slot kept in memory when it does not fit in storage
  let dirtySinceExport = false;

  function ls() { return root.localStorage; }

  // ------------------------------------------------------------------ open
  /** Reads the key (once, at boot). Returns { fresh, recovered, blocked }. */
  store.open = function (key) {
    if (key) store.key = key;
    let text = null;
    try {
      text = ls().getItem(store.key);
      store.ok = true;
    } catch (e) {
      goBlocked(e);
      return { fresh: true, blocked: true };
    }
    if (text == null) { store.data = defaults(); lastRaw = null; return { fresh: true }; }
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { parsed = undefined; }
    if (!isObj(parsed)) {
      // Unreadable: keep the raw text inside our own key so nothing is lost, start fresh, offer a download.
      store.data = defaults();
      store.data.recovered = { at: nowISO(), text: String(text).slice(0, 4000000) };
      lastRaw = text;
      store.save();
      return { fresh: true, recovered: true };
    }
    if (Number(parsed.schemaVersion) > SCHEMA) store.newer = true;
    store.data = migrate(parsed);
    lastRaw = text;
    store.bytes = text.length;
    return { fresh: false };
  };

  function goBlocked(e) {
    store.blocked = true;
    store.ok = false;
    bus.emit('blocked', e);
  }

  // ------------------------------------------------------------------ writes
  /** Changes state: update(d => { d.notes[id] = text }). Saves soon and emits "change". */
  store.update = function (fn, info) {
    const r = fn(store.data);
    store.data.updatedAt = nowISO();
    store.rev++;
    dirtySinceExport = true;
    saveSoon();
    bus.emit('change', store.data, info || {});
    return r;
  };
  /** Schedules a save without a change event (UI-only state such as the last route). */
  store.touch = function () { saveSoon(); };

  const isQuota = (e) => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);

  /** True when the key no longer holds the text this tab last read or wrote: another tab wrote it. */
  function changedElsewhere() {
    let now;
    try { now = ls().getItem(store.key); } catch (e) { return false; }   // unreadable now: the write below reports it
    return now !== lastRaw;
  }
  /** Writes now. Returns true when saved. Never writes over another tab's change (see keepMine). */
  store.save = function () { return write(false); };
  function write(force) {
    saveSoon.cancel();
    if (store.blocked || (store.conflict && !force)) return false;
    if (!force && changedElsewhere()) { markConflict({ via: 'check' }); return false; }
    let json = JSON.stringify(store.data);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        ls().setItem(store.key, json);
        lastRaw = json;
        everSaved = true;
        store.ok = true;
        store.bytes = json.length;
        store.lastSavedAt = Date.now();
        if (store.quotaFull) { store.quotaFull = false; bus.emit('quota-ok'); }
        bus.emit('saved');
        return true;
      } catch (e) {
        if (isQuota(e) && attempt === 0 && store.data.undo) {
          // The undo copy doubles the size: keep it in memory for this visit and try again.
          memUndo = store.data.undo;
          delete store.data.undo;
          json = JSON.stringify(store.data);
          continue;
        }
        if (isQuota(e) && (everSaved || json.length > 200000)) {
          store.quotaFull = true;
          store.ok = false;
          bus.emit('quota', e);
        } else {
          goBlocked(e);
        }
        return false;
      }
    }
    return false;
  }
  const saveSoon = U.debounce(() => store.save(), 300);
  store.saveSoon = saveSoon;
  /** Saves pending changes immediately (pagehide, visibilitychange, before reload); never over another tab's change. */
  store.flush = function () {
    bus.emit('flush');
    return store.save();
  };

  // ------------------------------------------------------------------ other tabs
  /** Another tab wrote the key: stop saving and tell the learner ("external" opens the banner). */
  function markConflict(info) {
    saveSoon.cancel();
    store.conflict = true;
    bus.emit('external', info || {});
  }
  function onStorage(e) {
    if (e.key !== store.key && e.key !== null) return;   // null: another tab cleared this origin's storage
    let now = e.newValue;
    if (e.key === null) { try { now = ls().getItem(store.key); } catch (err) { now = null; } }
    if (now === lastRaw) return;
    markConflict({ via: 'storage', event: e });
  }
  /** After another tab changed the key: keep this tab's data and write it over theirs (an explicit choice, never
      silent: the banner asks for a confirmation first). Returns true when saved. */
  store.keepMine = function () {
    store.conflict = false;
    return write(true);
  };

  // ------------------------------------------------------------------ export / import
  const STRIP = ['undo', 'recovered'];
  function cleanCopy(d) {
    const c = clone(d);
    for (const k of STRIP) delete c[k];
    return c;
  }
  store.exportObject = function () {
    return { app: 'system-design-course', key: store.key, exportedAt: nowISO(), schemaVersion: SCHEMA, data: cleanCopy(store.data) };
  };
  store.exportJSON = function () { return JSON.stringify(store.exportObject(), null, 1); };
  store.exportFile = function () {
    U.download(`system-design-course-progress-${U.todayISO()}.json`, store.exportJSON(), 'application/json');
    dirtySinceExport = false;
    bus.emit('exported');
  };

  /** Checks an imported object (the export wrapper or a bare state object). → { ok, errors, data } */
  store.validateImport = function (obj) {
    const errors = [];
    let d = obj;
    if (isObj(obj) && isObj(obj.data) && (obj.app === 'system-design-course' || obj.key || obj.exportedAt)) d = obj.data;
    if (!isObj(d)) return { ok: false, errors: ['The file does not contain a progress object.'], data: null };
    if (obj && obj.key && obj.key !== store.key) errors.push(`The file belongs to another course (key "${String(obj.key).slice(0, 60)}").`);
    if (d.schemaVersion != null && !(Number(d.schemaVersion) >= 1)) errors.push('"schemaVersion" is not a number.');
    if (Number(d.schemaVersion) > SCHEMA) errors.push(`The file was saved by a newer version of the course (schema ${d.schemaVersion}); this file reads schema ${SCHEMA}.`);
    const known = ['profile', 'settings', 'sessions', 'lessons', 'cards', 'quizzes', 'notes', 'daily'];
    if (!known.some((k) => k in d)) errors.push('None of the expected sections (profile, settings, sessions, lessons, cards, quizzes, notes, daily) are present.');
    const objs = ['profile', 'settings', 'sessions', 'lessons', 'placement', 'quizzes', 'cards', 'labs', 'projects', 'canvases', 'estimates', 'predictions', 'interview', 'notes', 'daily', 'streak'];
    for (const k of objs) if (k in d && d[k] != null && !isObj(d[k])) errors.push(`"${k}" should be an object.`);
    for (const k of ['userCards', 'mocks']) if (k in d && d[k] != null && !Array.isArray(d[k])) errors.push(`"${k}" should be a list.`);
    if (isObj(d.sessions)) {
      const bad = Object.keys(d.sessions).filter((k) => !isObj(d.sessions[k]));
      if (bad.length) errors.push(`${bad.length} session ${bad.length === 1 ? 'entry is' : 'entries are'} not objects (${bad.slice(0, 3).join(', ')}).`);
    }
    if (errors.length) return { ok: false, errors, data: null };
    const clean = clone(d);
    for (const k of STRIP) delete clean[k];
    return { ok: true, errors: [], data: migrate(clean) };
  };

  const count = (o) => (isObj(o) ? Object.keys(o).length : 0);
  const doneSessions = (d) => Object.values(d.sessions || {}).filter((s) => s && s.status === 'done').length;
  const doneLessons = (d) => Object.values(d.lessons || {}).filter((l) => l && l.done).length;
  const attempts = (d) => Object.values(d.quizzes || {}).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0);
  const notesCount = (d) => Object.values(d.notes || {}).filter((t) => String(t || '').trim()).length;
  const activeDays = (d) => Object.keys(d.daily || {}).filter((k) => (d.daily[k].minutes || 0) > 0).length;
  const lastDay = (d) => Object.keys(d.daily || {}).sort().pop() || '–';
  /** Rows describing what an import changes: [{ label, from, to, changed }]. */
  store.summarize = function (cur, inc) {
    const rows = [
      ['Name', cur.profile.name, inc.profile.name],
      ['Start date', cur.profile.startDate, inc.profile.startDate],
      ['Pace', cur.settings.pace, inc.settings.pace],
      ['Order', cur.settings.order === 'lldFirst' ? 'LLD first' : 'Standard', inc.settings.order === 'lldFirst' ? 'LLD first' : 'Standard'],
      ['Sessions done', doneSessions(cur), doneSessions(inc)],
      ['Lessons complete', doneLessons(cur), doneLessons(inc)],
      ['Quiz attempts', attempts(cur), attempts(inc)],
      ['Flashcards in the deck', count(cur.cards), count(inc.cards)],
      ['Your own cards', cur.userCards.length, inc.userCards.length],
      ['Notes', notesCount(cur), notesCount(inc)],
      ['Days with logged minutes', activeDays(cur), activeDays(inc)],
      ['Mock rounds', cur.mocks.length, inc.mocks.length],
      ['Last logged day', lastDay(cur), lastDay(inc)],
    ];
    return rows.map(([label, from, to]) => ({ label, from, to, changed: String(from) !== String(to) }));
  };

  // Merge helpers: union by id; when both sides have an entry, keep the more advanced or more recent one.
  const RANK = { done: 3, skipped: 2, partial: 1 };
  const later = (a, b) => String(a || '') >= String(b || '');
  function mergeMap(a, b, pick) {
    const out = Object.assign({}, a);
    for (const k of Object.keys(b || {})) out[k] = k in out ? pick(out[k], b[k]) : b[k];
    return out;
  }
  function pickSession(x, y) {
    const rx = RANK[x.status] || 0;
    const ry = RANK[y.status] || 0;
    const base = rx !== ry ? (rx > ry ? x : y) : (later(x.finishedAt || x.startedAt, y.finishedAt || y.startedAt) ? x : y);
    return Object.assign({}, base, { minutes: Math.max(x.minutes || 0, y.minutes || 0), steps: Object.assign({}, y.steps, x.steps) });
  }
  function pickLesson(x, y) {
    const done = x.done || y.done ? 1 : undefined;
    const doneAt = [x.doneAt, y.doneAt].filter(Boolean).sort()[0];
    return Object.assign({}, y, x, { done, doneAt, tried: Object.assign({}, y.tried, x.tried), gates: Object.assign({}, y.gates, x.gates) });
  }
  const pickByAt = (x, y) => (later(x && x.at, y && y.at) ? x : y);
  const pickCard = (x, y) => (later(x.last, y.last) && (x.reps || 0) >= (y.reps || 0) ? x : later(y.last, x.last) ? y : x);
  function pickText(x, y) {
    x = String(x || ''); y = String(y || '');
    if (!x.trim()) return y;
    if (!y.trim() || x.includes(y)) return x;
    if (y.includes(x)) return y;
    return `${x}\n\n${y}`;
  }
  function unionBy(a, b, key) {
    const seen = new Set((a || []).map((x) => x[key]));
    return (a || []).concat((b || []).filter((x) => !seen.has(x[key])));
  }
  /** Merge of two migrated states: current device first; profile, settings and last route stay as they are. */
  function merge(a, b) {
    const out = clone(a);
    out.sessions = mergeMap(a.sessions, b.sessions, pickSession);
    out.lessons = mergeMap(a.lessons, b.lessons, pickLesson);
    out.placement = mergeMap(a.placement, b.placement, pickByAt);
    out.quizzes = mergeMap(a.quizzes, b.quizzes, (x, y) => unionBy(x, y, 'at').sort((p, q) => String(p.at).localeCompare(String(q.at))).slice(-KEEP_ATTEMPTS));
    out.cards = mergeMap(a.cards, b.cards, pickCard);
    out.userCards = unionBy(a.userCards, b.userCards, 'id');
    out.labs = mergeMap(a.labs, b.labs, (x, y) => Object.assign({}, y, x, { steps: Object.assign({}, y.steps, x.steps), result: pickByAt(x.result, y.result), reflection: pickText(x.reflection, y.reflection) }));
    out.projects = mergeMap(a.projects, b.projects, (x, y) => Object.assign({}, y, x, { items: Object.assign({}, y.items, x.items), notes: pickText(x.notes, y.notes) }));
    out.canvases = mergeMap(a.canvases, b.canvases, (x, y) => (later(x.committed, y.committed) ? x : y));
    out.mocks = unionBy(a.mocks, b.mocks, 'id');
    out.mockActive = a.mockActive || b.mockActive || null;
    out.estimates = mergeMap(a.estimates, b.estimates, pickByAt);
    out.predictions = mergeMap(a.predictions, b.predictions, (x, y) => ({ right: Math.max(x.right || 0, y.right || 0), wrong: Math.max(x.wrong || 0, y.wrong || 0) }));
    out.interview = mergeMap(a.interview, b.interview, (x, y) => Object.assign({}, y, x));
    out.notes = mergeMap(a.notes, b.notes, pickText);
    out.daily = mergeMap(a.daily, b.daily, (x, y) => ({ minutes: Math.max(x.minutes || 0, y.minutes || 0), note: pickText(x.note, y.note) }));
    out.settings.restDays = U.uniq((a.settings.restDays || []).concat(b.settings.restDays || [])).sort();
    if (!out.profile.onboarded && b.profile.onboarded) out.profile = clone(b.profile);
    return out;
  }
  store.merge = merge;

  function snapshot() { return cleanCopy(store.data); }
  function replaceData(next, info) {
    store.data = next;
    store.data.updatedAt = nowISO();
    store.rev++;
    // Saved like any change: if another tab wrote the key, the banner asks before anything is written over it.
    store.save();
    bus.emit('change', store.data, Object.assign({ replaced: true }, info));
    bus.emit('replaced', info || {});
  }

  /** Imports a validated object. mode: "replace" | "merge". Keeps a safety copy for one undo. */
  store.importJSON = function (obj, mode) {
    const v = store.validateImport(obj);
    if (!v.ok) { const err = new Error(v.errors.join(' ')); err.errors = v.errors; throw err; }
    const snap = snapshot();
    const next = mode === 'merge' ? merge(store.data, v.data) : v.data;
    memUndo = null;
    next.undo = { kind: 'import', at: nowISO(), snapshot: snap };
    replaceData(next, { kind: 'import', mode });
    return true;
  };
  /** Starts fresh (the UI asks for RESET first and offers a backup). Can be undone once. */
  store.reset = function () {
    const snap = snapshot();
    const next = defaults();
    memUndo = null;
    next.undo = { kind: 'reset', at: nowISO(), snapshot: snap };
    replaceData(next, { kind: 'reset' });
    return true;
  };
  /** { kind: "import"|"reset", at } of the available undo, or null. */
  store.undoInfo = function () {
    const u = store.data.undo || memUndo;
    return u ? { kind: u.kind, at: u.at } : null;
  };
  /** Restores the state before the last import or reset (once). */
  store.undo = function () {
    const u = store.data.undo || memUndo;
    if (!u) return false;
    memUndo = null;
    replaceData(migrate(u.snapshot), { kind: 'undo', undid: u.kind });
    return true;
  };
  /** Removes the kept copy of unreadable data (after the learner downloaded it or chose to delete it). */
  store.dropRecovered = function () {
    if (!store.data.recovered) return;
    delete store.data.recovered;
    store.save();
  };
  store.isDirtySinceExport = () => dirtySinceExport;

  // ------------------------------------------------------------------ lifecycle
  /** Wires page lifecycle and the storage event (called once by boot). */
  store.install = function () {
    if (store._installed) return;
    store._installed = true;
    root.addEventListener('pagehide', () => store.flush());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store.flush(); });
    root.addEventListener('storage', onStorage);
    root.addEventListener('beforeunload', (e) => {
      // Memory mode: remind the learner to export before the tab closes.
      if (store.blocked && dirtySinceExport) { e.preventDefault(); e.returnValue = ''; }
    });
  };

  /** Settings read early (before boot) so the theme applies before first paint. */
  store.peekSettings = function (key) {
    try {
      const t = ls().getItem(key || store.key);
      const d = t ? JSON.parse(t) : null;
      return isObj(d) && isObj(d.settings) ? d.settings : null;
    } catch (e) {
      return null;
    }
  };

  SD.store = store;
})(typeof window !== 'undefined' ? window : globalThis);
