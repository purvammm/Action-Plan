/* Round 2: quizzes built on App.qe (30-engine.js).
   #/learn/mNN/quiz (?mode=retry re-asks only the misses), #/learn/mNN/review (12 questions interleaved from the
   covered module quizzes, missed first), #/learn/mNN/checkpoint (?part=test|practical: the 20-question test in
   test mode, the practical checklist and model; the m13 checkpoint links to exam1 and its mock),
   #/practice/weekly (the weekly mixed quiz: 12 questions from the modules you have started, missed first),
   #/practice/retry (every missed question across quizzes; one attempt is saved per source quiz).
   Also the placement check: App.placement.register() opens the module quiz in test mode in a dialog and reports
   the score with App.placement.result(). App.qz.mixed(moduleIds, count, seed) builds an interleaved set. */
(function () {
  'use strict';
  var h = U.h;

  function lessonTool(tools, q, st) {
    if (!st.res || st.res.ok !== false || !q.lesson) return;
    var l = App.course.lesson(q.lesson);
    if (l) tools.appendChild(UI.button('Revise ' + (l.num ? l.num + ' ' : '') + l.title, { size: 'sm', kind: 'ghost', href: App.href.lesson(q.lesson), icon: 'learn' }));
  }
  function history(quizId, title) {
    var list = App.quiz.attempts(quizId).slice().reverse();
    if (!list.length) return null;
    return UI.section({ title: title || 'Your last attempts', meta: U.plural(list.length, 'attempt'), level: 2 }, UI.table({ caption: 'Attempts, newest first', head: ['Date', 'Score', 'Time', 'Kind'], numeric: [1, 2],
      rows: list.map(function (a) {
        return [App.lv.fmtShortDate(String(a.at || '').slice(0, 10)), a.max ? a.score + '/' + a.max + ' (' + U.pct(a.score / a.max) + ')' : '–', a.ms ? App.qe.fmtMs(a.ms) : '–', a.retry ? 'Retry incorrect' : a.mode === 'test' ? 'Test' : 'Full'];
      }) }));
  }
  function typesOf(qs) {
    var names = { single: 'single answer', multi: 'multiple answer', order: 'ordering', match: 'matching', short: 'short typed answer' };
    var seen = [];
    qs.forEach(function (q) { var t = names[q.type] || q.type; if (t && seen.indexOf(t) < 0) seen.push(t); });
    return seen.join(', ');
  }

  // Interleaved set from module quizzes, missed questions first. Returns [{ q, src }].
  function mixed(moduleIds, count, seed, extraMissQuiz) {
    var pools = [];
    var missedPools = [];
    var extra = extraMissQuiz ? App.quiz.misses(extraMissQuiz) : [];
    (moduleIds || []).forEach(function (mid, mi) {
      var m = App.course.module(mid);
      if (!m) return;
      var src = mid + '-quiz';
      var miss = App.quiz.misses(src);
      var items = (m.quiz || []).filter(function (q) { return q && q.id; }).map(function (q) { return { q: q, src: src }; });
      var order = App.qe.perm(items.length, App.qe.seedOf(seed + ':' + mid + ':' + mi)).map(function (i) { return items[i]; });
      missedPools.push(order.filter(function (x) { return miss.indexOf(x.q.id) >= 0 || extra.indexOf(x.q.id) >= 0; }));
      pools.push(order.filter(function (x) { return miss.indexOf(x.q.id) < 0 && extra.indexOf(x.q.id) < 0; }));
    });
    function roundRobin(ps) {
      var out = [];
      var i = 0;
      var left = ps.reduce(function (n, p) { return n + p.length; }, 0);
      var idx = ps.map(function () { return 0; });
      while (left > 0) {
        var p = ps[i % ps.length];
        var k = i % ps.length;
        if (idx[k] < p.length) { out.push(p[idx[k]]); idx[k] += 1; left -= 1; }
        i += 1;
      }
      return out;
    }
    return roundRobin(missedPools).concat(roundRobin(pools)).slice(0, count || 12);
  }
  function mondayOf(ymd) {
    var p = ymd.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var dow = (d.getDay() + 6) % 7;
    return U.addDays(ymd, -dow);
  }

  // ---------------------------------------------------------------- module quiz
  App.route('/learn/:module/quiz', function (ctx) {
    var m = App.lv.moduleOrNull(ctx.params.module);
    if (!m) { App.lv.notFound(ctx, 'This module is not in this build', 'There is no module "' + ctx.params.module + '" yet, so there is no quiz.'); return null; }
    var quizId = m.id + '-quiz';
    var all = (m.quiz || []).filter(function (q) { return q && q.id; });
    var retry = ctx.query.mode === 'retry';
    var misses = App.quiz.misses(quizId);
    var qs = retry ? all.filter(function (q) { return misses.indexOf(q.id) >= 0; }) : all;
    var num = App.course.moduleNum(m);
    var head = UI.pageHead({ eyebrow: 'Module ' + num + ' · ' + (retry ? 'Retry incorrect' : 'Module quiz'), title: (retry ? 'Retry: ' : 'Quiz: ') + App.course.moduleTitle(m),
      lede: retry ? (qs.length ? 'Only the ' + U.plural(qs.length, 'question') + ' you missed last time. A right answer clears the miss.' : '')
        : U.plural(all.length, 'question') + (all.length ? ' (' + typesOf(all) + ')' : '') + ' · about ' + Math.max(5, Math.round(all.length * 1.2)) + ' min. Check each answer to see why every option is right or wrong.' });
    var runner = null;
    var body;
    if (retry && !qs.length) {
      body = UI.emptyState({ title: 'No missed questions', body: 'Nothing is waiting in this quiz: every question you answered last time was right.', actions: [{ label: 'Take the whole quiz', href: App.href.quiz(m.id), primary: true }, { label: 'Module overview', href: App.href.module(m.id) }] });
    } else {
      runner = App.qe.runner({ id: quizId, questions: qs, kind: 'quiz', retry: retry, retryHref: App.href.quiz(m.id, 'retry'), extraTools: lessonTool,
        emptyTitle: 'This module has no quiz yet', againLabel: retry ? 'Retry again' : 'Take it again',
        links: [retry ? { label: 'Whole quiz', href: App.href.quiz(m.id) } : null, { label: 'Module overview', href: App.href.module(m.id) }].filter(Boolean) });
      body = runner.el;
    }
    ctx.el.appendChild(h('div', { class: 'quiz-page stack-lg stack' }, head,
      !retry && misses.length ? h('div', { class: 'card card-tint row row-between' }, h('p', null, U.plural(misses.length, 'question') + ' from your last attempts are still missed.'), UI.button('Retry incorrect', { href: App.href.quiz(m.id, 'retry'), icon: 'undo', size: 'sm' })) : null,
      body, history(quizId)));
    return function () { if (runner) runner.destroy(); };
  }, { tab: 'learn' });

  // ---------------------------------------------------------------- weekly review (in a module)
  App.route('/learn/:module/review', function (ctx) {
    var m = App.lv.moduleOrNull(ctx.params.module);
    var rv = m && m.review;
    if (!rv) { App.lv.notFound(ctx, 'No weekly review here', 'Module "' + ctx.params.module + '" has no weekly review in this build. Reviews sit in modules 2, 3, 5, 9 and 12.', [{ label: 'Weekly mixed quiz', href: '#/practice/weekly', primary: true }, { label: 'Practice', href: '#/practice' }]); return null; }
    var from = (rv.quiz && rv.quiz.from) || rv.covers || [m.id];
    var count = (rv.quiz && rv.quiz.count) || 12;
    var set = mixed(from, count, rv.id + ':' + App.today(), rv.id);
    var srcOf = {};
    set.forEach(function (x) { srcOf[x.q.id] = x.src; });
    var checkKey = 'review:' + rv.id;
    var steps = rv.steps || [];
    var runner = App.qe.runner({ id: rv.id, questions: set.map(function (x) { return x.q; }), kind: 'review', extraTools: lessonTool, summaryTitle: 'Mixed quiz finished',
      badgesFor: function (q) { var mm = App.course.module(srcOf[q.id].replace(/-quiz$/, '')); return mm ? [UI.badge('Module ' + App.course.moduleNum(mm), 'muted')] : []; },
      onFinish: function (rec, results) {
        Object.keys(results).forEach(function (qid) { if (results[qid] && srcOf[qid]) App.quiz.clearMiss(srcOf[qid], qid); });
      },
      links: [{ label: 'Retry every miss', href: App.href.retry(), icon: 'undo' }] });
    var covers = (rv.covers || from).map(function (id) { var mm = App.course.module(id); return mm ? 'module ' + App.course.moduleNum(mm) : id; }).join(' and ');
    var finishBtn = UI.button('Finish this review session', { kind: 'primary', icon: 'check', onClick: function () { App.sessions.finishItem(rv.id); App.toast('Weekly review finished and logged.', { kind: 'ok' }); } });
    ctx.el.appendChild(h('div', { class: 'review-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Module ' + App.course.moduleNum(m) + ' · Weekly review', title: rv.title || 'Weekly review', lede: 'About 60 minutes: a mixed quiz from ' + covers + ' (missed questions first), the due flashcards and your weakest topic.' }),
      steps.length ? UI.section({ title: 'Steps' }, h('ul', { class: 'list card steps-list' }, steps.map(function (s, i) {
        var cb = h('input', { type: 'checkbox', id: 'rv-step-' + i, checked: App.checks.get(checkKey, i), onchange: function () { App.checks.set(checkKey, i, cb.checked); } });
        return h('li', { class: 'step' }, cb, h('label', { for: 'rv-step-' + i, class: 'step-label', html: App.mdInline(s) }));
      }))) : null,
      UI.section({ title: 'Mixed quiz', id: 'mixed', meta: U.plural(set.length, 'question') }, runner.el),
      rv.focus ? UI.section({ title: 'Fix the weakest topic' }, h('div', { class: 'prose', html: App.md(rv.focus) }), h('p', null, h('a', { href: '#/progress' }, 'See your weakest areas on Progress'))) : null,
      rv.extra ? UI.section({ title: 'Review tasks' }, h('div', { html: App.lv.blocks(rv.extra, { idPrefix: 'rvx-' }) })) : null,
      UI.section({ title: 'Flashcards' }, h('p', null, U.plural(App.cards.due().length, 'card is', 'cards are') + ' due. ', h('a', { href: App.href.flashcards() }, 'Review them now'), '.')),
      h('div', { class: 'row' }, finishBtn), history(rv.id)));
    App.lv.hydrate(ctx.el);
    return function () { runner.destroy(); };
  }, { tab: 'learn' });

  // ---------------------------------------------------------------- checkpoint
  App.route('/learn/:module/checkpoint', function (ctx) {
    var m = App.lv.moduleOrNull(ctx.params.module);
    var cp = m && m.checkpoint;
    if (!cp) { App.lv.notFound(ctx, 'No checkpoint here', 'Module "' + ctx.params.module + '" has no checkpoint in this build. Checkpoints end each phase (modules 2, 5, 7, 11 and 13).'); return null; }
    var runner = null;
    var parts = [];
    var toc = [];
    if (cp.exam) {
      var ex = App.attempts.last('exam', cp.exam);
      parts.push(UI.section({ title: 'Full practice exam', id: 'test' }, h('div', { class: 'card stack-sm stack' },
        h('p', null, '65 questions in 130 minutes, in the style of SAA-C03, with a domain debrief at the end.'),
        ex && ex.max ? h('p', { class: 'small' }, 'Last attempt: ' + ex.score + '/' + ex.max + ' (' + U.pct(ex.score / ex.max) + ').') : null,
        h('div', { class: 'row' }, UI.button('Start practice exam', { href: App.href.exam(cp.exam), kind: 'primary', icon: 'timer' })))));
      toc.push({ id: 'test', text: 'Practice exam', level: 2 });
      if (cp.mock) {
        parts.push(UI.section({ title: 'Design review mock interview', id: 'mock' }, h('div', { class: 'card stack-sm stack' }, h('p', null, 'A timed 45-minute mock with the 1–4 rubric self-score.'),
          h('div', { class: 'row' }, UI.button('Open the mock interview', { href: App.href.mock(cp.mock), icon: 'interview' })))));
        toc.push({ id: 'mock', text: 'Mock interview', level: 2 });
      }
    } else {
      var test = (cp.test || []).filter(function (q) { return q && q.id; });
      runner = App.qe.runner({ id: cp.id, questions: test, mode: 'end', kind: 'checkpoint', extraTools: lessonTool, summaryTitle: 'Test submitted', retryHref: App.href.retry(), againLabel: 'Take the test again' });
      parts.push(UI.section({ title: 'Mixed test', id: 'test', meta: U.plural(test.length, 'question') + ' · answers are revealed when you submit' }, runner.el));
      toc.push({ id: 'test', text: 'Mixed test', level: 2 });
    }
    var pr = cp.practical;
    if (pr) {
      var key = 'practical:' + cp.id;
      var model = h('div', { class: 'qe-model card', hidden: true }, h('p', { class: 'eyebrow' }, 'Model answer · self-checked'), h('div', { class: 'prose', html: App.md(pr.model || '') }));
      var tally = h('p', { class: 'small', 'aria-live': 'polite' });
      var list = pr.checklist || [];
      function count() { tally.textContent = 'Self-checked: ' + App.checks.count(key) + ' of ' + list.length + ' items done.'; }
      var revealBtn = UI.button('Show the model answer', { onClick: function () { model.hidden = false; revealBtn.hidden = true; var t = model.querySelector('.eyebrow'); if (t) { t.setAttribute('tabindex', '-1'); t.focus(); } } });
      parts.push(UI.section({ title: 'Practical: ' + (pr.title || 'hands-on task'), id: 'practical' },
        pr.brief ? h('div', { class: 'prose', html: App.md(pr.brief) }) : null,
        pr.steps ? h('div', { html: App.lv.blocks(pr.steps, { idPrefix: 'cps-' }) }) : null,
        list.length ? h('div', { class: 'card stack-sm stack' }, h('h3', null, 'Checklist'), h('ul', { class: 'steps-list' }, list.map(function (c, i) {
          var cb = h('input', { type: 'checkbox', id: 'cp-check-' + i, checked: App.checks.get(key, i), onchange: function () { App.checks.set(key, i, cb.checked); count(); } });
          return h('li', { class: 'step' }, cb, h('label', { for: 'cp-check-' + i, class: 'step-label', html: App.mdInline(c) }));
        })), tally) : null,
        h('p', { class: 'small muted' }, 'Do the task and tick the checklist before you look at the model: the comparison is the learning.'),
        h('div', { class: 'row' }, revealBtn), model));
      toc.push({ id: 'practical', text: 'Practical', level: 2 });
      setTimeout(count, 0);
    }
    var phase = App.course.phaseOf(m);
    ctx.el.appendChild(h('div', { class: 'checkpoint-page stack-lg stack' },
      UI.pageHead({ eyebrow: (phase ? 'Phase ' + phase.num + ' · ' : '') + 'Checkpoint', title: cp.title || 'Checkpoint', lede: phase && phase.checkpoint ? phase.checkpoint + '.' : 'A mixed test and a practical task: evidence that you can do it, not just recognise it.' }),
      parts,
      h('div', { class: 'card row row-between' }, h('p', { class: 'small' }, 'Finishing the checkpoint logs the session and completes the phase in your plan.'),
        UI.button('Finish the checkpoint', { kind: 'primary', icon: 'flag', onClick: function () { App.sessions.finishItem(cp.id); App.toast('Checkpoint finished and logged.', { kind: 'ok' }); } })),
      cp.exam ? null : history(cp.id)));
    App.onThisPage(toc);
    App.lv.hydrate(ctx.el);
    if (ctx.query.part) App.lv.scrollToPart(ctx, ctx.query.part);
    return function () { if (runner) runner.destroy(); };
  }, { tab: 'learn' });

  // ---------------------------------------------------------------- weekly mixed quiz
  function coveredModules() {
    var mods = App.course.modules();
    var started = mods.filter(function (m) { var c = App.lessons.count(m.id); return c.done > 0 && (m.quiz || []).length; });
    if (started.length) return started.map(function (m) { return m.id; });
    return mods.filter(function (m) { return (m.quiz || []).length; }).slice(0, 1).map(function (m) { return m.id; });
  }
  App.route('/practice/weekly', function (ctx) {
    var week = mondayOf(App.today());
    var id = 'weekly-' + week;
    var mods = coveredModules();
    var set = mixed(mods, 12, id);
    var srcOf = {};
    set.forEach(function (x) { srcOf[x.q.id] = x.src; });
    var runner = App.qe.runner({ id: id, questions: set.map(function (x) { return x.q; }), kind: 'weekly', extraTools: lessonTool, summaryTitle: 'Weekly quiz finished', emptyTitle: 'No quiz questions yet', emptyBody: 'The weekly quiz draws on the module quizzes; they appear when the modules are in the course.',
      badgesFor: function (q) { var mm = App.course.module(String(srcOf[q.id]).replace(/-quiz$/, '')); return mm ? [UI.badge('Module ' + App.course.moduleNum(mm), 'muted')] : []; },
      onFinish: function (rec, results) { Object.keys(results).forEach(function (qid) { if (results[qid] && srcOf[qid]) App.quiz.clearMiss(srcOf[qid], qid); }); },
      links: [{ label: 'Retry every miss', href: App.href.retry(), icon: 'undo' }] });
    ctx.el.appendChild(h('div', { class: 'weekly-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Practice · week of ' + App.lv.fmtShortDate(week), title: 'Weekly mixed quiz',
        lede: '12 questions interleaved from ' + (mods.length ? 'modules ' + mods.map(function (x) { return App.course.moduleNum(App.course.module(x)); }).join(', ') : 'the modules you have started') + ', with the ones you missed first. Mixing topics feels harder and works better.' }),
      runner.el, history(id, 'This week’s attempts')));
    return function () { runner.destroy(); };
  }, { tab: 'practice', title: 'Weekly mixed quiz' });

  // ---------------------------------------------------------------- retry every miss
  App.href.retry = function () { return '#/practice/retry'; };
  App.route('/practice/retry', function (ctx) {
    var misses = App.quiz.misses();
    var srcOf = {};
    var qs = [];
    misses.forEach(function (x) {
      var r = App.course.question(x.q);
      if (!r || !r.q || srcOf[x.q]) return;
      srcOf[x.q] = x.quiz;
      qs.push(r.q);
    });
    var runner = qs.length ? App.qe.runner({ id: 'retry', questions: qs, kind: 'retry', retry: true, groupOf: function (q) { return srcOf[q.id]; }, extraTools: lessonTool, summaryTitle: 'Retry finished', againLabel: 'Retry what is left',
      badgesFor: function (q) { return [UI.badge(srcOf[q.id], 'muted')]; } }) : null;
    ctx.el.appendChild(h('div', { class: 'retry-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Practice', title: 'Retry incorrect', lede: qs.length ? U.plural(qs.length, 'question') + ' you missed, from every quiz. A right answer clears the miss; a wrong one keeps it here.' : '' }),
      runner ? runner.el : UI.emptyState({ title: 'Nothing to retry', body: 'Missed questions from quizzes, reviews and checkpoints collect here until you answer them correctly.', actions: [{ label: 'Practice', href: '#/practice', primary: true }, { label: 'Weekly mixed quiz', href: '#/practice/weekly' }] })));
    return function () { if (runner) runner.destroy(); };
  }, { tab: 'practice', title: 'Retry incorrect' });

  // ---------------------------------------------------------------- placement check (fulfils App.placement)
  App.placement.register(function (moduleId) {
    var m = App.course.module(moduleId);
    var qs = ((m && m.quiz) || []).filter(function (q) { return q && q.id; });
    if (!qs.length) { App.toast('This module has no quiz yet, so there is no placement check.', { kind: 'warn' }); return null; }
    var runner = App.qe.runner({ id: 'placement-' + moduleId, questions: qs, mode: 'end', kind: 'placement', againHref: false, makeCard: true, summaryTitle: 'Placement check finished',
      onFinish: function (rec, results, ms, summary) {
        var ids = Object.keys(results);
        var score = ids.filter(function (k) { return results[k]; }).length;
        var res = App.placement.result(moduleId, { score: score, max: qs.length });
        var passed = res ? res.passed : score / qs.length >= App.placement.PASS;
        summary.appendChild(h('p', { class: 'placement-verdict' }, UI.statusLabel(passed ? 'done' : 'partial', passed ? 'Passed (80% or more): the module’s lessons are marked as tested out and their sessions are skipped in your plan. You can still open any lesson.' : 'Below 80%: take the lessons. The questions you missed show you where to start.')));
      } });
    var dlg = UI.dialog({ title: 'Placement check: ' + App.course.moduleTitle(m), wide: true, className: 'placement-dlg',
      body: h('div', { class: 'stack' }, h('p', { class: 'small muted' }, 'The module quiz as a test: answer every question, then submit. 80% or more marks the module’s lessons as tested out.'), runner.el),
      actions: [{ label: 'Close', value: 'close' }] });
    return dlg;
  });

  App.qz = { mixed: mixed, history: history, lessonTool: lessonTool, mondayOf: mondayOf, coveredModules: coveredModules };
})();
