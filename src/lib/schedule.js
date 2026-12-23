/* Plan schedule: projects the queue of sessions onto calendar dates, and derives calendar statuses,
   the "never miss twice" streak and the on-track message. Pure functions over plain data, shared by
   the browser app (global Schedule) and the unit tests (module.exports).

   Dates are local calendar dates written YYYY-MM-DD; the arithmetic runs in UTC so that a
   daylight-saving change never moves a day.

   Inputs
     sessions  the ordered queue from PlanCore.buildSessions(COURSE): [{ id: 's01', n: 1, … }]
     records   saved session state: { s01: { status: 'done' | 'partial' | 'skipped', at: 'YYYY-MM-DD' } }
     week      sessions planned per weekday: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 }
     restLog   the daily log; an entry with rest: true marks that day as a rest day
     activity  per day: { done, partial, minutes, acts } (see activity()); acts counts other study
               actions logged that day (flashcard reviews, quiz attempts, lessons marked complete)

   Rules
   - Finished sessions (done or skipped) keep their dates. Every other session (not started or
     partial) is queued in plan order from today, or from the start date if that is later, filling each
     day up to its capacity. Sessions finished today use up today's capacity. A missed day therefore
     never breaks the plan: it only moves the projected dates.
   - A day's capacity is its weekday count; it is 0 on a rest weekday and on a day marked as rest.
   - A past day is "done" (it has at least as many finished sessions as planned, or any finished
     session on a rest day), "partial" (some activity, fewer sessions than planned), "missed" (nothing
     on a planned day) or "rest" (nothing planned). Days before tracking began are "before".
   - Streak ("never miss twice"): days with activity in a row. One missed planned day does not break
     it; two missed planned days in a row do. Rest days neither count nor break it, and today is
     never "missed" while it lasts.
   - ics() writes projected sessions as an iCalendar file (RFC 5545): all-day events by default,
     CRLF line endings, text escaping and line folding at 75 octets. */
