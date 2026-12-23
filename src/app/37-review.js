/* Weekly reviews (#/review/rev1…rev4) and checkpoints (#/checkpoint/cp1…cp5), B3 and B5.
 * A review: an interleaved mixed quiz, due flashcards, the retry queue, the weakest topics from App.progress and
 * the drill. A checkpoint: a mixed test, the practical brief with its files, a self-check list and rubric
 * (state.checkpoints[cp].practical and .rubric), a 10-minute spoken walk-through with a timer and the points a strong
 * answer covers (.walkthrough), cp4's timed drills and cp5's parts. Finishing sets checkpoints[cp].done, which
 * completes the phase. Owned by shell-learn. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const U = App.util;
  const L = App.learn;
  const st = () => App.store.state;
  const modNames = (ids) => ids.map((x) => L.mod(x)).filter(Boolean).map((m) => m.n).join(', ');

  /** "Start" button that swaps itself for a quiz (timing starts when the learner is ready). */
  function quizLauncher({ label, ids, kind, ref, title, minutes, onDone }) {
    const box = h('div.quiz-launch');
    const atts = L.attemptsFor(kind, ref);
    const last = atts[atts.length - 1];
    const btn = h('button.btn.btn-primary', { type: 'button' }, label);
    btn.addEventListener('click', () => {
      const parts = [];
      if (minutes) parts.push(L.countdown({ minutes, label: `Time box: ${minutes} minutes` }));
      parts.push(App.quiz.run({ title, questionIds: ids, kind, ref, headingLevel: 3, onDone }));
      box.replaceChildren(...parts);
      const t = box.querySelector('.cd-actions button');
      if (t) t.click();
      L.focus(box.querySelector('.quiz-pos') || box);
    });
    box.append(
      ids.length ? h('p', `${L.plural(ids.length, 'question')}${minutes ? `, about ${minutes} minutes` : ''}. `, last ? `Last attempt: ${last.score} of ${last.total} on ${L.fmtDay(last.at)}.` : 'Not attempted yet.') : h('p.muted', 'No questions from these modules are in this build yet.'),
      ids.length ? h('p', btn) : null);
    return box;
  }

  // ------------------------------------------------------------------ weekly review
  function reviewPage(p) {
    const r = App.C.reviews[p.id];
    if (!r) return L.notFound('Review not found');
    const m = L.mod(r.module);
    const sess = L.sessionFor(r.id);
    const page = h('div.page.review-page');
    const toc = [];
    let n = 0;
    const sec = (key, title, kids) => { n += 1; const s = L.section({ id: `rev-${key}`, n, title, cls: 'rev-part' }, ...kids.filter(Boolean)); toc.push({ id: s.id, text: `${n}. ${title}` }); page.appendChild(s); return s; };
    page.appendChild(L.ui.pageHeader({
      kicker: 'Weekly review', title: r.title, back: m ? { href: `#/learn/${m.id}`, label: `Module ${m.n}` } : null,
      lead: `About ${r.minutes} minutes. Retrieval beats rereading: answer first, check second.`,
      meta: sess ? h('p.review-session', 'This is session ', h('a', { href: `#/session/${sess.id}` }, String(sess.n)), ' in your plan', App.plan.isDone(sess.id) ? ' and it is finished.' : '. Open it from Today or the plan to log your time.') : null,
    }));
    const ids = App.quiz.mixed(r.quizFrom, r.quizCount, `${r.id}:${U.dayKey()}`);
    sec('quiz', 'Mixed quiz', [
      h('p', `Questions interleave Modules ${modNames(r.quizFrom)}. Questions you got wrong before come first.`),
      quizLauncher({ label: 'Start the mixed quiz', ids, kind: 'mixed', ref: r.id, title: `${r.title}: mixed quiz` })]);
    const due = App.srs.due().length;
    sec('cards', 'Due flashcards', [
      h('p', due ? `${L.plural(due, 'card')} ${due === 1 ? 'is' : 'are'} due today.` : 'No flashcards are due today.'),
      h('p', h('a.btn', { href: '#/practice/cards', class: due ? 'btn-primary' : null }, due ? 'Review the due cards' : 'Open flashcards'))]);
    const retry = App.quiz.retryQueue().length;
    if (retry) sec('retry', 'Retry incorrect', [h('p', `${L.plural(retry, 'question')} you missed on earlier days ${retry === 1 ? 'is' : 'are'} due for a retry.`), h('p', h('a.btn', { href: '#/quiz/retry/all' }, 'Retry them'))]);
    const weak = App.progress.weakest(3);
    sec('weak', 'Your weakest topics', [weak.length
      ? h('ol.weak-list', weak.map((w) => h('li', h('a', { href: w.route }, w.title), h('span.muted', ` · ${w.reason}`))))
      : h('p.muted', 'No weak spots yet. Topics appear here after a few answers below 70% or flashcards you keep forgetting.'),
      h('p.muted', 'Redo the Try it tasks of the first topic without notes, then reread only what you got wrong.')]);
    sec('drill', 'Drill', [h('p.drill-text', L.inlineHtml(r.drill)), L.countdown({ minutes: 10, label: 'Drill timer: 10 minutes' })]);
    L.toc(page, toc);
    return page;
  }

  // ------------------------------------------------------------------ checkpoint
  function cpState(id) { return st().checkpoints[id] || {}; }
  function updateCp(id, fn, what) {
    App.store.update((s) => {
      const x = (s.checkpoints[id] = s.checkpoints[id] || { practical: {}, walkthrough: {}, done: false, doneAt: null });
      x.practical = x.practical || {};
      x.walkthrough = x.walkthrough || {};
      fn(x);
    }, { what: what || 'checkpoint' });
  }
  function checkList(id, items, key, store) {
    return h('ul.check-list.cp-checks', items.map((text, i) => {
      const cid = `${id}-${key}-${i}`;
      const k = `${key}-${i}`;
      const box = h('input', { type: 'checkbox', id: cid, checked: !!(store()[k]) });
      box.addEventListener('change', () => updateCp(id, (x) => { const bag = key.startsWith('wt') ? x.walkthrough : x.practical; if (box.checked) bag[k] = true; else delete bag[k]; }));
      return h('li', h('label', { for: cid }, box, L.inlineHtml(L.inline(text))));
    }));
  }
  function rubricTable(id, rubric) {
    const cur = cpState(id).rubric || {};
    return h('div.table-wrap', { tabindex: '0', role: 'region', 'aria-label': 'Rubric' }, h('table.rubric',
      h('thead', h('tr', h('th', { scope: 'col' }, 'Criterion'), [1, 2, 3, 4].map((lv) => h('th', { scope: 'col' }, `Level ${lv}`)))),
      h('tbody', rubric.map((r, i) => {
        const name = `${id}-rubric-${i}`;
        return h('tr', h('th', { scope: 'row' }, L.inlineHtml(L.inline(r.criterion))), [1, 2, 3, 4].map((lv) => {
          const rid = `${name}-${lv}`;
          const radio = h('input', { type: 'radio', name, id: rid, value: String(lv), checked: Number(cur[i]) === lv });
          radio.addEventListener('change', () => { if (radio.checked) updateCp(id, (x) => { x.rubric = x.rubric || {}; x.rubric[i] = lv; }); });
          return h('td', h('label.rubric-cell', { for: rid }, radio, h('span', { html: L.inline((r.levels || {})[lv] || '') })));
        }));
      }))));
  }
  function partRoute(part) {
    if (part.route || part.href) return part.route || part.href;
    const k = part.kind || '';
    if (k === 'mock') return `#/interview/mock${part.format ? '/' + part.format : ''}`;
    if (k === 'exam') return `#/exams/${part.exam || 'cka-practice'}`;
    if (k === 'capstone' || k === 'project') return `#/projects/${part.project || 'P4'}`;
    if (k === 'drill' && part.id) return `#/practice/drills/${part.id}`;
    return null;
  }

  function checkpointPage(p) {
    const cp = App.C.checkpoints[p.id];
    if (!cp) return L.notFound('Checkpoint not found');
    const id = cp.id;
    const ph = L.phase(cp.phase) || { n: '', title: '', modules: [], evidence: '' };
    const c = cp.content || null;
    const m = L.mod(cp.module);
    const page = h('div.page.cp-page', { dataset: { cp: id } });
    const toc = [];
    let n = 0;
    const sec = (key, title, kids) => { n += 1; const s = L.section({ id: `cp-${key}`, n, title, cls: 'cp-part' }, ...kids.filter(Boolean)); toc.push({ id: s.id, text: `${n}. ${title}` }); page.appendChild(s); return s; };
    const finishAreas = [];
    const finishArea = () => { const a = h('div.done-area'); finishAreas.push(a); return a; };
    function paintFinish(focusIn) {
      const x = cpState(id);
      for (const a of finishAreas) a.replaceChildren(x.done
        ? h('span.done-state', L.statusBadge('done', `Finished${x.doneAt ? ' ' + L.fmtDay(x.doneAt) : ''}`), h('button.btn.btn-sm.btn-ghost', { type: 'button', onclick: (e) => setDone(false, e.currentTarget.closest('.done-area')) }, 'Undo', h('span.visually-hidden', ': mark the checkpoint as not finished')))
        : h('button.btn.btn-primary.cp-finish', { type: 'button', onclick: (e) => finish(e.currentTarget.closest('.done-area')) }, L.icon('check', 18), 'Finish the checkpoint'));
      if (focusIn) L.focus(focusIn.querySelector('button'));
    }
    function setDone(done, area) {
      updateCp(id, (x) => { x.done = done; x.doneAt = done ? new Date().toISOString() : null; });
      L.ui.toast(done ? `${cp.title} finished. Phase ${ph.n} is complete.` : `${cp.title} is marked as not finished.`, { kind: done ? 'ok' : 'info', action: done ? { label: 'Undo', fn: () => { setDone(false); } } : null });
      paintFinish(area);
    }
    async function finish(area) {
      const tested = L.attemptsFor('checkpoint', id).length > 0;
      if (!tested) {
        const ok = await L.ui.confirm('You have not taken the mixed test yet. Finish the checkpoint anyway?', { title: 'Finish the checkpoint', ok: 'Finish anyway' });
        if (!ok) return;
      }
      setDone(true, area);
    }
    page.appendChild(L.ui.pageHeader({
      kicker: `Phase ${ph.n} checkpoint · ${ph.title}`, title: cp.title, back: m ? { href: `#/learn/${m.id}`, label: `Module ${m.n}` } : null,
      lead: ph.evidence ? `Evidence of mastery: ${ph.evidence}.` : null, actions: finishArea(),
      meta: h('p.muted', `About ${cp.minutes} minutes. Finishing the checkpoint marks Phase ${ph.n} complete.`),
    }));
    if (!c) page.appendChild(h('div.callout.callout-note', { role: 'note' }, h('p.callout-title', 'Partly in this build'), h('p', `The practical task and the spoken walk-through for this checkpoint are not in this build yet. The mixed test below draws on Modules ${modNames(ph.modules)}.`)));

    // 1. mixed test
    const mx = (c && c.mixed) || { modules: ph.modules, count: 20, minutes: 25 };
    const ids = App.quiz.mixed(mx.modules, mx.count || 20, `${id}:${U.dayKey()}`);
    sec('test', 'Mixed test', [h('p', `Questions from Modules ${modNames(mx.modules)}, interleaved.`),
      quizLauncher({ label: 'Start the mixed test', ids, kind: 'checkpoint', ref: id, title: `${cp.title}: mixed test`, minutes: mx.minutes || null })]);

    // 2. practical
    if (c && c.practical) {
      const pr = c.practical;
      sec('practical', pr.title ? `Practical: ${pr.title}` : 'Practical task', [
        pr.minutes ? L.countdown({ minutes: pr.minutes, label: `Practical: ${pr.minutes} minutes` }) : null,
        pr.brief ? L.prose(pr.brief, 'cp-brief') : null,
        pr.folder ? h('div.cp-files', h('h3', 'Files'), L.downloads(pr.folder)) : null,
        (pr.selfCheck || []).length ? h('div.cp-self', h('h3', 'Self-check'), h('p.muted', 'Tick what is true of your result. This part is self-checked unless the folder has a grade.sh.'), checkList(id, pr.selfCheck, 'check', () => cpState(id).practical || {})) : null,
        (pr.rubric || []).length ? h('div.cp-rubric', h('h3', 'Rubric'), h('p.muted', 'Score yourself honestly on each criterion, from 1 (not yet) to 4 (strong).'), rubricTable(id, pr.rubric)) : null,
        pr.solution || pr.model ? (() => { const d = h('details.accordion', h('summary', 'Model solution (open after you finish)')); d.appendChild(L.prose(pr.model || pr.solution, null)); return d; })() : null]);
    }

    // cp4: timed drills
    const drills = c && (c.drills || (c.practical && c.practical.drills));
    if (drills && drills.length) {
      const list = drills.map((d) => (typeof d === 'string' ? { id: d } : d));
      const solvedIn10 = (did) => ((st().drills[did] || {}).attempts || []).some((a) => a.correct && (a.ms == null || a.ms <= 600000));
      const solved = list.filter((d) => solvedIn10(d.id)).length;
      const need = (c.drillsTarget) || Math.max(1, list.length - 1);
      sec('drills', 'Timed drills', [
        h('p', `Solve each drill in the troubleshooting simulator within 10 minutes. Target: at least ${need} of ${list.length}. Solved so far: ${solved}.`),
        h('ol.cp-drills', list.map((d) => {
          const info = (App.C.drills || []).find((x) => x.id === d.id) || {};
          const atts = (st().drills[d.id] || {}).attempts || [];
          const best = atts.filter((a) => a.correct).sort((a, b) => (a.ms || 0) - (b.ms || 0))[0];
          return h('li', h('a', { href: `#/practice/drills/${d.id}` }, d.title || info.title || d.id), info.layer ? h('span.muted', ` · ${info.layer}`) : null, ' ',
            best ? L.statusBadge(best.ms == null || best.ms <= 600000 ? 'done' : 'started', best.ms != null ? `Solved in ${Math.max(1, Math.round(best.ms / 60000))} min` : 'Solved') : atts.length ? L.statusBadge('started', 'Attempted') : L.statusBadge('new', 'Not tried'));
        }))]);
    }

    // cp5: parts
    if (c && Array.isArray(c.parts) && c.parts.length) {
      sec('parts', 'Parts of the final checkpoint', [h('ol.cp-parts', c.parts.map((part, i) => {
        const key = `part-${part.id || i}`;
        const cid = `${id}-${key}`;
        const box = h('input', { type: 'checkbox', id: cid, checked: !!((cpState(id).practical || {})[key]) });
        box.addEventListener('change', () => updateCp(id, (x) => { if (box.checked) x.practical[key] = true; else delete x.practical[key]; }));
        const route = partRoute(part);
        return h('li.cp-part-item.card',
          h('h3', part.title || `Part ${i + 1}`, part.minutes ? h('span.muted', ` · ${part.minutes} min`) : null),
          part.body || part.brief ? L.prose(part.body || part.brief, null, { top: 4 }) : null,
          h('div.row', route ? h('a.btn', { href: route }, 'Open') : null, h('label.cp-part-done', { for: cid }, box, ' Done')));
      }))]);
    }

    // 3. walk-through
    if (c && c.walkthrough) {
      const w = c.walkthrough;
      const pts = w.points || [];
      sec('walkthrough', 'Spoken walk-through', [
        h('p', `Explain it aloud for ${w.minutes || 10} minutes, as you would to an interviewer. Record yourself if you can.`),
        w.prompt ? L.prose(w.prompt, 'cp-prompt') : null,
        L.countdown({ minutes: w.minutes || 10, label: `Walk-through: ${w.minutes || 10} minutes` }),
        pts.length ? L.disclosure({ label: 'Show what a strong answer covers', openLabel: 'Hide the points', content: h('div', h('p.muted', 'Tick the points you covered without looking.'), checkList(id, pts, 'wt', () => cpState(id).walkthrough || {})) }) : null]);
    }

    page.appendChild(h('div.lesson-finish', h('p.lesson-finish-text', `Done with every part? Finishing marks Phase ${ph.n} complete.`), finishArea()));
    paintFinish(null);
    L.toc(page, toc);
    return page;
  }

  App.route('/review/:id', reviewPage, { title: (p) => (App.C.reviews[p.id] ? App.C.reviews[p.id].title : 'Review'), tab: 'learn' });
  App.route('/checkpoint/:id', checkpointPage, { title: (p) => (App.C.checkpoints[p.id] ? App.C.checkpoints[p.id].title : 'Checkpoint'), tab: 'learn' });
})();
