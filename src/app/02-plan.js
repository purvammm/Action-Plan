/* Plan engine (B3). The plan is an ordered queue of sessions (App.C.sessions). Calendar dates are
 * projections from the pace, recalculated on every call, so a missed day never breaks the plan:
 * the next unfinished session is always "next".
 * Pace: App.C.paces (light, standard, intensive) or 'custom' (profile.custom = {mon..sun: n}).
 * Rest days: profile.restDays holds day keys (YYYY-MM-DD) or weekday names ('wed'); weekdays with 0 sessions are rest days too.
 * Streak, "never miss twice": a day with any activity counts; one missed planned day keeps the streak,
 * two missed planned days in a row break it; rest days never break it (they are skipped).
 * Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const U = App.util;
  const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const st = () => App.store.state;
  const C = () => App.C || { sessions: [], paces: {}, phases: [], modules: [] };
  const today = () => U.dayKey();
  const dayOf = (iso) => (iso ? U.dayKey(new Date(iso)) : null);

  let cache = { key: null };
  function cacheKey() {
    const s = st();
    const p = s.profile;
    return [App.store.rev, s.updatedAt, today(), p.pace, p.startDate, JSON.stringify(p.custom), (p.restDays || []).length].join('|');
  }
  function memo(name, fn) {
    const k = cacheKey();
    if (cache.key !== k) cache = { key: k };
    if (!(name in cache)) cache[name] = fn();
    return cache[name];
  }

  /** Weekly session counts {mon..sun} for a pace id (default: the learner's pace). */
  function week(pace, custom) {
    const s = st();
    pace = pace || s.profile.pace;
    if (pace === 'custom') {
      const c = custom || s.profile.custom;
      if (c) return Object.fromEntries(DAYS.map((d) => [d, U.clamp(Math.round(Number(c[d]) || 0), 0, 6)]));
      pace = 'standard';
    }
    const p = C().paces[pace] || C().paces.standard;
    return p ? { ...p.week } : { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 };
  }

  function restSet() {
    const r = st().profile.restDays || [];
    return { days: new Set(r.filter((x) => /^\d{4}-/.test(x))), weekdays: new Set(r.filter((x) => DAYS.includes(x))) };
  }

  function capacityWith(dayKey, wk, rest, startDate) {
    if (dayKey < startDate) return 0;
    if (rest.days.has(dayKey)) return 0;
    const wd = U.weekday(dayKey);
    if (rest.weekdays.has(wd)) return 0;
    return wk[wd] || 0;
  }
  /** Sessions planned for a day at the current pace (0 on rest days and before the start date). */
  function capacity(dayKey) {
    return capacityWith(dayKey || today(), week(), restSet(), st().profile.startDate);
  }

  const isDone = (sid) => { const x = st().sessions[sid]; return !!(x && x.status === 'done'); };

  /** Activity per day: sessions finished, minutes and reviews logged. */
  function activity() {
    return memo('activity', () => {
      const s = st();
      const map = {};
      const get = (d) => (map[d] = map[d] || { sessions: new Set(), minutes: 0, reviews: 0 });
      for (const [sid, x] of Object.entries(s.sessions || {})) if (x && x.status === 'done' && x.doneAt) get(dayOf(x.doneAt)).sessions.add(sid);
      for (const [d, e] of Object.entries(s.log || {})) {
        if (!e) continue;
        const a = get(d);
        (e.sessions || []).forEach((sid) => a.sessions.add(sid));
        a.minutes += Number(e.minutes) || 0;
        a.reviews += Number(e.reviews) || 0;
      }
      return map;
    });
  }

  function project(wk, restDaysOverride) {
    const s = st();
    const t = today();
    const start = s.profile.startDate > t ? s.profile.startDate : t;
    const rest = restDaysOverride || restSet();
    const doneToday = Object.values(s.sessions || {}).filter((x) => x && x.status === 'done' && dayOf(x.doneAt) === t).length;
    const out = [];
    let d = start;
    let used = 0;
    let cap = capacityWith(d, wk, rest, s.profile.startDate) - (d === t ? doneToday : 0);
    let guard = 0;
    const anyCapacity = DAYS.some((x) => wk[x] > 0);
    for (const sess of C().sessions) {
      const x = s.sessions[sess.id];
      if (x && x.status === 'done') {
        out.push(entry(sess, dayOf(x.doneAt) || t, 'done'));
        continue;
      }
      if (!anyCapacity) { out.push(entry(sess, null, x && x.status === 'partial' ? 'partial' : 'future')); continue; }
      while (used >= cap && guard < 3000) { d = U.addDays(d, 1); used = 0; cap = capacityWith(d, wk, rest, s.profile.startDate); guard++; }
      used++;
      const status = x && x.status === 'partial' ? 'partial' : d === t ? 'today' : 'future';
      out.push(entry(sess, guard >= 3000 ? null : d, status));
    }
    return out;
  }
  // Each entry is the session (id, n, kind, module, refs, minutes, title) plus session, date and status.
  const entry = (session, date, status) => ({ ...session, session, date, status });

  /** [{...session, session, date, status: done|partial|today|future}] in plan order. */
  function schedule() { return memo('schedule', () => project(week())); }
  /** The first unfinished session (an entry as in schedule()), or null when everything is done. */
  function next() { return schedule().find((e) => e.status !== 'done') || null; }
  /** Entries dated today: the sessions planned for today, including those already finished today. */
  function dueToday() { const t = today(); return schedule().filter((e) => e.date === t); }
  /** Projected finish day: the date of the last session (or when the last one was finished). */
  function finishDate(pace, custom) {
    const list = pace ? project(week(pace, custom)) : schedule();
    if (!list.length) return null;
    if (list.every((e) => e.status === 'done')) return list.map((e) => e.date).sort().pop();
    const last = list[list.length - 1];
    return last.date;
  }

  /** done | partial | missed | rest | today | future | before */
  function dayStatus(dayKey) {
    const s = st();
    const t = today();
    if (dayKey < s.profile.startDate) return 'before';
    if (dayKey === t) return 'today';
    const cap = capacity(dayKey);
    if (dayKey > t) return cap > 0 ? 'future' : 'rest';
    const a = activity()[dayKey];
    const n = a ? a.sessions.size : 0;
    const active = !!a && (n > 0 || a.minutes > 0 || a.reviews > 0);
    if (cap === 0) return active ? 'done' : 'rest';
    if (n >= cap) return 'done';
    if (active) return 'partial';
    // After the whole course is finished nothing is planned any more.
    const all = schedule();
    if (all.length && all.every((e) => e.status === 'done') && dayKey > finishDate()) return 'rest';
    return 'missed';
  }

  /** Everything about one day: {key, status, capacity, planned: entries, done: [sid], minutes, reviews, note}. */
  function day(dayKey) {
    const a = activity()[dayKey];
    const log = st().log[dayKey] || {};
    return {
      key: dayKey, status: dayStatus(dayKey), capacity: capacity(dayKey), isToday: dayKey === today(),
      planned: schedule().filter((e) => e.date === dayKey), done: a ? Array.from(a.sessions) : [],
      minutes: a ? a.minutes : 0, reviews: a ? a.reviews : 0, note: log.note || '',
    };
  }

  /** {current, best, atRisk}: atRisk is true when the last planned day was missed and today has no activity yet. */
  function streak() {
    return memo('streak', () => {
      const s = st();
      const t = today();
      let d = s.profile.startDate;
      let current = 0, best = 0, misses = 0;
      if (d > t) return { current: 0, best: 0, atRisk: false };
      let guard = 0;
      while (d < t && guard++ < 4000) {
        const x = dayStatus(d);
        if (x === 'done' || x === 'partial') { current++; misses = 0; if (current > best) best = current; }
        else if (x === 'missed') { misses++; if (misses >= 2) current = 0; }
        d = U.addDays(d, 1);
      }
      const a = activity()[t];
      const activeToday = !!a && (a.sessions.size > 0 || a.minutes > 0 || a.reviews > 0);
      if (activeToday) { current++; misses = 0; if (current > best) best = current; }
      return { current, best, atRisk: misses === 1 && !activeToday };
    });
  }

  /** Missed planned days since the last active day (oldest first, at most 60), for the Welcome back card. */
  function missedDays() {
    return memo('missed', () => {
      const out = [];
      let d = U.addDays(today(), -1);
      const start = st().profile.startDate;
      for (let i = 0; i < 400 && d >= start; i++) {
        const x = dayStatus(d);
        if (x === 'done' || x === 'partial') break;
        if (x === 'missed') out.push(d);
        d = U.addDays(d, -1);
      }
      return out.reverse().slice(-60);
    });
  }
  /** Mark days as rest days (Welcome back: "mark the missed days as rest"). */
  function markRest(days) {
    const list = (Array.isArray(days) ? days : [days]).filter(Boolean);
    if (!list.length) return;
    App.store.update((s) => { s.profile.restDays = Array.from(new Set([...(s.profile.restDays || []), ...list])).sort(); }, { what: 'plan' });
  }
  function unmarkRest(dayKey) {
    App.store.update((s) => { s.profile.restDays = (s.profile.restDays || []).filter((x) => x !== dayKey); }, { what: 'plan' });
  }

  function addToLog(s, minutes, sid) {
    const t = today();
    const e = (s.log[t] = s.log[t] || { minutes: 0, sessions: [], note: '' });
    e.minutes = Math.min(1440, (Number(e.minutes) || 0) + Math.max(0, minutes || 0));
    if (sid && !e.sessions.includes(sid)) e.sessions.push(sid);
  }

  /** Log focused minutes for today, and for a session when sid is given (the session becomes 'partial' until finished). */
  function logMinutes(n, sid) {
    n = Math.round(Number(n) || 0);
    if (n <= 0) return;
    n = Math.min(n, 600);
    App.store.update((s) => {
      addToLog(s, n, null);
      if (sid) {
        const x = (s.sessions[sid] = s.sessions[sid] || { status: 'partial', minutes: 0, startedAt: new Date().toISOString(), doneAt: null, steps: {} });
        x.minutes = (Number(x.minutes) || 0) + n;
        if (x.status !== 'done') x.status = 'partial';
      }
    }, { what: 'log' });
  }

  /** Record that a session was opened (sets startedAt once). */
  function startSession(sid) {
    if (st().sessions[sid] && st().sessions[sid].startedAt) return;
    App.store.update((s) => {
      const x = (s.sessions[sid] = s.sessions[sid] || { status: 'partial', minutes: 0, startedAt: null, doneAt: null, steps: {} });
      x.startedAt = x.startedAt || new Date().toISOString();
    }, { what: 'session', silent: true });
  }
  /** Tick or untick one step of a session checklist. */
  function setStep(sid, key, value) {
    App.store.update((s) => {
      const x = (s.sessions[sid] = s.sessions[sid] || { status: 'partial', minutes: 0, startedAt: new Date().toISOString(), doneAt: null, steps: {} });
      x.steps = x.steps || {};
      if (value) x.steps[key] = true; else delete x.steps[key];
    }, { what: 'session' });
  }

  /** Finish a session. minutes = total minutes spent on it (default: minutes already logged, else the planned length).
   *  Only the difference from what was already logged is added to today's log. The session's lessons are marked complete. */
  function completeSession(sid, minutes, opts) {
    const sess = C().sessions.find((x) => x.id === sid);
    if (!sess) return false;
    const prev = st().sessions[sid] || {};
    const logged = Number(prev.minutes) || 0;
    const total = Math.max(logged, Math.round(minutes == null ? (logged || sess.minutes || 0) : Number(minutes) || 0));
    const delta = Math.max(0, total - logged);
    const wasDone = prev.status === 'done';
    App.store.update((s) => {
      const x = (s.sessions[sid] = s.sessions[sid] || { status: 'partial', minutes: 0, startedAt: null, doneAt: null, steps: {} });
      x.status = 'done';
      x.minutes = total;
      x.startedAt = x.startedAt || new Date().toISOString();
      x.doneAt = wasDone && x.doneAt ? x.doneAt : new Date().toISOString();
      addToLog(s, delta, sid);
    }, { what: 'session' });
    if (!(opts && opts.completeLessons === false) && sess.kind === 'lesson' && App.progress) {
      for (const lid of sess.refs || []) if (App.C.lessons[lid] && !App.progress.lessonDone(lid)) App.progress.completeLesson(lid, { quiet: true });
    }
    if (!wasDone) App.emit('session-complete', { sid, minutes: total, session: sess });
    return true;
  }
  /** Put a finished session back in the queue (keeps its minutes). */
  function uncompleteSession(sid) {
    App.store.update((s) => { const x = s.sessions[sid]; if (x) { x.status = 'partial'; x.doneAt = null; } }, { what: 'session' });
  }

  /** Two-line end-of-day note for a day (default today). Without text it returns the note. */
  function dayNote(dayKey, text) {
    dayKey = dayKey || today();
    if (text === undefined) return (st().log[dayKey] && st().log[dayKey].note) || '';
    App.store.update((s) => {
      const e = (s.log[dayKey] = s.log[dayKey] || { minutes: 0, sessions: [], note: '' });
      e.note = String(text).slice(0, 2000);
    }, { what: 'log', silent: true });
    return text;
  }

  /** Change the pace; custom is {mon..sun: n}. Dates are projections, so everything recalculates at once. */
  function setPace(pace, custom) {
    App.store.update((s) => {
      s.profile.pace = pace;
      if (pace === 'custom') s.profile.custom = Object.fromEntries(DAYS.map((d) => [d, U.clamp(Math.round(Number((custom || s.profile.custom || {})[d]) || 0), 0, 6)]));
    }, { what: 'plan' });
    return finishDate();
  }
  /** Build a custom week from "sessions per weekday", "sessions per weekend day" and rest weekdays. */
  function makeCustom({ weekday = 1, weekend = 2, rest = [] } = {}) {
    return Object.fromEntries(DAYS.map((d) => [d, rest.includes(d) ? 0 : d === 'sat' || d === 'sun' ? weekend : weekday]));
  }
  /** Presets plus custom: [{id, label, note, week, perWeek}] */
  function paces() {
    const list = Object.entries(C().paces).map(([id, p]) => ({ id, label: p.label, note: p.note, week: { ...p.week }, perWeek: DAYS.reduce((a, d) => a + (p.week[d] || 0), 0) }));
    const cw = week('custom');
    list.push({ id: 'custom', label: 'Custom', note: 'Choose sessions per weekday and per weekend day, and rest days.', week: cw, perWeek: DAYS.reduce((a, d) => a + (cw[d] || 0), 0) });
    return list;
  }

  /** Day number since the start date (day 1 is the start date); 0 before the start. */
  function dayNumber(dayKey) { const n = U.diffDays(st().profile.startDate, dayKey || today()) + 1; return n > 0 ? n : 0; }
  function progress() {
    const list = C().sessions;
    const done = list.filter((x) => isDone(x.id));
    const minutesTotal = list.reduce((a, x) => a + (x.minutes || 0), 0);
    return { done: done.length, total: list.length, pct: list.length ? Math.round((done.length / list.length) * 100) : 0, minutesDone: done.reduce((a, x) => a + (x.minutes || 0), 0), minutesTotal, minutesLeft: minutesTotal - done.reduce((a, x) => a + (x.minutes || 0), 0) };
  }
  /** {finish, target, onTrack, slackDays, sessionsLeft} */
  function summary() {
    const f = finishDate();
    const target = st().profile.targetDate || null;
    const p = progress();
    return { finish: f, target, onTrack: target && f ? f <= target : null, slackDays: target && f ? U.diffDays(f, target) : null, sessionsLeft: p.total - p.done };
  }
  function currentModule() {
    const n = next();
    const mid = n ? n.module : (C().modules[C().modules.length - 1] || {}).id;
    return C().modules.find((m) => m.id === mid) || null;
  }
  function currentPhase() {
    const m = currentModule();
    return m ? C().phases.find((p) => p.id === m.phase) || null : null;
  }

  App.plan = {
    DAYS, week, capacity, schedule, next, dueToday, finishDate, dayStatus, day, streak, missedDays, markRest, unmarkRest,
    completeSession, uncompleteSession, startSession, setStep, logMinutes, dayNote, setPace, makeCustom, paces,
    dayNumber, progress, summary, currentModule, currentPhase, isDone,
    previousVisit: null, // ui.lastSeen before this visit (set at boot)
  };
})();
