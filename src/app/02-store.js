// Progress storage: one localStorage key, one JSON object with a schemaVersion.
// Saves are debounced (300 ms) and flushed on visibilitychange and pagehide.

const Store = (() => {
  const SCHEMA = 1;
  let KEY = 'spring-boot-course:v1';
  let state = null;
  let blocked = false; // storage unavailable: work in memory
  let corruptRaw = null; // unparseable data kept for download
  let lastWritten = null;
  const listeners = new Map();

  const fresh = () => ({
    schemaVersion: SCHEMA,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    profile: { name: '', startDate: '', targetDate: '', placement: {}, onboarded: false },
    settings: { pace: 'standard', custom: { days: [1, 1, 1, 1, 1, 2, 2] }, restDates: [], theme: 'light', textSize: 'M', motion: 'system', revision: false, timer: 25 },
    sessions: {},
    lessons: {},
    quiz: { attempts: [], wrong: {} },
    cards: {},
    myCards: [],
    labs: {},
    projects: {},
    checklists: {},
    notes: {},
    log: {},
    interview: { rated: {}, mocks: [] },
    widgets: {},
    ui: { route: '', scroll: {}, welcomeBackSeen: '' },
  });

  function on(ev, fn) {
    if (!listeners.has(ev)) listeners.set(ev, new Set());
    listeners.get(ev).add(fn);
    return () => listeners.get(ev).delete(fn);
  }
  function emit(ev, detail) {
    for (const fn of listeners.get(ev) || []) {
      try {
        fn(detail);
      } catch (e) {
        console.error(e);
      }
    }
  }

  // Fill in missing fields so older or partial data keeps working.
  function normalise(s) {
    const base = fresh();
    const out = { ...base, ...s };
    for (const k of Object.keys(base)) {
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = { ...base[k], ...(s[k] || {}) };
    }
    out.settings.custom = { ...base.settings.custom, ...(s.settings?.custom || {}) };
    out.quiz = { attempts: s.quiz?.attempts || [], wrong: s.quiz?.wrong || {} };
    out.interview = { rated: s.interview?.rated || {}, mocks: s.interview?.mocks || [] };
    if (!Array.isArray(out.myCards)) out.myCards = [];
    if (!Array.isArray(out.settings.restDates)) out.settings.restDates = [];
    return out;
  }

  // Schema migrations. v1 is current; the hook exists for future versions.
  function migrate(s) {
    if (!s || typeof s !== 'object') throw new Error('not an object');
    let v = s.schemaVersion || 1;
    const steps = {
      // 1: (s) => ({ ...s, schemaVersion: 2, ... }),
    };
    while (v < SCHEMA) {
      if (!steps[v]) throw new Error(`no migration from schema ${v}`);
      s = steps[v](s);
      v = s.schemaVersion;
    }
    return normalise(s);
  }

  function load(key) {
    KEY = key || KEY;
    let rawText = null;
    try {
      rawText = window.localStorage.getItem(KEY);
      // probe that writes work (private windows and some file:// setups throw)
      const probe = KEY + ':probe';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
    } catch (e) {
      blocked = true;
    }
    if (rawText) {
      try {
        state = migrate(JSON.parse(rawText));
        lastWritten = rawText;
      } catch (e) {
        corruptRaw = rawText;
        state = fresh();
      }
    } else state = fresh();
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow());
    window.addEventListener('pagehide', saveNow);
    return state;
  }

  function onStorage(e) {
    if (e.key !== KEY || e.storageArea !== window.localStorage) return;
    if (e.newValue == null || e.newValue === lastWritten) return;
    try {
      state = migrate(JSON.parse(e.newValue));
      lastWritten = e.newValue;
      emit('external', {});
      emit('change', { path: '*' });
    } catch {}
  }

  function serialise() {
    state.updatedAt = new Date().toISOString();
    return JSON.stringify(state);
  }
  function saveNow() {
    if (!state || blocked) return;
    const text = serialise();
    if (text === lastWritten) return;
    try {
      window.localStorage.setItem(KEY, text);
      lastWritten = text;
    } catch (e) {
      if (e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014)) emit('quota', { size: text.length });
      else {
        blocked = true;
        emit('blocked', {});
      }
    }
  }
  const save = U.debounce(saveNow, 300);

  function get(path) {
    if (!path) return state;
    return path.split('.').reduce((o, k) => (o == null ? o : o[k]), state);
  }
  function set(path, value) {
    const keys = path.split('.');
    let o = state;
    for (let i = 0; i < keys.length - 1; i++) {
      if (o[keys[i]] == null || typeof o[keys[i]] !== 'object') o[keys[i]] = {};
      o = o[keys[i]];
    }
    if (value === undefined) delete o[keys[keys.length - 1]];
    else o[keys[keys.length - 1]] = value;
    save();
    emit('change', { path });
  }
  function update(fn, path = '*') {
    fn(state);
    save();
    emit('change', { path });
  }

  // ---------- domain helpers ----------
  const today = () => U.todayISO();
  function newCard(dueISO) {
    return { e: 2.5, i: 0, d: dueISO || today(), r: 0, l: 0, at: null, n: 0 };
  }
  const lessonDone = (id) => !!state.lessons[id]?.done;
  function setLessonDone(id, done) {
    const info = Data.lesson(id);
    update((s) => {
      s.lessons[id] = { done: !!done, at: new Date().toISOString() };
      if (done && info) for (const c of info.lesson.recall?.cards || []) if (!s.cards[c.id]) s.cards[c.id] = newCard();
      if (done) logDay(s).lessons = [...new Set([...(logDay(s).lessons || []), id])];
    }, 'lessons');
  }
  function logDay(s, iso = today()) {
    if (!s.log[iso]) s.log[iso] = { min: 0, s: [], note: '' };
    return s.log[iso];
  }
  function logMinutes(min, sessionId) {
    min = Math.max(0, Math.round(min));
    if (!min) return;
    update((s) => {
      const d = logDay(s);
      d.min += min;
      if (sessionId) {
        const ss = (s.sessions[sessionId] ||= { st: 'started', min: 0 });
        ss.min = (ss.min || 0) + min;
        if (!d.s.includes(sessionId)) d.s.push(sessionId);
      }
    }, 'log');
  }
  const session = (id) => state.sessions[id] || null;
  function setSession(id, patch) {
    update((s) => {
      s.sessions[id] = { ...(s.sessions[id] || { min: 0 }), ...patch };
      if (patch.st === 'done' || patch.st === 'partial') {
        const d = logDay(s);
        if (!d.s.includes(id)) d.s.push(id);
      }
    }, 'sessions');
  }
  const note = (lessonId) => state.notes[lessonId] || '';
  function setNote(lessonId, text) {
    update((s) => {
      if (text && text.trim()) s.notes[lessonId] = { t: text, at: new Date().toISOString() };
      else delete s.notes[lessonId];
    }, 'notes');
  }
  const noteText = (lessonId) => (typeof state.notes[lessonId] === 'string' ? state.notes[lessonId] : state.notes[lessonId]?.t || '');
  function recordAttempt(a) {
    update((s) => {
      s.quiz.attempts.push({ ...a, at: new Date().toISOString() });
      if (s.quiz.attempts.length > 300) s.quiz.attempts = s.quiz.attempts.slice(-300);
      for (const [qid, ok] of Object.entries(a.results || {})) {
        if (ok) delete s.quiz.wrong[qid];
        else s.quiz.wrong[qid] = (s.quiz.wrong[qid] || 0) + 1;
      }
    }, 'quiz');
  }
  function addMyCard({ front, back, from }) {
    const id = U.uid('my');
    update((s) => {
      s.myCards.push({ id, front, back, from: from || '' });
      s.cards[id] = newCard();
    }, 'cards');
    return id;
  }
  function removeMyCard(id) {
    update((s) => {
      s.myCards = s.myCards.filter((c) => c.id !== id);
      delete s.cards[id];
    }, 'cards');
  }

  // ---------- export, import, reset ----------
  function exportText() {
    const { _undo, ...data } = state;
    return JSON.stringify({ format: 'spring-boot-course-progress', course: KEY, exportedAt: new Date().toISOString(), schemaVersion: SCHEMA, data }, null, 1);
  }
  function summarise(s) {
    return {
      lessons: Object.values(s.lessons || {}).filter((x) => x.done).length,
      sessions: Object.values(s.sessions || {}).filter((x) => x.st === 'done').length,
      minutes: Object.values(s.log || {}).reduce((a, d) => a + (d.min || 0), 0),
      cards: Object.keys(s.cards || {}).length,
      notes: Object.keys(s.notes || {}).length,
      attempts: (s.quiz?.attempts || []).length,
      name: s.profile?.name || '',
      startDate: s.profile?.startDate || '',
    };
  }
  // Returns { ok, error, summary, current } without changing anything.
  function parseImport(text) {
    let obj;
    try {
      obj = JSON.parse(text);
    } catch {
      return { ok: false, error: 'This file is not valid JSON.' };
    }
    const data = obj && obj.format === 'spring-boot-course-progress' ? obj.data : obj;
    if (!data || typeof data !== 'object' || typeof data.profile !== 'object' || typeof data.lessons !== 'object') {
      return { ok: false, error: 'This file does not look like a progress export from this course.' };
    }
    if (obj.course && obj.course !== KEY) return { ok: false, error: `This export belongs to another course (${obj.course}).` };
    if ((data.schemaVersion || 1) > SCHEMA) return { ok: false, error: 'This export comes from a newer version of the course. Open it with the newer file.' };
    let migrated;
    try {
      migrated = migrate(JSON.parse(JSON.stringify(data)));
    } catch (e) {
      return { ok: false, error: 'The export could not be upgraded: ' + e.message };
    }
    return { ok: true, data: migrated, summary: summarise(migrated), current: summarise(state) };
  }
  function merge(a, b) {
    const out = JSON.parse(JSON.stringify(a));
    const later = (x, y) => ((x?.at || '') >= (y?.at || '') ? x : y);
    for (const [k, v] of Object.entries(b.lessons || {})) out.lessons[k] = out.lessons[k] ? (out.lessons[k].done || v.done ? { done: true, at: later(out.lessons[k], v).at } : later(out.lessons[k], v)) : v;
    const rank = { done: 3, partial: 2, started: 1, skipped: 0 };
    for (const [k, v] of Object.entries(b.sessions || {})) {
      const c = out.sessions[k];
      out.sessions[k] = !c ? v : (rank[v.st] || 0) > (rank[c.st] || 0) ? { ...v, min: Math.max(v.min || 0, c.min || 0) } : { ...c, min: Math.max(v.min || 0, c.min || 0) };
    }
    for (const [k, v] of Object.entries(b.cards || {})) out.cards[k] = !out.cards[k] ? v : (v.at || '') > (out.cards[k].at || '') ? v : out.cards[k];
    const ids = new Set(out.myCards.map((c) => c.id));
    for (const c of b.myCards || []) if (!ids.has(c.id)) out.myCards.push(c);
    for (const [k, v] of Object.entries(b.notes || {})) {
      const c = out.notes[k];
      out.notes[k] = !c ? v : (v.at || '') > (c.at || '') ? v : c;
    }
    const seen = new Set(out.quiz.attempts.map((x) => x.q + x.at));
    for (const x of b.quiz?.attempts || []) if (!seen.has(x.q + x.at)) out.quiz.attempts.push(x);
    out.quiz.attempts.sort((x, y) => (x.at < y.at ? -1 : 1));
    out.quiz.attempts = out.quiz.attempts.slice(-300);
    for (const [k, v] of Object.entries(b.quiz?.wrong || {})) out.quiz.wrong[k] = Math.max(out.quiz.wrong[k] || 0, v);
    for (const [d, v] of Object.entries(b.log || {})) {
      const c = out.log[d];
      out.log[d] = !c ? v : { min: Math.max(c.min || 0, v.min || 0), s: [...new Set([...(c.s || []), ...(v.s || [])])], note: c.note || v.note || '', lessons: [...new Set([...(c.lessons || []), ...(v.lessons || [])])] };
    }
    for (const group of ['labs', 'projects', 'checklists', 'widgets']) {
      for (const [k, v] of Object.entries(b[group] || {})) out[group][k] = typeof v === 'object' && v ? { ...v, ...(out[group][k] || {}), steps: { ...(v.steps || {}), ...(out[group][k]?.steps || {}) } } : v;
    }
    for (const [k, v] of Object.entries(b.interview?.rated || {})) out.interview.rated[k] = out.interview.rated[k] || v;
    const ms = new Set(out.interview.mocks.map((m) => m.at));
    for (const m of b.interview?.mocks || []) if (!ms.has(m.at)) out.interview.mocks.push(m);
    if (!out.profile.name) out.profile = { ...b.profile, ...out.profile, name: b.profile.name };
    return normalise(out);
  }
  function applyImport(data, mode) {
    const { _undo, ...prev } = state;
    const next = mode === 'merge' ? merge(prev, data) : normalise(data);
    next._undo = { kind: 'import', at: new Date().toISOString(), data: prev };
    state = next;
    saveNow();
    emit('change', { path: '*' });
  }
  function reset() {
    const { _undo, ...prev } = state;
    const next = fresh();
    next._undo = { kind: 'reset', at: new Date().toISOString(), data: prev };
    state = next;
    saveNow();
    emit('change', { path: '*' });
  }
  const undoInfo = () => (state._undo ? { kind: state._undo.kind, at: state._undo.at } : null);
  function undo() {
    if (!state._undo) return false;
    state = normalise(state._undo.data);
    saveNow();
    emit('change', { path: '*' });
    return true;
  }
  function dropUndo() {
    if (state._undo) {
      delete state._undo;
      save();
    }
  }
  const sizeBytes = () => (lastWritten || serialise()).length;

  return {
    SCHEMA, load, get, set, update, on, emit, save, saveNow, migrate, normalise,
    get key() { return KEY; },
    get state() { return state; },
    get blocked() { return blocked; },
    get corruptRaw() { return corruptRaw; },
    clearCorrupt() { corruptRaw = null; },
    newCard, lessonDone, setLessonDone, logMinutes, logDay: (iso) => state.log[iso || today()] || { min: 0, s: [], note: '' }, session, setSession,
    note: noteText, setNote, recordAttempt, addMyCard, removeMyCard,
    exportText, parseImport, applyImport, reset, undo, undoInfo, dropUndo, summarise, sizeBytes,
  };
})();
