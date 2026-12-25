/* Lesson pages (#/learn/<moduleId>/<lessonId>) in the B4 anatomy order. Every part has a stable id for
   "On this page" and the Session screen: part-simple, part-analogy, part-how, part-example, part-tryit,
   part-mistakes, part-production, part-deeper, part-interview, part-recall, part-quick, part-refs.
   This file renders the shared anatomy and the concept kind; walkthroughs (33-…) and machine-coding pages
   (34-…) replace How it works, Worked example and Try it through SD.learn.kinds[kind]. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const D = () => SD.store.data;

  const PARTS = [
    ['part-simple', 'In simple words'], ['part-analogy', 'Real-world analogy'], ['part-how', 'How it works'],
    ['part-example', 'Worked example'], ['part-tryit', 'Try it'], ['part-mistakes', 'Common mistakes'],
    ['part-production', 'In production'], ['part-deeper', 'Go deeper'], ['part-interview', 'Say this in the interview'],
    ['part-recall', 'Quick recall'], ['part-quick', 'Quick questions'], ['part-refs', 'Official references'],
  ];
  L.PARTS = PARTS;
  L.kinds = L.kinds || {};

  // ------------------------------------------------------------------ header and completion
  function completeButton(lid, o) {
    const done = SD.plan.isLessonDone(lid);
    return SD.ui.button({
      label: done ? 'Completed' : 'Mark complete', icon: done ? 'check-circle' : 'check', kind: done ? 'secondary' : 'primary',
      size: o && o.size, act: 'complete', pressed: done, testid: o && o.testid ? o.testid : 'mark-complete',
      cls: `complete-btn${done ? ' is-done' : ''}`, title: done ? 'Completed: press to mark it as not complete' : 'Marks the lesson complete and adds its flashcards to your deck',
    });
  }
  function statusLine(lid) {
    const r = D().lessons[lid] || {};
    if (r.done) return html`${SD.ui.badge(`Completed ${L.day(r.doneAt)}`, 'ok', { icon: 'check-circle' })}`;
    if (r.testedOut) return html`${SD.ui.badge('Tested out', 'blue', { icon: 'star', title: `Placement check passed ${r.testedOut}` })}`;
    return '';
  }
  function header(lesson, m) {
    const info = L.outline(lesson.id) || lesson;
    const pre = (lesson.prereqs || []).filter(Boolean);
    const cont = lesson.continues ? L.outline(lesson.continues) : null;
    const next = Object.values(SD.C.lessons || {}).find((x) => x.continues === lesson.id);
    const meta = html`<span class="page-meta-item">${icon('clock', { size: 16 })}${lesson.minutes || info.minutes || 60} min</span>
      ${lesson.label ? html`<span class="page-meta-item">${SD.ui.badge(lesson.label, L.labelTone(lesson.label))}</span>` : ''}
      <span class="page-meta-item" data-lesson-status>${statusLine(lesson.id)}</span>
      <span class="page-meta-item prereqs">${icon('layers', { size: 16 })}${pre.length ? html`<span>Before this: ${pre.map((id, i) => html`${i ? ', ' : ''}${L.lessonLink(id)}`)}</span>` : html`<span>No prerequisites</span>`}</span>
      ${cont ? html`<span class="page-meta-item" data-testid="continues">${icon('arrow-left', { size: 16 })}<span>Continues <a href="${L.lessonHref(cont.id)}">${cont.num} ${cont.title}</a></span></span>` : ''}
      ${next ? html`<span class="page-meta-item">${icon('arrow-right', { size: 16 })}<span>Continued in <a href="${L.lessonHref(next.id)}">${next.num} ${next.title}</a></span></span>` : ''}`;
    return SD.ui.pageHead({
      crumbs: L.crumbsLearn(m, [{ label: `${info.num || lesson.num}` }]),
      eyebrow: html`${SD.ui.kindBadge(lesson.kind === 'concept' ? 'lesson' : lesson.kind)}<span>${lesson.num}</span><span>· Module ${m.num}</span>`,
      title: lesson.title, meta, testid: 'lesson-head', cls: 'lesson-head',
      actions: completeButton(lesson.id),
    });
  }
  function revisionBox(m) {
    const cs = (m.cheatsheets || []).map((id) => (SD.C.cheatsheets || []).find((c) => c.id === id)).filter(Boolean);
    return html`<aside class="rev-only rev-box" role="note">${icon('bolt', { size: 18 })}<div><p><strong>Revision mode.</strong> Long explanations are hidden; the interview answer, the traps, key tables and quick recall stay.</p>
      ${cs.length ? html`<p class="rev-links">Cheat sheets: ${cs.map((c, i) => html`${i ? ' · ' : ''}<a href="#/reference/${c.id}">${c.title}</a>`)}</p>` : ''}</div></aside>`;
  }

  // ------------------------------------------------------------------ default parts (concept lessons)
  const concept = {
    how(lesson) { return { body: L.prose(lesson.how, 'prose-how') }; },
    example(lesson) {
      const ex = lesson.example || {};
      return {
        body: html`${ex.intro ? L.prose(ex.intro, 'ex-intro') : ''}${L.exampleTabs(ex.tabs, { id: `${lesson.id}-ex` })}${ex.after ? L.prose(ex.after, 'ex-after') : ''}`,
      };
    },
    tryit(lesson) {
      const qs = lesson.tryit || [];
      return {
        sub: qs.length ? 'Commit an answer before the reveal: committing first is what makes the explanation stick.' : '',
        body: html`${L.lastAttemptLine(`${lesson.id}-tryit`)}<div class="tryit-quiz" data-quiz-host="tryit"></div>`,
        mount(rootEl, h) {
          const el = rootEl.querySelector('[data-quiz-host="tryit"]');
          if (!qs.length) { el.innerHTML = String(SD.ui.empty({ title: 'No tasks here', compact: true })); return; }
          h.push(L.mountQuiz(el, qs, { id: `${lesson.id}-tryit`, mode: 'list', lessonId: lesson.id, onResult: (q, r) => recordTried(lesson.id, q, r) }));
        },
      };
    },
  };
  L.kinds.concept = concept;
  function recordTried(lid, q, r) {
    SD.store.update((d) => {
      const x = d.lessons[lid] || (d.lessons[lid] = {});
      x.tried = x.tried || {};
      x.tried[q.id] = r && r.ok ? 1 : 0;
    }, { lesson: lid });
  }
  L.recordTried = recordTried;

  function mistakes(lesson) {
    const list = lesson.mistakes || [];
    if (!list.length) return html`<p class="muted">No mistakes listed.</p>`;
    return html`<ol class="mistakes" role="list">${list.map((x, i) => html`<li class="mistake"><span class="mistake-num" aria-hidden="true">${i + 1}</span>
      <div class="mistake-body"><p class="mistake-what">${icon('alert', { size: 18 })}<span>${raw(x.mistake || '')}</span></p><div class="mistake-fix"><p class="mistake-fix-label">${icon('check', { size: 16 })}Fix</p>${L.prose(x.fix)}</div></div></li>`)}</ol>`;
  }
  function interview(lesson) {
    const iv = lesson.interview || {};
    const words = U.textOf(iv.answer || '').split(/\s+/).filter(Boolean).length;
    const secs = Math.round((words / 140) * 60);
    const long = lesson.kind === 'walkthrough';
    return html`<div class="iv-answer"><p class="iv-meta">${icon('interview', { size: 16 })}<span>${long ? 'The 3-minute spoken summary' : 'A 30–45 second spoken answer'}: about ${U.plural(words, 'word')}, ${secs >= 90 ? `${Math.round(secs / 60)} minutes` : `${secs} seconds`} at a calm pace. Say it out loud.</span></p>
      ${L.prose(iv.answer, 'iv-prose')}</div>
      ${(iv.followups || []).length ? html`<h3 class="h-sub">Likely follow-up questions</h3>${SD.ui.accordion((iv.followups || []).map((f, i) => ({ title: raw(f.q || ''), html: String(L.prose(f.a)), meta: `Follow-up ${i + 1}` })), { cls: 'followups' })}` : ''}`;
  }
  function recall(lesson) {
    const rc = lesson.recall || {};
    const cards = rc.cards || [];
    return html`${rc.line ? html`<p class="recall-line">${icon('bolt', { size: 18 })}<span>${raw(rc.line)}</span></p>` : ''}
      ${cards.length ? html`<div class="recall-cards">${cards.map((c, i) => html`<details class="recall-card"><summary><span class="recall-n">Card ${i + 1}</span><span class="recall-front">${raw(c.front || '')}</span><span class="recall-show">${icon('eye', { size: 14 })}Show answer</span></summary><div class="recall-back">${raw(c.back || '')}</div></details>`)}</div>
      <p class="recall-status" data-recall-status>${deckStatus(lesson)}</p>` : ''}`;
  }
  function deckStatus(lesson) {
    const ids = SD.srs.lessonCardIds(lesson.id);
    if (!ids.length) return '';
    const inDeck = ids.filter((id) => SD.srs.has(id));
    if (!inDeck.length) return html`${icon('cards', { size: 16 })}<span>These ${U.plural(ids.length, 'card')} join your flashcard deck when you mark the lesson complete.</span>`;
    const due = inDeck.map((id) => D().cards[id].due).sort()[0];
    return html`${icon('check-circle', { size: 16 })}<span>${inDeck.length === ids.length ? 'All' : `${inDeck.length} of`} ${U.plural(ids.length, 'card')} are in your deck; the next is due ${U.fmtRelDay(due)}. <a href="#/practice/cards">Review flashcards</a></span>`;
  }

  function finishCard(lesson, nav) {
    const done = SD.plan.isLessonDone(lesson.id);
    return html`<section class="card finish-lesson" aria-labelledby="fin-l-h" data-testid="lesson-finish"><div class="finish-lesson-text"><h2 class="card-title" id="fin-l-h">${icon('flag', { size: 20 })}Finished the lesson?</h2>
      <p class="card-sub" data-finish-text>${done ? 'This lesson is complete. Its flashcards are in your deck.' : `Marking it complete adds ${U.plural(SD.srs.lessonCardIds(lesson.id).length, 'flashcard')} to your deck, due tomorrow.`}</p></div>
      <div class="btn-row">${completeButton(lesson.id, { testid: 'mark-complete-end' })}${nav.next ? SD.ui.button({ label: `Next: ${nav.next.num}`, href: L.lessonHref(nav.next.id), kind: 'ghost', iconRight: 'arrow-right' }) : ''}</div></section>`;
  }
  function neighbours(nav) {
    if (!nav.prev && !nav.next) return '';
    return html`<nav class="lesson-nav" aria-label="Previous and next lesson">
      ${nav.prev ? html`<a class="lnav" href="${L.lessonHref(nav.prev.id)}"><span class="lnav-dir">${icon('chevron-left', { size: 16 })}Previous lesson</span><span class="lnav-title">${nav.prev.num} ${nav.prev.title}</span></a>` : html`<span></span>`}
      ${nav.next ? html`<a class="lnav lnav-next" href="${L.lessonHref(nav.next.id)}"><span class="lnav-dir">Next lesson${icon('chevron', { size: 16 })}</span><span class="lnav-title">${nav.next.num} ${nav.next.title}</span></a>` : ''}</nav>`;
  }

  // ------------------------------------------------------------------ the page
  L.renderLesson = function (rootEl, m, lid, ctx) {
    const info = L.outline(lid);
    const lesson = L.lesson(lid);
    if (!info && !lesson) return L.missing(rootEl, { crumbs: L.crumbsLearn(m, [{ label: lid }]), title: 'Lesson not found', emptyTitle: `“${lid}” is not a lesson of module ${m.num}`, action: SD.ui.button({ label: `Back to module ${m.num}`, href: `#/learn/${m.id}`, kind: 'primary' }) });
    if (!lesson) {
      return L.missing(rootEl, {
        crumbs: L.crumbsLearn(m, [{ label: info.num }]), eyebrow: html`${SD.ui.kindBadge(info.kind === 'concept' ? 'lesson' : info.kind)}<span>${L.kindLabel(info.kind)} ${info.num}</span>`, title: info.title,
        emptyTitle: 'This lesson is not in this build', body: `Lesson ${info.num} is part of the plan, but its page is not in this file.`,
        action: SD.ui.button({ label: `Back to module ${m.num}`, href: `#/learn/${m.id}`, kind: 'primary' }),
      });
    }
    if (lesson.module && lesson.module !== m.id) return L.redirect(rootEl, L.lessonHref(lid));
    const kind = L.kinds[lesson.kind] || concept;
    const nav = L.prevNext(lid);
    const how = (kind.how || concept.how)(lesson, m);
    const ex = (kind.example || concept.example)(lesson, m);
    const tri = (kind.tryit || concept.tryit)(lesson, m);
    const gate = kind.gate ? kind.gate(lesson, m) : null;
    const handles = [];
    const deeperBody = html`<details class="deeper" id="deeper-box"><summary class="deeper-summary">${icon('chevron-down', { size: 18, cls: 'acc-chevron' })}<span>${lesson.kind === 'mc' ? 'Show the extensions and how the design absorbs each one' : 'Show the detail for follow-up questions'}</span></summary>${L.prose(lesson.deeper)}</details>`;
    const parts = [
      L.part({ id: 'part-simple', num: 1, title: 'In simple words', body: L.prose(lesson.simple, 'prose-lead') }),
      L.part({ id: 'part-analogy', num: 2, title: 'Real-world analogy', revHide: true, body: html`${L.prose(lesson.analogy && lesson.analogy.text)}${lesson.analogy && lesson.analogy.limit ? html`<div class="analogy-limit"><p class="analogy-limit-title">${icon('alert', { size: 16 })}Where it stops being accurate</p>${L.prose(lesson.analogy.limit)}</div>` : ''}` }),
      L.part(Object.assign({ id: 'part-how', num: 3, title: 'How it works', cls: `part-how kind-${lesson.kind || 'concept'}` }, how)),
      L.part(Object.assign({ id: 'part-example', num: 4, title: lesson.kind === 'walkthrough' ? 'Worked example: the model answer' : lesson.kind === 'mc' ? 'Worked example: the solution' : 'Worked example', revHide: true }, ex)),
      L.part(Object.assign({ id: 'part-tryit', num: 5, title: 'Try it', revHide: true }, tri)),
      L.part({ id: 'part-mistakes', num: 6, title: 'Common mistakes', body: mistakes(lesson) }),
      L.part({ id: 'part-production', num: 7, title: 'In production', revHide: true, body: L.prose(lesson.production) }),
      L.part({ id: 'part-deeper', num: 8, title: lesson.kind === 'mc' ? 'Go deeper: extensions interviewers add' : 'Go deeper', revHide: true, body: deeperBody }),
      L.part({ id: 'part-interview', num: 9, title: 'Say this in the interview', cls: 'part-interview', body: interview(lesson) }),
      L.part({ id: 'part-recall', num: 10, title: 'Quick recall', body: recall(lesson) }),
      L.part({ id: 'part-quick', num: 11, title: 'Quick questions', revHide: true, sub: 'Three retrieval questions. Answer from memory before you scroll back up.', body: html`${L.lastAttemptLine(`${lesson.id}-quick`)}<div class="quick-quiz" data-quiz-host="quick"></div>` }),
      L.part({ id: 'part-refs', num: 12, title: 'Official references', revHide: true, body: L.refsList(lesson.references) }),
    ];
    rootEl.innerHTML = String(html`<article class="lesson kind-${lesson.kind || 'concept'}" data-lesson-id="${lesson.id}" data-testid="lesson">
      ${header(lesson, m)}${revisionBox(m)}
      ${gate ? gate.body : ''}
      <div class="lesson-body">${parts}</div>
      ${L.notesBox(lesson.id, lesson.notesPrompt)}
      ${finishCard(lesson, nav)}
      ${neighbours(nav)}</article>`);

    // Quizzes and kind-specific parts
    for (const p of [how, ex, tri, gate]) if (p && p.mount) p.mount(rootEl, handles);
    const qEl = rootEl.querySelector('[data-quiz-host="quick"]');
    const quick = lesson.quick || [];
    if (quick.length) {
      handles.push(L.mountQuiz(qEl, quick, {
        id: `${lesson.id}-quick`, mode: 'list', lessonId: lesson.id,
        onDone() {
          if (SD.plan.isLessonDone(lesson.id)) return;
          SD.ui.toast('Quick questions done. Mark the lesson complete to add its flashcards.', 'neutral', { action: { label: 'Mark complete', onClick: () => setComplete(true) } });
        },
      }));
    } else qEl.innerHTML = String(SD.ui.empty({ title: 'No quick questions here', compact: true }));

    // "On this page"
    const tocItems = () => {
      const items = [];
      if (gate && gate.toc) items.push(gate.toc);
      for (const [id, text] of PARTS) {
        items.push({ id, text, level: 2 });
        if (id === 'part-how') {
          const sel = lesson.kind === 'walkthrough' || lesson.kind === 'mc' ? '#part-how .wt-h[id]' : '#part-how h3[id]';
          U.$$(sel, rootEl).filter((h) => !h.closest('.q, .widget, .deeper, [hidden]')).slice(0, 14).forEach((h) => items.push({ id: h.id, text: h.textContent.trim(), level: 3 }));
        }
      }
      return items;
    };
    const buildToc = () => L.toc(rootEl, tocItems());
    buildToc();
    const offRevStore = L.onRevision(buildToc);
    rootEl.addEventListener('sd:retoc', buildToc);
    const offRev = () => { offRevStore(); rootEl.removeEventListener('sd:retoc', buildToc); };

    function setComplete(on) {
      SD.plan.completeLesson(lesson.id, on);
      const done = SD.plan.isLessonDone(lesson.id);
      U.$$('[data-act="complete"]', rootEl).forEach((b) => {
        const fresh = document.createElement('div');
        fresh.innerHTML = String(completeButton(lesson.id, { testid: b.dataset.testid }));
        b.replaceWith(fresh.firstElementChild);
      });
      const st = rootEl.querySelector('[data-lesson-status]');
      if (st) st.innerHTML = String(statusLine(lesson.id));
      const rs = rootEl.querySelector('[data-recall-status]');
      if (rs) rs.innerHTML = String(deckStatus(lesson));
      const ft = rootEl.querySelector('[data-finish-text]');
      if (ft) ft.textContent = done ? 'This lesson is complete. Its flashcards are in your deck.' : `Marking it complete adds ${U.plural(SD.srs.lessonCardIds(lesson.id).length, 'flashcard')} to your deck, due tomorrow.`;
      const n = SD.srs.lessonCardIds(lesson.id).length;
      if (on) SD.ui.toast(`Lesson ${lesson.num} complete${n ? `: ${U.plural(n, 'flashcard')} join your deck, due tomorrow` : ''}.`, 'ok');
      else SD.ui.toast(`Lesson ${lesson.num} is no longer marked complete. Its cards stay in your deck.`, 'neutral');
      SD.ui.announce(done ? 'Lesson marked complete' : 'Lesson marked not complete');
    }
    const onClick = (e) => {
      const b = e.target.closest('[data-act="complete"]');
      if (!b) return;
      setComplete(!SD.plan.isLessonDone(lesson.id));
      const again = rootEl.querySelector(`[data-testid="${b.dataset.testid}"]`);
      if (again) again.focus();
    };
    rootEl.addEventListener('click', onClick);
    const offNotes = L.wireNotes(rootEl);
    const offDl = L.wireDownloads(rootEl);
    if (kind.afterRender) kind.afterRender(rootEl, lesson, ctx, handles);
    return () => {
      offNotes(); offDl(); offRev();
      rootEl.removeEventListener('click', onClick);
      for (const h of handles) { try { if (h && h.destroy) h.destroy(); } catch (e) { console.error(e); } }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
