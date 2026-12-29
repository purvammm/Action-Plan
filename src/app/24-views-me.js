// Screens: Progress, Notes, Settings, Versions & sources.

Router.route('#/progress', (p, main) => {
  Layout.setCrumbs([{ label: 'Progress' }]);
  const D = Data.get();
  const S = Store.state;
  const ov = Plan.overall();
  const st = SRS.stats();
  const totalMin = Object.values(S.log).reduce((a, d) => a + (d.min || 0), 0);
  const weekStart = U.addDays(U.todayISO(), -U.dow(U.todayISO()));
  let weekMin = 0;
  for (let i = 0; i < 7; i++) weekMin += S.log[U.addDays(weekStart, i)]?.min || 0;
  // quiz accuracy per module from all recorded answers
  const acc = new Map();
  for (const a of S.quiz.attempts) for (const [qid, ok] of Object.entries(a.results || {})) {
    const info = Data.question(qid);
    if (!info?.module) continue;
    const x = acc.get(info.module.id) || { ok: 0, n: 0 };
    x.n++;
    if (ok) x.ok++;
    acc.set(info.module.id, x);
  }
  const allAcc = [...acc.values()].reduce((a, x) => ({ ok: a.ok + x.ok, n: a.n + x.n }), { ok: 0, n: 0 });
  const page = h('div', { class: 'page wide' }, UI.pageHead('Progress', 'Your progress', 'Completion, mastery and time. Mastery combines quiz accuracy with flashcard retention; the weakest areas link straight to the lessons that fix them.'));
  page.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'gap:24px' }, UI.ring(ov.pct, { size: 108, stroke: 10, label: 'Course completion' }), h('div', { class: 'kpis', style: 'flex:1' }, UI.kpi(`${ov.done}/${ov.total}`, 'sessions done'), UI.kpi(`${D.modules.reduce((a, m) => a + m.lessons.filter((l) => Store.lessonDone(l.id)).length, 0)}/${D.totals.lessons}`, 'lessons complete'), UI.kpi(allAcc.n ? `${U.pct(allAcc.ok, allAcc.n)}%` : '—', 'quiz accuracy', allAcc.n ? `${allAcc.n} answers` : 'no answers yet'), UI.kpi(st.retention == null ? '—' : `${st.retention}%`, 'flashcard retention', `${st.reviews30} reviews in 30 days`), UI.kpi(U.fmtHours(totalMin), 'hours logged', `${U.fmtMin(weekMin)} this week`)))));
  // heatmap
  const days = 84;
  const end = U.todayISO();
  const start = U.addDays(end, -(days - 1) - U.dow(U.addDays(end, -(days - 1))));
  const hm = h('div', { class: 'heatmap', role: 'img', 'aria-label': 'Activity over the last 12 weeks: minutes studied per day' });
  for (let d = start; d <= U.addDays(end, 6 - U.dow(end)); d = U.addDays(d, 1)) {
    const m = S.log[d]?.min || 0;
    const lvl = m === 0 ? 0 : m <= 20 ? 1 : m <= 45 ? 2 : m <= 90 ? 3 : 4;
    hm.append(h('span', { class: `heat ${d > end ? 'future' : ''}`, 'data-l': String(lvl), title: `${U.fmtDate(d, 'long')}: ${U.fmtMin(m)}` }));
  }
  page.append(h('section', { class: 'section card' }, h('h2', { style: 'margin-top:0', text: 'Activity, last 12 weeks' }), hm, h('div', { class: 'legend' }, h('span', { text: 'Less' }), [0, 1, 2, 3, 4].map((l) => h('span', { class: 'heat', 'data-l': String(l), style: 'display:inline-block', 'aria-hidden': 'true' })), h('span', { text: 'More (0, up to 20, 45, 90, over 90 minutes)' }))));
  // per module
  const table = h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Module', 'Sessions', 'Completion', 'Quiz accuracy'].map((t) => h('th', { scope: 'col', text: t })))), h('tbody', null, D.modules.map((m) => {
    const mp = Plan.moduleProgress(m.id);
    const a = acc.get(m.id);
    return h('tr', null, h('td', null, h('a', { href: `#/learn/${m.id}`, html: `M${m.num} · ${U.inline(m.title)}` })), h('td', { class: 'num', text: `${mp.done}/${mp.total}` }), h('td', { style: 'min-width:140px' }, UI.progress(mp.pct)), h('td', { class: 'num', text: a ? `${U.pct(a.ok, a.n)}% (${a.n})` : '—' }));
  }))));
  page.append(h('section', { class: 'section' }, h('h2', { text: 'By module' }), table));
  // weakest areas
  const weak = weakestLessons(D.modules.map((m) => m.id), 6);
  const lapsed = Object.entries(S.cards).filter(([id, c]) => (c.l || 0) > 0 && SRS.content(id)).sort((a, b) => b[1].l - a[1].l).slice(0, 5);
  page.append(h('section', { class: 'section', id: 'weakest', 'data-section': 'weakest' }, h('h2', { text: 'Weakest areas' }), weak.length || lapsed.length ? h('div', { class: 'grid grid-2' }, h('div', { class: 'card' }, h('h3', { style: 'margin-top:0', text: 'Lowest quiz accuracy' }), weak.length ? h('ul', { class: 'list-plain list-rows' }, weak.map((w) => h('li', null, h('span', { class: 'badge badge-warn num', text: `${w.acc}%` }), w.info.lesson ? h('a', { style: 'flex:1', href: `#/learn/${w.info.module.id}/${w.info.lesson.id}`, html: `${w.info.lesson.num} ${U.inline(w.info.lesson.title)}` }) : h('a', { style: 'flex:1', href: `#/practice/quiz/${w.info.module.id}`, text: `Module ${w.info.module.num} quiz` })))) : h('p', { class: 'muted', text: 'No quiz answers yet.' })), h('div', { class: 'card' }, h('h3', { style: 'margin-top:0', text: 'Flashcards you keep forgetting' }), lapsed.length ? h('ul', { class: 'list-plain list-rows' }, lapsed.map(([id, c]) => { const x = SRS.content(id); return h('li', null, h('span', { class: 'badge badge-danger num', text: `${c.l}×` }), h('a', { style: 'flex:1', href: x.route, html: U.inline(x.front) })); })) : h('p', { class: 'muted', text: 'No lapses yet.' }))) : UI.empty('Answer some quizzes and review flashcards; your weakest areas will appear here.')));
  // certification readiness
  if (D.certs?.exams?.length) {
    const rows = D.certs.exams.map((ex) => {
      const atts = S.quiz.attempts.filter((a) => a.q === `cert:${ex.code}`).slice(-2);
      const ready = atts.length === 2 && atts.every((a) => U.pct(a.score, a.total) >= 80);
      return h('li', null, h('span', { class: `status-dot ${ready ? 'done' : ''}`, text: ready ? '✓' : '' }), h('div', { style: 'flex:1' }, h('a', { href: '#/interview/certs', html: `<strong>${U.esc(ex.code)}</strong> ${U.inline(ex.title)}` }), h('div', { class: 'small muted', text: atts.length ? `Last scores: ${atts.map((a) => U.pct(a.score, a.total) + '%').join(', ')}` : 'No practice test yet' })), UI.badge(ready ? 'Ready to book' : 'Not yet', ready ? 'ok' : 'muted'));
    });
    page.append(h('section', { class: 'section' }, h('h2', { text: 'Certification readiness (optional)' }), h('p', { class: 'small muted', text: 'Neither exam is needed for the target roles. Book only after two practice scores of 80% or more.' }), h('div', { class: 'card' }, h('ul', { class: 'list-plain list-rows' }, rows))));
  }
  // mocks
  const mocks = S.interview.mocks.slice(-5).reverse();
  if (mocks.length) page.append(h('section', { class: 'section' }, h('h2', { text: 'Recent mock interviews' }), h('div', { class: 'card' }, h('ul', { class: 'list-plain list-rows' }, mocks.map((m) => { const vals = Object.values(m.scores || {}); const mean = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '—'; return h('li', null, h('strong', { text: m.title || m.f }), h('span', { class: 'small muted', style: 'flex:1', text: U.fmtDate(U.toISO(new Date(m.at))) }), UI.badge(`mean ${mean} / 4`, +mean >= 3 ? 'ok' : 'warn')); })))));
  main.append(page);
});

