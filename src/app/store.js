/* store.js · DSA.store: the learner's state in ONE localStorage key, "dsa-mastery:v1"
 * (ARCHITECTURE §4). Saves are debounced (300 ms) and flushed on visibilitychange/pagehide.
 * Failure modes are explicit and never lose data silently:
 *   blocked   storage unavailable: work in memory, banner, export reminder on close
 *   quota     storage full: keep working in memory, banner with export and retry
 *   paused    "recovery" (saved text unreadable: kept in memory for download),
 *             "newer" (saved by a newer schema: never overwritten),
 *             "external" (another tab saved: offer reload or keep this tab's version)
 * Export includes the IndexedDB drafts; import validates, summarises, replaces or merges;
 * import and reset can be undone once. Events: change, saved, error, external, flush,
 * import, reset, undo, resolved. Reference: docs/APP-API.md. */
(function () {
  "use strict";
  const DSA = window.DSA;
  const U = DSA.util;
  const KEY = "dsa-mastery:v1";
  const SCHEMA = 1;
  const bus = U.emitter();

  const PACES = ["light", "standard", "intensive", "custom"];
  const THEMES = ["light", "dark", "system"];
  const SIZES = ["s", "m", "l"];
  const MOTIONS = ["system", "reduce", "full"];

  function defaults() {
    const now = new Date().toISOString();
    return {
      schemaVersion: SCHEMA, createdAt: now, updatedAt: now,
      profile: { name: "Purvam", startDate: U.todayISO(), onboarded: false },
      settings: {
        pace: "standard", custom: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 1 },
        weeklyDay: "sat", quietWeeks: [], interviewDate: null, interviewWeeks: 4,
        theme: "light", textSize: "m", motion: "system", revision: false, timerMinutes: 25, maintenancePerWeek: 3
      },
      sessions: {}, lessons: {}, placement: {}, quizzes: {}, cards: {}, userCards: [], problems: {},
      attempts: [], retries: [], insights: {}, bugLessons: [], widgetLog: {}, mocks: [], oas: [], contests: [],
      projects: {}, notes: {}, daily: {}, last: { route: null, scroll: 0 }, imports: []
    };
  }

  // ------------------------------------------------------------ migration and normalising
  // MIGRATIONS[n] turns schema n into n + 1 in place. Add an entry and raise SCHEMA together.
  const MIGRATIONS = {
    // 1: d => { d.newBank = {}; },
  };
  const typeOf = v => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v);
  /** Brings any older state up to the current schema, then fills gaps and fixes bad values. */
  function migrate(input) {
    const d = input && typeOf(input) === "object" ? input : {};
    let v = Number(d.schemaVersion) || 1;
    while (v < SCHEMA) { if (MIGRATIONS[v]) MIGRATIONS[v](d); v++; }
    d.schemaVersion = Math.max(v, SCHEMA);
    return normalize(d);
  }
  /** Fills missing keys with defaults and replaces values of the wrong type or range. */
  function normalize(d) {
    const def = defaults();
    for (const [k, v] of Object.entries(def)) {
      if (k === "schemaVersion") continue;
      if (typeOf(d[k]) !== typeOf(v)) d[k] = v;
    }
    d.profile = Object.assign({}, def.profile, d.profile);
    if (typeof d.profile.name !== "string") d.profile.name = def.profile.name;
    d.profile.name = d.profile.name.slice(0, 60);
    if (!U.isISODate(d.profile.startDate)) d.profile.startDate = def.profile.startDate;
    d.profile.onboarded = !!d.profile.onboarded;
    const s = d.settings = Object.assign({}, def.settings, d.settings);
    s.custom = Object.assign({}, def.settings.custom, typeOf(s.custom) === "object" ? s.custom : {});
    for (const day of U.DAY_KEYS) s.custom[day] = U.clamp(Math.round(Number(s.custom[day]) || 0), 0, 4);
    if (!PACES.includes(s.pace)) s.pace = "standard";
    if (!THEMES.includes(s.theme)) s.theme = "light";
    if (!SIZES.includes(s.textSize)) s.textSize = "m";
    if (!MOTIONS.includes(s.motion)) s.motion = "system";
    if (!U.DAY_KEYS.includes(s.weeklyDay)) s.weeklyDay = "sat";
    s.quietWeeks = Array.isArray(s.quietWeeks) ? U.uniq(s.quietWeeks.filter(U.isISODate).map(U.weekStart)).sort() : [];
    if (s.interviewDate != null && !U.isISODate(s.interviewDate)) s.interviewDate = null;
    s.interviewWeeks = U.clamp(Math.round(Number(s.interviewWeeks) || 4), 3, 6);
    s.timerMinutes = Number(s.timerMinutes) === 50 ? 50 : 25;
    s.maintenancePerWeek = U.clamp(Math.round(Number(s.maintenancePerWeek) || 3), 1, 7);
    s.revision = !!s.revision;
    d.last = Object.assign({}, def.last, d.last);
    return d;
  }

  // ------------------------------------------------------------ state
  const st = {
    data: null, blocked: false, quota: false, paused: null, raw: null, newerRaw: null,
    lastWritten: null, dirty: false, changedSinceExport: false, undo: null, error: null
  };
  const isQuota = e => !!e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014);
  let storage = null;

  /**
   * Loads the saved state synchronously (boot.js calls it before the first paint, so the
   * theme is right from the start). Never throws.
   */
  function init() {
    if (st.data) return st.data;
    let text = null;
    try {
      storage = window.localStorage;
      text = storage.getItem(KEY);
    } catch (e) {
      storage = null; st.blocked = true; st.error = e; st.data = defaults();
      return st.data;
    }
    if (text == null) {
      st.data = defaults();
    } else {
      const p = U.parseJSON(text);
      if (!p.ok || typeOf(p.value) !== "object") {
        st.raw = text; st.paused = "recovery"; st.data = defaults();
      } else if ((Number(p.value.schemaVersion) || 1) > SCHEMA) {
        st.paused = "newer"; st.newerRaw = text; st.data = normalize(U.clone(p.value));
      } else {
        st.data = migrate(p.value);
      }
    }
    if (!st.paused) {
      // A write proves storage works (Safari's old private mode reads but cannot write).
      // Writing the unchanged text back does not fire "storage" events in other tabs.
      const probe = text != null ? text : JSON.stringify(st.data);
      try { storage.setItem(KEY, probe); st.lastWritten = probe; }
      catch (e) { if (isQuota(e) && text != null) st.quota = true; else st.blocked = true; st.error = e; }
    }
    return st.data;
  }

  function emitChange(reason) { bus.emit("change", { reason: reason || "update" }); }

  /** Writes now. Returns true when the data reached localStorage. */
  function save() {
    saveSoon.cancel();
    if (!st.data) return false;
    if (st.paused || st.blocked) { st.dirty = true; return false; }
    st.data.updatedAt = new Date().toISOString();
    const text = JSON.stringify(st.data);
    try {
      storage.setItem(KEY, text);
      st.lastWritten = text; st.dirty = false;
      if (st.quota) { st.quota = false; bus.emit("resolved", { kind: "quota" }); }
      bus.emit("saved", { bytes: text.length });
      return true;
    } catch (e) {
      st.dirty = true; st.error = e;
      if (isQuota(e)) { if (!st.quota) { st.quota = true; bus.emit("error", { kind: "quota", error: e, bytes: text.length }); } }
      else { st.blocked = true; bus.emit("error", { kind: "blocked", error: e }); }
      return false;
    }
  }
  const saveSoon = U.debounce(save, 300);

  /** Flushes pending changes (the shell records the route and scroll position first). */
  function flush() {
    bus.emit("flush");
    if (st.dirty || saveSoon.pending()) save();
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  window.addEventListener("pagehide", flush);
  window.addEventListener("beforeunload", e => {
    // the only copy is in this tab: ask before closing it
    if ((st.blocked || st.quota) && st.changedSinceExport) { e.preventDefault(); e.returnValue = ""; }
  });
  window.addEventListener("storage", e => {
    if (!storage || e.storageArea !== storage || (e.key !== KEY && e.key !== null)) return;
    if (e.newValue === st.lastWritten) return;
    if (st.paused === "recovery" || st.paused === "newer") return;
    saveSoon.cancel();
    st.paused = "external";
    bus.emit("external", { removed: e.newValue == null });
  });

  /**
   * update(fn, { silent, now, reason }): fn mutates DSA.store.data; then a save is scheduled
   * and "change" is emitted (unless silent). Returns fn's result.
   */
  function update(fn, opts = {}) {
    const out = fn ? fn(st.data) : undefined;
    st.dirty = true;
    if (!opts.silent) st.changedSinceExport = true;
    if (opts.now) save(); else saveSoon();
    if (!opts.silent) emitChange(opts.reason);
    return out;
  }
  const get = path => U.getPath(st.data, path);
  const set = (path, value, opts) => update(d => U.setPath(d, path, value), Object.assign({ reason: path }, opts));

  // ------------------------------------------------------------ summaries
  /** Counts for a state (shown before import and after reset). */
  function summary(d = st.data, drafts = null, exported = null) {
    const vals = o => Object.values(o || {});
    return {
      name: d.profile.name, startDate: d.profile.startDate, onboarded: d.profile.onboarded, updatedAt: d.updatedAt, exported,
      counts: {
        sessions: vals(d.sessions).filter(s => s && s.status === "done").length,
        lessons: vals(d.lessons).filter(l => l && (l.done || l.testedOut)).length,
        attempts: d.attempts.length,
        retries: d.retries.filter(r => r && !r.status).length,
        cards: Object.keys(d.cards).length,
        userCards: d.userCards.length,
        notes: vals(d.notes).filter(t => typeof t === "string" && t.trim()).length,
        bugLessons: d.bugLessons.length,
        mocks: d.mocks.length,
        oas: d.oas.length,
        minutes: vals(d.daily).reduce((a, x) => a + (Number(x && x.minutes) || 0), 0),
        drafts: drafts ? Object.keys(drafts).length : null
      }
    };
  }
  const SUMMARY_LABELS = { sessions: "Sessions done", lessons: "Lessons done", attempts: "Attempts logged", retries: "Retries pending", cards: "Flashcards in review", userCards: "Your own cards", notes: "Notes", bugLessons: "Lessons from bugs", mocks: "Mock interviews", oas: "OA simulations", minutes: "Minutes logged", drafts: "Code drafts" };

  // ------------------------------------------------------------ export and import
  async function exportJSON() {
    let drafts = {};
    try { drafts = await DSA.drafts.all(); } catch (e) { drafts = {}; }
    // saved by a newer schema: export that data untouched, so the newer course file can read it
    const data = st.paused === "newer" && st.newerRaw ? JSON.parse(st.newerRaw) : U.clone(st.data);
    return {
      app: "dsa-mastery", kind: "backup", version: 1, schemaVersion: Number(data.schemaVersion) || SCHEMA, exported: new Date().toISOString(),
      course: (DSA.C && DSA.C.meta && DSA.C.meta.title) || "DSA Mastery in Java", storageKey: KEY,
      data, drafts
    };
  }
  /** Downloads a backup file and returns its name. */
  async function exportFile() {
    const obj = await exportJSON();
    const name = `dsa-mastery-backup-${U.todayISO()}.json`;
    U.download(name, JSON.stringify(obj, null, 1), "application/json");
    st.changedSinceExport = false;
    return name;
  }
  const describe = t => (t === "array" ? "a list" : t === "object" ? "an object" : t === "null" ? "empty" : "a " + t);
  /**
   * Checks a parsed backup file. → { ok, errors, warnings, data, drafts, summary }.
   * Accepts exported backups ({ app: "dsa-mastery", data, drafts }) and raw saved state.
   */
  function validateImport(obj) {
    const errors = [], warnings = [];
    if (typeOf(obj) !== "object") return { ok: false, errors: ["This file is not a course backup: it does not contain a JSON object."], warnings };
    if (obj.app === "dsa90") return { ok: false, dsa90: true, errors: ["This is an export from the 90-day guide. Use “Import from the 90-day guide” instead."], warnings };
    let data = obj.data, drafts = obj.drafts;
    if (obj.app !== "dsa-mastery") {
      if (typeOf(obj.profile) === "object" && typeOf(obj.settings) === "object" && obj.schemaVersion) {
        data = obj; drafts = null;
        warnings.push("This file holds saved data rather than an exported backup. It can be imported, but it has no code drafts.");
      } else return { ok: false, errors: ["This file is not a DSA Mastery backup (it has no \"app\": \"dsa-mastery\" field)."], warnings };
    }
    if (typeOf(data) !== "object") return { ok: false, errors: ["The backup has no data section."], warnings };
    const v = Number(data.schemaVersion);
    if (!v) errors.push("The backup has no schema version.");
    else if (v > SCHEMA) errors.push(`The backup comes from a newer version of the course (data version ${v}; this file reads version ${SCHEMA}). Open it with the newer course file.`);
    const def = defaults();
    for (const k of Object.keys(def)) {
      if (data[k] === undefined || k === "schemaVersion" || k === "createdAt" || k === "updatedAt") continue;
      const want = typeOf(def[k]), have = typeOf(data[k]);
      if (want !== have && !(k === "last" && have === "null")) errors.push(`“${k}” should be ${describe(want)} but is ${describe(have)}.`);
    }
    for (const k of ["attempts", "retries", "mocks", "oas", "userCards", "bugLessons", "contests"]) {
      if (Array.isArray(data[k]) && data[k].some(x => typeOf(x) !== "object")) errors.push(`“${k}” contains entries that are not records.`);
    }
    if (drafts != null && typeOf(drafts) !== "object") { warnings.push("The code drafts in this file are unreadable and will be skipped."); drafts = null; }
    if (errors.length) return { ok: false, errors, warnings };
    const clean = migrate(U.clone(data));
    return { ok: true, errors, warnings, data: clean, drafts: drafts || {}, summary: summary(clean, drafts || {}, obj.exported || null) };
  }

  /**
   * Merge: keeps everything here and adds what the file has. Records with the same id keep
   * the newer version (by finishedAt, doneAt, last, at, date); lists gain missing ids;
   * notes that differ are kept side by side. Profile and settings stay as they are here.
   */
  function merge(cur, inc) {
    const out = U.clone(cur);
    const stamp = r => String((r && (r.finishedAt || r.doneAt || r.last || r.at || r.updatedAt || r.date || r.startedAt)) || "");
    for (const k of ["sessions", "lessons", "placement", "cards", "problems", "insights", "projects", "widgetLog"]) {
      for (const [id, r] of Object.entries(inc[k] || {})) {
        if (!(id in out[k]) || stamp(r) > stamp(out[k][id])) out[k][id] = r;
      }
    }
    for (const [id, list] of Object.entries(inc.quizzes || {})) {
      const have = Array.isArray(out.quizzes[id]) ? out.quizzes[id] : (out.quizzes[id] = []);
      const seen = new Set(have.map(x => x && x.at));
      for (const x of list || []) if (x && !seen.has(x.at)) have.push(x);
      have.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    }
    for (const [id, t] of Object.entries(inc.notes || {})) {
      const c = out.notes[id];
      if (!c) out.notes[id] = t;
      else if (typeof t === "string" && c !== t && !c.includes(t)) out.notes[id] = c + "\n\n" + t;
    }
    for (const [day, r] of Object.entries(inc.daily || {})) {
      const c = out.daily[day];
      // keep the other flags of either side (rest days, the Welcome-back answer)
      out.daily[day] = !c ? r : Object.assign({}, r, c, { minutes: Math.max(Number(c.minutes) || 0, Number(r && r.minutes) || 0), note: (c.note || (r && r.note) || "") });
    }
    const listKey = { contests: x => [x.date, x.site, x.name].join("|"), imports: x => [x.from, x.at].join("|") };
    for (const k of ["userCards", "attempts", "retries", "bugLessons", "mocks", "oas", "contests", "imports"]) {
      const keyOf = listKey[k] || (x => x.id);
      const pos = new Map(out[k].map((x, i) => [keyOf(x), i]));
      for (const x of inc[k] || []) {
        const key = keyOf(x);
        if (key == null || !pos.has(key)) { pos.set(key, out[k].length); out[k].push(x); }
        else if (stamp(x) > stamp(out[k][pos.get(key)])) out[k][pos.get(key)] = x;
      }
    }
    out.attempts.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    out.profile.onboarded = !!(cur.profile.onboarded || inc.profile.onboarded);
    return normalize(out);
  }

  async function snapshot(label) {
    let drafts = {};
    try { drafts = await DSA.drafts.all(); } catch (e) { drafts = {}; }
    st.undo = { label, text: JSON.stringify(st.data), drafts, at: Date.now() };
  }
  function resume() {
    if (st.paused) { const was = st.paused; st.paused = null; st.newerRaw = null; bus.emit("resolved", { kind: was }); }
  }
  /**
   * importJSON(objOrValidation, "replace" | "merge") → summary. Saves a one-step undo first.
   * Rejects with an Error listing the problems when the file is not valid.
   */
  async function importJSON(obj, mode = "replace") {
    const v = obj && obj.ok === true && obj.data ? obj : validateImport(obj);
    if (!v.ok) throw new Error(v.errors.join(" "));
    await snapshot("import");
    st.data = mode === "merge" ? merge(st.data, v.data) : U.clone(v.data);
    try {
      if (mode === "merge") {
        const have = await DSA.drafts.entries();
        const ids = new Set(have.map(e => e.id));
        for (const [id, value] of Object.entries(v.drafts || {})) if (!ids.has(id)) await DSA.drafts.put(id, value);
      } else await DSA.drafts.replaceAll(v.drafts || {});
    } catch (e) { console.warn("DSA: drafts were not imported", e); }
    resume();
    st.changedSinceExport = true;
    save();
    emitChange("replace");
    const s = summary(st.data, await DSA.drafts.all().catch(() => ({})));
    bus.emit("import", { mode, summary: s });
    return s;
  }
  /** Restores the state (and drafts) from before the last import, reset or 90-day import. */
  async function undo() {
    const u = st.undo;
    if (!u) return false;
    st.undo = null;
    st.data = migrate(JSON.parse(u.text));
    try { await DSA.drafts.replaceAll(u.drafts || {}); } catch (e) { console.warn("DSA: drafts were not restored", e); }
    resume();
    save();
    emitChange("replace");
    bus.emit("undo", { label: u.label });
    return true;
  }
  /** Erases all progress and drafts (the caller asks for "RESET" and offers a backup first). */
  async function reset() {
    await snapshot("reset");
    st.data = defaults();
    try { await DSA.drafts.clear(); } catch (e) { console.warn("DSA: drafts were not cleared", e); }
    resume();
    st.raw = null;
    save();
    emitChange("replace");
    bus.emit("reset");
  }
  /** Keeps a snapshot for undo before a bulk change made by a screen (for example the 90-day import). */
  const checkpoint = label => snapshot(label || "change");

  /** Another tab saved: "reload" adopts its data, "keep" saves this tab's version over it. */
  function resolveExternal(choice) {
    if (st.paused !== "external") return;
    if (choice === "reload") { location.reload(); return; }
    resume();
    save();
  }
  /** Recovery mode: download the unreadable text, or start saving fresh data. */
  function downloadRaw() {
    if (st.raw == null) return false;
    U.download(`dsa-mastery-unreadable-${U.todayISO()}.txt`, st.raw, "text/plain;charset=utf-8");
    return true;
  }
  function startFresh() { if (st.paused === "recovery") { resume(); save(); } }
  const bytes = () => (st.data ? JSON.stringify(st.data).length : 0);

  DSA.store = {
    KEY, SCHEMA, SUMMARY_LABELS,
    get data() { return st.data; },
    /** true while saves reach localStorage */
    get ok() { return !!st.data && !st.blocked && !st.quota && !st.paused; },
    get blocked() { return st.blocked; },
    get quotaFull() { return st.quota; },
    get paused() { return st.paused; },
    get hasRaw() { return st.raw != null; },
    get undoAvailable() { return !!st.undo; },
    get undoLabel() { return st.undo ? st.undo.label : null; },
    get dirty() { return st.dirty; },
    get lastError() { return st.error; },
    init, defaults, migrate, normalize,
    save, saveSoon, flush, update, get, set,
    exportJSON, exportFile, validateImport, importJSON, merge, summary,
    undo, reset, checkpoint, resolveExternal, downloadRaw, startFresh, bytes,
    on: bus.on
  };
})();
