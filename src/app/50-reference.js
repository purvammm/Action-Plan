/* #/reference — cheat sheets by module plus the glossary, numbers to know and the command reference.
   #/reference/<id> — one printable cheat sheet: the Print button prints only the sheet (body.print-sheet). */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;

  const modLabel = (ids) => (ids || []).map((id) => { const m = L.module(id); return m ? m.num : id; }).join(', ');

  function renderIndex(rootEl) {
    const sheets = C().cheatsheets || [];
    const mods = C().modules || [];
    const byModule = mods.map((m) => ({ m, list: sheets.filter((s) => (s.modules || [])[0] === m.id) })).filter((x) => x.list.length);
    const loose = sheets.filter((s) => !(s.modules || []).length || !mods.some((m) => m.id === s.modules[0]));
    const tile = (href, ic, title, text, n) => html`<a class="card ref-tile" href="${href}"><span class="hub-icon">${icon(ic, { size: 20 })}</span><span class="ref-tile-text"><span class="ref-tile-title">${title}</span><span class="ref-tile-sub">${text}</span></span>${n != null ? html`<span class="ref-tile-n nums">${n}</span>` : ''}</a>`;
    const row = (s) => html`<li class="sheet-row"><a class="sheet-link" href="#/reference/${s.id}">${icon('reference', { size: 18 })}<span class="sheet-name">${s.title}</span></a><span class="muted small">${(s.modules || []).length ? `Module${s.modules.length > 1 ? 's' : ''} ${modLabel(s.modules)}` : ''}</span></li>`;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      eyebrow: 'Reference', title: 'Reference', testid: 'reference-head',
      lead: 'Dense, printable cheat sheets for the last days before an interview, plus the glossary, the numbers to know and the commands the labs use.',
    })}
      <div class="ref-tiles">${tile('#/glossary', 'list', 'Glossary', 'Every term, with US spellings as search aliases', (C().glossary || []).length)}${tile('#/numbers', 'progress', 'Numbers to know', 'Latency, prices and public figures, dated and sourced', (C().facts || []).length)}
        ${tile('#/commands', 'terminal', 'Commands and APIs', 'The commands the labs and examples use', (C().commands || []).length)}${tile('#/interview/calibration', 'layers', 'Level calibration', 'One prompt at SDE-1, SDE-2 and senior level')}</div>
      <section class="card" aria-labelledby="cs-h"><div class="card-head"><h2 class="card-title" id="cs-h">${icon('printer', { size: 20 })}Cheat sheets</h2><span class="muted small">${U.plural(sheets.length, 'sheet')}</span></div>
        ${sheets.length ? html`${byModule.map(({ m, list }) => html`<h3 class="h-sub">Module ${m.num}: ${m.short || m.title}</h3><ul class="sheet-list" role="list">${list.map(row)}</ul>`)}${loose.length ? html`<h3 class="h-sub">General</h3><ul class="sheet-list" role="list">${loose.map(row)}</ul>` : ''}`
          : SD.ui.empty({ title: 'No cheat sheets in this build', body: L.srcNote('src/content/reference/cheatsheets/*.yaml'), compact: true })}</section>`);
    return null;
  }

  function renderSheet(rootEl, s) {
    const all = C().cheatsheets || [];
    const i = all.indexOf(s);
    const lessons = (s.modules || []).flatMap((id) => (L.module(id) || { outline: [] }).outline || []);
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Reference', href: '#/reference' }, { label: 'Cheat sheets', href: '#/reference' }, { label: s.title }], eyebrow: html`<span>Cheat sheet</span>${(s.modules || []).length ? html`<span>· Module${s.modules.length > 1 ? 's' : ''} ${modLabel(s.modules)}</span>` : ''}`,
      title: s.title, testid: 'sheet-head',
      actions: html`${SD.ui.button({ label: 'Print this sheet', icon: 'printer', kind: 'primary', act: 'print-sheet', testid: 'print-sheet' })}`,
    })}
      <article class="card sheet" data-testid="sheet"><header class="sheet-print-head print-only"><p class="sheet-print-title">${s.title}</p><p class="sheet-print-sub">System Design Blueprint · cheat sheet${(s.modules || []).length ? ` · module ${modLabel(s.modules)}` : ''}</p></header>
        <div class="prose prose-wide sheet-body">${raw(s.body || '')}</div></article>
      <div class="grid ${lessons.length && all.length > 1 ? 'grid-2' : ''} sheet-after no-print">
        ${lessons.length ? html`<section class="card" aria-labelledby="sh-l-h"><h2 class="card-title" id="sh-l-h">${icon('learn', { size: 20 })}Lessons behind this sheet</h2><ul class="xlink-list" role="list">${lessons.map((l) => html`<li>${L.lessonLink(l.id)}</li>`)}</ul></section>` : ''}
        ${all.length > 1 ? html`<nav class="card sheet-nav" aria-label="Other cheat sheets"><h2 class="card-title">${icon('reference', { size: 20 })}Other sheets</h2><ul class="xlink-list" role="list">${all.filter((x) => x !== s).slice(0, 8).map((x) => html`<li><a href="#/reference/${x.id}">${x.title}</a></li>`)}</ul>
          ${all[i + 1] ? SD.ui.button({ label: `Next: ${all[i + 1].title}`, href: `#/reference/${all[i + 1].id}`, kind: 'ghost', size: 'sm', iconRight: 'arrow-right' }) : ''}</nav>` : ''}</div>`);
    const after = () => document.body.classList.remove('print-sheet');
    const onClick = (e) => {
      if (!e.target.closest('[data-act="print-sheet"]')) return;
      document.body.classList.add('print-sheet');
      root.addEventListener('afterprint', after, { once: true });
      root.print();
      setTimeout(after, 1500);
    };
    rootEl.addEventListener('click', onClick);
    SD.layout.tocFrom(rootEl, '.sheet-body h2, .sheet-body h3');
    return () => { after(); rootEl.removeEventListener('click', onClick); };
  }

  SD.router.register('reference', (rootEl, args) => {
    if (!args[0]) return renderIndex(rootEl);
    const s = (C().cheatsheets || []).find((x) => x.id === args[0]);
    if (!s) return L.missing(rootEl, { crumbs: [{ label: 'Reference', href: '#/reference' }, { label: args[0] }], title: 'Cheat sheet not found', emptyTitle: `“${args[0]}” is not a cheat sheet in this build`, action: SD.ui.button({ label: 'All cheat sheets', href: '#/reference', kind: 'primary' }) });
    return renderSheet(rootEl, s);
  }, { title: (args) => { const s = (SD.C.cheatsheets || []).find((x) => x.id === args[0]); return s ? s.title : 'Reference'; }, nav: 'reference' });
  SD.screens.reference = renderIndex;
})(typeof window !== 'undefined' ? window : globalThis);
