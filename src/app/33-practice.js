// Practice: hub, labs, module quizzes (and placement checks), mixed quizzes,
// retry of missed questions, catch-up review, flashcards, scenario drills, simulators.

Router.route('#/practice', (p, main) => {
  Layout.setCrumbs([{ label: 'Practice' }]);
  const D = Data.get();
  const st = SRS.stats();
  const wrong = Object.keys(Store.state.quiz.wrong).filter((id) => Data.question(id)).length;
  const started = D.modules.filter((m) => Plan.moduleProgress(m.id).done > 0 || m.lessons.some((l) => Store.lessonDone(l.id)));
  const week = Math.max(1, Math.ceil(Plan.dayNumber() / 7));
  const tile = (icon, title, text, href, cta) => h('a', { class: 'card card-link', href }, h('div', { class: 'row' }, UI.icon(icon, 'leaf-icon'), h('h3', { style: 'margin:0', text: title })), h('p', { class: 'small muted', style: 'margin:.5em 0 0', html: text }), cta ? h('span', { class: 'btn btn-sm', style: 'margin-top:10px', text: cta }) : null);
  main.append(
    h('div', { class: 'page wide' },
      UI.pageHead('Practice', 'Practice', 'Retrieval first: quizzes with an explanation for every option, spaced flashcards, labs on your machine, timed scenario drills and simulators that make you predict before each step.'),
      h('div', { class: 'grid grid-3' },
        tile('cards', 'Flashcards', `${st.due} due now · ${st.total} in your deck${st.retention != null ? ` · ${st.retention}% retention (30 days)` : ''}`, '#/practice/cards', st.due ? 'Review now' : 'Browse'),
        tile('practice', `Weekly mixed quiz (week ${week})`, started.length ? `12 questions interleaved from ${started.map((m) => 'M' + m.num).join(', ')}, weighted to past misses.` : 'Interleaves the modules you have started. Start a lesson first.', `#/practice/mixed/week-${week}`, 'Start'),
        tile('reset', 'Retry missed questions', `${wrong} questions you got wrong and have not answered correctly since.`, '#/practice/retry', wrong ? 'Retry' : null),
        tile('flask', 'Labs', `${D.totals.labs} hands-on labs that build the four portfolio projects.`, '#/practice/labs'),
        tile('interview', 'Scenario drills and exercises', `${(D.drills?.drills || []).length} timed production incidents, with the root cause revealed afterwards, and ${(D.drills?.exercises || []).length} design and coding exercises with model answers.`, '#/practice/drills'),
        tile('sim', 'Simulators', `${Widgets.list().length} interactive simulators: bean lifecycle, auto-configuration, transactions, N+1, isolation, resilience, saga, JWT rules and JVM memory.`, '#/practice/sims'),
      ),
      h('section', { class: 'section' }, h('h2', { text: 'Module quizzes' }), h('div', { class: 'grid grid-3' }, D.modules.map((m) => {
        const atts = Store.state.quiz.attempts.filter((a) => a.q === m.id);
        const best = atts.reduce((b, a) => Math.max(b, U.pct(a.score, a.total)), 0);
        return h('a', { class: 'card card-link', href: `#/practice/quiz/${m.id}` }, h('p', { class: 'eyebrow', text: `Module ${m.num}` }), h('h3', { style: 'margin:.1em 0 .3em', html: U.inline(m.title) }), h('p', { class: 'small muted', style: 'margin:0', text: `${m.quiz.length} questions${atts.length ? ` · best ${best}% · ${atts.length} attempts` : ''}` }));
      }))),
    ),
  );
});

