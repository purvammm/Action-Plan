/* 21-session.js — the Session screen (step checklist, focus timer, Finish session). */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;

  // ------------------------------------------------------------------ focus timer (survives route changes)
  const timer = { phase: 'idle', left: 0, total: 0, sessionId: null, handle: null, listeners: new Set(), focusLen: 25 };
  function tick() {
    if (timer.phase === 'idle' || timer.paused) return;
    timer.left -= 1;
    if (timer.left <= 0) {
      if (timer.phase === 'focus') {
        const mins = Math.round(timer.total / 60);
        GA.log.addMinutes(mins, timer.sessionId);
        store.update((s) => { s.timerLog = s.timerLog || {}; if (timer.sessionId) s.timerLog[timer.sessionId] = (s.timerLog[timer.sessionId] || 0) + mins; });
        GA.ui.toast(`Focus block done: ${mins} minutes logged. Take a 5-minute break.`, { tone: 'ok' });
        start('break', 5);
        return;
      }
      GA.ui.toast('Break over. Ready for the next block?');
      stop();
    }
    timer.listeners.forEach((fn) => fn());
  }
  function start(phase, mins, sessionId) {
    clearInterval(timer.handle);
    timer.phase = phase; timer.total = mins * 60; timer.left = timer.total; timer.paused = false;
    if (sessionId) timer.sessionId = sessionId;
    timer.handle = setInterval(tick, 1000);
    timer.listeners.forEach((fn) => fn());
  }
  function stop() { clearInterval(timer.handle); timer.phase = 'idle'; timer.left = 0; timer.paused = false; timer.listeners.forEach((fn) => fn()); }
  function logPartial() { // log the elapsed part of a focus block
    if (timer.phase !== 'focus') return 0;
    const mins = Math.floor((timer.total - timer.left) / 60);
    if (mins > 0) { GA.log.addMinutes(mins, timer.sessionId); store.update((s) => { s.timerLog = s.timerLog || {}; s.timerLog[timer.sessionId] = (s.timerLog[timer.sessionId] || 0) + mins; }); }
    return mins;
  }
  GA.timer = { start, stop, state: timer, logPartial };

  function timerWidget(sessionId) {
    const clock = h('span', { class: 'clock', 'aria-live': 'off' }, '25:00');
    const label = h('span', { class: 'muted small' }, 'Focus timer');
    const startBtn = h('button', { type: 'button', class: 'btn primary small' }, 'Start 25 min');
    const start50 = h('button', { type: 'button', class: 'btn small' }, '50 min');
    const pauseBtn = h('button', { type: 'button', class: 'btn small' }, 'Pause');
    const stopBtn = h('button', { type: 'button', class: 'btn small ghost' }, 'Stop and log');
    const status = h('span', { class: 'visually-hidden', 'aria-live': 'polite' });
    const draw = () => {
      const active = timer.phase !== 'idle';
      const left = active ? timer.left : (store.state.settings.timer || 25) * 60;
      clock.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
      label.textContent = timer.phase === 'focus' ? (timer.paused ? 'Paused' : 'Focus') : timer.phase === 'break' ? 'Break' : 'Focus timer';
      startBtn.hidden = active; start50.hidden = active; pauseBtn.hidden = !active; stopBtn.hidden = timer.phase !== 'focus';
      pauseBtn.textContent = timer.paused ? 'Resume' : 'Pause';
    };
    startBtn.addEventListener('click', () => { start('focus', 25, sessionId); status.textContent = '25-minute focus block started.'; });
    start50.addEventListener('click', () => { start('focus', 50, sessionId); status.textContent = '50-minute focus block started.'; });
    pauseBtn.addEventListener('click', () => { timer.paused = !timer.paused; draw(); });
    stopBtn.addEventListener('click', () => { const m = logPartial(); stop(); GA.ui.toast(m ? `${m} minutes logged.` : 'Stopped (less than a minute, nothing logged).'); });
    timer.listeners.add(draw);
    draw();
    const el = h('div', { class: 'timer' }, h('div', null, label, h('br'), clock), startBtn, start50, pauseBtn, stopBtn, status);
    el._cleanup = () => timer.listeners.delete(draw);
    return el;
  }

  // ------------------------------------------------------------------ steps per session kind
  function stepsFor(e) {
    if (e.kind === 'lesson') return ['Read the lesson: In simple words → How it works → Worked example', 'Do the Try it tasks (commit before you reveal)', 'Answer the three quick questions', 'Read "Say this in the interview" aloud once', 'Mark the lesson complete (its flashcards join your deck)', 'Review any flashcards due today'];
    if (e.kind === 'lab') {
      const lab = GA.idx.lab[e.ref] || {};
      return ['Set up: check prerequisites and download the starter files'].concat((lab.steps || []).map((s, i) => `Step ${i + 1}: ${stripTags(s.title_html)}`)).concat(['Run verify.sh / verify.ps1 until it prints PASS', 'Clean up (stop notebooks, tear down anything billable)', 'Write your reflection in the lesson notes']);
    }
    if (e.kind === 'review') return ['Mixed quiz across this and earlier modules', 'Review due flashcards', 'Revisit your weakest topic', '10-minute spoken answer (record yourself or say it aloud)'];
    return ['15-minute mixed test across the phase', '45-minute practical task (self-checked against the success criteria)', 'Write down what you would do differently next time'];
  }
  const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '');

  function renderSession(params, main) {
    const e = GA.plan.sessions().find((x) => x.id === params.id);
    if (!e) { main.appendChild(h('div', { class: 'page' }, h('h1', null, 'Session not found'), h('a', { class: 'btn', href: '#/today' }, 'Back to Today'))); return; }
    const m = GA.moduleOf(e.module);
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/today' }, 'Today'), h('span', null, '›'), h('span', null, `Session ${e.n} of ${D.plan.length}`)));
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, `${GA.sessionLabel(e)} · Module ${m.num}: ${m.title}`), h('h1', null, e.title),
      h('p', { class: 'muted', style: 'margin:.3em 0 0' }, `About ${GA.fmt.mins(e.minutes)} · ${e.status === 'done' ? 'completed' : 'planned for ' + GA.fmt.day(e.date)}`))));

    const top = h('div', { class: 'grid two' });
    const tw = timerWidget(e.id);
    top.appendChild(GA.ui.card({ title: 'Focus timer', sub: '25 or 50 minutes, then a 5-minute break. Minutes are logged to this session.', body: tw }));
    const key = `session:${e.id}`;
    const steps = stepsFor(e);
    const finishBtn = h('button', { type: 'button', class: 'btn primary', on: { click: () => finish(e) } }, GA.iconEl('check', { size: 18 }), e.status === 'done' ? 'Finish again' : 'Finish session');
    top.appendChild(GA.ui.card({ title: 'Steps', sub: 'Tick them off as you go; the checklist is saved.', body: h('div', null, GA.ui.checklist(key, steps.map(GA.esc)), h('div', { class: 'btn-row' }, finishBtn)) }));
    page.appendChild(top);

    const body = h('div', { class: 'session-body', style: 'margin-top:18px' });
    page.appendChild(body);
    main.appendChild(page);
    renderBody(e, body);
    return () => { if (tw._cleanup) tw._cleanup(); };
  }

  function renderBody(e, body) {
    if (e.kind === 'lesson') {
      if (GA.learn && GA.learn.renderLesson) GA.learn.renderLesson(body, e.ref, { inSession: true });
      else { const L = GA.idx.lesson[e.ref]; body.appendChild(GA.ui.card({ title: 'Lesson', body: h('a', { class: 'btn', href: `#/learn/${e.module}/${e.ref.split('-')[1]}` }, `Open ${L ? L.num + ' ' + L.title : 'the lesson'}`) })); }
      return;
    }
    if (e.kind === 'lab') {
      if (GA.learn && GA.learn.renderLab) GA.learn.renderLab(body, e.ref, { inSession: true });
      else body.appendChild(GA.ui.card({ title: 'Lab', body: h('a', { class: 'btn', href: `#/practice/lab/${e.ref}` }, 'Open the lab') }));
      return;
    }
    const mod = GA.idx.module[e.module] || {};
    const block = mod[e.kind] || {};
    if (e.kind === 'review') renderReview(body, mod, block, e);
    else renderCheckpoint(body, mod, block, e);
  }

  function earlierModules(mid) { const ids = D.modules.map((m) => m.id); return ids.slice(0, ids.indexOf(mid) + 1); }

  function renderReview(body, mod, block, e) {
    body.appendChild(h('h2', null, '1. Mixed quiz'));
    const qbox = h('div');
    body.appendChild(qbox);
    if (GA.quiz && GA.quiz.render && GA.quiz.mixed) GA.quiz.render(qbox, GA.quiz.mixed({ modules: earlierModules(mod.id), count: 12, weakFirst: true, focus: mod.id }), { id: `${mod.id}-review`, mode: 'review' });
    else qbox.appendChild(h('p', null, h('a', { class: 'btn', href: `#/practice/quiz/${mod.id}` }, 'Open the module quiz')));
    body.appendChild(h('h2', null, '2. Due flashcards'));
    const cbox = h('div');
    body.appendChild(cbox);
    if (GA.cards && GA.cards.renderReview) GA.cards.renderReview(cbox, { limit: 20 }); else cbox.appendChild(h('a', { class: 'btn', href: '#/practice/cards' }, 'Open flashcards'));
    body.appendChild(h('h2', null, '3. Your weakest topic'));
    const weak = GA.mastery && GA.mastery.weakest ? GA.mastery.weakest(3) : [];
    body.appendChild(weak.length ? h('ul', null, weak.map((w) => h('li', null, h('a', { href: w.route }, w.label), ` — ${w.reason || ''}`))) : h('p', { class: 'muted' }, 'Not enough quiz data yet. Revisit the module focus below.'));
    if (block.focus_html) body.appendChild(GA.ui.callout('note', block.focus_html));
    if (block.spoken) {
      body.appendChild(h('h2', null, '4. Ten-minute spoken answer'));
      const sp = block.spoken;
      body.appendChild(GA.ui.card({ title: 'Prompt', body: h('div', { html: sp.prompt_html || GA.esc(sp.prompt || '') }) }));
      if (sp.points) body.appendChild(GA.ui.card({ title: 'A strong answer covers (self-check)', body: GA.ui.checklist(`spoken:${e.id}`, sp.points.map((p) => (typeof p === 'string' ? p : String(p)))) }));
      body.appendChild(GA.ui.accordion({ title: 'Model answer', render: (el) => { el.innerHTML = sp.model_answer_html || ''; GA.ui.enhance(el); } }));
      body.appendChild(h('p', { class: 'muted small' }, 'Self-checked: this part cannot be marked automatically.'));
    }
  }

  function renderCheckpoint(body, mod, block, e) {
    const phase = GA.phaseOf(mod.phase);
    const mods = (phase.modules || []).filter((id) => GA.idx.module[id]);
    body.appendChild(h('h2', null, `1. Mixed test (${block.test_minutes || 15} minutes)`));
    const qbox = h('div');
    body.appendChild(qbox);
    if (GA.quiz && GA.quiz.render && GA.quiz.mixed) GA.quiz.render(qbox, GA.quiz.mixed({ modules: mods.length ? mods : [mod.id], count: 15, weakFirst: false }), { id: `${mod.id}-checkpoint`, mode: 'checkpoint', timed: (block.test_minutes || 15) * 60 });
    else qbox.appendChild(h('a', { class: 'btn', href: `#/practice/quiz/${mod.id}` }, 'Open the module quiz'));
    const pr = block.practical || {};
    body.appendChild(h('h2', null, `2. Practical: ${pr.title || ''} (${pr.minutes || 45} minutes)`));
    if (pr.brief_html) body.appendChild(GA.ui.card({ title: 'Brief', body: GA.ui.enhance(h('div', { html: pr.brief_html })) }));
    if (pr.tasks) body.appendChild(GA.ui.card({ title: 'Tasks', body: h('ol', null, pr.tasks.map((t) => h('li', { html: t }))) }));
    if (pr.success) body.appendChild(GA.ui.card({ title: 'Success criteria (self-check)', body: GA.ui.checklist(`practical:${e.id}`, pr.success) }));
    const files = D.labfiles && D.labfiles[block.id];
    if (files && files.length && GA.learn && GA.learn.downloadsFor) body.appendChild(GA.learn.downloadsFor(block.id, files));
    body.appendChild(GA.ui.accordion({ title: 'Model answer', render: (el) => { el.innerHTML = pr.model_answer_html || ''; GA.ui.enhance(el); } }));
    body.appendChild(h('p', { class: 'muted small' }, 'The practical is self-checked; the mixed test is scored automatically. Finishing this session marks the phase checkpoint complete.'));
  }

  async function finish(e) {
    const logged = (store.state.timerLog && store.state.timerLog[e.id]) || 0;
    const running = GA.timer.state.phase === 'focus' && GA.timer.state.sessionId === e.id;
    const v = await GA.ui.dialog({
      title: 'Finish session',
      body: (el) => {
        el.appendChild(h('p', null, logged ? `The focus timer has logged ${logged} minutes to this session.` : 'How long did you spend?'));
        el.appendChild(h('div', { class: 'field' }, h('label', { for: 'fin-mins' }, 'Minutes to log now'), h('input', { type: 'number', id: 'fin-mins', min: '0', max: '300', value: String(logged ? 0 : e.minutes || 60) }),
          h('span', { class: 'hint' }, logged ? 'Already-logged timer minutes are kept; add any extra time here.' : 'Use the real time you spent; it feeds your weekly hours.')));
        el.appendChild(h('div', { class: 'field' }, h('span', { class: 'label' }, 'Status'),
          h('label', { class: 'check-row', for: 'fin-done' }, h('input', { type: 'radio', name: 'fin-st', id: 'fin-done', value: 'done', checked: true }), h('span', null, 'Done — move the plan forward')),
          h('label', { class: 'check-row', for: 'fin-part' }, h('input', { type: 'radio', name: 'fin-st', id: 'fin-part', value: 'partial' }), h('span', null, 'Partly done — keep it as the next session'))));
      },
      actions: [{ label: 'Cancel', value: null }, { label: 'Finish', tone: 'primary', value: (el) => ({ mins: Number(el.querySelector('#fin-mins').value || 0), status: el.querySelector('input[name=fin-st]:checked').value }) }],
    });
    if (!v) return;
    if (running) { GA.timer.logPartial(); GA.timer.stop(); }
    const total = (store.state.timerLog && store.state.timerLog[e.id]) || 0;
    GA.plan.markSession(e.id, v.status, 0);
    if (v.mins > 0) GA.log.addMinutes(v.mins, e.id);
    store.update((s) => { s.sessions[e.id].minutes = total + v.mins; });
    if (e.kind === 'lesson' && v.status === 'done' && GA.learn && GA.learn.markLesson && !(GA.learn.lessonDone && GA.learn.lessonDone(e.ref))) GA.learn.markLesson(e.ref, true);
    else if (e.kind === 'lesson' && v.status === 'done' && !(GA.learn && GA.learn.markLesson)) store.update((s) => { s.lessons[e.ref] = { done: true, at: new Date().toISOString() }; });
    GA.checkCelebrations();
    GA.ui.toast(v.status === 'done' ? 'Session complete. The plan has moved forward.' : 'Saved as partly done.', { tone: 'ok' });
    GA.router.go('/today');
  }

  GA.router.register('/session/:id', renderSession, { title: 'Session' });
})();
