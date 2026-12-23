/* Today (#/today): day number and date, phase and module, the sessions due today at the chosen pace, due
   flashcards and retries, the "never miss twice" streak, minutes today, Start session, the two-line
   end-of-day note and, after missed days, the Welcome back card (continue, mark the days as rest, or a
   15-minute catch-up review). */
(function () {
  'use strict';
  var h = U.h;

  function greeting() { var hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'; }
  function weekStart(ymd) { var k = Schedule.dayKey(ymd); var back = (Schedule.WEEK.indexOf(k) + 7) % 7; return Schedule.addDays(ymd, -back); }

  function welcomeBack(plan) {
    var s = App.state;
    var missed = plan.missed || [];
    if (!s.profile.setup || !missed.length || s.ui.wb === App.today() || !plan.next) return null;
    var name = s.profile.name;
    var list = missed.length <= 4 ? missed.map(App.v.day).join(', ') : App.v.day(missed[0]) + ' to ' + App.v.day(missed[missed.length - 1]);
    function dismiss() { App.update(function (st) { st.ui.wb = App.today(); }, 'ui'); }
    var next = plan.todayIds[0] ? App.sessions.get(plan.todayIds[0]) : plan.next;
    return h('section', { class: 'card card-tint welcome-back', 'aria-labelledby': 'wb-title' },
      h('h2', { class: 'card-title', id: 'wb-title' }, UI.icon('route'), 'Welcome back, ' + name),
      h('p', null, 'You missed ' + U.plural(missed.length, 'planned day') + ' (' + list + '). Nothing is lost: the plan has moved its dates forward. How would you like to restart?'),
      h('div', { class: 'row' },
        UI.button('Continue with ' + App.v.sessionNo(next), { kind: 'primary', icon: 'play', onClick: function () { dismiss(); App.navigate(App.href.session(next.id)); } }),
        UI.button('Mark ' + (missed.length === 1 ? 'that day' : 'those days') + ' as rest', { onClick: function () {
          App.log.setRest(missed, true);
          dismiss();
          UI.toast(U.plural(missed.length, 'day') + ' marked as rest. Your streak is safe.', { kind: 'ok' });
          App.refresh();
        } }),
        UI.button('15-minute catch-up review', { icon: 'timer', onClick: function () {
          dismiss();
          App.timer.start({ minutes: 15, label: 'Catch-up review' });
          App.navigate(App.href.flashcards());
        } }),
        UI.button('Not now', { kind: 'ghost', onClick: function () { dismiss(); App.refresh(); } })));
  }

  function sessionsCard(plan) {
    var ids = plan.todayIds;
    var body = h('div', { class: 'stack' });
    var startId = ids[0] || (plan.next && plan.next.id);
    if (!plan.sessions.length) {
      body.appendChild(UI.emptyState({ compact: true, level: 3, title: 'No sessions yet', body: 'The plan is built from the course modules, and none are in this build yet.', actions: [{ label: 'Open Learn', href: '#/learn' }] }));
    } else if (!plan.next) {
      body.appendChild(UI.emptyState({ compact: true, level: 3, title: 'You finished the course plan', body: 'Every session is done. Keep your flashcards going and book the exam when both practice exams are at 80% or more.',
        actions: [{ label: 'Flashcards', href: App.href.flashcards(), primary: true }, { label: 'Progress', href: '#/progress' }] }));
    } else if (ids.length) {
      body.appendChild(h('ul', { class: 'sess-list' }, ids.map(function (id) { return App.v.sessionRow(App.sessions.get(id)); })));
    } else {
      var nd = App.sessions.date(plan.next.id);
      var why = plan.startsIn > 0 ? 'Your plan starts on ' + App.v.day(App.state.profile.startDate) + '.' : (plan.week[Schedule.dayKey(App.today())] ? 'You are ahead of the plan today.' : 'Today is a rest day in your plan.');
      body.appendChild(h('p', { class: 'muted' }, why + ' Next: ' + App.v.sessionNo(plan.next) + ' on ' + (nd ? App.v.day(nd) : 'a later day') + '.'));
      body.appendChild(h('ul', { class: 'sess-list' }, App.v.sessionRow(plan.next)));
    }
    if (startId) {
      var cur = App.sessions.get(startId);
      var started = App.sessions.status(startId) === 'partial';
      body.appendChild(h('div', { class: 'row' },
        UI.button(started ? 'Continue session' : (ids.length ? 'Start session' : 'Start it now'), { href: App.href.session(startId), kind: 'primary', size: 'lg', icon: 'play', id: 'start-session' }),
        h('span', { class: 'muted small' }, App.v.sessionNo(cur) + ' · ' + cur.minutes + ' min')));
    }
    return h('section', { class: 'card stack', 'aria-labelledby': 'today-sessions' }, h('h2', { class: 'card-title', id: 'today-sessions' }, UI.icon('calendar'), ids.length > 1 ? 'Today’s sessions' : 'Today’s session'), body);
  }

  function reviewsCard() {
    var due = App.cards.due().length;
    var deck = App.state ? Object.keys(App.state.cards).length : 0;
    var miss = App.quiz.misses().length;
    return h('section', { class: 'card stack', 'aria-labelledby': 'today-reviews' },
      h('h2', { class: 'card-title', id: 'today-reviews' }, UI.icon('cards'), 'Due reviews'),
      h('div', { class: 'stats' },
        UI.stat('Flashcards due', String(due), deck ? 'of ' + U.plural(deck, 'card') + ' in your deck' : 'Cards join the deck when you complete a lesson'),
        UI.stat('Questions to retry', String(miss), miss ? 'missed in quizzes' : 'none waiting')),
      h('div', { class: 'row' },
        UI.button(due ? 'Review ' + U.plural(due, 'card') : 'Open flashcards', { href: App.href.flashcards(), kind: due ? 'primary' : null, icon: 'cards' }),
        miss ? UI.button('Retry ' + U.plural(miss, 'question'), { href: App.href.retry(), icon: 'undo' }) : null));
  }

  function statsRow(plan) {
    var st = plan.streak;
    var today = App.today();
    var ws = weekStart(today);
    var doneWeek = 0;
    Object.keys(plan.records).forEach(function (id) { var r = plan.records[id]; if (r.status === 'done' && r.at >= ws && r.at <= today) doneWeek += 1; });
    var minutes = App.log.minutes();
    var todaySessions = (App.log.day().sessions || []).length;
    var streakSub = st.atRisk ? 'You missed your last planned day: study today to keep it.' : st.current ? 'Best: ' + U.plural(st.best, 'day') + '. One missed day is fine; two in a row reset it.' : 'Study today to start one. Never miss twice.';
    return h('div', { class: 'grid-3' },
      h('div', { class: 'card stat-card' + (st.atRisk ? ' is-risk' : '') }, UI.stat('Streak', String(st.current), streakSub, { unit: st.current === 1 ? ' day' : ' days' })),
      h('div', { class: 'card stat-card' }, UI.stat('Minutes today', String(minutes), todaySessions ? U.plural(todaySessions, 'session') + ' worked on today' : 'Logged by the focus timer and when you finish a session', { unit: ' min' })),
      h('div', { class: 'card stat-card' }, UI.stat('This week', doneWeek + ' / ' + plan.perWeek, 'sessions finished / planned at your pace')));
  }

  function noteCard() {
    var ta = h('textarea', { class: 'textarea note-2', rows: '2', maxlength: '400', id: 'day-note', placeholder: 'What did you learn today, and what will you do first tomorrow?' });
    ta.value = App.log.note();
    var status = h('span', { class: 'small muted', 'aria-live': 'polite' });
    var save = U.debounce(function () { App.log.setNote(ta.value); status.textContent = 'Saved.'; }, 500);
    ta.addEventListener('input', function () { status.textContent = ''; save(); });
    ta.addEventListener('blur', function () { if (ta.value !== App.log.note()) { App.log.setNote(ta.value); status.textContent = 'Saved.'; } });
    return h('section', { class: 'card stack-sm stack', 'aria-labelledby': 'note-title' },
      h('h2', { class: 'card-title', id: 'note-title' }, UI.icon('notes'), h('label', { for: 'day-note' }, 'End-of-day note')),
      h('p', { class: 'muted small' }, 'Two lines are enough. They stay in your daily log on this device.'), ta, status);
  }

  function comingUp(plan) {
    var ids = [];
    for (var i = 0; i < plan.sessions.length && ids.length < 4; i += 1) {
      var x = plan.sessions[i];
      if (App.sessions.isFinished(x.id) || plan.todayIds.indexOf(x.id) >= 0 || (plan.next && x.id === plan.next.id && !plan.todayIds.length)) continue;
      ids.push(x);
    }
    if (!ids.length) return null;
    return UI.section({ title: 'Coming up', meta: h('a', { href: '#/plan' }, 'Full plan') }, h('ul', { class: 'sess-list' }, ids.map(function (x) { return App.v.sessionRow(x); })));
  }

  App.route('/today', function (ctx) {
    var s = App.state;
    var plan = App.plan();
    var ref = plan.todayIds[0] ? App.sessions.get(plan.todayIds[0]) : plan.next;
    var phase = ref ? App.course.phase(ref.phase) : null;
    var eyebrow = (plan.startsIn > 0 ? 'Starts in ' + U.plural(plan.startsIn, 'day') : 'Day ' + plan.dayNumber) + ' · ' + U.fmtDate(App.today(), { weekday: true, long: true });
    var where = ref ? (phase ? 'Phase ' + phase.num + ': ' + phase.title + ' · ' : '') + App.v.moduleName(ref.module) : (plan.sessions.length ? 'All sessions are finished.' : 'Your study plan appears here.');
    var finish = plan.finish ? 'Projected finish: ' + U.fmtDate(plan.finish, { weekday: true }) + '.' : '';
    var ot = App.v.onTrackText(plan.onTrack);
    ctx.el.appendChild(h('div', { class: 'today stack-lg stack' },
      UI.pageHead({ eyebrow: eyebrow, title: greeting() + ', ' + s.profile.name, lede: where }),
      App.v.setupCard(),
      welcomeBack(plan),
      h('div', { class: 'grid-2' }, sessionsCard(plan), reviewsCard()),
      statsRow(plan),
      (finish || ot) ? h('p', { class: 'muted small' }, UI.icon('flag'), ' ', finish, ot ? ' ' + ot : '', ' ', h('a', { href: '#/plan' }, 'Open the plan')) : null,
      noteCard(),
      comingUp(plan)));
  }, { tab: 'today', title: 'Today' });
})();
