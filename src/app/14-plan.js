/* Plan (#/plan): phases → modules → sessions with status and projected dates, milestones (labs are
   project milestones; checkpoints close a phase), the projected finish and target date, a quick pace
   switch, a month calendar on wide screens and an agenda list on phones, print and .ics export.
   Also App.exportIcs(), used by Settings. */
(function () {
  'use strict';
  var h = U.h;
  var calMonth = null;

  App.exportIcs = function () {
    var plan = App.plan();
    var events = plan.project.list.filter(function (x) { return x.projected && x.date; }).map(function (x) {
      var s = plan.byId[x.id];
      return { uid: x.id + '@aws-cloud-course', date: x.date, summary: App.v.sessionNo(s) + ' · ' + U.stripMd(s.title),
        description: (App.v.KIND[s.kind] || s.kind) + ', ' + s.minutes + ' minutes. ' + App.v.moduleName(s.module) + '. Open the course file and go to Today.' };
    });
    if (!events.length) { UI.toast('There are no upcoming sessions to export.'); return false; }
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    U.download('aws-cloud-course-plan.ics', Schedule.ics(events, { stamp: stamp, name: 'AWS course plan' }), 'text/calendar');
    UI.toast(U.plural(events.length, 'session') + ' exported as all-day events. Re-export after changing the pace; the events update in place.', { kind: 'ok' });
    return true;
  };

  function paceSwitch() {
    var P = (App.course.data().meta || {}).paces || {};
    var sel = h('select', { class: 'select', id: 'plan-pace' },
      ['light', 'standard', 'intensive'].filter(function (k) { return P[k]; }).map(function (k) { return h('option', { value: k, selected: App.state.profile.pace === k }, P[k].label + ' (' + P[k].perWeek + ' a week)'); }),
      h('option', { value: 'custom', selected: App.state.profile.pace === 'custom' }, 'Custom (' + Schedule.perWeek(Schedule.weekPlan(Object.assign({}, App.state.profile, { pace: 'custom' }), P)) + ' a week)'));
    sel.addEventListener('change', function () {
      App.update(function (s) { s.profile.pace = sel.value; }, 'profile');
      App.emit('profile', {});
      var p = App.plan();
      UI.toast('Pace changed. Projected finish: ' + (p.finish ? U.fmtDate(p.finish, { weekday: true }) : 'not known') + '.', { kind: 'ok' });
      App.refresh();
    });
    return h('div', { class: 'row' }, UI.field('Pace', sel), h('a', { class: 'small', href: '#/settings' }, 'Custom days and rest days'));
  }

  function summary(plan) {
    var total = plan.sessions.length;
    var done = total - plan.remaining;
    var ot = App.v.onTrackText(plan.onTrack);
    var target = App.state.profile.targetDate;
    return h('section', { class: 'card plan-summary', 'aria-label': 'Summary' },
      h('div', { class: 'row row-top plan-summary-row' },
        UI.progressRing(total ? done / total : 0, { label: 'Sessions finished', text: done + '/' + total, sub: 'sessions', size: 96, large: true }),
        h('div', { class: 'stats grow' },
          UI.stat('Projected finish', plan.finish ? U.fmtDate(plan.finish, { weekday: true }) : '–', plan.remaining ? U.plural(plan.remaining, 'session') + ' to go at ' + plan.perWeek + ' a week' : (total ? 'all sessions finished' : 'no sessions in this build')),
          UI.stat('Target date', target ? U.fmtDate(target, { weekday: true }) : 'None', ot || 'Set one in Settings to see if you are on track'),
          UI.stat('Started', U.fmtDate(App.state.profile.startDate, { weekday: true }), plan.startsIn ? 'starts in ' + U.plural(plan.startsIn, 'day') : 'day ' + plan.dayNumber + ' of your plan'))),
      paceSwitch());
  }

  function milestones(plan) {
    var rows = plan.sessions.filter(function (x) { return x.kind === 'lab' || x.kind === 'checkpoint'; }).map(function (x) {
      var it = App.course.item(x.items[0]);
      var badge = null;
      if (x.kind === 'lab' && it && it.obj && (it.obj.project || it.obj.milestone)) badge = UI.badge([it.obj.project, it.obj.milestone].filter(Boolean).join(' · '), 'accent', 'projects');
      if (x.kind === 'checkpoint') { var ph = App.course.phase(x.phase); badge = UI.badge('Ends phase ' + x.phase + (ph ? ': ' + ph.title : ''), 'warn', 'flag'); }
      return App.v.sessionRow(x, { badge: badge });
    });
    if (!rows.length) return null;
    return UI.section({ title: 'Milestones', meta: 'Each lab is a portfolio project milestone; each checkpoint closes a phase.' }, h('ul', { class: 'sess-list card' }, rows));
  }

  // ---------------------------------------------------------------- calendar (wide) and agenda (phones)
  var ST_TEXT = { done: 'done', partial: 'partly done', missed: 'missed', rest: 'rest day', today: 'today', future: '', before: '' };
  var ST_ICON = { done: 'check', partial: 'partial', missed: 'missed', rest: 'rest', today: 'today' };
  function calendar(plan) {
    var today = App.today();
    if (!calMonth) calMonth = { y: +today.slice(0, 4), m: +today.slice(5, 7) };
    var wrap = h('section', { class: 'cal-wrap section', 'aria-labelledby': 'cal-title' });
    function draw() {
      wrap.innerHTML = '';
      var title = U.MONTHS[calMonth.m - 1] + ' ' + calMonth.y;
      var weeks = Schedule.monthGrid(calMonth.y, calMonth.m);
      var byDate = plan.project.byDate;
      function move(d) { calMonth.m += d; if (calMonth.m < 1) { calMonth.m = 12; calMonth.y -= 1; } if (calMonth.m > 12) { calMonth.m = 1; calMonth.y += 1; } draw(); var t = wrap.querySelector('[data-cal-nav="' + (d < 0 ? 'prev' : 'next') + '"]'); if (t) t.focus(); }
      var head = h('div', { class: 'section-head' }, h('h2', { id: 'cal-title' }, title),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn btn-sm btn-icon', 'data-cal-nav': 'prev', 'aria-label': 'Previous month', title: 'Previous month' }, UI.icon('chevLeft')),
          UI.button('This month', { size: 'sm', onClick: function () { calMonth = { y: +today.slice(0, 4), m: +today.slice(5, 7) }; draw(); } }),
          h('button', { type: 'button', class: 'btn btn-sm btn-icon', 'data-cal-nav': 'next', 'aria-label': 'Next month', title: 'Next month' }, UI.icon('chev'))));
      head.querySelector('[data-cal-nav="prev"]').addEventListener('click', function () { move(-1); });
      head.querySelector('[data-cal-nav="next"]').addEventListener('click', function () { move(1); });
      var table = h('table', { class: 'cal' }, h('caption', { class: 'visually-hidden' }, 'Study calendar for ' + title + '. Each day shows its status and its sessions.'),
        h('thead', null, h('tr', null, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return h('th', { scope: 'col' }, d); }))),
        h('tbody', null, weeks.map(function (row) {
          return h('tr', null, row.map(function (d) {
            var st = plan.dayStatus(d);
            var other = +d.slice(5, 7) !== calMonth.m;
            var ids = byDate[d] || [];
            var cls = 'cal-day st-' + st + (other ? ' is-other' : '') + (d === today ? ' is-today' : '');
            return h('td', { class: cls },
              h('div', { class: 'cal-top' }, h('span', { class: 'cal-num' }, String(+d.slice(8, 10))),
                ST_ICON[st] ? UI.icon(ST_ICON[st], 'cal-st') : null,
                h('span', { class: 'visually-hidden' }, U.fmtDate(d, { weekday: true, long: true }) + (ST_TEXT[st] ? ', ' + ST_TEXT[st] : '') + (ids.length ? ', ' + U.plural(ids.length, 'session') : ''))),
              ids.length ? h('ul', { class: 'cal-sess' }, ids.slice(0, 3).map(function (id) {
                var x = plan.byId[id];
                var fin = App.sessions.isFinished(id);
                return h('li', null, h('a', { href: App.href.session(id), class: fin ? 'is-finished' : null, title: U.stripMd(x.title) }, App.v.sessionNo(x), h('span', { class: 'visually-hidden' }, ': ' + U.stripMd(x.title) + (fin ? ' (finished)' : ''))));
              }), ids.length > 3 ? h('li', { class: 'muted' }, '+' + (ids.length - 3)) : null) : null);
          }));
        })));
      wrap.appendChild(head);
      wrap.appendChild(h('div', { class: 'cal-scroll' }, table));
      wrap.appendChild(h('ul', { class: 'cal-legend', 'aria-label': 'Legend' },
        [['done', 'Done'], ['partial', 'Partly done'], ['missed', 'Missed'], ['rest', 'Rest'], ['today', 'Today']].map(function (l) {
          return h('li', { class: 'st-' + l[0] }, UI.icon(ST_ICON[l[0]]), l[1]);
        })));
    }
    draw();
    return wrap;
  }

  function agenda(plan) {
    var today = App.today();
    var days = Object.keys(plan.project.byDate).filter(function (d) { return d >= today; }).sort().slice(0, 14);
    var box = h('section', { class: 'agenda section', 'aria-labelledby': 'agenda-title' }, h('div', { class: 'section-head' }, h('h2', { id: 'agenda-title' }, 'Agenda')));
    if (!days.length) { box.appendChild(h('p', { class: 'muted' }, plan.sessions.length ? 'No upcoming sessions: everything is finished.' : 'No sessions in this build yet.')); return box; }
    box.appendChild(h('ol', { class: 'agenda-list' }, days.map(function (d) {
      var ids = plan.project.byDate[d];
      return h('li', { class: 'agenda-day' + (d === today ? ' is-today' : '') },
        h('h3', { class: 'agenda-date' }, d === today ? 'Today · ' + App.v.day(d) : App.v.day(d)),
        h('ul', { class: 'sess-list' }, ids.map(function (id) { return App.v.sessionRow(plan.byId[id]); })));
    })));
    return box;
  }

  function phases(plan) {
    var nextPhase = plan.next ? plan.next.phase : null;
    var items = App.course.phases().map(function (p) {
      var ps = plan.phases[p.num] || { sessions: 0, sessionsDone: 0 };
      var mods = App.course.modules().filter(function (m) { return m.phase === p.num; });
      return { id: 'ph' + p.num, open: p.num === nextPhase, title: 'Phase ' + p.num + ': ' + p.title,
        meta: ps.sessions ? ps.sessionsDone + ' of ' + ps.sessions + ' done' : 'not in this build',
        render: function (panel) {
          panel.appendChild(h('p', { class: 'muted small' }, (p.focus ? p.focus + '. ' : '') + (p.checkpoint ? 'Checkpoint: ' + p.checkpoint + '.' : '')));
          if (!mods.length) { panel.appendChild(h('p', { class: 'muted' }, 'The modules of this phase are not in this build yet.')); return; }
          mods.forEach(function (m) {
            var mp = plan.modules[m.id] || {};
            var ss = plan.sessions.filter(function (x) { return x.module === m.id; });
            panel.appendChild(h('div', { class: 'plan-module' },
              h('div', { class: 'row row-between' }, h('h3', { class: 'row' }, UI.moduleIcon(App.course.moduleNum(m), { done: mp.complete }), h('a', { href: App.href.module(m.id) }, 'Module ' + App.course.moduleNum(m) + ': ' + App.course.moduleTitle(m))),
                h('span', { class: 'muted small' }, (mp.sessionsDone || 0) + ' of ' + ss.length + ' sessions')),
              h('ul', { class: 'sess-list' }, ss.map(function (x) { return App.v.sessionRow(x); }))));
          });
        } };
    });
    return UI.section({ title: 'Phases, modules and sessions' }, UI.accordion({ items: items, level: 3, className: 'plan-phases' }));
  }

  App.route('/plan', function (ctx) {
    var plan = App.plan();
    var P = (App.course.data().meta || {}).paces || {};
    var pace = App.state.profile.pace === 'custom' ? 'Custom' : (P[App.state.profile.pace] || {}).label || App.state.profile.pace;
    ctx.el.appendChild(h('div', { class: 'plan stack-lg stack' },
      UI.pageHead({ eyebrow: 'Plan', title: 'Your study plan', lede: U.plural(plan.sessions.length, 'session') + ' at the ' + pace + ' pace (' + plan.perWeek + ' a week). Dates are projections: finished sessions keep their dates and the rest are queued from today, so a missed day only moves them.',
        actions: [UI.button('Print the plan', { icon: 'print', onClick: function () { App.print('plan'); } }), UI.button('Export to calendar (.ics)', { icon: 'calendar', onClick: App.exportIcs })] }),
      App.v.setupCard(),
      summary(plan),
      calendar(plan),
      agenda(plan),
      milestones(plan),
      phases(plan)));
  }, { tab: 'more', title: 'Plan' });
})();
