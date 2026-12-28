/* 30-learn.js — Learn: module list, module page, lesson page (B4 anatomy), lab renderer, GA.learn API. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;
  const lessonSlug = (id) => id.split('-')[1];
  const lessonRoute = (L) => `#/learn/${L.module}/${lessonSlug(L.id)}`;
  GA.lessonRoute = lessonRoute;
  const LABEL_TONE = { Core: 'accent', 'High priority': 'warn', 'Good to know': 'muted' };

  // ------------------------------------------------------------------ helpers
  function section(id, title, ...kids) { return h('section', { class: 'lesson-part', 'aria-labelledby': id }, h('h2', { id }, title), ...kids); }
  function html(s, cls) { const d = h('div', { class: cls || 'prose' }); d.innerHTML = s || ''; return d; }
  function codeBlock(code, lang, file, opts) {
    const box = h('div', { class: 'code' });
    const head = h('div', { class: 'code-head' }, h('span', null, file || (lang === 'console' ? 'terminal' : lang || 'text')));
    const tools = h('span', { class: 'code-tools' });
    if (opts && opts.download && file) tools.appendChild(h('button', { type: 'button', class: 'copy-btn', on: { click: () => GA.ui.downloadText(file, code) } }, 'Download'));
    tools.appendChild(GA.ui.copyButton(() => code));
    head.appendChild(tools);
    const c = h('code', { class: `language-${lang || 'text'}` });
    if (GA.highlight) { try { c.innerHTML = GA.highlight(code, lang || 'text'); } catch (e) { c.textContent = code; } } else c.textContent = code;
    const pre = h('pre', { 'data-enhanced': '1', tabindex: '0' }, c);
    box.append(head, pre);
    return box;
  }
  GA.codeBlock = codeBlock;

  function outputLabel(rec) {
    if (!rec) return '';
    const date = GA.fmt.date(rec.ran);
    if (rec.model || rec.model_id) {
      const params = rec.params ? Object.entries(rec.params).map(([k, v]) => `${k} ${v}`).join(', ') : '';
      return `Recorded run · ${rec.model_id || rec.model}${rec.env && rec.env.ollama ? ` via Ollama ${rec.env.ollama}` : ''}${params ? ` · ${params}` : ''} · ${date}`;
    }
    const env = rec.env || {};
    return `Ran on ${date} · ${env.python ? 'Python ' + env.python + ' · ' : ''}${env.os || 'Linux'} (build sandbox)${rec.seconds != null && rec.deterministic === false ? ` · ${rec.seconds}s` : ''}`;
  }

  function exampleTab(L, tab, el) {
    const file = tab.file || null;
    el.appendChild(codeBlock(tab.code || '', tab.lang, file, { download: true }));
    if (tab.files && tab.files.length) {
      el.appendChild(GA.ui.accordion({ title: `Files used by this example (${tab.files.length})`, render: (b) => tab.files.forEach((f) => b.appendChild(codeBlock(f.content, (f.name.split('.').pop() || 'text'), f.name, { download: true }))) }));
    }
    if (tab.run === 'none') {
      el.appendChild(h('div', { class: 'output illustrative' }, h('div', { class: 'code-head' }, GA.ui.badge('Illustrative (not run)', 'warn')),
        h('p', { class: 'muted small', style: 'padding:8px 14px;margin:0', html: tab.reason_html || 'This snippet could not be executed in the build environment.' })));
      return;
    }
    const rec = D.outputs && D.outputs[`${L.id}--${tab.id}`];
    if (!rec) { el.appendChild(h('div', { class: 'output' }, h('div', { class: 'code-head' }, h('span', null, 'Output')), h('p', { class: 'muted small', style: 'padding:8px 14px;margin:0' }, 'The recorded output for this example is missing from this build.'))); return; }
    const out = h('div', { class: 'output' }, h('div', { class: 'code-head' }, h('span', null, rec.model_id || rec.model ? 'Recorded output' : 'Real output'), h('span', { class: 'muted' }, outputLabel(rec))));
    const pre = h('pre', { tabindex: '0' });
    pre.textContent = (rec.stdout || '').replace(/\s+$/, '') || '(no output)';
    out.appendChild(pre);
    el.appendChild(out);
  }

  function lessonDone(id) { const x = store.state.lessons[id]; return !!(x && x.done); }
  function markLesson(id, done) {
    const L = GA.idx.lesson[id];
    store.update((s) => { if (done) s.lessons[id] = { done: true, at: new Date().toISOString() }; else delete s.lessons[id]; });
    if (done && L && GA.cards && GA.cards.add) GA.cards.add((L.recall && L.recall.cards) || [], 'lesson');
    GA.emit('lesson-done', { id, done });
    if (done) GA.checkCelebrations && GA.checkCelebrations();
  }

  function prevNext(L) {
    const all = D.modules.flatMap((m) => m.lessons || []);
    const i = all.findIndex((x) => x.id === L.id);
    const prev = all[i - 1], next = all[i + 1];
    return h('nav', { class: 'prevnext', 'aria-label': 'Lesson navigation' },
      prev ? h('a', { class: 'btn', href: lessonRoute(prev) }, '‹ ', `${prev.num} ${prev.title}`) : h('span'),
      next ? h('a', { class: 'btn', href: lessonRoute(next) }, `${next.num} ${next.title}`, ' ›') : h('span'));
  }

  function extractTables(htmlStr) {
    const t = document.createElement('template'); t.innerHTML = htmlStr || '';
    return Array.from(t.content.querySelectorAll('.table-wrap'));
  }

  // ------------------------------------------------------------------ lesson page
  function renderLesson(el, lessonId, opts) {
    const L = GA.idx.lesson[lessonId];
    if (!L) { el.appendChild(GA.ui.empty('This lesson is not in this build.')); return; }
    const m = GA.idx.module[L.module];
    const inSession = opts && opts.inSession;
    const rev = !!store.state.settings.revision;
    const wrap = h('article', { class: 'lesson', 'data-lesson': L.id });
    // 1. header
    const doneBtn = h('button', { type: 'button', class: 'btn' + (lessonDone(L.id) ? '' : ' primary'), 'aria-pressed': String(lessonDone(L.id)) });
    const setBtn = () => { const d = lessonDone(L.id); doneBtn.textContent = d ? '✓ Completed' : 'Mark complete'; doneBtn.className = 'btn' + (d ? '' : ' primary'); doneBtn.setAttribute('aria-pressed', String(d)); };
    doneBtn.addEventListener('click', () => { const d = !lessonDone(L.id); markLesson(L.id, d); setBtn(); GA.ui.toast(d ? `Lesson ${L.num} complete. ${(L.recall && L.recall.cards || []).length} flashcards joined your deck.` : 'Marked as not complete.', { tone: d ? 'ok' : undefined }); });
    setBtn();
    if (!inSession) wrap.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/learn' }, 'Learn'), h('span', null, '›'), h('a', { href: `#/learn/${m.id}` }, `M${m.num} ${m.title}`), h('span', null, '›'), h('span', null, L.num)));
    const prereqs = (L.prereqs || []).map((p) => GA.idx.lesson[p]).filter(Boolean);
    wrap.appendChild(h('header', { class: 'lesson-head' },
      h('p', { class: 'eyebrow' }, `Lesson ${L.num} · Module ${m.num}`),
      h(inSession ? 'h2' : 'h1', { class: 'lesson-title', html: L.title_html || GA.esc(L.title) }),
      h('div', { class: 'lesson-meta' }, GA.ui.badge(`${L.minutes} min`, 'muted'), GA.ui.badge(L.label || 'Core', LABEL_TONE[L.label] || 'accent'),
        prereqs.length ? h('span', { class: 'muted small' }, 'Before this: ', prereqs.map((p, i) => [i ? ', ' : '', h('a', { href: lessonRoute(p) }, `${p.num} ${p.title}`)])) : null,
        h('span', { class: 'grow' }), doneBtn)));
    const toc = [];
    const add = (id, t) => toc.push({ id, text: t, level: 2 });
    if (rev) {
      wrap.appendChild(GA.ui.callout('note', '<p>Revision mode is on: only the interview answer, traps, key tables and quick recall are shown. Turn it off with the ⚡ button.</p>'));
      wrap.appendChild(section(`${L.id}-iv`, 'Say this in the interview', html(L.interview.answer_html), followups(L)));
      wrap.appendChild(section(`${L.id}-traps`, 'Traps', mistakesList(L)));
      const tables = extractTables(L.how_html);
      if (tables.length) wrap.appendChild(section(`${L.id}-tables`, 'Key tables', ...tables));
      wrap.appendChild(section(`${L.id}-recall`, 'Quick recall', recallBlock(L)));
      if (m.cheatsheets && m.cheatsheets.length) wrap.appendChild(h('p', null, 'Cheat sheets: ', m.cheatsheets.map((c, i) => [i ? ' · ' : '', h('a', { href: `#/reference/cheatsheet/${c.id}` }, c.title)])));
      el.appendChild(wrap);
      GA.ui.enhance(wrap);
      if (!inSession) wrap.appendChild(prevNext(L));
      return;
    }
    // 2-4
    add(`${L.id}-simple`, 'In simple words');
    wrap.appendChild(section(`${L.id}-simple`, 'In simple words', html(L.simple_html, 'prose simple')));
    add(`${L.id}-analogy`, 'Real-world analogy');
    wrap.appendChild(section(`${L.id}-analogy`, 'Real-world analogy', html(L.analogy.text_html), h('div', { class: 'analogy-limit' }, h('strong', null, 'Where the analogy stops: '), h('span', { html: (L.analogy.limit_html || '').replace(/^<p>|<\/p>$/g, '') }))));
    add(`${L.id}-how`, 'How it works');
    wrap.appendChild(section(`${L.id}-how`, 'How it works', html(L.how_html)));
    for (const t of L.toc || []) if (t.level === 3) toc.push({ id: t.id, text: t.text, level: 3 });
    // 5. worked example
    add(`${L.id}-example`, 'Worked example');
    const ex = h('div');
    ex.appendChild(html(L.example.intro_html));
    const tabs = L.example.tabs || [];
    const tabBox = h('div', { class: 'example-tabs' });
    if (tabs.length > 1) GA.ui.tabs(tabBox, tabs.map((t) => ({ id: t.id, label: t.label, render: (p) => exampleTab(L, t, p) })), { key: `ex:${L.id}` });
    else if (tabs[0]) exampleTab(L, tabs[0], tabBox);
    ex.appendChild(tabBox);
    ex.appendChild(html(L.example.after_html));
    wrap.appendChild(section(`${L.id}-example`, 'Worked example', ex));
    // 6. try it
    add(`${L.id}-tryit`, 'Try it');
    const tbox = h('div', { class: 'tryit-list' });
    for (const t of L.tryit || []) tbox.appendChild(GA.tryit ? GA.tryit.render(L, t) : html(t.prompt_html));
    wrap.appendChild(section(`${L.id}-tryit`, 'Try it', tbox));
    // 7. mistakes
    add(`${L.id}-mistakes`, 'Common mistakes');
    wrap.appendChild(section(`${L.id}-mistakes`, 'Common mistakes', mistakesList(L)));
    // 8. in production
    add(`${L.id}-prod`, 'In production');
    wrap.appendChild(section(`${L.id}-prod`, 'In production', html(L.production_html)));
    // 9. go deeper
    add(`${L.id}-deeper`, 'Go deeper');
    wrap.appendChild(section(`${L.id}-deeper`, 'Go deeper', GA.ui.accordion({ title: 'Detail for follow-up questions (optional)', render: (b) => { b.innerHTML = L.deeper_html; GA.ui.enhance(b); } })));
    // 10. interview
    add(`${L.id}-iv`, 'Say this in the interview');
    wrap.appendChild(section(`${L.id}-iv`, 'Say this in the interview', h('div', { class: 'callout callout-interview', role: 'note' }, h('p', { class: 'callout-title' }, 'About 30–45 seconds, aloud'), html(L.interview.answer_html)), followups(L)));
    // 11. quick recall
    add(`${L.id}-recall`, 'Quick recall');
    wrap.appendChild(section(`${L.id}-recall`, 'Quick recall', recallBlock(L)));
    // 12. references
    add(`${L.id}-refs`, 'Official references');
    wrap.appendChild(section(`${L.id}-refs`, 'Official references', h('ul', { class: 'refs' }, (L.refs || []).map((r) => h('li', null, h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.title), ' ', h('span', { class: 'muted small' }, r.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]))))));
    // quick questions
    add(`${L.id}-quick`, 'Check yourself');
    const qbox = h('div');
    wrap.appendChild(section(`${L.id}-quick`, 'Check yourself: three quick questions', qbox));
    if (GA.quiz && GA.quiz.render) GA.quiz.render(qbox, L.quick || [], { id: `${L.id}-quick`, mode: 'quick' });
    // notes
    add(`${L.id}-notes`, 'Your notes');
    const ta = h('textarea', { id: `${L.id}-notes-box`, rows: '5', placeholder: 'Your own words: what clicked, what to revisit, a question for later. Saved automatically; all notes are in Notes.', value: store.state.notes[L.id] || '' });
    let tmr = null;
    const saved = h('span', { class: 'muted small', 'aria-live': 'polite' });
    ta.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { store.update((s) => { if (ta.value.trim()) s.notes[L.id] = ta.value; else delete s.notes[L.id]; }, { silent: true }); saved.textContent = 'Saved'; setTimeout(() => { saved.textContent = ''; }, 1200); }, 350); });
    wrap.appendChild(section(`${L.id}-notes`, 'Your notes', h('label', { for: ta.id, class: 'visually-hidden' }, 'Your notes for this lesson'), ta, saved));
    const foot = h('div', { class: 'btn-row lesson-foot' }, doneBtn.cloneNode(true));
    foot.firstChild.addEventListener('click', () => { doneBtn.click(); foot.firstChild.textContent = doneBtn.textContent; foot.firstChild.className = doneBtn.className; });
    wrap.appendChild(foot);
    if (!inSession) wrap.appendChild(prevNext(L));
    el.appendChild(wrap);
    GA.ui.enhance(wrap);
    if (!inSession) GA.layout.setToc(toc);
  }

  function followups(L) {
    const box = h('div', { class: 'followups' });
    (L.interview.followups || []).forEach((f, i) => box.appendChild(GA.ui.accordion({ title: h('span', { html: `Follow-up ${i + 1}: ${f.q_html}` }), render: (b) => { b.innerHTML = `<p>${f.a_html}</p>`; } })));
    return box;
  }
  function mistakesList(L) {
    // the cross and tick are SVG, not text, so they show even where the fonts lack ✗ and ✓
    const mark = (icon, cls) => { const s = h('span', { class: cls, 'aria-hidden': 'true' }); s.innerHTML = GA.icon(icon, { size: 16 }); return s; };
    return h('div', { class: 'mistakes' }, (L.mistakes || []).map((x) => h('div', { class: 'mistake' }, h('p', { class: 'm' }, mark('x', 'mk'), h('span', { class: 'visually-hidden' }, 'Mistake: '), h('span', { html: x.mistake_html })),
      h('p', { class: 'f' }, mark('check', 'mk ok'), h('span', { class: 'visually-hidden' }, 'Fix: '), h('span', { html: x.fix_html })))));
  }
  function recallBlock(L) {
    const box = h('div');
    box.appendChild(h('p', { class: 'recall-line' }, h('strong', null, 'Remember: '), h('span', { html: L.recall.line_html })));
    const grid = h('div', { class: 'flip-grid' });
    for (const c of L.recall.cards || []) {
      // named by the visible side plus hidden words, so the visible text is always part of the name
      const hint = h('span', { class: 'visually-hidden' }, ' (press to show the answer)');
      const card = h('button', { type: 'button', class: 'flip', 'aria-pressed': 'false' }, h('span', { class: 'visually-hidden' }, 'Flashcard: '),
        h('span', { class: 'flip-front', html: c.front_html }), h('span', { class: 'flip-back', html: c.back_html }), hint);
      card.addEventListener('click', () => { const f = card.classList.toggle('flipped'); card.setAttribute('aria-pressed', String(f)); hint.textContent = f ? ' (press to show the question)' : ' (press to show the answer)'; });
      grid.appendChild(card);
    }
    box.appendChild(grid);
    box.appendChild(h('p', { class: 'muted small' }, lessonDone(L.id) ? 'These cards are in your review deck.' : 'These cards join your spaced-review deck when you mark the lesson complete.'));
    return box;
  }

  // ------------------------------------------------------------------ lab renderer
  function renderLab(el, labId, opts) {
    const lab = GA.idx.lab[labId];
    if (!lab) { el.appendChild(GA.ui.empty('This lab is not in this build.')); return; }
    const m = GA.idx.module[lab.module];
    const inSession = opts && opts.inSession;
    const wrap = h('article', { class: 'lab' });
    if (!inSession) wrap.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/practice' }, 'Practice'), h('span', null, '›'), h('a', { href: '#/practice/labs' }, 'Labs'), h('span', null, '›'), h('span', null, lab.num || 'Lab')));
    const st = GA.plan.statusOf({ id: lab.id, kind: 'lab' });
    const doneBtn = h('button', { type: 'button', class: 'btn primary', on: { click: async () => {
      if (st && st.status === 'done') return;
      GA.plan.markSession(lab.id, 'done', 0); GA.ui.toast('Lab marked complete.', { tone: 'ok' }); GA.router.resolve();
    } } }, st && st.status === 'done' ? '✓ Lab complete' : 'Mark lab complete');
    wrap.appendChild(h('header', { class: 'lesson-head' }, h('p', { class: 'eyebrow' }, `${lab.num || 'Lab'} · Module ${m.num}${lab.project ? ' · ' + lab.project : ''}`),
      h(inSession ? 'h2' : 'h1', { html: lab.title_html || GA.esc(lab.title) }),
      h('div', { class: 'lesson-meta' }, GA.ui.badge(`${lab.minutes || 60} min`, 'muted'), lab.dir ? h('code', null, lab.dir) : null, h('span', { class: 'grow' }), inSession ? null : doneBtn)));
    const toc = [];
    const part = (id, title, node) => { toc.push({ id: `${lab.id}-${id}`, text: title, level: 2 }); wrap.appendChild(section(`${lab.id}-${id}`, title, node)); };
    part('goal', 'Goal', h('div', null, html(lab.goal_html), h('div', { class: 'callout callout-tip', role: 'note' }, h('p', { class: 'callout-title' }, 'Done when'), html(lab.done_when_html))));
    if (lab.cost_html) part('cost', 'Cost and tokens', html(lab.cost_html));
    const files = D.labfiles && D.labfiles[lab.id];
    if (files && files.length) part('files', 'Starter files', downloadsFor(lab.id, files));
    part('setup', 'Set up', html(lab.setup_html));
    const steps = h('ol', { class: 'lab-steps' });
    (lab.steps || []).forEach((s, i) => steps.appendChild(h('li', null, h('h3', { html: s.title_html }), html(s.body_html))));
    part('steps', 'Steps', steps);
    part('expected', 'Expected output', codeBlock(lab.expected_output || '', 'text', 'expected-output.txt'));
    part('verify', 'Verify', html(lab.verify_html));
    part('trouble', 'If something fails', h('div', { class: 'mistakes' }, (lab.troubleshooting || []).map((t) => h('div', { class: 'mistake' }, h('p', { class: 'm' }, h('span', { class: 'mk', 'aria-hidden': 'true' }, '!'), h('span', { html: t.problem_html })), html(t.fix_html, 'prose f')))));
    part('cleanup', 'Clean up', html(lab.cleanup_html));
    part('reflect', 'Reflection', h('p', { html: lab.reflection_html }));
    if (lab.checklist && lab.checklist.length) part('check', 'Acceptance checklist', GA.ui.checklist(`lab:${lab.id}`, lab.checklist));
    if (!inSession) wrap.appendChild(h('div', { class: 'btn-row' }, doneBtn.cloneNode(true)));
    const last = wrap.lastChild; if (last && last.querySelector && last.querySelector('button')) last.querySelector('button').addEventListener('click', () => doneBtn.click());
    el.appendChild(wrap);
    GA.ui.enhance(wrap);
    if (!inSession) GA.layout.setToc(toc);
  }

  function downloadsFor(id, files) {
    const box = h('div', { class: 'downloads' });
    const total = files.reduce((a, f) => a + (f.text ? f.text.length : 0), 0);
    box.appendChild(h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn primary', on: { click: () => { const blob = GA.zip(files.map((f) => ({ name: f.path, data: f.text != null ? f.text : atob(f.b64 || '') }))); GA.ui.downloadBlob(`${id}.zip`, blob); } } }, GA.iconEl('download', { size: 18 }), `Download all as .zip (${files.length} files, ${(total / 1024).toFixed(0)} KB)`)));
    const list = h('ul', { class: 'file-list' });
    for (const f of files) list.appendChild(h('li', null, h('button', { type: 'button', class: 'linkish', on: { click: () => GA.ui.downloadText(f.path.split('/').pop(), f.text || '') } }, f.path), h('span', { class: 'muted small' }, ` ${(((f.text || '').length) / 1024).toFixed(1)} KB`)));
    box.appendChild(GA.ui.accordion({ title: `Individual files (${files.length})`, render: (b) => b.appendChild(list) }));
    const om = (D.labfiles_omitted || {})[id] || [];
    if (om.length) box.appendChild(h('p', { class: 'small' }, h('strong', null, 'Not in this download (too large): '),
      om.map((f) => `${f.path} (${f.kb >= 1024 ? (f.kb / 1024).toFixed(1) + ' MB' : f.kb + ' KB'})`).join(', '), '. Clone the repository to get them.'));
    box.appendChild(h('p', { class: 'muted small' }, 'The same files are committed under labs/ in the repository, together with the solution and the shared course data in labs/data and labs/shared, which most labs need: clone the repository to run a lab.'));
    return box;
  }

  // ------------------------------------------------------------------ module list and module page
  function renderLearn(params, main) {
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Learn'), h('h1', null, 'Modules'), h('p', { class: 'lead', style: 'margin-bottom:0' }, D.course.tagline))));
    if (!D.modules.length) page.appendChild(GA.ui.empty('No modules in this build.'));
    for (const ph of D.course.phases || []) {
      const mods = (ph.modules || []).map((id) => GA.idx.module[id]).filter(Boolean);
      if (!mods.length) continue;
      page.appendChild(h('h2', null, `Phase ${ph.num} · ${ph.title}`));
      page.appendChild(h('p', { class: 'muted', style: 'margin-top:-.3em' }, ph.focus));
      const grid = h('div', { class: 'grid two' });
      for (const m of mods) {
        const pct = GA.moduleProgress(m);
        grid.appendChild(h('a', { class: 'card module-card', href: `#/learn/${m.id}` },
          h('div', { class: 'card-head' }, h('div', null, h('p', { class: 'eyebrow', style: 'margin:0' }, `Module ${m.num}`), h('h3', { style: 'margin:.1em 0 0' }, m.title)), GA.ui.ring(pct, { size: 46, stroke: 5, label: `Module ${m.num}` })),
          h('p', { class: 'muted small', style: 'margin:.2em 0 .6em' }, m.tagline),
          h('p', { class: 'small', style: 'margin:0' }, `${(m.lessons || []).length} lessons · ${(m.labs || []).length} lab${(m.labs || []).length === 1 ? '' : 's'} · ${m.checkpoint ? 'phase checkpoint' : 'review'}`)));
      }
      page.appendChild(grid);
    }
    main.appendChild(page);
  }

  function renderModule(params, main) {
    const m = GA.idx.module[params.module];
    if (!m) { main.appendChild(h('div', { class: 'page' }, h('h1', null, 'Module not found'), h('a', { class: 'btn', href: '#/learn' }, 'All modules'))); return; }
    const page = h('div', { class: 'page narrow module-page' });
    const ph = GA.phaseOf(m.phase);
    page.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/learn' }, 'Learn'), h('span', null, '›'), h('span', null, `Phase ${ph.num} · ${ph.title}`)));
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, `Module ${m.num}`), h('h1', null, m.title), h('p', { class: 'lead', style: 'margin-bottom:0' }, m.tagline)),
      GA.ui.ring(GA.moduleProgress(m), { size: 70, label: 'Module progress' })));
    const toc = [];
    const sec = (id, title, node) => { toc.push({ id: `${m.id}-${id}`, text: title, level: 2 }); page.appendChild(section(`${m.id}-${id}`, title, node)); };
    if (m.story_html) page.appendChild(h('div', { class: 'callout callout-note story', role: 'note' }, h('p', { class: 'callout-title' }, 'The Pravah story'), html(m.story_html)));
    sec('intro', 'Introduction', html(m.intro_html));
    sec('objectives', 'By the end of this module you can', h('ul', { class: 'objectives' }, (m.objectives || []).map((o) => h('li', { html: o }))));
    const list = h('div');
    for (const L of m.lessons || []) {
      const d = lessonDone(L.id);
      list.appendChild(h('a', { class: ['session-row', 'kind-lesson', d && 'done'], href: lessonRoute(L), style: 'text-decoration:none;color:inherit' },
        h('span', { class: 'n' }, L.num), h('div', null, h('div', { class: 't' }, L.title), h('div', { class: 'm' }, `${L.minutes} min · ${L.label} · ${L.summary || ''}`)), d ? GA.ui.badge('Done', 'ok') : GA.ui.badge('Open', 'muted')));
    }
    for (const lab of m.labs || []) {
      const st = GA.plan.statusOf({ id: lab.id, kind: 'lab' });
      list.appendChild(h('a', { class: ['session-row', 'kind-lab', st && st.status === 'done' && 'done'], href: `#/practice/lab/${lab.id}`, style: 'text-decoration:none;color:inherit' },
        h('span', { class: 'n' }, 'Lab'), h('div', null, h('div', { class: 't' }, lab.title), h('div', { class: 'm' }, `${lab.minutes || 60} min${lab.project ? ' · builds ' + lab.project : ''}`)), st && st.status === 'done' ? GA.ui.badge('Done', 'ok') : GA.ui.badge('Lab', 'info')));
    }
    const close = m.checkpoint || m.review;
    if (close) {
      const st = GA.plan.statusOf({ id: close.id, kind: m.checkpoint ? 'checkpoint' : 'review' });
      list.appendChild(h('a', { class: ['session-row', m.checkpoint ? 'kind-checkpoint' : 'kind-review', st && st.status === 'done' && 'done'], href: `#/session/${close.id}`, style: 'text-decoration:none;color:inherit' },
        h('span', { class: 'n' }, m.checkpoint ? 'CP' : 'Rev'), h('div', null, h('div', { class: 't' }, close.title || (m.checkpoint ? 'Checkpoint' : 'Review')), h('div', { class: 'm' }, m.checkpoint ? 'Mixed test plus a 45-minute practical' : 'Mixed quiz, due flashcards, weakest topic and a 10-minute spoken answer')),
        st && st.status === 'done' ? GA.ui.badge('Done', 'ok') : GA.ui.badge(m.checkpoint ? 'Checkpoint' : 'Review', 'warn')));
    }
    sec('sessions', 'Lessons, labs and the closing session', list);
    sec('quiz', 'Module quiz', h('div', null, h('p', null, `${(m.quiz || []).length} questions mixing single and multiple answers, ordering, matching and short typed answers. Every option is explained.`),
      h('div', { class: 'btn-row' }, h('a', { class: 'btn primary', href: `#/practice/quiz/${m.id}` }, 'Take the module quiz'),
        h('button', { type: 'button', class: 'btn', on: { click: () => placement(m) } }, 'I already know this: test me'))));
    sec('summary', 'One-screen summary', html(m.summary_html));
    if (m.cheatsheets && m.cheatsheets.length) sec('cheats', 'Cheat sheets', h('ul', null, m.cheatsheets.map((c) => h('li', null, h('a', { href: `#/reference/cheatsheet/${c.id}` }, c.title)))));
    if (m.refs && m.refs.length) sec('refs', 'References', h('ul', { class: 'refs' }, m.refs.map((r) => h('li', null, h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.title)))));
    main.appendChild(page);
    GA.ui.enhance(page);
    GA.layout.setToc(toc);
  }

  function placement(m) {
    if (!GA.quiz) return;
    GA.ui.dialog({
      title: `Placement check: Module ${m.num}`,
      className: 'wide',
      body: (el, close) => {
        el.appendChild(h('p', null, 'Score 80% or more and every lesson in this module is marked complete (its flashcards join your deck). Labs stay open: do them anyway.'));
        const box = h('div');
        el.appendChild(box);
        GA.quiz.render(box, m.quiz || [], { id: `${m.id}-placement`, mode: 'quiz', onDone: (r) => {
          if (r.total && r.score / r.total >= 0.8) {
            for (const L of m.lessons || []) if (!lessonDone(L.id)) markLesson(L.id, true);
            GA.ui.toast(`Placement passed (${r.score}/${r.total}). Module ${m.num} lessons marked complete.`, { tone: 'ok' });
          } else GA.ui.toast(`Score ${r.score}/${r.total}: below 80%, so the module stays in your plan.`);
        } });
      },
      actions: [{ label: 'Close', value: null }],
    }).then(() => GA.router.resolve());
  }

  function renderLessonRoute(params, main) {
    const id = `${params.module}-${params.lesson}`;
    const page = h('div', { class: 'page narrow' });
    main.appendChild(page);
    renderLesson(page, id, {});
  }

  GA.learn = { renderLesson, renderLab, lessonDone, markLesson, downloadsFor, codeBlock, lessonRoute };
  GA.router.register('/learn', renderLearn, { title: 'Learn' });
  GA.router.register('/learn/:module', renderModule, { title: (p) => (GA.idx.module[p.module] || {}).title || 'Module' });
  GA.router.register('/learn/:module/:lesson', renderLessonRoute, { title: (p) => { const L = GA.idx.lesson[`${p.module}-${p.lesson}`]; return L ? `${L.num} ${L.title}` : 'Lesson'; } });
})();
