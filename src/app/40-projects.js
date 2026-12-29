// Projects (P1 to P4), Interview (bank, question, mock, STAR, certifications).

Router.route('#/projects', (p, main) => {
  Layout.setCrumbs([{ label: 'Projects' }]);
  const projects = Data.get().projects || [];
  main.append(h('div', { class: 'page wide' }, UI.pageHead('Portfolio', 'Portfolio projects', 'Four projects, all parts of the Rasoi Rush platform, so together they make one convincing system. Each has milestones tied to labs, an acceptance checklist, a scoring rubric, a README template and resume bullets.'), projects.length ? h('div', { class: 'grid grid-2' }, projects.map((pr) => {
    const acc = Store.state.projects[pr.id] || {};
    const n = (pr.acceptance || []).filter((_, i) => acc[`acc-${i}`]).length;
    return h('a', { class: 'card card-link', href: `#/projects/${pr.id}` }, h('div', { class: 'spread' }, h('span', { class: 'eyebrow', text: pr.id }), UI.ring(U.pct(n, (pr.acceptance || []).length), { size: 44, stroke: 5, label: `${pr.id} acceptance` })), h('h3', { style: 'margin:.1em 0 .3em', html: U.inline(pr.title) }), h('p', { class: 'small muted', style: 'margin:0', text: `Modules ${(pr.modules || []).map((m) => Data.module(m)?.num).join(', ')} · ${n}/${(pr.acceptance || []).length} acceptance items` }));
  })) : UI.empty('The projects are not in this build.')));
});

Router.route('#/projects/:id', ({ id }, main) => {
  const pr = Data.project(id);
  if (!pr) return Router.go('#/notfound');
  Layout.setCrumbs([{ label: 'Projects', href: '#/projects' }, { label: pr.id }]);
  const st = () => Store.state.projects[pr.id] || {};
  const tick = (key, label) => {
    const cid = U.uid('pc');
    const cb = h('input', { type: 'checkbox', id: cid, checked: !!st()[key], on: { change: () => Store.update((s) => ((s.projects[pr.id] ||= {})[key] = cb.checked), 'projects') } });
    return h('div', { class: 'check' }, cb, h('label', { for: cid, html: U.inline(label) }));
  };
  const page = h('article', { class: 'page' }, UI.pageHead(`Project ${pr.id} · modules ${(pr.modules || []).map((m) => Data.module(m)?.num).join(', ')}`, pr.title, ''));
  const toc = [];
  const add = (sid, label, ...c) => {
    toc.push({ id: sid, label });
    page.append(sectionEl(sid, null, label, ...c));
  };
  add('problem', 'Problem', h('div', { class: 'prose', html: pr.problem || '' }));
  add('features', 'Features', h('div', { class: 'prose', html: pr.features || '' }), (pr.stack || []).length ? h('ul', { class: 'pill-list' }, pr.stack.map((s) => h('li', null, UI.badge(s, 'muted')))) : null);
  add('milestones', 'Milestones', h('div', { class: 'stack' }, (pr.milestones || []).map((m, i) => {
    const lab = m.lab ? Data.lab(m.lab) : null;
    return h('div', { class: 'card' }, h('div', { class: 'spread' }, h('h3', { style: 'margin:0', html: `${i + 1}. ${U.inline(m.title)}` }), lab ? h('a', { class: 'btn btn-sm', href: `#/learn/${lab.module.id}/lab/${lab.lab.id}`, html: `Lab: ${U.inline(lab.lab.title)}` }) : null), (m.items || []).map((it, k) => tick(`m${i}-${k}`, it)));
  })));
  add('acceptance', 'Acceptance checklist', h('div', { class: 'card' }, (pr.acceptance || []).map((a, i) => tick(`acc-${i}`, a))), (pr.stretch || []).length ? h('div', null, h('h3', { text: 'Stretch goals' }), (pr.stretch || []).map((a, i) => tick(`str-${i}`, a))) : null);
  add('rubric', 'Scoring rubric', (pr.rubric || []).length ? h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Criterion' }), [1, 2, 3, 4].map((n) => h('th', { scope: 'col', text: String(n) })))), h('tbody', null, pr.rubric.map((r) => h('tr', null, h('th', { scope: 'row', html: U.inline(r.criterion) }), [1, 2, 3, 4].map((n) => h('td', { class: 'small', html: r.levels?.[n] || '' }))))))) : null);
  add('publish', 'Publish it', h('div', { class: 'prose', html: pr.publish || '' }), pr.readme ? h('div', null, h('h3', { text: 'README template' }), h('div', { class: 'code', 'data-lang': 'markdown', html: `<div class="code-head"><span class="code-title">README.md</span><button type="button" class="copy-btn" data-copy aria-label="Copy the README template">Copy</button></div><pre tabindex="0"><code class="lang-text">${U.esc(pr.readme)}</code></pre>` })) : null);
  add('bullets', 'Resume bullets', h('p', { class: 'small muted', text: 'Replace each [N], [X] and [Y] with a real number from your own runs. Never invent numbers.' }), h('ul', null, (pr.bullets || []).map((b) => h('li', null, U.il(b, 'span'), ' ', h('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Copy', on: { click: async (e) => { await U.copyText(U.plainInline(b)); e.target.textContent = 'Copied'; } } })))));
  main.append(page);
  Layout.setToc(toc);
});

