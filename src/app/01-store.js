/* Progress store (global StoreCore; module.exports for the unit tests in tests/unit/store.test.mjs).

   Everything the learner does is one JSON object in localStorage under COURSE.meta.storageKey
   ('aws-cloud-course:v1'). This file never reads or writes any other key. The app wraps one store
   instance (see 02-app.js: App.state, App.update, App.save); views never touch localStorage.

   State, schema version 1 (fields are omitted when empty to keep the data compact):
     app, schemaVersion, created, updated        identity and ISO timestamps
     profile   { name, startDate, pace: light|standard|intensive|custom, custom: { mon..sun: n },
                 restDays: ['sun'], targetDate|null, setup: bool,
                 placement: { m03: { score, max, pct, at, passed } } }
     settings  { theme: light|dark|system, text: s|m|l, motion: system|reduce|full, revision: bool, timer: 25|50 }
     sessions  { s05: { status: done|partial|skipped, at: 'YYYY-MM-DD', minutes, steps: [0, 2] } }
     lessons   { 'm03-l2': { done: true, at: 'YYYY-MM-DD', tested?: true } }   (tested = placement test-out)
     quiz      { 'm03-quiz': [ { at: ISO, score, max, ms, answers: { qid: value }, results: { qid: bool } } ] }  (last 5)
     misses    { 'm03-quiz': ['m03-q04', …] }                      questions to retry ("Retry incorrect")
     cards     { 'm03-l2-c1': { ease, interval, due, reps, lapses, last, n, again } }   (src/lib/srs.js)
     custom    { 'u-…': { front, back, src?, at } }                cards the learner made
     checks    { 'lab:m03-lab': [0, 1, 4] }                        checked item indexes per checklist
     notes     { 'm03-l2': { text, at } }
     log       { 'YYYY-MM-DD': { min, sessions: ['s05'], note, rest, act } }   act = other study actions
     attempts  { interview|mock|drill|design|saa|exam|…: { id: [ { at, … } ] } }  (last 5 per id)
     ext       { namespace: any JSON }                             free space for later features
     ui        { route: '#/plan', scroll: { '#/plan': 420 }, wb?: 'YYYY-MM-DD', seen?: { … } }
     recovered { at, raw }                                         an unreadable earlier save (small ones only)

   Changing the schema: bump SCHEMA_VERSION and add MIGRATIONS[n] that turns version n-1 into n.
   sanitize() runs after every load, import and undo, so every reader can rely on the shapes above. */
