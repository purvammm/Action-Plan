// Screens: not found, Welcome (first run), Today, Session, Plan.

Router.route('#/notfound', (p, main) => {
  Layout.setCrumbs([{ label: 'Not found' }]);
  main.append(h('div', { class: 'page' }, UI.pageHead('', 'This page does not exist', 'The link may be from an older version of the course.'), h('a', { class: 'btn btn-primary', href: '#/today', text: 'Go to Today' })));
});

// ---------------- Welcome ----------------
function paceEditor(onChange) {
  const s = Store.state.settings;
  const C = Data.get().course;
  const wrap = h('div', { class: 'stack' });
  const customBox = h('div', { class: 'card soft', hidden: s.pace !== 'custom' });
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const inputs = names.map((n, i) => {
    const id = U.uid('day');
    const inp = h('input', { type: 'number', id, min: 0, max: 6, step: 1, value: String(s.custom.days[i] ?? 0), style: 'width:4.5em', on: { change: () => { Store.update((st) => (st.settings.custom.days[i] = U.clamp(+inp.value || 0, 0, 6)), 'settings'); onChange && onChange(); } } });
    return h('div', { class: 'field', style: 'margin:0' }, h('label', { for: id, text: n }), inp);
  });
  customBox.append(h('p', { class: 'small', text: 'Sessions on each day of the week (0 makes it a rest day).' }), h('div', { class: 'row' }, inputs));
  const options = [...Object.entries(C.paces || {}).map(([k, v]) => ({ value: k, label: `${v.label} · ${v.perWeek}/week` })), { value: 'custom', label: 'Custom' }];
  const note = h('p', { class: 'small muted' });
  const drawNote = () => (note.textContent = s.pace === 'custom' ? `Custom: ${Plan.perWeek()} sessions a week.` : C.paces[s.pace]?.note || '');
  wrap.append(
    UI.seg(options, s.pace, (v) => {
      Store.set('settings.pace', v);
      customBox.hidden = v !== 'custom';
      drawNote();
      onChange && onChange();
    }, 'Pace'),
    note,
    customBox,
  );
  drawNote();
  return wrap;
}

