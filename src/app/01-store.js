/* Store: the full saving layer on top of App.store from 00-core.js (B6).
 * - One localStorage key (App.KEY = 'k8s-course:v1'), one JSON object with schemaVersion.
 * - Saves debounced 300 ms after every change, and at once on visibilitychange (hidden) and pagehide.
 * - Migrations for future schema versions; unreadable data is kept (App.store.corruptRaw), the app starts fresh.
 * - Blocked storage: keeps working in memory, shows a banner, reminds to export.
 * - Full quota: compacts, then asks the learner to export.
 * - Another tab saved: reload state from storage and say so (never silently overwrite).
 * - Export, import (validate, summary, Replace or Merge), one undo, reset.
 * Owned by shell-core. Other parts call the API documented in src/APP-SPEC.md. */
'use strict';
(function () {
  const App = window.App;
  const U = App.util;
  const S = App.store;
  const KEY = App.KEY;
  const MAX_ATTEMPTS = 300;
  const SAFETY_DAYS = 7;
  const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

  const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const nowIso = () => new Date().toISOString();
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const str = (v, max) => (typeof v === 'string' ? (max && v.length > max ? v.slice(0, max) : v) : null);

  S.rev = 0;               // bumps on every change; caches in plan/progress key on it
  S.dirty = false;         // a change is waiting to be written
  S.saveError = null;      // null | 'quota' | 'blocked'
  S.corruptRaw = null;     // unreadable stored text, kept for download
  S.newerSchema = null;    // stored schemaVersion when it is newer than this file understands
  S.lastExportRev = 0;     // rev at the last export (blocked-storage reminder)
  S.lastSavedAt = null;

  // ------------------------------------------------------------------ migrations
  /** MIGRATIONS[n] turns a version-n object into version n+1. Add one entry per schema change. */
  const MIGRATIONS = {
    // 0 -> 1: objects saved before schemaVersion existed. normalise() fills every missing key.
    0: (st) => { st.schemaVersion = 1; return st; },
  };
  S.MIGRATIONS = MIGRATIONS;

  /** Bring any stored object up to App.SCHEMA_VERSION. Returns the migrated object. */
  S.migrate = function migrate(st) {
    if (!isObj(st)) return st;
    let v = typeof st.schemaVersion === 'number' ? st.schemaVersion : 0;
    while (v < App.SCHEMA_VERSION) {
      const step = MIGRATIONS[v];
      if (step) st = step(st) || st;
      v += 1;
      st.schemaVersion = v;
    }
    return st;
  };

  /** Fill missing keys and fix wrong types so every screen can rely on the shape in APP-SPEC. */
  S.normalise = function normalise(st) {
    const d = App.defaultState();
    if (!isObj(st)) return d;
    const out = st;
    for (const k of Object.keys(d)) {
      if (out[k] === undefined || out[k] === null) { out[k] = d[k]; continue; }
      if (Array.isArray(d[k]) && !Array.isArray(out[k])) out[k] = d[k];
      else if (isObj(d[k]) && !isObj(out[k])) out[k] = d[k];
      else if (typeof d[k] !== 'object' && typeof out[k] !== typeof d[k]) out[k] = d[k];
    }
    for (const k of ['profile', 'settings', 'interview', 'ui']) {
      for (const [kk, vv] of Object.entries(d[k])) if (out[k][kk] === undefined) out[k][kk] = vv;
    }
    const p = out.profile;
    if (!isDay(p.startDate)) p.startDate = d.profile.startDate;
    if (!Array.isArray(p.restDays)) p.restDays = [];
    if (p.targetDate != null && !isDay(p.targetDate)) p.targetDate = null;
    if (!isObj(p.custom)) p.custom = null;
    if (typeof p.name !== 'string') p.name = d.profile.name;
    const s = out.settings;
    if (!['light', 'dark', 'system'].includes(s.theme)) s.theme = 'light';
    if (!['s', 'm', 'l'].includes(s.textSize)) s.textSize = 'm';
    if (!['system', 'on', 'off'].includes(s.reducedMotion)) s.reducedMotion = 'system';
    s.revision = !!s.revision;
    if (![25, 50].includes(s.timerMinutes)) s.timerMinutes = 25;
    if (!isObj(out.ui.scroll)) out.ui.scroll = {};
    for (const k of ['seen', 'self', 'stars']) if (!isObj(out.interview[k])) out.interview[k] = {};
    if (!Array.isArray(out.interview.mocks)) out.interview.mocks = [];
    out.schemaVersion = Math.max(App.SCHEMA_VERSION, num(out.schemaVersion, App.SCHEMA_VERSION));
    return out;
  };

  /** Keep the stored object compact (B6: under about 500 KB after months of use). */
  S.prune = function prune(st, hard) {
    if (!isObj(st)) return st;
    const keep = hard ? 100 : MAX_ATTEMPTS;
    if (Array.isArray(st.attempts)) {
      if (st.attempts.length > keep) st.attempts = st.attempts.slice(-keep);
      // Older attempts keep their score; only the most recent 100 keep per-question answers.
      const cut = st.attempts.length - 100;
      for (let i = 0; i < cut; i++) if (st.attempts[i] && st.attempts[i].answers) delete st.attempts[i].answers;
    }
    for (const d of Object.values(st.drills || {})) if (d && Array.isArray(d.attempts) && d.attempts.length > (hard ? 10 : 50)) d.attempts = d.attempts.slice(hard ? -10 : -50);
    for (const e of Object.values(st.exams || {})) if (e && Array.isArray(e.attempts) && e.attempts.length > (hard ? 5 : 20)) e.attempts = e.attempts.slice(hard ? -5 : -20);
    if (st.interview && Array.isArray(st.interview.mocks) && st.interview.mocks.length > 50) st.interview.mocks = st.interview.mocks.slice(-50);
    if (st.ui && isObj(st.ui.scroll)) {
      const keys = Object.keys(st.ui.scroll);
      if (keys.length > 40) for (const k of keys.slice(0, keys.length - 40)) delete st.ui.scroll[k];
    }
    if (Array.isArray(st.customCards) && st.customCards.length > 2000) st.customCards = st.customCards.slice(-2000);
    if (st.safety && (!st.safety.at || Date.now() - Date.parse(st.safety.at) > SAFETY_DAYS * 86400000)) delete st.safety;
    if (hard) { delete st.safety; delete st.recovered; }
    return st;
  };

  // ------------------------------------------------------------------ low-level storage
  function ls() {
    // Accessing window.localStorage itself throws in some blocked setups.
    const l = window.localStorage;
    if (!l) throw new DOMException('localStorage is not available', 'SecurityError');
    return l;
  }
  const isQuota = (e) => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
  function readRaw() { return ls().getItem(KEY); }
  function writeRaw(text) { ls().setItem(KEY, text); }

  /** Replace the contents of the state object in place, so references to App.store.state stay valid. */
  function replaceState(next) {
    const cur = S.state;
    if (!cur || cur === next) { S.state = next; return; }
    for (const k of Object.keys(cur)) delete cur[k];
    Object.assign(cur, next);
  }
  S.replaceState = replaceState;

  // ------------------------------------------------------------------ load
  S.load = function load() {
    let raw = null;
    S.available = true;
    try { raw = readRaw(); } catch (e) { S.available = false; S.saveError = 'blocked'; }
    let st = null;
    if (raw != null) {
      try {
        st = JSON.parse(raw);
        if (!isObj(st)) throw new Error('stored value is not an object');
      } catch (e) {
        st = null;
        S.corruptRaw = raw;
      }
    }
    if (st && typeof st.schemaVersion === 'number' && st.schemaVersion > App.SCHEMA_VERSION) S.newerSchema = st.schemaVersion;
    if (st && !S.newerSchema) {
      try { st = S.migrate(st); } catch (e) { console.warn('Migration failed; keeping the data as it was.', e); }
    }
    const next = S.normalise(st || App.defaultState());
    if (S.corruptRaw != null && S.corruptRaw.length < 1024 * 1024) next.recovered = { at: nowIso(), raw: S.corruptRaw };
    else if (S.corruptRaw == null && isObj(next.recovered) && typeof next.recovered.raw === 'string') S.corruptRaw = next.recovered.raw;
    S.prune(next);
    if (S.state) replaceState(next); else S.state = next;
    S.rev += 1;
    S.dirty = false;
    if (S.corruptRaw != null && st == null) S.save(); // write the fresh state (with the recovered copy) at once
    return S.state;
  };

  // ------------------------------------------------------------------ save
  let timer = null;
  let quotaWarned = false;
  S.queueSave = function queueSave() {
    S.dirty = true;
    clearTimeout(timer);
    timer = setTimeout(() => S.save(), 300);
  };
  /** Write now if a save is pending. */
  S.flush = function flush() { if (S.dirty) { clearTimeout(timer); return S.save(); } return true; };

  S.save = function save() {
    clearTimeout(timer);
    if (!S.state) return false;
    if (!S.available) { S.dirty = true; return false; }
    if (S.newerSchema) { S.dirty = true; return false; } // never overwrite data from a newer version of the course
    S.prune(S.state);
    let text;
    try { text = JSON.stringify(S.state); } catch (e) { console.error(e); return false; }
    try {
      writeRaw(text);
    } catch (e) {
      if (isQuota(e)) {
        S.prune(S.state, true);
        try { writeRaw(JSON.stringify(S.state)); return saved(); } catch (e2) { return failed(isQuota(e2) ? 'quota' : 'blocked', e2); }
      }
      return failed('blocked', e);
    }
    return saved();
  };
  function saved() {
    const wasError = S.saveError;
    S.dirty = false;
    S.saveError = null;
    S.lastSavedAt = Date.now();
    if (wasError) App.emit('storage-error', { kind: null, recovered: true });
    return true;
  }
  function failed(kind, e) {
    S.dirty = true;
    const first = S.saveError !== kind;
    S.saveError = kind;
    if (kind === 'blocked') S.available = false;
    if (first) App.emit('storage-error', { kind, error: e });
    if (kind === 'quota' && !quotaWarned) { quotaWarned = true; setTimeout(quotaDialog, 0); }
    return false;
  }

  S.update = function update(fn, opts) {
    try { fn(S.state); } finally {
      S.state.updatedAt = nowIso();
      S.rev += 1;
      S.queueSave();
    }
    if (!(opts && opts.silent)) App.emit('change', opts && opts.what);
  };

  /** Approximate stored size in bytes (UTF-16 code units, as browsers count the quota). */
  S.bytes = () => { try { return JSON.stringify(S.state).length; } catch (e) { return 0; } };

  // ------------------------------------------------------------------ export
  const exportable = (st) => { const c = clone(st); delete c.safety; delete c.recovered; return c; };
  /** JSON text of the progress export (excludes the undo copy and recovered raw data). */
  S.exportJson = function exportJson() {
    const env = {
      app: 'k8s-course', kind: 'progress-export', exportedAt: nowIso(),
      courseVersion: (App.C && App.C.meta && App.C.meta.version) || null,
      schemaVersion: App.SCHEMA_VERSION, state: exportable(S.state),
    };
    S.lastExportRev = S.rev;
    return JSON.stringify(env, null, 1);
  };
  S.exportName = () => `docker-kubernetes-progress-${U.dayKey()}.json`;
  /** Download the export file. Returns the file name. */
  S.downloadBackup = function downloadBackup() {
    const name = S.exportName();
    download(name, S.exportJson(), 'application/json');
    return name;
  };
  /** Download the unreadable data that was found at start-up. */
  S.downloadCorrupt = function downloadCorrupt() {
    if (S.corruptRaw == null) return false;
    download(`docker-kubernetes-unreadable-progress-${U.dayKey()}.txt`, S.corruptRaw, 'text/plain');
    return true;
  };
  /** Forget the recovered copy (after it was downloaded or the learner dismissed it). */
  S.discardCorrupt = function discardCorrupt() {
    S.corruptRaw = null;
    if (S.state.recovered) S.update((s) => { delete s.recovered; }, { silent: true });
  };

  function fallbackDownload(name, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = App.h('a', { href: url, download: name, style: { display: 'none' } });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }
  // shell-learn owns App.download; use it when present, otherwise this fallback.
  function download(name, data, type) { return (App.download || fallbackDownload)(name, data, type); }
  S._download = download;

  // ------------------------------------------------------------------ import
  const MAPS = ['sessions', 'lessons', 'tries', 'qstats', 'cards', 'labs', 'projects', 'checkpoints', 'exams', 'drills', 'notes', 'log', 'placement', 'widgets'];
  const ARRAYS = ['attempts', 'customCards'];

  /** Validate untrusted imported data: right types only, bounded strings, unknown keys dropped. */
  function sanitise(input, warnings) {
    const d = App.defaultState();
    const out = {};
    for (const k of Object.keys(d)) {
      const v = input[k];
      if (v === undefined) continue;
      if (isObj(d[k])) { if (isObj(v)) out[k] = v; else warnings.push(`"${k}" had the wrong type and was skipped`); }
      else if (Array.isArray(d[k])) { if (Array.isArray(v)) out[k] = v; else warnings.push(`"${k}" had the wrong type and was skipped`); }
      else if (typeof v === typeof d[k]) out[k] = v;
    }
    for (const k of Object.keys(input)) if (!(k in d) && !['safety', 'recovered'].includes(k)) warnings.push(`unknown field "${k}" was ignored`);
    for (const k of MAPS) if (isObj(out[k])) for (const [id, val] of Object.entries(out[k])) if (!isObj(val)) delete out[k][id];
    if (isObj(out.cards)) for (const [id, c] of Object.entries(out.cards)) {
      out.cards[id] = { ease: U.clamp(num(c.ease, 2.5), 1.3, 3), interval: Math.max(0, Math.round(num(c.interval, 0))), due: isDay(c.due) ? c.due : U.dayKey(), reps: Math.max(0, Math.round(num(c.reps, 0))), lapses: Math.max(0, Math.round(num(c.lapses, 0))), last: isDay(c.last) ? c.last : null, added: isDay(c.added) ? c.added : U.dayKey(), n: Math.max(0, num(c.n, 0)), r: Math.max(0, num(c.r, 0)) };
    }
    if (isObj(out.notes)) for (const [id, n] of Object.entries(out.notes)) {
      const text = str(n.text, 100000);
      if (text == null) delete out.notes[id]; else out.notes[id] = { text, updated: str(n.updated, 40) || nowIso() };
    }
    if (isObj(out.log)) for (const [day, e] of Object.entries(out.log)) {
      if (!isDay(day)) { delete out.log[day]; continue; }
      out.log[day] = { minutes: Math.max(0, Math.min(1440, num(e.minutes, 0))), sessions: Array.isArray(e.sessions) ? e.sessions.filter((x) => typeof x === 'string').slice(0, 50) : [], note: str(e.note, 2000) || '', ...(num(e.reviews, 0) ? { reviews: num(e.reviews, 0) } : {}) };
    }
    if (Array.isArray(out.customCards)) out.customCards = out.customCards.filter((c) => isObj(c) && typeof c.id === 'string' && typeof c.q === 'string' && typeof c.a === 'string').map((c) => ({ id: c.id.slice(0, 40), q: c.q.slice(0, 1000), a: c.a.slice(0, 4000), source: str(c.source, 200) || '', created: str(c.created, 40) || nowIso() }));
    if (Array.isArray(out.attempts)) out.attempts = out.attempts.filter((a) => isObj(a) && typeof a.at === 'string');
    if (isObj(out.profile) && typeof out.profile.name === 'string') out.profile.name = out.profile.name.slice(0, 80);
    return out;
  }

  /** Parse and validate an export. Returns {ok, error?, data, summary, lines, warnings}. Changes nothing. */
  S.previewImport = function previewImport(text) {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'The file is empty.' };
    if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'The file is larger than 5 MB, so it is not a progress export from this course.' };
    let obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'The file is not valid JSON, so it cannot be a progress export.' }; }
    if (!isObj(obj)) return { ok: false, error: 'The file does not contain a progress export.' };
    let st = obj;
    if (obj.kind === 'progress-export' || obj.app === 'k8s-course') {
      if (obj.app && obj.app !== 'k8s-course') return { ok: false, error: 'This export belongs to a different course.' };
      st = obj.state;
    }
    if (!isObj(st) || !(isObj(st.profile) || typeof st.schemaVersion === 'number') || !MAPS.concat(ARRAYS, ['profile', 'settings']).some((k) => k in st)) {
      return { ok: false, error: 'This file is not a progress export from this course.' };
    }
    const ver = typeof st.schemaVersion === 'number' ? st.schemaVersion : 0;
    if (ver > App.SCHEMA_VERSION) return { ok: false, error: `The file was exported by a newer version of the course (data version ${ver}). Open it with the newer course file instead.` };
    const warnings = [];
    let data = sanitise(clone(st), warnings);
    data.schemaVersion = ver;
    data = S.normalise(S.migrate(data));
    delete data.safety; delete data.recovered;
    const summary = { current: counts(S.state), incoming: counts(data), exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : (typeof st.updatedAt === 'string' ? st.updatedAt : null) };
    return { ok: true, data, summary, lines: summaryLines(summary), warnings };
  };

  function counts(st) {
    const vals = (o) => Object.values(o || {});
    return {
      name: st.profile && st.profile.name, pace: st.profile && st.profile.pace, startDate: st.profile && st.profile.startDate, onboarded: !!(st.profile && st.profile.onboarded),
      lessons: vals(st.lessons).filter((l) => l && l.done).length,
      sessions: vals(st.sessions).filter((s) => s && s.status === 'done').length,
      minutes: vals(st.log).reduce((a, e) => a + num(e && e.minutes, 0), 0),
      days: Object.keys(st.log || {}).length,
      cards: Object.keys(st.cards || {}).length,
      customCards: (st.customCards || []).length,
      attempts: (st.attempts || []).length,
      notes: vals(st.notes).filter((n) => n && n.text && n.text.trim()).length,
      labs: Object.keys(st.labs || {}).length,
      projects: Object.keys(st.projects || {}).length,
      updatedAt: st.updatedAt || null,
    };
  }
  function summaryLines(sm) {
    const a = sm.current, b = sm.incoming;
    const paceLabel = (p) => (p === 'custom' ? 'Custom' : (App.C && App.C.paces[p] && App.C.paces[p].label) || p || '–');
    const row = (label, x, y, fmt = (v) => String(v)) => ({ label, now: fmt(x), file: fmt(y), changed: x !== y });
    return [
      row('Name and pace', `${a.name || '–'}, ${paceLabel(a.pace)}`, `${b.name || '–'}, ${paceLabel(b.pace)}`),
      row('Start date', a.startDate, b.startDate, (v) => (isDay(v) ? U.fmtDate(v) : '–')),
      row('Lessons completed', a.lessons, b.lessons),
      row('Sessions finished', a.sessions, b.sessions),
      row('Time logged', a.minutes, b.minutes, (v) => U.fmtMin(v)),
      row('Flashcards in the deck', a.cards, b.cards),
      row('Quiz attempts', a.attempts, b.attempts),
      row('Lesson notes', a.notes, b.notes),
      row('Labs and projects with progress', a.labs + a.projects, b.labs + b.projects),
    ];
  }

  // ---- merge: keep everything on this device, add what is new in the file; per item the newer or more complete one wins.
  const later = (x, y) => (String(x || '') >= String(y || '') ? x : y);
  function deepFill(a, b) {
    // a wins on conflicts; b fills gaps; arrays are unioned by JSON identity
    if (Array.isArray(a) && Array.isArray(b)) {
      const seen = new Set(a.map((x) => JSON.stringify(x)));
      return a.concat(b.filter((x) => !seen.has(JSON.stringify(x))));
    }
    if (isObj(a) && isObj(b)) {
      const out = { ...a };
      for (const [k, v] of Object.entries(b)) out[k] = k in a ? deepFill(a[k], v) : v;
      return out;
    }
    if (a === undefined || a === null || a === false || a === '') return b === undefined ? a : b;
    return a;
  }
  const byKey = (a, b, pick) => { const out = { ...(a || {}) }; for (const [k, v] of Object.entries(b || {})) out[k] = k in out ? pick(out[k], v) : v; return out; };

  S.mergeStates = function mergeStates(mine, theirs) {
    const m = clone(mine), t = clone(theirs);
    const out = m;
    if (!m.profile.onboarded && t.profile.onboarded) { out.profile = t.profile; out.settings = { ...t.settings }; }
    out.sessions = byKey(m.sessions, t.sessions, (x, y) => {
      const rank = (s) => (s.status === 'done' ? 2 : s.status === 'partial' ? 1 : 0);
      const win = rank(x) !== rank(y) ? (rank(x) > rank(y) ? x : y) : (num(x.minutes, 0) >= num(y.minutes, 0) ? x : y);
      return { ...win, steps: { ...(y.steps || {}), ...(x.steps || {}) } };
    });
    out.lessons = byKey(m.lessons, t.lessons, (x, y) => {
      if (x.done !== y.done) return x.done ? { ...x, visitedAt: later(x.visitedAt, y.visitedAt) } : { ...y, visitedAt: later(x.visitedAt, y.visitedAt) };
      return { ...x, doneAt: x.doneAt && y.doneAt ? (x.doneAt < y.doneAt ? x.doneAt : y.doneAt) : x.doneAt || y.doneAt, visitedAt: later(x.visitedAt, y.visitedAt), tested: !!(x.tested || y.tested) };
    });
    out.tries = byKey(m.tries, t.tries, (x, y) => (String(x.at || '') >= String(y.at || '') ? x : y));
    out.qstats = byKey(m.qstats, t.qstats, (x, y) => (num(x.n, 0) !== num(y.n, 0) ? (num(x.n, 0) > num(y.n, 0) ? x : y) : (String(x.last || '') >= String(y.last || '') ? x : y)));
    out.cards = byKey(m.cards, t.cards, (x, y) => (String(x.last || '') >= String(y.last || '') ? x : y));
    out.notes = byKey(m.notes, t.notes, (x, y) => (String(x.updated || '') >= String(y.updated || '') ? x : y));
    out.log = byKey(m.log, t.log, (x, y) => ({ ...x, minutes: Math.max(num(x.minutes, 0), num(y.minutes, 0)), sessions: Array.from(new Set([...(x.sessions || []), ...(y.sessions || [])])), note: x.note || y.note || '', ...(x.reviews || y.reviews ? { reviews: Math.max(num(x.reviews, 0), num(y.reviews, 0)) } : {}) }));
    const seenA = new Set((m.attempts || []).map((a) => `${a.kind}|${a.ref}|${a.at}`));
    out.attempts = (m.attempts || []).concat((t.attempts || []).filter((a) => !seenA.has(`${a.kind}|${a.ref}|${a.at}`))).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const seenC = new Set((m.customCards || []).map((c) => c.id));
    out.customCards = (m.customCards || []).concat((t.customCards || []).filter((c) => !seenC.has(c.id)));
    for (const k of ['labs', 'projects', 'checkpoints', 'exams', 'drills', 'placement', 'widgets', 'interview']) out[k] = deepFill(m[k], t[k]);
    out.profile.restDays = Array.from(new Set([...(m.profile.restDays || []), ...(t.profile.restDays || [])])).sort();
    out.ui = m.ui;
    return S.prune(S.normalise(out));
  };

  function setSafety(reason) {
    const copy = exportable(S.state);
    S.state.safety = { reason, at: nowIso(), state: copy };
  }

  /** Apply an import. mode: 'replace' (default) or 'merge'. Returns {ok, error?, mode, summary, lines, warnings}. */
  S.importJson = function importJson(text, mode) {
    const pre = S.previewImport(text);
    if (!pre.ok) return pre;
    mode = mode === 'merge' ? 'merge' : 'replace';
    const ui = clone(S.state.ui);
    const before = exportable(S.state);
    let next = mode === 'merge' ? S.mergeStates(before, pre.data) : pre.data;
    next = S.normalise(next);
    next.ui = ui;
    next.updatedAt = nowIso();
    next.safety = { reason: 'import', at: nowIso(), state: before };
    replaceState(next);
    S.rev += 1;
    S.save();
    App.emit('change', 'import');
    return { ok: true, mode, summary: pre.summary, lines: pre.lines, warnings: pre.warnings };
  };

  /** Restore the safety copy made before the last import or reset (one undo). Returns true when something was restored. */
  S.undo = function undo() {
    const sf = S.state && S.state.safety;
    if (!sf || !isObj(sf.state)) return false;
    const ui = clone(S.state.ui);
    const next = S.normalise(S.migrate(clone(sf.state)));
    next.ui = ui;
    next.updatedAt = nowIso();
    delete next.safety;
    replaceState(next);
    S.rev += 1;
    S.save();
    App.emit('change', 'undo');
    return true;
  };
  /** {reason: 'import'|'reset', at} when an undo is available, otherwise null. */
  S.canUndo = () => (S.state && S.state.safety && S.state.safety.state ? { reason: S.state.safety.reason, at: S.state.safety.at } : null);

  /** Start again. Keeps display settings unless {keepSettings: false}. A safety copy allows one undo. */
  S.reset = function reset(opts) {
    const keepSettings = !(opts && opts.keepSettings === false);
    const before = exportable(S.state);
    const next = App.defaultState();
    if (keepSettings) next.settings = { ...next.settings, ...clone(S.state.settings) };
    next.ui = { ...next.ui, route: '#/today' };
    next.safety = { reason: 'reset', at: nowIso(), state: before };
    replaceState(next);
    S.rev += 1;
    S.save();
    App.emit('change', 'reset');
    return { ok: true };
  };

  /** Ready-made import flow for screens: validates, shows the summary, asks Replace or Merge, applies, offers Undo.
   *  Accepts a File or a string. Resolves with the import result or null when cancelled. */
  S.importFlow = async function importFlow(fileOrText) {
    const text = typeof fileOrText === 'string' ? fileOrText : await fileOrText.text();
    const pre = S.previewImport(text);
    const ui = App.ui;
    if (!pre.ok) { if (ui) ui.dialog({ title: 'This file cannot be imported', body: App.h('p', pre.error), actions: [{ label: 'Close', primary: true }] }); return null; }
    const h = App.h;
    const table = h('div.table-wrap', { tabindex: '0', role: 'region', 'aria-label': 'What will change' },
      h('table', h('thead', h('tr', h('th', { scope: 'col' }, 'Item'), h('th', { scope: 'col' }, 'Now'), h('th', { scope: 'col' }, 'In the file'))),
        h('tbody', pre.lines.map((l) => h('tr', h('th', { scope: 'row' }, l.label), h('td', l.now), h('td', l.changed ? h('strong', l.file) : l.file))))));
    const body = h('div.stack',
      h('p', pre.summary.exportedAt ? `Exported ${new Date(pre.summary.exportedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Progress export.'),
      table,
      h('p.muted', 'Replace uses the file as it is. Merge keeps your progress here and adds what is new in the file; where both have the same item, the newer or more complete one wins. Either way you can undo once.'),
      pre.warnings.length ? h('p.muted', `Skipped: ${pre.warnings.slice(0, 5).join('; ')}.`) : null);
    const mode = ui ? await ui.dialog({ title: 'Import progress', body, actions: [{ label: 'Cancel', value: null }, { label: 'Merge', value: 'merge' }, { label: 'Replace', value: 'replace', primary: true }] }) : 'replace';
    if (!mode) return null;
    const res = S.importJson(text, mode);
    if (res.ok && ui) ui.toast(mode === 'merge' ? 'Progress merged from the file.' : 'Progress replaced from the file.', { kind: 'ok', action: { label: 'Undo', fn: () => { S.undo(); ui.toast('Import undone.'); } } });
    return res;
  };

  // ------------------------------------------------------------------ quota dialog
  function quotaDialog() {
    if (!App.ui || !App.ui.dialog) return;
    App.ui.dialog({
      title: 'Progress is not being saved',
      body: App.h('div.stack',
        App.h('p', 'The browser storage for this file is full, so your latest progress is only in this tab. Export your progress now so nothing is lost.'),
        App.h('p.muted', 'Browsers share one storage area between HTML files opened from disk. Clearing data saved by other offline courses, or opening this course in another browser profile, frees space.')),
      actions: [{ label: 'Not now', value: false }, { label: 'Export progress', primary: true, value: true, fn: () => { S.downloadBackup(); } }],
    });
  }
  S.quotaDialog = quotaDialog;

  // ------------------------------------------------------------------ lifecycle hooks
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { App.emit('before-save'); S.flush(); } });
  window.addEventListener('pagehide', () => { App.emit('before-save'); S.flush(); });
  window.addEventListener('beforeunload', (e) => {
    // Storage blocked and changes since the last export: ask before the tab closes (B6 reminder to export).
    if (S.available || !S.state || S.rev <= S.lastExportRev || S.rev <= 1) return;
    e.preventDefault();
    e.returnValue = '';
  });

  // Another tab wrote our key: adopt its state (merging this tab's unsaved changes) and tell the learner.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    try { if (e.storageArea && e.storageArea !== window.localStorage) return; } catch (err) { return; }
    if (e.key === null || e.newValue == null) {
      // Cleared elsewhere: keep this tab's progress in memory and write it back so it is not lost.
      S.queueSave();
      if (App.ui) App.ui.toast('Saved progress was removed in another tab. This tab still has your progress and saved it again.', { kind: 'warn' });
      return;
    }
    let incoming;
    try { incoming = JSON.parse(e.newValue); } catch (err) { return; }
    if (!isObj(incoming)) return;
    if (typeof incoming.schemaVersion === 'number' && incoming.schemaVersion > App.SCHEMA_VERSION) { S.newerSchema = incoming.schemaVersion; App.emit('storage-error', { kind: 'newer' }); return; }
    incoming = S.normalise(S.migrate(incoming));
    const hadPending = S.dirty;
    const ui = clone(S.state.ui);
    let next = hadPending ? S.mergeStates(incoming, exportable(S.state)) : incoming;
    if (incoming.safety) next.safety = incoming.safety;
    next.ui = ui;
    clearTimeout(timer);
    replaceState(next);
    S.rev += 1;
    S.dirty = false;
    if (hadPending) S.save();
    App.emit('change', 'sync');
    App.emit('storage-sync', { merged: hadPending });
  });
})();
