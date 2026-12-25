/* #/learn — modules grouped by phase with per-module progress and their sessions.
   #/learn/<moduleId> — the module page: intro, objectives, sessions with status, the module quiz, the summary,
   cheat sheets and references, the lessons M9 relies on, and the placement check ("I already know this").
   #/learn/<moduleId>/<lessonId> — handed to SD.learn.renderLesson (32-lesson.js). */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;
  const D = () => SD.store.data;

  // ------------------------------------------------------------------ shared bits
  function moduleStats(m) {
    const lessons = m.lessons && m.lessons.length ? m.lessons : (m.outline || []).map((l) => l.id);
    const done = lessons.filter((id) => L.lessonStatus(id) === 'done').length;
    const tested = lessons.filter((id) => L.lessonStatus(id) === 'tested').length;
    const p = SD.progress.modules()[m.id] || { done: 0, total: (m.sessions || []).length };
    return { lessons: lessons.length, done, tested, sessionsDone: p.done, sessions: p.total, best: L.bestScore(`${m.id}-quiz`), quizN: (m.quiz || []).length };
  }
  /** Rows for a module's sessions: each session with its content items, status and links. */
  function sessionList(m, o) {
    o = o || {};
    const sessions = (m.sessions || []).map((sid) => SD.plan.session(sid)).filter(Boolean);
    if (!sessions.length) return SD.ui.empty({ title: 'No sessions listed', body: L.srcNote('src/content/course.yaml'), compact: true });
    return html`<ol class="msess" role="list">${sessions.map((s) => {
      const items = (s.items || []).map((id) => {
        const link = SD.sessions.itemLink(id);
        const st = L.itemStatus(id);
        const info = link.lesson;
        const present = link.kind === 'lesson' ? !!L.lesson(id) : link.kind === 'lab' ? !!C().labs[id] : link.kind === 'review' ? !!C().reviews[id] : link.kind === 'checkpoint' ? !!C().checkpoints[id] : false;
        const kind = info ? info.kind : link.kind;
        const minutes = info && info.minutes ? info.minutes : s.minutes;
        return html`<li class="mitem is-${st}" data-item="${id}">
          <span class="mitem-status" title="${L.STATUS[st].label}">${icon(L.STATUS[st].icon, { size: 18 })}<span class="visually-hidden">${L.STATUS[st].label}</span></span>
          <a class="mitem-main" href="${link.href}"><span class="mitem-title">${info ? html`<span class="mitem-num">${info.num}</span>` : ''}${info ? info.title : link.label}</span>
          <span class="mitem-meta">${SD.ui.kindBadge(kind === 'concept' ? 'lesson' : kind)}<span>${minutes} min</span>${st === 'tested' ? SD.ui.badge('Tested out', 'blue', { icon: 'star' }) : ''}${!present && L.isDev() ? SD.ui.badge('Not in this build', 'outline') : ''}</span></a></li>`;
      });
      const st = SD.plan.status(s.id);
      return html`<li class="msess-row is-${st}"><div class="msess-head"><a class="msess-num" href="#/session/${s.id}" title="Open session ${s.num}">Session ${s.num}</a>
        ${st !== 'todo' ? SD.ui.badge(SD.sessions.STATUS[st].label, SD.sessions.STATUS[st].tone === 'neutral' ? 'outline' : SD.sessions.STATUS[st].tone, { icon: SD.sessions.STATUS[st].icon }) : ''}
        ${o.dates !== false && SD.plan.dateOf(s.id) ? html`<span class="msess-date">${st === 'done' ? 'Done' : 'Planned'} ${U.fmtShort(SD.plan.dateOf(s.id))}</span>` : ''}</div>
        <ul class="mitems" role="list">${items}</ul></li>`;
    })}</ol>`;
  }

  // ------------------------------------------------------------------ #/learn
  function renderIndex(rootEl) {
    const mods = C().modules || [];
    if (!mods.length) {
      rootEl.innerHTML = String(html`${SD.ui.pageHead({ eyebrow: 'Learn', title: 'Modules and lessons' })}<div class="card">${SD.ui.empty({ title: 'No modules in this build', body: L.srcNote('src/content/course.yaml') })}</div>`);
      return null;
    }
    const current = SD.plan.currentModule();
    const o = SD.progress.overall();
    const phases = C().phases && C().phases.length ? C().phases : [{ num: null, title: 'Modules', focus: '' }];
    const byPhase = (p) => (p.num == null ? mods : mods.filter((m) => m.phase === p.num));
    const phaseInfo = new Map(SD.plan.phases().map((p) => [p.num, p]));
    const card = (m) => {
      const st = moduleStats(m);
      const pct = st.lessons ? ((st.done + st.tested) / st.lessons) * 100 : 0;
      const intro = U.textOf(m.intro || '');
      return html`<article class="mcard${m.id === current ? ' is-current' : ''}" data-module="${m.id}" data-testid="module-card">
        <div class="mcard-top"><span class="mcard-num" aria-hidden="true">${m.num}</span>
          <div class="mcard-head"><h3 class="mcard-title"><a href="#/learn/${m.id}">Module ${m.num}: ${m.title}</a></h3>
          <p class="mcard-sub">${U.plural(st.lessons, 'lesson')} · ${U.plural(st.sessions, 'session')}${m.lab ? ' · lab' : ''}${m.review ? ' · review' : ''}${m.checkpoint ? ' · checkpoint' : ''}${m.id === current ? html` · ${SD.ui.badge('Current module', 'blue', { icon: 'flag' })}` : ''}</p></div></div>
        ${intro ? html`<p class="mcard-intro">${intro.length > 220 ? `${intro.slice(0, 217).replace(/\s+\S*$/, '')}…` : intro}</p>` : ''}
        <div class="mcard-stats">
          <div class="mstat"><span class="mstat-label">Lessons done</span><div class="progress-row">${SD.ui.progressBar(pct, { label: `Module ${m.num} lessons done`, size: 'sm' })}<span class="progress-value">${st.done + st.tested}/${st.lessons}</span></div></div>
          <div class="mstat"><span class="mstat-label">Quiz best</span><span class="mstat-value">${st.best == null ? (st.quizN ? 'Not taken' : '–') : L.pct(st.best)}</span></div>
          <div class="mstat"><span class="mstat-label">Sessions</span><span class="mstat-value">${st.sessionsDone}/${st.sessions}</span></div></div>
        <details class="mcard-more"><summary class="mcard-summary">${icon('list', { size: 16 })}<span>Sessions in order</span>${icon('chevron-down', { size: 16, cls: 'acc-chevron' })}</summary>${sessionList(m, { dates: false })}</details>
        <div class="mcard-foot">${SD.ui.button({ label: 'Open the module', href: `#/learn/${m.id}`, kind: m.id === current ? 'primary' : 'secondary', size: 'sm', iconRight: 'arrow-right' })}
          ${st.quizN ? SD.ui.button({ label: 'Module quiz', href: `#/quiz/${m.id}-quiz`, kind: 'ghost', size: 'sm', icon: 'practice' }) : ''}</div></article>`;
    };
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      eyebrow: 'Learn', title: 'Modules and lessons', testid: 'learn-head',
      lead: 'Ten modules in four phases. Every lesson follows the same anatomy, from “In simple words” to the interview answer, and nothing is locked: open any lesson at any time.',
      meta: html`<span class="page-meta-item">${icon('learn', { size: 16 })}${o.lessonsDone} of ${o.lessonsTotal} lessons complete</span><span class="page-meta-item">${icon('check-circle', { size: 16 })}${o.sessionsDone} of ${o.sessionsTotal} sessions done</span>`,
      actions: current ? SD.ui.button({ label: 'Continue the current module', href: `#/learn/${current}`, kind: 'primary', icon: 'play' }) : '',
    })}
      ${phases.map((p) => {
        const list = byPhase(p);
        if (!list.length) return '';
        const info = phaseInfo.get(p.num);
        const cp = p.checkpoint ? SD.sessions.itemLink(p.checkpoint) : null;
        return html`<section class="phase-group" data-phase="${p.num}" aria-labelledby="ph-${p.num}">
          <div class="phase-group-head"><span class="phase-num" aria-hidden="true">${p.num}</span><div class="phase-group-text"><h2 id="ph-${p.num}">${p.num != null ? `Phase ${p.num}: ` : ''}${p.title}</h2>${p.focus ? html`<p class="muted">${p.focus}</p>` : ''}</div>
          ${info ? html`<span class="phase-group-meta">${info.complete ? SD.ui.badge('Phase complete', 'ok', { icon: 'check' }) : html`${info.done}/${info.total} sessions`}</span>` : ''}</div>
          <div class="mcards">${list.map(card)}</div>
          ${cp ? html`<p class="phase-cp">${icon('flag', { size: 16 })}<span>Phase checkpoint: <a href="${cp.href}">${cp.label}</a></span></p>` : ''}</section>`;
      })}`);
    SD.layout.tocFrom(rootEl, '.phase-group > .phase-group-head h2');
    return null;
  }

  // ------------------------------------------------------------------ placement check
  const AUTO = new Set(['single', 'multi', 'order', 'match', 'text', 'number', 'estimate']);
  /** 8 auto-checked questions: from the module quiz and the lessons' quick questions, seeded per module and day. */
  function placementQuestions(m) {
    const rand = U.rng(`place-${m.id}-${U.todayISO()}`);
    const fromQuiz = U.shuffle((m.quiz || []).filter((q) => AUTO.has(q.type)), rand).map((q) => Object.assign({}, q, { _ref: `${m.id}-quiz/${q.id}` }));
    const fromLessons = [];
    for (const id of m.lessons || []) {
      const l = L.lesson(id);
      for (const q of (l && l.quick) || []) if (AUTO.has(q.type)) fromLessons.push(Object.assign({}, q, { id: `${id}-${q.id}`, _ref: `${id}-quick/${q.id}` }));
    }
    const lessonsPick = U.shuffle(fromLessons, rand).slice(0, Math.min(3, fromLessons.length));
    const out = fromQuiz.slice(0, 8 - lessonsPick.length).concat(lessonsPick);
    if (out.length < 8) out.push(...U.shuffle(fromLessons.filter((q) => !lessonsPick.includes(q)), rand).slice(0, 8 - out.length));
    return U.shuffle(out, rand).slice(0, 8);
  }
  function runPlacement(m, onClose) {
    const qs = placementQuestions(m);
    if (qs.length < 3) { SD.ui.toast('This module does not have enough questions for a placement check yet.', 'warn'); return; }
    const box = document.createElement('div');
    box.className = 'place-box';
    let quiz = null;
    SD.ui.dialog({
      title: `Placement check: module ${m.num}`, size: 'lg', body: box, testid: 'placement-dialog',
      onOpen() {
        box.innerHTML = String(html`<p class="place-intro">${U.plural(qs.length, 'question')} from the module quiz and the lessons' quick questions. Score 80% or more and the module's lessons are marked as tested out. Nothing is locked either way.</p><div class="place-quiz"></div>`);
        quiz = L.mountQuiz(box.querySelector('.place-quiz'), qs, {
          id: `place-${m.id}`, mode: 'quiz',
          onDone(r) {
            const passed = r.total > 0 && r.score / r.total >= 0.8;
            const at = L.nowISO();
            SD.store.update((d) => {
              d.placement[m.id] = { at, score: r.score, total: r.total, passed };
              if (passed) for (const id of m.lessons || []) { const x = d.lessons[id] || (d.lessons[id] = {}); x.testedOut = U.todayISO(); }
            }, { placement: m.id });
            const note = document.createElement('div');
            note.className = `callout ${passed ? 'callout-tip' : 'callout-note'}`;
            note.dataset.testid = 'placement-result';
            note.innerHTML = String(passed
              ? html`<p class="callout-title">${icon('star', { size: 18 })}You tested out of module ${m.num}</p><p>${Math.round((r.score / r.total) * 100)}%: its lessons are marked as tested out. They stay open, and you can still mark each one complete to add its flashcards.</p><p>${SD.ui.button({ label: 'Also skip its lesson sessions in my plan', kind: 'secondary', size: 'sm', act: 'place-skip' })}</p>`
              : html`<p class="callout-title">Keep the module in your plan</p><p>${Math.round((r.score / r.total) * 100)}% is below 80%. The lessons will close the gaps quickly; try the check again after them.</p>`);
            box.prepend(note);
            note.addEventListener('click', (e) => {
              const b = e.target.closest('[data-act="place-skip"]');
              if (!b) return;
              let n = 0;
              for (const s of C().sessions) if (s.module === m.id && ['lesson', 'walkthrough', 'mc'].includes(s.kind) && SD.plan.status(s.id) === 'todo') { SD.plan.skip(s.id); n++; }
              b.disabled = true;
              SD.ui.toast(n ? `${U.plural(n, 'lesson session')} skipped in your plan. Reopen any of them from the Plan.` : 'No planned lesson sessions were left to skip.', 'ok');
            });
          },
        });
      },
      onClose() { if (quiz) quiz.destroy(); },
    }).then(() => onClose && onClose());
  }

  // ------------------------------------------------------------------ #/learn/<moduleId>
  function renderModule(rootEl, m) {
    const ph = SD.sessions.phaseByNum(m.phase);
    const st = moduleStats(m);
    const pl = D().placement[m.id];
    const cheats = (m.cheatsheets || []).map((id) => ({ id, cs: (C().cheatsheets || []).find((c) => c.id === id) }));
    const relies = (m.relies || []).filter(Boolean);
    const extras = [m.lab, m.review, m.checkpoint].filter(Boolean).map((id) => SD.sessions.itemLink(id));
    const quizN = (m.quiz || []).length;
    const pct = st.lessons ? ((st.done + st.tested) / st.lessons) * 100 : 0;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Learn', href: '#/learn' }, { label: `Module ${m.num}` }],
      eyebrow: html`<span>Module ${m.num}</span>${ph ? html`<span>· Phase ${ph.num}: ${ph.title}</span>` : ''}`,
      title: m.title, testid: 'module-head',
      meta: html`<span class="page-meta-item">${icon('learn', { size: 16 })}${U.plural(st.lessons, 'lesson')}</span><span class="page-meta-item">${icon('calendar', { size: 16 })}${U.plural(st.sessions, 'session')} of about an hour</span>
        ${quizN ? html`<span class="page-meta-item">${icon('practice', { size: 16 })}Quiz: ${U.plural(quizN, 'question')}</span>` : ''}`,
    })}
      <div class="layout-2 module-layout">
        <div class="col-stack">
          ${m.intro || (m.objectives || []).length ? html`<section class="card" aria-labelledby="mod-intro-h"><h2 class="card-title" id="mod-intro-h">${icon('info', { size: 20 })}About this module</h2>
            ${L.prose(m.intro)}
            ${(m.objectives || []).length ? html`<h3 class="h-sub">By the end of this module you can</h3>${L.checkList(m.objectives, 'objectives')}` : ''}</section>`
            : html`<section class="card">${SD.ui.empty({ title: 'The module introduction is not in this build', body: 'Its sessions are listed below; any lesson that is in this file opens from there.', compact: true })}</section>`}
          ${relies.length ? html`<section class="card card-blue relies" aria-labelledby="relies-h"><h2 class="card-title" id="relies-h">${icon('layers', { size: 20 })}Relies on</h2>
            <p class="card-sub">In the LLD-first order this module comes straight after modules 1 and 2. It builds on these earlier lessons: read them first if you have not.</p>
            <ul class="xlink-list" role="list">${relies.map((id) => html`<li>${L.lessonLink(id)}${L.statusBadge(L.lessonStatus(id))}</li>`)}</ul></section>` : ''}
          <section class="card" aria-labelledby="mod-sess-h"><div class="card-head"><h2 class="card-title" id="mod-sess-h">${icon('list', { size: 20 })}Sessions in order</h2><span class="muted small">${st.sessionsDone} of ${st.sessions} done</span></div>${sessionList(m)}</section>
          <section class="card" id="module-quiz" aria-labelledby="mod-quiz-h"><div class="card-head"><div><h2 class="card-title" id="mod-quiz-h">${icon('practice', { size: 20 })}Module quiz</h2>
            <p class="card-sub">${quizN ? `${U.plural(quizN, 'question')}, one at a time. Commit an answer to see why each option is right or wrong.` : 'No quiz in this build.'}</p></div>
            ${quizN ? SD.ui.button({ label: 'Full-page quiz', href: `#/quiz/${m.id}-quiz`, kind: 'ghost', size: 'sm', icon: 'external' }) : ''}</div>
            ${L.lastAttemptLine(`${m.id}-quiz`)}<div class="mod-quiz"></div></section>
          ${m.summary ? html`<section class="card summary-card" aria-labelledby="mod-sum-h"><h2 class="card-title" id="mod-sum-h">${icon('reference', { size: 20 })}One-screen summary</h2>${L.prose(m.summary)}</section>` : ''}
        </div>
        <aside class="col-stack" aria-label="Module progress and links">
          <section class="card side-card mod-progress" aria-labelledby="mod-prog-h"><h2 class="side-title" id="mod-prog-h">${icon('progress', { size: 16 })}Your progress</h2>
            <div class="prog-row">${SD.ui.ring(pct, { size: 84, label: 'Lessons done' })}<div><p class="side-text"><strong>${st.done}</strong> of ${st.lessons} lessons complete${st.tested ? html`, <strong>${st.tested}</strong> tested out` : ''}</p>
            <p class="side-text">Quiz best: <strong>${st.best == null ? 'not taken' : L.pct(st.best)}</strong></p><p class="side-text">Sessions: <strong>${st.sessionsDone}</strong> of ${st.sessions}</p></div></div></section>
          ${(m.quiz || []).length + (m.lessons || []).length ? html`<section class="card side-card place-card" aria-labelledby="place-h" data-testid="placement-card"><h2 class="side-title" id="place-h">${icon('star', { size: 16 })}Placement check</h2>
            <p class="side-text">Already comfortable with this module? Eight questions from its quiz and lessons. 80% or more marks the lessons as tested out; nothing is ever locked.</p>
            ${pl ? html`<p class="side-text">${SD.ui.badge(pl.passed ? `Passed with ${Math.round((pl.score / pl.total) * 100)}%` : `Last try ${Math.round((pl.score / pl.total) * 100)}%`, pl.passed ? 'ok' : 'neutral', { icon: pl.passed ? 'check' : 'clock' })} <span class="muted small">${L.day(pl.at)}</span></p>` : ''}
            ${SD.ui.button({ label: 'I already know this: test me', kind: 'secondary', size: 'sm', act: 'placement', testid: 'placement-start' })}</section>` : ''}
          ${extras.length ? html`<section class="card side-card" aria-labelledby="mod-x-h"><h2 class="side-title" id="mod-x-h">${icon('flag', { size: 16 })}Practice in this module</h2>
            <ul class="side-links side-links-status" role="list">${extras.map((x) => html`<li><a href="${x.href}"><span class="side-link-kind">${SD.ui.kindBadge(x.kind)}</span><span>${x.label}</span></a>${L.statusBadge(L.itemStatus(x.id))}</li>`)}</ul></section>` : ''}
          <section class="card side-card" aria-labelledby="mod-cs-h"><h2 class="side-title" id="mod-cs-h">${icon('reference', { size: 16 })}Cheat sheets</h2>
            ${cheats.filter((x) => x.cs).length ? html`<ul class="side-links" role="list">${cheats.filter((x) => x.cs).map((x) => html`<li><a href="#/reference/${x.id}">${icon('printer', { size: 16 })}<span>${x.cs.title}</span></a></li>`)}</ul>` : html`<p class="side-text">No cheat sheet for this module in this build.</p>`}
            ${L.isDev() && cheats.some((x) => !x.cs) ? html`<p class="field-hint">Dev build: ${cheats.filter((x) => !x.cs).map((x) => x.id).join(', ')} not in this build.</p>` : ''}</section>
          ${(m.references || []).length ? html`<section class="card side-card" aria-labelledby="mod-ref-h"><h2 class="side-title" id="mod-ref-h">${icon('external', { size: 16 })}References</h2>${L.refsList(m.references)}</section>` : ''}
        </aside>
      </div>`);
    let quiz = null;
    const qEl = rootEl.querySelector('.mod-quiz');
    if (quizN) quiz = L.mountQuiz(qEl, m.quiz, { id: `${m.id}-quiz`, mode: 'quiz', doneHref: `#/learn/${m.id}`, doneLabel: 'Back to the module' });
    else qEl.innerHTML = String(SD.ui.empty({ title: 'No module quiz in this build', body: L.srcNote(`src/content/${m.id}/module.yaml`), compact: true }));
    const onClick = (e) => {
      if (e.target.closest('[data-act="placement"]')) runPlacement(m, () => SD.router.refresh());
    };
    rootEl.addEventListener('click', onClick);
    SD.layout.tocFrom(rootEl, '.module-layout > .col-stack > .card > h2, .module-layout > .col-stack > .card > .card-head h2');
    return () => { if (quiz) quiz.destroy(); rootEl.removeEventListener('click', onClick); };
  }

  // ------------------------------------------------------------------ route
  function render(rootEl, args, ctx) {
    const [mid, lid] = args;
    if (!mid) return renderIndex(rootEl);
    const m = L.module(mid);
    if (!m) return L.missing(rootEl, { crumbs: [{ label: 'Learn', href: '#/learn' }, { label: mid }], title: 'Module not found', emptyTitle: `“${mid}” is not a module of this course`, body: 'Modules are numbered m01 to m10.' });
    if (lid) return L.renderLesson(rootEl, m, lid, ctx);
    return renderModule(rootEl, m);
  }
  SD.router.register('learn', render, {
    title: (args) => {
      const m = args[0] && L.module(args[0]);
      if (args[1]) { const l = L.outline(args[1]); return l ? `${l.num} ${l.title}` : 'Lesson'; }
      return m ? `Module ${m.num}: ${m.title}` : 'Learn';
    },
    nav: 'learn',
  });
  SD.screens.learn = render;
  L.sessionList = sessionList;
  L.moduleStats = moduleStats;
  L.runPlacement = runPlacement;
})(typeof window !== 'undefined' ? window : globalThis);