Router.route('#/notes', (p, main) => {
  Layout.setCrumbs([{ label: 'Notes' }]);
  const S = Store.state;
  const entries = Object.entries(S.notes).map(([id, v]) => {
    const text = typeof v === 'string' ? v : v.t;
    const at = typeof v === 'string' ? '' : v.at;
    const l = Data.lesson(id);
    const lab = Data.lab(id);
    const D = Data.get();
    const find = (list, key) => (list || []).find((x) => x.id === key);
    const [prefix, key] = id.includes(':') ? [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)] : ['', id];
    const other = {
      drill: () => [`Drill: ${find(D.drills?.drills, key)?.title || key}`, `#/practice/drills/${key}`],
      exercise: () => [`Exercise: ${find(D.drills?.exercises, key)?.title || key}`, `#/practice/exercises/${key}`],
      star: () => [`STAR story: ${find(D.drills?.star, key)?.title || key}`, '#/interview/star'],
      iq: () => [`Interview: ${Data.iq(key)?.q || key}`, `#/interview/q/${key}`],
    }[prefix];
    const [otherTitle, otherRoute] = other ? other() : [id, '#/notes'];
    const title = l ? `${l.lesson.num} ${l.lesson.title}` : lab ? `Lab: ${lab.lab.title}` : otherTitle;
    const route = l ? `#/learn/${l.module.id}/${id}` : lab ? `#/learn/${lab.module.id}/lab/${id}` : otherRoute;
    const order = l ? Data.get().sessions.findIndex((s) => s.ref === id) : lab ? Data.get().sessions.findIndex((s) => s.ref === id) : 999;
    return { id, text, at, title, route, order };
  }).sort((a, b) => a.order - b.order);
  const sId = U.uid('ns');
  const filter = h('input', { type: 'search', id: sId, placeholder: 'Search your notes' });
  const list = h('div');
  const draw = () => {
    const q = filter.value.toLowerCase().trim();
    const shown = entries.filter((e) => !q || e.text.toLowerCase().includes(q) || U.plainInline(e.title).toLowerCase().includes(q));
    list.replaceChildren(shown.length ? h('div', { class: 'stack' }, shown.map((e) => h('div', { class: 'card' }, h('div', { class: 'spread' }, h('a', { href: e.route, html: `<strong>${U.inline(e.title)}</strong>` }), e.at ? h('span', { class: 'small muted', text: U.fmtDate(U.toISO(new Date(e.at))) }) : null), h('p', { style: 'white-space:pre-wrap;margin:.5em 0 0', text: e.text })))) : UI.empty(entries.length ? 'No notes match your search.' : 'No notes yet. Every lesson and lab has a notes box at the end.'));
  };
  filter.addEventListener('input', draw);
  const exportMd = () => {
    const md = ['# My notes: Spring Boot and Microservices', '', `Exported ${U.fmtDate(U.todayISO(), 'long')}`, '', ...entries.flatMap((e) => [`## ${U.plainInline(e.title)}`, '', e.text, ''])].join('\n');
    U.download(`spring-boot-course-notes-${U.todayISO()}.md`, 'text/markdown', md);
  };
  main.append(h('div', { class: 'page' }, UI.pageHead('Notes', 'Your notes', `${U.plural(entries.length, 'note')} from lessons, labs, drills and interview practice.`), h('div', { class: 'spread', style: 'margin-bottom:16px' }, h('div', { class: 'field', style: 'flex:1;min-width:220px;margin:0' }, h('label', { for: sId, class: 'sr-only', text: 'Search notes' }), filter), h('button', { type: 'button', class: 'btn', on: { click: exportMd } }, UI.icon('download'), 'Export as Markdown')), list));
  draw();
});

