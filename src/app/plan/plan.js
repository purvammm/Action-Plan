/* plan/plan.js · DSA.plan, the plan engine (ARCHITECTURE §5, brief A3, A5, B3).
 *
 * The queue. The 175 module sessions in outline order, with a placement check (pl-<mid>)
 * before each of M1–M9 that the learner chose to test out of. Done sessions keep their dates;
 * unfinished ones are laid out from today, one per module slot.
 * The weeks. Calendar weeks run Monday to Sunday from the week of the start date (week 1).
 * The pace gives sessions per weekday (outline.paces, or settings.custom with 0 as a rest
 * day); a quiet week uses the Light pace. The first two slots of the weekly day are always the
 * weekly session (wk-<n>) and the retry-and-repair session (rp-<n>) of week n; every other slot
 * is a module slot. Days before the start date have no slots.
 * Weekly type. A mixed set while fewer than half of the module sessions (88) are done before
 * that week's weekly day; then outline.weeklyRotation (mock, OA simulation, mock, mixed set).
 * Except at the Intensive pace, future mixed sets of the second half become mocks or OA
 * simulations until it holds at least 6 mocks and 4 OA simulations; what still does not fit
 * (at the Intensive pace: everything missing) is scheduled in the first maintenance weeks.
 * Interview mode. The settings.interviewWeeks calendar weeks that end with the week of
 * settings.interviewDate: every second module slot of those weeks becomes an interview
 * session iv-<n>-<k> (mock, OA simulation, mixed set, revision, in rotation).
 * Maintenance mode. The weeks after the week of the last module session hold
 * settings.maintenancePerWeek sessions: rp-<n> (due retries and cards), wk-<n> (a mixed set or
 * a mock; from 2 sessions a week) and mx-<n>-<k> (fresh extra-bank problems for the weakest
 * patterns; from 3). In an interview week the mx slots become interview sessions.
 * Problem choice for mixed sets, mocks and OA simulations is deterministic per session id
 * (seeded) and frozen into sessions[id].problems when the session starts.
 *
 * DSA.plan.pure.* take (data, C, today) and never touch the store or the DOM (unit-tested in
 * tests/unit/plan.test.mjs); the top-level functions read DSA.store.data, DSA.C and today and
 * cache the built plan until the next store change. Reference: docs/APP-API.md §14. */
