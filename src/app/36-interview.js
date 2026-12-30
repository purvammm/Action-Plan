/* 36-interview.js — question bank with filters, timed mock interviews with a rubric, designs, coding, STAR, certification. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;
  const IV = D.interview || { questions: [] };
  const CAT = { fundamentals: 'LLM fundamentals', 'apis-prompting': 'APIs, prompting and structured outputs', embeddings: 'Embeddings and vector search', rag: 'RAG design, debugging and evaluation',
    agents: 'Agents, tool calling, MCP and multi-agent', evals: 'Evaluation and LLM-as-judge', safety: 'Safety, security and privacy', finetuning: 'Fine-tuning', serving: 'Serving, optimisation and cost',
    observability: 'Observability, product and deployment', java: 'Java integration', 'system-design': 'AI system design', behavioural: 'Behavioural and project stories' };
  const FREQ_TONE = { 'very common': 'accent', common: 'info', sometimes: 'muted', rare: 'muted' };
  const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

  function head(title, sub) {
    const p = h('div', { class: 'page' });
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Interview'), h('h1', null, title), sub ? h('p', { class: 'lead', style: 'margin-bottom:0' }, sub) : null)));
    p.appendChild(h('nav', { class: 'subnav', 'aria-label': 'Interview sections' }, [['#/interview', 'Question bank'], ['#/interview/mock', 'Mock interviews'], ['#/interview/designs', 'Designs and coding'], ['#/interview/star', 'STAR stories'], ['#/practice/drills', 'Scenario drills'], ['#/interview/certification', 'Certification']]
      .map(([href, t]) => h('a', { href, class: location.hash.split('?')[0] === href ? 'active' : '' }, t))));
    return p;
  }

  function qCard(q, opts) {
    const seen = (store.state.widgets.iq || {})[q.id];
    const card = h('article', { class: 'card iq' });
    card.appendChild(h('div', { class: 'iq-meta' }, GA.ui.badge(CAT[q.category] || q.category, 'muted'), GA.ui.badge(q.type || '', 'muted'), GA.ui.badge(['', 'Easy', 'Medium', 'Hard'][q.difficulty] || '', 'muted'),
      q.frequency ? GA.ui.badge(`Asked: ${q.frequency}`, FREQ_TONE[q.frequency]) : null, q.must ? GA.ui.badge(`Must-know #${q.must}`, 'warn') : null, seen ? GA.ui.badge('Practised', 'ok') : null));
    // h2: a question card follows the page's h1 (bank and permalink pages); .iq-q sets its size and margins
    card.appendChild(h('h2', { class: 'iq-q', html: q.q_html || GA.esc(q.q || '') }));
    const ans = GA.ui.accordion({ title: 'Model answer, why it works and follow-ups', open: !!(opts && opts.open), render: (el) => {
      el.appendChild(h('div', { class: 'prose', html: q.answer_html || '' }));
      if (q.why_html) el.appendChild(GA.ui.callout('interview', `<p><strong>Why this works:</strong> ${q.why_html.replace(/^<p>|<\/p>$/g, '')}</p>`));
      (q.followups || []).forEach((f, i) => el.appendChild(h('div', { class: 'followup' }, h('p', null, h('strong', null, `Follow-up ${i + 1}: `), h('span', { html: f.q_html || GA.esc(f.q || '') })), h('p', { class: 'muted', html: f.a_html || GA.esc(f.a || '') }))));
      if (q.evidence_html) el.appendChild(h('p', { class: 'muted small', html: `Where it comes up: ${q.evidence_html.replace(/^<p>|<\/p>$/g, '')}` }));
      GA.ui.enhance(el);
      store.update((s) => { s.widgets.iq = s.widgets.iq || {}; s.widgets.iq[q.id] = GA.today(); }, { silent: true });
    } });
    card.appendChild(ans);
    if (!(opts && opts.open)) card.appendChild(h('a', { class: 'small', href: `#/interview/q/${q.id}` }, 'Permalink'));
    return card;
  }

  function renderBank(params, main, query) {
    const p = head('Question bank', `${IV.questions.length} original questions with model answers, why they work and two follow-ups each.`);
    const f = store.state.ui.iqFilter || {};
    const mk = (id, label, opts) => { const sel = h('select', { id, 'aria-label': label }, h('option', { value: '' }, label), opts.map(([v, t]) => h('option', { value: v, selected: f[id] === v }, t))); sel.addEventListener('change', () => { store.update((s) => { s.ui.iqFilter = Object.assign({}, s.ui.iqFilter, { [id]: sel.value }); }, { silent: true }); draw(); }); return sel; };
    const qInput = h('input', { type: 'search', placeholder: 'Search questions', 'aria-label': 'Search questions', value: f.q || '' });
    qInput.addEventListener('input', () => { store.update((s) => { s.ui.iqFilter = Object.assign({}, s.ui.iqFilter, { q: qInput.value }); }, { silent: true }); draw(); });
    const mods = Array.from(new Set(IV.questions.flatMap((q) => q.modules || []))).sort();
    const filters = h('div', { class: 'filters' }, qInput,
      mk('category', 'All categories', Object.entries(CAT)), mk('module', 'All modules', mods.map((m) => [m, GA.idx.module[m] ? `M${GA.idx.module[m].num} ${GA.idx.module[m].title}` : m])),
      mk('type', 'All types', ['concept', 'debugging', 'design', 'coding', 'behavioural'].map((t) => [t, t])), mk('difficulty', 'Any difficulty', [['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']]),
      mk('frequency', 'Any frequency', ['very common', 'common', 'sometimes', 'rare'].map((t) => [t, t])), mk('must', 'All questions', [['1', 'Must-include only']]));
    p.appendChild(filters);
    const count = h('p', { class: 'muted small' });
    const list = h('div', { class: 'stack' });
    p.append(count, list);
    main.appendChild(p);
    let shown = 30;
    const draw = () => {
      const ff = store.state.ui.iqFilter || {};
      const term = (ff.q || '').toLowerCase();
      const res = IV.questions.filter((q) => (!ff.category || q.category === ff.category) && (!ff.module || (q.modules || []).includes(ff.module)) && (!ff.type || q.type === ff.type)
        && (!ff.difficulty || String(q.difficulty) === ff.difficulty) && (!ff.frequency || q.frequency === ff.frequency) && (!ff.must || q.must) && (!term || strip(q.q_html || q.q).toLowerCase().includes(term) || strip(q.answer_html).toLowerCase().includes(term)));
      count.textContent = `${res.length} question${res.length === 1 ? '' : 's'}`;
      list.innerHTML = '';
      if (!res.length) { list.appendChild(GA.ui.empty(IV.questions.length ? 'No questions match these filters.' : 'The question bank is not in this build.')); return; }
      res.slice(0, shown).forEach((q) => list.appendChild(qCard(q)));
      if (res.length > shown) list.appendChild(h('button', { type: 'button', class: 'btn', on: { click: () => { shown += 30; draw(); } } }, `Show more (${res.length - shown} left)`));
    };
    draw();
  }

  function renderQuestion(params, main) {
    const q = IV.questions.find((x) => x.id === params.id);
    const p = head('Question');
    main.appendChild(p);
    if (!q) { p.appendChild(GA.ui.empty('Question not found.')); return; }
    p.appendChild(qCard(q, { open: true }));
  }

  // ------------------------------------------------------------------ mock interviews
  function poolItem(id) {
    const q = IV.questions.find((x) => x.id === id);
    if (q) return { title: strip(q.q_html || q.q), html: q.q_html, answer: q.answer_html, route: `#/interview/q/${q.id}` };
    const d = (IV.designs || []).find((x) => x.id === id);
    // the designs page opens that exercise (d= or c=) and the router scrolls to it (h=)
    if (d) return { title: d.title, html: d.prompt_html || GA.esc(d.title), answer: d.architecture_html, route: `#/interview/designs?d=${d.id}&h=iv-${d.id}` };
    const c = (IV.coding || []).find((x) => x.id === id);
    if (c) return { title: c.title, html: c.prompt_html || GA.esc(c.title), answer: c.explain_html, route: `#/interview/designs?c=${c.id}&h=iv-${c.id}` };
    return { title: String(id), html: GA.esc(String(id)) };
  }
  function renderMockList(params, main) {
    const p = head('Mock interviews', 'Timed formats with sections, prompts drawn from the bank, and a self-scoring rubric (pass: average 3 or more with no 1s).');
    const formats = IV.formats || [];
    if (!formats.length) p.appendChild(GA.ui.empty('Timed mock-interview formats are not in this build yet.', { href: '#/interview', label: 'Practise with the question bank meanwhile' }));
    for (const f of formats) p.appendChild(h('a', { class: 'session-row', href: `#/interview/mock/${f.id}`, style: 'text-decoration:none;color:inherit' }, h('span', { class: 'n' }, `${f.minutes}′`),
      h('div', null, h('div', { class: 't' }, f.title), h('div', { class: 'm' }, (f.structure || []).map((s) => `${strip(s.label_html || s.label)} (${s.minutes})`).join(' · '))), GA.ui.badge('Start', 'accent')));
    const past = (store.state.mocks || []).slice(-8).reverse();
    if (past.length) p.appendChild(GA.ui.card({ title: 'Your recent mocks', body: h('ul', null, past.map((m) => h('li', null, `${GA.fmt.date(String(m.at).slice(0, 10))} · ${m.title}: ${Number(m.avg).toFixed(1)} `, GA.ui.badge(m.pass ? 'Pass' : 'Not yet', m.pass ? 'ok' : 'warn')))) }));
    main.appendChild(p);
  }
  function renderMock(el, formatId) {
    const f = (IV.formats || []).find((x) => x.id === formatId);
    if (!f) { el.appendChild(GA.ui.empty('Mock format not found.')); return null; }
    const pool = (f.pool || []).slice();
    const picks = pool.length ? pool.sort(() => Math.random() - 0.5).slice(0, Math.max(1, Math.min(pool.length, f.id.includes('rapid') ? 12 : 3))).map(poolItem) : [];
    let si = 0, left = 0, handle = null;
    const sections = f.structure || [{ label: 'Interview', minutes: f.minutes }];
    const top = h('div', { class: 'card accent' }, h('h2', { style: 'margin-top:0' }, f.title), f.instructions_html ? h('div', { class: 'prose', html: f.instructions_html }) : null);
    el.appendChild(top);
    if (picks.length) el.appendChild(GA.ui.card({ title: picks.length > 1 ? 'Your prompts' : 'Your prompt', body: h('ol', null, picks.map((x) => h('li', null, h('span', { html: x.html }), x.route ? [' ', h('a', { href: x.route, class: 'small' }, '(model answer)')] : null))) }));
    const clock = h('div', { class: 'timer' });
    const secBox = h('div', { class: 'card' });
    el.appendChild(secBox);
    const drawSec = () => {
      secBox.innerHTML = '';
      const s = sections[si];
      secBox.appendChild(h('p', { class: 'eyebrow', style: 'margin:0' }, `Section ${si + 1} of ${sections.length}`));
      secBox.appendChild(h('h3', { style: 'margin:.2em 0', html: s.label_html || GA.esc(s.label) }));
      secBox.appendChild(clock);
      secBox.appendChild(h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn primary', on: { click: start } }, handle ? 'Restart section timer' : `Start ${s.minutes}-minute timer`),
        si < sections.length - 1 ? h('button', { type: 'button', class: 'btn', on: { click: () => { si++; stop(); drawSec(); } } }, 'Next section') : h('button', { type: 'button', class: 'btn', on: { click: () => { stop(); score(); } } }, 'Finish and score')));
      left = s.minutes * 60; tick();
    };
    const tick = () => { clock.innerHTML = ''; clock.appendChild(h('span', { class: 'clock', role: 'timer' }, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)); };
    function start() { stop(); left = sections[si].minutes * 60; tick(); handle = setInterval(() => { left = Math.max(0, left - 1); tick(); if (!left) { stop(); GA.ui.toast('Section time is up.'); } }, 1000); }
    function stop() { clearInterval(handle); handle = null; }
    const scoreBox = h('div');
    el.appendChild(scoreBox);
    function score() {
      scoreBox.innerHTML = '';
      const rub = IV.rubric || {};
      const dims = rub.dimensions || [];
      const vals = {};
      const form = h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Score yourself'), h('p', { class: 'muted', html: rub.pass_rule_html || GA.esc(rub.pass_rule || 'Pass: an average of 3 or more with no 1s.') }), rub.notes_html ? h('div', { class: 'prose small muted', html: rub.notes_html }) : null);
      for (const d of dims) {
        const name = GA.ui.id('rb');
        const row = h('fieldset', { class: 'rubric-dim' }, h('legend', null, h('strong', { html: d.label_html || GA.esc(d.label || d.id) })));
        for (const k of ['1', '2', '3', '4']) {
          const id = GA.ui.id('rbo');
          const anchor = d.anchors && (d.anchors[k + '_html'] || d.anchors[k]);
          row.appendChild(h('label', { class: 'check-row', for: id }, h('input', { type: 'radio', name, id, value: k, on: { change: () => { vals[d.id || d.label] = Number(k); } } }), h('span', null, h('strong', null, `${k} `), h('span', { class: 'muted', html: anchor || '' }))));
        }
        form.appendChild(row);
      }
      form.appendChild(h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn primary', on: { click: () => {
        const nums = Object.values(vals);
        if (nums.length < dims.length) { GA.ui.toast('Score every dimension first.'); return; }
        const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
        const pass = avg >= 3 && !nums.includes(1);
        store.update((s) => { s.mocks = (s.mocks || []).concat([{ at: new Date().toISOString(), format: f.id, title: f.title, scores: vals, avg, pass }]).slice(-40); });
        scoreBox.appendChild(GA.ui.card({ tone: pass ? 'ok' : 'warn', title: pass ? `Pass · average ${avg.toFixed(1)}` : `Not yet · average ${avg.toFixed(1)}`, sub: pass ? 'Keep the weakest dimension in mind for the next mock.' : 'Your lowest dimensions now appear in Progress → Weakest areas, with links to the lessons that fix them.' }));
      } } }, 'Save score')));
      scoreBox.appendChild(form);
    }
    drawSec();
    return () => stop();
  }
  function renderMockRoute(params, main) { const p = head('Mock interview'); main.appendChild(p); const box = h('div'); p.appendChild(box); return renderMock(box, params.id); }

  // ------------------------------------------------------------------ designs, coding, STAR, certification
  function renderDesigns(params, main, query) {
    const p = head('Designs and coding', 'Full AI system designs with estimates, and coding tasks you should finish and test in 30 minutes while explaining your choices aloud.');
    const designs = IV.designs || [], coding = IV.coding || [];
    p.appendChild(h('h2', null, 'System design exercises'));
    if (!designs.length) p.appendChild(GA.ui.empty('System-design exercises are not in this build yet.', { href: '#/interview', label: 'Practise with the question bank meanwhile' }));
    for (const d of designs) {
      p.appendChild(Object.assign(GA.ui.accordion({ title: `${d.title} (${d.minutes || 45} min)`, open: query && query.d === d.id, render: (el) => {
        if (d.prompt_html) el.appendChild(h('div', { class: 'prose', html: d.prompt_html }));
        if (d.clarify) { el.appendChild(h('h4', null, 'Clarify first')); el.appendChild(h('ul', null, d.clarify.map((c) => h('li', { html: c })))); }
        for (const [k, label] of [['estimates_html', 'Estimates'], ['architecture_html', 'Architecture'], ['deep_dive_html', 'Deep dive'], ['safety_cost_ops_html', 'Safety, cost and operations'], ['rubric_notes_html', 'What interviewers look for']]) if (d[k]) { el.appendChild(h('h4', null, label)); el.appendChild(h('div', { class: 'prose', html: d[k] })); }
        if (d.diagram && GA.renderDiagram) { const slot = h('div', { class: 'ga-diagram' }); el.appendChild(slot); GA.renderDiagram(slot, d.diagram); }
        (d.followups || []).forEach((f, i) => el.appendChild(h('p', null, h('strong', null, `Follow-up ${i + 1}: `), h('span', { html: f.q_html || '' }), h('br'), h('span', { class: 'muted', html: f.a_html || '' }))));
        GA.ui.enhance(el);
      } }), { id: `iv-${d.id}` }));
    }
    p.appendChild(h('h2', null, 'Coding tasks'));
    if (!coding.length) p.appendChild(GA.ui.empty('Coding tasks are not in this build yet.'));
    for (const c of coding) {
      p.appendChild(Object.assign(GA.ui.accordion({ title: `${c.title} (${c.minutes || 30} min)`, open: query && query.c === c.id, render: (el) => {
        const task = { id: c.id, type: 'python', prompt_html: c.prompt_html || '', starter: c.starter || '', tests: c.tests || '', solution: c.solution || '', file: `${String(c.id).replace(/\W+/g, '_')}.py`, reveal_html: c.explain_html || '' };
        el.appendChild(GA.tryit.render({ id: 'coding' }, task));
      } }), { id: `iv-${c.id}` }));
    }
    main.appendChild(p);
  }
  function renderStar(params, main) {
    const p = head('STAR stories', 'Situation, Task, Action, Result: prepare three to five stories tied to your projects, each with a measured result.');
    const star = IV.star || [];
    if (!star.length) p.appendChild(GA.ui.empty('STAR story prompts are not in this build yet; they are tied to the portfolio projects.', { href: '#/projects', label: 'See the projects' }));
    const saved = store.state.widgets.star || {};
    for (const s of star) {
      const ta = h('textarea', { rows: '6', 'aria-label': `Your story: ${strip(s.prompt_html || s.theme_html || s.id)}`, placeholder: 'S: … T: … A: … R: (with a number) …', value: saved[s.id] || '' });
      ta.addEventListener('input', () => store.update((st) => { st.widgets.star = st.widgets.star || {}; st.widgets.star[s.id] = ta.value.slice(0, 4000); }, { silent: true }));
      p.appendChild(GA.ui.card({ title: strip(s.theme_html || s.theme || s.id), sub: s.project ? `Project ${s.project}` : '', body: h('div', null, h('div', { class: 'prose', html: s.prompt_html || '' }), s.hints ? h('ul', { class: 'small muted' }, s.hints.map((x) => h('li', { html: x }))) : null, ta) }));
    }
    main.appendChild(p);
  }
  function renderCert(params, main) {
    const c = IV.cert || {};
    const p = head(c.title || 'Certification (optional)', 'No certification is required for AI-engineer roles. This page maps the course to AWS AIP-C01 for learners who want one.');
    if (!c.domains && !c.practice) { p.appendChild(GA.ui.empty('The AIP-C01 certification mapping is not in this build yet.', { href: '#/interview', label: 'Practise with the question bank meanwhile' })); main.appendChild(p); return; }
    if (c.status_html || c.status) p.appendChild(GA.ui.callout('watch', c.status_html || GA.esc(c.status)));
    if (c.overview_html) p.appendChild(GA.ui.card({ title: 'Overview', body: GA.ui.enhance(h('div', { class: 'prose', html: c.overview_html })) }));
    if (c.domains) p.appendChild(GA.ui.card({ title: 'Domains mapped to lessons', body: h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Domain'), h('th', null, 'Weight'), h('th', null, 'Lessons'), h('th', null, 'AWS services'))),
      h('tbody', null, c.domains.map((d) => h('tr', null, h('td', { html: d.name_html || GA.esc(d.name || '') }), h('td', { class: 'num' }, String(d.weight || '')),
        h('td', null, (d.lessons || []).map((id, i) => [i ? ', ' : '', GA.idx.lesson[id] ? h('a', { href: GA.lessonRoute(GA.idx.lesson[id]) }, GA.idx.lesson[id].num) : id])),
        h('td', { class: 'small' }, (d.aws_services || []).join(', '))))))) }));
    if (c.booking_html) p.appendChild(GA.ui.card({ title: 'Before you book', body: h('div', { class: 'prose', html: c.booking_html }) }));
    if (c.practice) {
      const box = h('div');
      p.appendChild(GA.ui.card({ title: 'Practice questions', sub: 'Practice, not official. Original questions in the style of the exam; two scores of 80% or more before you book.', body: box }));
      GA.quiz.render(box, c.practice, { id: 'aip-practice', mode: 'quiz' });
    }
    main.appendChild(p);
  }

  GA.interview = { renderMock, qCard };
  GA.router.register('/interview', renderBank, { title: 'Interview' });
  GA.router.register('/interview/q/:id', renderQuestion, { title: 'Interview question' });
  GA.router.register('/interview/mock', renderMockList, { title: 'Mock interviews' });
  GA.router.register('/interview/mock/:id', renderMockRoute, { title: 'Mock interview' });
  GA.router.register('/interview/designs', renderDesigns, { title: 'Designs and coding' });
  GA.router.register('/interview/star', renderStar, { title: 'STAR stories' });
  GA.router.register('/interview/certification', renderCert, { title: 'Certification' });
})();
