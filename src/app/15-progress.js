/* Progress (#/progress): overall and per-module completion, mastery (quiz accuracy from the latest answer
   to each question, flashcard retention from the review history), hours logged, a 12-week activity
   heatmap, the weakest areas with links to fix them, and SAA-C03 readiness by domain against the exam
   weights (30/26/24/20) with the booking rule (both practice exams at 80% or more). */
(function () {
  'use strict';
  var h = U.h;

  function retentionFor(moduleId) {
    var cards = App.state.cards;
    var n = 0;
    var again = 0;
    Object.keys(cards).forEach(function (id) {
      if (moduleId && id.indexOf(moduleId + '-') !== 0) return;
      n += cards[id].n || 0;
      again += cards[id].again || 0;
    });
    return { reviews: n, rate: n ? 1 - again / n : null };
  }
  function missesFor(moduleId) {
    return App.quiz.misses().filter(function (x) { return x.q.indexOf(moduleId + '-') === 0; }).length;
  }

  function overview(plan) {
    var lc = App.lessons.count();
    var total = plan.sessions.length;
    var done = total - plan.remaining;
    var mins = App.log.total();
    var days = 0;
    Object.keys(App.state.log).forEach(function (d) { var e = App.state.log[d]; if (e.min || (e.sessions && e.sessions.length) || e.act) days += 1; });
    var acc = App.quiz.accuracy();
    var ret = retentionFor(null);
    return h('section', { class: 'card', 'aria-label': 'Overview' },
      h('div', { class: 'row row-top progress-overview' },
        UI.progressRing(lc.total ? lc.done / lc.total : 0, { label: 'Lessons completed', text: lc.total ? U.pct(lc.done / lc.total) : '–', sub: lc.done + ' of ' + lc.total + ' lessons', size: 120, stroke: 9, large: true }),
        h('div', { class: 'stats grow' },
          UI.stat('Sessions finished', done + ' / ' + total, plan.remaining ? 'projected finish ' + (plan.finish ? App.v.day(plan.finish) : 'not known') : 'plan complete'),
          UI.stat('Hours logged', (Math.floor(mins / 60)) + ' h ' + (mins % 60) + ' min', 'over ' + U.plural(days, 'study day')),
          UI.stat('Quiz accuracy', acc.total ? U.pct(acc.pct) : '–', acc.total ? acc.correct + ' of ' + U.plural(acc.total, 'question') + ' right on the latest try' : 'take a quiz to see it'),
          UI.stat('Flashcard retention', ret.rate == null ? '–' : U.pct(ret.rate), ret.reviews ? U.plural(ret.reviews, 'review') + ' (Again counts as forgotten)' : 'review cards to see it'))));
  }

  function moduleTable(plan) {
    var mods = App.course.modules();
    if (!mods.length) return UI.section({ title: 'By module' }, UI.emptyState({ compact: true, level: 3, title: 'No modules yet', body: 'Module progress appears here when the modules are in the course.' }));
    var rows = mods.map(function (m) {
      var lc = App.lessons.count(m.id);
      var mp = plan.modules[m.id] || {};
      var acc = App.quiz.accuracy(m.id);
      var ret = retentionFor(m.id);
      return [h('a', { href: App.href.module(m.id) }, App.course.moduleNum(m) + '. ' + App.course.moduleTitle(m)),
        UI.progressBar(lc.total ? lc.done / lc.total : 0, { label: 'Lessons in module ' + App.course.moduleNum(m), text: lc.done + '/' + lc.total, small: true, ok: lc.total > 0 && lc.done === lc.total, showLabel: true }),
        (mp.sessionsDone || 0) + '/' + (mp.sessions || 0),
        acc.total ? U.pct(acc.pct) : '–',
        ret.rate == null ? '–' : U.pct(ret.rate)];
    });
    return UI.section({ title: 'By module', meta: 'Accuracy uses your latest answer to each question.' },
      UI.table({ caption: 'Completion and mastery by module', head: ['Module', 'Lessons', 'Sessions', 'Quiz accuracy', 'Card retention'], rows: rows, numeric: [2, 3, 4], className: 'progress-table' }));
  }

  function heatmap() {
    var today = App.today();
    var k = Schedule.dayKey(today);
    var mondayThisWeek = Schedule.addDays(today, -((Schedule.WEEK.indexOf(k) + 7) % 7));
    var start = Schedule.addDays(mondayThisWeek, -77);
    var cell = 14;
    var gap = 3;
    var left = 30;
    var top = 18;
    var weeks = 12;
    var w = left + weeks * (cell + gap);
    var hgt = top + 7 * (cell + gap);
    var parts = [];
    var activeDays = 0;
    var totalMin = 0;
    var best = { d: null, m: 0 };
    var lastMonth = -1;
    for (var wk = 0; wk < weeks; wk += 1) {
      var monday = Schedule.addDays(start, wk * 7);
      var mon = +monday.slice(5, 7);
      if (mon !== lastMonth) { parts.push('<text class="hm-label" x="' + (left + wk * (cell + gap)) + '" y="11">' + U.MONTHS[mon - 1].slice(0, 3) + '</text>'); lastMonth = mon; }
      for (var dIdx = 0; dIdx < 7; dIdx += 1) {
        var d = Schedule.addDays(monday, dIdx);
        if (d > today) continue;
        var e = App.state.log[d] || {};
        var m = e.min || 0;
        var act = m || (e.sessions && e.sessions.length) || e.act;
        if (act) activeDays += 1;
        totalMin += m;
        if (m > best.m) best = { d: d, m: m };
        var lvl = m >= 120 ? 4 : m >= 60 ? 3 : m >= 30 ? 2 : (m > 0 || act) ? 1 : 0;
        var label = U.fmtDate(d, { weekday: true }) + ': ' + (m ? U.fmtMinutes(m) : act ? 'studied (no minutes logged)' : e.rest ? 'rest day' : 'no study');
        parts.push('<rect class="hm-' + lvl + (d === today ? ' hm-today' : '') + '" x="' + (left + wk * (cell + gap)) + '" y="' + (top + dIdx * (cell + gap)) + '" width="' + cell + '" height="' + cell + '" rx="3"><title>' + U.esc(label) + '</title></rect>');
      }
    }
    ['Mon', 'Wed', 'Fri', 'Sun'].forEach(function (lab, i) { parts.push('<text class="hm-label" x="0" y="' + (top + (i * 2) * (cell + gap) + 11) + '">' + lab + '</text>'); });
    var summary = 'Activity over the last 12 weeks: ' + U.plural(activeDays, 'study day') + ', ' + U.fmtMinutes(totalMin) + ' logged' + (best.d ? '; longest day ' + U.fmtDate(best.d) + ' with ' + U.fmtMinutes(best.m) : '') + '.';
    var svg = UI.svgFrom('<svg class="heatmap" viewBox="0 0 ' + w + ' ' + hgt + '" width="' + w + '" height="' + hgt + '" role="img" aria-label="' + U.esc(summary) + '">' + parts.join('') + '</svg>');
    var legend = h('div', { class: 'hm-legend', 'aria-hidden': 'true' }, h('span', null, 'Less'), [0, 1, 2, 3, 4].map(function (l) { return h('span', { class: 'hm-swatch hm-s' + l }); }), h('span', null, 'More (2 h or more)'));
    return UI.section({ title: 'Activity, last 12 weeks', meta: U.plural(activeDays, 'study day') + ' · ' + U.fmtMinutes(totalMin) },
      h('div', { class: 'card heatmap-card' }, h('div', { class: 'heatmap-scroll' }, svg), legend, h('p', { class: 'small muted' }, summary)));
  }

  function weakest() {
    var out = [];
    App.course.modules().forEach(function (m) {
      var acc = App.quiz.accuracy(m.id);
      var ret = retentionFor(m.id);
      var miss = missesFor(m.id);
      var scores = [];
      if (acc.total >= 3) scores.push(acc.pct);
      if (ret.reviews >= 5) scores.push(ret.rate);
      if (!scores.length && !miss) return;
      var score = scores.length ? Math.min.apply(null, scores) : 0.79;
      if (score >= 0.8 && !miss) return;
      out.push({ m: m, acc: acc, ret: ret, miss: miss, score: score });
    });
    out.sort(function (a, b) { return a.score - b.score || b.miss - a.miss; });
    var saa = App.saa.stats();
    var weakDomain = Object.keys(saa.byDomain).map(function (k) { return saa.byDomain[k]; }).filter(function (d) { return d.n >= 5 && d.pct < 0.75; }).sort(function (a, b) { return a.pct - b.pct; })[0];
    var body;
    if (!out.length && !weakDomain) {
      body = UI.emptyState({ compact: true, level: 3, title: 'No weak spots found yet', body: 'They appear after a few quiz answers or flashcard reviews: any module below 80% shows up here with a way to fix it.',
        actions: [{ label: 'Practice', href: '#/practice' }] });
    } else {
      body = h('ul', { class: 'list card' }, out.slice(0, 4).map(function (w) {
        var why = [];
        if (w.acc.total) why.push('quiz accuracy ' + U.pct(w.acc.pct) + ' (' + w.acc.correct + ' of ' + w.acc.total + ')');
        if (w.ret.reviews) why.push('card retention ' + U.pct(w.ret.rate));
        if (w.miss) why.push(U.plural(w.miss, 'question') + ' to retry');
        return h('li', { class: 'stack-sm stack' }, h('span', { class: 'item-title' }, 'Module ' + App.course.moduleNum(w.m) + ': ' + App.course.moduleTitle(w.m)),
          h('span', { class: 'item-meta' }, why.join(' · ')),
          h('span', { class: 'row' },
            w.miss ? UI.button('Retry incorrect', { size: 'sm', kind: 'primary', href: App.href.quiz(w.m.id, 'retry') }) : UI.button('Retake the quiz', { size: 'sm', kind: 'primary', href: App.href.quiz(w.m.id) }),
            UI.button('Review the lessons', { size: 'sm', href: App.href.module(w.m.id) }),
            UI.button('Flashcards', { size: 'sm', href: App.href.flashcards() })));
      }).concat(weakDomain ? [h('li', { class: 'stack-sm stack' }, h('span', { class: 'item-title' }, 'SAA domain ' + weakDomain.domain + ': ' + weakDomain.title),
        h('span', { class: 'item-meta' }, 'practice accuracy ' + U.pct(weakDomain.pct) + ' over ' + U.plural(weakDomain.n, 'question')),
        h('span', { class: 'row' }, UI.button('Practise this domain', { size: 'sm', kind: 'primary', href: '#/practice/saa?focus=domain-' + weakDomain.domain })))] : []));
    }
    return UI.section({ title: 'Weakest areas', meta: 'Below 80% on quizzes or flashcards' }, body);
  }

  function saaReadiness() {
    var s = App.saa.stats();
    var C = App.course.data();
    var have = (C.saa || []).length;
    var rows = Object.keys(s.byDomain).map(function (k) {
      var d = s.byDomain[k];
      return [d.domain + '. ' + d.title, d.weight + '%', String(d.n), d.pct == null ? '–' : U.pct(d.pct),
        UI.progressBar(d.pct || 0, { label: 'Domain ' + d.domain + ' accuracy', showLabel: false, small: true, ok: d.pct >= 0.8, valueText: d.pct == null ? 'no answers yet' : U.pct(d.pct) })];
    });
    var weighted = 0;
    var wsum = 0;
    Object.keys(s.byDomain).forEach(function (k) { var d = s.byDomain[k]; if (d.pct != null) { weighted += d.pct * d.weight; wsum += d.weight; } });
    function examLine(id, name) {
      var e = s.exams[id];
      return h('li', null, h('span', { class: 'item-title' }, name + ': '), e.attempts ? (e.partialOnly ? 'best ' + U.pct(e.bestAny) + ' on a shortened exam (fewer than 65 questions in this build), not counted towards readiness' : 'best ' + U.pct(e.best) + ', last ' + U.pct(e.last) + ' (' + U.plural(e.attempts, 'attempt') + ')') : 'not taken yet',
        ' ', e.best != null && e.best >= 0.8 ? UI.badge('80% or more', 'ok', 'check') : UI.badge('below 80%', 'muted'));
    }
    return UI.section({ title: 'SAA-C03 readiness', meta: have ? U.plural(have, 'practice question') + ' in the course' : 'practice questions are not in this build yet' },
      h('div', { class: 'card stack' },
        UI.table({ caption: 'Practice accuracy by exam domain (weights from the exam guide)', head: ['Domain', 'Exam weight', 'Answered', 'Accuracy', 'Progress to 80%'], rows: rows, numeric: [1, 2, 3] }),
        wsum ? h('p', { class: 'small muted' }, 'Weighted practice accuracy (an estimate, not an exam score): ' + U.pct(weighted / wsum) + '.') : null,
        h('ul', { class: 'list' }, examLine('exam1', 'Practice exam 1'), examLine('exam2', 'Practice exam 2')),
        h('p', { class: 'readiness ' + (s.ready ? 'is-ready' : '') }, UI.icon(s.ready ? 'check' : 'flag'), ' ',
          s.ready ? 'Both practice exams are at 80% or more: you are ready to book the exam.' : 'Book the exam when both practice exams are at 80% or more.')));
  }

  App.route('/progress', function (ctx) {
    var plan = App.plan();
    ctx.el.appendChild(h('div', { class: 'progress stack-lg stack' },
      UI.pageHead({ eyebrow: 'Progress', title: 'Your progress', lede: 'Completion, mastery and study time, all from the progress saved in this browser.' }),
      overview(plan), moduleTable(plan), heatmap(), weakest(), saaReadiness()));
  }, { tab: 'progress', title: 'Progress' });

  App.v.retentionFor = retentionFor;
})();