// ---------------- Interview ----------------
const IQ_CATS = { java: 'Core Java', concurrency: 'Concurrency and JVM', spring: 'Spring and Boot', rest: 'REST and API design', data: 'SQL, JPA and caching', security: 'Security', testing: 'Testing', micro: 'Microservices and messaging', scenarios: 'Production scenarios', behavioural: 'Behavioural' };

Router.route('#/interview', (p, main) => {
  Layout.setCrumbs([{ label: 'Interview' }]);
  const D = Data.get();
  const all = D.interview || [];
  const f = { cat: '', mod: '', type: '', diff: '', freq: '', text: '', must: false };
  const list = h('div');
  const count = h('p', { class: 'small muted', 'aria-live': 'polite' });
  const sel = (label, key, options) => {
    const id = U.uid('f');
    const s = h('select', { id, on: { change: () => { f[key] = s.value; draw(); } } }, h('option', { value: '', text: 'All' }), options.map(([v, l]) => h('option', { value: v, text: l })));
    return h('div', { class: 'field', style: 'margin:0;min-width:150px;flex:1' }, h('label', { for: id, class: 'small', text: label }), s);
  };
  const tId = U.uid('t');
  const txt = h('input', { type: 'search', id: tId, placeholder: 'Search questions', on: { input: () => { f.text = txt.value.toLowerCase(); draw(); } } });
  const rated = Store.state.interview.rated;
  function draw() {
    const shown = all.filter((q) => (!f.cat || q.cat === f.cat) && (!f.mod || (q.modules || []).includes(f.mod)) && (!f.type || q.type === f.type) && (!f.diff || q.difficulty === f.diff) && (!f.freq || q.freq === f.freq) && (!f.must || q.mustInclude) && (!f.text || q.q.toLowerCase().includes(f.text)));
    count.textContent = `${shown.length} of ${all.length} questions`;
    list.replaceChildren(h('ul', { class: 'list-plain list-rows' }, shown.slice(0, 250).map((q) => h('li', null, h('span', { class: `status-dot ${rated[q.id] >= 3 ? 'done' : rated[q.id] ? 'partial' : ''}`, 'aria-hidden': 'true', text: rated[q.id] ? String(rated[q.id]) : '' }), h('div', { style: 'flex:1;min-width:0' }, h('a', { href: `#/interview/q/${q.id}`, html: U.inline(q.q) }), h('div', { class: 'meta-row small' }, UI.badge(IQ_CATS[q.cat] || q.cat, 'muted'), UI.badge(q.difficulty, q.difficulty === 'Hard' ? 'high' : q.difficulty === 'Medium' ? 'warn' : 'good'), h('span', { text: `${q.type} · asked ${q.freq.toLowerCase()}` }), q.mustInclude ? UI.badge('Must know', 'core') : null))))));
  }
  const mustId = U.uid('mi');
  main.append(h('div', { class: 'page wide' }, UI.pageHead('Interview', 'Interview practice', `${all.length} original questions with model answers, why each answer works, and two likely follow-ups. Answer aloud first; then reveal and score yourself.`), h('div', { class: 'grid grid-3', style: 'margin-bottom:20px' }, h('a', { class: 'card card-link', href: '#/interview/mock' }, h('h3', { style: 'margin:0', text: 'Mock interview' }), h('p', { class: 'small muted', style: 'margin:.3em 0 0', text: 'Four timed formats scored with a 1 to 4 rubric on five dimensions.' })), h('a', { class: 'card card-link', href: '#/interview/star' }, h('h3', { style: 'margin:0', text: 'STAR stories' }), h('p', { class: 'small muted', style: 'margin:.3em 0 0', text: 'Behavioural prompts tied to your four projects.' })), h('a', { class: 'card card-link', href: '#/practice/drills' }, h('h3', { style: 'margin:0', text: 'Scenario drills' }), h('p', { class: 'small muted', style: 'margin:.3em 0 0', text: 'Timed troubleshooting with the root cause revealed afterwards.' })), D.certs ? h('a', { class: 'card card-link', href: '#/interview/certs' }, h('h3', { style: 'margin:0', text: 'Certifications (optional)' }), h('p', { class: 'small muted', style: 'margin:.3em 0 0', text: 'Exam facts and practice questions.' })) : null), h('div', { class: 'card' }, h('div', { class: 'row', style: 'align-items:flex-end' }, h('div', { class: 'field', style: 'margin:0;flex:2;min-width:200px' }, h('label', { for: tId, class: 'small', text: 'Search' }), txt), sel('Category', 'cat', Object.entries(IQ_CATS)), sel('Module', 'mod', D.modules.map((m) => [m.id, `M${m.num} ${U.plainInline(m.title)}`])), sel('Type', 'type', ['Concept', 'Design', 'Debugging', 'Coding', 'Scenario', 'Behavioural', 'Trade-off'].map((x) => [x, x])), sel('Difficulty', 'diff', ['Easy', 'Medium', 'Hard'].map((x) => [x, x])), sel('How often asked', 'freq', ['Very often', 'Often', 'Sometimes', 'Rarely'].map((x) => [x, x]))), h('label', { class: 'check', for: mustId }, h('input', { type: 'checkbox', id: mustId, on: { change: (e) => { f.must = e.target.checked; draw(); } } }), h('span', { text: 'Only the 33 must-know questions' }))), count, list));
  draw();
});