(function (root) {
  'use strict';

  var WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  var JS_DAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var STANDARD = { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 };
  var MAX_DAYS = 3660;

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function toUtc(ymd) { var p = String(ymd).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function fromUtc(ms) { var d = new Date(ms); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addDays(ymd, n) { var p = String(ymd).split('-'); return fromUtc(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); }
  function daysBetween(a, b) { return Math.round((toUtc(b) - toUtc(a)) / 86400000); }
  function dayKey(ymd) { return JS_DAY[new Date(toUtc(ymd)).getUTCDay()]; }
  function isYmd(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }

  // Sessions per weekday for a profile: a preset pace from COURSE.meta.paces, or custom counts;
  // weekdays listed in profile.restDays are 0 whatever the pace says.
  function weekPlan(profile, paces) {
    profile = profile || {};
    var pace = profile.pace || 'standard';
    var base = pace === 'custom' ? profile.custom : (paces && paces[pace] && paces[pace].days);
    if (!base) base = STANDARD;
    var out = {};
    WEEK.forEach(function (k) {
      var n = Math.floor(+base[k] || 0);
      out[k] = n > 0 ? Math.min(6, n) : 0;
    });
    (profile.restDays || []).forEach(function (k) { if (Object.prototype.hasOwnProperty.call(out, k)) out[k] = 0; });
    return out;
  }

  function perWeek(week) { return WEEK.reduce(function (s, k) { return s + ((week && week[k]) || 0); }, 0); }

  function markedRest(date, restLog) {
    var e = restLog && restLog[date];
    return e === true || !!(e && e.rest);
  }

  function capacity(date, week, restLog) {
    if (markedRest(date, restLog)) return 0;
    return (week && week[dayKey(date)]) || 0;
  }

  function finished(r) { return !!r && (r.status === 'done' || r.status === 'skipped'); }

  // Per-day activity from session records and the daily log.
  function activity(records, log) {
    var a = {};
    function get(d) { return a[d] || (a[d] = { done: 0, partial: 0, minutes: 0, acts: 0 }); }
    Object.keys(records || {}).forEach(function (id) {
      var r = records[id];
      if (!r || !isYmd(r.at)) return;
      if (r.status === 'done') get(r.at).done += 1;
      else if (r.status === 'partial') get(r.at).partial += 1;
    });
    Object.keys(log || {}).forEach(function (d) {
      var e = log[d];
      if (!isYmd(d) || !e) return;
      if (e.min > 0) get(d).minutes += e.min;
      if (e.act > 0) get(d).acts += e.act;
    });
    return a;
  }

  // Projects every session onto a date.
  // Returns { list: [{ id, n, date, status, projected }], byDate: { date: [ids] }, finish, remaining, todayIds, weekly }
  function project(o) {
    var sessions = o.sessions || [];
    var records = o.records || {};
    var week = o.week || STANDARD;
    var today = o.today;
    var restLog = o.restLog || {};
    var start = isYmd(o.startDate) && o.startDate > today ? o.startDate : today;
    var weekly = perWeek(week);
    var list = [];
    var byDate = {};
    var doneToday = 0;
    sessions.forEach(function (s) { var r = records[s.id]; if (r && r.status === 'done' && r.at === today) doneToday += 1; });

    var day = start;
    var used = start === today ? doneToday : 0;
    var cap = capacity(day, week, restLog);
    var remaining = 0;
    var finish = null;
    var lastDone = null;
    function put(date, id) { if (!date) return; (byDate[date] = byDate[date] || []).push(id); }

    sessions.forEach(function (s) {
      var r = records[s.id];
      if (finished(r)) {
        var at = isYmd(r.at) ? r.at : null;
        list.push({ id: s.id, n: s.n, date: at, status: r.status, projected: false });
        put(at, s.id);
        if (at && (!lastDone || at > lastDone)) lastDone = at;
        return;
      }
      remaining += 1;
      var status = r && r.status === 'partial' ? 'partial' : 'todo';
      if (!weekly) { list.push({ id: s.id, n: s.n, date: null, status: status, projected: true }); return; }
      var guard = 0;
      while (used >= cap && guard < MAX_DAYS) {
        day = addDays(day, 1);
        used = 0;
        cap = capacity(day, week, restLog);
        guard += 1;
      }
      if (guard >= MAX_DAYS) { list.push({ id: s.id, n: s.n, date: null, status: status, projected: true }); return; }
      used += 1;
      list.push({ id: s.id, n: s.n, date: day, status: status, projected: true });
      put(day, s.id);
      finish = day;
    });
    if (!remaining) finish = lastDone;
    else if (!weekly) finish = null;
    var todayIds = (byDate[today] || []).filter(function (id) { return !finished(records[id]); });
    return { list: list, byDate: byDate, finish: finish, remaining: remaining, todayIds: todayIds, weekly: weekly, start: start };
  }

  // Status of one calendar day: done | partial | missed | rest | today | future | before
  function dayStatus(date, o) {
    if (date > o.today) return 'future';
    if (date === o.today) return 'today';
    if (o.trackFrom && date < o.trackFrom) return 'before';
    var a = (o.activity && o.activity[date]) || { done: 0, partial: 0, minutes: 0, acts: 0 };
    var cap = capacity(date, o.week, o.restLog);
    if (a.done > 0 && a.done >= cap) return 'done';
    if (a.done > 0 || a.partial > 0 || a.minutes > 0 || a.acts > 0) return 'partial';
    if (cap === 0) return 'rest';
    if (o.courseDoneOn && date > o.courseDoneOn) return 'rest';
    return 'missed';
  }

  function isActive(st) { return st === 'done' || st === 'partial'; }
  function todayActive(o) {
    var a = o.activity && o.activity[o.today];
    return !!a && (a.done > 0 || a.partial > 0 || a.minutes > 0 || a.acts > 0);
  }

  // "Never miss twice" streak. Returns { current, best, missRun, atRisk, todayActive }.
  // atRisk: the last planned day was missed, so missing today as well would break the streak.
  function streak(o) {
    var from = o.trackFrom && o.trackFrom <= o.today ? o.trackFrom : o.today;
    var cur = 0;
    var best = 0;
    var miss = 0;
    var d = from;
    var guard = 0;
    while (d <= o.today && guard < MAX_DAYS) {
      if (d === o.today) {
        if (todayActive(o)) { cur += 1; miss = 0; }
      } else {
        var st = dayStatus(d, o);
        if (isActive(st)) { cur += 1; miss = 0; }
        else if (st === 'missed') { miss += 1; if (miss >= 2) cur = 0; }
      }
      if (cur > best) best = cur;
      d = addDays(d, 1);
      guard += 1;
    }
    return { current: cur, best: best, missRun: miss, atRisk: miss === 1 && !todayActive(o), todayActive: todayActive(o) };
  }

  // Missed planned days immediately before today, back to the last day with activity (oldest first).
  function missedRun(o) {
    var out = [];
    var d = addDays(o.today, -1);
    var guard = 0;
    while (guard < 400) {
      if (o.trackFrom && d < o.trackFrom) break;
      var st = dayStatus(d, o);
      if (st === 'missed') out.unshift(d);
      else if (st !== 'rest') break;
      d = addDays(d, -1);
      guard += 1;
    }
    return out;
  }

  // Dates for a month view, weeks starting on Monday: [[ymd × 7], …]; month is 1–12.
  function monthGrid(year, month) {
    var first = year + '-' + pad(month) + '-01';
    var offset = (WEEK.indexOf(dayKey(first)) + 7) % 7;
    var d = addDays(first, -offset);
    var weeks = [];
    for (var w = 0; w < 6; w += 1) {
      var row = [];
      for (var i = 0; i < 7; i += 1) { row.push(d); d = addDays(d, 1); }
      weeks.push(row);
      if (+d.slice(5, 7) !== month && w >= 3) break;
    }
    return weeks;
  }

  // Compares the projected finish with an optional target date.
  // status: none | unknown | done | on-track | behind | passed
  function onTrack(o) {
    if (!isYmd(o.target)) return { status: 'none' };
    if (!o.remaining) return { status: 'done' };
    if (!o.finish) return { status: 'unknown' };
    if (o.target < o.today) return { status: 'passed', days: daysBetween(o.target, o.today) };
    var diff = daysBetween(o.finish, o.target);
    if (diff >= 0) return { status: 'on-track', days: diff };
    var daysLeft = daysBetween(o.today, o.target) + 1;
    var needed = Math.ceil(o.remaining / Math.max(1, daysLeft / 7));
    return { status: 'behind', days: -diff, neededPerWeek: needed, perWeek: o.weekly };
  }

  // ---- iCalendar export -------------------------------------------------------------------
  function icsEscape(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function utf8Len(ch) {
    var c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  // Folds one content line so no physical line exceeds 75 octets (continuations start with a space).
  function icsFold(line) {
    var out = [];
    var cur = '';
    var len = 0;
    var limit = 75;
    Array.from(line).forEach(function (ch) {
      var n = utf8Len(ch);
      if (len + n > limit) { out.push(cur); cur = ' '; len = 1; limit = 75; }
      cur += ch;
      len += n;
    });
    out.push(cur);
    return out.join('\r\n');
  }
  function icsDate(ymd) { return String(ymd).replace(/-/g, ''); }
  // events: [{ uid, date: 'YYYY-MM-DD', summary, description?, time?: 'HH:MM', minutes?: 60 }]
  // opts:   { stamp: 'YYYYMMDDTHHMMSSZ', prodId?, name? }
  function ics(events, opts) {
    opts = opts || {};
    var stamp = opts.stamp || '19700101T000000Z';
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:' + (opts.prodId || '-//aws-cloud-course//plan//EN'), 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    if (opts.name) lines.push('X-WR-CALNAME:' + icsEscape(opts.name));
    (events || []).forEach(function (e) {
      if (!e || !isYmd(e.date)) return;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + icsEscape(e.uid || (e.date + '@aws-cloud-course')));
      lines.push('DTSTAMP:' + stamp);
      if (e.time && /^\d{2}:\d{2}$/.test(e.time)) {
        var start = icsDate(e.date) + 'T' + e.time.replace(':', '') + '00';
        var mins = (+e.time.slice(0, 2)) * 60 + (+e.time.slice(3, 5)) + (e.minutes || 60);
        var endDate = addDays(e.date, Math.floor(mins / 1440));
        mins %= 1440;
        lines.push('DTSTART:' + start);
        lines.push('DTEND:' + icsDate(endDate) + 'T' + pad(Math.floor(mins / 60)) + pad(mins % 60) + '00');
      } else {
        lines.push('DTSTART;VALUE=DATE:' + icsDate(e.date));
        lines.push('DTEND;VALUE=DATE:' + icsDate(addDays(e.date, 1)));
        lines.push('TRANSP:TRANSPARENT');
      }
      lines.push('SUMMARY:' + icsEscape(e.summary || 'Study session'));
      if (e.description) lines.push('DESCRIPTION:' + icsEscape(e.description));
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(icsFold).join('\r\n') + '\r\n';
  }

  var api = { WEEK: WEEK, STANDARD: STANDARD, addDays: addDays, daysBetween: daysBetween, dayKey: dayKey, isYmd: isYmd,
    weekPlan: weekPlan, perWeek: perWeek, capacity: capacity, activity: activity, project: project, dayStatus: dayStatus,
    streak: streak, missedRun: missedRun, monthGrid: monthGrid, onTrack: onTrack, ics: ics, icsEscape: icsEscape };
  root.Schedule = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