var StoreCore = (function () {
  'use strict';

  var SCHEMA_VERSION = 1;
  var APP_ID = 'aws-cloud-course';
  var KEEP = 5;
  var RAW_IN_STATE_MAX = 100 * 1024;
  var SCROLL_KEEP = 20;
  var WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  var PACES = ['light', 'standard', 'intensive', 'custom'];
  var THEMES = ['light', 'dark', 'system'];
  var TEXTS = ['s', 'm', 'l'];
  var MOTIONS = ['system', 'reduce', 'full'];
  var TIMERS = [25, 50];
  var STATUSES = ['done', 'partial', 'skipped'];
  var STANDARD_WEEK = { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 };

  var hasOwn = Object.prototype.hasOwnProperty;
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function isYmd(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
  function int(x, lo, hi, d) { var n = Math.round(num(x, NaN)); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; }
  function oneOf(x, list, d) { return list.indexOf(x) >= 0 ? x : d; }
  function str(x, max) { return typeof x === 'string' ? (max ? x.slice(0, max) : x) : ''; }
  function each(obj, fn) { if (isObj(obj)) Object.keys(obj).forEach(function (k) { fn(k, obj[k]); }); }
  function uniqInts(a) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (x) { if (typeof x === 'number' && x >= 0 && x % 1 === 0 && out.indexOf(x) < 0) out.push(x); });
    return out.sort(function (p, q) { return p - q; });
  }
  function uniqStrs(a) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (x) { if (typeof x === 'string' && x && out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  function byAt(a, b) { return String(a.at) < String(b.at) ? -1 : String(a.at) > String(b.at) ? 1 : 0; }

  // ---------------------------------------------------------------- defaults and migration
  function defaults(o) {
    o = o || {};
    var nowIso = o.now || new Date().toISOString();
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      created: nowIso,
      updated: nowIso,
      profile: { name: o.name || 'Purvam', startDate: o.today || nowIso.slice(0, 10), pace: oneOf(o.pace, PACES, 'standard'),
        custom: clone(STANDARD_WEEK), restDays: [], targetDate: null, setup: false, placement: {} },
      settings: { theme: 'light', text: 'm', motion: 'system', revision: false, timer: 25 },
      sessions: {}, lessons: {}, quiz: {}, misses: {}, cards: {}, custom: {}, checks: {}, notes: {}, log: {}, attempts: {}, ext: {},
      ui: { route: null, scroll: {} }
    };
  }

  // MIGRATIONS[n] converts a version n-1 object into version n (it may assume nothing about shapes;
  // sanitize() runs afterwards).
  var MIGRATIONS = {
    1: function (s) { return s; } // version 0 (no schemaVersion, early drafts): same layout, sanitize() fills gaps
  };

  function migrate(raw) {
    var s = clone(raw);
    var v = typeof s.schemaVersion === 'number' ? s.schemaVersion : 0;
    if (v > SCHEMA_VERSION) throw new Error('This progress was saved by a newer version of the course (schema ' + v + '); this file reads schema ' + SCHEMA_VERSION + ' and older.');
    while (v < SCHEMA_VERSION) {
      v += 1;
      s = MIGRATIONS[v](s) || s;
      s.schemaVersion = v;
    }
    return s;
  }

  // ---------------------------------------------------------------- sanitize
  function cleanCard(c) {
    if (!isObj(c) || !isYmd(c.due)) return null;
    return { ease: Math.round(Math.min(3, Math.max(1.3, num(c.ease, 2.5))) * 100) / 100, interval: int(c.interval, 0, 3650, 0), due: c.due,
      reps: int(c.reps, 0, 1e6, 0), lapses: int(c.lapses, 0, 1e6, 0), last: isYmd(c.last) ? c.last : null, n: int(c.n, 0, 1e6, 0), again: int(c.again, 0, 1e6, 0) };
  }
  function cleanAttempt(a) {
    if (!isObj(a)) return null;
    var out = clone(a);
    out.at = typeof a.at === 'string' ? a.at : '';
    return out;
  }
  function cleanQuizAttempt(a) {
    if (!isObj(a)) return null;
    var out = { at: typeof a.at === 'string' ? a.at : '' };
    if (typeof a.score === 'number') out.score = a.score;
    if (typeof a.max === 'number') out.max = a.max;
    if (typeof a.ms === 'number') out.ms = Math.max(0, Math.round(a.ms));
    if (isObj(a.answers)) out.answers = clone(a.answers);
    if (isObj(a.results)) {
      out.results = {};
      each(a.results, function (k, v) { if (typeof v === 'boolean') out.results[k] = v; });
    }
    ['kind', 'retry', 'mode'].forEach(function (k) { if (a[k] !== undefined && typeof a[k] !== 'object') out[k] = a[k]; });
    return out;
  }

  function sanitize(input, o) {
    o = o || {};
    var d = defaults(o);
    var s = isObj(input) ? input : {};
    var out = d;
    out.created = typeof s.created === 'string' ? s.created : d.created;
    out.updated = typeof s.updated === 'string' ? s.updated : d.updated;

    var p = isObj(s.profile) ? s.profile : {};
    var custom = {};
    WEEK.forEach(function (k) { custom[k] = int(isObj(p.custom) ? p.custom[k] : undefined, 0, 6, STANDARD_WEEK[k]); });
    var placement = {};
    each(p.placement, function (mid, r) {
      if (!isObj(r)) return;
      placement[mid] = { score: num(r.score, 0), max: num(r.max, 0), pct: num(r.pct, 0), at: isYmd(r.at) ? r.at : d.profile.startDate, passed: !!r.passed };
    });
    out.profile = {
      name: str(p.name, 60).trim() || d.profile.name,
      startDate: isYmd(p.startDate) ? p.startDate : d.profile.startDate,
      pace: oneOf(p.pace, PACES, d.profile.pace),
      custom: custom,
      restDays: uniqStrs(p.restDays).filter(function (k) { return WEEK.indexOf(k) >= 0; }),
      targetDate: isYmd(p.targetDate) ? p.targetDate : null,
      setup: !!p.setup,
      placement: placement
    };

    var st = isObj(s.settings) ? s.settings : {};
    out.settings = { theme: oneOf(st.theme, THEMES, 'light'), text: oneOf(st.text, TEXTS, 'm'), motion: oneOf(st.motion, MOTIONS, 'system'),
      revision: !!st.revision, timer: oneOf(st.timer, TIMERS, 25) };

    each(s.sessions, function (id, r) {
      if (!isObj(r)) return;
      var rec = {};
      if (STATUSES.indexOf(r.status) >= 0) rec.status = r.status;
      if (isYmd(r.at)) rec.at = r.at;
      if (num(r.minutes, 0) > 0) rec.minutes = Math.round(r.minutes);
      var steps = uniqInts(r.steps);
      if (steps.length) rec.steps = steps;
      if (rec.status && !rec.at) rec.at = d.profile.startDate;
      if (Object.keys(rec).length) out.sessions[id] = rec;
    });
    each(s.lessons, function (id, r) {
      if (!isObj(r) || !r.done) return;
      out.lessons[id] = { done: true, at: isYmd(r.at) ? r.at : d.profile.startDate };
      if (r.tested) out.lessons[id].tested = true;
    });
    each(s.quiz, function (id, list) {
      if (!Array.isArray(list)) return;
      var clean = list.map(cleanQuizAttempt).filter(Boolean).sort(byAt).slice(-KEEP);
      if (clean.length) out.quiz[id] = clean;
    });
    each(s.misses, function (id, list) { var l = uniqStrs(list); if (l.length) out.misses[id] = l; });
    each(s.cards, function (id, c) { var cc = cleanCard(c); if (cc) out.cards[id] = cc; });
    each(s.custom, function (id, c) {
      if (!isObj(c) || !str(c.front).trim()) return;
      out.custom[id] = { front: str(c.front, 2000), back: str(c.back, 4000), at: isYmd(c.at) ? c.at : d.profile.startDate };
      if (typeof c.src === 'string' && c.src) out.custom[id].src = c.src.slice(0, 200);
    });
    each(s.checks, function (k, list) { var l = uniqInts(list); if (l.length) out.checks[k] = l; });
    each(s.notes, function (id, n) {
      var text = isObj(n) ? str(n.text) : str(n);
      if (!text.trim()) return;
      out.notes[id] = { text: text, at: isObj(n) && typeof n.at === 'string' ? n.at : d.profile.startDate };
    });
    each(s.log, function (date, e) {
      if (!isYmd(date) || !isObj(e)) return;
      var rec = {};
      if (num(e.min, 0) > 0) rec.min = Math.round(e.min);
      var ss = uniqStrs(e.sessions);
      if (ss.length) rec.sessions = ss;
      if (str(e.note).trim()) rec.note = str(e.note, 400);
      if (e.rest) rec.rest = true;
      if (num(e.act, 0) > 0) rec.act = Math.round(e.act);
      if (Object.keys(rec).length) out.log[date] = rec;
    });
    each(s.attempts, function (kind, byId) {
      if (!isObj(byId)) return;
      var k = {};
      each(byId, function (id, list) {
        if (!Array.isArray(list)) return;
        var clean = list.map(cleanAttempt).filter(Boolean).sort(byAt).slice(-KEEP);
        if (clean.length) k[id] = clean;
      });
      if (Object.keys(k).length) out.attempts[kind] = k;
    });
    if (isObj(s.ext)) out.ext = clone(s.ext);

    var ui = isObj(s.ui) ? s.ui : {};
    out.ui = { route: typeof ui.route === 'string' && ui.route.slice(0, 2) === '#/' ? ui.route.slice(0, 300) : null, scroll: {} };
    var sc = Object.keys(isObj(ui.scroll) ? ui.scroll : {});
    sc.slice(-SCROLL_KEEP).forEach(function (r) { var y = int(ui.scroll[r], 0, 1e7, 0); if (y > 0) out.ui.scroll[r] = y; });
    if (isYmd(ui.wb)) out.ui.wb = ui.wb;
    if (isObj(ui.seen)) out.ui.seen = clone(ui.seen);

    if (isObj(s.recovered) && typeof s.recovered.raw === 'string' && s.recovered.raw.length <= RAW_IN_STATE_MAX) {
      out.recovered = { at: str(s.recovered.at), raw: s.recovered.raw };
    }
    return out;
  }

  // ---------------------------------------------------------------- validation (import and load)
  var SECTIONS = ['profile', 'settings', 'sessions', 'lessons', 'quiz', 'cards', 'notes', 'log', 'checks', 'attempts'];

  function validate(obj, o) {
    var errors = [];
    if (!isObj(obj)) return { ok: false, errors: ['The file does not contain a progress object.'] };
    if (obj.app !== undefined && obj.app !== APP_ID) errors.push('This file was exported by another app ("' + String(obj.app).slice(0, 40) + '").');
    if (obj.schemaVersion !== undefined && typeof obj.schemaVersion !== 'number') errors.push('The schema version is not a number.');
    if (typeof obj.schemaVersion === 'number' && obj.schemaVersion > SCHEMA_VERSION) {
      errors.push('This progress was saved by a newer version of the course (schema ' + obj.schemaVersion + '); this file reads schema ' + SCHEMA_VERSION + ' and older.');
    }
    var known = SECTIONS.filter(function (k) { return isObj(obj[k]); });
    if (!known.length) errors.push('No course progress was found in the file (expected sections such as profile, lessons and sessions).');
    if (errors.length) return { ok: false, errors: errors };
    try {
      return { ok: true, errors: [], state: sanitize(migrate(obj), o) };
    } catch (e) {
      return { ok: false, errors: [String(e && e.message || e)] };
    }
  }

  // ---------------------------------------------------------------- statistics and change summary
  function stats(s) {
    var lessons = 0;
    var tested = 0;
    each(s.lessons, function (id, r) { if (r.tested) tested += 1; else lessons += 1; });
    var finished = 0;
    var partial = 0;
    each(s.sessions, function (id, r) { if (r.status === 'done' || r.status === 'skipped') finished += 1; else if (r.status === 'partial') partial += 1; });
    var quiz = 0;
    each(s.quiz, function (id, l) { quiz += l.length; });
    var minutes = 0;
    var days = 0;
    each(s.log, function (d, e) { minutes += e.min || 0; if (e.min || (e.sessions && e.sessions.length) || e.act) days += 1; });
    var checks = 0;
    each(s.checks, function (k, l) { checks += l.length; });
    var attempts = 0;
    each(s.attempts, function (kind, byId) { each(byId, function (id, l) { attempts += l.length; }); });
    var reviewed = 0;
    each(s.cards, function (id, c) { if (c.n) reviewed += 1; });
    return { lessons: lessons, tested: tested, sessions: finished, partial: partial, cards: Object.keys(s.cards || {}).length, reviewed: reviewed,
      custom: Object.keys(s.custom || {}).length, notes: Object.keys(s.notes || {}).length, quiz: quiz, days: days, minutes: minutes,
      checks: checks, attempts: attempts, misses: Object.keys(s.misses || {}).reduce(function (n, k) { return n + s.misses[k].length; }, 0) };
  }

  var STAT_LABELS = [
    ['lessons', 'Lessons completed'], ['tested', 'Lessons tested out'], ['sessions', 'Sessions finished'], ['partial', 'Sessions in progress'],
    ['cards', 'Flashcards in the deck'], ['reviewed', 'Flashcards reviewed at least once'], ['custom', 'Cards you made'], ['notes', 'Lesson notes'],
    ['quiz', 'Saved quiz attempts'], ['misses', 'Questions to retry'], ['days', 'Days in the study log'], ['minutes', 'Minutes logged'],
    ['checks', 'Checklist items ticked'], ['attempts', 'Interview, drill and exam attempts']
  ];

  // What changes when `next` replaces `cur`: [{ key, label, from, to }] (only rows that differ, plus profile lines).
  function summarize(cur, next) {
    var a = stats(cur);
    var b = stats(next);
    var rows = [];
    if (cur.profile.name !== next.profile.name) rows.push({ key: 'name', label: 'Name', from: cur.profile.name, to: next.profile.name });
    if (cur.profile.pace !== next.profile.pace) rows.push({ key: 'pace', label: 'Pace', from: cur.profile.pace, to: next.profile.pace });
    if (cur.profile.startDate !== next.profile.startDate) rows.push({ key: 'startDate', label: 'Start date', from: cur.profile.startDate, to: next.profile.startDate });
    if (cur.profile.targetDate !== next.profile.targetDate) rows.push({ key: 'targetDate', label: 'Target date', from: cur.profile.targetDate || 'none', to: next.profile.targetDate || 'none' });
    STAT_LABELS.forEach(function (l) { if (a[l[0]] !== b[l[0]]) rows.push({ key: l[0], label: l[1], from: a[l[0]], to: b[l[0]] }); });
    return rows;
  }

  // ---------------------------------------------------------------- merge (import "Merge")
  var RANK = { partial: 1, skipped: 2, done: 3 };
  function minYmd(a, b) { if (!isYmd(a)) return b; if (!isYmd(b)) return a; return a < b ? a : b; }
  function laterStr(a, b) { return String(a || '') >= String(b || '') ? a : b; }
  function mergeAttemptLists(a, b) {
    var seen = {};
    var out = [];
    (a || []).concat(b || []).forEach(function (x) {
      var k = JSON.stringify(x);
      if (seen[k]) return;
      seen[k] = true;
      out.push(clone(x));
    });
    return out.sort(byAt).slice(-KEEP);
  }
  function lastAt(list) { return list && list.length ? String(list[list.length - 1].at || '') : ''; }

  // Combines this device's state (cur) with an imported one (inc). Progress is never lost: the further
  // status wins, the later review or edit wins, lists are joined. Profile and settings stay as they
  // are on this device unless this device was never set up.
  function merge(cur, inc) {
    var out = clone(cur);
    if (!cur.profile.setup && inc.profile.setup) { out.profile = clone(inc.profile); out.settings = clone(inc.settings); }
    each(inc.profile.placement, function (mid, r) {
      var mine = out.profile.placement[mid];
      if (!mine || String(r.at) > String(mine.at)) out.profile.placement[mid] = clone(r);
    });
    each(inc.sessions, function (id, r) {
      var m = out.sessions[id];
      if (!m) { out.sessions[id] = clone(r); return; }
      var rm = RANK[m.status] || 0;
      var ri = RANK[r.status] || 0;
      var pick = ri > rm ? clone(r) : m;
      if (ri === rm && r.status === 'done') pick.at = minYmd(m.at, r.at);
      var mins = Math.max(m.minutes || 0, r.minutes || 0);
      if (mins) pick.minutes = mins;
      var steps = uniqInts((m.steps || []).concat(r.steps || []));
      if (steps.length) pick.steps = steps;
      out.sessions[id] = pick;
    });
    each(inc.lessons, function (id, r) {
      var m = out.lessons[id];
      if (!m) { out.lessons[id] = clone(r); return; }
      m.at = minYmd(m.at, r.at);
      if (m.tested && !r.tested) delete m.tested;
    });
    each(inc.quiz, function (id, list) {
      var mine = out.quiz[id] || [];
      var incNewer = lastAt(list) > lastAt(mine);
      out.quiz[id] = mergeAttemptLists(mine, list);
      if (incNewer) { if (inc.misses[id]) out.misses[id] = clone(inc.misses[id]); else delete out.misses[id]; }
    });
    each(inc.misses, function (id, list) { if (!out.quiz[id] && !out.misses[id]) out.misses[id] = clone(list); });
    each(inc.cards, function (id, c) {
      var m = out.cards[id];
      if (!m) { out.cards[id] = clone(c); return; }
      var cl = String(c.last || '');
      var ml = String(m.last || '');
      if (cl > ml || (cl === ml && (c.n || 0) > (m.n || 0))) out.cards[id] = clone(c);
    });
    each(inc.custom, function (id, c) { if (!out.custom[id]) out.custom[id] = clone(c); });
    each(inc.checks, function (k, l) { out.checks[k] = uniqInts((out.checks[k] || []).concat(l)); });
    each(inc.notes, function (id, n) {
      var m = out.notes[id];
      if (!m || String(n.at) > String(m.at)) out.notes[id] = clone(n);
    });
    each(inc.log, function (date, e) {
      var m = out.log[date];
      if (!m) { out.log[date] = clone(e); return; }
      var mins = Math.max(m.min || 0, e.min || 0);
      if (mins) m.min = mins;
      var ss = uniqStrs((m.sessions || []).concat(e.sessions || []));
      if (ss.length) m.sessions = ss;
      if (!m.note && e.note) m.note = e.note;
      if (e.rest) m.rest = true;
      var act = Math.max(m.act || 0, e.act || 0);
      if (act) m.act = act;
    });
    each(inc.attempts, function (kind, byId) {
      var k = out.attempts[kind] || (out.attempts[kind] = {});
      each(byId, function (id, list) { k[id] = mergeAttemptLists(k[id], list); });
    });
    each(inc.ext, function (ns, v) { if (!hasOwn.call(out.ext, ns)) out.ext[ns] = clone(v); });
    if (String(inc.created) < String(out.created)) out.created = inc.created;
    return out;
  }

  function isQuotaError(e) {
    return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
  }

  // ---------------------------------------------------------------- persistence
  /* create(opts) -> store
     opts: { key, storage: () => Storage (may throw), session: () => Storage (may throw),
             today: () => 'YYYY-MM-DD', now: () => ISO string, defaults: { name, pace },
             onEvent(type, detail), debounceMs = 300, setTimeout, clearTimeout }
     Events: 'blocked' (no storage; working in memory), 'quota' (a save did not fit), 'saved',
             'unreadable' (saved data could not be read; detail.raw kept), 'conflict' (another tab
             saved; saving pauses until resolveConflict), 'replaced' (state swapped: import, undo,
             reset, reload from the other tab), 'status' (status changed). */
  function create(opts) {
    opts = opts || {};
    var key = opts.key || 'aws-cloud-course:v1';
    var today = opts.today || function () { return new Date().toISOString().slice(0, 10); };
    var now = opts.now || function () { return new Date().toISOString(); };
    var emit = opts.onEvent || function () {};
    var delay = opts.debounceMs == null ? 300 : opts.debounceMs;
    var setT = opts.setTimeout || function (f, ms) { return setTimeout(f, ms); };
    var clearT = opts.clearTimeout || function (t) { clearTimeout(t); };
    var st = { state: null, status: 'ok', error: null, unreadable: null, safety: null, conflict: null, timer: null, dirty: false, lastSaved: null };

    function fresh() { return sanitize(null, { today: today(), now: now(), name: opts.defaults && opts.defaults.name, pace: opts.defaults && opts.defaults.pace }); }
    function local() { if (!opts.storage) throw new Error('No storage'); var s = opts.storage(); if (!s) throw new Error('No storage'); return s; }
    function sess() { try { return opts.session ? opts.session() : null; } catch (e) { return null; } }
    function setStatus(s, err) {
      if (st.status === s) return;
      st.status = s;
      st.error = err || null;
      emit('status', { status: s, error: err || null });
      if (s === 'blocked' || s === 'quota') emit(s, { error: err || null });
    }

    function load() {
      var raw;
      try { raw = local().getItem(key); } catch (e) {
        st.state = fresh();
        setStatus('blocked', e);
        return st.state;
      }
      if (raw == null) { st.state = fresh(); return st.state; }
      var parsed;
      var reason = null;
      try { parsed = JSON.parse(raw); } catch (e) { reason = 'The saved progress is not valid JSON (' + String(e.message).slice(0, 120) + ').'; }
      var v = reason ? null : validate(parsed, { today: today(), now: now() });
      if (v && v.ok) {
        st.state = v.state;
        st.lastSaved = raw;
        return st.state;
      }
      // Keep the unreadable copy: in memory always, inside the new state when it is small. Nothing is
      // written until the learner changes something, so the old data stays in storage until then.
      st.unreadable = { raw: raw, at: now(), reason: reason || v.errors.join(' ') };
      st.state = fresh();
      if (raw.length <= RAW_IN_STATE_MAX) st.state.recovered = { at: st.unreadable.at, raw: raw };
      emit('unreadable', st.unreadable);
      return st.state;
    }

    function save() {
      if (st.timer) { clearT(st.timer); st.timer = null; }
      if (!st.dirty) return true;
      if (st.conflict) return false;
      var json = JSON.stringify(st.state);
      try {
        local().setItem(key, json);
      } catch (e) {
        // A quota error on a small payload means storage is effectively unavailable (old Safari private mode).
        setStatus(isQuotaError(e) && json.length > 50 * 1024 ? 'quota' : 'blocked', e);
        return false;
      }
      st.lastSaved = json;
      st.dirty = false;
      if (st.status !== 'ok') setStatus('ok');
      emit('saved', { bytes: json.length });
      return true;
    }

    function schedule() {
      st.dirty = true;
      if (st.timer) clearT(st.timer);
      st.timer = setT(save, delay);
    }

    function update(fn) {
      var r = fn(st.state);
      st.state.updated = now();
      schedule();
      return r;
    }

    function replace(next, reason) {
      st.state = next;
      st.state.updated = now();
      st.dirty = true;
      save();
      emit('replaced', { reason: reason || 'replace' });
    }

    // ---- safety copy for one undo (memory + sessionStorage under the same key)
    function setSafety(kind, label) {
      var copy = { kind: kind, label: label || kind, at: now(), state: clone(st.state) };
      st.safety = copy;
      try { var s = sess(); if (s) s.setItem(key, JSON.stringify(copy)); } catch (e) { /* memory copy only */ }
      return copy;
    }
    function getSafety() {
      if (st.safety) return st.safety;
      try {
        var s = sess();
        var raw = s && s.getItem(key);
        if (raw) { var c = JSON.parse(raw); if (c && isObj(c.state)) { st.safety = c; return c; } }
      } catch (e) { /* none */ }
      return null;
    }
    function clearSafety() {
      st.safety = null;
      try { var s = sess(); if (s) s.removeItem(key); } catch (e) { /* none */ }
    }
    function undo() {
      var c = getSafety();
      if (!c) return null;
      var v = validate(c.state, { today: today(), now: now() });
      if (!v.ok) { clearSafety(); return null; }
      clearSafety();
      replace(v.state, 'undo');
      return c;
    }

    // ---- import, reset
    function importData(obj, mode) {
      var v = validate(obj, { today: today(), now: now() });
      if (!v.ok) return { ok: false, errors: v.errors };
      var next = mode === 'merge' ? merge(st.state, v.state) : v.state;
      next.ui = clone(st.state.ui);
      setSafety('import', mode === 'merge' ? 'Merge import' : 'Replace import');
      replace(next, 'import');
      return { ok: true, mode: mode };
    }
    function preview(obj, mode) {
      var v = validate(obj, { today: today(), now: now() });
      if (!v.ok) return { ok: false, errors: v.errors };
      var next = mode === 'merge' ? merge(st.state, v.state) : v.state;
      return { ok: true, rows: summarize(st.state, next), incoming: stats(v.state), current: stats(st.state) };
    }
    function reset(o) {
      o = o || {};
      setSafety('reset', 'Reset');
      var next = fresh();
      if (o.keepSettings) next.settings = clone(st.state.settings);
      replace(next, 'reset');
    }

    // ---- another tab saved our key ('storage' event). Never overwrite silently: pause saving
    // until the learner picks "load the other tab's progress" or "keep this tab's progress".
    function onStorage(e) {
      if (!e || (e.key !== key && e.key !== null)) return false;
      var latest = e.key === null ? null : e.newValue;
      if (e.key === null) { try { latest = local().getItem(key); } catch (x) { latest = null; } }
      if (latest === st.lastSaved) return false;
      if (st.timer) { clearT(st.timer); st.timer = null; }
      st.conflict = { at: now(), newValue: latest };
      emit('conflict', st.conflict);
      return true;
    }
    function resolveConflict(choice) {
      var c = st.conflict;
      if (!c) return false;
      st.conflict = null;
      if (choice === 'reload') {
        var raw = c.newValue;
        try { raw = local().getItem(key); } catch (e) { /* use the event value */ }
        if (raw == null) { st.state = fresh(); st.lastSaved = null; st.dirty = false; emit('replaced', { reason: 'reload' }); return true; }
        var v = null;
        try { v = validate(JSON.parse(raw), { today: today(), now: now() }); } catch (e) { v = null; }
        if (v && v.ok) { st.state = v.state; st.lastSaved = raw; st.dirty = false; emit('replaced', { reason: 'reload' }); return true; }
        st.unreadable = { raw: raw, at: now(), reason: 'The other tab saved data this tab cannot read.' };
        emit('unreadable', st.unreadable);
        st.dirty = true;
        save();
        return false;
      }
      st.dirty = true;
      save();
      return true;
    }

    return {
      key: key,
      load: load,
      get: function () { return st.state; },
      update: update,
      save: save,
      replace: replace,
      importData: importData,
      preview: preview,
      reset: reset,
      undo: undo,
      safety: getSafety,
      clearSafety: clearSafety,
      onStorage: onStorage,
      resolveConflict: resolveConflict,
      status: function () { return st.status; },
      error: function () { return st.error; },
      conflict: function () { return st.conflict; },
      unreadable: function () { return st.unreadable; },
      dirty: function () { return st.dirty; },
      size: function () { return JSON.stringify(st.state).length; },
      exportData: function () { var o = clone(st.state); o.exported = now(); return o; }
    };
  }

  var api = { SCHEMA_VERSION: SCHEMA_VERSION, APP_ID: APP_ID, KEEP: KEEP, RAW_IN_STATE_MAX: RAW_IN_STATE_MAX, SCROLL_KEEP: SCROLL_KEEP,
    defaults: defaults, migrate: migrate, sanitize: sanitize, validate: validate, stats: stats, summarize: summarize, merge: merge,
    isQuotaError: isQuotaError, create: create, MIGRATIONS: MIGRATIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  return api;
})();
