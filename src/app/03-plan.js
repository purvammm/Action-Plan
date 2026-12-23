/* The plan model: the 90-session queue (PlanCore, src/lib/plan.js) projected onto dates by the pace
   (Schedule, src/lib/schedule.js), plus session progress (App.sessions). App.plan() is cached and
   recomputed after any change, so changing the pace updates every date at once.

   A lesson session counts as done when all its lessons are marked complete (and as skipped when a
   placement test marked them tested out), even if the learner never pressed "Finish session". */
(function () {
  'use strict';
  var version = 0;
  var cache = null;
  App.on('change', function () { version += 1; });
  App.on('store:replaced', function () { version += 1; });

  function finished(r) { return !!r && (r.status === 'done' || r.status === 'skipped'); }

  function effectiveRecords(sessions, s) {
    var out = {};
    sessions.forEach(function (x) {
      var r = s.sessions[x.id];
      if (finished(r)) { out[x.id] = r; return; }
      if (x.kind === 'lesson' && x.items.length && x.items.every(function (id) { return s.lessons[id] && s.lessons[id].done; })) {
        var tested = x.items.some(function (id) { return s.lessons[id].tested; });
        var at = x.items.map(function (id) { return s.lessons[id].at; }).sort().pop();
        out[x.id] = { status: tested ? 'skipped' : 'done', at: at, minutes: r && r.minutes, steps: r && r.steps, auto: true };
        return;
      }
      if (r) out[x.id] = r;
    });
    return out;
  }

  function build() {
    var s = App.state;
    var C = App.course.data();
    var today = App.today();
    var sessions = PlanCore.buildSessions({ modules: App.course.modules() });
    var byId = {};
    sessions.forEach(function (x) { byId[x.id] = x; });
    var records = effectiveRecords(sessions, s);
    var week = Schedule.weekPlan(s.profile, C.meta && C.meta.paces);
    var proj = Schedule.project({ sessions: sessions, records: records, week: week, today: today, restLog: s.log, startDate: s.profile.startDate });
    var dates = {};
    proj.list.forEach(function (x) { dates[x.id] = x.date; });
    var created = s.created ? U.ymd(new Date(s.created)) : today;
    var trackFrom = s.profile.startDate > created ? s.profile.startDate : created;
    if (trackFrom > today) trackFrom = today;
    var activity = Schedule.activity(records, s.log);
    var o = { today: today, trackFrom: trackFrom, week: week, restLog: s.log, activity: activity, courseDoneOn: proj.remaining === 0 ? proj.finish : null };
    var next = null;
    for (var i = 0; i < sessions.length; i += 1) { if (!finished(records[sessions[i].id])) { next = sessions[i]; break; } }

    var modules = {};
    App.course.modules().forEach(function (m) {
      var ss = sessions.filter(function (x) { return x.module === m.id; });
      var lc = App.lessons.count(m.id);
      modules[m.id] = { id: m.id, sessions: ss.length, sessionsDone: ss.filter(function (x) { return finished(records[x.id]); }).length,
        lessons: lc.total, lessonsDone: lc.done };
      modules[m.id].complete = ss.length > 0 && modules[m.id].sessionsDone === ss.length;
    });
    var phases = {};
    App.course.phases().forEach(function (p) {
      var ss = sessions.filter(function (x) { return x.phase === p.num; });
      var cp = ss.filter(function (x) { return x.kind === 'checkpoint'; })[0];
      var done = ss.filter(function (x) { return finished(records[x.id]); }).length;
      phases[p.num] = { num: p.num, sessions: ss.length, sessionsDone: done,
        complete: ss.length > 0 && (done === ss.length || !!(cp && finished(records[cp.id]))) };
    });
    var startsIn = U.daysBetween(today, s.profile.startDate);
    return {
      today: today,
      sessions: sessions,
      byId: byId,
      records: records,
      week: week,
      perWeek: proj.weekly,
      project: proj,
      dates: dates,
      finish: proj.finish,
      remaining: proj.remaining,
      todayIds: proj.todayIds,
      next: next,
      activity: activity,
      statusOpts: o,
      trackFrom: trackFrom,
      streak: Schedule.streak(o),
      missed: Schedule.missedRun(o),
      onTrack: Schedule.onTrack({ target: s.profile.targetDate, finish: proj.finish, remaining: proj.remaining, today: today, weekly: proj.weekly }),
      modules: modules,
      phases: phases,
      dayNumber: startsIn > 0 ? 0 : 1 - startsIn,
      startsIn: startsIn > 0 ? startsIn : 0,
      dayStatus: function (date) { return Schedule.dayStatus(date, o); }
    };
  }

  // The plan model (see build() above). Cheap to call: cached until the state, the day or the content changes.
  App.plan = function () {
    var key = version + '|' + App.today() + '|' + App.course.modules().length;
    if (!cache || cache.key !== key) cache = { key: key, model: build() };
    return cache.model;
  };

  // Session statuses: 'done' | 'partial' | 'skipped' | 'todo'
  function status(sid) {
    var r = App.plan().records[sid];
    return r && r.status ? r.status : 'todo';
  }

  // Module and phase completion before a change, to celebrate only the transition.
  function snapshot() {
    var p = App.plan();
    var mods = {};
    var phs = {};
    Object.keys(p.modules).forEach(function (k) { mods[k] = p.modules[k].complete; });
    Object.keys(p.phases).forEach(function (k) { phs[k] = p.phases[k].complete; });
    return { mods: mods, phs: phs, remaining: p.remaining };
  }
  function celebrateChanges(before) {
    var p = App.plan();
    if (p.remaining === 0 && before.remaining > 0) { App.celebrate('course', 'You finished the whole course plan.'); return; }
    var ph = Object.keys(p.phases).filter(function (k) { return p.phases[k].complete && !before.phs[k]; })[0];
    if (ph) { var P = App.course.phase(+ph); App.celebrate('phase', 'Phase ' + ph + ' complete' + (P ? ': ' + P.title : '') + '.'); return; }
    var md = Object.keys(p.modules).filter(function (k) { return p.modules[k].complete && !before.mods[k]; })[0];
    if (md) App.celebrate('module', 'Module ' + App.course.moduleNum(App.course.module(md)) + ' complete: ' + App.course.moduleTitle(md) + '.');
  }

  App.sessions = {
    list: function () { return App.plan().sessions; },
    get: function (sid) { return App.plan().byId[sid] || null; },
    record: function (sid) { return App.plan().records[sid] || null; },
    status: status,
    isFinished: function (sid) { return finished(App.plan().records[sid]); },
    date: function (sid) { return App.plan().dates[sid] || null; },
    next: function () { return App.plan().next; },
    // The session that contains a content item (a lesson, lab, review or checkpoint id).
    byItem: function (itemId) {
      var list = App.plan().sessions;
      for (var i = 0; i < list.length; i += 1) if (list[i].items.indexOf(itemId) >= 0) return list[i];
      return null;
    },
    steps: function (sid) { var s = App.state; return ((s && s.sessions[sid] && s.sessions[sid].steps) || []).slice(); },
    setStep: function (sid, index, on) {
      App.update(function (s) {
        var r = s.sessions[sid] || (s.sessions[sid] = {});
        var l = (r.steps || []).filter(function (i) { return i !== index; });
        if (on) l.push(index);
        l.sort(function (a, b) { return a - b; });
        if (l.length) r.steps = l; else delete r.steps;
        if (on && !r.status) { r.status = 'partial'; r.at = App.today(); }
        if (!Object.keys(r).length) delete s.sessions[sid];
      }, 'session');
    },
    // Marks the session done today, logs opts.minutes, completes its lessons (adding their cards),
    // and celebrates a finished module, phase or course.
    finish: function (sid, opts) {
      opts = opts || {};
      var x = App.sessions.get(sid);
      if (!x) return false;
      var before = snapshot();
      var mins = Math.max(0, Math.round(+opts.minutes || 0));
      if (mins) App.log.addMinutes(mins, { session: sid });
      App.update(function (s) {
        var r = s.sessions[sid] || (s.sessions[sid] = {});
        r.status = 'done';
        r.at = App.today();
        var e = s.log[r.at] || (s.log[r.at] = {});
        var ss = e.sessions || (e.sessions = []);
        if (ss.indexOf(sid) < 0) ss.push(sid);
      }, 'session');
      if (x.kind === 'lesson') x.items.forEach(function (id) { if (!App.lessons.isDone(id) || App.lessons.isTested(id)) App.lessons.complete(id); });
      App.emit('session', { id: sid, status: 'done' });
      celebrateChanges(before);
      return true;
    },
    finishItem: function (itemId, opts) { var x = App.sessions.byItem(itemId); return x ? App.sessions.finish(x.id, opts) : false; },
    setStatus: function (sid, st) {
      App.update(function (s) {
        var r = s.sessions[sid] || (s.sessions[sid] = {});
        if (st === 'todo') { delete r.status; delete r.at; } else { r.status = st; r.at = App.today(); }
        if (!Object.keys(r).length) delete s.sessions[sid];
      }, 'session');
      App.emit('session', { id: sid, status: st });
    },
    skip: function (sid) { App.sessions.setStatus(sid, 'skipped'); },
    reopen: function (sid) {
      // A lesson session that is done because its lessons are complete reopens by un-completing them.
      var x = App.sessions.get(sid);
      var r = App.state.sessions[sid];
      if (x && x.kind === 'lesson' && !(r && finished(r))) x.items.forEach(function (id) { App.lessons.uncomplete(id); });
      App.sessions.setStatus(sid, 'todo');
    },
    minutes: function (sid) { var s = App.state; return (s && s.sessions[sid] && s.sessions[sid].minutes) || 0; }
  };
})();