Router.route('#/welcome', (p, main) => {
  Layout.setCrumbs([{ label: 'Welcome' }]);
  const C = Data.get().course;
  const prof = Store.state.profile;
  const nameId = U.uid('name'),
    startId = U.uid('start'),
    targetId = U.uid('target');
  const name = h('input', { type: 'text', id: nameId, value: prof.name || C.learner?.defaultName || 'Purvam', autocomplete: 'given-name' });
  const start = h('input', { type: 'date', id: startId, value: prof.startDate || U.todayISO() });
  const target = h('input', { type: 'date', id: targetId, value: prof.targetDate || '' });
  const finish = h('p', { class: 'small', 'aria-live': 'polite' });
  const drawFinish = () => {
    Store.state.profile.startDate = start.value || U.todayISO();
    const f = Plan.finishDate();
    finish.textContent = f ? `At this pace you finish around ${U.fmtDate(f, 'long')} (${Data.get().sessions.length} sessions of about an hour).` : '';
  };
  start.addEventListener('change', drawFinish);
  const placement = h(
    'div',
    { class: 'stack' },
    h('p', { class: 'small muted', text: 'Already strong in a module? Take its quiz now; with 80% or more you can mark its lessons as known. You can also do this later from any module page.' }),
    h(
      'div',
      { class: 'chip-row' },
      Data.get().modules.map((m) => h('a', { class: 'chip', href: `#/practice/quiz/${m.id}?placement=1`, html: `M${m.num} · ${U.inline(m.title)}`, on: { click: () => save(false) } })),
    ),
  );
  function save(go = true) {
    Store.update((s) => {
      s.profile.name = name.value.trim() || 'Purvam';
      s.profile.startDate = start.value || U.todayISO();
      s.profile.targetDate = target.value || '';
      s.profile.onboarded = true;
    }, 'profile');
    if (go) {
      UI.toast(`Welcome, ${Store.state.profile.name}. Your first session is ready.`);
      Router.go('#/today');
    }
  }
  main.append(
    h(
      'div',
      { class: 'page' },
      h('div', { class: 'card accent', style: 'padding:28px' }, h('div', { class: 'row', style: 'gap:16px;align-items:flex-start' }, h('span', { style: 'width:56px;height:56px;flex:none' }, UI.brandMark()), h('div', null, h('p', { class: 'eyebrow', text: C.track || 'Course' }), h('h1', { style: 'margin-top:0', text: C.title }), h('p', { class: 'lead', text: `${Data.get().sessions.length} sessions of about 60 minutes take you from Java 8-era habits to an SDE-2 back-end engineer who can build, test, secure, observe and defend Spring Boot 4 services. You build one fictional company's platform, Rasoi Rush, service by service.` }), h('p', { class: 'small muted', text: C.stack || '' })))),
      h(
        'form',
        { class: 'card', on: { submit: (e) => { e.preventDefault(); save(); } } },
        h('h2', { text: 'Set up your plan' }),
        h('div', { class: 'two-col' }, h('div', { class: 'field' }, h('label', { for: nameId, text: 'Your name' }), name), h('div', { class: 'field' }, h('label', { for: startId, text: 'Start date' }), start)),
        h('div', { class: 'field' }, h('span', { class: 'label', text: 'Pace' }), paceEditor(drawFinish)),
        h('div', { class: 'field' }, h('label', { for: targetId, text: 'Target date (optional)' }), target, h('span', { class: 'hint', text: 'For example the week you want to start applying. Plan shows whether you are on track.' })),
        finish,
        h('details', { class: 'acc' }, h('summary', { text: 'Optional: placement checks' }), h('div', { class: 'acc-body' }, placement)),
        h('div', { class: 'btn-row', style: 'margin-top:16px' }, h('button', { type: 'submit', class: 'btn btn-primary btn-lg' }, 'Start the course', UI.icon('arrow')), h('span', { class: 'small muted', text: 'Everything can be changed later in Settings. Progress stays in this browser.' })),
      ),
      h('p', { class: 'small muted', style: 'margin-top:14px' }, 'Moving from another device or browser? ', h('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Restore from a backup file', on: { click: () => importProgress() } })),
    ),
  );
  drawFinish();
});

// ---------------- Today ----------------
function sessionRow(s, { primary = false } = {}) {
  const st = Plan.status(s.id);
  const m = Data.module(s.module);
  return h(
    'li',
    { class: 'card', style: 'margin:10px 0;padding:14px 16px' },
    h(
      'div',
      { class: 'spread' },
      h('div', { class: 'session-main' }, h('div', { class: 'meta-row' }, UI.badge(Data.typeLabel(s.type), s.type === 'lab' ? 'good' : s.type === 'lesson' ? 'core' : 'high'), h('span', { class: 'num', text: `Session ${s.n} of ${Data.get().sessions.length}` }), h('span', { text: `· ${s.minutes} min` }), st ? UI.badge(st === 'done' ? 'Done' : st === 'partial' ? 'Partial' : st === 'skipped' ? 'Skipped' : 'Started', st === 'done' ? 'ok' : 'warn') : null), h('h3', { style: 'margin:6px 0 2px', html: (s.num ? `${s.num} ` : '') + U.inline(s.title) }), h('p', { class: 'small muted', style: 'margin:0', html: `Module ${m.num} · ${U.inline(m.title)}` })),
      h('div', { class: 'btn-row' }, h('a', { class: `btn ${primary ? 'btn-primary' : ''}`, href: `#/session/${s.id}` }, st === 'partial' || st === 'started' ? 'Continue session' : 'Start session', UI.icon('arrow'))),
    ),
  );
}

