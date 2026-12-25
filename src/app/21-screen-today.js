/* #/today — day number and date, phase and module, today's sessions at the pace, due reviews (flashcards and
   retries), the streak ("never miss twice"), minutes today, Start session, the weekly mixed quiz and a
   two-line end-of-day note. Shows "Welcome back" after missed days. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html } = U;
  const icon = (n, o) => SD.ui.icon(n, o);

  function welcomeBack(wb) {
    const n = wb.missed.length;
    const list = wb.missed.slice(-3).map((d) => U.fmtShort(d)).join(', ');
    return html`<section class="card wb-card" data-testid="welcome-back" aria-labelledby="wb-title">
      <div class="card-head"><div><h2 class="card-title" id="wb-title">${icon('reset', { size: 20 })}Welcome back</h2>
      <p class="card-sub">You missed ${U.plural(n, 'planned day')} (${n > 3 ? `last: ${list}` : list}). Nothing is lost: the plan moves with you.</p></div>
      ${SD.ui.button({ label: 'Dismiss', iconOnly: true, icon: 'x', kind: 'ghost', size: 'sm', act: 'wb-dismiss' })}</div>
      <div class="btn-row">${wb.next ? SD.ui.button({ label: `Continue with session ${wb.next.num}`, href: `#/session/${wb.next.id}`, kind: 'primary', icon: 'play', testid: 'wb-continue' }) : ''}
        ${SD.ui.button({ label: 'Mark the missed days as rest', kind: 'secondary', act: 'wb-rest', testid: 'wb-rest' })}
        ${SD.ui.button({ label: '15-minute catch-up review', kind: 'secondary', href: '#/session/catchup', icon: 'timer' })}</div></section>`;
  }

  function stepsPreview(s) {
    return html`<ol class="steps-preview" aria-label="Steps">${SD.sessions.steps(s).map((st) => html`<li>${st.title}</li>`)}</ol>`;
  }
  function hero(s, o) {
    const m = SD.sessions.moduleById(s.module);
    const st = SD.plan.status(s.id);
    return html`<article class="today-hero${st === 'done' ? ' is-done' : ''}" data-testid="today-session">
      <div class="today-hero-top">${SD.ui.kindBadge(s.kind)}<span class="today-hero-meta">Session ${s.num} of ${SD.C.sessions.length} · ${s.minutes || 60} min${m ? ` · Module ${m.num}` : ''}</span>
        ${st === 'partial' ? SD.ui.badge('In progress', 'warn', { icon: 'half-circle' }) : st === 'done' ? SD.ui.badge('Done', 'ok', { icon: 'check' }) : ''}</div>
      <h3 class="today-hero-title"><a href="#/session/${s.id}">${s.title}</a></h3>
      ${m ? html`<p class="today-hero-module">${m.title}</p>` : ''}
      ${stepsPreview(s)}
      <div class="btn-row">${st === 'done'
        ? SD.ui.button({ label: 'Open the session', href: `#/session/${s.id}`, kind: 'secondary' })
        : SD.ui.button({ label: st === 'partial' ? 'Continue session' : 'Start session', href: `#/session/${s.id}`, kind: 'primary', size: o && o.small ? null : 'lg', icon: 'play', testid: 'start-session' })}</div></article>`;
  }

  function todayCard(t) {
    const C = SD.C;
    const byId = (sid) => C.sessions.find((s) => s.id === sid);
    let body;
    const due = t.due.map(byId).filter(Boolean);
    const done = t.doneToday.map(byId).filter(Boolean);
    const next = t.next ? byId(t.next) : null;
    if (!C.sessions.length) {
      body = SD.ui.empty({ title: 'No sessions in this build', body: 'The session list comes from src/content/course.yaml.' });
    } else if (t.complete) {
      body = SD.ui.empty({ title: 'You finished every session', body: 'Keep the knowledge fresh with flashcards and timed mock rounds.', action: SD.ui.button({ label: 'Start a mock round', href: '#/interview/mock', kind: 'primary' }) });
    } else if (t.beforeStart) {
      body = html`<p class="today-note">${icon('calendar', { size: 18 })}<span>Your plan starts on <strong>${U.fmtDate(SD.store.data.profile.startDate)}</strong>. Nothing is locked: start early if you like.</span></p>${next ? hero(next) : ''}`;
    } else if (due.length) {
      body = html`${due.map((s, i) => hero(s, { small: i > 0 }))}${done.length ? html`<p class="today-done-line">${icon('check-circle', { size: 18 })}Already done today: ${done.map((s) => `session ${s.num}`).join(', ')}.</p>` : ''}`;
    } else if (done.length) {
      body = html`<div class="today-done" data-testid="done-today">${icon('check-circle', { size: 28 })}<div><p class="today-done-title">Done for today</p>
        <p class="muted">${done.map((s) => `Session ${s.num}: ${s.title}`).join(' · ')}</p></div></div>
        ${next ? html`<p class="today-ahead">Want to get ahead? Session ${next.num} is planned for ${SD.sessions.relDate(t.nextDate).toLowerCase()}.</p>${SD.ui.button({ label: `Start session ${next.num} early`, href: `#/session/${next.id}`, kind: 'secondary', icon: 'play' })}` : ''}`;
    } else {
      body = html`<div class="today-rest" data-testid="rest-day">${icon('moon', { size: 26 })}<div><p class="today-done-title">Rest day</p><p class="muted">Nothing is planned today at your pace.${next ? ` Session ${next.num} is planned for ${SD.sessions.relDate(t.nextDate).toLowerCase()}.` : ''}</p></div></div>
        ${next ? SD.ui.button({ label: `Start session ${next.num} anyway`, href: `#/session/${next.id}`, kind: 'secondary', icon: 'play' }) : ''}`;
    }
    return html`<section class="card today-card" aria-labelledby="today-title"><div class="card-head"><h2 class="card-title" id="today-title">${icon('today', { size: 20 })}Today's ${due.length > 1 ? 'sessions' : 'session'}</h2>
      ${t.capacity > 0 && !t.complete ? html`<span class="muted small">${U.plural(t.capacity, 'session')} planned at your pace</span>` : ''}</div>${body}</section>`;
  }

  function upNext(t) {
    const L = SD.plan.projected();
    const items = L.items.filter((i) => i.projected && i.date > t.date).slice(0, 5);
    if (!items.length) return '';
    const byId = (sid) => SD.C.sessions.find((s) => s.id === sid);
    return html`<section class="card" aria-labelledby="next-title"><div class="card-head"><h2 class="card-title" id="next-title">${icon('calendar', { size: 20 })}Coming up</h2>${SD.ui.button({ label: 'Full plan', href: '#/plan', kind: 'ghost', size: 'sm', iconRight: 'chevron' })}</div>
      <ul class="srows" role="list">${items.map((i) => SD.sessions.row(byId(i.sid), { relative: true }))}</ul></section>`;
  }

  function streakCard() {
    const st = SD.plan.streak();
    const flagged = st.missedOnce && st.current > 0;
    return html`<section class="card side-card streak-card${flagged ? ' is-flagged' : ''}" aria-labelledby="streak-title" data-testid="streak">
      <div class="streak-top"><span class="streak-icon">${icon('flame', { size: 22 })}</span><div><h2 class="side-title" id="streak-title">Streak</h2>
      <p class="side-value"><span class="nums">${st.current}</span> ${st.current === 1 ? 'day' : 'days'}</p></div></div>
      <p class="side-text">${flagged ? html`<strong>You missed ${U.fmtShort(st.missedDay)}.</strong> Do a session or 15 minutes today and the streak survives: never miss twice.` : st.current ? `Best: ${U.plural(st.best, 'day')}. A day counts with one session or 15 minutes; rest days never break it.` : 'A day counts with one session or 15 logged minutes. Miss one planned day and the streak survives; miss two in a row and it starts again.'}</p></section>`;
  }
  function minutesCard(t) {
    const d = SD.store.data;
    const today = (d.daily[t.date] && d.daily[t.date].minutes) || 0;
    const w = SD.plan.weekInfo();
    let week = 0;
    for (let i = 0; i < 7; i++) { const day = U.addDays(w.weekStart, i); week += (d.daily[day] && d.daily[day].minutes) || 0; }
    return html`<section class="card side-card" aria-labelledby="min-title"><h2 class="side-title" id="min-title">${icon('clock', { size: 16 })}Minutes today</h2>
      <p class="side-value" data-testid="minutes-today"><span class="nums">${today}</span> min</p><p class="side-text">${U.fmtMinutes(week)} this week (Monday to Sunday).</p></section>`;
  }
  function reviewsCard() {
    const due = SD.srs.due();
    const retries = [];
    for (const id of Object.keys(SD.store.data.quizzes)) {
      if (/^(place|catchup|dev)-/.test(id)) continue;
      const a = SD.quiz.latest(id);
      if (a && a.wrong && a.wrong.length) retries.push({ id, n: a.wrong.length, at: a.at });
    }
    retries.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return html`<section class="card side-card" aria-labelledby="rev-title" data-testid="due-reviews"><h2 class="side-title" id="rev-title">${icon('cards', { size: 16 })}Due reviews</h2>
      <p class="side-value"><span class="nums">${due.length}</span> ${due.length === 1 ? 'flashcard' : 'flashcards'}</p>
      ${due.length ? SD.ui.button({ label: 'Review now', href: '#/practice/cards', kind: 'secondary', size: 'sm', icon: 'cards' }) : html`<p class="side-text">Nothing due. Cards join the deck when you mark a lesson complete.</p>`}
      ${retries.length ? html`<p class="side-label">Retry incorrect</p><ul class="retry-list" role="list">${retries.slice(0, 3).map((r) => html`<li><a href="${SD.quiz.routeFor(r.id)}">${SD.quiz.titleFor(r.id)}</a><span class="muted small">${U.plural(r.n, 'miss', 'misses')}</span></li>`)}</ul>` : ''}</section>`;
  }
  function progressCard() {
    const o = SD.progress.overall();
    const L = SD.plan.projected();
    const ph = SD.plan.currentPhase();
    return html`<section class="card side-card" aria-labelledby="prog-title"><h2 class="side-title" id="prog-title">${icon('progress', { size: 16 })}Course progress</h2>
      <div class="prog-row">${SD.ui.ring(o.pct, { size: 76, label: 'Course complete' })}<div><p class="side-text"><strong>${o.sessionsDone}</strong> of ${o.sessionsTotal} sessions${ph ? html`<br>Phase ${ph.num}: ${ph.title}` : ''}</p>
      ${L.finish ? html`<p class="side-text">Projected finish: <strong>${U.fmtShort(L.finish, { year: true })}</strong></p>` : ''}</div></div></section>`;
  }
  function weeklyCard() {
    const w = SD.plan.weeklyQuiz();
    if (!w.questions.length) return '';
    const done = SD.quiz.latest(w.id);
    return html`<section class="card side-card card-blue" aria-labelledby="wk-title"><h2 class="side-title" id="wk-title">${icon('layers', { size: 16 })}Weekly mixed quiz</h2>
      <p class="side-text">${done ? `Done this week: ${U.fmtNum(done.score, 1)} of ${done.total}.` : `${U.plural(w.questions.length, 'question')} from ${w.modules.length === 1 ? `module ${(SD.sessions.moduleById(w.modules[0]) || { num: 1 }).num}` : U.plural(w.modules.length, 'module')}, mixed to strengthen recall.`}</p>
      ${SD.ui.button({ label: done ? 'Take it again' : 'Start the quiz', href: '#/practice/weekly', kind: 'secondary', size: 'sm' })}</section>`;
  }
  function noteCard(t) {
    const note = (SD.store.data.daily[t.date] && SD.store.data.daily[t.date].note) || '';
    return html`<section class="card" aria-labelledby="note-title"><div class="card-head"><h2 class="card-title" id="note-title">${icon('notes', { size: 20 })}End-of-day note</h2><span class="note-status muted small" aria-live="polite"></span></div>
      <label class="visually-hidden" for="day-note">End-of-day note for ${U.fmtDate(t.date)}</label>
      <textarea class="textarea day-note" id="day-note" rows="2" maxlength="400" placeholder="Two lines: what clicked today, and what to look at again." data-testid="day-note">${note}</textarea>
      <p class="field-hint">Saved automatically. All notes are on the <a href="#/notes">Notes</a> page.</p></section>`;
  }

  function greeting(name) {
    const h = new Date(U.now()).getHours();
    const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    return `${part}, ${name || 'Purvam'}`;
  }

  function render(rootEl) {
    const d = SD.store.data;
    const t = SD.plan.today();
    const w = SD.plan.weekInfo();
    const ph = SD.plan.currentPhase();
    const mod = SD.sessions.moduleById(SD.plan.currentModule());
    const wb = SD.plan.welcomeBack();
    const first = t.due[0] || (t.complete ? null : t.next);
    const eyebrow = w.started ? `Today · Day ${w.day} · Week ${w.week}` : `Today · Plan starts ${U.fmtShort(d.profile.startDate)}`;
    const meta = html`<span class="page-meta-item">${icon('calendar', { size: 16 })}${U.fmtDate(t.date)}</span>
      ${ph ? html`<span class="page-meta-item">${icon('flag', { size: 16 })}Phase ${ph.num}: ${ph.title}</span>` : ''}
      ${mod ? html`<span class="page-meta-item">${icon('learn', { size: 16 })}Module ${mod.num}: ${mod.short || mod.title}</span>` : ''}`;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      eyebrow, title: greeting(d.profile.name), meta, testid: 'today-head',
      actions: first && t.due.length ? SD.ui.button({ label: 'Start session', href: `#/session/${first}`, kind: 'primary', icon: 'play', cls: 'head-start' }) : '',
    })}
      ${wb ? welcomeBack(wb) : ''}
      <div class="layout-2 today-layout">
        <div class="col-stack">${todayCard(t)}${upNext(t)}${noteCard(t)}</div>
        <aside class="col-stack today-side" aria-label="Your numbers">${streakCard()}${minutesCard(t)}${reviewsCard()}${progressCard()}${weeklyCard()}</aside>
      </div>`);

    const saveNote = U.debounce((text) => {
      SD.store.update((dd) => {
        const day = dd.daily[t.date] || (dd.daily[t.date] = { minutes: 0 });
        if (text.trim()) day.note = text; else delete day.note;
      }, { note: true });
      const st = rootEl.querySelector('.note-status');
      if (st) st.textContent = 'Saved';
    }, 400);
    const ta = rootEl.querySelector('#day-note');
    const onInput = () => { const st = rootEl.querySelector('.note-status'); if (st) st.textContent = 'Saving…'; saveNote(ta.value); };
    ta.addEventListener('input', onInput);
    const onClick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'wb-dismiss') { SD.plan.dismissWelcome(); SD.router.refresh(); }
      if (b.dataset.act === 'wb-rest') {
        SD.plan.markRest(wb.missed);
        SD.ui.toast(`${U.plural(wb.missed.length, 'day')} marked as rest. Your streak is safe.`, 'ok');
        SD.router.refresh();
      }
    };
    rootEl.addEventListener('click', onClick);
    return () => { saveNote.flush(); rootEl.removeEventListener('click', onClick); };
  }

  SD.router.register('today', render, { title: 'Today', nav: 'today' });
  SD.screens.today = render;
})(typeof window !== 'undefined' ? window : globalThis);