// ---------------- Settings ----------------
function exportProgress() {
  U.download(`spring-boot-course-progress-${U.todayISO()}.json`, 'application/json', Store.exportText());
  UI.toast('Progress exported. Keep the file somewhere safe; import it on any device.');
}
async function importProgress() {
  const input = h('input', { type: 'file', accept: '.json,application/json', class: 'sr-only' });
  document.body.append(input);
  input.addEventListener('change', async () => {
    const f = input.files[0];
    input.remove();
    if (!f) return;
    const text = await f.text();
    const r = Store.parseImport(text);
    if (!r.ok) return UI.dialog({ title: 'Import failed', body: h('p', { text: r.error }) });
    const row = (label, a, b) => h('tr', null, h('th', { scope: 'row', text: label }), h('td', { class: 'num', text: String(a) }), h('td', { class: 'num', text: String(b) }));
    const body = h('div', null, h('p', { text: 'Here is what the file contains compared with this browser. Replace overwrites everything here with the file. Merge keeps the most advanced state of each item from both.' }), h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', { text: '' }), h('th', { scope: 'col', text: 'In this browser' }), h('th', { scope: 'col', text: 'In the file' }))), h('tbody', null, row('Learner', r.current.name || '—', r.summary.name || '—'), row('Lessons complete', r.current.lessons, r.summary.lessons), row('Sessions done', r.current.sessions, r.summary.sessions), row('Minutes logged', r.current.minutes, r.summary.minutes), row('Flashcards', r.current.cards, r.summary.cards), row('Notes', r.current.notes, r.summary.notes), row('Quiz attempts', r.current.attempts, r.summary.attempts)))), h('p', { class: 'small muted', text: 'A safety copy of the current state is kept, so you can undo this import once from Settings.' }));
    const mode = await UI.dialog({ title: 'Import progress', body, actions: [{ label: 'Cancel', value: null }, { label: 'Merge', value: 'merge' }, { label: 'Replace', value: 'replace', primary: true }] });
    if (!mode) return;
    Store.applyImport(r.data, mode);
    Layout.applySettings();
    Layout.refreshNav();
    UI.toast(mode === 'merge' ? 'Progress merged. You can undo this once in Settings.' : 'Progress replaced. You can undo this once in Settings.', { action: 'Undo', onAction: () => { Store.undo(); Router.refresh(); } });
    // Restoring from the welcome screen: the imported profile is already set up, so go to Today.
    if (Store.state.profile.onboarded && location.hash.startsWith('#/welcome')) Router.go('#/today');
    else Router.refresh();
  });
  input.click();
}
async function resetProgress() {
  const backup = await UI.dialog({ title: 'Back up before resetting?', body: h('p', { text: 'Resetting clears all progress in this browser: lessons, sessions, flashcards, notes, quiz attempts and settings. Download a backup first?' }), actions: [{ label: 'Cancel', value: null }, { label: 'Skip backup', value: 'skip' }, { label: 'Download backup', value: 'backup', primary: true }] });
  if (!backup) return;
  if (backup === 'backup') exportProgress();
  const ok = await UI.confirmTyped('Reset all progress', 'This cannot be undone after you reset again or import. You can undo it once from Settings.', 'RESET');
  if (!ok) return;
  Store.reset();
  Layout.applySettings();
  UI.toast('Progress reset. You can undo this once.', { action: 'Undo', onAction: () => { Store.undo(); Layout.applySettings(); Router.go('#/today'); } });
  Router.go('#/welcome');
}

Router.route('#/settings', (p, main) => {
  Layout.setCrumbs([{ label: 'Settings' }]);
  const S = Store.state;
  const nameId = U.uid('n'),
    startId = U.uid('s'),
    targetId = U.uid('t');
  const name = h('input', { type: 'text', id: nameId, value: S.profile.name });
  const start = h('input', { type: 'date', id: startId, value: S.profile.startDate });
  const target = h('input', { type: 'date', id: targetId, value: S.profile.targetDate || '' });
  const saveProfile = () => Store.update((s) => {
    s.profile.name = name.value.trim() || 'Purvam';
    s.profile.startDate = start.value || U.todayISO();
    s.profile.targetDate = target.value;
  }, 'profile');
  [name, start, target].forEach((x) => x.addEventListener('change', () => { saveProfile(); UI.toast('Saved.'); }));
  const restList = h('div');
  const drawRest = () => restList.replaceChildren(S.settings.restDates.length ? h('ul', { class: 'pill-list' }, S.settings.restDates.slice(-30).map((d) => h('li', null, h('button', { type: 'button', class: 'chip', 'aria-label': `Remove rest day ${U.fmtDate(d)}`, text: `${U.fmtDate(d)} ×`, on: { click: () => { Store.update((s) => (s.settings.restDates = s.settings.restDates.filter((x) => x !== d)), 'settings'); drawRest(); } } })))) : h('p', { class: 'small muted', text: 'No extra rest days.' }));
  drawRest();
  const restId = U.uid('rest');
  const restIn = h('input', { type: 'date', id: restId, style: 'max-width:220px' });
  const undo = Store.undoInfo();
  const section = (title, ...c) => h('section', { class: 'card', style: 'margin-bottom:16px' }, h('h2', { style: 'margin-top:0', text: title }), ...c);
  const page = h('div', { class: 'page' }, UI.pageHead('Settings', 'Settings', 'Everything stays in this browser. Nothing leaves the device: no accounts, no analytics.'));
  page.append(
    section('Profile', h('div', { class: 'two-col' }, h('div', { class: 'field' }, h('label', { for: nameId, text: 'Name' }), name), h('div', { class: 'field' }, h('label', { for: startId, text: 'Start date' }), start)), h('div', { class: 'field' }, h('label', { for: targetId, text: 'Target date (optional)' }), target)),
    section('Pace', paceEditor(() => {}), h('div', { class: 'field', style: 'margin-top:12px' }, h('label', { for: restId, text: 'Add a rest day (holiday, exam, travel)' }), h('div', { class: 'row' }, restIn, h('button', { type: 'button', class: 'btn', text: 'Add rest day', on: { click: () => { if (!restIn.value) return; Plan.markRest([restIn.value]); restIn.value = ''; drawRest(); } } }))), restList),
    section('Appearance and reading',
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Theme' }), UI.seg([{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }], S.settings.theme, (v) => { Store.set('settings.theme', v); Layout.applySettings(); }, 'Theme')),
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Text size' }), UI.seg([{ value: 'S', label: 'Small' }, { value: 'M', label: 'Medium' }, { value: 'L', label: 'Large' }], S.settings.textSize, (v) => { Store.set('settings.textSize', v); Layout.applySettings(); }, 'Text size')),
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Motion' }), UI.seg([{ value: 'system', label: 'Follow system' }, { value: 'reduce', label: 'Reduce motion' }, { value: 'full', label: 'Allow motion' }], S.settings.motion, (v) => { Store.set('settings.motion', v); Layout.applySettings(); }, 'Motion')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S.settings.revision, on: { change: (e) => { Store.set('settings.revision', e.target.checked); Layout.applySettings(); } } }), h('span', null, h('strong', { text: 'Revision mode (⚡). ' }), 'Lessons show only interview answers, traps, key tables and quick recall: for the last days before an interview.')),
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Focus timer' }), UI.seg([{ value: 25, label: '25 minutes' }, { value: 50, label: '50 minutes' }], S.settings.timer, (v) => Store.set('settings.timer', v), 'Focus timer length')),
    ),
    section('Backup and restore',
      h('p', { class: 'small muted', text: `Progress is saved under the key "${Store.key}" (${(Store.sizeBytes() / 1024).toFixed(1)} KB). Export a backup every week: browser storage can be cleared by the browser or by "clear site data".` }),
      Store.blocked ? h('p', { class: 'badge badge-warn', text: 'Storage is blocked here: export before closing this tab.' }) : null,
      h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn btn-primary', on: { click: exportProgress } }, UI.icon('download'), 'Export progress (.json)'), h('button', { type: 'button', class: 'btn', on: { click: importProgress } }, UI.icon('upload'), 'Import progress'), undo ? h('button', { type: 'button', class: 'btn', text: `Undo the last ${undo.kind} (${U.fmtDate(U.toISO(new Date(undo.at)))})`, on: { click: () => { Store.undo(); Layout.applySettings(); UI.toast('Undone.'); Router.go('#/today'); } } }) : null),
    ),
    section('Exports and printing', h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn', on: { click: () => Router.go('#/notes') } }, UI.icon('notes'), 'Export notes (Markdown)'), h('button', { type: 'button', class: 'btn', on: { click: () => U.download('spring-boot-course-plan.ics', 'text/calendar', Plan.ics()) } }, UI.icon('plan'), 'Calendar (.ics)'), h('a', { class: 'btn', href: '#/plan' }, UI.icon('printer'), 'Print the plan'), h('a', { class: 'btn', href: '#/reference' }, UI.icon('printer'), 'Print cheat sheets'))),
    section('Help', h('p', { html: '<strong>Keyboard:</strong> <kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> search · in flashcards <kbd>Space</kbd> flips and <kbd>1</kbd>–<kbd>4</kbd> rate · in simulators <kbd>Space</kbd> plays or pauses, <kbd>→</kbd> steps, <kbd>R</kbd> resets.' }), h('p', { html: '<strong>Flashcard schedule (SM-2-lite):</strong> a new card starts with ease 2.5. Good gives 1 day, then 3 days, then the interval times the ease. Easy multiplies by an extra 1.3 and raises the ease. Hard grows the interval by 1.2 and lowers the ease. Again resets the card to 1 day and shows it again in the same session.' }), h('p', { html: '<strong>Streak:</strong> never miss twice. One missed planned day is forgiven; two in a row restart the streak.' })),
    section('Versions and sources', h('p', { class: 'small muted', text: 'Every version, command and fast-moving fact in the course, with the source and the date it was checked.' }), h('a', { class: 'btn', href: '#/settings/sources', text: 'Open Versions & sources' })),
    section('Reset', h('p', { class: 'small muted', text: 'Clears all progress in this browser. You must type RESET; a backup is offered first, and you can undo once.' }), h('button', { type: 'button', class: 'btn btn-danger', text: 'Reset all progress', on: { click: resetProgress } })),
  );
  main.append(page);
});

Router.route('#/settings/sources', (p, main) => {
  Layout.setCrumbs([{ label: 'Settings', href: '#/settings' }, { label: 'Versions & sources' }]);
  const src = Data.get().sources || {};
  const page = h('div', { class: 'page wide' }, UI.pageHead('Settings', 'Versions & sources', `Facts are dated ${U.fmtDate(src.checked || Data.get().course.factsDated)}. Each row links to the source it was checked against.`));
  page.append(h('section', { class: 'section' }, h('h2', { text: 'Version matrix' }), (src.versions || []).length ? h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Item', 'Version or status', 'Notes', 'Checked'].map((t) => h('th', { scope: 'col', text: t })))), h('tbody', null, src.versions.map((v) => h('tr', null, h('td', null, h('a', { href: v.url, target: '_blank', rel: 'noopener noreferrer', html: U.inline(v.item) })), h('td', { html: U.inline(v.version) }), h('td', { class: 'small', html: U.inline(v.notes || '') }), h('td', { class: 'num small', text: v.checked })))))) : UI.empty('The version matrix is not in this build.')));
  page.append(h('section', { class: 'section' }, h('h2', { text: 'Sources' }), (src.sources || []).length ? h('ol', null, src.sources.map((s) => h('li', { style: 'margin:.4em 0' }, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', html: U.inline(s.title) }), h('span', { class: 'small muted', text: ` · ${s.publisher || new URL(s.url).hostname} · page date ${s.date || 'n.d.'} · checked ${s.checked}` }), s.usedFor ? h('div', { class: 'small', html: `Used for: ${U.inline(s.usedFor)}` }) : null))) : UI.empty('The source list is not in this build.')));
  main.append(page);
});