Router.route('#/today', (p, main) => {
  Layout.setCrumbs([{ label: 'Today' }]);
  const D = Data.get();
  const S = Store.state;
  const t = U.todayISO();
  const next = Plan.next();
  const todays = Plan.today();
  const cap = Plan.capacity(t);
  const streak = Plan.streak();
  const due = SRS.due().length;
  const retries = Object.keys(S.quiz.wrong).filter((id) => Data.question(id)).length;
  const logT = Store.logDay(t);
  const mod = next ? Data.module(next.module) : D.modules[D.modules.length - 1];
  const phase = Data.phase(mod?.phase);
  const page = h('div', { class: 'page' });
  const name = S.profile.name || 'there';
  page.append(UI.pageHead(`Day ${Plan.dayNumber()} · ${U.fmtDate(t, 'long')}`, `Hello, ${U.esc(name)}`, next ? `Phase ${phase?.n}: ${U.esc(phase?.title || '')}. You are in Module ${mod.num}, ${U.inline(mod.title)}.` : 'You have finished every session in the plan. Keep your flashcards and interview practice going.'));

  const wb = Plan.welcomeBack();
  if (wb) {
    page.append(
      h(
        'section',
        { class: 'card accent', 'aria-labelledby': 'wb-t' },
        h('h2', { id: 'wb-t', style: 'margin-top:0', text: 'Welcome back' }),
        h('p', { text: `You missed ${U.plural(wb.missed.length, 'planned day')}. Nothing is lost: the plan is a queue, so you continue from the next session. Pick how to restart.` }),
        h(
          'div',
          { class: 'btn-row' },
          h('button', { type: 'button', class: 'btn btn-primary', text: 'Continue from the next session', on: { click: () => { Store.set('ui.welcomeBackSeen', t); next ? Router.go(`#/session/${next.id}`) : Router.refresh(); } } }),
          h('button', { type: 'button', class: 'btn', text: 'Mark the missed days as rest', on: { click: () => { Plan.markRest(wb.missed); Store.set('ui.welcomeBackSeen', t); UI.toast('Missed days marked as rest. Your streak and calendar are updated.'); Router.refresh(); } } }),
          h('a', { class: 'btn', href: '#/practice/catchup', text: 'Start with a 15-minute catch-up review', on: { click: () => Store.set('ui.welcomeBackSeen', t) } }),
        ),
      ),
    );
  }

  // sessions due today
  const sessSec = h('section', { class: 'section', 'aria-labelledby': 'td-s' }, h('h2', { id: 'td-s', text: cap ? `Today's ${cap > 1 ? 'sessions' : 'session'}` : 'Today is a rest day at your pace' }));
  if (!next) sessSec.append(UI.empty('All 100 sessions are complete.', h('a', { class: 'btn', href: '#/interview/mock', text: 'Run a mock interview' })));
  else if (todays.length) sessSec.append(h('ul', { class: 'list-plain' }, todays.map((s, i) => sessionRow(s, { primary: i === 0 }))));
  else if (cap) sessSec.append(h('p', { class: 'muted', text: "You have finished today's planned sessions. You can start the next one now, or stop here." }), h('ul', { class: 'list-plain' }, sessionRow(next)));
  else sessSec.append(h('p', { class: 'muted', text: 'Rest is part of the plan. If you want to keep going, the next session is ready.' }), h('ul', { class: 'list-plain' }, sessionRow(next)));
  page.append(sessSec);

  // reviews, streak, minutes
  const stats = h('div', { class: 'grid grid-3' });
  stats.append(
    h('div', { class: 'card' }, h('div', { class: 'spread' }, h('h3', { style: 'margin:0', text: 'Due reviews' }), UI.icon('cards', 'leaf-icon')), h('p', { class: 'stat-value num', style: 'margin:.4em 0 .2em', text: String(due) }), h('p', { class: 'small muted', text: `${U.plural(due, 'flashcard')} due${retries ? `, ${U.plural(retries, 'missed question')} to retry` : ''}.` }), h('div', { class: 'btn-row' }, h('a', { class: `btn btn-sm ${due ? 'btn-primary' : ''}`, href: '#/practice/cards', text: due ? 'Review cards' : 'Browse cards' }), retries ? h('a', { class: 'btn btn-sm', href: '#/practice/retry', text: 'Retry missed' }) : null)),
    h('div', { class: 'card' }, h('div', { class: 'spread' }, h('h3', { style: 'margin:0', text: 'Streak' }), UI.icon('flame', 'leaf-icon')), h('p', { class: 'stat-value num', style: 'margin:.4em 0 .2em', text: `${streak.count} ${streak.count === 1 ? 'day' : 'days'}` }), h('p', { class: 'small muted', text: streak.broken ? 'Two planned days in a row were missed, so the streak restarted. One session today starts a new one.' : streak.missedYesterday ? 'You missed yesterday. Never miss twice: one session today keeps the streak.' : 'Rule: never miss twice. One missed planned day is forgiven; two in a row reset the streak.' })),
    h('div', { class: 'card' }, h('div', { class: 'spread' }, h('h3', { style: 'margin:0', text: 'Minutes today' }), UI.icon('clock', 'leaf-icon')), h('p', { class: 'stat-value num', style: 'margin:.4em 0 .2em', text: U.fmtMin(logT.min) }), h('p', { class: 'small muted', text: `Projected finish: ${U.fmtDate(Plan.finishDate()) || '—'} at ${Plan.perWeek()} sessions a week.` }), h('a', { class: 'btn btn-sm', href: '#/plan', text: 'Open the plan' })),
  );
  page.append(stats);

  // module progress
  if (mod) {
    const mp = Plan.moduleProgress(mod.id);
    const ov = Plan.overall();
    page.append(h('section', { class: 'section card' }, h('div', { class: 'spread' }, h('div', null, h('p', { class: 'eyebrow', text: `Module ${mod.num} of ${D.modules.length}` }), h('h2', { style: 'margin:0', html: U.inline(mod.title) })), h('a', { class: 'btn btn-sm', href: `#/learn/${mod.id}`, text: 'Module overview' })), h('div', { class: 'two-col', style: 'margin-top:14px' }, UI.progress(mp.pct, `This module: ${mp.done} of ${mp.total} sessions`), UI.progress(ov.pct, `Whole course: ${ov.done} of ${ov.total} sessions`))));
  }

  // end-of-day note
  const noteId = U.uid('eod');
  const ta = h('textarea', { id: noteId, rows: 2, maxlength: 400, placeholder: 'What did you learn? What is unclear and needs a second look tomorrow?', value: logT.note || '' });
  ta.value = logT.note || '';
  const saveNote = U.debounce(() => Store.update((s) => ((s.log[t] ||= { min: 0, s: [], note: '' }).note = ta.value), 'log'), 400);
  ta.addEventListener('input', saveNote);
  page.append(h('section', { class: 'section card', 'aria-labelledby': 'eod-t' }, h('h2', { id: 'eod-t', style: 'margin-top:0', text: 'End-of-day note' }), h('div', { class: 'field' }, h('label', { for: noteId, class: 'small muted', text: 'Two lines are enough.' }), ta)));
  main.append(page);
});

