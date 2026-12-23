/* Session (#/session/sNN): the session's steps as a saved checklist with links into the learning routes
   (#/learn/m03/l2, …/lab, …/quiz, …/review, …/checkpoint), the 25/50-minute focus timer with a 5-minute
   break, and Finish session, which logs the minutes, completes the session's lessons and moves the plan. */
(function () {
  'use strict';
  var h = U.h;

  function stepList(x) {
    var steps = App.sessions.stepsFor(x.id);
    var done = App.sessions.steps(x.id);
    var hint = h('p', { class: 'small muted', 'aria-live': 'polite' });
    function updateHint() {
      var n = App.sessions.steps(x.id).length;
      hint.textContent = n >= steps.length && steps.length ? 'All steps ticked. Finish the session below to log it and move the plan on.' : n + ' of ' + steps.length + ' steps ticked.';
    }
    var ul = h('ul', { class: 'steps-list' }, steps.map(function (st, i) {
      var id = 'step-' + x.id + '-' + i;
      var cb = h('input', { type: 'checkbox', id: id, checked: done.indexOf(i) >= 0 });
      cb.addEventListener('change', function () { App.sessions.setStep(x.id, i, cb.checked); li.classList.toggle('is-done', cb.checked); updateHint(); });
      var label = h('label', { for: id, class: 'step-label' });
      if (st.md) label.innerHTML = App.mdInline(st.label); else label.textContent = st.label;
      var extra = null;
      if (/^read:/.test(st.key)) {
        var l = App.course.lesson(st.key.slice(5));
        if (l && l.simple) extra = h('span', { class: 'step-sub small muted', html: App.mdInline(U.stripMd(l.simple).slice(0, 220) + (U.stripMd(l.simple).length > 220 ? '…' : '')) });
      }
      var li = h('li', { class: 'step' + (done.indexOf(i) >= 0 ? ' is-done' : '') }, cb,
        h('span', { class: 'step-main' }, label, st.meta ? h('span', { class: 'badge badge-muted step-meta' }, st.meta) : null, extra),
        st.href ? h('a', { class: 'btn btn-sm step-open', href: st.href, 'aria-label': 'Open: ' + U.stripMd(st.label) }, 'Open', UI.icon('chev')) : null);
      return li;
    }));
    updateHint();
    return h('div', { class: 'stack-sm stack' }, ul, hint);
  }

  function finishCard(x, plan) {
    var st = App.sessions.status(x.id);
    var rec = plan.records[x.id] || {};
    var logged = App.sessions.minutes(x.id);
    var idx = plan.sessions.indexOf(x);
    var nextUnfinished = null;
    for (var i = idx + 1; i < plan.sessions.length; i += 1) { if (!App.sessions.isFinished(plan.sessions[i].id)) { nextUnfinished = plan.sessions[i]; break; } }
    if (st === 'done' || st === 'skipped') {
      var add = h('input', { class: 'input input-sm', type: 'number', min: '1', max: '600', step: '5', id: 'add-min', value: logged ? '' : String(x.minutes), inputmode: 'numeric' });
      return h('section', { class: 'card finish-card is-finished stack', 'aria-labelledby': 'finish-title' },
        h('h2', { class: 'card-title', id: 'finish-title' }, UI.icon('check'), st === 'skipped' ? 'Tested out' : 'Session finished'),
        h('p', null, (st === 'skipped' ? 'Marked as tested out' : 'Finished') + (rec.at ? ' on ' + U.fmtDate(rec.at, { weekday: true }) : '') + '. ' +
          (logged ? U.fmtMinutes(logged) + ' logged for this session.' : 'No minutes are logged for this session yet.') + (rec.auto ? ' It counts as done because its lessons are marked complete.' : '')),
        h('div', { class: 'row' },
          nextUnfinished ? UI.button('Next: ' + App.v.sessionNo(nextUnfinished) + ' · ' + U.stripMd(nextUnfinished.title).slice(0, 60), { href: App.href.session(nextUnfinished.id), kind: 'primary', icon: 'play' }) : null,
          UI.button('Back to Today', { href: '#/today' }),
          UI.button('Reopen the session', { kind: 'ghost', icon: 'undo', onClick: function () { App.sessions.reopen(x.id); UI.toast(App.v.sessionNo(x) + ' is open again.'); App.refresh(); } })),
        h('div', { class: 'row log-more' }, UI.field('Add minutes to this session', add), UI.button('Log minutes', { size: 'sm', onClick: function () {
          var n = Math.round(+add.value || 0);
          if (n <= 0) { UI.toast('Enter the minutes to add.'); add.focus(); return; }
          App.log.addMinutes(n, { session: x.id });
          UI.toast(U.plural(n, 'minute') + ' logged.', { kind: 'ok' });
          App.refresh();
        } })));
    }
    var mins = h('input', { class: 'input', type: 'number', min: '0', max: '600', step: '5', id: 'finish-min', value: String(logged ? 0 : x.minutes), inputmode: 'numeric' });
    var finishBtn = UI.button('Finish session', { kind: 'primary', size: 'lg', icon: 'check', id: 'finish-session', onClick: function () {
      var t = App.timer.state();
      var fromTimer = 0;
      if (t.active && (!t.session || t.session === x.id)) fromTimer = App.timer.stop(true);
      var extra = Math.max(0, Math.round(+mins.value || 0));
      App.sessions.finish(x.id, { minutes: extra });
      var total = App.sessions.minutes(x.id);
      UI.toast(App.v.sessionNo(x) + ' finished. ' + (total ? U.fmtMinutes(total) + ' logged for it.' : 'No minutes logged.') + (fromTimer ? ' (' + U.plural(fromTimer, 'minute') + ' from the timer.)' : ''), { kind: 'ok' });
      App.refresh();
      var nb = document.querySelector('.finish-card .btn-primary') || document.querySelector('h1');
      if (nb) nb.focus();
    } });
    return h('section', { class: 'card finish-card stack', 'aria-labelledby': 'finish-title' },
      h('h2', { class: 'card-title', id: 'finish-title' }, UI.icon('flag'), 'Finish the session'),
      h('p', { class: 'muted small' }, logged ? U.fmtMinutes(logged) + ' already logged by the timer. Add any minutes the timer did not count.' : 'Not using the timer? Enter the minutes you studied; the planned length is filled in.'),
      h('div', { class: 'row row-top' }, UI.field(logged ? 'Extra minutes' : 'Minutes studied', mins), h('div', { class: 'finish-actions row' }, finishBtn,
        UI.button('Mark as tested out', { kind: 'ghost', onClick: function () { App.sessions.skip(x.id); UI.toast(App.v.sessionNo(x) + ' marked as tested out; the plan moves on.'); App.refresh(); } }))));
  }

  App.route('/session/:sid', function (ctx) {
    var sid = String(ctx.params.sid || '').toLowerCase();
    var x = App.sessions.get(sid);
    if (!x) {
      ctx.el.appendChild(h('div', { class: 'stack' },
        UI.pageHead({ eyebrow: 'Session', title: 'Session ' + sid + ' is not in the plan', lede: 'The plan has ' + U.plural(App.sessions.list().length, 'session') + ' in this build.' }),
        h('div', { class: 'row' }, UI.button('Open the plan', { href: '#/plan', kind: 'primary' }), UI.button('Back to Today', { href: '#/today' }))));
      return null;
    }
    var plan = App.plan();
    var idx = plan.sessions.indexOf(x);
    var prev = plan.sessions[idx - 1];
    var next = plan.sessions[idx + 1];
    var phase = App.course.phase(x.phase);
    var date = App.sessions.date(x.id);
    var st = App.sessions.status(x.id);
    var timer = App.timer.panel({ session: x.id });
    var lede = (phase ? 'Phase ' + phase.num + ': ' + phase.title + ' · ' : '') + App.v.moduleName(x.module) + ' · ' + x.minutes + ' minutes';
    ctx.el.appendChild(h('div', { class: 'session stack-lg stack' },
      UI.pageHead({ eyebrow: 'Session ' + x.n + ' of ' + plan.sessions.length + ' · ' + (App.v.KIND[x.kind] || x.kind), title: x.title, lede: lede }),
      h('div', { class: 'row' }, UI.statusLabel(date === App.today() && st === 'todo' ? 'today' : st, date === App.today() && st === 'todo' ? 'Planned for today' : null),
        date ? h('span', { class: 'muted small' }, (st === 'done' || st === 'skipped' ? 'Finished ' : 'Planned for ') + U.fmtDate(date, { weekday: true })) : null),
      h('div', { class: 'session-grid' },
        h('section', { class: 'card stack', 'aria-labelledby': 'steps-title' }, h('h2', { class: 'card-title', id: 'steps-title' }, UI.icon('list'), 'Steps'), stepList(x)),
        h('section', { class: 'card stack', 'aria-labelledby': 'timer-title' }, h('h2', { class: 'card-title', id: 'timer-title' }, UI.icon('timer'), 'Focus timer'), timer.el)),
      finishCard(x, plan),
      h('nav', { class: 'pager', 'aria-label': 'Sessions' },
        prev ? h('a', { class: 'pager-link', href: App.href.session(prev.id), rel: 'prev' }, UI.icon('chevLeft'), h('span', null, h('span', { class: 'small muted' }, 'Previous'), h('span', { class: 'pager-title' }, App.v.sessionNo(prev) + ' · ' + U.stripMd(prev.title)))) : h('span'),
        next ? h('a', { class: 'pager-link is-next', href: App.href.session(next.id), rel: 'next' }, h('span', null, h('span', { class: 'small muted' }, 'Next'), h('span', { class: 'pager-title' }, App.v.sessionNo(next) + ' · ' + U.stripMd(next.title))), UI.icon('chev')) : h('span'))));
    return function () { timer.destroy(); };
  }, { tab: 'today', nav: 'plan' });
})();
