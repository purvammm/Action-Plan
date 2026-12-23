/* Helpers shared by the core views (and available to round 2 as App.v): session labels and steps, rows
   for session lists, date labels and the "set up your plan" card. Also App.sessions.stepsFor(sid), the
   checklist of a session built from its kind (read, try it, quick questions, lab steps, quiz, review). */
(function () {
  'use strict';
  var h = U.h;
  var KIND = { lesson: 'Lesson', lab: 'Lab', review: 'Weekly review', checkpoint: 'Checkpoint' };
  var KIND_BADGE = { lesson: 'muted', lab: 'accent', review: 'info', checkpoint: 'warn' };

  function sessionNo(x) { return 'S' + (x.n < 10 ? '0' + x.n : x.n); }
  function itemOf(x) { return App.course.item(x.items[0]); }
  function moduleOf(x) { return App.course.module(x.module); }
  function moduleName(mid) { var m = App.course.module(mid); return m ? 'Module ' + App.course.moduleNum(m) + ': ' + App.course.moduleTitle(m) : mid; }

  // Short weekday-and-date label; the year appears only when it is not this year.
  function day(ymd) { return ymd ? U.fmtDay(ymd, +App.today().slice(0, 4)) : 'no date'; }

  // The checklist for a session. Each step: { key, label, href, md: bool, meta }
  function stepsFor(sid) {
    var x = App.sessions.get(sid);
    if (!x) return [];
    var steps = [];
    var m = moduleOf(x);
    var it = itemOf(x);
    var obj = it ? it.obj : null;
    if (x.kind === 'lesson') {
      x.items.forEach(function (id) {
        var l = App.course.lesson(id);
        var name = l ? (l.num ? l.num + ' ' : '') + l.title : id;
        steps.push({ key: 'read:' + id, label: 'Read ' + name, href: App.href.lesson(id), meta: l && l.minutes ? l.minutes + ' min' : null });
        steps.push({ key: 'try:' + id, label: 'Try it' + (l && l.tryIt && l.tryIt.length ? ': ' + U.plural(l.tryIt.length, 'task') : ''), href: App.href.lesson(id, 'try') });
        steps.push({ key: 'quick:' + id, label: 'Answer the quick questions' + (l && l.quick && l.quick.length ? ' (' + l.quick.length + ')' : ''), href: App.href.lesson(id, 'quick') });
      });
      steps.push({ key: 'cards', label: 'Review the flashcards that are due', href: App.href.flashcards() });
    } else if (x.kind === 'lab') {
      var lab = obj || {};
      var hourly = lab.billing && lab.billing.hourly;
      steps.push({ key: 'setup', label: hourly ? 'Read the billing warning and start the ' + (lab.billing.timerMinutes || 50) + '-minute timer' : 'Read the goal and do the setup', href: App.href.lab(x.module, 'setup') });
      steps.push({ key: 'steps', label: 'Work through the lab steps' + (lab.steps && lab.steps.length ? ' (' + lab.steps.length + ')' : ''), href: App.href.lab(x.module, 'steps') });
      steps.push({ key: 'verify', label: 'Verify the result (verify.sh)', href: App.href.lab(x.module, 'verify') });
      steps.push({ key: 'cleanup', label: 'Clean up (cleanup.sh, then the sweep)', href: App.href.lab(x.module, 'cleanup') });
      steps.push({ key: 'reflect', label: 'Answer the reflection question', href: App.href.lab(x.module, 'reflection') });
      if (m && m.quiz && m.quiz.length) steps.push({ key: 'quiz', label: 'Take the module quiz (' + U.plural(m.quiz.length, 'question') + ')', href: App.href.quiz(x.module) });
    } else if (x.kind === 'review') {
      var rv = obj || {};
      var covers = (rv.covers || [x.module]).map(function (id) { var mm = App.course.module(id); return mm ? 'module ' + App.course.moduleNum(mm) : id; }).join(' and ');
      steps.push({ key: 'mixed', label: 'Mixed quiz: ' + ((rv.quiz && rv.quiz.count) || 12) + ' questions from ' + covers + ', missed questions first', href: App.href.review(x.module) });
      if (rv.steps && rv.steps.length) rv.steps.forEach(function (s, i) { steps.push({ key: 'step:' + i, label: s, md: true, href: App.href.review(x.module) }); });
      else steps.push({ key: 'weak', label: 'Fix your weakest topic', href: '#/progress' });
      steps.push({ key: 'cards', label: 'Review the flashcards that are due', href: App.href.flashcards() });
    } else if (x.kind === 'checkpoint') {
      var cp = obj || {};
      if (cp.exam) {
        steps.push({ key: 'exam', label: 'Full practice exam: 65 questions in 130 minutes', href: App.href.exam(cp.exam) });
        if (cp.mock) steps.push({ key: 'mock', label: 'Design review mock interview (45 minutes)', href: App.href.mock(cp.mock) });
      } else {
        steps.push({ key: 'test', label: 'Mixed test (' + U.plural((cp.test && cp.test.length) || 20, 'question') + ')', href: App.href.checkpoint(x.module, 'test') });
      }
      if (cp.practical) {
        steps.push({ key: 'practical', label: 'Practical: ' + (cp.practical.title || 'the hands-on task'), href: App.href.checkpoint(x.module, 'practical') });
        steps.push({ key: 'selfcheck', label: 'Self-check against the checklist and the model answer', href: App.href.checkpoint(x.module, 'practical') });
      }
    }
    return steps;
  }
  App.sessions.stepsFor = stepsFor;

  function statusOf(x) { return App.sessions.status(x.id); }

  // A row for session lists: number, title (link to the session), kind, date and status.
  function sessionRow(x, o) {
    o = o || {};
    var st = statusOf(x);
    var date = App.sessions.date(x.id);
    var when = st === 'done' || st === 'skipped' ? (date ? day(date) : '') : (date ? day(date) : 'not scheduled');
    var isToday = date === App.today() && st !== 'done' && st !== 'skipped';
    return h('li', { class: 'sess-row' + (isToday ? ' is-today' : '') + (st === 'done' || st === 'skipped' ? ' is-finished' : '') },
      h('a', { class: 'sess-link', href: App.href.session(x.id) },
        h('span', { class: 'sess-num' }, sessionNo(x)),
        h('span', { class: 'sess-main' }, h('span', { class: 'sess-title' }, x.title),
          h('span', { class: 'sess-meta' }, (KIND[x.kind] || x.kind) + ' · ' + x.minutes + ' min' + (o.module ? ' · ' + moduleName(x.module) : ''), o.badge ? ' ' : null, o.badge || null)),
        h('span', { class: 'sess-when' }, h('time', { datetime: date || null }, when)),
        UI.statusLabel(isToday ? 'today' : st === 'todo' ? 'todo' : st, isToday ? 'Today' : null)));
  }

  function kindBadge(kind) { return UI.badge(KIND[kind] || kind, KIND_BADGE[kind] || 'muted'); }

  // Shown on screens that need a plan when the learner has not finished the first-run setup.
  function setupCard() {
    if (App.state.profile.setup) return null;
    return h('div', { class: 'card card-tint row row-between' },
      h('div', { class: 'grow' }, h('h2', { class: 'card-title' }, UI.icon('route'), 'Set up your study plan'),
        h('p', { class: 'muted small' }, 'Pick a start date and a pace; the plan, the dates and the streak follow from them. It takes a minute and you can change it later.')),
      UI.button('Set up the plan', { href: '#/welcome', kind: 'primary' }));
  }

  App.v = { KIND: KIND, sessionNo: sessionNo, moduleName: moduleName, day: day, sessionRow: sessionRow, kindBadge: kindBadge, setupCard: setupCard, itemOf: itemOf, moduleOf: moduleOf };
})();