Router.route('#/practice/labs', (p, main) => {
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Labs' }]);
  const rows = h('ul', { class: 'list-plain list-rows' });
  for (const { lab, module: m } of Data.allLabs()) {
    const st = Store.state.labs[lab.id] || {};
    const n = Object.values(st.steps || {}).filter(Boolean).length;
    rows.append(h('li', null, h('span', { class: `status-dot ${st.done ? 'done' : n ? 'partial' : ''}`, 'aria-hidden': 'true', text: st.done ? '✓' : '' }), h('div', { style: 'flex:1' }, h('a', { href: `#/learn/${m.id}/lab/${lab.id}`, html: `<strong>${U.inline(lab.title)}</strong>` }), h('div', { class: 'small muted', text: `Module ${m.num} · ${lab.dir}${lab.project ? ' · ' + lab.project : ''}` })), h('span', { class: 'small muted num', text: st.done ? 'done' : `${n}/${lab.steps.length} steps` })));
  }
  main.append(h('div', { class: 'page' }, UI.pageHead('Practice', 'Labs', 'Every lab runs on your machine with Docker and ends with ./verify.sh printing PASS or FAIL. Each lab page has the starter files as a zip.'), h('div', { class: 'card' }, rows)));
});

function quizPage(main, { id, title, eyebrow, questions, intro, onDone }) {
  const page = h('div', { class: 'page' }, UI.pageHead(eyebrow, title, intro || ''));
  const holder = h('div');
  page.append(holder);
  main.append(page);
  Quiz.run(holder, { id, title, questions, onDone });
}

Router.route('#/practice/quiz/:m', ({ m: mid, q }, main) => {
  const m = Data.module(mid);
  if (!m) return Router.go('#/notfound');
  const placement = q.get('placement') === '1';
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: placement ? `Placement check M${m.num}` : `Module ${m.num} quiz` }]);
  quizPage(main, {
    id: placement ? `placement-${m.id}` : m.id,
    eyebrow: placement ? `Placement check · Module ${m.num}` : `Module ${m.num} quiz`,
    title: m.title,
    intro: placement ? 'Answer without notes. With 80% or more you can mark this module’s lessons as known; they are then skipped in your plan (you can still open them at any time).' : 'Every option has an explanation. Wrong answers can become flashcards with one click.',
    questions: U.shuffle(m.quiz, `${m.id}:${Date.now()}`),
    onDone: async (r) => {
      if (!placement) return;
      Store.update((s) => (s.profile.placement[m.id] = { score: r.pct, at: new Date().toISOString(), applied: false }), 'profile');
      if (r.pct >= 80) {
        const ok = await UI.confirm('Mark this module as known?', `You scored ${r.pct}%. Mark the ${m.lessons.length} lessons of Module ${m.num} as known? Their flashcards join your deck, and the lesson sessions are skipped in the plan. Labs, the review or checkpoint stay in the plan.`, { ok: 'Mark as known' });
        if (ok) {
          Store.update((s) => {
            for (const l of m.lessons) {
              s.lessons[l.id] = { done: true, at: new Date().toISOString(), placement: true };
              for (const c of l.recall.cards) if (!s.cards[c.id]) s.cards[c.id] = Store.newCard();
              const ses = Data.sessionFor(l.id);
              if (ses && !s.sessions[ses.id]?.st) s.sessions[ses.id] = { st: 'skipped', at: new Date().toISOString(), min: 0 };
            }
            s.profile.placement[m.id].applied = true;
          }, 'lessons');
          UI.toast(`Module ${m.num} lessons marked as known. Your plan has been recalculated.`);
        }
      } else UI.toast(`You scored ${r.pct}%. Work through the module: the lessons will fill the gaps.`);
    },
  });
});

function mixedFor(key) {
  const c = Data.closing(key);
  if (c) {
    const step = c.closing.steps.find((s) => s.kind === 'mixed-quiz') || {};
    const from = (step.from || [c.module.id]).filter((x) => x === 'all' ? false : Data.module(x));
    const mods = step.from?.includes?.('all') ? Data.get().modules.map((m) => m.id) : from;
    return { title: `${c.closing.title}: mixed quiz`, from: mods, count: step.count || 12 };
  }
  const started = Data.get().modules.filter((m) => Plan.moduleProgress(m.id).done > 0 || m.lessons.some((l) => Store.lessonDone(l.id))).map((m) => m.id);
  return { title: `Weekly mixed quiz (${key.replace('week-', 'week ')})`, from: started.length ? started : [Data.get().modules[0].id], count: 12 };
}
Router.route('#/practice/mixed/:key', ({ key }, main) => {
  const spec = mixedFor(key);
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Mixed quiz' }]);
  quizPage(main, { id: `mixed:${key}`, eyebrow: `Interleaved · ${spec.from.map((x) => 'M' + Data.module(x).num).join(', ')}`, title: spec.title, intro: 'Mixing topics makes retrieval harder now and memory stronger later. Questions you missed before come up more often.', questions: Quiz.mixed(spec.from, spec.count, `${key}:${U.todayISO()}`) });
});

