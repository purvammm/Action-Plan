/* Index views for the Learn, Practice, Projects, Interview and Reference tabs, listing what exists in
   COURSE so navigation works with any amount of content. Round 2 replaces them by registering the same
   patterns again (App.route replaces a pattern registered earlier): '/learn', '/learn/:module',
   '/practice', '/projects', '/interview', '/reference'. */
(function () {
  'use strict';
  var h = U.h;

  function ext(url, text) { return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text || url, h('span', { class: 'visually-hidden' }, ' (opens in a new tab)')); }
  function firstOpenLesson(mid) {
    var ls = App.course.lessons(mid);
    for (var i = 0; i < ls.length; i += 1) if (!App.lessons.isDone(ls[i].id)) return ls[i];
    return null;
  }
  function noContent(what) {
    return UI.emptyState({ title: what + ' are not in this build yet', body: 'They appear here as soon as their content is added to the course. Everything else keeps working.', actions: [{ label: 'Today', href: '#/today' }, { label: 'Learn', href: '#/learn' }] });
  }

  // ---------------------------------------------------------------- Learn
  function moduleCard(m) {
    var num = App.course.moduleNum(m);
    var lc = App.lessons.count(m.id);
    var plan = App.plan();
    var mp = plan.modules[m.id] || {};
    var next = firstOpenLesson(m.id);
    return h('article', { class: 'card module-card stack-sm stack' },
      h('div', { class: 'row' }, UI.moduleIcon(num, { done: mp.complete }), h('div', { class: 'grow' }, h('p', { class: 'eyebrow' }, 'Module ' + num + (mp.complete ? ' · complete' : '')),
        h('h3', { class: 'module-title' }, h('a', { href: App.href.module(m.id) }, App.course.moduleTitle(m))))),
      UI.progressBar(lc.total ? lc.done / lc.total : 0, { label: 'Lessons', text: lc.done + ' of ' + lc.total, small: true, ok: lc.total > 0 && lc.done === lc.total }),
      h('p', { class: 'small muted' }, [U.plural(mp.sessions || m.sessions || 0, 'session'), m.lab ? 'a lab' : null, m.quiz && m.quiz.length ? U.plural(m.quiz.length, 'quiz question') : null].filter(Boolean).join(' · ')),
      h('div', { class: 'row' },
        next ? UI.button(lc.done ? 'Continue: ' + (next.num || '') : 'Start', { size: 'sm', kind: 'primary', href: App.href.lesson(next.id) }) : UI.button('Overview', { size: 'sm', href: App.href.module(m.id) }),
        m.lab ? UI.button('Lab', { size: 'sm', href: App.href.lab(m.id), icon: 'lab' }) : null,
        m.quiz && m.quiz.length ? UI.button('Quiz', { size: 'sm', href: App.href.quiz(m.id), icon: 'quiz' }) : null));
  }

  App.route('/learn', function (ctx) {
    var mods = App.course.modules();
    var phases = App.course.phases();
    var lc = App.lessons.count();
    var next = null;
    for (var i = 0; i < mods.length && !next; i += 1) next = firstOpenLesson(mods[i].id) && { l: firstOpenLesson(mods[i].id), m: mods[i] };
    var body = h('div', { class: 'stack-lg stack' });
    if (!mods.length) body.appendChild(noContent('The modules'));
    if (next) body.appendChild(h('div', { class: 'card card-tint row row-between' }, h('div', null, h('p', { class: 'eyebrow' }, 'Continue'), h('p', { class: 'item-title' }, (next.l.num ? next.l.num + ' ' : '') + next.l.title), h('p', { class: 'small muted' }, App.v.moduleName(next.m.id))),
      UI.button('Open the lesson', { href: App.href.lesson(next.l.id), kind: 'primary', icon: 'play' })));
    phases.forEach(function (p) {
      var pm = mods.filter(function (m) { return m.phase === p.num; });
      if (!pm.length && !mods.length) return;
      var done = 0;
      var total = 0;
      pm.forEach(function (m) { var c = App.lessons.count(m.id); done += c.done; total += c.total; });
      body.appendChild(UI.section({ title: 'Phase ' + p.num + ': ' + p.title, meta: pm.length ? done + ' of ' + U.plural(total, 'lesson') + ' done' : 'not in this build yet' },
        p.focus ? h('p', { class: 'muted small' }, p.focus + '.') : null,
        pm.length ? h('div', { class: 'grid' }, pm.map(moduleCard)) : h('p', { class: 'muted' }, 'The modules of this phase are not in this build yet.')));
    });
    ctx.el.appendChild(h('div', { class: 'learn' }, UI.pageHead({ eyebrow: 'Learn', title: 'Modules and lessons', lede: (mods.length ? U.plural(mods.length, 'module') + ', ' + lc.done + ' of ' + U.plural(lc.total, 'lesson') + ' done. ' : '') + 'Open any lesson at any time: nothing is locked.' }), body));
  }, { tab: 'learn', title: 'Learn' });

  App.route('/learn/:module', function (ctx) {
    var m = App.course.module(ctx.params.module);
    if (!m || (m._stub && !(m.lessons || []).length)) {
      ctx.el.appendChild(h('div', { class: 'stack' }, UI.pageHead({ eyebrow: 'Learn', title: 'This module is not in this build', lede: 'There is no module "' + ctx.params.module + '" in the course content.' }), UI.button('All modules', { href: '#/learn', kind: 'primary' })));
      return null;
    }
    var num = App.course.moduleNum(m);
    var phase = App.course.phaseOf(m);
    var lessons = (m.lessons || []).filter(function (l) { return l && l.id; });
    var list = h('ol', { class: 'list card lesson-list' }, lessons.map(function (l) {
      var done = App.lessons.isDone(l.id);
      return h('li', { class: 'row row-between' }, h('span', { class: 'grow' }, h('a', { class: 'item-title', href: App.href.lesson(l.id) }, (l.num ? l.num + ' ' : '') + (l.title || l.id)),
        h('span', { class: 'item-meta', style: 'display:block' }, [l.minutes ? l.minutes + ' min' : null, l.label || null].filter(Boolean).join(' · '))),
        done ? UI.statusLabel(App.lessons.isTested(l.id) ? 'skipped' : 'done', App.lessons.isTested(l.id) ? 'Tested out' : 'Completed') : UI.statusLabel('todo', 'Not started'));
    }));
    var extras = [];
    if (m.lab) extras.push(h('li', null, h('a', { class: 'item-title', href: App.href.lab(m.id) }, 'Lab: ' + (m.lab.title || 'hands-on lab')), h('span', { class: 'item-meta', style: 'display:block' }, [m.lab.minutes ? m.lab.minutes + ' min' : null, m.lab.project && m.lab.milestone ? m.lab.project + ' · ' + m.lab.milestone : null, m.lab.billing && m.lab.billing.hourly ? 'billed by the hour while running' : null].filter(Boolean).join(' · '))));
    if (m.quiz && m.quiz.length) { var last = App.quiz.last(m.id + '-quiz'); extras.push(h('li', null, h('a', { class: 'item-title', href: App.href.quiz(m.id) }, 'Module quiz'), h('span', { class: 'item-meta', style: 'display:block' }, U.plural(m.quiz.length, 'question') + (last && last.max ? ' · last score ' + last.score + '/' + last.max : '')))); }
    if (m.review) extras.push(h('li', null, h('a', { class: 'item-title', href: App.href.review(m.id) }, m.review.title || 'Weekly review')));
    if (m.checkpoint) extras.push(h('li', null, h('a', { class: 'item-title', href: App.href.checkpoint(m.id) }, m.checkpoint.title || 'Checkpoint')));
    if (m.cheatsheet) extras.push(h('li', null, h('a', { class: 'item-title', href: m.cheatsheet.ref ? App.href.cheatsheet(m.cheatsheet.ref) : App.href.cheatsheet(m.id) }, 'Cheat sheet' + (m.cheatsheet.title ? ': ' + m.cheatsheet.title : ''))));
    ctx.el.appendChild(h('div', { class: 'module stack-lg stack' },
      UI.pageHead({ eyebrow: (phase ? 'Phase ' + phase.num + ' · ' : '') + 'Module ' + num, title: App.course.moduleTitle(m) }),
      m.intro ? h('div', { class: 'prose', html: App.md(m.intro) }) : null,
      m.objectives && m.objectives.length ? UI.section({ title: 'By the end of this module you can' }, h('ul', { class: 'prose' }, m.objectives.map(function (o) { return h('li', { html: App.mdInline(o) }); }))) : null,
      UI.section({ title: 'Lessons', meta: App.lessons.count(m.id).done + ' of ' + lessons.length + ' done' }, lessons.length ? list : h('p', { class: 'muted' }, 'The lessons of this module are not in this build yet.')),
      extras.length ? UI.section({ title: 'Practice and review' }, h('ul', { class: 'list card' }, extras)) : null,
      m.references && m.references.length ? UI.section({ title: 'Official references' }, h('ul', { class: 'prose' }, m.references.map(function (r) { return h('li', null, ext(r.url, r.title)); }))) : null));
  }, { tab: 'learn' });

  // ---------------------------------------------------------------- Practice
  App.route('/practice', function (ctx) {
    var C = App.course.data();
    var mods = App.course.modules();
    var due = App.cards.due().length;
    var cs = App.cards.stats();
    var miss = App.quiz.misses().length;
    var quizzes = mods.filter(function (m) { return m.quiz && m.quiz.length; });
    var labs = mods.filter(function (m) { return m.lab; });
    var sets = {};
    (C.saa || []).forEach(function (q) { sets[q.set] = (sets[q.set] || 0) + 1; });
    var catalog = (typeof WidgetCatalog !== 'undefined' && WidgetCatalog.CATALOG) || {};
    ctx.el.appendChild(h('div', { class: 'practice stack-lg stack' },
      UI.pageHead({ eyebrow: 'Practice', title: 'Practice', lede: 'Spaced flashcards, quizzes, labs and exam practice. Short, frequent practice beats long rereading.' }),
      h('div', { class: 'grid-2' },
        h('section', { class: 'card stack', 'aria-labelledby': 'pr-cards' }, h('h2', { class: 'card-title', id: 'pr-cards' }, UI.icon('cards'), 'Flashcards'),
          h('div', { class: 'stats' }, UI.stat('Due now', String(due)), UI.stat('In your deck', String(cs.total)), UI.stat('Retention', cs.retention == null ? '–' : U.pct(cs.retention))),
          h('div', { class: 'row' }, UI.button(due ? 'Review ' + U.plural(due, 'card') : 'Open flashcards', { href: App.href.flashcards(), kind: 'primary' }))),
        h('section', { class: 'card stack', 'aria-labelledby': 'pr-retry' }, h('h2', { class: 'card-title', id: 'pr-retry' }, UI.icon('undo'), 'Retry incorrect'),
          h('p', { class: 'muted' }, miss ? U.plural(miss, 'question') + ' you missed are waiting. Retrying only the misses is the fastest way to close gaps.' : 'No missed questions are waiting. Missed quiz questions collect here.'),
          miss ? h('div', { class: 'row' }, UI.button('Retry ' + U.plural(miss, 'question'), { href: App.href.retry(), kind: 'primary' })) : null)),
      UI.section({ title: 'Module quizzes', meta: U.plural(quizzes.length, 'quiz', 'quizzes') }, quizzes.length ? h('ul', { class: 'list card' }, quizzes.map(function (m) {
        var last = App.quiz.last(m.id + '-quiz');
        return h('li', { class: 'row row-between' }, h('a', { href: App.href.quiz(m.id) }, 'Module ' + App.course.moduleNum(m) + ': ' + App.course.moduleTitle(m)), h('span', { class: 'muted small' }, U.plural(m.quiz.length, 'question') + (last && last.max ? ' · last ' + last.score + '/' + last.max : '')));
      })) : h('p', { class: 'muted' }, 'Module quizzes appear here when the modules are in the course.')),
      UI.section({ title: 'Labs', meta: U.plural(labs.length, 'lab') }, labs.length ? h('ul', { class: 'list card' }, labs.map(function (m) {
        var steps = (m.lab.steps || []).length;
        var ticked = App.checks.count('lab:' + m.lab.id);
        return h('li', { class: 'row row-between' }, h('span', null, h('a', { href: App.href.lab(m.id) }, m.lab.title || m.lab.id), ' ', m.lab.billing && m.lab.billing.hourly ? UI.badge('Billed hourly', 'warn', 'clock') : null),
          h('span', { class: 'muted small' }, 'Module ' + App.course.moduleNum(m) + (steps ? ' · ' + ticked + ' of ' + steps + ' steps ticked' : '')));
      })) : h('p', { class: 'muted' }, 'Labs appear here when the modules are in the course.')),
      UI.section({ title: 'SAA-C03 practice' }, h('div', { class: 'card stack-sm stack' },
        (C.saa || []).length ? h('p', null, [sets.exam1 ? 'Practice exam 1: ' + U.plural(sets.exam1, 'question') : null, sets.exam2 ? 'practice exam 2: ' + U.plural(sets.exam2, 'question') : null, sets.drill ? U.plural(sets.drill, 'drill question') : null].filter(Boolean).join(' · ') + '.') : h('p', { class: 'muted' }, 'The SAA practice questions are not in this build yet.'),
        h('div', { class: 'row' }, UI.button('Open the SAA trainer', { href: App.href.saa(), kind: 'primary' }), UI.button('Readiness by domain', { href: '#/progress' })))),
      Object.keys(catalog).length ? UI.section({ title: 'Simulators', meta: 'They appear inside the lessons that use them' }, h('ul', { class: 'list card' }, Object.keys(catalog).map(function (id) {
        var w = catalog[id];
        return h('li', null, h('span', { class: 'item-title' }, w.title), ' ', w.simulated ? UI.badge('Simulation', 'muted') : null, h('span', { class: 'item-meta', style: 'display:block' }, w.blurb || ''));
      }))) : null));
  }, { tab: 'practice', title: 'Practice' });

  // ---------------------------------------------------------------- Projects
  App.route('/projects', function (ctx) {
    var P = App.course.data().projects || [];
    ctx.el.appendChild(h('div', { class: 'projects stack-lg stack' },
      UI.pageHead({ eyebrow: 'Projects', title: 'Portfolio projects', lede: 'Each lab is a milestone of one of these projects, so the course leaves you with work you can show.' }),
      P.length ? h('div', { class: 'grid-2' }, P.map(function (p) {
        return h('article', { class: 'card stack-sm stack' }, h('p', { class: 'eyebrow' }, (p.id || '').toUpperCase()), h('h2', { class: 'card-title' }, h('a', { href: App.href.project(p.id) }, p.title || p.id)),
          p.problem ? h('div', { class: 'small', html: App.md(p.problem) }) : null,
          h('p', { class: 'small muted' }, [p.modules && p.modules.length ? 'Modules ' + p.modules.map(function (id) { return App.course.moduleNum(App.course.module(id) || { id: id }); }).join(', ') : null, p.milestones ? U.plural(p.milestones.length, 'milestone') : null].filter(Boolean).join(' · ')));
      })) : noContent('The projects')));
  }, { tab: 'more', title: 'Projects' });

  // ---------------------------------------------------------------- Interview
  var CATS = { iam: 'IAM, KMS and secrets', network: 'Networking', compute: 'Compute', storage: 'Storage', database: 'Databases', serverless: 'Serverless and integration', 'containers-iac': 'Containers and IaC', operations: 'Observability and operations', architecture: 'Architecture, DR, cost and migration' };
  App.route('/interview', function (ctx) {
    var C = App.course.data();
    var bank = C.interview || [];
    var byCat = {};
    bank.forEach(function (q) { byCat[q.cat] = (byCat[q.cat] || 0) + 1; });
    var must = bank.filter(function (q) { return q.must; }).length;
    var lists = [['Scenario drills', C.drills || [], App.href.drill], ['Design exercises', C.designs || [], App.href.design], ['Mock interviews', C.mocks || [], App.href.mock]];
    var any = bank.length || lists.some(function (l) { return l[1].length; }) || (C.behavioural || []).length;
    ctx.el.appendChild(h('div', { class: 'interview stack-lg stack' },
      UI.pageHead({ eyebrow: 'Interview', title: 'Interview preparation', lede: 'Model answers, follow-ups and why each answer works, plus timed drills, design exercises and mock interviews.' }),
      !any ? noContent('The interview questions') : null,
      bank.length ? UI.section({ title: 'Question bank', meta: U.plural(bank.length, 'question') + (must ? ' · ' + must + ' must-know' : '') },
        UI.table({ caption: 'Questions by category', head: ['Category', 'Questions'], numeric: [1], rows: Object.keys(byCat).map(function (k) { return [CATS[k] || k, String(byCat[k])]; }) })) : null,
      lists.map(function (l) {
        if (!l[1].length) return null;
        return UI.section({ title: l[0], meta: U.plural(l[1].length, 'item') }, h('ul', { class: 'list card' }, l[1].map(function (x) {
          return h('li', { class: 'row row-between' }, h('a', { href: l[2](x.id) }, x.title || x.id), x.minutes ? h('span', { class: 'muted small' }, x.minutes + ' min') : null);
        })));
      }),
      (C.behavioural || []).length ? UI.section({ title: 'Behavioural (STAR) prompts', meta: U.plural(C.behavioural.length, 'prompt') }, h('ul', { class: 'list card' }, C.behavioural.map(function (b) { return h('li', null, b.prompt || b.id); }))) : null));
  }, { tab: 'more', title: 'Interview' });

  // ---------------------------------------------------------------- Reference
  App.route('/reference', function (ctx) {
    var C = App.course.data();
    var sheets = (C.cheatsheets || []).slice();
    App.course.modules().forEach(function (m) { if (m.cheatsheet && !m.cheatsheet.ref && m.cheatsheet.title) sheets.push({ id: m.id, title: m.cheatsheet.title, module: m.id }); });
    var groups = {};
    (C.commands || []).forEach(function (c) { groups[c.group || 'Other'] = (groups[c.group || 'Other'] || 0) + 1; });
    var tiles = [
      ['Glossary', U.plural((C.glossary || []).length, 'term'), App.href.glossary(), (C.glossary || []).length],
      ['CLI commands', U.plural((C.commands || []).length, 'command') + (Object.keys(groups).length ? ' in ' + U.plural(Object.keys(groups).length, 'group') : ''), App.href.command(), (C.commands || []).length],
      ['AWS, Azure and Google Cloud', U.plural((C.serviceMap || []).length, 'service') + ' mapped', '#/reference/service-map', (C.serviceMap || []).length],
      ['Architecture decision records', U.plural((C.adrs || []).length, 'ADR'), '#/reference/adrs', (C.adrs || []).length],
      ['SAA exam map', U.plural((C.saaTasks || []).length, 'task statement'), '#/reference/saa-map', (C.saaTasks || []).length]
    ].filter(function (t) { return t[3]; });
    var any = sheets.length || tiles.length || (C.pages || []).length;
    ctx.el.appendChild(h('div', { class: 'reference stack-lg stack' },
      UI.pageHead({ eyebrow: 'Reference', title: 'Reference', lede: 'Printable cheat sheets, the glossary, the CLI commands used in the labs and the extra pages.' }),
      !any ? noContent('The reference sections') : null,
      sheets.length ? UI.section({ title: 'Cheat sheets', meta: U.plural(sheets.length, 'sheet') }, h('ul', { class: 'list card' }, sheets.map(function (s) {
        return h('li', { class: 'row row-between' }, h('a', { href: App.href.cheatsheet(s.id) }, s.title || s.id), s.module ? h('span', { class: 'muted small' }, App.v.moduleName(s.module)) : null);
      }))) : null,
      tiles.length ? h('div', { class: 'grid-3' }, tiles.map(function (t) { return h('a', { class: 'card tile', href: t[2] }, h('span', { class: 'item-title' }, t[0]), h('span', { class: 'item-meta' }, t[1])); })) : null,
      (C.pages || []).length ? UI.section({ title: 'Pages' }, h('ul', { class: 'list card' }, C.pages.map(function (p) { return h('li', null, h('a', { href: App.href.page(p.id) }, p.title || p.id)); }))) : null));
  }, { tab: 'more', title: 'Reference' });
})();
