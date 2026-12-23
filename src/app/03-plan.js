// The plan: an ordered queue of sessions. Dates are projections from the pace,
// so a missed day never breaks the plan. Monday is weekday 0.

const Plan = (() => {
  const C = () => Data.get().course;
  const S = () => Store.state;
  function days() {
    const pace = S().settings.pace;
    if (pace === 'custom') return S().settings.custom.days.map((n) => Math.max(0, Math.min(6, +n || 0)));
    return (C().paces?.[pace] || C().paces?.standard || { days: [1, 1, 1, 1, 1, 2, 2] }).days;
  }
  const perWeek = () => days().reduce((a, b) => a + b, 0);
  const isRest = (iso) => S().settings.restDates.includes(iso);
  const capacity = (iso) => (isRest(iso) ? 0 : days()[U.dow(iso)] || 0);
  const startDate = () => S().profile.startDate || U.todayISO();
  const status = (id) => S().sessions[id]?.st || null;
  const isClosed = (id) => ['done', 'skipped'].includes(status(id));
  const doneDate = (id) => {
    const at = S().sessions[id]?.at;
    return at ? U.toISO(new Date(at)) : null;
  };
  const sessions = () => Data.get().sessions;
  const remaining = () => sessions().filter((s) => !isClosed(s.id));
  const next = () => remaining()[0] || null;

  // sessionId -> projected ISO date (closed sessions keep their real date)
  function projection() {
    const map = new Map();
    for (const s of sessions()) if (isClosed(s.id)) map.set(s.id, doneDate(s.id) || U.todayISO());
    if (perWeek() === 0) return map;
    const today = U.todayISO();
    let day = startDate() > today ? startDate() : today;
    const closedToday = day === today ? sessions().filter((s) => status(s.id) === 'done' && doneDate(s.id) === today).length : 0;
    let cap = capacity(day) - closedToday;
    let guard = 0;
    for (const s of remaining()) {
      while (cap <= 0 && guard < 4000) {
        day = U.addDays(day, 1);
        cap = capacity(day);
        guard++;
      }
      map.set(s.id, day);
      cap--;
    }
    return map;
  }
  function finishDate() {
    const p = projection();
    let last = '';
    for (const d of p.values()) if (d > last) last = d;
    return last || null;
  }
  function today() {
    const t = U.todayISO();
    const p = projection();
    return sessions().filter((s) => p.get(s.id) === t && !isClosed(s.id));
  }
  const dayNumber = () => Math.max(1, U.diffDays(startDate(), U.todayISO()) + 1);
  function active(iso) {
    const d = S().log[iso];
    return !!(d && ((d.min || 0) > 0 || (d.s || []).length || (d.lessons || []).length));
  }
  // planned past days with no activity, newest first
  function missedDays(limit = 60) {
    const out = [];
    const start = startDate();
    let d = U.addDays(U.todayISO(), -1);
    for (let i = 0; i < limit && d >= start; i++, d = U.addDays(d, -1)) if (capacity(d) > 0 && !active(d)) out.push(d);
    return out;
  }
  // "Never miss twice": one missed planned day is forgiven, two in a row break the streak.
  function streak() {
    const start = startDate();
    const t = U.todayISO();
    let count = active(t) ? 1 : 0;
    let d = U.addDays(t, -1);
    let prevMissed = false;
    let forgiven = 0;
    let broken = false;
    for (let i = 0; i < 400 && d >= start; i++, d = U.addDays(d, -1)) {
      if (active(d)) {
        count++;
        prevMissed = false;
      } else if (capacity(d) > 0) {
        if (prevMissed) {
          broken = true;
          forgiven--;
          break;
        }
        prevMissed = true;
        forgiven++;
      }
    }
    const y = U.addDays(t, -1);
    const missedYesterday = y >= start && capacity(y) > 0 && !active(y);
    const y2 = U.addDays(t, -2);
    const missedTwo = missedYesterday && y2 >= start && capacity(y2) > 0 && !active(y2);
    return { count, missedYesterday, broken: missedTwo || (broken && count === 0), forgiven: Math.max(0, forgiven) };
  }
  function lastActive() {
    const keys = Object.keys(S().log).filter(active).sort();
    return keys[keys.length - 1] || null;
  }
  // Show "Welcome back" when planned days were missed since the last activity.
  function welcomeBack() {
    const t = U.todayISO();
    if (S().ui.welcomeBackSeen === t) return null;
    if (!S().profile.onboarded) return null;
    const last = lastActive() || startDate();
    const missed = missedDays().filter((d) => d > (lastActive() || U.addDays(startDate(), -1)));
    if (!missed.length) return null;
    return { since: last, missed };
  }
  function markRest(dates) {
    Store.update((s) => {
      s.settings.restDates = [...new Set([...s.settings.restDates, ...dates])].sort();
    }, 'settings');
  }
  // month calendar cells
  function month(year, monthIndex) {
    const first = new Date(year, monthIndex, 1, 12);
    const firstISO = U.toISO(first);
    const lead = U.dow(firstISO);
    const startISO = U.addDays(firstISO, -lead);
    const p = projection();
    const byDay = new Map();
    for (const s of sessions()) {
      const d = p.get(s.id);
      if (!d) continue;
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push(s);
    }
    const t = U.todayISO();
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const iso = U.addDays(startISO, i);
      const inMonth = U.parseISO(iso).getMonth() === monthIndex;
      const list = byDay.get(iso) || [];
      const log = S().log[iso];
      let st = 'future';
      const doneHere = list.filter((s) => status(s.id) === 'done').length;
      const partialHere = (log?.s || []).some((id) => status(id) === 'partial');
      if (iso < t || iso === t) {
        if (doneHere) st = 'done';
        else if (partialHere || active(iso)) st = 'partial';
        else if (iso < t && iso >= startDate() && capacity(iso) > 0) st = 'missed';
        else if (capacity(iso) === 0) st = 'rest';
        else st = iso === t ? 'planned' : 'none';
      } else st = capacity(iso) === 0 ? 'rest' : list.length ? 'planned' : 'none';
      cells.push({ iso, inMonth, sessions: list, status: st, today: iso === t, minutes: log?.min || 0 });
    }
    return cells;
  }
  function ics() {
    const p = projection();
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rasoi Rush Course//Spring Boot and Microservices//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    const escI = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    for (const s of remaining()) {
      const d = p.get(s.id);
      if (!d) continue;
      const m = Data.module(s.module);
      const title = `S${s.n} · ${Data.typeLabel(s.type)}: ${U.plainInline(s.title)}`;
      lines.push('BEGIN:VEVENT', `UID:${s.id}-${Store.key.replace(/[^a-z0-9]/gi, '')}@course.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${U.addDays(d, 1).replace(/-/g, '')}`, `SUMMARY:${escI(title)}`, `DESCRIPTION:${escI(`Module ${m?.num}: ${U.plainInline(m?.title || '')}. About ${s.minutes} minutes.`)}`, 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map((l) => (l.length > 74 ? l.match(/.{1,74}/g).join('\r\n ') : l)).join('\r\n') + '\r\n';
  }
  function moduleProgress(mid) {
    const list = Data.sessionsOf(mid);
    const done = list.filter((s) => isClosed(s.id)).length;
    return { done, total: list.length, pct: U.pct(done, list.length) };
  }
  function overall() {
    const all = sessions();
    const done = all.filter((s) => isClosed(s.id)).length;
    return { done, total: all.length, pct: U.pct(done, all.length) };
  }
  function phaseComplete(n) {
    const mods = Data.phase(n)?.modules || [];
    return mods.length > 0 && mods.every((m) => moduleProgress(m).done === moduleProgress(m).total);
  }
  return { days, perWeek, capacity, isRest, startDate, status, isClosed, doneDate, remaining, next, projection, finishDate, today, dayNumber, active, missedDays, streak, lastActive, welcomeBack, markRest, month, ics, moduleProgress, overall, phaseComplete };
})();