function iqView(q, { onRated } = {}) {
  const box = h('div');
  const tid = U.uid('ia');
  const ta = h('textarea', { id: tid, rows: 4, placeholder: 'Optional: jot the points you said aloud.' });
  ta.value = Store.note(`iq:${q.id}`);
  ta.addEventListener('input', U.debounce(() => Store.setNote(`iq:${q.id}`, ta.value), 400));
  const reveal = h('div', { hidden: true }, sectionEl('model', null, 'Model answer', h('div', { class: 'prose', html: q.answer })), sectionEl('why', null, 'Why this answer works', h('div', { class: 'callout callout-interview', html: q.why })), sectionEl('follow', null, 'Follow-up questions', q.followUps.map((f) => UI.acc(f.q, h('div', { html: f.a })))));
  const rate = h('div', { class: 'card soft', hidden: true }, h('p', { style: 'margin-top:0', html: '<strong>How did your answer compare?</strong> 1 missed it · 2 partly · 3 solid · 4 interview-ready' }), h('div', { class: 'btn-row' }, [1, 2, 3, 4].map((n) => h('button', { type: 'button', class: `btn ${Store.state.interview.rated[q.id] === n ? 'btn-primary' : ''}`, text: String(n), 'aria-label': `Rate ${n} of 4`, on: { click: (e) => { Store.set(`interview.rated.${q.id}`, n); U.$$('button', e.target.parentNode).forEach((b) => b.classList.toggle('btn-primary', b === e.target)); UI.toast('Saved.'); onRated && onRated(n); } } }))));
  box.append(h('div', { class: 'field' }, h('label', { for: tid, text: 'Answer aloud first (45 to 90 seconds)' }), ta), h('button', { type: 'button', class: 'btn btn-primary', text: 'Reveal the model answer', on: { click: (e) => { reveal.hidden = false; rate.hidden = false; e.target.remove(); UI.enhance(reveal); } } }), reveal, rate);
  return box;
}