// ---------------- Session ----------------
function sessionSteps(s) {
  const scale = (arr) => {
    const sum = arr.reduce((a, x) => a + x[2], 0);
    const out = arr.map((x) => [...x]);
    let acc = 0;
    out.forEach((x, i) => {
      x[2] = i === out.length - 1 ? s.minutes - acc : Math.round((x[2] / sum) * s.minutes);
      acc += x[2];
    });
    return out.map(([title, href, minutes, kind]) => ({ title, href, minutes, kind }));
  };
  if (s.type === 'lesson') {
    const base = `#/learn/${s.module}/${s.ref}`;
    return scale([
      ['Read: in simple words, the analogy, how it works and the worked example', base, 25, 'read'],
      ['Try it: commit an answer to each task before the reveal', `${base}?s=try`, 10, 'try'],
      ['Quick recall: the one-line summary, the flashcards and three quick questions', `${base}?s=recall`, 5, 'recall'],
      ['Review your due flashcards', '#/practice/cards', 10, 'cards'],
      ['Say the interview answer aloud with the 45-second timer', `${base}?s=interview`, 5, 'say'],
      ['Write a short note in your own words', `${base}?s=notes`, 5, 'note'],
    ]);
  }
  if (s.type === 'lab') {
    const base = `#/learn/${s.module}/lab/${s.ref}`;
    return scale([
      ['Read the goal and set up the services', base, 10, 'setup'],
      ['Work through the numbered steps in starter/', `${base}?s=steps`, 35, 'steps'],
      ['Run ./verify.sh until it prints PASS', `${base}?s=verify`, 10, 'verify'],
      ['Clean up (docker compose down -v) and answer the reflection question', `${base}?s=cleanup`, 5, 'cleanup'],
    ]);
  }
  const c = Data.closing(s.ref)?.closing;
  const base = `#/learn/${s.module}/closing`;
  const link = (k) => ({ 'mixed-quiz': `#/practice/mixed/${s.ref}`, flashcards: '#/practice/cards', weakest: '#/progress?s=weakest', spoken: `${base}?s=spoken`, practical: `${base}?s=practical`, mock: '#/interview/mock', checklist: '#/projects/P4?s=acceptance' })[k] || base;
  return (c?.steps || []).map((st) => ({ title: st.title, href: link(st.kind), minutes: st.minutes, kind: st.kind }));
}

