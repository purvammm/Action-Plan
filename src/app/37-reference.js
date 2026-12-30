/* 37-reference.js — Reference: cheat sheets, glossary, commands, model matrix, What changed in 2026, prompts, checklists. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data;
  const R = D.reference || {};
  const sheets = () => D.modules.flatMap((m) => (m.cheatsheets || []).map((c) => Object.assign({ moduleNum: m.num, moduleTitle: m.title }, c)));
  const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  // Tile titles follow the page's h1, so they are h2 elements (axe heading-order) drawn at the h3 size of styles.css.
  const TILE_TITLE = 'font-size:1.17rem;';

  function page(title, crumb, lead) {
    const p = h('div', { class: 'page' });
    p.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/reference' }, 'Reference'), crumb ? [h('span', null, '›'), h('span', null, crumb)] : null));
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('h1', null, title), lead ? h('p', { class: 'lead', style: 'margin-bottom:0' }, lead) : null),
      h('button', { type: 'button', class: 'btn no-print', on: { click: () => window.print() } }, GA.iconEl('print', { size: 18 }), 'Print')));
    return p;
  }

  function renderHub(params, main) {
    const p = h('div', { class: 'page' });
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Reference'), h('h1', null, 'Reference'), h('p', { class: 'lead', style: 'margin-bottom:0' }, 'Printable cheat sheets, the glossary, commands, the dated model matrix and the checklists.'))));
    const tiles = [
      ['reference', 'Cheat sheets', `${sheets().length} printable sheets`, '#/reference/cheatsheets'],
      ['learn', 'Glossary', (R.glossary || []).length ? `${R.glossary.length} terms, searchable by US spelling too` : 'Not in this build yet', '#/reference/glossary'],
      ['list', 'Commands and APIs', (R.commands || []).length ? `${R.commands.reduce((a, g) => a + (g.items || []).length, 0)} commands` : 'Not in this build yet', '#/reference/commands'],
      ['chart', 'Model matrix', `${((D.matrix && D.matrix.models) || []).length} models · checked ${GA.fmt.date((D.matrix && D.matrix.checked) || '')}`, '#/reference/matrix'],
      ['calendar', 'What changed in 2026', `${((D.changed && D.changed.entries) || []).length} changes`, '#/reference/changed'],
      ['notes', 'Prompt library', `${(D.prompts || []).length} versioned prompts`, '#/reference/prompts'],
      ['check', 'Checklists', (R.checklists || []).length ? 'Design review and launch' : 'Not in this build yet', '#/reference/checklists'],
    ];
    p.appendChild(h('div', { class: 'grid three' }, tiles.map(([ic, t, sub, href]) => h('a', { class: 'card hub-tile', href }, GA.iconEl(ic, { size: 26 }), h('h2', { style: TILE_TITLE + 'margin:.4em 0 .1em' }, t), h('p', { class: 'muted small', style: 'margin:0' }, sub)))));
    main.appendChild(p);
  }

  function renderSheets(params, main) {
    const p = page('Cheat sheets', 'Cheat sheets', 'One per topic, written to be printed. Open one, then print it, or print them all from here.');
    const all = sheets();
    if (!all.length) p.appendChild(GA.ui.empty('No cheat sheets in this build.'));
    p.appendChild(h('div', { class: 'grid two no-print' }, all.map((c) => h('a', { class: 'card hub-tile', href: `#/reference/cheatsheet/${c.id}` }, h('p', { class: 'eyebrow', style: 'margin:0' }, `Module ${c.moduleNum}`), h('h2', { style: TILE_TITLE + 'margin:.2em 0 0' }, c.title)))));
    const printAll = h('div', { class: 'print-only' });
    for (const c of all) { printAll.appendChild(h('section', { class: 'print-break' }, h('h2', null, c.title), h('div', { class: 'prose', html: c.body_html }))); }
    p.appendChild(printAll);
    main.appendChild(p);
    GA.ui.enhance(printAll);
  }
  function renderSheet(params, main) {
    const c = sheets().find((x) => x.id === params.id);
    const p = page(c ? c.title : 'Cheat sheet', 'Cheat sheet', c ? `Module ${c.moduleNum}: ${c.moduleTitle}` : '');
    main.appendChild(p);
    if (!c) { p.appendChild(GA.ui.empty('Cheat sheet not found.')); return; }
    p.appendChild(GA.ui.enhance(h('div', { class: 'card prose cheatsheet', html: c.body_html })));
  }

  function renderGlossary(params, main, query) {
    const p = page('Glossary', 'Glossary', 'British spelling in definitions; US spellings and abbreviations are search aliases.');
    const terms = R.glossary || [];
    const q = h('input', { type: 'search', placeholder: 'Search terms (for example: tokenizer, KV cache, RRF)', 'aria-label': 'Search the glossary', value: (query && query.term) || '' });
    const list = h('div', { class: 'glossary' });
    p.append(q, list);
    const draw = () => {
      const t = GA.match.norm(q.value);
      list.innerHTML = '';
      const shown = terms.filter((x) => !t || GA.match.norm(x.term).includes(t) || (x.aliases || []).some((a) => GA.match.norm(a).includes(t)) || GA.match.norm(strip(x.def_html)).includes(t));
      if (!shown.length) { list.appendChild(h('p', { class: 'muted' }, terms.length ? 'No terms match.' : 'The glossary is not in this build.')); return; }
      // one <dl> per letter: a <dl> may hold only dt and dd groups, so the letter headings sit between the lists
      let letter = '', dl = null;
      for (const x of shown) {
        const L = (x.term || '?')[0].toUpperCase();
        if (L !== letter && !t) { letter = L; list.appendChild(h('div', { class: 'gl-letter', 'aria-hidden': 'true' }, letter)); dl = null; }
        if (!dl) { dl = h('dl'); list.appendChild(dl); }
        const lesson = x.lesson && GA.idx.lesson[x.lesson];
        dl.appendChild(h('dt', { id: `term-${GA.match.norm(x.term).replace(/\W+/g, '-')}` }, x.term, (x.aliases || []).length ? h('span', { class: 'muted small' }, ` (${x.aliases.join(', ')})`) : null));
        dl.appendChild(h('dd', null, h('span', { html: x.def_html || '' }), lesson ? h('a', { class: 'small', href: GA.lessonRoute(lesson) }, ` Lesson ${lesson.num} ›`) : null));
      }
    };
    q.addEventListener('input', draw);
    draw();
    main.appendChild(p);
  }

  function renderCommands(params, main, query) {
    const p = page('Commands and APIs', 'Commands', 'Exact, copyable commands for the tools used in the labs. Windows learners run them inside WSL 2 unless marked PowerShell.');
    const groups = R.commands || [];
    if (!groups.length) p.appendChild(GA.ui.empty('The command reference is not in this build.'));
    for (const g of groups) {
      const sec = h('section', { id: `cmd-${g.id}` }, h('h2', null, g.title || g.id));
      for (const it of g.items || []) {
        sec.appendChild(h('div', { class: 'cmd-row' }, GA.learn.codeBlock(it.cmd || '', it.lang || 'bash', it.os && it.os !== 'all' ? it.os : null), h('p', { class: 'small muted', html: it.what_html || GA.esc(it.what || '') })));
      }
      p.appendChild(sec);
    }
    main.appendChild(p);
    if (query && query.g) { const el = document.getElementById(`cmd-${query.g}`); if (el) requestAnimationFrame(() => el.scrollIntoView()); }   // after the router's scroll to the top
  }

  function priceCell(v) { return v == null ? '—' : Number(v) === 0 ? 'free' : `$${Number(v).toFixed(v < 0.1 ? 3 : 2)}`; }
  function renderMatrix(params, main, query) {
    const M = D.matrix || { models: [] };
    const p = page('Model matrix', 'Model matrix', `The only place model IDs, prices and context windows live. Checked ${GA.fmt.date(M.checked)}. Prices are USD per 1 million tokens; check the provider page before you spend money.`);
    // Eight columns so that prices stay in view on a laptop: key under the model, tier under the provider,
    // deprecation under the features, status and source under the check date.
    const tone = (s) => (s === 'verified' ? 'ok' : s === 'secondary' ? 'warn' : 'info');
    const rows = (M.models || []).map((m) => h('tr', { id: `model-${m.key}`, class: query && query.key === m.key ? 'hl' : '' },
      h('td', { class: 'model', 'data-label': 'Model' }, h('strong', null, m.name || ''), h('br'), h('code', { class: 'small' }, m.id || ''), h('div', { class: 'muted small' }, 'key ', h('code', null, m.key))),
      h('td', { 'data-label': 'Provider' }, m.provider || '', m.tier ? h('div', { class: 'muted small' }, m.tier) : null),
      h('td', { class: 'num', 'data-label': 'Context' }, m.context ? Number(m.context).toLocaleString('en-IN') : '—'),
      h('td', { class: 'num', 'data-label': 'Input' }, priceCell(m.price && m.price.input)),
      h('td', { class: 'num', 'data-label': 'Cached input' }, priceCell(m.price && m.price.cached_input)),
      h('td', { class: 'num', 'data-label': 'Output' }, priceCell(m.price && m.price.output)),
      h('td', { class: 'small feat', 'data-label': 'Features' }, [m.structured_outputs, m.caching, m.batch && m.batch !== 'no' ? `batch: ${m.batch}` : ''].filter((x) => x && x !== 'n/a').join(' · ') || '—',
        m.deprecation ? h('div', { style: 'color:var(--warn);font-weight:600' }, `Deprecation: ${m.deprecation}`) : null),
      h('td', { class: 'small', 'data-label': 'Checked' }, h('span', { class: 'nowrap' }, m.checked || ''), ' ', GA.ui.badge(m.status || '', tone(m.status)),
        m.source ? h('a', { href: m.source, target: '_blank', rel: 'noopener noreferrer', style: 'display:block' }, 'source') : null)));
    const cols = ['Model and ID', 'Provider and tier', 'Context', 'Input', 'Cached input', 'Output', 'Features', 'Checked'];
    p.appendChild(h('div', { class: 'table-wrap' }, h('table', { class: 'matrix stack-sm' }, h('thead', null, h('tr', null, cols.map((t, i) => h('th', { class: i >= 2 && i <= 5 ? 'num' : null }, t)))), h('tbody', null, rows))));
    if (M.notes) p.appendChild(h('p', { class: 'muted small' }, strip(M.notes)));
    p.appendChild(h('p', { class: 'muted small' }, 'Status: verified = official pricing or model page; secondary = secondary source, check before relying on it; sandbox = run in the build environment.'));
    main.appendChild(p);
    if (query && query.key) { const el = document.getElementById(`model-${query.key}`); if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'center' })); }
  }

  function renderChanged(params, main, query) {
    const C = D.changed || { entries: [] };
    const p = page('What changed in 2026', 'What changed', C.intro_html ? '' : 'Retirements, shutdowns and new standards that change how you build in 2026. Lessons link here instead of naming retired services.');
    if (C.intro_html) p.appendChild(h('div', { class: 'prose', html: C.intro_html }));
    const entries = (C.entries || []).slice().sort((a, b) => (String(a.date) < String(b.date) ? 1 : -1));
    if (!entries.length) p.appendChild(GA.ui.empty('No entries in this build.'));
    for (const e of entries) p.appendChild(h('div', { class: ['card', 'tight', query && query.id === e.id && 'hl'], id: `chg-${e.id}` },
      h('div', { class: 'card-head' }, h('div', null, h('p', { class: 'eyebrow', style: 'margin:0' }, `${e.provider || ''} · ${GA.fmt.date(e.date)}`), h('h2', { style: 'margin:.1em 0 0' }, e.title)), GA.ui.badge(e.status || '', e.status === 'verified' ? 'ok' : 'warn')),
      h('div', { class: 'prose', html: e.summary_html || '' }), e.replacement ? h('p', { class: 'small' }, h('strong', null, 'Use instead: '), e.replacement) : null,
      e.source ? h('p', { class: 'small muted' }, h('a', { href: e.source, target: '_blank', rel: 'noopener noreferrer' }, 'Source'), ` · checked ${e.checked || ''}`) : null));
    main.appendChild(p);
    if (query && query.id) { const el = document.getElementById(`chg-${query.id}`); if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'center' })); }
  }

  function renderPrompts(params, main) {
    const p = page('Prompt library', 'Prompts', 'Every versioned prompt used in the course, with its purpose, variables, changelog and tests. Prompts are code: version them, test them, roll them out gradually.');
    const prompts = D.prompts || [];
    if (!prompts.length) p.appendChild(GA.ui.empty('The prompt library fills up as you reach the labs that use each prompt.'));
    for (const pr of prompts) p.appendChild(GA.ui.accordion({ title: `${pr.id} — ${pr.title || ''}`, render: (el) => {
      el.appendChild(h('p', { class: 'small muted' }, [pr.module && GA.idx.module[pr.module] ? `Module ${GA.idx.module[pr.module].num}` : '', pr.lab || '', pr.version ? `version ${pr.version}` : ''].filter(Boolean).join(' · ')));
      if (pr.purpose_html) el.appendChild(h('div', { class: 'prose', html: pr.purpose_html }));
      el.appendChild(GA.learn.codeBlock(pr.template || '', 'text', `${pr.id}.txt`, { download: true }));
      if (pr.variables) el.appendChild(h('p', { class: 'small' }, 'Variables: ', (pr.variables || []).map((v, i) => [i ? ', ' : '', h('code', null, typeof v === 'string' ? v : v.name || JSON.stringify(v))])));
      if (pr.changelog) el.appendChild(h('ul', { class: 'small' }, (pr.changelog || []).map((c) => h('li', null, typeof c === 'string' ? c : `${c.version || ''} ${c.date || ''}: ${c.change || c.note || ''}`))));
      if (pr.tests_html) el.appendChild(h('div', { class: 'prose small', html: pr.tests_html }));
    } }));
    main.appendChild(p);
  }

  function renderChecklists(params, main) {
    const p = page('Checklists', 'Checklists', 'Use the design-review checklist before you build and the launch checklist before you ship. Ticks are saved; print for a review meeting.');
    const cls = R.checklists || [];
    if (!cls.length) p.appendChild(GA.ui.empty('No checklists in this build.'));
    for (const c of cls) {
      const sec = h('section', { class: 'card print-break' }, h('h2', { style: 'margin-top:0' }, c.title || c.id), c.intro_html ? h('div', { class: 'prose', html: c.intro_html }) : null);
      (c.sections || []).forEach((s, i) => { sec.appendChild(h('h3', null, s.title || '')); sec.appendChild(GA.ui.checklist(`cl:${c.id}:${i}`, s.items || [])); });
      p.appendChild(sec);
    }
    main.appendChild(p);
  }

  GA.router.register('/reference', renderHub, { title: 'Reference' });
  GA.router.register('/reference/cheatsheets', renderSheets, { title: 'Cheat sheets' });
  GA.router.register('/reference/cheatsheet/:id', renderSheet, { title: 'Cheat sheet' });
  GA.router.register('/reference/glossary', renderGlossary, { title: 'Glossary' });
  GA.router.register('/reference/commands', renderCommands, { title: 'Commands' });
  GA.router.register('/reference/matrix', renderMatrix, { title: 'Model matrix' });
  GA.router.register('/reference/changed', renderChanged, { title: 'What changed in 2026' });
  GA.router.register('/reference/prompts', renderPrompts, { title: 'Prompt library' });
  GA.router.register('/reference/checklists', renderChecklists, { title: 'Checklists' });
})();
