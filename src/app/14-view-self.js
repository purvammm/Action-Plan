/* Self-Concept: workbook, belief reframing tool and affirmation builder. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = AOB.views;
  const st = () => S.state;

  /* ----- Workbook ----- */
  function sectionBlock(sec) {
    const entries = (st().selfConcept[sec.id] || []).slice().reverse();
    const draft = sec.prompts.map(() => '');
    const form = h('div', { class: 'stack-sm' }, sec.prompts.map((p, i) => UI.field(p, (() => { const ta = h('textarea', { rows: 2 }); ta.addEventListener('input', () => { draft[i] = ta.value; }); return ta; })())));
    const save = h('button', { class: 'btn primary small', onclick: () => {
      if (!draft.some((x) => x.trim())) { UI.toast('Write at least one answer first.'); return; }
      S.update((s) => { (s.selfConcept[sec.id] = s.selfConcept[sec.id] || []).push({ id: U.uid(), date: U.todayKey(), day: P.today().day, answers: draft.slice(), archived: false }); });
      UI.toast('Entry saved.'); AOB.app.render();
    } }, 'Save entry');
    const list = entries.filter((e) => !e.archived);
    const archived = entries.filter((e) => e.archived);
    const entryView = (e) => h('div', { class: 'card soft flat', style: { marginTop: '8px' } },
      h('div', { class: 'row between' }, h('b', null, U.fmtDate(e.date) + (e.day ? ' · Day ' + e.day : '')),
        h('div', { class: 'row' },
          h('button', { class: 'btn small ghost', onclick: () => editEntry(sec, e.id) }, UI.icon('edit'), 'Edit'),
          h('button', { class: 'btn small ghost', onclick: () => { S.update((s) => { const x = s.selfConcept[sec.id].find((y) => y.id === e.id); x.archived = !x.archived; }); AOB.app.render(); } }, UI.icon('archive'), e.archived ? 'Restore' : 'Archive'))),
      h('dl', null, sec.prompts.map((p, i) => e.answers[i] ? [h('dt', { class: 'small muted', style: { marginTop: '6px' } }, p), h('dd', { style: { margin: 0, whiteSpace: 'pre-wrap' } }, e.answers[i])] : null)));
    const compare = list.length >= 2 ? UI.disc('Compare first and latest entry', h('div', { class: 'grid two' }, h('div', null, h('div', { class: 'eyebrow' }, 'First'), entryView(list[list.length - 1])), h('div', null, h('div', { class: 'eyebrow' }, 'Latest'), entryView(list[0]))), { id: 'cmp-' + sec.id }) : null;
    return UI.disc(h('span', { class: 'grow' }, sec.title, h('span', { class: 'small muted', style: { display: 'block', fontWeight: 400 } }, sec.intro + (list.length ? ' · ' + U.plural(list.length, 'entry', 'entries') : ''))),
      h('div', null, form, h('div', { class: 'btn-row' }, save), compare, list.length ? h('h4', { style: { marginTop: '14px' } }, 'Previous entries') : null, list.map(entryView), archived.length ? UI.disc('Archived (' + archived.length + ')', h('div', null, archived.map(entryView)), { id: 'arc-' + sec.id }) : null),
      { id: 'sc-' + sec.id });
  }
  function editEntry(sec, id) {
    const e = (st().selfConcept[sec.id] || []).find((x) => x.id === id);
    if (!e) return;
    const vals = e.answers.slice();
    const body = h('div', null, sec.prompts.map((p, i) => UI.field(p, (() => { const ta = h('textarea', { rows: 3 }); ta.value = vals[i] || ''; ta.addEventListener('input', () => { vals[i] = ta.value; }); return ta; })())),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => { S.update((s) => { const x = s.selfConcept[sec.id].find((y) => y.id === id); x.answers = vals; }); m.close(); AOB.app.render(); UI.toast('Entry updated.'); } }, 'Save changes'),
        h('button', { class: 'btn danger', onclick: async () => { if (await UI.confirm('Delete this entry?', 'This cannot be undone. Archive keeps it instead.', 'Delete', { danger: true })) { S.update((s) => { s.selfConcept[sec.id] = s.selfConcept[sec.id].filter((y) => y.id !== id); }); m.close(); AOB.app.render(); } } }, 'Delete')));
    const m = UI.modal(sec.title + ' · ' + U.fmtDate(e.date), body);
  }
  function workbook() {
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Self-Concept', 'How you see yourself shapes what feels natural. Work through these sections at your own pace; each saves dated entries you can revisit.'));
    out.append(h('div', { class: 'btn-row', style: { marginTop: 0 } }, UI.linkBtn('Belief reframing tool', '#/self/beliefs', 'primary', 'edit'), UI.linkBtn('Affirmation builder', '#/self/affirmations', '', 'heart')));
    out.append(h('section', { class: 'card soft flat' }, h('p', { class: 'small', style: { margin: 0 } }, 'Self-concept changes through repeated evidence: kinder inner speech, believable statements, imagination and especially action. You don\u2019t need to finish every section. Days 8–14 guide you through the most important ones.')));
    D.selfConceptSections.forEach((sec) => out.append(sectionBlock(sec)));
    return out;
  }

  /* ----- Belief reframing ----- */
  const BFIELDS = [
    ['current', 'Current belief', 'e.g. “I am stuck in my career.”'],
    ['support', 'Evidence that seems to support it', 'e.g. “I have not yet received the opportunity I want.”'],
    ['challenge', 'Evidence that challenges it', 'e.g. “I am employed, developing skills and capable of applying for new opportunities.”'],
    ['balanced', 'Balanced replacement belief', 'e.g. “My current situation can change through learning, persistence and better opportunities.”'],
    ['identity', 'Identity-based statement', 'e.g. “I am becoming someone who actively creates opportunities.”'],
    ['action', 'Practical supporting action', 'e.g. “Complete one focused interview preparation session today.”']
  ];
  function beliefs(params) {
    const id = params[1];
    if (id) return beliefEditor(id);
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Self-Concept', '#/self', 'small ghost', 'back')));
    out.append(UI.pageHead('Belief reframing tool', 'Test a belief against evidence and build a balanced, believable replacement, then one action that supports it.'));
    out.append(h('div', { class: 'btn-row', style: { marginTop: 0 } }, h('button', { class: 'btn primary', onclick: () => { const b = { id: U.uid(), status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; S.update((s) => s.beliefs.push(b)); location.hash = '#/self/beliefs/' + b.id; } }, UI.icon('plus'), 'New belief'),
      h('button', { class: 'btn', onclick: () => { const b = { id: U.uid(), status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), current: 'I am stuck in my career.', support: 'I have not yet received the opportunity I want.', challenge: 'I am employed, developing skills and capable of applying for new opportunities.', balanced: 'My current situation can change through learning, persistence and better opportunities.', identity: 'I am becoming someone who actively creates opportunities.', action: 'Complete one focused interview preparation session today.', before: 80, after: 45 }; S.update((s) => s.beliefs.push(b)); location.hash = '#/self/beliefs/' + b.id; } }, 'Start from the worked example')));
    const act = st().beliefs.filter((b) => b.status !== 'archived'), arc = st().beliefs.filter((b) => b.status === 'archived');
    if (!act.length) out.append(UI.empty('No beliefs yet. Start with the one you found on Day 5.'));
    const card = (b) => h('a', { class: 'list-item', href: '#/self/beliefs/' + b.id }, UI.icon('edit'), h('span', { class: 'grow' }, h('b', null, b.current || 'Untitled belief'), h('span', { class: 'small muted', style: { display: 'block' } }, (b.balanced ? '→ ' + b.balanced : 'Not reframed yet') + (typeof b.before === 'number' ? ' · believability ' + b.before + '% → ' + (typeof b.after === 'number' ? b.after + '%' : '…') : ''))));
    out.append(h('div', { class: 'list' }, act.map(card)));
    if (arc.length) out.append(UI.disc('Archived (' + arc.length + ')', h('div', { class: 'list' }, arc.map(card)), { id: 'bel-arc' }));
    return out;
  }
  function beliefEditor(id) {
    const b = st().beliefs.find((x) => x.id === id);
    if (!b) return h('div', null, UI.pageHead('Belief not found'), UI.linkBtn('Back', '#/self/beliefs', ''));
    const save = (k, v) => S.update((s) => { const x = s.beliefs.find((y) => y.id === id); x[k] = v; x.updatedAt = new Date().toISOString(); });
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('All beliefs', '#/self/beliefs', 'small ghost', 'back')));
    out.append(UI.pageHead('Reframe a belief', 'Be honest. A balanced belief should be something you can actually accept, not a forced opposite.'));
    const slider = (k, label) => { const r = h('input', { type: 'range', min: 0, max: 100, step: 5, value: typeof b[k] === 'number' ? b[k] : 50, 'aria-label': label }); const out2 = h('span', { class: 'pill' }, (typeof b[k] === 'number' ? b[k] : 50) + '%'); r.addEventListener('input', () => { out2.textContent = r.value + '%'; save(k, Number(r.value)); }); return h('div', { class: 'field' }, h('span', { class: 'field-label' }, label), h('div', { class: 'row nowrap' }, r, out2)); };
    out.append(h('section', { class: 'card' },
      UI.field(BFIELDS[0][1], UI.textarea(b.current, (v) => save('current', v), { rows: 2, placeholder: BFIELDS[0][2] })),
      slider('before', 'How strongly do I believe it now?'),
      BFIELDS.slice(1).map(([k, l, ph]) => UI.field(l, UI.textarea(b[k], (v) => save(k, v), { rows: 2, placeholder: ph }))),
      slider('after', 'After reframing, how strongly do I believe the original belief?')));
    out.append(h('div', { class: 'btn-row' }, UI.linkBtn('Done', '#/self/beliefs', 'primary'),
      h('button', { class: 'btn', onclick: () => { S.update((s) => { const x = s.beliefs.find((y) => y.id === id); x.status = x.status === 'archived' ? 'active' : 'archived'; }); UI.toast(b.status === 'archived' ? 'Restored.' : 'Archived.'); location.hash = '#/self/beliefs'; } }, UI.icon('archive'), b.status === 'archived' ? 'Restore' : 'Archive'),
      h('button', { class: 'btn', onclick: () => { if (!b.identity) { UI.toast('Write an identity-based statement first.'); return; } const prim = P.primary(); if (!prim) { UI.toast('Create a primary desire first.'); return; } S.update((s) => { s.desires.find((d) => d.id === prim.id).fields.affirmation = s.beliefs.find((y) => y.id === id).identity; }); UI.toast('Set as your affirmation for ' + (prim.title || 'your primary desire') + '.'); } }, 'Use identity statement as my affirmation'),
      h('button', { class: 'btn danger', onclick: async () => { if (await UI.confirm('Delete this belief?', 'This cannot be undone.', 'Delete', { danger: true })) { S.update((s) => { s.beliefs = s.beliefs.filter((y) => y.id !== id); }); location.hash = '#/self/beliefs'; } } }, UI.icon('trash'), 'Delete')));
    return out;
  }

  /* ----- Affirmation builder ----- */
  function affirmations() {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Self-Concept', '#/self', 'small ghost', 'back')));
    out.append(UI.pageHead('Affirmation builder', 'Build a ladder from where you are to where you are going, and stand on a rung you can believe today.'));
    out.append(UI.disc('Why believable affirmations work better', h('div', null,
      h('p', null, 'In experiments, people with low self-esteem who repeated “I\u2019m a lovable person” felt worse than people who didn\u2019t (Wood et al., 2009). When a statement clashes with what you believe, the mind argues back. Neville Goddard also warned against loud, vain repetition.'),
      h('ul', null, h('li', null, 'Use bridge words: “I am learning to …”, “I am becoming …”, “It is possible for me to …”, “I am open to …”.'), h('li', null, 'Make it about identity and behaviour, not only outcomes.'), h('li', null, 'Attach evidence and an action that proves it a little today.'), h('li', null, 'Values work too: “I care about growing, and I\u2019m willing to work for it.”'), h('li', null, 'Rate believability. Use the highest rung you rate 6 or more.'), h('li', null, 'Say it once or twice, calmly. Repetition at fixed times beats hundreds of repetitions.'))), { id: 'aff-why', open: true, icon: 'info' }));
    const prim = P.primary();
    const draft = { belief: '', identity: (prim && prim.fields.identity) || '', outcome: (prim && (prim.title || prim.fields.what)) || '' };
    const ladder = h('div', { class: 'stack-sm' });
    const makeRungs = () => {
      const idt = (draft.identity || 'someone who backs myself').replace(/^i am (becoming )?/i, '').replace(/^someone/i, 'someone');
      return [
        { level: 'Starting point', text: draft.belief || 'My current belief' },
        { level: 'Neutral', text: 'I am where I am, and I can move from here.' },
        { level: 'Bridge', text: 'I am learning to ' + (idt.startsWith('someone who ') ? idt.slice(12) : 'trust myself and take the next step') + '.' },
        { level: 'Identity', text: 'I am becoming ' + (idt.startsWith('someone') ? idt : 'someone who ' + idt) + '.' },
        { level: 'Fulfilled', text: draft.outcome ? 'I am living ' + draft.outcome.replace(/^(a|an|the) /i, (m) => m.toLowerCase()) + ', and it feels natural.' : 'It is done, and it feels natural.' }
      ].map((r) => Object.assign(r, { rating: 5 }));
    };
    let rungs = makeRungs();
    const drawLadder = () => {
      U.replace(ladder, ...rungs.map((r, i) => {
        const inp = h('input', { type: 'text', value: r.text, 'aria-label': r.level + ' statement' });
        inp.addEventListener('input', () => { r.text = inp.value; });
        const rng = h('input', { type: 'range', min: 0, max: 10, value: r.rating, 'aria-label': 'Believability of ' + r.level });
        const lab = h('span', { class: 'pill' }, r.rating + '/10');
        rng.addEventListener('input', () => { r.rating = Number(rng.value); lab.textContent = r.rating + '/10'; });
        return h('div', { class: 'card flat' + (i === 0 ? ' soft' : '') }, h('div', { class: 'eyebrow' }, 'Rung ' + (i + 1) + ' · ' + r.level), inp, i ? h('div', { class: 'row nowrap', style: { marginTop: '6px' } }, h('span', { class: 'small muted' }, 'Believable?'), rng, lab) : null,
          i ? h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: () => saveAff(r.text, r.rating) }, 'Use this one')) : null);
      }));
    };
    const saveAff = (text, rating) => {
      if (!text.trim()) return;
      S.update((s) => { s.affirmations.push({ id: U.uid(), text: text.trim(), rating, desireId: prim ? prim.id : null, createdAt: new Date().toISOString(), status: 'active' }); if (prim) s.desires.find((d) => d.id === prim.id).fields.affirmation = text.trim(); });
      UI.toast(prim ? 'Saved and set as your affirmation for your primary desire.' : 'Saved. Create a primary desire to use it in your daily practice.');
      AOB.app.render();
    };
    const beliefSel = h('select', { 'aria-label': 'Choose a saved belief' }, h('option', { value: '' }, 'Choose a saved belief (optional)'), st().beliefs.filter((b) => b.current).map((b) => h('option', { value: b.id }, b.current)));
    beliefSel.addEventListener('change', () => { const b = st().beliefs.find((x) => x.id === beliefSel.value); if (b) { draft.belief = b.current; beliefInp.value = b.current; } });
    const beliefInp = h('input', { type: 'text', placeholder: 'e.g. I\u2019m always behind other people' }); beliefInp.addEventListener('input', () => { draft.belief = beliefInp.value; });
    const idInp = h('input', { type: 'text', value: draft.identity, placeholder: 'e.g. someone who prepares calmly and backs himself' }); idInp.addEventListener('input', () => { draft.identity = idInp.value; });
    const outInp = h('input', { type: 'text', value: draft.outcome, placeholder: 'e.g. a senior backend role' }); outInp.addEventListener('input', () => { draft.outcome = outInp.value; });
    out.append(h('section', { class: 'card' }, h('h3', null, '1. Where you are and where you\u2019re going'),
      st().beliefs.length ? UI.field('Start from a saved belief', beliefSel) : null,
      UI.field('Current belief (bottom rung)', beliefInp), UI.field('The person you are becoming', idInp), UI.field('Your desire (top rung)', outInp),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary small', onclick: () => { rungs = makeRungs(); drawLadder(); } }, 'Build my ladder'))));
    drawLadder();
    out.append(h('section', { class: 'card' }, h('h3', null, '2. Rate and choose'), h('p', { class: 'small muted' }, 'Edit any rung. Choose the highest rung you rate about 6 or more.'), ladder));
    const saved = st().affirmations.filter((a) => a.status !== 'archived').slice().reverse();
    out.append(h('section', { class: 'card soft' }, h('h3', null, 'Saved affirmations'), saved.length ? h('div', { class: 'list' }, saved.map((a) => h('div', { class: 'list-item' }, UI.icon('heart'), h('span', { class: 'grow' }, h('span', { class: 'serif' }, a.text), h('span', { class: 'small muted', style: { display: 'block' } }, 'Believability ' + a.rating + '/10 · ' + U.fmtDate(U.toKey(new Date(a.createdAt))))),
      h('button', { class: 'btn small ghost', onclick: () => { const p = P.primary(); if (!p) { UI.toast('Create a primary desire first.'); return; } S.update((s) => { s.desires.find((d) => d.id === p.id).fields.affirmation = a.text; }); UI.toast('Now your daily affirmation.'); } }, 'Use'),
      h('button', { class: 'btn small ghost', 'aria-label': 'Archive affirmation', onclick: () => { S.update((s) => { s.affirmations.find((x) => x.id === a.id).status = 'archived'; }); AOB.app.render(); } }, UI.icon('archive'))))) : h('p', { class: 'small muted', style: { margin: 0 } }, 'Nothing saved yet.')));
    out.append(h('section', { class: 'card tint' }, h('div', { class: 'eyebrow' }, 'Your current daily affirmation'), h('p', { class: 'serif', style: { fontSize: '1.1rem', margin: 0 } }, P.t('{{affirmation}}'))));
    return out;
  }

  V.self = function (params) {
    if (params[0] === 'beliefs') return beliefs(params);
    if (params[0] === 'affirmations') return affirmations();
    return workbook();
  };
})();