Router.route('#/session/:id', ({ id }, main) => {
  const s = Data.session(id);
  if (!s) return Router.go('#/notfound');
  const m = Data.module(s.module);
  Layout.setCrumbs([{ label: 'Today', href: '#/today' }, { label: `Session ${s.n}` }]);
  const steps = sessionSteps(s);
  const rec = () => Store.session(id) || {};
  if (!rec().st) Store.setSession(id, { st: 'started', min: 0 });
  const page = h('div', { class: 'page' });
  const minutesEl = h('span', { class: 'num' });
  const drawMin = () => (minutesEl.textContent = U.fmtMin(rec().min || 0));
  const list = h('ul', { class: 'list-plain list-rows' });
  steps.forEach((st, i) => {
    const cbId = U.uid('st');
    const cb = h('input', { type: 'checkbox', id: cbId, checked: !!rec().steps?.[i], on: { change: () => Store.update((x) => { const r = (x.sessions[id] ||= { st: 'started', min: 0 }); r.steps = { ...(r.steps || {}), [i]: cb.checked }; }, 'sessions') } });
    list.append(h('li', null, cb, h('label', { for: cbId, style: 'flex:1', html: `${U.inline(st.title)} <span class="small muted">· ${st.minutes} min</span>` }), h('a', { class: 'btn btn-sm', href: st.href, text: 'Open' })));
  });
  const tm = UI.timer({ minutes: Store.state.settings.timer || 25, onLog: (n) => { Store.logMinutes(n, id); drawMin(); } });
  const addMin = (n) => {
    Store.logMinutes(n, id);
    drawMin();
    UI.toast(`${n} minutes logged to this session.`);
  };
  async function finish() {
    const r = rec();
    const all = steps.every((_, i) => r.steps?.[i]);
    let st = 'done';
    if (!all) {
      const v = await UI.dialog({ title: 'Finish this session', body: h('p', { text: 'Some steps are not ticked. Mark the session as done anyway, or as partial so it stays first in your queue?' }), actions: [{ label: 'Cancel', value: null }, { label: 'Mark partial', value: 'partial' }, { label: 'Mark done', value: 'done', primary: true }] });
      if (!v) return;
      st = v;
    }
    if (!(r.min > 0)) {
      Store.logMinutes(s.minutes, id);
    }
    const wasModule = Plan.moduleProgress(s.module).done === Plan.moduleProgress(s.module).total;
    const phaseBefore = Plan.phaseComplete(s.phase);
    Store.setSession(id, { st, at: new Date().toISOString() });
    if (st === 'done' && s.type === 'lesson' && !Store.lessonDone(s.ref)) Store.setLessonDone(s.ref, true);
    if (st === 'done' && s.type === 'lab') Store.update((x) => ((x.labs[s.ref] ||= {}).done = new Date().toISOString()), 'labs');
    const modNow = Plan.moduleProgress(s.module);
    if (!phaseBefore && Plan.phaseComplete(s.phase)) UI.celebrate(`Phase ${s.phase} complete: ${Data.phase(s.phase)?.title}.`);
    else if (!wasModule && modNow.done === modNow.total) UI.celebrate(`Module ${m.num} complete.`);
    else UI.toast(st === 'done' ? 'Session finished. The plan moves on.' : 'Saved as partial. It stays first in your queue.');
    Router.go('#/today');
  }
  page.append(
    UI.pageHead(`Session ${s.n} of ${Data.get().sessions.length} · ${Data.typeLabel(s.type)} · ${s.minutes} min`, (s.num ? `${s.num} ` : '') + s.title, `Module ${m.num}: ${U.inline(m.title)}`),
    h('div', { class: 'btn-row', style: 'margin-bottom:18px' }, h('a', { class: 'btn btn-primary', href: Data.routeFor(s) }, `Open the ${Data.typeLabel(s.type).toLowerCase()}`, UI.icon('arrow'))),
    h('section', { class: 'card', 'aria-labelledby': 'ses-steps' }, h('h2', { id: 'ses-steps', style: 'margin-top:0', text: 'Steps' }), list),
    h('section', { class: 'card', 'aria-labelledby': 'ses-timer' }, h('div', { class: 'spread' }, h('h2', { id: 'ses-timer', style: 'margin:0', text: 'Focus timer' }), h('span', { class: 'small muted' }, 'Logged to this session: ', minutesEl)), h('div', { style: 'margin-top:10px' }, tm), h('div', { class: 'btn-row', style: 'margin-top:10px' }, h('span', { class: 'small muted', text: 'Studied without the timer?' }), [5, 15, 30].map((n) => h('button', { type: 'button', class: 'btn btn-sm', text: `+${n} min`, on: { click: () => addMin(n) } })))),
    h('div', { class: 'btn-row', style: 'margin-top:20px' }, h('button', { type: 'button', class: 'btn btn-primary btn-lg', on: { click: finish } }, UI.icon('check'), 'Finish session'), h('a', { class: 'btn btn-ghost', href: '#/today', text: 'Back to Today' })),
  );
  drawMin();
  main.append(page);
  return () => tm.destroy();
});