Router.route('#/practice/retry', (p, main) => {
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Retry missed' }]);
  const qs = Object.keys(Store.state.quiz.wrong).map((id) => Data.question(id)?.q).filter((q) => q && Quiz.isAuto(q)).slice(0, 20);
  if (!qs.length) {
    main.append(h('div', { class: 'page' }, UI.pageHead('Practice', 'Retry missed questions', ''), UI.empty('Nothing to retry: every question you missed has since been answered correctly.', h('a', { class: 'btn', href: '#/practice', text: 'Back to Practice' }))));
    return;
  }
  quizPage(main, { id: 'retry', eyebrow: 'Practice', title: 'Retry missed questions', intro: 'A correct answer removes the question from this list.', questions: U.shuffle(qs, Date.now()) });
});

Router.route('#/practice/catchup', (p, main) => {
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Catch-up review' }]);
  const done = Data.get().modules.filter((m) => m.lessons.some((l) => Store.lessonDone(l.id))).map((m) => m.id);
  const from = done.length ? done.slice(-3) : [Data.get().modules[0].id];
  const page = h('div', { class: 'page' }, UI.pageHead('Welcome back', '15-minute catch-up review', 'Eight mixed questions from your most recent modules, then your due flashcards. After that, continue with the next session.'));
  const holder = h('div');
  page.append(holder, h('div', { class: 'btn-row section' }, h('a', { class: 'btn', href: '#/practice/cards', text: 'Then: due flashcards' }), Plan.next() ? h('a', { class: 'btn btn-primary', href: `#/session/${Plan.next().id}`, text: 'Then: the next session' }) : null));
  main.append(page);
  Quiz.run(holder, { id: 'catchup', title: 'Catch-up review', questions: Quiz.mixed(from, 8, `catchup:${U.todayISO()}`) });
});