Router.route('#/interview/q/:id', ({ id }, main) => {
  const q = Data.iq(id);
  if (!q) return Router.go('#/notfound');
  Layout.setCrumbs([{ label: 'Interview', href: '#/interview' }, { label: IQ_CATS[q.cat] || q.cat }]);
  const mods = (q.modules || []).map((m) => Data.module(m)).filter(Boolean);
  main.append(h('article', { class: 'page' }, UI.pageHead(`${IQ_CATS[q.cat] || q.cat} · ${q.difficulty} · ${q.type}`, q.q, '', h('div', { class: 'meta-row' }, h('span', { text: `Asked ${q.freq.toLowerCase()}` }), q.freqNote ? h('span', { class: 'small', text: `(${q.freqNote})` }) : null, mods.map((m) => h('a', { href: `#/learn/${m.id}`, class: 'small', text: `Module ${m.num}` })))), iqView(q)));
});

Router.route('#/interview/mock', (p, main) => {
  Layout.setCrumbs([{ label: 'Interview', href: '#/interview' }, { label: 'Mock interview' }]);
  const D = Data.get();
  const mocks = D.drills?.mocks || [];
  const past = Store.state.interview.mocks.slice(-6).reverse();
  const rubric = D.drills?.rubric;
  const cards = mocks.length
    ? h('div', { class: 'grid grid-2' }, mocks.map((m) => h('a', { class: 'card card-link', href: `#/interview/mock/${m.id}` }, h('p', { class: 'eyebrow', text: `${m.minutes} minutes` }), h('h3', { style: 'margin:.1em 0 .3em', text: m.title }), h('div', { class: 'small muted', html: m.intro || '' }))))
    : UI.empty('The mock formats are not in this build.');
  let rubricSec = null;
  if (rubric) {
    const head = h('thead', null, h('tr', null, ['Dimension', 'What it means', 'A 2 sounds like', 'A 4 sounds like'].map((t) => h('th', { scope: 'col', text: t }))));
    const body = h('tbody', null, rubric.dimensions.map((d) => h('tr', null, h('th', { scope: 'row', text: d.title }), h('td', { class: 'small', html: d.desc }), h('td', { class: 'small', html: d.two }), h('td', { class: 'small', html: d.four }))));
    rubricSec = sectionEl('rubric', null, 'The rubric', h('div', { class: 'prose', html: rubric.scale || '' }), h('div', { class: 'table-wrap' }, h('table', null, head, body)), h('div', { class: 'callout callout-tip', html: rubric.guidance || '' }));
  }
  let pastSec = null;
  if (past.length) {
    pastSec = sectionEl('past', null, 'Your recent mocks', h('ul', { class: 'list-plain list-rows' }, past.map((m) => {
      const v = Object.values(m.scores || {});
      return h('li', null, h('strong', { text: m.title || m.f }), h('span', { class: 'small muted', style: 'flex:1', text: U.fmtDate(U.toISO(new Date(m.at))) }), UI.badge(`mean ${(v.reduce((a, b) => a + b, 0) / (v.length || 1)).toFixed(1)}`, 'muted'));
    })));
  }
  main.append(h('div', { class: 'page' }, UI.pageHead('Interview', 'Mock interview', 'Pick a format. The app times each part, gives you the questions, and asks you to score yourself on the rubric at the end. Record yourself if you can: listening back is where most of the learning happens.'), cards, rubricSec, pastSec));
});