// ---------------- Plan ----------------
Router.route('#/plan', (p, main) => {
  Layout.setCrumbs([{ label: 'Plan' }]);
  const D = Data.get();
  const S = Store.state;
  const page = h('div', { class: 'page wide' });
  const proj = Plan.projection();
  const finish = Plan.finishDate();
  const target = S.profile.targetDate;
  let onTrack = '';
  if (target && finish) {
    const d = U.diffDays(target, finish);
    onTrack = d <= 0 ? `On track: about ${U.plural(-d, 'day')} before your target date.` : `About ${U.plural(d, 'day')} after your target date. Try a faster pace or a custom pace.`;
  }
  const summary = h('div', { class: 'kpis' }, UI.kpi(String(Plan.perWeek()), 'sessions a week'), UI.kpi(`${Plan.overall().done}/${D.sessions.length}`, 'sessions done'), UI.kpi(finish ? U.fmtDate(finish, 'short') : '—', 'projected finish', finish ? String(U.parseISO(finish).getFullYear()) : ''), UI.kpi(U.fmtHours(D.sessions.filter((s) => !Plan.isClosed(s.id)).reduce((a, s) => a + s.minutes, 0)), 'still to study'));
  page.append(UI.pageHead('Your plan', 'Plan and calendar', 'Calendar dates are projections from your pace. A missed day never breaks the plan: Today always shows the next unfinished session.'));
  page.append(h('section', { class: 'card' }, h('div', { class: 'spread' }, h('h2', { style: 'margin:0', text: 'Pace' }), target ? h('span', { class: `badge ${onTrack.startsWith('On track') ? 'badge-ok' : 'badge-warn'}`, text: onTrack }) : null), h('div', { style: 'margin-top:10px' }, paceEditor(() => Router.refresh())), summary));

  // milestones
  const ms = h('ul', { class: 'list-plain list-rows' });
  for (const ph of D.course.phases || []) {
    const last = D.sessions.filter((s) => s.phase === ph.n).slice(-1)[0];
    if (!last) continue;
    const d = proj.get(last.id);
    ms.append(h('li', null, h('span', { class: `status-dot ${Plan.isClosed(last.id) ? 'done' : ''}`, text: Plan.isClosed(last.id) ? '✓' : String(ph.n) }), h('div', { style: 'flex:1' }, h('strong', { text: `Phase ${ph.n} checkpoint: ${ph.title}` }), h('div', { class: 'small muted', text: ph.checkpoint })), h('span', { class: 'small num', text: d ? U.fmtDate(d) : '' })));
  }
  for (const pr of D.projects || []) {
    const labs = (pr.labs || []).map((id) => Data.sessionFor(id)).filter(Boolean);
    const last = labs[labs.length - 1];
    if (!last) continue;
    ms.append(h('li', null, h('span', { class: `status-dot ${Plan.isClosed(last.id) ? 'done' : ''}`, text: pr.id.replace('P', 'P') }), h('div', { style: 'flex:1' }, h('a', { href: `#/projects/${pr.id}`, html: `<strong>${U.esc(pr.id)} · ${U.inline(pr.title)}</strong>` }), h('div', { class: 'small muted', text: 'Portfolio project ready to publish' })), h('span', { class: 'small num', text: proj.get(last.id) ? U.fmtDate(proj.get(last.id)) : '' })));
  }
  page.append(h('section', { class: 'section' }, h('h2', { text: 'Milestones' }), h('div', { class: 'card' }, ms)));

  // calendar (wide) or agenda (phones)
  const calSec = h('section', { class: 'section', 'aria-labelledby': 'cal-t' });
  page.append(calSec);
  let cur = new Date();
  let ym = { y: cur.getFullYear(), m: cur.getMonth() };
  const legend = () => h('div', { class: 'legend', 'aria-label': 'Legend' }, [['done', '✓', 'Done'], ['partial', '◐', 'Partial'], ['missed', '✗', 'Missed'], ['rest', '–', 'Rest'], ['planned', '•', 'Planned']].map(([c, ic, l]) => h('span', null, h('i', { class: `cal-day ${c}`, style: 'min-height:14px;padding:0' }), `${ic} ${l}`)), h('span', null, h('i', { style: 'outline:2px solid var(--accent)' }), 'Today'));
  const ICON = { done: '✓', partial: '◐', missed: '✗', rest: '–', planned: '•', none: '', future: '' };
  const LABEL = { done: 'done', partial: 'partly done', missed: 'missed', rest: 'rest day', planned: 'planned', none: '', future: '' };
  function drawCal() {
    const wide = window.matchMedia('(min-width: 1024px)').matches;
    calSec.replaceChildren();
    if (wide) {
      const cells = Plan.month(ym.y, ym.m);
      const head = h('div', { class: 'spread' }, h('h2', { id: 'cal-t', style: 'margin:0', text: `${U.MONTHS[ym.m]} ${ym.y}` }), h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn btn-sm', 'aria-label': 'Previous month', text: '← Previous', on: { click: () => { ym = ym.m === 0 ? { y: ym.y - 1, m: 11 } : { y: ym.y, m: ym.m - 1 }; drawCal(); } } }), h('button', { type: 'button', class: 'btn btn-sm', text: 'This month', on: { click: () => { ym = { y: new Date().getFullYear(), m: new Date().getMonth() }; drawCal(); } } }), h('button', { type: 'button', class: 'btn btn-sm', 'aria-label': 'Next month', text: 'Next →', on: { click: () => { ym = ym.m === 11 ? { y: ym.y + 1, m: 0 } : { y: ym.y, m: ym.m + 1 }; drawCal(); } } })));
      const grid = h('div', { class: 'cal', role: 'grid', 'aria-labelledby': 'cal-t' }, h('div', { class: 'cal-row', role: 'row' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => h('div', { class: 'cal-dow', role: 'columnheader', text: d }))));
      let row = null;
      cells.forEach((c, k) => {
        if (k % 7 === 0) grid.append((row = h('div', { class: 'cal-row', role: 'row' })));
        const dnum = U.parseISO(c.iso).getDate();
        const label = `${U.fmtDate(c.iso, 'long')}${c.today ? ', today' : ''}${LABEL[c.status] ? ', ' + LABEL[c.status] : ''}${c.sessions.length ? ', ' + c.sessions.map((s) => `session ${s.n} ${U.plainInline(s.title)}`).join('; ') : ''}`;
        row.append(h('div', { class: `cal-day ${c.status} ${c.inMonth ? '' : 'out'} ${c.today ? 'today' : ''}`, role: 'gridcell', title: label }, h('span', { class: 'sr-only', text: `${U.fmtDate(c.iso, 'long')}${c.today ? ', today' : ''}${LABEL[c.status] ? ', ' + LABEL[c.status] : ''}.` }), h('span', { class: 'cd-n', 'aria-hidden': 'true' }, h('span', { text: String(dnum) }), h('span', { class: 'cd-icon', text: ICON[c.status] })), c.sessions.slice(0, 2).map((s) => h('a', { class: 'cd-s', href: `#/session/${s.id}`, tabindex: '-1', text: `S${s.n} ${U.plainInline(s.title)}` })), c.sessions.length > 2 ? h('span', { class: 'cd-s', text: `+${c.sessions.length - 2} more` }) : null));
      });
      calSec.append(head, legend(), grid);
    } else {
      const t = U.todayISO();
      const byDay = new Map();
      for (const s of D.sessions) {
        const d = proj.get(s.id);
        if (!d || d < t || Plan.isClosed(s.id)) continue;
        if (!byDay.has(d)) byDay.set(d, []);
        byDay.get(d).push(s);
      }
      const days = [...byDay.keys()].sort().slice(0, 14);
      calSec.append(h('h2', { id: 'cal-t', text: 'Agenda: the next two weeks' }), days.length ? h('ul', { class: 'list-plain' }, days.map((d) => h('li', { class: 'card', style: 'margin:8px 0;padding:12px 14px' }, h('div', { class: 'spread' }, h('strong', { text: U.fmtDate(d, 'long') }), d === t ? UI.badge('Today', 'core') : null), h('ul', { class: 'list-plain' }, byDay.get(d).map((s) => h('li', { style: 'margin:4px 0' }, h('a', { href: `#/session/${s.id}`, html: `S${s.n} · ${U.esc(Data.typeLabel(s.type))}: ${U.inline(s.title)}` }), h('span', { class: 'small muted', text: ` · ${s.minutes} min` }))))))) : UI.empty('Nothing planned in the next two weeks.'));
    }
  }
  drawCal();
  const mq = window.matchMedia('(min-width: 1024px)');
  const onMq = () => drawCal();
  mq.addEventListener('change', onMq);

  // phases -> modules -> sessions
  const tree = h('section', { class: 'section' }, h('h2', { text: 'All sessions' }));
  for (const ph of D.course.phases || []) {
    const mods = D.modules.filter((m) => m.phase === ph.n);
    const body = h('div');
    for (const m of mods) {
      const mp = Plan.moduleProgress(m.id);
      body.append(
        h('h3', { style: 'margin:14px 0 6px', html: `Module ${m.num}: ${U.inline(m.title)} <span class="small muted num">${mp.done}/${mp.total}</span>` }),
        h(
          'ol',
          { class: 'list-plain list-rows' },
          Data.sessionsOf(m.id).map((s) => {
            const st = Plan.status(s.id);
            const d = proj.get(s.id);
            const isNext = Plan.next()?.id === s.id;
            return h('li', null, h('span', { class: `status-dot ${st === 'done' ? 'done' : st === 'partial' ? 'partial' : st === 'skipped' ? 'skipped' : isNext ? 'current' : ''}`, 'aria-hidden': 'true', text: st === 'done' ? '✓' : st === 'partial' ? '◐' : st === 'skipped' ? '–' : '' }), h('span', { class: 'small num muted', style: 'width:3.2em', text: `S${s.n}` }), h('a', { href: Data.routeFor(s), style: 'flex:1', html: `${U.esc(Data.typeLabel(s.type))}: ${s.num ? s.num + ' ' : ''}${U.inline(s.title)}` }), h('span', { class: 'sr-only', text: st ? `, ${st}` : isNext ? ', next' : '' }), h('span', { class: 'small num muted', text: d ? U.fmtDate(d, 'short') : '' }));
          }),
        ),
      );
    }
    tree.append(UI.acc(`Phase ${ph.n} · ${ph.title} (sessions ${ph.sessions})`, body, { open: mods.some((m) => m.id === Plan.next()?.module) }));
  }
  page.append(tree, h('div', { class: 'btn-row no-print' }, h('button', { type: 'button', class: 'btn', on: { click: () => U.download('spring-boot-course-plan.ics', 'text/calendar', Plan.ics()) } }, UI.icon('download'), 'Export calendar (.ics)'), h('button', { type: 'button', class: 'btn', on: { click: () => window.print() } }, UI.icon('printer'), 'Print the plan')));
  main.append(page);
  return () => mq.removeEventListener('change', onMq);
});
