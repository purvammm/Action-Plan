/* #/review/<id> — the mixed quiz (quiz id <reviewId>, as SD.quiz.routeFor and titleFor expect), due flashcards
   reviewed inline, the weakest topic with a link to the lesson, and the timed mini-round (part id "miniround":
   prompt, timer, canvas or text area, checklist, model answer after commit; recorded in mocks as "miniround").
   #/quiz/<quizId> — a full-page module quiz with "Retry the ones you missed"; other quiz ids open their page. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const D = () => SD.store.data;

  /** The mini-round / practical as one design question through SD.quiz, so the canvas, the checklist, the model
      after commit and the self-rating behave exactly as everywhere else. */
  L.designRound = function (el, o) {
    const q = { id: o.qid || 'round', type: 'design', q: o.title ? `<p><strong>${U.esc(o.title)}</strong></p>` : '', prompt: o.prompt, minutes: o.minutes, checklist: o.checklist || [], model: o.model };
    const canvas = SD.widgets.has('canvas');
    el.innerHTML = String(html`${!canvas ? html`<div class="round-timer" data-round-timer></div>` : ''}<div class="round-quiz"></div>`);
    let timer = null;
    if (!canvas) timer = L.countdown(el.querySelector('[data-round-timer]'), { id: `${o.quizId}-timer`, minutes: o.minutes || 25, label: o.timerLabel || 'Timed round' });
    const startedAt = L.nowISO();
    const quiz = L.mountQuiz(el.querySelector('.round-quiz'), [q], {
      id: o.quizId, mode: 'list', save: false, lessonId: o.lessonId,
      onResult(qq, r, answer) {
        const cv = !timer && SD.canvas && typeof SD.canvas.get === 'function' ? SD.canvas.get(`${o.quizId}--${q.id}`) : null;
        if (o.onResult) o.onResult({ rating: answer && answer.rating, text: answer && answer.text, elapsedMs: timer ? timer.elapsedMs() : cv && cv.minutes ? cv.minutes * 60000 : null, startedAt, result: r });
      },
    });
    return { destroy() { if (timer) timer.destroy(); quiz.destroy(); }, timer };
  };

  // ------------------------------------------------------------------ #/review/<id>
  function render(rootEl, args) {
    const id = args[0];
    const r = id && SD.C.reviews[id];
    const m = r ? L.module(r.module) : id ? L.module(String(id).slice(0, 3)) : null;
    if (!r) return L.missing(rootEl, { crumbs: L.crumbsLearn(m, [{ label: 'Review' }]), title: m && m.review === id ? `Review: module ${m.num}` : 'Review not found', emptyTitle: m && m.review === id ? 'This review is not in this build' : `“${id || ''}” is not a review of this course`, body: 'Reviews close modules 1, 3, 4, 6, 7 and 9.' });
    const s = L.sessionOf(r.id);
    const due = SD.srs.due();
    const weak = L.weakTopic();
    const mr = r.miniround || null;
    const handles = [];
    let n = 0;
    const part = (pid, title, body, o) => L.part(Object.assign({ id: pid, num: ++n, title, body }, o || {}));
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: L.crumbsLearn(m, [{ label: 'Review' }]),
      eyebrow: html`${SD.ui.kindBadge('review')}<span>Module ${m ? m.num : ''} review</span>${s ? html`<span>· Session ${s.num}</span>` : ''}`,
      title: r.title, testid: 'review-head',
      meta: html`<span class="page-meta-item">${icon('clock', { size: 16 })}${r.minutes || 60} min</span><span class="page-meta-item">${icon('practice', { size: 16 })}${U.plural((r.quiz || []).length, 'question')}</span>
        <span class="page-meta-item">${icon('cards', { size: 16 })}${U.plural(due.length, 'card')} due</span>${mr ? html`<span class="page-meta-item">${icon('timer', { size: 16 })}${mr.minutes || 25}-minute mini-round</span>` : ''}`,
      actions: s ? SD.ui.button({ label: `Session ${s.num}`, href: `#/session/${s.id}`, kind: 'secondary', icon: 'list' }) : '',
    })}
      ${r.intro ? html`<div class="card card-tint review-intro">${L.prose(r.intro)}</div>` : ''}
      <div class="review-body">
        ${part('quiz', 'Mixed quiz', html`<p class="part-sub">About six questions from this module and four from earlier ones, mixed so that you retrieve, not recognise.</p>${L.lastAttemptLine(r.id)}<div class="card review-quiz" data-quiz-host="review"></div>`)}
        ${part('cards', 'Due flashcards', html`<p class="part-sub">${due.length ? `${U.plural(due.length, 'card')} due today across every module. Rate each one honestly: the schedule depends on it.` : 'Nothing is due today.'}</p><div class="card review-cards" data-srs-host></div>`)}
        ${part('weakest', 'Your weakest topic', weak ? html`<div class="card weak-card" data-testid="weakest"><div class="weak-card-main">${icon('alert', { size: 22 })}<div><p class="weak-card-title">${weak.kind === 'topic' ? html`Topic: <strong>${weak.title}</strong>` : html`<strong>${weak.title}</strong>`}</p>
            <p class="muted small">${weak.acc != null ? `${L.pct(weak.acc)} correct` : ''}${weak.n ? ` across ${U.plural(weak.n, 'answer')}` : ''}${weak.lesson ? ` · revise ${weak.lesson.num} ${weak.lesson.title}` : ''}</p></div></div>
            <div class="btn-row">${SD.ui.button({ label: weak.lesson ? `Revise lesson ${weak.lesson.num}` : 'Revise it', href: weak.href, kind: 'primary', size: 'sm', icon: 'arrow-right' })}${weak.lesson ? SD.ui.button({ label: 'Its quick questions', href: `${weak.href}#part-quick`, kind: 'ghost', size: 'sm' }) : ''}</div></div>`
          : html`<div class="card">${SD.ui.empty({ title: 'No weak spot shows yet', body: 'Your quiz answers decide this. Take the mixed quiz above, or a module quiz, and the weakest topic appears here with a link to its lesson.', compact: true })}</div>`)}
        ${mr ? part('miniround', `Timed mini-round: ${mr.title || 'design'}`, html`<p class="part-sub">${mr.minutes || 25} minutes on the canvas (or on paper and the text box). The model answer opens after you commit; then rate yourself honestly.</p><div class="card round-card" data-round-host></div>
            <div class="round-history" data-round-history>${roundHistory(r.id)}</div>`) : ''}
      </div>`);
    handles.push(L.mountQuiz(rootEl.querySelector('[data-quiz-host="review"]'), r.quiz || [], { id: r.id, mode: 'quiz', doneHref: m ? `#/learn/${m.id}` : '#/learn', doneLabel: 'Back to the module' }));
    handles.push(SD.srs.review(rootEl.querySelector('[data-srs-host]'), { limit: 30, compact: true, autofocus: false }));
    if (mr) {
      handles.push(L.designRound(rootEl.querySelector('[data-round-host]'), {
        quizId: `${r.id}-mini`, qid: 'miniround', title: mr.title, prompt: mr.prompt, minutes: mr.minutes || 25, checklist: mr.checklist, model: mr.model, timerLabel: 'Mini-round',
        onResult(res) {
          SD.store.update((d) => {
            d.mocks.push({ id: U.uid('mini'), prompt: r.id, format: 'miniround', startedAt: res.startedAt, finishedAt: L.nowISO(), elapsed: res.elapsedMs != null ? Math.round(res.elapsedMs / 1000) : null, rating: res.rating, notes: String(res.text || '').slice(0, 300) });
            if (d.mocks.length > 60) d.mocks.splice(0, d.mocks.length - 60);
          }, { mock: 'miniround' });
          const h = rootEl.querySelector('[data-round-history]');
          if (h) h.innerHTML = String(roundHistory(r.id));
        },
      }));
    }
    L.dedupeIds(rootEl, ['quiz', 'cards', 'weakest', 'miniround']);
    L.toc(rootEl, U.$$('.review-body > .lesson-part', rootEl).map((x) => ({ id: x.id, text: x.querySelector('.part-title span:last-child').textContent, level: 2 })));
    return () => { for (const h of handles) { try { h.destroy(); } catch (e) { console.error(e); } } };
  }
  function roundHistory(promptId) {
    const list = (D().mocks || []).filter((x) => x.format === 'miniround' && x.prompt === promptId).slice(-3).reverse();
    if (!list.length) return '';
    const R = { 1: 'Got it', 0.5: 'Partly', 0: 'Missed it' };
    return html`<p class="field-hint">${icon('clock', { size: 14 })} Earlier rounds: ${list.map((x, i) => html`${i ? ' · ' : ''}${L.day(x.finishedAt)}: ${R[x.rating] || 'rated'}${x.elapsed ? ` in ${U.fmtMinutes(x.elapsed / 60)}` : ''}`)}. Self-checked.</p>`;
  }
  SD.router.register('review', render, { title: (args) => { const r = SD.C.reviews[args[0]]; return r ? r.title : 'Review'; }, nav: 'learn' });
  SD.screens.review = render;

  // ------------------------------------------------------------------ #/quiz/<quizId>
  function redirect(rootEl, href) {
    rootEl.innerHTML = String(html`<p class="muted redirect-note">Opening…</p>`);
    setTimeout(() => SD.router.go(href, { replace: true }), 0);
    return null;
  }
  function renderQuiz(rootEl, args) {
    const id = String(args[0] || '');
    let mm;
    if ((mm = /^((m\d\d)-l\d+)-(quick|tryit)$/.exec(id))) return redirect(rootEl, L.lessonHref(mm[1], mm[3] === 'quick' ? 'part-quick' : 'part-tryit'));
    if (SD.C.reviews[id] || /^m\d\d-review$/.test(id)) return redirect(rootEl, `#/review/${id}`);
    if (SD.C.checkpoints[id] || /^m\d\d-checkpoint$/.test(id)) return redirect(rootEl, `#/checkpoint/${id}`);
    if (/^weekly-/.test(id)) return redirect(rootEl, '#/practice/weekly');
    if ((mm = /^place-(m\d\d)$/.exec(id))) return redirect(rootEl, `#/learn/${mm[1]}`);
    if (/^catchup-/.test(id)) return redirect(rootEl, '#/session/catchup');
    if (/^sprint-\d+$/.test(id)) return redirect(rootEl, `#/practice/sprints/${id}`);
    const m = (mm = /^(m\d\d)-quiz$/.exec(id)) ? L.module(mm[1]) : null;
    if (!m) return L.missing(rootEl, { crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Quiz' }], title: 'Quiz not found', emptyTitle: `“${id}” is not a quiz of this course`, body: 'Module quizzes are listed on the Practice page.', action: SD.ui.button({ label: 'Open Practice', href: '#/practice', kind: 'primary' }) });
    const qs = m.quiz || [];
    const last = SD.quiz.latest(id);
    const misses = last && last.wrong ? qs.filter((q) => last.wrong.includes(q.id)) : [];
    let handle = null;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: `Module ${m.num}`, href: `#/learn/${m.id}` }, { label: 'Quiz' }],
      eyebrow: html`${SD.ui.kindBadge('lesson')}<span>Module ${m.num} quiz</span>`, title: m.title, testid: 'quiz-head',
      lead: qs.length ? `${U.plural(qs.length, 'question')}, one at a time. Every option explains itself after you commit, and wrong answers can become flashcards.` : '',
      meta: html`${L.bestScore(id) != null ? html`<span class="page-meta-item">${icon('trophy', { size: 16 })}Best ${L.pct(L.bestScore(id))}</span>` : ''}<span class="page-meta-item">${icon('list', { size: 16 })}${U.plural((D().quizzes[id] || []).length, 'saved attempt')}</span>`,
    })}
      <div class="quiz-page">
        ${misses.length ? html`<div class="card card-blue retry-card" data-testid="retry-card"><p>${icon('reset', { size: 18 })}<span>Last attempt (${U.fmtRelDay(last.at)}): <strong>${U.fmtNum(last.score, 1)} of ${last.total}</strong>. Retry only the ${U.plural(misses.length, 'question')} you missed, or take the whole quiz again.</span></p>
          <div class="btn-row">${SD.ui.button({ label: `Retry the ${misses.length} you missed`, kind: 'primary', size: 'sm', act: 'retry-misses', testid: 'retry-misses' })}${SD.ui.button({ label: 'Whole quiz', kind: 'ghost', size: 'sm', act: 'whole' })}</div></div>` : ''}
        <section class="card" aria-label="Quiz"><div data-quiz-host="page"></div></section></div>`);
    const host = rootEl.querySelector('[data-quiz-host="page"]');
    const whole = () => { if (handle) handle.destroy(); host.className = ''; handle = L.mountQuiz(host, qs, { id, mode: 'quiz', doneHref: `#/learn/${m.id}`, doneLabel: 'Back to the module' }); };
    const retry = () => {
      if (handle) handle.destroy();
      host.className = '';
      handle = L.mountQuiz(host, misses, {
        id, mode: 'quiz', save: false, doneHref: `#/learn/${m.id}`, doneLabel: 'Back to the module',
        onDone(res) { SD.quiz.save(id, { at: L.nowISO(), score: res.score, total: res.total, seconds: res.seconds, wrong: res.wrong, answers: {}, retry: 1 }); },
      });
    };
    whole();
    const onClick = (e) => {
      const b = e.target.closest('[data-act="retry-misses"], [data-act="whole"]');
      if (!b) return;
      if (b.dataset.act === 'retry-misses') retry(); else whole();
      const stem = host.querySelector('.q-stem');
      if (stem) stem.focus();
    };
    rootEl.addEventListener('click', onClick);
    return () => { if (handle) handle.destroy(); rootEl.removeEventListener('click', onClick); };
  }
  SD.router.register('quiz', renderQuiz, { title: (args) => SD.quiz.titleFor(args[0] || 'Quiz'), nav: 'practice' });
  SD.screens.quiz = renderQuiz;
  L.redirect = redirect;
})(typeof window !== 'undefined' ? window : globalThis);
