/* SD.plan: the session queue, pace, projected dates, streak and "Welcome back" (ARCHITECTURE §5).
   The calculations are pure functions in SD.plan.pure that take { course, data, today } (Node unit tests use
   them directly); the SD.plan.* wrappers read SD.C and SD.store.data and memoise on SD.store.rev. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const DEFAULT_PACES = {
    light: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 0, sat: 1, sun: 1 },
    standard: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 },
    intensive: { mon: 2, tue: 2, wed: 2, thu: 2, fri: 2, sat: 2, sun: 2 },
  };
  const PACE_LABEL = { light: 'Light', standard: 'Standard', intensive: 'Intensive', custom: 'Custom' };
  const ACTIVE_MINUTES = 15;
  const MAX_LOOKBACK = 60;

  // ------------------------------------------------------------------ pure helpers
  const isHandled = (st) => st === 'done' || st === 'skipped';
  const statusOf = (data, sid) => { const r = data.sessions && data.sessions[sid]; return r && r.status ? r.status : 'todo'; };
  const finishedDay = (r) => (r && r.finishedAt ? U.iso(r.finishedAt) : null);

  /** Sessions per weekday for the chosen pace. */
  function paceTable(course, settings) {
    if (settings.pace === 'custom') return settings.custom || DEFAULT_PACES.standard;
    return (course.paces && course.paces[settings.pace]) || DEFAULT_PACES[settings.pace] || DEFAULT_PACES.standard;
  }
  function capacityFn(course, settings) {
    const rest = new Set(settings.restDays || []);
    const t = paceTable(course, settings);
    return (date) => (rest.has(date) ? 0 : Math.max(0, Math.round(Number(t[U.weekdayKey(date)]) || 0)));
  }
  const weekTotal = (course, settings) => { const t = paceTable(course, settings); return WD.reduce((n, k) => n + Math.max(0, Math.round(Number(t[k]) || 0)), 0); };
  /** Session ids in the chosen order (unknown ids dropped). */
  function queue(course, settings) {
    const all = (course.sessions || []).map((s) => s.id);
    const ids = (course.orders && (course.orders[settings.order] || course.orders.standard)) || all;
    if (!all.length) return ids.slice();
    const known = new Set(all);
    const out = ids.filter((id) => known.has(id));
    // Sessions missing from the order go last, so nothing disappears from the plan.
    for (const id of all) if (!out.includes(id)) out.push(id);
    return out;
  }

  /** Projected layout: done and skipped sessions keep their finish dates; unfinished ones are placed from today
      (or the start date) at the pace, after the sessions already finished today.
      → { items: [{ sid, date, status, projected }], bySid, byDate, start, finish, remaining, weekly, queue } */
  function layout({ course, data, today }) {
    const settings = data.settings;
    const q = queue(course, settings);
    const cap = capacityFn(course, settings);
    const weekly = weekTotal(course, settings);
    const startDate = data.profile && U.isDateStr(data.profile.startDate) ? data.profile.startDate : today;
    const start = startDate > today ? startDate : today;
    let usedToday = 0;
    for (const sid of q) {
      const r = data.sessions[sid];
      if (r && isHandled(r.status) && finishedDay(r) === today) usedToday++;
    }
    const items = [];
    const bySid = {};
    const byDate = {};
    let d = start;
    let used = start === today ? usedToday : 0;
    let guard = 0;
    let lastDone = null;
    for (const sid of q) {
      const st = statusOf(data, sid);
      let it;
      if (isHandled(st)) {
        const fd = finishedDay(data.sessions[sid]);
        it = { sid, date: fd, status: st, projected: false };
        if (fd && (!lastDone || fd > lastDone)) lastDone = fd;
      } else if (weekly <= 0) {
        it = { sid, date: null, status: st, projected: true };
      } else {
        while (cap(d) - used <= 0 && guard < 20000) { d = U.addDays(d, 1); used = 0; guard++; }
        it = { sid, date: d, status: st, projected: true };
        used++;
      }
      items.push(it);
      bySid[sid] = it;
      if (it.date) (byDate[it.date] = byDate[it.date] || []).push(sid);
    }
    const open = items.filter((i) => i.projected);
    const finish = open.length ? open[open.length - 1].date : lastDone;
    return { items, bySid, byDate, start, finish, remaining: open.length, weekly, queue: q, complete: items.length > 0 && !open.length };
  }

  /** The first day a planned day can count as missed: the start date, or the day the progress was created
      when that is later (a start date set in the past does not create missed days). */
  function missFrom(data, today) {
    const start = data.profile && U.isDateStr(data.profile.startDate) ? data.profile.startDate : today;
    const created = data.createdAt ? U.iso(data.createdAt) : null;
    return created && created > start ? created : start;
  }

  /** Dates with a finished session or at least 15 logged minutes. */
  function activeDays(data) {
    const s = new Set();
    for (const r of Object.values(data.sessions || {})) if (r && r.status === 'done' && r.finishedAt) s.add(U.iso(r.finishedAt));
    for (const k of Object.keys(data.daily || {})) if ((data.daily[k] && data.daily[k].minutes || 0) >= ACTIVE_MINUTES) s.add(k);
    return s;
  }

  /** Streak with "never miss twice": active days add one; a missed planned day is flagged; a second
      consecutive missed planned day resets the streak; rest days and days without planned sessions never break it. */
  function streak({ course, data, today }) {
    const act = activeDays(data);
    const cap = capacityFn(course, data.settings);
    const startDate = missFrom(data, today);
    let first = startDate;
    for (const d of act) if (d < first) first = d;
    const res = { current: 0, best: 0, lastDay: null, missedOnce: false, missedDay: null };
    if (first > today) return res;
    if (U.diffDays(today, first) > 3650) first = U.addDays(today, -3650);
    for (let d = first; d <= today; d = U.addDays(d, 1)) {
      if (act.has(d)) { res.current++; res.missedOnce = false; res.missedDay = null; res.lastDay = d; }
      else if (d === today || d < startDate || cap(d) === 0) { /* not over yet, not planned, or rest */ }
      else if (res.missedOnce) { res.current = 0; res.missedOnce = false; res.missedDay = null; }
      else { res.missedOnce = true; res.missedDay = d; }
      if (res.current > res.best) res.best = res.current;
    }
    return res;
  }

  /** The run of planned days before today without activity (newest last), for the "Welcome back" card. */
  function missedRun({ course, data, today }) {
    const startDate = missFrom(data, today);
    if (!U.isDateStr(startDate) || startDate >= today) return [];
    const act = activeDays(data);
    const cap = capacityFn(course, data.settings);
    const out = [];
    for (let i = 1; i <= MAX_LOOKBACK; i++) {
      const d = U.addDays(today, -i);
      if (d < startDate || act.has(d)) break;
      if (cap(d) > 0) out.unshift(d);
    }
    return out;
  }

  /** Day number since the start date, course week (Monday-based) and the ISO week. */
  function weekInfo({ data, today }) {
    const start = data.profile && U.isDateStr(data.profile.startDate) ? data.profile.startDate : today;
    const day = U.diffDays(today, start) + 1;
    const week = Math.floor(U.diffDays(U.weekStart(today), U.weekStart(start)) / 7) + 1;
    const ws = U.weekStart(today);
    return { day, week, weekStart: ws, weekEnd: U.addDays(ws, 6), iso: U.isoWeek(today), started: day >= 1 };
  }
  const weekOf = (date, startDate) => Math.floor(U.diffDays(U.weekStart(date), U.weekStart(startDate)) / 7) + 1;

  /** Phase completion: a phase is complete when its checkpoint session is done. */
  function phases({ course, data }) {
    return (course.phases || []).map((p) => {
      const ids = p.sessions || [];
      const done = ids.filter((sid) => isHandled(statusOf(data, sid))).length;
      const cp = (course.sessions || []).find((s) => s.kind === 'checkpoint' && (s.items || []).includes(p.checkpoint)) ||
        (course.sessions || []).find((s) => s.kind === 'checkpoint' && s.phase === p.num);
      const complete = cp ? statusOf(data, cp.id) === 'done' : ids.length > 0 && done === ids.length;
      return { id: p.id, num: p.num, title: p.title, focus: p.focus, done, total: ids.length, complete, checkpointSession: cp ? cp.id : null };
    });
  }

  /** Mixed questions from the quizzes of the given modules, interleaved across modules, seeded. */
  function selectMixed(course, moduleIds, seed, n) {
    const rand = U.rng(seed);
    const groups = [];
    for (const id of moduleIds) {
      const m = (course.modules || []).find((x) => x.id === id);
      const qs = (m && m.quiz) || [];
      if (qs.length) groups.push(U.shuffle(qs.map((q) => Object.assign({}, q, { _ref: `${m.id}-quiz/${q.id}`, _module: m.id })), rand));
    }
    const order = U.shuffle(groups, rand);
    const out = [];
    for (let round = 0; out.length < n && order.some((g) => g.length > round); round++) {
      for (const g of order) { if (g[round] && out.length < n) out.push(g[round]); }
    }
    return out;
  }
  /** Modules with any session started or finished, or a lesson marked complete. */
  function startedModules({ course, data }) {
    const set = new Set();
    for (const s of course.sessions || []) if (statusOf(data, s.id) !== 'todo') set.add(s.module);
    for (const m of course.modules || []) for (const l of m.lessons || []) if (data.lessons[l] && data.lessons[l].done) set.add(m.id);
    return (course.modules || []).map((m) => m.id).filter((id) => set.has(id));
  }

  // ------------------------------------------------------------------ calendar (.ics)
  const ymd = (d) => d.replace(/-/g, '');
  const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function fold(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const parts = [];
    let cur = '';
    let bytes = 0;
    let limit = 75;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (bytes + b > limit) { parts.push(cur); cur = ''; bytes = 0; limit = 74; }
      cur += ch;
      bytes += b;
    }
    parts.push(cur);
    return parts.join('\r\n ');
  }
  /** iCalendar text with one all-day event per projected (unfinished) session. */
  function ics({ course, data, today, now }) {
    const L = layout({ course, data, today });
    const stamp = new Date(now || Date.now()).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const byId = new Map((course.sessions || []).map((s) => [s.id, s]));
    const mods = new Map((course.modules || []).map((m) => [m.id, m]));
    const KIND = { lesson: 'Lesson', walkthrough: 'Design walkthrough', mc: 'Machine coding', lab: 'Lab', review: 'Review', checkpoint: 'Checkpoint' };
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//System Design Blueprint//Projected plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:System Design Blueprint'];
    for (const it of L.items) {
      if (!it.projected || !it.date) continue;
      const s = byId.get(it.sid) || { id: it.sid, num: '', title: it.sid, minutes: 60 };
      const m = mods.get(s.module);
      lines.push('BEGIN:VEVENT', `UID:${s.id}.plan@system-design-course.sangam.example`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${ymd(it.date)}`, `DTEND;VALUE=DATE:${ymd(U.addDays(it.date, 1))}`,
        `SUMMARY:${icsEsc(`Session ${s.num}: ${s.title}`)}`,
        `DESCRIPTION:${icsEsc(`${KIND[s.kind] || 'Session'}${m ? ` in module ${m.num} (${m.title})` : ''}, about ${s.minutes || 60} minutes. Projected date: it moves if your pace changes.`)}`,
        'TRANSP:TRANSPARENT', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  // ------------------------------------------------------------------ wrappers on SD.C and SD.store
  let memo = { key: null, L: null };
  const C = () => SD.C || {};
  const D = () => SD.store.data;
  const ctx = () => ({ course: C(), data: D(), today: U.todayISO() });
  function L() {
    const c = ctx();
    const key = `${SD.store.rev}|${c.today}`;
    if (memo.key !== key) memo = { key, L: layout(c) };
    return memo.L;
  }
  const sessionById = (sid) => (C().sessions || []).find((s) => s.id === sid) || null;
  const nowISO = () => new Date(U.now()).toISOString();

  function todayInfo() {
    const c = ctx();
    const lay = L();
    const cap = capacityFn(c.course, c.data.settings)(c.today);
    const due = (lay.byDate[c.today] || []).filter((sid) => lay.bySid[sid].projected);
    const doneToday = lay.queue.filter((sid) => isHandled(statusOf(c.data, sid)) && finishedDay(c.data.sessions[sid]) === c.today);
    const nextItem = lay.items.find((i) => i.projected);
    return {
      date: c.today, capacity: cap, rest: cap === 0, due, doneToday, next: nextItem ? nextItem.sid : null,
      nextDate: nextItem ? nextItem.date : null, complete: lay.complete, beforeStart: c.data.profile.startDate > c.today,
    };
  }

  function recomputeStreak(d) {
    d.streak = Object.assign({}, streak({ course: C(), data: d, today: U.todayISO() }));
    delete d.streak.missedDay;
  }

  const plan = {
    PACE_LABEL, DEFAULT_PACES,
    ready: () => !!(SD.C && SD.store && SD.store.data),
    queue: () => L().queue,
    projected: () => L(),
    today: todayInfo,
    session: sessionById,
    status: (sid) => statusOf(D(), sid),
    dateOf: (sid) => { const it = L().bySid[sid]; return it ? it.date : null; },
    nextSession() { const it = L().items.find((i) => i.projected); return it ? sessionById(it.sid) : null; },
    /** The module of the next unfinished session (or the last module when the course is complete). */
    currentModule() {
      const n = plan.nextSession();
      if (n) return n.module;
      const mods = C().modules || [];
      return mods.length ? mods[mods.length - 1].id : null;
    },
    currentPhase() {
      const n = plan.nextSession();
      const ph = C().phases || [];
      return (n && ph.find((p) => p.num === n.phase)) || ph[ph.length - 1] || null;
    },
    capacity: (date) => capacityFn(C(), D().settings)(date),
    weekTotal: (settings) => weekTotal(C(), settings || D().settings),
    paceTable: (settings) => paceTable(C(), settings || D().settings),
    paceLabel: (p) => PACE_LABEL[p || D().settings.pace] || 'Standard',
    weekInfo: () => weekInfo(ctx()),
    weekOf: (date) => weekOf(date, D().profile.startDate || U.todayISO()),
    phases: () => phases(ctx()),
    streak: () => streak(ctx()),
    activeDays: () => activeDays(D()),
    startedModules: () => startedModules(ctx()),

    /** { missed: [dates], next } when planned days were missed since the last activity, else null. */
    welcomeBack() {
      const c = ctx();
      if (!c.data.profile.onboarded || L().complete) return null;
      if (c.data.ui && c.data.ui.welcomeSeen === c.today) return null;
      const missed = missedRun(c);
      return missed.length ? { missed, next: plan.nextSession() } : null;
    },
    dismissWelcome() { SD.store.update((d) => { d.ui.welcomeSeen = U.todayISO(); }); },
    /** Marks dates as rest days (used by "Welcome back"). */
    markRest(dates) {
      SD.store.update((d) => {
        d.settings.restDays = U.uniq((d.settings.restDays || []).concat(dates || [])).filter(U.isDateStr).sort();
        d.ui.welcomeSeen = U.todayISO();
        recomputeStreak(d);
      }, { settings: 'restDays' });
    },

    /** Ticks or clears a session step; the session becomes "partial" once started. */
    setStep(sid, key, on) {
      SD.store.update((d) => {
        const r = d.sessions[sid] || (d.sessions[sid] = {});
        r.steps = r.steps || {};
        if (on) r.steps[key] = 1; else delete r.steps[key];
        if (!r.status) { r.status = 'partial'; r.startedAt = r.startedAt || nowISO(); }
      }, { session: sid });
    },
    /** Logs minutes (focus timer, "finish later") to a session (or only to today when sid is null). */
    logMinutes(sid, minutes) {
      const m = Math.max(0, Math.round(Number(minutes) || 0));
      if (!m) return;
      const today = U.todayISO();
      SD.store.update((d) => {
        if (sid) {
          const r = d.sessions[sid] || (d.sessions[sid] = {});
          if (!r.status) r.status = 'partial';
          r.startedAt = r.startedAt || nowISO();
          r.minutes = (r.minutes || 0) + m;
        }
        const day = d.daily[today] || (d.daily[today] = { minutes: 0 });
        day.minutes = (day.minutes || 0) + m;
        recomputeStreak(d);
      }, { minutes: m, session: sid });
    },
    /** Finishes a session with its total minutes. → { session, phaseCompleted, courseCompleted } */
    finish(sid, minutes) {
      const s = sessionById(sid);
      if (!s) return null;
      const before = phases(ctx());
      const today = U.todayISO();
      SD.store.update((d) => {
        const r = d.sessions[sid] || (d.sessions[sid] = {});
        const prev = r.minutes || 0;
        const m = Math.max(0, Math.round(minutes == null ? s.minutes || 60 : Number(minutes) || 0));
        r.status = 'done';
        r.minutes = m;
        r.finishedAt = nowISO();
        r.startedAt = r.startedAt || r.finishedAt;
        const day = d.daily[today] || (d.daily[today] = { minutes: 0 });
        day.minutes = Math.max(0, (day.minutes || 0) + (m - prev));
        recomputeStreak(d);
      }, { session: sid, finished: true });
      const after = phases(ctx());
      const ph = after.find((p, i) => p.complete && !before[i].complete) || null;
      return { session: s, phaseCompleted: ph, courseCompleted: L().complete };
    },
    /** Marks a session as skipped (it counts as handled in the queue). */
    skip(sid) {
      SD.store.update((d) => {
        const r = d.sessions[sid] || (d.sessions[sid] = {});
        r.status = 'skipped';
        r.finishedAt = nowISO();
      }, { session: sid });
    },
    /** Puts a done or skipped session back into the queue (minutes and ticked steps are kept). */
    reopen(sid) {
      SD.store.update((d) => {
        const r = d.sessions[sid];
        if (!r) return;
        if ((r.minutes || 0) > 0 || (r.steps && Object.keys(r.steps).length)) { r.status = 'partial'; delete r.finishedAt; }
        else delete d.sessions[sid];
        recomputeStreak(d);
      }, { session: sid });
    },
    /** Marks a lesson complete (adds its flashcards to the deck) or not complete. */
    completeLesson(lessonId, on) {
      const done = on !== false;
      SD.store.update((d) => {
        const r = d.lessons[lessonId] || (d.lessons[lessonId] = {});
        if (done) { r.done = 1; r.doneAt = r.doneAt || nowISO(); }
        else { delete r.done; delete r.doneAt; }
      }, { lesson: lessonId });
      if (done && SD.srs) SD.srs.addLesson(lessonId);
    },
    isLessonDone: (lessonId) => !!(D().lessons[lessonId] && D().lessons[lessonId].done),
    refreshStreak() { SD.store.update((d) => recomputeStreak(d)); },

    /** The placement check of a module (the welcome page and the module page share it): up to 8 auto-checked
        questions from the module quiz and its lessons' quick questions, seeded per module and day. */
    placementQuestions(m) {
      if (!m) return [];
      const AUTO = new Set(['single', 'multi', 'order', 'match', 'text', 'number', 'estimate']);
      const lessons = (SD.C && SD.C.lessons) || {};
      const rand = U.rng(`place-${m.id}-${U.todayISO()}`);
      const fromQuiz = U.shuffle((m.quiz || []).filter((q) => q && AUTO.has(q.type)), rand).map((q) => Object.assign({}, q, { _ref: `${m.id}-quiz/${q.id}` }));
      const fromLessons = [];
      for (const id of m.lessons || []) {
        for (const q of (lessons[id] && lessons[id].quick) || []) if (q && AUTO.has(q.type)) fromLessons.push(Object.assign({}, q, { id: `${id}-${q.id}`, _ref: `${id}-quick/${q.id}` }));
      }
      const lessonsPick = U.shuffle(fromLessons, rand).slice(0, Math.min(3, fromLessons.length));
      const out = fromQuiz.slice(0, 8 - lessonsPick.length).concat(lessonsPick);
      if (out.length < 8) out.push(...U.shuffle(fromLessons.filter((q) => !lessonsPick.includes(q)), rand).slice(0, 8 - out.length));
      return U.shuffle(out, rand).slice(0, 8);
    },
    /** Records a placement result { score, total }: placement[moduleId] = { at, score, total, passed }, and a pass
        (80% or more) marks every lesson of the module as tested out (lessons[id].testedOut = today). Nothing is
        locked or skipped here (the learner can still skip the lesson sessions). → the stored record */
    recordPlacement(moduleId, r) {
      const m = ((SD.C && SD.C.modules) || []).find((x) => x.id === moduleId) || null;
      const score = Number(r && r.score) || 0;
      const total = Number(r && r.total) || 0;
      const rec = { at: nowISO(), score, total, passed: total > 0 && score / total >= 0.8 };
      SD.store.update((d) => {
        d.placement[moduleId] = rec;
        if (rec.passed && m) for (const id of m.lessons || []) { const x = d.lessons[id] || (d.lessons[id] = {}); x.testedOut = U.todayISO(); }
      }, { placement: moduleId });
      return rec;
    },

    /** This week's mixed quiz: 10 questions seeded by the ISO week from modules already started. */
    weeklyQuiz(date, n) {
      const c = ctx();
      const day = date || c.today;
      const w = U.isoWeek(day);
      let mods = startedModules(c);
      if (!mods.length && plan.currentModule()) mods = [plan.currentModule()];
      const id = `weekly-${w.year}-w${String(w.week).padStart(2, '0')}`;
      return { id, title: `Weekly mixed quiz, week ${w.week} of ${w.year}`, modules: mods, questions: selectMixed(c.course, mods, id, n || 10) };
    },
    /** A short mixed quiz for the 15-minute catch-up review. */
    catchupQuiz(date, n) {
      const c = ctx();
      let mods = startedModules(c);
      if (!mods.length && plan.currentModule()) mods = [plan.currentModule()];
      const id = `catchup-${date || c.today}`;
      return { id, title: 'Catch-up quiz', modules: mods, questions: selectMixed(c.course, mods, id, n || 5) };
    },
    ics: () => ics(Object.assign(ctx(), { now: U.now() })),

    pure: { layout, missFrom, paceTable, capacityFn, weekTotal, queue, activeDays, streak, missedRun, weekInfo, weekOf, phases, selectMixed, startedModules, ics, fold, statusOf, isHandled },
  };
  SD.plan = plan;
})(typeof window !== 'undefined' ? window : globalThis);