// ---------------- flashcards ----------------
Router.route('#/practice/cards', (p, main) => {
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Flashcards' }]);
  const page = h('div', { class: 'page' });
  const st = SRS.stats();
  page.append(UI.pageHead('Spaced review', 'Flashcards', `SM-2-lite scheduling: Again, Hard, Good or Easy decide when you see a card next. Cards come from completed lessons, from wrong quiz answers and from you.`), h('div', { class: 'kpis' }, UI.kpi(String(st.due), 'due now'), UI.kpi(String(st.total), 'in your deck'), UI.kpi(String(st.learned), 'learned (2+ good reviews)'), UI.kpi(st.retention == null ? '—' : `${st.retention}%`, 'retention, 30 days')));
  const stage = h('div', { class: 'section' });
  page.append(stage);
  let queue = SRS.due();
  let again = [];
  let flipped = false;
  let reviewed = 0;
  function draw() {
    if (!queue.length && again.length) {
      queue = again;
      again = [];
    }
    stage.replaceChildren();
    if (!queue.length) {
      stage.append(UI.empty(reviewed ? `Done: ${U.plural(reviewed, 'review')} this session. Come back tomorrow for the next due cards.` : 'No cards are due. Complete lessons to add their cards, or add your own below.'));
      return;
    }
    const id = queue[0];
    const c = SRS.content(id);
    flipped = false;
    const face = h('div', { class: 'face', html: U.inline(c.front) });
    const label = h('span', { class: 'face-label', text: 'Question' });
    const card = h('button', { type: 'button', class: 'flash-card' }, label, face, h('span', { class: 'sr-only', text: ' Press Space or click to flip the card.' }));
    const rates = h('div', { class: 'rate-row', hidden: true }, [['Again', 0], ['Hard', 1], ['Good', 2], ['Easy', 3]].map(([l, g]) => h('button', { type: 'button', class: `btn ${g === 2 ? 'btn-primary' : ''}`, on: { click: () => rate(g) } }, `${g + 1} · ${l}`, h('small', { text: g === 0 ? 'again soon' : `in ${U.plural(SRS.preview(id, g), 'day')}` }))));
    const flip = () => {
      flipped = !flipped;
      label.textContent = flipped ? 'Answer' : 'Question';
      face.className = `face ${flipped ? 'back' : ''}`;
      face.innerHTML = U.inline(flipped ? c.back : c.front);
      rates.hidden = !flipped;
      UI.announce(flipped ? 'Answer shown. Rate it from 1 to 4.' : 'Question');
    };
    card.addEventListener('click', flip);
    function rate(g) {
      SRS.rate(id, g);
      reviewed++;
      queue.shift();
      if (g === 0) again.push(id);
      draw();
      stage.querySelector('.flash-card')?.focus();
    }
    stage._rate = rate;
    stage._flip = flip;
    stage._flipped = () => flipped;
    stage.append(h('p', { class: 'small muted num', text: `${queue.length + again.length} left in this session · from ${c.source}` }), h('div', { class: 'flash' }, card), rates, h('p', { class: 'kbd-hint', html: 'Keyboard: <kbd>Space</kbd> flips, <kbd>1</kbd> to <kbd>4</kbd> rate.' }), h('a', { class: 'small', href: c.route, text: 'Open the source' }));
  }
  const onKey = (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === ' ' && stage._flip) {
      e.preventDefault();
      stage._flip();
    } else if (/^[1-4]$/.test(e.key) && stage._flipped && stage._flipped()) stage._rate(+e.key - 1);
  };
  document.addEventListener('keydown', onKey);
  draw();
  // add your own card + browse deck
  const fId = U.uid('f'),
    bId = U.uid('b');
  const front = h('textarea', { id: fId, rows: 2 });
  const back = h('textarea', { id: bId, rows: 3 });
  page.append(
    h('section', { class: 'section card' }, h('h2', { style: 'margin-top:0', text: 'Add your own card' }), h('div', { class: 'field' }, h('label', { for: fId, text: 'Front (question)' }), front), h('div', { class: 'field' }, h('label', { for: bId, text: 'Back (answer)' }), back), h('button', { type: 'button', class: 'btn btn-primary', text: 'Add card', on: { click: () => { if (!front.value.trim() || !back.value.trim()) return UI.toast('Write both sides first.'); Store.addMyCard({ front: front.value.trim(), back: back.value.trim(), from: 'added by you' }); front.value = back.value = ''; UI.toast('Card added. It is due today.'); Router.refresh(); } } })),
    h('section', { class: 'section' }, UI.acc(`Browse your deck (${st.total} cards)`, h('div'))),
  );
  const browse = page.querySelector('section.section:last-child details');
  browse.addEventListener('toggle', () => {
    if (!browse.open || browse._filled) return;
    browse._filled = true;
    const rows = Object.entries(Store.state.cards).map(([id, c]) => ({ id, c, x: SRS.content(id) })).filter((r) => r.x).sort((a, b) => (a.c.d < b.c.d ? -1 : 1));
    const head = h('thead', null, h('tr', null, ['Card', 'Due', 'Interval', 'Ease', 'Lapses', ''].map((t) => h('th', { scope: 'col', text: t }))));
    const body = h(
      'tbody',
      null,
      rows.map((r) =>
        h(
          'tr',
          null,
          h('td', { html: U.inline(r.x.front) }),
          h('td', { class: 'num', text: U.fmtDate(r.c.d, 'short') }),
          h('td', { class: 'num', text: `${r.c.i} d` }),
          h('td', { class: 'num', text: r.c.e.toFixed(2) }),
          h('td', { class: 'num', text: String(r.c.l || 0) }),
          h('td', null, r.x.mine ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Delete', on: { click: () => { Store.removeMyCard(r.id); Router.refresh(); } } }) : null),
        ),
      ),
    );
    browse.querySelector('.acc-body').append(h('div', { class: 'table-wrap' }, h('table', null, head, body)));
  });
  main.append(page);
  return () => document.removeEventListener('keydown', onKey);
});

