/* #/session/<sid> — the steps of the session as a checklist with links to the content routes, a focus timer
   and Finish session (logs minutes, moves the plan forward, completes the phase after a checkpoint).
   #/session/catchup — the 15-minute catch-up review offered by "Welcome back". */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);

  function stepItem(s, st, rec, i) {
    const done = !!(rec.steps && rec.steps[st.key]);
    const id = `step-${st.key}`;
    let extra = '';
    let control = html`<input type="checkbox" id="${id}" data-step="${st.key}"${raw(done ? ' checked' : '')}>`;
    if (st.kind === 'complete') {
      const items = SD.sessions.lessonItems(s);
      const all = items.length > 0 && items.every((l) => SD.plan.isLessonDone(l));
      control = html`<input type="checkbox" id="${id}" data-step="${st.key}" data-complete="1"${raw(all || done ? ' checked' : '')}>`;
      const cards = items.reduce((n, l) => n + SD.srs.lessonCardIds(l).length, 0);
      extra = cards ? html`<p class="step-note">${U.plural(cards, 'flashcard')} join your deck.</p>` : '';
    } else if (st.kind === 'auto') {
      const ph = SD.plan.phases().find((p) => p.checkpointSession === s.id);
      control = html`<span class="step-auto" aria-hidden="true">${icon(ph && ph.complete ? 'check-circle' : 'flag', { size: 20 })}</span>`;
    } else if (st.kind === 'lab-verify') {
      const r = (SD.store.data.labs[st.labId] || {}).result;
      extra = html`<div class="verify-box" data-lab="${st.labId}">
        <label class="visually-hidden" for="verify-line">Last line of the verify script</label>
        <div class="input-group"><input class="input mono" id="verify-line" type="text" placeholder="PASS" value="${r ? r.line : ''}" autocomplete="off" spellcheck="false">
        <button type="button" class="btn btn-secondary verify-btn" data-act="verify">Record</button></div>
        <p class="step-note verify-result" aria-live="polite">${r ? html`${r.ok ? SD.ui.badge('PASS', 'ok', { icon: 'check' }) : SD.ui.badge('Not passing yet', 'warn', { icon: 'alert' })} Self-checked (local run), ${U.fmtShort(r.at)}` : ''}</p></div>`;
    } else if (st.kind === 'lab-reflect') {
      const text = (SD.store.data.labs[st.labId] || {}).reflection || '';
      extra = html`<label class="visually-hidden" for="reflect-text">Your reflection</label><textarea class="textarea" id="reflect-text" rows="3" placeholder="Two or three sentences.">${text}</textarea>`;
    } else if (st.kind === 'starter') {
      const prefixes = SD.sessions.lessonItems(s).map((l) => { const L = SD.C.lessons[l]; return L && L.mc && L.mc.dir ? `${L.mc.dir}/starter` : null; }).filter(Boolean);
      const has = prefixes.filter((p) => Object.keys(SD.files.under(p)).length);
      extra = has.length ? html`<div class="btn-row">${has.map((p) => SD.ui.button({ label: `Download the starter (${p.split('/').slice(-2, -1)[0]})`, icon: 'download', kind: 'secondary', size: 'sm', act: 'starter', attrs: { 'data-prefix': p } }))}</div>` : '';
    }
    const links = st.links && st.links.length ? SD.sessions.linkList(st.links) : '';
    return html`<li class="step${done ? ' is-done' : ''}" data-key="${st.key}">
      <span class="step-num" aria-hidden="true">${i + 1}</span>
      <div class="step-body"><div class="step-head">${control}<label class="step-title" for="${id}">${st.title}</label></div>
      ${st.text ? html`<p class="step-text">${st.text}</p>` : ''}${links}${extra}</div></li>`;
  }

  function finishPanel(s, rec) {
    if (rec.status === 'done') {
      const next = SD.plan.nextSession();
      return html`<div class="finish-done" data-testid="session-done">${icon('check-circle', { size: 28 })}<div><p class="finish-title">Finished on ${U.fmtDate(rec.finishedAt, { year: false })}</p>
        <p class="muted">${U.fmtMinutes(rec.minutes || 0)} logged.</p></div></div>
        <div class="btn-row">${next ? SD.ui.button({ label: `Next: session ${next.num}`, href: `#/session/${next.id}`, kind: 'primary', icon: 'arrow-right', testid: 'next-session' }) : ''}
        ${SD.ui.button({ label: 'Back to Today', href: '#/today', kind: 'secondary' })}${SD.ui.button({ label: 'Reopen', kind: 'ghost', act: 'reopen' })}</div>`;
    }
    if (rec.status === 'skipped') {
      return html`<p class="muted">You skipped this session. It no longer counts in the plan.</p><div class="btn-row">${SD.ui.button({ label: 'Put it back in the plan', kind: 'secondary', act: 'reopen' })}</div>`;
    }
    return html`<p class="finish-text">Done with the steps you planned? Finishing logs your minutes and moves the plan forward.</p>
      <div class="btn-row">${SD.ui.button({ label: 'Finish session', kind: 'primary', size: 'lg', icon: 'check', act: 'finish', testid: 'finish-session' })}${SD.ui.button({ label: 'Skip this session', kind: 'ghost', act: 'skip' })}</div>`;
  }

  function finishDialog(s, done) {
    const rec = SD.store.data.sessions[s.id] || {};
    const logged = rec.minutes || 0;
    const items = SD.sessions.lessonItems(s).filter((l) => !SD.plan.isLessonDone(l));
    const body = html`${SD.ui.field({ id: 'fin-min', label: 'Minutes for this session', type: 'number', value: logged || s.minutes || 60, attrs: { min: 0, max: 600, step: 5, inputmode: 'numeric', 'data-testid': 'finish-minutes' },
      hint: logged ? `The focus timer and earlier visits logged ${U.plural(logged, 'minute')}.` : `Planned length: ${s.minutes || 60} minutes.` })}
      ${items.length ? html`<label class="check-row"><input type="checkbox" id="fin-lessons" checked><span>Also mark ${items.length === 1 ? 'the lesson' : 'the lessons'} complete (adds the flashcards)</span></label>` : ''}`;
    return SD.ui.dialog({
      title: `Finish session ${s.num}`, size: 'sm', body, testid: 'finish-dialog',
      actions: [{ label: 'Cancel', value: null }, {
        label: 'Finish session', kind: 'primary', value: 'ok', testid: 'finish-confirm',
        onClick(d) {
          const v = Number(d.querySelector('#fin-min').value);
          if (!Number.isFinite(v) || v < 0 || v > 600) { d.querySelector('#fin-min').setAttribute('aria-invalid', 'true'); d.querySelector('#fin-min').focus(); return false; }
          const lessons = d.querySelector('#fin-lessons');
          done({ minutes: Math.round(v), lessons: lessons ? lessons.checked : false, items });
          return true;
        },
      }],
    });
  }

  function render(rootEl, args) {
    const sid = args[0];
    if (sid === 'catchup') return renderCatchup(rootEl);
    const s = SD.plan.session(sid);
    if (!s) {
      rootEl.innerHTML = String(html`${SD.ui.pageHead({ crumbs: [{ label: 'Today', href: '#/today' }, { label: 'Session' }], title: 'Session not found' })}
        <div class="card">${SD.ui.empty({ title: `“${sid || ''}” is not a session in this course`, body: 'Sessions are numbered s01 to s90.', action: SD.ui.button({ label: 'Open the plan', href: '#/plan', kind: 'primary' }) })}</div>`);
      return null;
    }
    const m = SD.sessions.moduleById(s.module);
    const ph = SD.sessions.phaseByNum(s.phase);
    const queue = SD.plan.queue();
    const qi = queue.indexOf(s.id);
    const prev = qi > 0 ? SD.plan.session(queue[qi - 1]) : null;
    const next = qi >= 0 && qi < queue.length - 1 ? SD.plan.session(queue[qi + 1]) : null;
    let timer = null;

    const paint = () => {
      if (timer) { timer.destroy(); timer = null; }
      const rec = SD.store.data.sessions[s.id] || {};
      const steps = SD.sessions.steps(s);
      const doneCount = steps.filter((st) => st.kind !== 'auto' && rec.steps && rec.steps[st.key]).length;
      const countable = steps.filter((st) => st.kind !== 'auto').length;
      const date = SD.plan.dateOf(s.id);
      const S = SD.sessions.STATUS[SD.plan.status(s.id)];
      const meta = html`<span class="page-meta-item">${icon('clock', { size: 16 })}${s.minutes || 60} minutes</span>
        ${date ? html`<span class="page-meta-item">${icon('calendar', { size: 16 })}${rec.status === 'done' ? 'Finished' : 'Planned for'} ${U.fmtDate(date, { year: false })}</span>` : ''}
        <span class="page-meta-item">${SD.ui.badge(S.label, S.tone === 'neutral' ? 'outline' : S.tone, { icon: S.icon })}</span>`;
      rootEl.innerHTML = String(html`${SD.ui.pageHead({
        crumbs: [{ label: 'Today', href: '#/today' }, { label: 'Plan', href: '#/plan' }, { label: `Session ${s.num}` }],
        eyebrow: html`${SD.ui.kindBadge(s.kind)}<span>Session ${s.num} of ${SD.C.sessions.length}</span>${m ? html`<span>· Module ${m.num}</span>` : ''}`,
        title: s.title, lead: m ? `${m.title}${ph ? ` · Phase ${ph.num}: ${ph.title}` : ''}` : '', meta, testid: 'session-head',
      })}
      <div class="layout-2 session-layout">
        <div class="col-stack">
          <section class="card" aria-labelledby="steps-title"><div class="card-head"><h2 class="card-title" id="steps-title">${icon('list', { size: 20 })}Steps</h2>
            <span class="muted small" data-testid="steps-count">${doneCount} of ${countable} done</span></div>
            ${SD.ui.progressBar(countable ? (doneCount / countable) * 100 : 0, { label: 'Steps done', size: 'sm' })}
            <ol class="steps" role="list">${steps.map((st, i) => stepItem(s, st, rec, i))}</ol></section>
          <section class="card finish-card" aria-labelledby="fin-title"><h2 class="card-title" id="fin-title">${icon('flag', { size: 20 })}Finish</h2>${finishPanel(s, rec)}</section>
        </div>
        <aside class="col-stack" aria-label="Timer and navigation">
          <section class="card timer-card"></section>
          <nav class="card session-nav" aria-label="Neighbouring sessions">
            ${prev ? html`<a class="snav" href="#/session/${prev.id}"><span class="snav-dir">${icon('chevron-left', { size: 16 })}Previous</span><span class="snav-title">${prev.num}. ${prev.title}</span></a>` : ''}
            ${next ? html`<a class="snav snav-next" href="#/session/${next.id}"><span class="snav-dir">Next${icon('chevron', { size: 16 })}</span><span class="snav-title">${next.num}. ${next.title}</span></a>` : ''}
          </nav>
        </aside>
      </div>`);
      timer = SD.ui.focusTimer({
        el: rootEl.querySelector('.timer-card'), sid: s.id, minutes: SD.store.data.settings.timerMinutes,
        onMinutes: (mins) => SD.plan.logMinutes(s.id, mins),
        onLength: (len) => SD.store.update((d) => { d.settings.timerMinutes = len; }),
      });
    };

    const onChange = (e) => {
      const t = e.target;
      if (t.dataset.step) {
        if (t.dataset.complete) {
          for (const l of SD.sessions.lessonItems(s)) SD.plan.completeLesson(l, t.checked);
          if (t.checked) SD.ui.toast('Lesson marked complete. Its flashcards join your deck tomorrow.', 'ok');
        }
        SD.plan.setStep(s.id, t.dataset.step, t.checked);
        const li = t.closest('.step');
        if (li) li.classList.toggle('is-done', t.checked);
        const steps = SD.sessions.steps(s).filter((st) => st.kind !== 'auto');
        const rec = SD.store.data.sessions[s.id] || {};
        const n = steps.filter((st) => rec.steps && rec.steps[st.key]).length;
        const c = rootEl.querySelector('[data-testid="steps-count"]');
        if (c) c.textContent = `${n} of ${steps.length} done`;
        const bar = rootEl.querySelector('.card .progress');
        if (bar) { bar.setAttribute('aria-valuenow', String(Math.round((n / steps.length) * 100))); bar.querySelector('.progress-fill').style.width = `${(n / steps.length) * 100}%`; }
      }
    };
    const saveReflection = U.debounce((labId, text) => SD.store.update((d) => { const l = d.labs[labId] || (d.labs[labId] = {}); l.reflection = text.slice(0, 2000); }), 400);
    const onInput = (e) => {
      if (e.target.id === 'reflect-text') {
        const st = SD.sessions.steps(s).find((x) => x.kind === 'lab-reflect');
        if (st) saveReflection(st.labId, e.target.value);
      }
    };
    const onClick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') {
        finishDialog(s, (r) => {
          const res = SD.plan.finish(s.id, r.minutes);
          if (r.lessons) for (const l of r.items) SD.plan.completeLesson(l, true);
          SD.ui.toast(`Session ${s.num} finished: ${U.plural(r.minutes, 'minute')} logged.`, 'ok');
          paint();
          const f = rootEl.querySelector('[data-testid="next-session"]') || rootEl.querySelector('#fin-title');
          if (f) f.focus();
          if (res && res.courseCompleted) SD.ui.celebrate({ title: 'Course complete', body: 'You finished all 90 sessions. Keep practising with mock rounds and flashcards.', action: { label: 'See your progress', href: '#/progress' } });
          else if (res && res.phaseCompleted) SD.ui.celebrate({ title: `Phase ${res.phaseCompleted.num} complete`, body: `${res.phaseCompleted.title}: done. The next part of the plan is ready.`, action: { label: 'Go to Today', href: '#/today' } });
        });
      } else if (act === 'skip') {
        if (await SD.ui.confirm(`Session ${s.num} will count as handled and the plan moves on. You can put it back later.`, { title: 'Skip this session?', ok: 'Skip it' })) { SD.plan.skip(s.id); paint(); }
      } else if (act === 'reopen') {
        SD.plan.reopen(s.id);
        SD.ui.toast('The session is back in the plan.', 'neutral');
        paint();
      } else if (act === 'verify') {
        const box = b.closest('.verify-box');
        const line = box.querySelector('input').value.trim();
        const p = SD.quiz.parseSummary(line);
        const out = box.querySelector('.verify-result');
        if (!p) { out.textContent = 'Paste the last line of verify.sh or verify.ps1: it starts with PASS or FAIL.'; return; }
        const ok = p.kind === 'verify' ? p.pass : p.failures === 0 && p.errors === 0 && p.run > 0;
        SD.store.update((d) => { const l = d.labs[box.dataset.lab] || (d.labs[box.dataset.lab] = {}); l.result = { line: p.line.slice(0, 160), ok, at: new Date(U.now()).toISOString() }; });
        if (ok) SD.plan.setStep(s.id, 'verify', true);
        paint();
        const again = rootEl.querySelector('.verify-result');
        if (again) again.setAttribute('tabindex', '-1');
        SD.ui.announce(ok ? 'Recorded: PASS, self-checked' : 'Recorded: not passing yet');
      } else if (act === 'starter') {
        SD.files.downloadZip(b.dataset.prefix, `${b.dataset.prefix.split('/').slice(-2).join('-')}.zip`);
      }
    };
    paint();
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('click', onClick);
    return () => {
      saveReflection.flush();
      if (timer) timer.destroy();
      rootEl.removeEventListener('change', onChange);
      rootEl.removeEventListener('input', onInput);
      rootEl.removeEventListener('click', onClick);
    };
  }

  function renderCatchup(rootEl) {
    const q = SD.plan.catchupQuiz();
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Today', href: '#/today' }, { label: 'Catch-up review' }], eyebrow: 'About 15 minutes',
      title: 'Catch-up review', lead: 'Due flashcards first, then a short mixed quiz from the modules you have started. Finishing logs the minutes to today.',
    })}
      <div class="layout-2"><div class="col-stack">
        <section class="card" aria-labelledby="cu-cards"><h2 class="card-title" id="cu-cards">${icon('cards', { size: 20 })}Due flashcards (up to 10)</h2><div class="cu-srs"></div></section>
        <section class="card" aria-labelledby="cu-quiz"><h2 class="card-title" id="cu-quiz">${icon('practice', { size: 20 })}Short mixed quiz</h2><div class="cu-quiz"></div></section>
        <section class="card"><div class="btn-row">${SD.ui.button({ label: 'Finish the catch-up', kind: 'primary', icon: 'check', act: 'cu-finish', testid: 'catchup-finish' })}${SD.ui.button({ label: 'Back to Today', href: '#/today', kind: 'ghost' })}</div></section>
      </div><aside class="col-stack"><section class="card card-tint"><h2 class="card-title">${icon('info', { size: 18 })}Why this works</h2><p class="small">Retrieval after a gap is harder, and that difficulty is what makes memories stick. Ten cards and five questions get you back into the material in a quarter of an hour.</p></section></aside></div>`);
    const srs = SD.srs.review(rootEl.querySelector('.cu-srs'), { limit: 10, compact: true, autofocus: false });
    const quizEl = rootEl.querySelector('.cu-quiz');
    let quiz = null;
    if (q.questions.length) quiz = SD.quiz.render(quizEl, q.questions, { id: q.id, mode: 'quiz' });
    else quizEl.innerHTML = String(SD.ui.empty({ title: 'No quiz questions yet', body: 'Questions come from the quizzes of the modules you have started. This build has none for them.', compact: true }));
    const onClick = (e) => {
      const b = e.target.closest('[data-act="cu-finish"]');
      if (!b) return;
      SD.plan.logMinutes(null, 15);
      SD.plan.dismissWelcome();
      SD.ui.toast('Catch-up done: 15 minutes logged to today.', 'ok');
      SD.router.go('#/today');
    };
    rootEl.addEventListener('click', onClick);
    return () => { srs.destroy(); if (quiz) quiz.destroy(); rootEl.removeEventListener('click', onClick); };
  }

  SD.router.register('session', render, {
    title: (args) => { const s = SD.plan.session(args[0]); return args[0] === 'catchup' ? 'Catch-up review' : s ? `Session ${s.num}: ${s.title}` : 'Session'; },
    nav: 'today',
  });
  SD.screens.session = render;
})(typeof window !== 'undefined' ? window : globalThis);