Router.route('#/interview/mock/:id', ({ id }, main) => {
  const D = Data.get();
  const mock = (D.drills?.mocks || []).find((m) => m.id === id);
  if (!mock) return Router.go('#/notfound');
  Layout.setCrumbs([{ label: 'Interview', href: '#/interview' }, { label: 'Mock', href: '#/interview/mock' }, { label: mock.title }]);
  const seed = Date.now();
  const used = new Set();
  const parts = (mock.structure || []).map((part, i) => {
    const pool = (D.interview || []).filter((q) => (part.pick?.cats || []).includes(q.cat) && !used.has(q.id));
    const qs = U.shuffle(pool, `${seed}:${i}`).slice(0, part.pick?.n || 0);
    qs.forEach((q) => used.add(q.id));
    const drills = part.pick?.drills ? U.shuffle(D.drills?.drills || [], `${seed}:d${i}`).slice(0, part.pick.drills) : [];
    const stars = part.pick?.star ? U.shuffle(D.drills?.star || [], `${seed}:s${i}`).slice(0, part.pick.star) : [];
    return { ...part, qs, drills, stars };
  });
  const tm = UI.timer({ minutes: mock.minutes, onLog: (n) => Store.logMinutes(n) });
  const page = h('div', { class: 'page' }, UI.pageHead(`Mock interview · ${mock.minutes} minutes`, mock.title, mock.intro || ''), h('div', { class: 'card' }, h('p', { class: 'small muted', style: 'margin-top:0', text: 'One timer for the whole mock. Keep each part to its minutes.' }), tm));
  parts.forEach((part, i) => {
    const sec = sectionEl(`part${i}`, null, `Part ${i + 1}: ${part.title} · ${part.minutes} min`);
    if (part.note) sec.append(U.il(part.note, 'p'));
    part.qs.forEach((q) => sec.append(UI.acc(q.q, iqView(q))));
    part.drills.forEach((d) => sec.append(h('p', null, h('a', { href: `#/practice/drills/${d.id}`, html: `Drill: ${U.inline(d.title)}` }))));
    part.stars.forEach((s) => sec.append(UI.acc(`STAR: ${s.title}`, h('div', { html: s.prompt }))));
    if (!part.qs.length && !part.drills.length && !part.stars.length && part.pick?.capstone && !part.note) sec.append(h('p', { text: 'Walk through your capstone: the architecture, the three decisions you would defend, and one failure story. Use your README and ADRs.' }));
    page.append(sec);
  });
  const dims = D.drills?.rubric?.dimensions || [];
  const scores = {};
  const scoreBox = sectionEl('score', null, 'Score yourself', h('p', { class: 'small muted', text: 'Give an honest 1 to 4 on each dimension. A mean of 3 or more in the deep dive suggests SDE-2 readiness.' }), dims.map((d) => h('div', { class: 'field' }, h('span', { class: 'label', text: d.title }), UI.seg([1, 2, 3, 4].map((n) => ({ value: n, label: String(n) })), null, (v) => (scores[d.id] = v), d.title))), h('button', { type: 'button', class: 'btn btn-primary', text: 'Save this mock', on: { click: () => { if (Object.keys(scores).length < dims.length) return UI.toast('Score every dimension first.'); Store.update((s) => s.interview.mocks.push({ f: mock.id, title: mock.title, at: new Date().toISOString(), scores: { ...scores } }), 'interview'); const v = Object.values(scores); UI.toast(`Saved. Mean ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} of 4.`); Router.go('#/interview/mock'); } } }));
  page.append(scoreBox);
  main.append(page);
  return () => tm.destroy();
});