// ---------------- scenario drills ----------------
const modNums = (list) => (list || []).map((x) => 'M' + (Data.module(x)?.num ?? '')).join(', ');
Router.route('#/practice/drills', (p, main) => {
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Scenario drills' }]);
  const drills = Data.get().drills?.drills || [];
  const exercises = Data.get().drills?.exercises || [];
  main.append(
    h('div', { class: 'page' },
      UI.pageHead('Practice', 'Scenario drills', 'Timed production incidents, 10 to 15 minutes each. Think aloud, decide what to check first, and commit to a root cause before you reveal it.'),
      drills.length ? h('div', { class: 'grid grid-2' }, drills.map((d) => h('a', { class: 'card card-link', href: `#/practice/drills/${d.id}` }, h('p', { class: 'eyebrow', text: `${d.minutes} min · ${modNums(d.modules)}` }), h('h3', { style: 'margin:.1em 0', html: U.inline(d.title) })))) : UI.empty('The scenario drills are not in this build.'),
      exercises.length
        ? h('section', { class: 'section', id: 'exercises', 'aria-labelledby': 'exercises-h' }, h('h2', { id: 'exercises-h', text: 'Design and coding exercises' }), h('p', { class: 'small muted', text: 'Longer tasks of the kind a design round or a take-home sets. Sketch your answer first, then compare it with the checklist and the model answer.' }), h('div', { class: 'grid grid-2' }, exercises.map((e) => h('a', { class: 'card card-link', href: `#/practice/exercises/${e.id}` }, h('p', { class: 'eyebrow', text: `${e.minutes} min · ${modNums(e.modules)}` }), h('h3', { style: 'margin:.1em 0', html: U.inline(e.title) })))))
        : null,
    ),
  );
});
Router.route('#/practice/exercises/:id', ({ id }, main) => {
  const e = (Data.get().drills?.exercises || []).find((x) => x.id === id);
  if (!e) return Router.go('#/notfound');
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Drills', href: '#/practice/drills' }, { label: e.title }]);
  const tm = UI.timer({ minutes: e.minutes || 30, onLog: (n) => Store.logMinutes(n) });
  const noteKey = `exercise:${id}`;
  const tid = U.uid('ex');
  const ta = h('textarea', { id: tid, rows: 8, placeholder: 'Sketch your answer: resources, schema, flow, failure cases and trade-offs.' });
  ta.value = Store.note(noteKey);
  ta.addEventListener('input', U.debounce(() => Store.setNote(noteKey, ta.value), 400));
  const ck = () => Store.state.checklists[noteKey] || {};
  const checklist = h('div', null, (e.checklist || []).map((item, k) => {
    const cid = U.uid('exc');
    const cb = h('input', { type: 'checkbox', id: cid, checked: !!ck()[k], on: { change: () => Store.update((s) => ((s.checklists[noteKey] ||= {})[k] = cb.checked), 'checklists') } });
    return h('div', { class: 'check' }, cb, h('label', { for: cid, html: U.inline(item) }));
  }));
  const reveal = h('div', { hidden: true },
    sectionEl('checklist', null, 'What a complete answer has', h('p', { class: 'small muted' }, UI.badge('Self-checked', 'muted'), ' Tick each item your answer covers; the ticks are saved.'), checklist),
    sectionEl('model', null, 'Model answer', h('div', { class: 'prose', html: e.model || '' })),
  );
  main.append(
    h('div', { class: 'page' },
      UI.pageHead(`Design exercise · ${e.minutes} min · ${modNums(e.modules)}`, e.title, ''),
      h('div', { class: 'card' }, tm),
      sectionEl('brief', null, 'The brief', h('div', { class: 'prose', html: e.brief || '' })),
      (e.asks || []).length ? sectionEl('asks', null, 'Your answer should cover', h('ol', null, e.asks.map((a) => U.il(a, 'li')))) : null,
      h('div', { class: 'field section' }, h('label', { for: tid, text: 'Your answer (saved with your notes)' }), ta),
      h('button', { type: 'button', class: 'btn btn-primary', text: 'Reveal the checklist and the model answer', on: { click: (ev) => { reveal.hidden = false; ev.target.remove(); UI.enhance(reveal); reveal.querySelector('h2')?.focus?.(); } } }),
      reveal,
    ),
  );
  return () => tm.destroy();
});
Router.route('#/practice/drills/:id', ({ id }, main) => {
  const d = (Data.get().drills?.drills || []).find((x) => x.id === id);
  if (!d) return Router.go('#/notfound');
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Drills', href: '#/practice/drills' }, { label: d.title }]);
  const tm = UI.timer({ minutes: d.minutes || 12, onLog: (n) => Store.logMinutes(n) });
  const tid = U.uid('drill');
  const ta = h('textarea', { id: tid, rows: 6, placeholder: 'What do you check first, and why? What is your root-cause hypothesis?' });
  ta.value = Store.note(`drill:${id}`);
  ta.addEventListener('input', U.debounce(() => Store.setNote(`drill:${id}`, ta.value), 400));
  const reveal = h('div', { hidden: true });
  reveal.append(sectionEl('hints', null, 'Hints', h('div', { html: d.hints || '' })), sectionEl('root', null, 'Root cause', h('div', { class: 'callout callout-warn', html: d.rootCause || '' })), sectionEl('fix', null, 'Fix', h('div', { html: d.fix || '' })), sectionEl('debrief', null, 'Debrief', h('div', { html: d.debrief || '' })));
  main.append(h('div', { class: 'page' }, UI.pageHead(`Scenario drill · ${d.minutes} min`, d.title, ''), h('div', { class: 'card' }, tm), sectionEl('situation', null, 'Situation', h('div', { class: 'prose', html: d.situation })), (d.asks || []).length ? sectionEl('asks', null, 'The interviewer asks', h('ol', null, d.asks.map((a) => U.il(a, 'li')))) : null, h('div', { class: 'field section' }, h('label', { for: tid, text: 'Your reasoning (saved with your notes)' }), ta), h('button', { type: 'button', class: 'btn btn-primary', text: 'Reveal hints, root cause and fix', on: { click: (e) => { reveal.hidden = false; e.target.remove(); UI.enhance(reveal); } } }), reveal));
  return () => tm.destroy();
});

