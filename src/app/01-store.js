/* Persistence: localStorage with graceful failure, backup and restore. All data stays on this device. */
(function () {
  'use strict';
  const U = AOB.util;
  const KEY = 'aob.v1';
  const SAFETY_KEY = 'aob.v1.safety';
  const S = (AOB.store = {});

  S.defaults = function () {
    return {
      v: 1,
      app: 'The Art of Becoming',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      onboarded: false,
      profile: {
        name: AOB.data.meta.defaultName,
        startDate: U.todayKey(),
        shifts: [],
        times: { wake: '07:00', morning: '07:20', midday: '13:30', evening: '21:00', bed: '23:00' },
        mode: 'std',
        imagery: '',
        maintenance: '',
        reviewWeekday: 0
      },
      settings: {
        theme: 'auto', scale: 1, motion: 'auto', contrast: false, streak: true,
        voice: '', rate: 0.9, pitch: 1, bell: true, volume: 0.6,
        durations: {}, lastBackup: null, dismissed: {}
      },
      days: {},
      desires: [],
      focus: { primary: null, secondary: [] },
      priorities: {},
      prioritiesHistory: [],
      beliefs: [],
      affirmations: [],
      selfConcept: {},
      journal: [],
      meditations: [],
      assessments: [],
      reviews: {},
      outcomes: [],
      maintenance: { log: {} }
    };
  };

  S.state = null;
  S.ok = true;          // storage writable
  S.error = null;       // last storage error message
  S.listeners = [];

  function storageAvailable() {
    try { const t = '__aob_test__'; localStorage.setItem(t, '1'); localStorage.removeItem(t); return true; } catch (e) { return false; }
  }

  /* Merge loaded data over defaults so new fields always exist (forward-compatible). */
  S.normalize = function (raw) {
    const d = S.defaults();
    if (!raw || typeof raw !== 'object') return d;
    const out = Object.assign({}, d, raw);
    out.profile = Object.assign({}, d.profile, raw.profile || {});
    out.profile.times = Object.assign({}, d.profile.times, (raw.profile && raw.profile.times) || {});
    out.settings = Object.assign({}, d.settings, raw.settings || {});
    out.settings.durations = Object.assign({}, (raw.settings && raw.settings.durations) || {});
    out.settings.dismissed = Object.assign({}, (raw.settings && raw.settings.dismissed) || {});
    out.focus = Object.assign({}, d.focus, raw.focus || {});
    out.maintenance = Object.assign({ log: {} }, raw.maintenance || {});
    for (const k of ['desires', 'prioritiesHistory', 'beliefs', 'affirmations', 'journal', 'meditations', 'assessments', 'outcomes']) if (!Array.isArray(out[k])) out[k] = [];
    for (const k of ['days', 'priorities', 'selfConcept', 'reviews']) if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k])) out[k] = {};
    if (!Array.isArray(out.profile.shifts)) out.profile.shifts = [];
    if (!U.isKey(out.profile.startDate)) out.profile.startDate = U.todayKey();
    if (!Array.isArray(out.focus.secondary)) out.focus.secondary = [];
    if (!['min', 'std', 'deep'].includes(out.profile.mode)) out.profile.mode = 'std';
    out.v = 1;
    return out;
  };

  S.load = function () {
    S.ok = storageAvailable();
    let raw = null;
    if (S.ok) {
      try { const txt = localStorage.getItem(KEY); raw = txt ? JSON.parse(txt) : null; }
      catch (e) { S.error = 'Saved data could not be read. A fresh start was loaded; your old data is kept in a safety copy.'; try { localStorage.setItem(SAFETY_KEY + '.corrupt', localStorage.getItem(KEY) || ''); } catch (e2) { /* ignore */ } }
    } else {
      S.error = 'This browser is not allowing the app to save data (private mode, blocked storage or an unsupported viewer). Your progress will be lost when you close this page. Export a backup often, or open the file in Safari, Chrome, Edge or Firefox.';
    }
    S.state = S.normalize(raw);
    return S.state;
  };

  let saveTimer = null;
  S.saveNow = function () {
    clearTimeout(saveTimer); saveTimer = null;
    if (!S.state) return false;
    S.state.updatedAt = new Date().toISOString();
    if (!S.ok) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(S.state));
      if (S.error && /could not save/.test(S.error)) S.error = null;
      return true;
    } catch (e) {
      S.error = 'Your browser could not save the latest changes (storage may be full or blocked). Please export a backup now from Settings.';
      S.emit('storage-error');
      return false;
    }
  };
  S.save = function () { clearTimeout(saveTimer); saveTimer = setTimeout(S.saveNow, 250); };
  S.on = (fn) => S.listeners.push(fn);
  S.emit = (evt) => S.listeners.forEach((fn) => { try { fn(evt); } catch (e) { console.error(e); } });

  /* Mutate state, then save. */
  S.update = function (fn) { fn(S.state); S.save(); };

  /* ----- Backup & restore ----- */
  S.exportJSON = function () {
    const payload = { app: 'The Art of Becoming', kind: 'backup', schema: 1, exportedAt: new Date().toISOString(), data: S.state };
    return JSON.stringify(payload, null, 2);
  };
  S.markBackup = function () { S.state.settings.lastBackup = new Date().toISOString(); S.saveNow(); };

  /* Validate an imported backup. Returns { ok, data, summary, error }. Never executes or renders HTML from it. */
  S.parseBackup = function (text) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'This file is not valid JSON.' }; }
    const data = obj && obj.data && typeof obj.data === 'object' ? obj.data : obj;
    if (!data || typeof data !== 'object' || !data.profile || !data.days) return { ok: false, error: 'This does not look like a backup from The Art of Becoming.' };
    const clean = S.normalize(sanitize(data));
    const daysWithActivity = Object.values(clean.days).filter((d) => d && d.checks && Object.keys(d.checks).length).length;
    return {
      ok: true, data: clean,
      summary: {
        exportedAt: obj.exportedAt || null, startDate: clean.profile.startDate, name: clean.profile.name,
        days: daysWithActivity, journal: clean.journal.length, desires: clean.desires.length, beliefs: clean.beliefs.length,
        reviews: Object.keys(clean.reviews).length, meditations: clean.meditations.length
      }
    };
  };
  /* Deep-copy plain JSON values only, limiting string sizes to keep storage healthy. */
  function sanitize(v, depth) {
    depth = depth || 0;
    if (depth > 12) return null;
    if (v === null) return null;
    if (typeof v === 'string') return v.length > 200000 ? v.slice(0, 200000) : v;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (typeof v === 'boolean') return v;
    if (Array.isArray(v)) return v.slice(0, 20000).map((x) => sanitize(x, depth + 1));
    if (typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v)) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue; o[k] = sanitize(v[k], depth + 1); }
      return o;
    }
    return null;
  }
  S.restore = function (data) {
    try { if (S.ok) localStorage.setItem(SAFETY_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: S.state })); } catch (e) { /* ignore */ }
    S.state = S.normalize(data);
    S.saveNow();
  };
  S.hasSafetyCopy = function () { try { return !!localStorage.getItem(SAFETY_KEY); } catch (e) { return false; } };
  S.undoRestore = function () {
    try { const t = localStorage.getItem(SAFETY_KEY); if (!t) return false; const o = JSON.parse(t); S.state = S.normalize(o.data); S.saveNow(); localStorage.removeItem(SAFETY_KEY); return true; } catch (e) { return false; }
  };
  S.reset = function () {
    try { if (S.ok) localStorage.setItem(SAFETY_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: S.state })); } catch (e) { /* ignore */ }
    S.state = S.defaults();
    S.saveNow();
  };

  S.usage = function () { try { return (localStorage.getItem(KEY) || '').length; } catch (e) { return 0; } };

  window.addEventListener('pagehide', () => S.saveNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') S.saveNow(); });
})();