(function () {
  "use strict";
  const DSA = (window.DSA = window.DSA || {});
  const U = DSA.util;
  const PL = (DSA.plan = DSA.plan || {});
  const P = (PL.pure = PL.pure || {});

  const DAY_KEYS = U.DAY_KEYS;
  const BASE_DAYS = { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 1 };
  const ROTATION = ["mock", "oa", "mock", "mixed"];
  const IV_ROTATION = ["mock", "oa", "mixed", "revision"];
  const NEED = { mock: 6, oa: 4 };
  const MAX_WEEKS = 260;
  const HORIZON = 12;                                           // maintenance weeks projected after the module phase
  const MX_DAYS = ["wed", "mon", "fri", "sun", "tue", "thu", "sat"];   // where fresh-problem sessions go, in order
  const REPAIR_EACH = 13.5;                                     // minutes per code retry (12–15)
  const KIND_MIN = { lesson: 60, practice: 60, diagnostic: 60, checkpoint: 70, assessment: 90, placement: 20, maintenance: 45, catchup: 15 };
  const TYPE_MIN = { mixed: 70, mock: 70, oa: 90, revision: 45 };          // weekly: review 5, drill 5, the set or round, debrief
  const TYPE_LABEL = { mixed: "Mixed set", mock: "Mock interview", oa: "OA simulation", revision: "Revision" };
  const DIFF_MIN = { Easy: 15, Medium: 25, Hard: 40 };
  const OA_FORMATS = [
    { id: "hackerrank", title: "OA simulation, Amazon or HackerRank style", minutes: 90, tasks: 2, difficulty: ["Medium", "Hard"], stdin: true },
    { id: "codesignal", title: "OA simulation, CodeSignal style", minutes: 70, tasks: 4, difficulty: ["Easy", "Medium", "Medium", "Hard"] }
  ];
  const MOCK_FORMAT = { id: "india-dsa", title: "Indian product-company DSA round", minutes: 45, warmup: 5, pick: { count: 1, difficulty: ["Medium"], kinds: ["method", "design", "driver"] } };
  const INDEPENDENT = ["practice", "weekly", "oa", "mock", "checkpoint"];

  // ================================================================ ids
  const KINDS = [
    [/^m\d\d-l\d+$/, "lesson"], [/^m\d\d-p\d+$/, "practice"], [/^m\d\d-diag$/, "diagnostic"], [/^m\d\d-cp$/, "checkpoint"],
    [/^m\d\d-oa$/, "assessment"], [/^wk-\d+$/, "weekly"], [/^rp-\d+$/, "repair"], [/^iv-\d+-\d+$/, "interview"],
    [/^mx-\d+-\d+$/, "maintenance"], [/^pl-m\d\d$/, "placement"], [/^cu-\d{8}$/, "catchup"]
  ];
  /**
   * parseId("wk-12") → { id, kind: "weekly", week: 12 }. Also "rp-<n>", "iv-<n>-<k>", "mx-<n>-<k>",
   * "pl-<mid>" (aliases "placement-m05", "m05-placement", "m05-pl", "m05-place"), "cu-<yyyymmdd>"
   * (a catch-up review) and the outline ids. Unknown ids → { id, kind: null }.
   */
  function parseId(raw) {
    let id = String(raw || "").trim();
    const pl = /^(?:pl|placement|place)-(m\d\d)$/.exec(id) || /^(m\d\d)-(?:pl|placement|place)$/.exec(id);
    if (pl) id = "pl-" + pl[1];
    let kind = null;
    for (const [re, k] of KINDS) if (re.test(id)) { kind = k; break; }
    const out = { id, kind };
    let m;
    if ((m = /^(?:wk|rp)-(\d+)$/.exec(id))) out.week = +m[1];
    else if ((m = /^(?:iv|mx)-(\d+)-(\d+)$/.exec(id))) { out.week = +m[1]; out.k = +m[2]; }
    else if ((m = /^pl-(m\d\d)$/.exec(id))) out.module = m[1];
    else if ((m = /^cu-(\d{4})(\d{2})(\d{2})$/.exec(id))) out.date = `${m[1]}-${m[2]}-${m[3]}`;
    else if ((m = /^(m\d\d)-/.exec(id))) out.module = m[1];
    return out;
  }
  const kindOf = id => parseId(id).kind;

  // ================================================================ the course index (pure in C)
  const idxCache = new WeakMap();
  /** Lookups built once per course object: the session order, lessons, problems used by sessions, reserved problems. */
  function index(C) {
    C = C || {};
    if (idxCache.has(C)) return idxCache.get(C);
    const o = C.outline || {};
    const order = [], byId = new Map(), lessons = new Map(), mods = new Map(), lessonsByPattern = new Map();
    const used = new Set(), reserved = new Set(), heldBack = new Set();
    const checkpoints = [];
    for (const m of o.modules || []) {
      mods.set(m.id, m);
      const parts = {};
      for (const l of m.lessons || []) {
        parts[l.id] = Object.assign({ kind: "lesson" }, l);
        lessons.set(l.id, Object.assign({ module: m.id, phase: m.phase }, l));
        if (l.first) used.add(l.first);
        if (l.pattern) { if (!lessonsByPattern.has(l.pattern)) lessonsByPattern.set(l.pattern, []); lessonsByPattern.get(l.pattern).push(l.id); }
      }
      for (const p of m.practice || []) { parts[p.id] = Object.assign({ kind: "practice" }, p); for (const x of p.problems || []) used.add(x); }
      for (const k of ["diagnostic", "checkpoint", "assessment"]) {
        if (!m[k]) continue;
        parts[m[k].id] = Object.assign({ kind: k }, m[k]);
        for (const x of m[k].problems || []) { used.add(x); if (k !== "diagnostic") reserved.add(x); }
        if (k !== "diagnostic") checkpoints.push({ id: m[k].id, kind: k, module: m.id, phase: m.phase, title: m[k].title });
      }
      for (const sid of m.sessions || []) {
        const s = Object.assign({ id: sid, kind: kindOf(sid), title: sid }, parts[sid], { module: m.id, moduleNum: m.num, phase: m.phase, index: order.length });
        order.push(s); byId.set(sid, s);
      }
    }
    const A = C.assessments || {};
    for (const x of (A.finalOA && A.finalOA.problems) || []) reserved.add(x);
    for (const x of A.heldBack || []) heldBack.add(x);
    for (const r of o.originals || []) {                     // until assessments.js exists, read the originals' "use"
      if (/checkpoint|final OA/i.test(r.use || "")) reserved.add(r.id);
      if (/OA pool|held back/i.test(r.use || "")) heldBack.add(r.id);
    }
    for (const x of reserved) heldBack.delete(x);
    const patterns = new Map((o.patterns || []).map(p => [p.id, p]));
    const taught = new Set(lessonsByPattern.keys());
    const extras = Array.isArray(C.extras) ? C.extras : [];
    const extraMap = new Map(extras.map(x => [x.id, x]));
    const originals = new Map((o.originals || []).map(x => [x.id, x]));
    const X = {
      C, order, byId, lessons, mods, lessonsByPattern, used, reserved, heldBack, patterns, taught, extras, extraMap, originals, checkpoints,
      total: order.length, mid: Math.ceil(order.length / 2), phases: o.phases || [],
      rotation: Array.isArray(o.weeklyRotation) && o.weeklyRotation.length ? o.weeklyRotation : ROTATION
    };
    idxCache.set(C, X);
    return X;
  }
  /** A core page, an extra or an original's brief (with kind), or null. */
  function problemOf(X, pid) {
    const p = X.C.problems && X.C.problems[pid];
    if (p) return Object.assign({ kind: "core" }, p);
    const x = X.extraMap.get(pid);
    if (x) return Object.assign({ kind: "extra" }, x);
    const r = X.originals.get(pid);
    return r ? Object.assign({ kind: "original", source: "Rail Saathi original" }, r) : null;
  }
  const estMinutes = p => (p && +p.minutes) || DIFF_MIN[p && p.difficulty] || 25;

  // ================================================================ settings and the pace
  function settingsOf(data) {
    const s = Object.assign({ pace: "standard", weeklyDay: "sat", quietWeeks: [], interviewDate: null, interviewWeeks: 4, maintenancePerWeek: 3 }, data && data.settings);
    s.custom = Object.assign({}, BASE_DAYS, s.custom);
    if (!DAY_KEYS.includes(s.weeklyDay)) s.weeklyDay = "sat";
    s.interviewWeeks = U.clamp(Math.round(+s.interviewWeeks || 4), 1, 12);
    s.maintenancePerWeek = U.clamp(Math.round(+s.maintenancePerWeek || 3), 1, 7);
    return s;
  }
  /** Sessions per weekday for a pace ({ mon: 1, …, sat: 2 }); named paces move Saturday's count to the weekly day. */
  function paceDays(s, C, paceId) {
    const id = paceId || s.pace || "standard";
    if (id === "custom") { const d = {}; for (const k of DAY_KEYS) d[k] = U.clamp(Math.round(+s.custom[k] || 0), 0, 6); return d; }
    const all = (C && C.outline && C.outline.paces) || {};
    const p = all[id] || all.standard;
    const days = Object.assign({}, BASE_DAYS, p && p.days);
    const wd = s.weeklyDay || "sat";
    if (wd !== "sat" && days[wd] != null) { const t = days.sat; days.sat = days[wd]; days[wd] = t; }
    return days;
  }
  /** { days, perWeek, moduleSlots } for a pace; the weekly day keeps two slots for wk and rp. */
  function shape(s, C, paceId) {
    const days = paceDays(s, C, paceId);
    let perWeek = 0, moduleSlots = 0;
    for (const k of DAY_KEYS) { const n = +days[k] || 0; perWeek += n; moduleSlots += k === s.weeklyDay ? Math.max(0, n - 2) : n; }
    return { days, perWeek, moduleSlots, weeklyDay: s.weeklyDay };
  }
  function interviewWeeks(s, week1) {
    const out = new Set();
    if (!U.isISODate(s.interviewDate)) return out;
    const last = U.weekStart(s.interviewDate);
    for (let i = 0; i < s.interviewWeeks; i++) { const ws = U.addDays(last, -7 * i); if (ws >= week1) out.add(ws); }
    return out;
  }
  const weekNumber = (week1, date) => Math.floor(U.diffDays(week1, date) / 7) + 1;

  // ================================================================ reading the state
  /** The local date a session record was finished on. */
  function recDate(rec) {
    if (!rec) return null;
    if (U.isISODate(rec.date)) return rec.date;
    if (rec.finishedAt) { const d = new Date(rec.finishedAt); if (!isNaN(d)) return U.iso(d); }
    return null;
  }
  const sessRec = (data, id) => (data.sessions && data.sessions[id]) || null;
  const isTestedOut = (data, lid) => !!(data.lessons && data.lessons[lid] && data.lessons[lid].testedOut);
  /** Whether a module session (or a placement check) counts as done. */
  function moduleDone(data, s) {
    const r = sessRec(data, s.id);
    if (r && r.status === "done") return true;
    return s.kind === "lesson" && isTestedOut(data, s.id);
  }
  /** Lesson patterns the learner has covered: lesson done, tested out, or its session done. */
  function coveredPatterns(data, C) {
    const X = index(C), out = new Set();
    for (const [lid, l] of X.lessons) {
      const L = data.lessons && data.lessons[lid];
      const r = sessRec(data, lid);
      if ((L && (L.done || L.testedOut)) || (r && r.status === "done")) if (l.pattern) out.add(l.pattern);
    }
    return out;
  }
  /** Modules whose sessions are all done (lessons tested out count). */
  function doneModules(data, C) {
    const X = index(C), out = new Set();
    for (const m of X.mods.values()) {
      const ids = m.sessions || [];
      if (ids.length && ids.every(id => { const s = X.byId.get(id); return s && moduleDone(data, s); })) out.add(m.id);
    }
    return out;
  }
  /**
   * Problems the learner has met (any attempt, seen, a status). With `session`, problems met only
   * in that session do not count, so a session's own choice stays the same after its attempts.
   */
  function seenProblems(data, session) {
    const out = new Set();
    for (const a of data.attempts || []) if (a && a.problem) out.add(a.problem);
    for (const [pid, r] of Object.entries(data.problems || {})) if (r && (r.seen || r.status)) out.add(pid);
    if (session) {
      const elsewhere = new Set((data.attempts || []).filter(a => a && a.sessionId !== session).map(a => a.problem));
      for (const a of data.attempts || []) if (a && a.sessionId === session && !elsewhere.has(a.problem)) out.delete(a.problem);
    }
    return out;
  }
  /** Days with any activity: minutes, a finished session, an attempt, a retry, a card review, a quiz. */
  function activeDays(data) {
    const out = new Set();
    for (const [d, r] of Object.entries(data.daily || {})) if (r && +r.minutes > 0) out.add(d);
    for (const r of Object.values(data.sessions || {})) { const d = recDate(r); if (d && r.status === "done") out.add(d); }
    for (const a of data.attempts || []) if (a && U.isISODate(a.date)) out.add(a.date);
    for (const r of data.retries || []) if (r && r.status && U.isISODate(r.doneAt)) out.add(r.doneAt);
    for (const c of Object.values(data.cards || {})) if (c && U.isISODate(c.last)) out.add(c.last);
    for (const list of Object.values(data.quizzes || {})) for (const q of list || []) { if (q && q.at) { const d = new Date(q.at); if (!isNaN(d)) out.add(U.iso(d)); } }
    return out;
  }

  // ================================================================ titles and minutes
  function moduleTitle(s) { return s.kind === "lesson" ? `Lesson ${s.num} ${s.title}` : s.title; }
  function weeklyTitle(type, n) { return type === "mixed" ? `Weekly mixed set, week ${n}` : type === "mock" ? `Weekly mock interview, week ${n}` : type === "oa" ? `OA simulation, week ${n}` : `Weekly session, week ${n}`; }
  function interviewTitle(type) { return `Interview mode: ${(TYPE_LABEL[type] || "session").toLowerCase()}`; }
  /** A started OA keeps the format it was given; others alternate in plan order. */
  const formatOf = (rec, formats, ordinal) => (rec && rec.format && formats.find(f => f.id === rec.format)) || formats[ordinal % formats.length];
  function oaFormats(C) {
    const f = C && C.interview && Array.isArray(C.interview.oaFormats) && C.interview.oaFormats.length ? C.interview.oaFormats : OA_FORMATS;
    return f.map(x => Object.assign({}, x, { minutes: +x.minutes || 70 }));
  }

  // ================================================================ the plan
  function moduleItem(ctx, s) {
    const { data } = ctx;
    const done = moduleDone(ctx.data, s);
    const rec = sessRec(data, s.id);
    let date = null;
    if (done) {
      date = recDate(rec);
      if (!date && s.kind === "lesson") {
        const pl = data.placement && data.placement[s.module], L = (data.lessons || {})[s.id];
        date = (pl && U.isISODate(pl.at) && pl.at) || (L && U.isISODate(L.doneAt) && L.doneAt) || null;
      }
      if (!date) date = ctx.start;
    }
    return {
      id: s.id, type: "module", kind: s.kind, title: moduleTitle(s), minutes: KIND_MIN[s.kind] || 60,
      module: s.module, moduleNum: s.moduleNum, phase: s.phase, order: s.index, done, date,
      testedOut: s.kind === "lesson" && isTestedOut(data, s.id) && !(rec && rec.status === "done"),
      started: !!(rec && rec.status === "partial"), passed: rec && rec.passed != null ? !!rec.passed : null
    };
  }
  function placementItem(ctx, mid) {
    const { data, X } = ctx;
    const m = X.mods.get(mid);
    const pl = data.placement && data.placement[mid];
    if (!m || m.num > 9 || !pl || !(pl.planned || pl.at)) return null;
    const id = "pl-" + mid, rec = sessRec(data, id);
    const done = !!(pl.at || (rec && rec.status === "done"));
    // a check that was never taken is pointless once every lesson of the module is done
    if (!done && (m.lessons || []).length && m.lessons.every(l => { const s = X.byId.get(l.id); return s && moduleDone(data, s); })) return null;
    return {
      id, type: "placement", kind: "placement", title: `Placement check: M${m.num} ${m.title}`, minutes: KIND_MIN.placement,
      module: mid, moduleNum: m.num, phase: m.phase, done, date: done ? (U.isISODate(pl.at) ? pl.at : recDate(rec) || ctx.start) : null,
      passed: pl.at ? !!pl.passed : null, started: !!(rec && rec.status === "partial")
    };
  }
  function makeFrame(ctx, n) {
    const { s } = ctx;
    const ws = U.addDays(ctx.week1, 7 * (n - 1));
    const f = { n, ws, we: U.addDays(ws, 6), quiet: ctx.quiet.has(ws), interview: ctx.ivWeeks.has(ws), maintenance: false, weeklyDate: null, slots: [], count: 0, weeklyType: null };
    const days = f.quiet ? ctx.lightDays : ctx.days;
    let m = 0;
    for (let i = 0; i < 7; i++) {
      const date = U.addDays(ws, i), key = DAY_KEYS[i], cnt = Math.max(0, +days[key] || 0);
      if (date < ctx.start) continue;
      if (key === s.weeklyDay) { f.weeklyDate = date; f.slots.push({ date, type: "weekly" }, { date, type: "repair" }); }
      const mod = key === s.weeklyDay ? Math.max(0, cnt - 2) : cnt;
      // interview mode: every second module slot, up to the interview day itself
      for (let j = 0; j < mod; j++, m++) f.slots.push({ date, type: f.interview && m % 2 === 1 && date <= ctx.ivDate ? "interview" : "module" });
    }
    return f;
  }
  /** Turns a frame into a maintenance week: rp and wk on the weekly day, fresh-problem sessions spread out. */
  function maintenanceFrame(ctx, f) {
    const { s } = ctx;
    f.maintenance = true;
    const per = s.maintenancePerWeek;
    const days = f.quiet ? ctx.lightDays : ctx.days;
    const slots = [];
    if (f.weeklyDate) slots.push({ date: f.weeklyDate, type: "weekly", optional: per < 2 }, { date: f.weeklyDate, type: "repair" });
    const want = per >= 3 ? per - 2 : 0;
    const order = MX_DAYS.filter(k => k !== s.weeklyDay);
    const prefer = order.filter(k => (+days[k] || 0) > 0).concat(order.filter(k => !((+days[k] || 0) > 0)));
    const chosen = prefer.slice(0, want).sort((a, b) => DAY_KEYS.indexOf(a) - DAY_KEYS.indexOf(b));
    for (const k of chosen) {
      const date = U.addDays(f.ws, DAY_KEYS.indexOf(k));
      if (date >= ctx.start) slots.push({ date, type: f.interview && date <= ctx.ivDate ? "interview" : "maintenance" });
    }
    slots.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    f.slots = slots;
    return f;
  }

  /**
   * build(data, C, today, { horizon }) → the plan: { today, start, week1, total, mid, done, mode,
   * pace, items, byId, frames, byWeek, finish, finishWeek, weeks, weeksExact, shortfall, second,
   * interview, stalled }. items are sorted by date and slot: { id, type: "module" | "placement" |
   * "weekly" | "repair" | "interview" | "maintenance", kind, sub (weekly or interview type), title,
   * minutes, date, week, done, status: "done" | "tested-out" | "partial" | "today" | "planned" |
   * "missed" | "rest" | "unscheduled", module, phase, order, passed }.
   */
  P.build = function (data, C, today, opts = {}) {
    data = data || {};
    today = U.isISODate(today) ? today : U.todayISO();
    const X = index(C);
    const s = settingsOf(data);
    const prof = data.profile || {};
    const start = U.isISODate(prof.startDate) ? prof.startDate : today;
    const week1 = U.weekStart(start);
    const ctx = {
      data, C, X, s, start, today, week1,
      quiet: new Set((s.quietWeeks || []).filter(U.isISODate).map(U.weekStart)),
      ivWeeks: interviewWeeks(s, week1),
      days: paceDays(s, C), lightDays: paceDays(s, C, "light"),
      ivDate: U.isISODate(s.interviewDate) ? s.interviewDate : null
    };
    // ---------------------------------------------------------- the queue
    const queue = [];
    let lastMod = null;
    for (const ss of X.order) {
      if (ss.module !== lastMod) { lastMod = ss.module; const pl = placementItem(ctx, ss.module); if (pl) queue.push(pl); }
      queue.push(moduleItem(ctx, ss));
    }
    queue.forEach((q, i) => { q.seq = i; });
    const unfinished = queue.filter(q => !q.done);
    const layoutFrom = today > start ? today : start;
    let usedToday = queue.filter(q => q.done && !q.testedOut && q.date === today).length;
    // ---------------------------------------------------------- lay out the unfinished queue
    const frames = [];
    let qi = 0;
    for (let n = 1; n <= MAX_WEEKS; n++) {
      const f = makeFrame(ctx, n);
      frames.push(f);
      for (const sl of f.slots) {
        if (sl.type !== "module" || sl.date < layoutFrom) continue;
        if (sl.date === today && usedToday > 0) { usedToday--; sl.taken = true; continue; }
        if (qi < unfinished.length) { const it = unfinished[qi++]; it.date = sl.date; sl.item = it.id; }
      }
      if (qi >= unfinished.length && f.we >= layoutFrom) break;
    }
    const stalled = qi < unfinished.length;
    for (const q of queue) q.week = q.date ? weekNumber(week1, q.date) : null;
    const modDates = queue.filter(q => q.type === "module" && q.date).map(q => q.date).sort();
    const allDone = unfinished.filter(q => q.type === "module").length === 0 && X.total > 0;
    const finish = modDates.length ? modDates[modDates.length - 1] : null;
    const lastModuleWeek = finish ? Math.max(1, weekNumber(week1, finish)) : 0;
    // ---------------------------------------------------------- maintenance weeks
    for (const f of frames) if (f.n > lastModuleWeek && !stalled) maintenanceFrame(ctx, f);
    const todayWeek = today >= week1 ? weekNumber(week1, today) : 0;
    const horizon = opts.horizon != null ? opts.horizon : HORIZON;
    const lastWeek = stalled ? frames.length : Math.max(lastModuleWeek + horizon, todayWeek + horizon);
    while (!stalled && frames.length < lastWeek) frames.push(maintenanceFrame(ctx, makeFrame(ctx, frames.length + 1)));
    // module slots of the last module week after the last module session are not planned work
    for (const f of frames) if (!f.maintenance) for (const sl of f.slots) if (sl.type === "module" && finish && sl.date > finish && !sl.item) sl.idle = true;
    // ---------------------------------------------------------- weekly types
    let p = 0;
    for (const f of frames) {
      if (!f.weeklyDate) continue;
      while (p < modDates.length && modDates[p] < f.weeklyDate) p++;
      f.count = p;
    }
    const storedType = id => { const r = sessRec(data, id); return r && r.type && (r.status === "done" || r.status === "partial") ? r.type : null; };
    const second = [];
    let j = 0;
    for (const f of frames) {
      if (!f.weeklyDate || f.maintenance) continue;
      const st = storedType("wk-" + f.n);
      f.fixed = !!st || f.weeklyDate < today;
      if (f.count < X.mid) f.weeklyType = st || "mixed";
      else { f.weeklyType = st || X.rotation[j % X.rotation.length]; f.second = true; second.push(f); j++; }
    }
    const have = k => second.filter(f => f.weeklyType === k).length;
    if (s.pace !== "intensive") {
      for (const k of ["oa", "mock"]) {
        let miss = NEED[k] - have(k);
        for (let i = second.length - 1; i >= 0 && miss > 0; i--) {
          const f = second[i];
          if (f.weeklyType === "mixed" && !f.fixed) { f.weeklyType = k; f.toppedUp = true; miss--; }
        }
      }
    }
    const shortfall = { mock: X.total ? Math.max(0, NEED.mock - have("mock")) : 0, oa: X.total ? Math.max(0, NEED.oa - have("oa")) : 0 };
    let sm = shortfall.mock, so = shortfall.oa, mj = 0, ivAlt = 0, last = null;
    for (const f of frames) {
      if (!f.maintenance || !f.weeklyDate) continue;
      const st = storedType("wk-" + f.n);
      let t = st, carry = false;
      if (!t) {
        if (sm > 0 || so > 0) { t = so > sm ? "oa" : sm > so ? "mock" : last === "mock" ? "oa" : "mock"; carry = true; }
        else if (f.interview && f.weeklyDate <= ctx.ivDate) t = ivAlt++ % 2 ? "oa" : "mock";
        else t = mj++ % 2 ? "mock" : "mixed";
      }
      if (t === "mock" && sm > 0) sm--;
      if (t === "oa" && so > 0) so--;
      f.weeklyType = t; f.carry = carry; last = t;
      const wk = f.slots.find(x => x.type === "weekly");
      if (wk && wk.optional && !carry && !f.interview && !st && !sessRec(data, "wk-" + f.n)) f.slots = f.slots.filter(x => x !== wk);
    }
    // ---------------------------------------------------------- fixed sessions (wk, rp, iv, mx)
    const fixed = [];
    let ivGlobal = 0, oaOrdinal = 0;
    const formats = oaFormats(C);
    for (const f of frames) {
      let ivk = 0, mxk = 0, wkMinutes = 0;
      for (const sl of f.slots) {
        let it = null;
        if (sl.type === "weekly") {
          const t = f.weeklyType || "mixed";
          const fmt = t === "oa" ? formatOf(sessRec(data, "wk-" + f.n), formats, oaOrdinal++) : null;
          wkMinutes = t === "oa" ? fmt.minutes : TYPE_MIN[t] || 60;
          it = { id: "wk-" + f.n, type: "weekly", kind: "weekly", sub: t, title: weeklyTitle(t, f.n), minutes: wkMinutes, format: fmt ? fmt.id : t === "mock" ? MOCK_FORMAT.id : null, maintenance: f.maintenance, second: !!f.second, toppedUp: !!f.toppedUp, carry: !!f.carry };
        } else if (sl.type === "repair") {
          it = { id: "rp-" + f.n, type: "repair", kind: "repair", sub: null, title: `Retry and repair, week ${f.n}`, minutes: Math.max(30, Math.min(60, 120 - wkMinutes)), maintenance: f.maintenance };
        } else if (sl.type === "interview") {
          ivk++;
          const id = `iv-${f.n}-${ivk}`, r = sessRec(data, id);
          const t = (r && r.type && (r.status === "done" || r.status === "partial") && r.type) || IV_ROTATION[ivGlobal % IV_ROTATION.length];
          ivGlobal++;
          const fmt = t === "oa" ? formatOf(r, formats, oaOrdinal++) : null;
          it = { id, type: "interview", kind: "interview", sub: t, title: interviewTitle(t), minutes: t === "oa" ? fmt.minutes : TYPE_MIN[t], format: fmt ? fmt.id : null, maintenance: f.maintenance };
        } else if (sl.type === "maintenance") {
          mxk++;
          it = { id: `mx-${f.n}-${mxk}`, type: "maintenance", kind: "maintenance", sub: "fresh", title: "Maintenance: fresh problems for your weakest patterns", minutes: KIND_MIN.maintenance, maintenance: true };
        }
        if (!it) continue;
        const r = sessRec(data, it.id);
        it.date = sl.date; it.week = f.n; it.done = !!(r && r.status === "done"); it.started = !!(r && r.status === "partial");
        if (it.done) it.doneDate = recDate(r);
        fixed.push(it);
      }
    }
    // ---------------------------------------------------------- statuses and the item list
    const rest = d => !!(data.daily && data.daily[d] && data.daily[d].rest);
    const items = queue.concat(fixed);
    for (const it of items) {
      const r = sessRec(data, it.id);
      if (it.done) it.status = it.testedOut ? "tested-out" : "done";
      else if (!it.date) it.status = "unscheduled";
      else if (it.date < today) it.status = (r && r.status === "rest") || rest(it.date) ? "rest" : "missed";
      else if (it.started) it.status = "partial";
      else it.status = it.date === today ? "today" : "planned";
    }
    const TYPE_ORDER = { weekly: 0, repair: 1, placement: 2, module: 2, interview: 3, maintenance: 4 };
    items.sort((a, b) => {
      if (!a.date || !b.date) return !a.date && !b.date ? a.seq - b.seq : a.date ? -1 : 1;
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const ta = TYPE_ORDER[a.type], tb = TYPE_ORDER[b.type];
      if (ta !== tb) return ta - tb;
      return (a.seq != null ? a.seq : 0) - (b.seq != null ? b.seq : 0) || (a.id < b.id ? -1 : 1);
    });
    const byId = new Map(items.map(it => [it.id, it]));
    const byWeek = new Map(frames.map(f => [f.n, f]));
    const doneCount = queue.filter(q => q.type === "module" && q.done).length;
    const weeksExact = finish ? (U.diffDays(week1, finish) + 1) / 7 : null;
    const ivDate = U.isISODate(s.interviewDate) ? s.interviewDate : null;
    return {
      today, start, week1, todayWeek, total: X.total, mid: X.mid, done: doneCount, settings: s, pace: s.pace,
      mode: allDone ? "maintenance" : today < start ? "before-start" : "course",
      queue, items, byId, frames, byWeek, finish: stalled ? null : finish, finishWeek: stalled ? null : lastModuleWeek,
      weeksExact: stalled ? null : weeksExact, weeks: stalled || weeksExact == null ? null : Math.round(weeksExact),
      shortfall, second: { weeks: second.length, mock: have("mock"), oa: have("oa"), mixed: have("mixed") }, stalled,
      interview: { date: ivDate, weeks: Array.from(ctx.ivWeeks).sort(), active: !!(ivDate && ctx.ivWeeks.has(U.weekStart(today)) && today <= ivDate) },
      shape: shape(s, C), ctx
    };
  };

  // ================================================================ views on a built plan
  /** The next unfinished queue item (a module session or a placement check), or null. */
  P.next = plan => plan.queue.find(q => !q.done) || null;
  P.weekOf = (plan, date) => (date >= plan.week1 ? weekNumber(plan.week1, date) : 0);
  /** Items dated on `date` (done sessions on the day they were finished). */
  P.itemsOn = (plan, date) => plan.items.filter(it => !it.testedOut && (it.done && it.doneDate ? it.doneDate : it.date) === date);
  /** Slots planned on a past or future day: module slots while the queue lasts, plus every fixed session slot. */
  P.plannedOn = function (plan, date) {
    if (date < plan.start) return 0;
    const f = plan.byWeek.get(P.weekOf(plan, date));
    if (!f) return 0;
    return f.slots.filter(sl => sl.date === date && !sl.idle).length;
  };
  /**
   * The status of a day for the calendar: "today", "planned" or "free" (future), "done",
   * "partial", "missed", "rest", or "none" (before the start date).
   */
  P.dayStatus = function (plan, date, active) {
    const data = plan.ctx.data;
    if (date === plan.today) return "today";
    if (date < plan.start) return "none";
    const planned = P.plannedOn(plan, date);
    if (date > plan.today) return planned ? "planned" : "free";
    const doneN = P.itemsOn(plan, date).filter(it => it.done).length;
    const act = (active || activeDays(data)).has(date);
    if (!planned) return act || doneN ? "done" : "rest";
    if (doneN >= planned) return "done";
    if (doneN || act) return "partial";
    if (data.daily && data.daily[date] && data.daily[date].rest) return "rest";
    return "missed";
  };
  /** week(plan, n) → { n, start, end, quiet, interview, maintenance, weeklyType, second, items, days: [{ date, key, items }] }. */
  P.week = function (plan, n) {
    const f = plan.byWeek.get(n);
    if (!f) return null;
    const items = plan.items.filter(it => it.date && it.date >= f.ws && it.date <= f.we);
    const days = DAY_KEYS.map((key, i) => { const date = U.addDays(f.ws, i); return { date, key, items: items.filter(it => it.date === date) }; });
    return { n, start: f.ws, end: f.we, quiet: f.quiet, interview: f.interview, maintenance: f.maintenance, weeklyType: f.weeklyType, second: !!f.second, toppedUp: !!f.toppedUp, carry: !!f.carry, items, days };
  };
  /**
   * The trailing run of missed days before today (oldest first): days with planned sessions,
   * nothing done and no activity, not marked as rest, back to the last active or rest day.
   */
  P.missedDays = function (plan, max = 60) {
    const data = plan.ctx.data, act = activeDays(data), out = [];
    let d = U.addDays(plan.today, -1);
    for (let i = 0; i < max && d >= plan.start; i++, d = U.addDays(d, -1)) {
      if (act.has(d)) break;
      if (data.daily && data.daily[d] && data.daily[d].rest) break;
      if (!P.plannedOn(plan, d)) continue;
      out.push(d);
    }
    return out.reverse();
  };
  /** today(plan) → what is due today and around it (see docs/APP-API.md §14). */
  P.today = function (plan) {
    const t = plan.today;
    const items = P.itemsOn(plan, t);
    const wk = plan.byWeek.get(plan.todayWeek);
    const open = wk ? plan.items.filter(it => it.week === wk.n && it.type !== "module" && it.type !== "placement" && !it.done && it.date < t && it.status !== "rest") : [];
    const next = P.next(plan);
    const nextMod = next && index(plan.ctx.C).mods.get(next.module);
    return {
      date: t, day: U.diffDays(plan.start, t) + 1, week: plan.todayWeek, frame: wk || null, items, open, next,
      module: nextMod || null, phase: nextMod ? nextMod.phase : null, mode: plan.mode,
      interview: plan.interview, quiet: !!(wk && wk.quiet), maintenance: plan.mode === "maintenance" || !!(wk && wk.maintenance)
    };
  };
  /** projected(plan, { from, to, all }) → [{ id, type, kind, sub, title, date, minutes, done, status, week, description }]. */
  P.projected = function (plan, opts = {}) {
    const C = plan.ctx.C, X = index(C);
    return plan.items.filter(it => it.date && (!opts.from || it.date >= opts.from) && (!opts.to || it.date <= opts.to)).map(it => {
      const m = it.module ? X.mods.get(it.module) : null;
      const description = it.type === "module" || it.type === "placement" ? (m ? `Module ${m.num} · ${m.title}` : "") : it.type === "repair" ? "Due code retries from a blank editor, then a fresh variant or a tracing drill." : it.type === "weekly" ? (it.sub === "mixed" ? "Statement-to-pattern drill, then 2–3 unnamed problems and a debrief." : it.sub === "mock" ? "Warm-up, one mock interview round, scoring on the rubric." : "An online-assessment simulation under real conditions.") : it.type === "interview" ? "Interview mode: practise under interview conditions." : "Fresh extra-bank problems for your weakest patterns.";
      return { id: it.id, type: it.type, kind: it.kind, sub: it.sub || null, title: it.title, date: it.date, minutes: it.minutes, done: !!it.done, status: it.status, week: it.week, description };
    });
  };
  /** The checkpoints (and the final assessment) with their plan items: [{ id, kind, phase, module, title, item, passed }]. */
  P.milestones = function (plan) {
    const X = index(plan.ctx.C), data = plan.ctx.data;
    return X.checkpoints.map(c => {
      const r = sessRec(data, c.id);
      return Object.assign({}, c, { item: plan.byId.get(c.id) || null, passed: !!(r && r.passed), done: !!(r && r.status === "done") });
    });
  };
  /** Whether a phase is complete: all its checkpoints (and the final OA in Phase 6) passed. */
  P.phaseComplete = function (data, C, phase) {
    const X = index(C);
    const cps = X.checkpoints.filter(c => c.phase === phase);
    return cps.length > 0 && cps.every(c => { const r = sessRec(data, c.id); return !!(r && r.passed); });
  };
  /** Module progress: { id, num, title, phase, total, done, sessions: [ids] } for every module. */
  P.moduleProgress = function (data, C) {
    const X = index(C);
    return Array.from(X.mods.values()).map(m => {
      const ids = m.sessions || [];
      const done = ids.filter(id => { const s = X.byId.get(id); return s && moduleDone(data, s); }).length;
      return { id: m.id, num: m.num, title: m.title, phase: m.phase, total: ids.length, done, sessions: ids };
    });
  };

  // ================================================================ problem choice
  function familyOf(X, p) { const pat = p && p.patterns && X.patterns.get(p.patterns[0]); return (pat && pat.family) || "other"; }
  /** A problem is covered when every lesson-taught pattern it has is covered, and it has at least one. */
  function isCovered(X, covered, p) {
    const pats = (p && p.patterns) || [];
    const taught = pats.filter(q => X.taught.has(q));
    return taught.length > 0 && taught.every(q => covered.has(q));
  }
  /**
   * Greedy, seeded selection that mixes families and difficulties. passes: arrays of candidate
   * ids, tried in order; stop(picked) says when to stop; fits(p, picked) rejects a candidate.
   */
  function pickMixed(X, r, passes, stop, fits) {
    const picked = [];
    for (const raw of passes) {
      const pass = Array.isArray(raw) ? { ids: raw, bonus: null } : raw;
      let cands = r.shuffle(pass.ids.filter(id => !picked.includes(id)));
      while (cands.length && !stop(picked)) {
        const fams = new Set(picked.map(id => familyOf(X, problemOf(X, id))));
        const diffs = new Set(picked.map(id => (problemOf(X, id) || {}).difficulty));
        let best = null, bestScore = -Infinity;
        for (const id of cands) {
          const p = problemOf(X, id);
          if (!p || (fits && !fits(p, picked))) continue;
          // a new family counts more than a new difficulty, and more than "no session uses it"
          const sc = (fams.has(familyOf(X, p)) ? 0 : 2) + (diffs.has(p.difficulty) ? 0 : 1) + (pass.bonus ? pass.bonus(id) : 0);
          if (sc > bestScore) { best = id; bestScore = sc; }
        }
        if (!best) break;
        picked.push(best);
        cands = cands.filter(id => id !== best);
      }
      if (stop(picked)) break;
    }
    return picked;
  }
  function pools(data, C, opts = {}) {
    const X = index(C);
    const covered = opts.covered || coveredPatterns(data, C);
    const seen = seenProblems(data, opts.session);
    const core = Object.keys((C && C.problems) || {}).filter(id => !X.reserved.has(id) && !X.heldBack.has(id) && (C.problems[id].ready !== false || opts.allowUnready) && isCovered(X, covered, C.problems[id]));
    const extras = X.extras.filter(x => !X.reserved.has(x.id) && !X.heldBack.has(x.id) && !(C.problems && C.problems[x.id]) && isCovered(X, covered, x)).map(x => x.id);
    return { X, covered, seen, core, extras };
  }
  /**
   * Mixed set: 2–3 unseen core problems with covered patterns, preferring problems that no
   * session uses, mixing families and difficulties, about 45–60 estimated minutes; seeded.
   * → { problems, minutes, note }.
   */
  P.chooseMixed = function (data, C, seed, opts = {}) {
    const { X, seen, core, extras } = pools(data, C, Object.assign({ session: seed }, opts));
    const r = U.rng(String(seed));
    const unseen = core.filter(id => !seen.has(id));
    const total = ids => ids.reduce((a, id) => a + estMinutes(problemOf(X, id)), 0);
    const passes = [{ ids: unseen, bonus: id => (X.used.has(id) ? 0 : 1.5) }, extras.filter(id => !seen.has(id))];
    const picked = pickMixed(X, r, passes, ids => ids.length >= 3 || (ids.length >= 2 && total(ids) >= 45), (p, ids) => total(ids) + estMinutes(p) <= 60);
    let note = null;
    if (picked.length < 2) {
      // early in the course few patterns are covered: repeat met problems, then use the finished modules' own problems
      const notMastered = id => !((data.problems || {})[id] && data.problems[id].status === "mastered");
      const done = doneModules(data, C);
      const fromDone = Object.keys((C && C.problems) || {}).filter(id => !X.reserved.has(id) && !X.heldBack.has(id) && done.has(C.problems[id].module) && C.problems[id].ready !== false && notMastered(id));
      const again = core.filter(id => seen.has(id) && notMastered(id));
      const more = pickMixed(X, r, [again, fromDone.filter(id => !seen.has(id)), fromDone].map(l => l.filter(id => !picked.includes(id))), ids => { const all = picked.concat(ids); return all.length >= 3 || (all.length >= 2 && total(all) >= 40); }, (p, ids) => total(picked.concat(ids)) + estMinutes(p) <= 60);
      picked.push(...more);
      note = picked.length ? "Few patterns are covered yet, so this set repeats problems from what you have finished: solve them again from a blank editor, without the lesson open." : "No problem matches the patterns covered so far. Finish a few lessons first, or use this time for review.";
    }
    return { problems: picked, minutes: total(picked), note };
  };
  /** Mock: a 5-minute warm-up (an easy problem) and the round's problem(s) (unseen mediums by default). */
  P.chooseMock = function (data, C, seed, opts = {}) {
    const { X, seen, core } = pools(data, C, Object.assign({ session: seed }, opts));
    const fmt = (C && C.interview && Array.isArray(C.interview.formats) && C.interview.formats[0]) || MOCK_FORMAT;
    const pick = Object.assign({}, MOCK_FORMAT.pick, fmt.pick);
    const r = U.rng("mock-" + seed);
    const kinds = pick.kinds || MOCK_FORMAT.pick.kinds;
    const kindOk = p => !p.harness || kinds.includes(p.harness.kind);
    const wantDiff = pick.difficulty || ["Medium"];
    const main = pickMixed(X, r, [core.filter(id => !seen.has(id) && !X.used.has(id)), core.filter(id => !seen.has(id)), core], ids => ids.length >= (pick.count || 1), p => wantDiff.includes(p.difficulty) && kindOk(p));
    const warm = pickMixed(X, r, [core.filter(id => !main.includes(id) && !seen.has(id)), core.filter(id => !main.includes(id))], ids => ids.length >= 1, p => p.difficulty === "Easy");
    return { problems: main, warmup: warm[0] || null, format: fmt.id || MOCK_FORMAT.id, minutes: (fmt.minutes || 45) + (fmt.warmup || 5) + 20, note: main.length ? null : "No unseen medium matches the patterns covered so far." };
  };
  /** OA simulation: judge-style problems where possible, the held-back OA pool first; one per difficulty slot of the format. */
  P.chooseOA = function (data, C, seed, opts = {}) {
    const { X, seen, covered } = pools(data, C, Object.assign({ session: seed }, opts));
    const fmts = oaFormats(C);
    const fmt = fmts.find(f => f.id === opts.format) || fmts[0];
    const r = U.rng("oa-" + seed);
    const all = Object.keys((C && C.problems) || {}).filter(id => !X.reserved.has(id) && C.problems[id].ready !== false && isCovered(X, covered, C.problems[id]));
    const pool = Array.from(X.heldBack).filter(id => !seen.has(id) && problemOf(X, id) && isCovered(X, covered, problemOf(X, id)));
    const judge = all.filter(id => !seen.has(id) && C.problems[id].harness && C.problems[id].harness.kind === "stdin" && !X.heldBack.has(id));
    const other = all.filter(id => !seen.has(id) && !X.heldBack.has(id));
    const diffs = (fmt.difficulty && fmt.difficulty.length ? fmt.difficulty : ["Medium", "Hard"]).slice(0, fmt.tasks || 2);
    const out = [];
    for (const d of diffs) {
      const passes = [pool, judge, other, all.filter(id => !X.heldBack.has(id))].map(list => list.filter(id => !out.includes(id)));
      let got = null;
      for (const pass of passes) { const c = r.shuffle(pass).find(id => (problemOf(X, id) || {}).difficulty === d); if (c) { got = c; break; } }
      if (!got) for (const pass of passes) { const c = r.shuffle(pass)[0]; if (c) { got = c; break; } }
      if (got) out.push(got);
    }
    return { problems: out, format: fmt.id, minutes: fmt.minutes, note: out.length ? null : "No problem matches the patterns covered so far." };
  };
  /**
   * Maintenance: two unseen extra-bank problems, one from the weakest pattern and one from the
   * weak pattern where the top defect categories happen most (then any covered pattern).
   * → { problems, weak, defects, reasons: { pid: { pattern, defect } }, minutes }.
   */
  P.chooseFresh = function (data, C, seed, opts = {}) {
    const { X, seen, extras, core } = pools(data, C, Object.assign({ session: seed }, opts));
    const r = U.rng("fresh-" + seed);
    const M = DSA.metrics && DSA.metrics.pure;
    const weakRows = M && M.weakest ? M.weakest(data, C, { limit: 8 }) : [];
    const tops = M && M.pareto ? M.pareto(data, C).rows.slice(0, 2).map(x => x.id) : [];
    // weak patterns whose most common defect is a top category, the top category first
    const byDefect = weakRows.filter(w => w.topDefect && tops.includes(w.topDefect)).sort((a, b) => tops.indexOf(a.topDefect) - tops.indexOf(b.topDefect));
    const order = [];
    const push = (pattern, defect) => { if (pattern && !order.some(o => o.pattern === pattern)) order.push({ pattern, defect }); };
    if (weakRows[0]) push(weakRows[0].pattern, null);
    for (const w of byDefect) push(w.pattern, w.topDefect);
    for (const w of weakRows) push(w.pattern, null);
    const out = [], reasons = {};
    for (const o of order) {
      if (out.length >= 2) break;
      const c = r.shuffle(extras.filter(id => !seen.has(id) && !out.includes(id) && (problemOf(X, id).patterns || []).includes(o.pattern)))[0];
      if (c) { out.push(c); reasons[c] = o; }
    }
    if (out.length < 2) out.push(...pickMixed(X, r, [extras.filter(id => !seen.has(id) && !out.includes(id)), core.filter(id => !seen.has(id) && !out.includes(id))], ids => out.length + ids.length >= 2, null));
    return { problems: out, weak: weakRows.slice(0, 4).map(w => w.pattern), defects: tops, reasons, minutes: out.reduce((a, id) => a + estMinutes(problemOf(X, id)), 0) };
  };
  /**
   * The retry-and-repair session on `date` with `minutes`: due code retries (Tier 1–2 first,
   * oldest first) that fit at about 13.5 minutes each, the backlog beyond them, and one fresh
   * variant of a missed pattern or a tracing drill from the top defect category.
   */
  P.repair = function (data, C, date, minutes = 60, seed) {
    const X = index(C);
    const S = DSA.sched && DSA.sched.pure;
    const due = S ? S.backlog(data, date, { kind: "code" }) : [];
    const group = r => (r.tier <= 2 ? 0 : 1);
    due.sort((a, b) => group(a) - group(b) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || (a.id < b.id ? -1 : 1));
    const capacity = Math.max(1, Math.floor((minutes - 15) / REPAIR_EACH));
    const doneToday = (data.retries || []).filter(r => r && r.kind === "code" && r.status && r.doneAt === date);
    const room = Math.max(0, capacity - doneToday.length);
    const fit = due.slice(0, room), backlog = due.slice(room);
    // a missed pattern: problems failed or read in the last 28 days, or a failed retry
    const since = U.addDays(date, -28);
    const missed = new Map();
    const bump = (pid, w) => { const p = problemOf(X, pid); for (const pat of (p && p.patterns) || []) if (X.taught.has(pat)) missed.set(pat, (missed.get(pat) || 0) + w); };
    for (const a of data.attempts || []) if (a && a.date >= since && (a.outcome === "failed" || a.outcome === "read")) bump(a.problem, 2);
    for (const r of data.retries || []) if (r && r.status === "fail" && r.doneAt >= since) bump(r.problem, 1);
    const ranked = Array.from(missed.entries()).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(e => e[0]);
    const { seen, core, extras } = pools(data, C, { session: seed });
    const rnd = U.rng("repair-" + (seed || date));
    let variant = null;
    const frozen = seed && sessRec(data, seed) && Array.isArray(sessRec(data, seed).problems) ? sessRec(data, seed).problems[0] : null;
    if (frozen) { const fp = problemOf(X, frozen) || {}; variant = { problem: frozen, pattern: ranked.find(p => (fp.patterns || []).includes(p)) || (fp.patterns || [])[0] || null }; }
    for (const pat of frozen ? [] : ranked) {
      const cands = core.filter(id => !seen.has(id) && (problemOf(X, id).patterns || []).includes(pat)).concat(extras.filter(id => !seen.has(id) && (problemOf(X, id).patterns || []).includes(pat)));
      if (cands.length) { variant = { problem: rnd.shuffle(cands)[0], pattern: pat }; break; }
    }
    const top = DSA.metrics && DSA.metrics.pure && DSA.metrics.pure.pareto ? DSA.metrics.pure.pareto(data, C).rows[0] : null;
    const tracing = (C && C.drills && Array.isArray(C.drills.tracing)) ? C.drills.tracing : [];
    const drill = top ? tracing.find(t => t.defect === top.id) || null : null;
    return { due, fit, backlog, capacity, room, doneToday, variant, drill, defect: top ? top.id : null, missedPatterns: ranked };
  };
  /**
   * The review block on `date` within `budget` minutes: due cards first (about 30 s each), then
   * due idea retries (about 3 minutes each, at least two when due). Leftovers wait.
   */
  P.reviewBlock = function (data, date, budget = 10) {
    const S = DSA.sched;
    const cards = S && S.pure ? S.pure.dueCards(data, date).filter(id => !S.cardText || S.cardText(id, data)) : [];
    const idea = S && S.pure ? S.pure.dueIdea(data, date) : [];
    // cards come first, but up to two idea retries keep their place (never all of the budget)
    const reserve = Math.min(3 * Math.min(idea.length, 2), Math.max(0, budget - (cards.length ? 2 : 0)));
    const cardFit = Math.min(cards.length, Math.floor(Math.max(0, budget - reserve) / 0.5));
    const left = budget - cardFit * 0.5;
    const ideaFit = Math.min(idea.length, Math.floor(left / 3));
    return { cards: cards.slice(0, cardFit), cardsLeft: cards.length - cardFit, cardsDue: cards.length, idea: idea.slice(0, ideaFit), ideaLeft: idea.length - ideaFit, ideaDue: idea.length, minutes: Math.round(cardFit * 0.5 + ideaFit * 3) };
  };
  /**
   * The timed problem of a placement check (M1–M9): frozen once the check starts; else a seeded
   * choice of an unseen, not-hard problem of the module that no session uses, then any of them.
   * Attempts made in the check itself do not count as "seen" for this choice.
   */
  P.choosePlacement = function (data, C, mid) {
    const X = index(C), id = "pl-" + mid, r = sessRec(data, id);
    if (r && Array.isArray(r.problems) && r.problems[0]) return r.problems[0];
    const seen = seenProblems(data, id);
    const ids = Object.keys((C && C.problems) || {}).filter(pid => C.problems[pid].module === mid && !X.reserved.has(pid) && C.problems[pid].ready !== false).sort();
    const easy = ids.filter(pid => C.problems[pid].difficulty !== "Hard");
    const rnd = U.rng(id);
    for (const list of [easy.filter(pid => !X.used.has(pid) && !seen.has(pid)), easy.filter(pid => !seen.has(pid)), easy, ids]) if (list.length) return rnd.shuffle(list)[0];
    return null;
  };
  /** The problems of a weekly, interview or maintenance session: frozen ones first, else a fresh seeded choice. */
  P.choose = function (data, C, plan, id) {
    const pid = parseId(id);
    const r = sessRec(data, pid.id);
    const it = plan && (plan.byId.get(pid.id) || P.sessionInfo(plan, pid.id));
    const type = (r && r.type) || (pid.id === "m28-cp" ? "mock" : it && it.sub) || (pid.kind === "maintenance" ? "fresh" : "mixed");
    const frozen = r && Array.isArray(r.problems) && r.problems.length ? r.problems : null;
    let out;
    if (type === "mock") out = P.chooseMock(data, C, pid.id);
    else if (type === "oa") out = P.chooseOA(data, C, pid.id, { format: (r && r.format) || (it && it.format) });
    else if (type === "fresh") out = P.chooseFresh(data, C, pid.id);
    else if (type === "revision") out = { problems: [] };
    else out = P.chooseMixed(data, C, pid.id);
    if (frozen) out = Object.assign({}, out, { problems: frozen.slice(), warmup: r.warmup || out.warmup || null, frozen: true, note: null });
    return Object.assign({ type }, out);
  };

  // ================================================================ session info for any id
  /**
   * sessionInfo(plan, id) → { id, kind, type, sub, title, minutes, date, week, done, status, module,
   * phase, outline } for module, weekly, repair, interview, maintenance, placement and catch-up ids
   * (also outside the projected horizon), or null.
   */
  P.sessionInfo = function (plan, raw) {
    const X = index(plan.ctx.C), data = plan.ctx.data;
    const pid = parseId(raw);
    const it = plan.byId.get(pid.id);
    const outline = X.byId.get(pid.id) || null;
    const r = sessRec(data, pid.id);
    if (it) return Object.assign({}, it, { outline, rec: r });
    if (outline) { const q = moduleItem(plan.ctx, outline); return Object.assign(q, { outline, rec: r, status: q.done ? "done" : "unscheduled" }); }
    if (!pid.kind) return null;
    const base = { id: pid.id, kind: pid.kind, type: pid.kind, rec: r, done: !!(r && r.status === "done"), status: r && r.status === "done" ? "done" : "unscheduled", week: pid.week || null, outline: null };
    if (pid.kind === "placement") {
      const m = X.mods.get(pid.module);
      if (!m || m.num > 9) return null;
      const pl = (data.placement || {})[pid.module];
      return Object.assign(base, { type: "placement", module: pid.module, moduleNum: m.num, phase: m.phase, title: `Placement check: M${m.num} ${m.title}`, minutes: KIND_MIN.placement, done: !!(pl && pl.at), passed: pl && pl.at ? !!pl.passed : null });
    }
    if (pid.kind === "catchup") return Object.assign(base, { type: "catchup", date: pid.date, title: "Catch-up review", minutes: KIND_MIN.catchup });
    const t = (r && r.type) || (pid.kind === "weekly" ? "mixed" : pid.kind === "interview" ? "mock" : null);
    const date = pid.week ? U.addDays(plan.week1, 7 * (pid.week - 1) + DAY_KEYS.indexOf(plan.settings.weeklyDay)) : null;
    if (pid.kind === "weekly") return Object.assign(base, { sub: t, title: weeklyTitle(t, pid.week), minutes: TYPE_MIN[t] || 60, date });
    if (pid.kind === "repair") return Object.assign(base, { title: `Retry and repair, week ${pid.week}`, minutes: 60, date });
    if (pid.kind === "interview") return Object.assign(base, { sub: t, title: interviewTitle(t), minutes: TYPE_MIN[t] || 60 });
    if (pid.kind === "maintenance") return Object.assign(base, { sub: "fresh", title: "Maintenance: fresh problems for your weakest patterns", minutes: KIND_MIN.maintenance });
    return null;
  };

  // ================================================================ store-bound API
  let cache = null, version = 0;
  if (DSA.store && DSA.store.on) DSA.store.on("change", () => { version++; cache = null; });
  /** build({ date }) → the plan for the current state (cached until the next store change). */
  function build(opts = {}) {
    const today = opts.date || U.todayISO();
    const data = DSA.store.data;
    if (!opts.noCache && cache && cache.version === version && cache.today === today && cache.data === data && cache.C === DSA.C && !opts.horizon) return cache.plan;
    const plan = P.build(data, DSA.C, today, opts);
    if (!opts.horizon) cache = { version, today, data, C: DSA.C, plan };
    return plan;
  }
  /** A plan for other settings (the pace switcher's previews); not cached. */
  function preview(over) {
    const data = Object.assign({}, DSA.store.data, { settings: Object.assign({}, DSA.store.data.settings, over) });
    return P.build(data, DSA.C, U.todayISO());
  }
  const nowISO = () => new Date().toISOString();
  /** Freezes what a session needs to stay the same once begun: its type, problems, warm-up and format. */
  function freeze(d, id, plan) {
    const info = P.sessionInfo(plan, id);
    const r = d.sessions[id];
    if (!info || !r) return;
    const has = Array.isArray(r.problems) && r.problems.length > 0;
    if (info.kind === "placement" && !has) { const p = P.choosePlacement(d, DSA.C, info.module); if (p) r.problems = [p]; }
    else if (info.kind === "repair" && !has) { const rp = P.repair(d, DSA.C, U.todayISO(), info.minutes || 60, id); if (rp.variant) r.problems = [rp.variant.problem]; }
    else if (info.kind === "weekly" || info.kind === "interview" || info.kind === "maintenance" || id === "m28-cp") {
      if (!r.type) r.type = id === "m28-cp" ? "mock" : info.sub || (info.kind === "maintenance" ? "fresh" : "mixed");
      if (!has) {
        const ch = P.choose(d, DSA.C, plan, id);
        if (ch.problems && ch.problems.length) r.problems = ch.problems.slice();
        if (ch.warmup) r.warmup = ch.warmup;
        if (ch.format) r.format = ch.format;
      }
    }
  }
  /** The record of a session, begun if it was not: status "partial", startedAt, the frozen choices. */
  function touch(d, id, plan) {
    const r = (d.sessions[id] = Object.assign({}, d.sessions[id]));
    if (!r.status || r.status === "rest") r.status = "partial";
    if (!r.startedAt) r.startedAt = nowISO();
    freeze(d, id, plan);
    return r;
  }
  /** Starts a session: status "partial", the start time (again on a new day), and its frozen choices. */
  function startSession(rawId) {
    const id = parseId(rawId).id;
    const plan = build();
    return DSA.store.update(d => {
      const had = d.sessions[id] && d.sessions[id].startedAt;
      const r = touch(d, id, plan);
      if (r.status === "partial" && had && recDate({ finishedAt: had }) !== U.todayISO()) r.startedAt = nowISO();
      return Object.assign({}, r);
    }, { reason: "session" });
  }
  /** Adds focused minutes from the focus timer to a session and to today's log. */
  function logMinutes(rawId, minutes) {
    const id = parseId(rawId).id, m = Math.max(0, Math.round(+minutes || 0));
    if (!m) return 0;
    const plan = build();
    DSA.store.update(d => {
      const r = touch(d, id, plan);
      r.minutes = (+r.minutes || 0) + m;
      const t = U.todayISO(), day = (d.daily[t] = Object.assign({ minutes: 0, note: "" }, d.daily[t]));
      day.minutes = (+day.minutes || 0) + m;
    }, { reason: "minutes" });
    return m;
  }
  /** Saves the result of the inline statement-to-pattern drill of a session. */
  function saveDrill(rawId, result) {
    const id = parseId(rawId).id, plan = build();
    DSA.store.update(d => { const r = touch(d, id, plan); r.drill = { right: Math.max(0, result.right | 0), total: Math.max(0, result.total | 0) }; }, { reason: "drill" });
  }
  /** Ticks or unticks a step of a session's checklist. */
  function setStep(rawId, key, on) {
    const id = parseId(rawId).id;
    const plan = build();
    DSA.store.update(d => {
      const r = touch(d, id, plan);
      r.steps = Object.assign({}, r.steps);
      if (on) r.steps[key] = true; else delete r.steps[key];
    }, { reason: "session-step" });
  }
  /**
   * Finishes a session: { minutes, passed, extra } → status "done", the minutes (today's log gets
   * the difference from what the focus timer already logged), finishedAt and the local date.
   * Returns { item, next, moduleDone, phaseDone }.
   */
  function finishSession(rawId, o = {}) {
    const id = parseId(rawId).id;
    const before = build();
    const info = P.sessionInfo(before, id);
    const today = U.todayISO();
    const modBefore = info && info.module ? P.moduleProgress(DSA.store.data, DSA.C).find(m => m.id === info.module) : null;
    const wasComplete = !!(modBefore && modBefore.total && modBefore.done === modBefore.total);
    const phaseBefore = info && info.phase != null ? P.phaseComplete(DSA.store.data, DSA.C, info.phase) : false;
    DSA.store.update(d => {
      const wasDone = !!(d.sessions[id] && d.sessions[id].status === "done");
      const r = touch(d, id, before);
      const had = +r.minutes || 0, total = Math.max(0, Math.round(o.minutes != null ? +o.minutes : had));
      // "Update the log" on a done session keeps its date: only the minutes change, on that day
      const on = wasDone && U.isISODate(r.date) ? r.date : today;
      r.status = "done";
      r.minutes = total;
      if (!wasDone || !r.finishedAt) r.finishedAt = nowISO();
      r.date = on;
      if (o.passed != null) r.passed = !!o.passed;
      if (o.extra) Object.assign(r, o.extra);
      const day = (d.daily[on] = Object.assign({ minutes: 0, note: "" }, d.daily[on]));
      day.minutes = Math.max(0, (+day.minutes || 0) + (total - had));
    }, { reason: "session-finish", now: true });
    const after = build({ noCache: true });
    const X = index(DSA.C);
    let moduleDone = null, phaseDone = null;
    if (info && info.module && (info.type === "module" || info.type === "placement")) {
      const mp = P.moduleProgress(DSA.store.data, DSA.C).find(m => m.id === info.module);
      if (!wasComplete && mp && mp.total && mp.done === mp.total) moduleDone = X.mods.get(info.module) || null;
    }
    if (info && info.phase != null && !phaseBefore && P.phaseComplete(DSA.store.data, DSA.C, info.phase)) phaseDone = (X.phases || []).find(p => p.id === info.phase) || { id: info.phase };
    return { item: after.byId.get(id) || info, next: P.next(after), moduleDone, phaseDone };
  }
  /** Marks days as rest (the Welcome-back card): daily[d].rest, and the weekly sessions on those days. */
  function markRest(dates) {
    const plan = build();
    DSA.store.update(d => {
      for (const date of dates || []) {
        if (!U.isISODate(date)) continue;
        d.daily[date] = Object.assign({ minutes: 0, note: "" }, d.daily[date], { rest: true });
        for (const it of plan.items) if (it.date === date && !it.done && it.type !== "module" && it.type !== "placement") d.sessions[it.id] = Object.assign({}, d.sessions[it.id], { status: "rest" });
      }
    }, { reason: "rest" });
  }
  /** "Continue" on the Welcome-back card: hides it for today. */
  function acknowledge() { const t = U.todayISO(); DSA.store.update(d => { d.daily[t] = Object.assign({ minutes: 0, note: "" }, d.daily[t], { back: true }); }, { reason: "welcome-back" }); }

  Object.assign(PL, {
    ROTATION, IV_ROTATION, NEED, TYPE_LABEL, OA_FORMATS, MOCK_FORMAT, INDEPENDENT,
    parseId, kindOf, index, settingsOf, paceDays, shape, recDate, coveredPatterns: () => coveredPatterns(DSA.store.data, DSA.C), activeDays: () => activeDays(DSA.store.data),
    build, preview,
    projected: opts => P.projected(build(), Object.assign({ from: null }, opts)),
    next: () => P.next(build()),
    today: () => P.today(build()),
    week: n => P.week(build(), n),
    weekOf: date => P.weekOf(build(), date || U.todayISO()),
    missedDays: () => P.missedDays(build()),
    dayStatus: date => P.dayStatus(build(), date),
    session: id => P.sessionInfo(build(), id),
    choose: id => P.choose(DSA.store.data, DSA.C, build(), id),
    repair: (date, minutes, seed) => P.repair(DSA.store.data, DSA.C, date || U.todayISO(), minutes, seed),
    reviewBlock: (date, budget) => P.reviewBlock(DSA.store.data, date || U.todayISO(), budget),
    milestones: () => P.milestones(build()),
    moduleProgress: () => P.moduleProgress(DSA.store.data, DSA.C),
    phaseComplete: phase => P.phaseComplete(DSA.store.data, DSA.C, phase),
    startSession, finishSession, logMinutes, setStep, saveDrill, markRest, acknowledge
  });
  Object.assign(P, { index, parseId, settingsOf, paceDays, shape, coveredPatterns, seenProblems, activeDays, recDate, isCovered: (C, covered, p) => isCovered(index(C), covered, p), problemOf: (C, pid) => problemOf(index(C), pid) });
})();