// ---------------- simulators ----------------
Router.route('#/practice/sims', (p, main) => {
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Simulators' }]);
  const where = new Map();
  for (const { lesson, module: m } of Data.allLessons()) if (lesson.widget) where.set(lesson.widget, { lesson, m });
  const list = Widgets.list();
  main.append(h('div', { class: 'page wide' }, UI.pageHead('Practice', 'Simulators', 'Each simulator has play, pause, step, reset and speed controls, works with the keyboard and explains every step in words. Recorded simulators replay outputs from real runs; simulated ones use a documented model.'), list.length ? h('div', { class: 'grid grid-2' }, list.map((w) => { const at = where.get(w.id); return h('a', { class: 'card card-link', href: `#/practice/sims/${w.id}` }, h('h3', { style: 'margin:0 0 .3em', text: w.title }), h('p', { class: 'small muted', style: 'margin:0', text: w.source || '' }), at ? h('p', { class: 'small', style: 'margin:.4em 0 0', html: `Used in lesson ${at.lesson.num} ${U.inline(at.lesson.title)}` }) : null); })) : UI.empty('No simulators in this build.')));
});
Router.route('#/practice/sims/:id', ({ id }, main) => {
  if (!Widgets.has(id)) return Router.go('#/notfound');
  const w = Widgets.list().find((x) => x.id === id);
  Layout.setCrumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Simulators', href: '#/practice/sims' }, { label: w.title }]);
  const page = h('div', { class: 'page wide' }, UI.pageHead('Simulator', w.title, ''));
  const slot = h('div');
  page.append(slot);
  main.append(page);
  const inst = Widgets.mount(id, slot);
  return () => inst.destroy();
});
