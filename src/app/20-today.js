/* 20-today.js — Welcome (first run) and Today. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;

  const KIND = { lesson: 'Lesson', lab: 'Lab', review: 'Review', checkpoint: 'Checkpoint' };
  GA.sessionLabel = (e) => KIND[e.kind] || e.kind;
  GA.sessionRoute = (e) => `#/session/${e.id}`;
  GA.moduleOf = (id) => GA.idx.module[id] || { num: '?', title: '' };
  GA.phaseOf = (num) => (D.course.phases || []).find((p) => p.num === num) || { num, title: '' };

  function sessionRow(e, opts) {
    const st = e.status;
    const m = GA.moduleOf(e.module);
    const row = h('div', { class: ['session-row', `kind-${e.kind}`, st === 'done' && 'done'] },
      h('span', { class: 'n', 'aria-label': `Session ${e.n}` }, String(e.n)),
      h('div', null, h('div', { class: 't' }, e.title),
        h('div', { class: 'm' }, `${GA.sessionLabel(e)} · M${m.num} ${m.title} · ${GA.fmt.mins(e.minutes)}`,
          e.date && opts && opts.showDate ? ` · ${st === 'done' ? 'done' : 'planned'} ${GA.fmt.day(e.date)}` : '')),
      st === 'done' ? GA.ui.badge('Done', 'ok') : h('a', { class: 'btn small' + (opts && opts.primary ? ' primary' : ''), href: GA.sessionRoute(e) }, st === 'partial' ? 'Continue' : 'Start'));
    return row;
  }
  GA.sessionRow = sessionRow;

  function tilesStrip(sessions) {
    const nextId = (sessions.find((x) => x.status !== 'done') || {}).id;
    const box = h('div', { class: 'tiles', role: 'img', 'aria-label': `${sessions.filter((x) => x.status === 'done').length} of ${sessions.length} sessions done` });
    for (const e of sessions) box.appendChild(h('i', { class: e.id === nextId ? 'now' : e.status === 'done' ? 'done' : e.status === 'partial' ? 'part' : '', title: `${e.n}. ${e.title}` }));
    return box;
  }
  GA.tilesStrip = tilesStrip;

  // ------------------------------------------------------------------ Welcome
  function renderWelcome(params, main) {
    const s = store.state;
    const page = h('div', { class: 'page narrow' });
    page.appendChild(h('p', { class: 'eyebrow' }, 'Welcome'));
    page.appendChild(h('h1', null, D.course.title));
    page.appendChild(h('p', { class: 'lead' }, D.course.tagline));
    if (D.course.scenario_html) page.appendChild(h('div', { class: 'card accent', html: D.course.scenario_html }));
    const form = h('form', { class: 'card', on: { submit: (e) => { e.preventDefault(); save(); } } });
    const name = h('input', { type: 'text', id: 'w-name', value: s.profile.name || 'Purvam', autocomplete: 'given-name' });
    const start = h('input', { type: 'date', id: 'w-start', value: s.profile.startDate || GA.today() });
    const target = h('input', { type: 'date', id: 'w-target', value: s.profile.targetDate || '' });
    form.appendChild(h('h2', null, 'Set up your plan'));
    form.appendChild(h('div', { class: 'field' }, h('label', { for: 'w-name' }, 'Your name'), name));
    form.appendChild(h('div', { class: 'grid two' },
      h('div', { class: 'field' }, h('label', { for: 'w-start' }, 'Start date'), start, h('span', { class: 'hint' }, 'Dates are projections; a missed day never breaks the plan.')),
      h('div', { class: 'field' }, h('label', { for: 'w-target' }, 'Target date (optional)'), target, h('span', { class: 'hint' }, 'For example an interview or a planned job switch.'))));
    const paceBox = h('fieldset', { class: 'field', style: 'border:0;padding:0;margin:12px 0' }, h('legend', { class: 'label', style: 'font-weight:600;margin-bottom:6px' }, 'Pace'));
    let pace = s.profile.pace || 'standard';
    for (const p of D.course.paces || []) {
      const id = `w-pace-${p.id}`;
      paceBox.appendChild(h('label', { class: 'check-row', for: id }, h('input', { type: 'radio', name: 'pace', id, value: p.id, checked: p.id === pace, on: { change: () => { pace = p.id; } } }),
        h('span', null, h('strong', null, p.label), ' — ', p.description)));
    }
    form.appendChild(paceBox);
    const place = h('div', { class: 'field' }, h('span', { class: 'label' }, 'Placement check (optional)'),
      h('span', { class: 'hint' }, 'Already know a module? After setup, open the module and use "I already know this: test me". A score of 80% or more marks its lessons complete. You can change everything later in Settings.'));
    form.appendChild(place);
    form.appendChild(h('div', { class: 'btn-row' }, h('button', { type: 'submit', class: 'btn primary big' }, 'Start the course')));
    page.appendChild(form);
    page.appendChild(h('p', { class: 'muted small' }, 'Progress is saved only in this browser (localStorage). Nothing leaves your device. Export a backup weekly from Settings.'));
    main.appendChild(page);
    function save() {
      store.update((st) => {
        st.profile.name = name.value.trim() || 'Purvam';
        st.profile.startDate = start.value || GA.today();
        st.profile.targetDate = target.value || '';
        st.profile.pace = pace;
        st.profile.onboarded = true;
      });
      GA.layout.buildSidebar();
      GA.router.go('/today');
    }
  }

  // ------------------------------------------------------------------ Today
  function renderToday(params, main) {
    const s = store.state;
    if (!s.profile.onboarded) { GA.router.go('/welcome'); return; }
    const today = GA.today();
    const sessions = GA.plan.sessions();
    const next = sessions.find((x) => x.status !== 'done');
    const dueToday = sessions.filter((x) => x.date === today && x.status !== 'done');
    const doneToday = sessions.filter((x) => x.status === 'done' && x.date === today);
    const dayN = Math.max(1, GA.dates.diff(s.profile.startDate || today, today) + 1);
    const page = h('div', { class: 'page' });
    const m = next ? GA.moduleOf(next.module) : null;
    const ph = next ? GA.phaseOf(next.phase) : null;
    page.appendChild(h('div', { class: 'page-head' },
      h('div', null, h('p', { class: 'eyebrow' }, `Day ${dayN} · ${GA.fmt.day(today)}`),
        h('h1', null, `Good ${greeting()}, ${s.profile.name || 'Purvam'}`),
        next ? h('p', { class: 'muted', style: 'margin:.3em 0 0' }, `Phase ${ph.num} · ${ph.title} — Module ${m.num}: ${m.title}`) : null),
      next ? h('a', { class: 'btn primary big', href: GA.sessionRoute(next) }, GA.iconEl('play', { size: 18 }), next.status === 'partial' ? 'Continue session' : 'Start session') : null));

    // Welcome back
    const missed = GA.plan.missedDays();
    if (missed.length && GA.plan.doneCount() > 0) {
      page.appendChild(GA.ui.card({ tone: 'warn', title: 'Welcome back', sub: `You missed ${missed.length} planned day${missed.length > 1 ? 's' : ''} (${GA.fmt.day(missed[missed.length - 1])} to ${GA.fmt.day(missed[0])}). The plan is a queue, so nothing is lost.`,
        body: h('div', { class: 'btn-row' },
          h('button', { class: 'btn primary', type: 'button', on: { click: () => { store.update((st) => { st.plan.ackMissed = GA.dates.add(today, -1); }); GA.router.resolve(); } } }, 'Continue from the next session'),
          h('button', { class: 'btn', type: 'button', on: { click: () => { store.update((st) => { for (const d of missed) st.plan.rest[d] = true; st.plan.ackMissed = GA.dates.add(today, -1); }); GA.ui.toast('Marked as rest days.'); GA.router.resolve(); } } }, 'Mark missed days as rest'),
          h('a', { class: 'btn', href: '#/practice/catchup' }, 'Start with a 15-minute catch-up review')) }));
    }

    const hero = h('div', { class: 'hero' });
    // left: sessions due today
    const left = h('section', { class: 'card' });
    left.appendChild(h('div', { class: 'card-head' }, h('div', null, h('h2', null, 'Due today'),
      h('p', { class: 'card-sub' }, `${GA.plan.capacity(today)} session${GA.plan.capacity(today) === 1 ? '' : 's'} planned at the ${(GA.plan.paceOf() || { label: 'custom' }).label || 'custom'} pace`))));
    if (doneToday.length) doneToday.forEach((e) => left.appendChild(sessionRow(e)));
    if (dueToday.length) dueToday.forEach((e, i) => left.appendChild(sessionRow(e, { primary: i === 0 && !doneToday.length })));
    else if (next) {
      left.appendChild(h('p', { class: 'muted' }, doneToday.length ? 'Today\'s plan is done. You can keep going:' : 'Nothing is scheduled today (rest day). If you have time, the next session is:'));
      left.appendChild(sessionRow(next));
    } else left.appendChild(h('p', null, 'Every session is complete. Revise with flashcards and mock interviews.'));
    hero.appendChild(left);

    // right: stats
    const right = h('div', { class: 'stack' });
    const streak = GA.plan.streak();
    const logToday = GA.log.day(today);
    const due = GA.cards && GA.cards.dueCount ? GA.cards.dueCount() : 0;
    right.appendChild(h('div', { class: 'grid two', style: 'grid-template-columns:1fr 1fr' },
      h('div', { class: 'stat' }, h('div', { class: 'v' }, `${streak.days}`), h('div', { class: 'k' }, `day streak${streak.atRisk ? ' · do one session today: never miss twice' : ''}`)),
      h('div', { class: 'stat' }, h('div', { class: 'v' }, GA.fmt.mins(logToday.m || 0)), h('div', { class: 'k' }, 'logged today'))));
    right.appendChild(GA.ui.card({ title: 'Reviews due', sub: due ? `${due} flashcard${due === 1 ? '' : 's'} due for spaced review` : 'No flashcards due. Cards join the deck when you complete lessons.',
      body: h('div', { class: 'btn-row' }, h('a', { class: 'btn' + (due ? ' primary' : ''), href: '#/practice/cards' }, GA.iconEl('cards', { size: 18 }), due ? 'Review now' : 'Open flashcards'),
        h('a', { class: 'btn ghost', href: '#/practice/retry' }, 'Retry wrong answers')) }));
    hero.appendChild(right);
    page.appendChild(hero);

    // weekly mixed quiz prompt
    const lessonsDone = Object.values(s.lessons).filter((x) => x && x.done).length;
    const lastMixed = Object.entries(s.quiz).filter(([k]) => k.startsWith('mixed') || k.endsWith('-review') || k.endsWith('-checkpoint')).map(([, v]) => (v || []).slice(-1)[0]).filter(Boolean).map((a) => a.at).sort().pop();
    if (lessonsDone >= 4 && (!lastMixed || GA.dates.diff(lastMixed.slice(0, 10), today) >= 7)) {
      page.appendChild(GA.ui.card({ tone: 'accent', title: 'Weekly mixed quiz', sub: 'Interleaving earlier modules is the fastest way to make knowledge stick. 12 questions, weighted to your weak areas.',
        body: h('a', { class: 'btn primary', href: '#/practice/mixed' }, 'Take the weekly mixed quiz') }));
    }

    // course progress strip
    const doneN = sessions.filter((x) => x.status === 'done').length;
    page.appendChild(GA.ui.card({ title: 'Course progress', sub: `${doneN} of ${sessions.length} sessions · projected finish ${GA.fmt.date(GA.plan.finishDate())}${s.profile.targetDate ? ` · target ${GA.fmt.date(s.profile.targetDate)}` : ''}`,
      body: h('div', null, tilesStrip(sessions), h('div', { class: 'btn-row' }, h('a', { class: 'btn ghost', href: '#/plan' }, 'Open the plan'), h('a', { class: 'btn ghost', href: '#/progress' }, 'See progress'))) }));

    // end-of-day note
    const note = h('textarea', { id: 'day-note', rows: '2', style: 'min-height:64px', placeholder: 'Two lines: what you learned today, and what to do first tomorrow.', value: logToday.note || '' });
    let t = null;
    note.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => GA.log.note(note.value.slice(0, 400)), 400); });
    page.appendChild(GA.ui.card({ title: 'End-of-day note', body: h('div', { class: 'field' }, h('label', { for: 'day-note', class: 'visually-hidden' }, 'End-of-day note'), note) }));
    main.appendChild(page);
  }

  function greeting() { const hr = new Date().getHours(); return hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'; }

  GA.router.register('/welcome', renderWelcome, { title: 'Welcome' });
  GA.router.register('/today', renderToday, { title: 'Today' });
})();
