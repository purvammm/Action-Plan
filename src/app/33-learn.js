/* Learn (B2, B4): #/learn (modules grouped by phase with per-module progress), #/learn/:module (intro,
 * objectives, lessons and labs with status, module quiz, summary, cheat sheet, references) and
 * #/learn/:module/:item, which shows a lesson (34-lesson.js) or a lab (35-lab.js). Nothing is locked.
 * Owned by shell-learn. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const L = App.learn;
  const C = () => App.C;
  const st = () => App.store.state;

  /** First lesson in course order that is in this build and not complete. */
  function nextLesson() {
    return L.courseItems().find((x) => x.kind === 'lesson' && x.available && !App.progress.lessonDone(x.id)) || null;
  }

  function moduleCard(m) {
    const s = App.progress.moduleStats(m.id);
    const avail = m.lessons.filter((id) => L.lesson(id)).length;
    const anyStarted = m.lessons.some((id) => L.lessonState(id) !== 'new');
    const status = s.complete ? 'done' : anyStarted ? 'started' : 'new';
    const facts = [`${L.plural(s.lessonsTotal, 'lesson')}`, `${L.plural(m.labs.length, 'lab')}`, `${L.plural(m.sessions, 'session')}`];
    return h('li.card.module-card', { class: s.complete ? 'is-complete' : null, dataset: { mod: m.id } },
      h('p.module-card-n', `Module ${m.n}`),
      h('h3.module-card-title', h('a', { href: `#/learn/${m.id}` }, m.title)),
      h('p.module-card-facts.muted', facts.join(' · ')),
      L.ui.bar(s.pct, `Module ${m.n} lessons complete`, { valueText: `${s.lessonsDone} of ${s.lessonsTotal} lessons` }),
      h('div.module-card-foot',
        L.statusBadge(status, status === 'done' ? 'Complete' : status === 'started' ? `${s.lessonsDone} of ${s.lessonsTotal} done` : 'Not started'),
        s.accuracy != null ? h('span.muted.tnum', `Quiz accuracy ${s.accuracy}%`) : null,
        !m.written ? h('span.muted', avail ? `${avail} of ${m.lessons.length} lessons in this build` : 'Not in this build yet') : null));
  }

  function learnIndex() {
    const o = App.progress.overall();
    const nl = nextLesson();
    const page = h('div.page.page-wide.learn-index',
      L.ui.pageHeader({
        kicker: 'Learn', title: 'Modules and lessons',
        lead: `${C().modules.length} modules in ${C().phases.length} phases. Nothing is locked: open any lesson in any order.`,
        actions: nl ? h('a.btn.btn-primary', { href: nl.route }, nl && L.lessonState(nl.id) === 'started' ? 'Continue: ' : 'Start: ', nl.title) : null,
        meta: h('div.row.learn-overall', L.ui.ring(o.pct, 'Lessons complete', { size: 56 }), h('p.tnum', `${o.lessonsDone} of ${o.lessonsTotal} lessons complete · ${o.modulesComplete} of ${C().modules.length} modules`)),
      }));
    for (const p of C().phases) {
      const mods = C().modules.filter((m) => m.phase === p.id);
      const cps = Object.values(C().checkpoints).filter((c) => c.phase === p.id);
      const reviews = Object.values(C().reviews).filter((r) => mods.some((m) => m.id === r.module));
      const done = App.progress.phaseComplete(p.id);
      const hid = `phase-${p.id}`;
      page.appendChild(h('section.phase-group', { 'aria-labelledby': hid },
        h('div.phase-head',
          h('h2.phase-title', { id: hid }, h('span.phase-n', `Phase ${p.n}`), ' ', p.title),
          done ? L.statusBadge('done', 'Phase complete') : null),
        h('p.phase-focus.muted', p.focus),
        h('ul.card-grid.module-grid', mods.map(moduleCard)),
        h('ul.phase-extras', reviews.map((r) => h('li', h('a', { href: `#/review/${r.id}` }, r.title), ' · ', h('span.muted', `${r.minutes} min, mixed quiz and flashcards`))),
          cps.map((c) => {
            const x = st().checkpoints[c.id];
            return h('li', h('a', { href: `#/checkpoint/${c.id}` }, c.title), ' · ', x && x.done ? L.statusBadge('done', 'Done') : h('span.muted', p.evidence));
          }))));
    }
    return page;
  }

  function itemRow(id, m) {
    const kind = L.kindOf(id);
    const route = L.itemRoute(id, m.id);
    const avail = L.itemAvailable(id);
    let status = 'new';
    let meta = '';
    let words = null;
    if (kind === 'lesson') {
      const l = L.lesson(id);
      status = L.lessonState(id);
      meta = l ? `${l.minutes} min · ${l.label}` : '';
    } else if (kind === 'lab') {
      const lab = L.lab(id);
      const info = L.labInfo(id);
      status = info.state;
      words = info.verified ? 'Verified' : info.done ? `${info.done} of ${info.total} steps` : null;
      meta = lab ? `${lab.minutes} min · lab` : 'lab';
    } else if (kind === 'review') {
      const r = C().reviews[id];
      const s = L.sessionFor(id);
      status = s && App.plan.isDone(s.id) ? 'done' : L.attemptsFor('mixed', id).length ? 'started' : 'new';
      meta = `${r.minutes} min · weekly review`;
    } else if (kind === 'checkpoint') {
      const c = C().checkpoints[id];
      const x = st().checkpoints[id] || {};
      status = x.done ? 'done' : Object.keys(x.practical || {}).length || L.attemptsFor('checkpoint', id).length ? 'started' : 'new';
      meta = `${c.minutes} min · checkpoint`;
    }
    const title = L.itemTitle(id);
    return h('li.item-row', { class: `item-${kind} is-${status}`, dataset: { item: id } },
      h('span.item-kind', { 'aria-hidden': 'true' }, L.icon(kind === 'lab' ? 'lab' : kind === 'lesson' ? 'learn' : kind === 'review' ? 'quiz' : 'check', 18)),
      h('span.item-main', avail ? h('a.item-link', { href: route }, title) : h('span.item-link.is-missing', title), h('span.item-meta.muted', avail ? meta : `${meta ? meta + ' · ' : ''}not in this build yet`)),
      avail ? L.statusBadge(status, words) : null);
  }

  function modulePage(mid) {
    const m = L.mod(mid);
    if (!m) return L.notFound('Module not found');
    const p = L.phase(m.phase);
    const s = App.progress.moduleStats(m.id);
    const nl = m.lessons.find((id) => L.lesson(id) && !App.progress.lessonDone(id));
    const page = h('div.page.page-wide.module-page', { dataset: { mod: m.id } });
    page.appendChild(L.ui.pageHeader({
      kicker: `Phase ${p.n} · ${p.title}`, title: `Module ${m.n}: ${m.title}`, back: { href: '#/learn', label: 'All modules' },
      actions: nl ? h('a.btn.btn-primary', { href: `#/learn/${m.id}/${nl}` }, L.lessonState(nl) === 'started' ? 'Continue lesson ' : 'Start lesson ', L.lesson(nl).n) : null,
      meta: h('div.row.module-stats',
        L.ui.ring(s.pct, `Module ${m.n} lessons complete`, { size: 56 }),
        h('ul.stat-list',
          h('li', h('strong.tnum', `${s.lessonsDone}/${s.lessonsTotal}`), ' lessons'),
          h('li', h('strong.tnum', `${s.labsDone}/${s.labsTotal}`), ' labs verified'),
          h('li', h('strong.tnum', s.accuracy == null ? '–' : `${s.accuracy}%`), ' quiz accuracy'),
          h('li', h('strong.tnum', `${s.sessionsDone}/${s.sessionsTotal}`), ' sessions'))),
    }));
    const toc = [];
    const sec = (id, title, ...kids) => { toc.push({ id, text: title }); return L.section({ id, title, cls: 'mod-part' }, ...kids); };
    if (!m.written) page.appendChild(h('div.callout.callout-note', { role: 'note' }, h('p.callout-title', 'Partly in this build'), h('p', 'Some lessons of this module are not in this build of the course yet. The ones that are can be opened below.')));
    if (m.intro) page.appendChild(sec('mod-intro', 'Introduction', L.prose(m.intro)));
    if (m.objectives && m.objectives.length) page.appendChild(sec('mod-objectives', 'By the end of this module you can', h('ul.objectives', m.objectives.map((x) => h('li', L.inlineHtml(x))))));
    page.appendChild(sec('mod-items', 'Lessons and labs', h('ol.item-list', (m.plan || []).flat().map((id) => itemRow(id, m)))));
    const quizN = m.quiz.length;
    const atts = L.attemptsFor('module', m.id);
    const best = atts.reduce((a, x) => Math.max(a, x.total ? Math.round((x.score / x.total) * 100) : 0), 0);
    page.appendChild(sec('mod-quiz', 'Module quiz',
      quizN ? h('p', `${L.plural(quizN, 'question')} across the module, with every option explained. `, atts.length ? `Best score so far ${best}% (${L.plural(atts.length, 'attempt')}).` : 'Not attempted yet.') : h('p.muted', 'The quiz for this module is not in this build yet.'),
      quizN ? h('p.row', h('a.btn.btn-primary', { href: `#/quiz/module/${m.id}` }, atts.length ? 'Take the quiz again' : 'Take the quiz'), h('a.btn', { href: `#/quiz/placement/${m.id}` }, 'I already know this: test me')) : null));
    if (m.summary) page.appendChild(sec('mod-summary', 'Summary', L.prose(m.summary, 'module-summary')));
    if (m.cheatsheet) page.appendChild(sec('mod-cheatsheet', 'Cheat sheet', L.prose(m.cheatsheet, 'cheatsheet')));
    if (m.refs && m.refs.length) page.appendChild(sec('mod-refs', 'References', L.refList(m.refs)));
    L.toc(page, toc);
    return page;
  }

  function itemPage(params) {
    const id = params.item;
    if (L.lesson(id)) return L.renderLesson(L.lesson(id));
    if (L.lab(id)) return L.renderLab(L.lab(id));
    const k = L.kindOf(id);
    if (k === 'review' || k === 'checkpoint') { setTimeout(() => location.replace(L.itemRoute(id)), 0); return h('div.page', h('p', h('a', { href: L.itemRoute(id) }, L.itemTitle(id)))); }
    const m = L.mod(params.module);
    if (m && (m.plan || []).flat().includes(id)) {
      return h('div.page',
        L.ui.pageHeader({ kicker: `Module ${m.n} · ${m.title}`, title: L.itemTitle(id), back: { href: `#/learn/${m.id}`, label: `Module ${m.n}` } }),
        L.ui.empty(`${k === 'lab' ? 'This lab' : 'This lesson'} is not in this build of the course yet. The module page lists what is.`, { action: { label: `Go to Module ${m.n}`, href: `#/learn/${m.id}` } }));
    }
    return L.notFound('Lesson not found', m ? `#/learn/${m.id}` : '#/learn');
  }

  App.route('/learn', learnIndex, { title: 'Learn', tab: 'learn' });
  App.route('/learn/:module', (p) => modulePage(p.module), { title: (p) => { const m = L.mod(p.module); return m ? `Module ${m.n}: ${m.title}` : 'Module'; }, tab: 'learn' });
  App.route('/learn/:module/:item', itemPage, {
    tab: 'learn',
    title: (p) => { const l = L.lesson(p.item); const b = L.lab(p.item); return l ? `${l.n} ${l.title}` : b ? `Lab: ${b.title}` : 'Lesson'; },
  });
})();
