/* Screens: Welcome (first run), Today and Session (B2, B3). Owned by shell-screens.
 * Uses App.plan, App.progress, App.srs, App.quiz and App.ui from the core files. */
'use strict';
(function () {
  const App = window.App;
  const { h, util: U } = App;
  const ui = () => App.ui;
  const st = () => App.store.state;
  const C = () => App.C;
  const today = () => U.dayKey();
  const sessionById = (id) => C().sessions.find((s) => s.id === id) || null;
  const moduleById = (id) => C().modules.find((m) => m.id === id) || null;
  const KIND_LABEL = { lesson: 'Lesson', lab: 'Lab', review: 'Weekly review', checkpoint: 'Checkpoint' };
  const LONG = 120;

  function header(o) { return ui().pageHeader(o); }
  function badge(t, k) { return ui().badge(t, k); }
  function link(href, text, cls) { return h('a' + (cls ? '.' + cls : ''), { href }, text); }

  /** Route to the first content of a session. */
  function sessionRoute(s) {
    if (!s) return '#/learn';
    const ref = s.refs[0];
    if (s.kind === 'lesson' || s.kind === 'lab') return `#/learn/${s.module}/${ref}`;
    if (s.kind === 'review') return `#/review/${ref}`;
    if (s.kind === 'checkpoint') return `#/checkpoint/${ref}`;
    return '#/learn';
  }

  function sessionCard(entry, opts = {}) {
    const s = entry.session || entry;
    const m = moduleById(s.module);
    const done = App.plan.isDone(s.id);
    const long = s.minutes > LONG;
    return h('article.card.session-card' + (opts.primary ? '.card-accent' : ''),
      h('div.row.row-between',
        h('p.kicker', `Session ${s.n} of ${C().sessions.length} · ${KIND_LABEL[s.kind] || s.kind}`),
        done ? badge('Done', 'ok') : entry.status === 'partial' ? badge('Started', 'warn') : null),
      h('h3.session-title', s.title),
      h('p.muted.small', `${m ? `Module ${m.n}: ${m.title}` : ''} · about ${U.fmtMin(s.minutes)}`),
      long ? h('p.callout.callout-watch.small', { role: 'note' }, `This session is long (about ${U.fmtMin(s.minutes)}). Split it across a weekend day: take one part, stop the timer, and come back to finish it.`) : null,
      opts.actions === false ? null : h('div.row',
        h('a.btn' + (opts.primary ? '.btn-primary' : ''), { href: `#/session/${s.id}` }, done ? 'Open session' : opts.primary ? 'Start session' : 'Open'),
        h('a.btn.btn-ghost', { href: sessionRoute(s) }, 'Go to the content')));
  }

  // ------------------------------------------------------------------ Welcome
  function paceChooser(state, onChange) {
    const wrap = h('div.stack');
    const paces = App.plan.paces();
    const group = h('div.pace-options', { role: 'radiogroup', 'aria-label': 'Pace' });
    for (const p of paces) {
      const id = U.uid('pace');
      const input = h('input', { type: 'radio', name: 'pace', id, value: p.id, checked: state.pace === p.id });
      input.addEventListener('change', () => { if (input.checked) { state.pace = p.id; onChange(); } });
      group.appendChild(h('label.pace-option', { for: id }, input,
        h('span.pace-name', p.label, p.id === 'standard' ? h('span.badge.badge-accent', 'Recommended') : null),
        p.id === 'custom' ? h('span.pace-per', `${p.perWeek} sessions a week`) : null,
        h('span.pace-note', p.note)));
    }
    wrap.appendChild(group);
    const custom = h('div.custom-pace.card.card-soft', { hidden: state.pace !== 'custom' });
    const num = (label, key, max) => {
      const input = h('input', { type: 'number', min: '0', max: String(max), value: String(state[key]), inputmode: 'numeric' });
      input.addEventListener('input', () => { state[key] = U.clamp(Number(input.value) || 0, 0, max); onChange(); });
      return ui().field({ label, input });
    };
    custom.appendChild(h('div.row', num('Sessions each weekday', 'weekday', 4), num('Sessions each weekend day', 'weekend', 6)));
    const restBox = h('fieldset.rest-days', h('legend', 'Rest days (no sessions)'));
    for (const d of App.plan.DAYS) {
      const id = U.uid('rest');
      const cb = h('input', { type: 'checkbox', id, checked: state.rest.includes(d) });
      cb.addEventListener('change', () => { state.rest = cb.checked ? [...new Set([...state.rest, d])] : state.rest.filter((x) => x !== d); onChange(); });
      restBox.appendChild(h('label.check', { for: id }, cb, ' ', d[0].toUpperCase() + d.slice(1)));
    }
    custom.appendChild(restBox);
    wrap.appendChild(custom);
    return { node: wrap, refresh: () => { custom.hidden = state.pace !== 'custom'; } };
  }

  function feasibility(state) {
    const custom = state.pace === 'custom' ? App.plan.makeCustom({ weekday: state.weekday, weekend: state.weekend, rest: state.rest }) : null;
    // finishDate() projects from today using the stored start date; preview with the chosen values.
    const s = st();
    const saved = { pace: s.profile.pace, custom: s.profile.custom, startDate: s.profile.startDate };
    s.profile.pace = state.pace; s.profile.custom = custom || saved.custom; s.profile.startDate = state.start || saved.startDate;
    let finish = null;
    try { finish = App.plan.finishDate(state.pace, custom); } finally { Object.assign(s.profile, saved); }
    return finish;
  }

  function welcomePage() {
    const s = st();
    const p = s.profile;
    const c = p.custom || {};
    const state = { name: p.name || C().meta.defaultName, start: p.startDate || today(), pace: p.pace || 'standard', target: p.targetDate || '', weekday: c.mon != null ? c.mon : 1, weekend: c.sat != null ? c.sat : 2, rest: Object.entries(c).filter(([, v]) => v === 0).map(([k]) => k) };
    const hint = h('p.hint', { 'aria-live': 'polite' });
    const nameIn = h('input', { type: 'text', value: state.name, autocomplete: 'given-name', maxlength: '60' });
    const startIn = h('input', { type: 'date', value: state.start });
    const targetIn = h('input', { type: 'date', value: state.target });
    nameIn.addEventListener('input', () => { state.name = nameIn.value; });
    startIn.addEventListener('change', () => { state.start = startIn.value || today(); update(); });
    targetIn.addEventListener('change', () => { state.target = targetIn.value; update(); });
    const pace = paceChooser(state, () => update());
    function update() {
      pace.refresh();
      const f = feasibility(state);
      if (!f) { hint.textContent = 'Choose at least one session a week.'; return; }
      let t = `At this pace you finish on ${U.fmtDate(f)}.`;
      if (state.target) {
        const slack = U.diffDays(f, state.target);
        t += slack >= 0 ? ` That is ${slack} day${slack === 1 ? '' : 's'} before your target.` : ` That is ${-slack} day${slack === -1 ? '' : 's'} after your target: choose a faster pace or a later date.`;
      }
      hint.textContent = t;
    }
    function save(go) {
      const custom = state.pace === 'custom' ? App.plan.makeCustom({ weekday: state.weekday, weekend: state.weekend, rest: state.rest }) : st().profile.custom;
      App.store.update((x) => {
        x.profile.name = (state.name || '').trim().slice(0, 60) || C().meta.defaultName;
        x.profile.startDate = state.start || today();
        x.profile.pace = state.pace;
        x.profile.custom = custom;
        x.profile.targetDate = state.target || null;
        x.profile.onboarded = true;
      }, { what: 'profile' });
      if (go) App.go(go);
    }
    const placement = h('div.stack-s');
    for (const m of C().modules) {
      const r = s.placement && s.placement[m.id];
      placement.appendChild(h('div.row.row-between.placement-row',
        h('span', `${m.n}. ${m.title}`),
        r ? badge(`${Math.round((r.score / Math.max(1, r.total)) * 100)}%${r.passed ? ' · tested out' : ''}`, r.passed ? 'ok' : 'neutral') : null,
        h('button.btn.btn-sm', { type: 'button', disabled: m.quiz && m.quiz.length ? null : true, onclick: () => save(`#/quiz/placement/${m.id}`) }, 'Test me')));
    }
    update();
    return h('div.page.welcome',
      header({ kicker: 'Welcome', title: C().meta.title, lead: `${C().meta.sessions} sessions of about an hour. You will build, ship, secure and operate SeatSaathi, a ticketing platform, from a single container to a production Kubernetes cluster.` }),
      h('form.stack-l', { onsubmit: (e) => { e.preventDefault(); save('#/today'); } },
        h('section.card.stack', h('h2', 'About you'), ui().field({ label: 'Your name', input: nameIn }), ui().field({ label: 'Start date', input: startIn, hint: 'Day 1 of the plan. Dates are projections, so a missed day never breaks the plan.' })),
        h('section.card.stack', h('h2', 'Pace'), pace.node, ui().field({ label: 'Target date (optional)', input: targetIn, hint: 'For example the week you want to start interviewing.' }), hint,
          h('p.small.muted', 'In weeks with interviews, switch to Light so daily DSA practice stays protected.')),
        h('section.card.stack', h('h2', 'Already know some of this? (optional)'),
          h('p', 'Take a module quiz. Score 80% or more and that module\'s lessons are marked as tested out; you can still open them at any time.'), placement),
        h('div.row', h('button.btn.btn-primary.btn-lg', { type: 'submit' }, 'Start the course'), h('p.small.muted', 'You can change everything later in Settings.'))));
  }

  // ------------------------------------------------------------------ Today
  function greeting() { const hr = new Date().getHours(); return hr < 5 ? 'Working late' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'; }

  function welcomeBack() {
    const missed = App.plan.missedDays();
    const s = st();
    if (!missed.length || s.ui.welcomeBackFor === missed[0]) return null;
    const dismiss = () => App.store.update((x) => { x.ui.welcomeBackFor = missed[0]; }, { what: 'ui' });
    const retry = App.quiz && App.quiz.retryQueue ? App.quiz.retryQueue().length : 0;
    return h('section.card.card-accent.welcome-back', { 'aria-labelledby': 'wb-title' },
      h('h2#wb-title', 'Welcome back'),
      h('p', `You missed ${missed.length} planned day${missed.length === 1 ? '' : 's'}. Nothing is lost: the plan is a queue, so the next session is simply next.`),
      h('div.row',
        h('button.btn.btn-primary', { type: 'button', onclick: () => { dismiss(); App.go('#/today'); } }, 'Continue from the next session'),
        h('button.btn', { type: 'button', onclick: () => { App.plan.markRest(missed); dismiss(); ui().toast(`Marked ${missed.length} day${missed.length === 1 ? '' : 's'} as rest.`, { kind: 'ok' }); } }, 'Mark missed days as rest'),
        h('a.btn.btn-ghost', { href: retry ? '#/quiz/retry/all' : '#/practice/cards', onclick: dismiss }, 'Start a 15-minute catch-up review')));
  }

  function todayPage() {
    const s = st();
    if (!s.profile.onboarded && App.match('/welcome')) { setTimeout(() => App.go('#/welcome'), 0); return h('div.page'); }
    const t = today();
    const dayNo = App.plan.dayNumber(t);
    const due = App.plan.dueToday().filter((e) => e.status !== 'done');
    const doneToday = App.plan.day(t).done;
    const nextE = App.plan.next();
    const m = App.plan.currentModule();
    const ph = App.plan.currentPhase();
    const cardsDue = App.srs.due().length;
    const retries = App.quiz && App.quiz.retryQueue ? App.quiz.retryQueue().length : 0;
    const streak = App.plan.streak();
    const day = App.plan.day(t);
    const sum = App.plan.summary();
    const prog = App.plan.progress();

    const sessions = h('section.stack', { 'aria-labelledby': 'today-sessions' }, h('h2#today-sessions', 'Today\'s sessions'));
    if (!nextE) sessions.appendChild(ui().empty('Every session is finished. Keep your memory fresh with flashcards and mock interviews.', { title: 'Course complete', icon: 'check', action: { label: 'Practise for interviews', href: '#/interview' } }));
    else if (due.length) due.forEach((e, i) => sessions.appendChild(sessionCard(e, { primary: i === 0 })));
    else {
      sessions.appendChild(h('p', doneToday.length ? `You finished ${doneToday.length} session${doneToday.length === 1 ? '' : 's'} today. Well done.` : day.capacity === 0 ? 'Today is a rest day in your plan.' : 'Nothing more is due today.'));
      sessions.appendChild(h('p.muted', `Next up${nextE.date ? ` on ${U.fmtDate(nextE.date)}` : ''}:`));
      sessions.appendChild(sessionCard(nextE, { primary: false }));
    }

    const noteIn = h('textarea.day-note', { rows: '2', maxlength: '280', 'aria-label': 'End-of-day note', placeholder: 'One or two lines: what clicked, what to revisit tomorrow.' });
    noteIn.value = App.plan.dayNote(t) || '';
    const saveNote = U.debounce(() => App.plan.dayNote(t, noteIn.value), 400);
    noteIn.addEventListener('input', saveNote);

    return h('div.page.today',
      header({ kicker: `Day ${dayNo || 1} · ${U.fmtDate(t)}`, title: `${greeting()}, ${s.profile.name || 'there'}`, lead: ph && m ? `Phase ${ph.n}: ${ph.title} · Module ${m.n}: ${m.title}` : null }),
      welcomeBack(),
      h('div.today-grid',
        h('div.today-main.stack-l', sessions,
          h('section.card.stack-s', { 'aria-labelledby': 'today-note' }, h('h2#today-note.card-title', 'End-of-day note'), noteIn, h('p.hint', 'Saved automatically to today\'s log.'))),
        h('aside.today-side.stack', { 'aria-label': 'Today at a glance' },
          h('section.card.stack-s',
            h('h2.card-title', 'Reviews due'),
            h('p', h('a', { href: '#/practice/cards' }, h('span.stat', String(cardsDue)), ' ', h('span.stat-label', cardsDue === 1 ? 'flashcard' : 'flashcards'))),
            h('p', h('a', { href: retries ? '#/quiz/retry/all' : '#/practice' }, h('span.stat', String(retries)), ' ', h('span.stat-label', retries === 1 ? 'question to retry' : 'questions to retry')))),
          h('section.card.stack-s',
            h('h2.card-title', 'Streak'),
            h('p', h('span.stat', String(streak.current)), ' ', h('span.stat-label', `day${streak.current === 1 ? '' : 's'} · best ${streak.best}`)),
            streak.atRisk ? h('p.small', badge('At risk', 'warn'), ' You missed your last planned day. Do any session today to keep the streak.') : null,
            h('p.small.muted', 'Never miss twice: one missed day keeps your streak, two in a row resets it. Rest days never count against you.')),
          h('section.card.stack-s',
            h('h2.card-title', 'Time today'),
            h('p', h('span.stat', U.fmtMin(day.minutes)), ' ', h('span.stat-label', 'logged')),
            h('p.small.muted', `${prog.done} of ${prog.total} sessions done · projected finish ${sum.finish ? U.fmtDate(sum.finish) : 'not set'}`),
            ui().bar(prog.pct, 'Course progress')))));
  }

  // ------------------------------------------------------------------ Session
  function stepsFor(s) {
    const steps = [];
    const lessonDone = (lid) => App.progress.lessonDone(lid);
    if (s.kind === 'lesson') {
      for (const lid of s.refs) {
        const l = C().lessons[lid];
        if (!l) continue;
        const base = `#/learn/${l.module}/${lid}`;
        steps.push({ key: `${lid}:read`, text: `Read ${l.n} ${l.title}: In simple words to the worked example`, href: base });
        steps.push({ key: `${lid}:try`, text: `Do the Try it tasks for ${l.n}`, href: base });
        steps.push({ key: `${lid}:quick`, text: `Answer the three quick questions for ${l.n}`, href: `#/quiz/lesson/${lid}` });
        steps.push({ key: `${lid}:done`, text: `Mark ${l.n} complete (adds its flashcards to your deck)`, href: base, auto: lessonDone(lid) });
      }
      steps.push({ key: 'cards', text: `Review due flashcards (${App.srs.due().length} due)`, href: '#/practice/cards' });
    } else if (s.kind === 'lab') {
      const lab = C().labs[s.refs[0]];
      const base = `#/learn/${s.module}/${s.refs[0]}`;
      steps.push({ key: 'lab:setup', text: 'Read the goal and run the set-up', href: base });
      steps.push({ key: 'lab:steps', text: `Work through the ${lab ? lab.steps.length : ''} numbered steps`, href: base });
      steps.push({ key: 'lab:verify', text: 'Run ./verify.sh until it ends with PASS', href: base });
      steps.push({ key: 'lab:clean', text: 'Clean up (delete the cluster or containers)', href: base });
      steps.push({ key: 'lab:reflect', text: 'Answer the reflection question in your notes', href: base });
    } else if (s.kind === 'review') {
      const r = C().reviews[s.refs[0]];
      const weak = App.progress.weakest(1)[0];
      steps.push({ key: 'rev:quiz', text: `Mixed quiz (${r ? r.quizCount : ''} questions from earlier modules)`, href: `#/quiz/mixed/${s.refs[0]}` });
      steps.push({ key: 'rev:cards', text: `Due flashcards (${App.srs.due().length} due)`, href: '#/practice/cards' });
      steps.push({ key: 'rev:weak', text: weak ? `Weakest topic: ${weak.title}` : 'Weakest topic (appears once you have answered some questions)', href: weak ? weak.route : '#/progress' });
      steps.push({ key: 'rev:drill', text: r ? App.text(r.drill) : 'The weekly drill', href: `#/review/${s.refs[0]}` });
    } else if (s.kind === 'checkpoint') {
      const id = s.refs[0];
      steps.push({ key: 'cp:test', text: 'Mixed test', href: `#/checkpoint/${id}` });
      steps.push({ key: 'cp:practical', text: 'Practical task', href: `#/checkpoint/${id}` });
      steps.push({ key: 'cp:talk', text: '10-minute spoken troubleshooting walk-through', href: `#/checkpoint/${id}` });
      if (id === 'cp5') {
        steps.push({ key: 'cp:mock', text: '60-minute mock interview, scored with the rubric', href: '#/interview/mock' });
        steps.push({ key: 'cp:exam', text: '2-hour CKA-style practice exam', href: '#/exams/cka-practice' });
      }
    }
    return steps;
  }

  function finishDialog(s, defaultMinutes) {
    const input = h('input', { type: 'number', min: '1', max: '600', value: String(defaultMinutes), inputmode: 'numeric' });
    return ui().dialog({
      title: 'Finish session',
      body: h('div.stack-s', h('p', `How many minutes did "${s.title}" take?`), ui().field({ label: 'Minutes', input, hint: 'Logged to today. The plan moves on to the next session.' })),
      actions: [{ label: 'Cancel', value: null }, { label: 'Finish session', primary: true, value: () => Number(input.value) || defaultMinutes }],
    });
  }

  function sessionPage(params) {
    const s = sessionById(params.id);
    if (!s) return h('div.page', header({ title: 'Session not found' }), h('p', h('a', { href: '#/plan' }, 'Open the plan')));
    const rec = st().sessions[s.id] || {};
    const done = App.plan.isDone(s.id);
    if (!done && !rec.startedAt) App.plan.startSession(s.id);
    const list = h('ul.check-list.session-steps');
    for (const step of stepsFor(s)) {
      const id = U.uid('step');
      const checked = !!(st().sessions[s.id] && st().sessions[s.id].steps && st().sessions[s.id].steps[step.key]) || !!step.auto;
      const cb = h('input', { type: 'checkbox', id, checked });
      cb.addEventListener('change', () => App.plan.setStep(s.id, step.key, cb.checked));
      list.appendChild(h('li', cb, h('label', { for: id }, step.text), step.href ? h('a.small', { href: step.href, 'aria-label': `Open: ${step.text}` }, 'Open') : null));
    }
    let timerMinutes = 0;
    const timer = ui().timer({ key: s.id, label: s.title, onDone: (min) => { timerMinutes += min; App.plan.logMinutes(min, s.id); } });
    const finish = h('button.btn.btn-primary.btn-lg', { type: 'button' }, done ? 'Finished' : 'Finish session');
    if (done) finish.disabled = true;
    finish.addEventListener('click', async () => {
      const already = (st().sessions[s.id] && st().sessions[s.id].minutes) || 0;
      const val = await finishDialog(s, Math.max(1, already || timerMinutes || s.minutes));
      const minutes = typeof val === 'function' ? val() : val;
      if (!minutes) return;
      App.plan.completeSession(s.id, minutes);
      const n = App.plan.next();
      ui().toast(n ? `Session finished. Next: ${n.title}${n.date ? ` (${U.fmtDate(n.date, { weekday: 'short', day: 'numeric', month: 'short' })})` : ''}.` : 'Session finished. That was the last one!', { kind: 'ok' });
      App.go('#/today');
    });
    const m = moduleById(s.module);
    return h('div.page.session',
      header({ back: { href: '#/today', label: 'Today' }, kicker: `Session ${s.n} of ${C().sessions.length} · ${KIND_LABEL[s.kind] || s.kind}${m ? ` · Module ${m.n}` : ''}`, title: s.title,
        meta: h('div.row', badge(`About ${U.fmtMin(s.minutes)}`, 'neutral'), done ? badge(`Finished ${rec.doneAt ? U.fmtDate(U.dayKey(new Date(rec.doneAt))) : ''}`, 'ok') : null) }),
      s.minutes > LONG ? h('aside.callout.callout-watch', { role: 'note' }, h('p.callout-title', 'A long session'), h('p', `This one takes about ${U.fmtMin(s.minutes)}. Do it in parts: finish one part, stop the timer, and come back later the same day or the next.`)) : null,
      h('div.session-grid',
        h('section.card.stack', { 'aria-labelledby': 'steps-h' }, h('h2#steps-h', 'Steps'), list,
          h('div.row', h('a.btn', { href: sessionRoute(s) }, 'Go to the content'), finish,
            done ? h('button.btn.btn-ghost', { type: 'button', onclick: () => { App.plan.uncompleteSession(s.id); App.go(`#/session/${s.id}`); } }, 'Mark as not finished') : null)),
        h('section.card.stack', { 'aria-labelledby': 'timer-h' }, h('h2#timer-h', 'Focus timer'), timer, h('p.small.muted', 'Minutes from finished focus blocks are added to today\'s log.'))));
  }

  App.route('/welcome', welcomePage, { title: 'Welcome', tab: 'today' });
  App.route('/today', todayPage, { title: 'Today', tab: 'today' });
  App.route('/session/:id', sessionPage, { title: 'Session', tab: 'today' });
  App.screens = Object.assign(App.screens || {}, { sessionCard, sessionRoute, stepsFor });
})();