Router.route('#/interview/star', (p, main) => {
  Layout.setCrumbs([{ label: 'Interview', href: '#/interview' }, { label: 'STAR stories' }]);
  const stars = Data.get().drills?.star || [];
  main.append(h('div', { class: 'page' }, UI.pageHead('Interview', 'STAR stories', 'Situation, Task, Action, Result: five or more stories mapped to your projects. Write yours in the box (saved with your notes), then compare with the example.'), stars.length ? stars.map((s) => {
    const tid = U.uid('star');
    const ta = h('textarea', { id: tid, rows: 6 });
    ta.value = Store.note(`star:${s.id}`);
    ta.addEventListener('input', U.debounce(() => Store.setNote(`star:${s.id}`, ta.value), 400));
    return h('section', { class: 'card', style: 'margin-bottom:16px' }, h('div', { class: 'spread' }, h('h2', { style: 'margin:0', text: s.title }), s.project ? h('a', { href: `#/projects/${s.project}` }, UI.badge(`Project ${s.project}`, 'good')) : null), h('div', { class: 'prose', html: s.prompt }), UI.acc('Template', h('div', { html: s.template })), h('div', { class: 'field' }, h('label', { for: tid, text: 'Your story' }), ta), UI.acc('Example answer', h('div', { html: s.example })));
  }) : UI.empty('The STAR prompts are not in this build.')));
});

Router.route('#/interview/certs', (p, main) => {
  Layout.setCrumbs([{ label: 'Interview', href: '#/interview' }, { label: 'Certifications' }]);
  const c = Data.get().certs;
  if (!c) return Router.go('#/notfound');
  const page = h('div', { class: 'page' }, UI.pageHead('Optional', 'Certifications', ''), h('div', { class: 'prose', html: c.intro || '' }));
  for (const ex of c.exams || []) {
    const qs = (c.practice || []).filter((q) => q.exam === ex.code || q.id.includes(ex.code.replace(/[^0-9a-z]/gi, '').toLowerCase()));
    page.append(h('section', { class: 'section card' }, h('p', { class: 'eyebrow', text: `${ex.provider || ''} · fits ${ex.fits || ''}` }), h('h2', { style: 'margin-top:0', html: `${U.esc(ex.code)} · ${U.inline(ex.title)}` }), h('div', { class: 'prose', html: ex.format || '' }), (ex.domains || []).length ? h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Domain' }), h('th', { scope: 'col', text: 'Weight' }))), h('tbody', null, ex.domains.map((d) => h('tr', null, h('td', { html: U.inline(d.name) }), h('td', { class: 'num', text: d.weight || '—' })))))) : null, h('div', { class: 'prose', html: (ex.price || '') + (ex.status || '') }), (ex.sources || []).length ? h('p', { class: 'small' }, 'Sources: ', ex.sources.map((s, i) => [i ? ' · ' : '', h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.title }), ` (checked ${s.checked})`])) : null, qs.length ? h('a', { class: 'btn btn-primary', href: `#/interview/certs/${encodeURIComponent(ex.code)}`, text: `Practice test (${qs.length} questions)` }) : null));
  }
  if (c.advice) page.append(h('div', { class: 'callout callout-tip', html: c.advice }));
  main.append(page);
});
Router.route('#/interview/certs/:code', ({ code }, main) => {
  const c = Data.get().certs;
  const ex = (c?.exams || []).find((x) => x.code === code);
  if (!ex) return Router.go('#/notfound');
  Layout.setCrumbs([{ label: 'Interview', href: '#/interview' }, { label: 'Certifications', href: '#/interview/certs' }, { label: code }]);
  const qs = (c.practice || []).filter((q) => q.exam === ex.code || q.id.includes(ex.code.replace(/[^0-9a-z]/gi, '').toLowerCase()));
  quizPage(main, { id: `cert:${ex.code}`, eyebrow: 'Practice', title: `${ex.code} practice test`, intro: 'Original practice questions, not exam content. Book the exam only after two scores of 80% or more.', questions: U.shuffle(qs, Date.now()) });
});
