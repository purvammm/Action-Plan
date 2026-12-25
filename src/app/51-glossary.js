/* #/glossary — every term A–Z with a search over terms and their aliases (US spellings, abbreviations).
   #/glossary/<id> — one term: definition, aliases, the module that introduces it, "see also" and the lessons
   that link to it. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;
  const norm = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const letterOf = (t) => { const c = norm(t).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
  let query = '';

  const terms = () => (C().glossary || []).slice().sort((a, b) => String(a.term).localeCompare(String(b.term), 'en', { sensitivity: 'base' }));
  function matches(t, q) {
    if (!q) return true;
    const words = norm(q).split(' ').filter(Boolean);
    const hay = norm([t.term, (t.aliases || []).join(' '), U.textOf(t.def)].join(' '));
    const key = norm([t.term, (t.aliases || []).join(' ')].join(' '));
    return words.every((w) => hay.includes(w)) || key.replace(/ /g, '').includes(norm(q).replace(/ /g, ''));
  }
  const byId = (id) => (C().glossary || []).find((g) => g.id === id);
  function entry(t) {
    const m = t.module ? L.module(t.module) : null;
    const see = (t.see || []).map(byId).filter(Boolean);
    return html`<li class="gl-item" id="g-${t.id}" data-testid="gl-item"><h3 class="gl-term"><a href="#/glossary/${t.id}">${t.term}</a></h3>
      ${(t.aliases || []).length ? html`<p class="gl-alias">Also: ${t.aliases.join(', ')}</p>` : ''}<p class="gl-def">${raw(t.def || '')}</p>
      <p class="gl-meta">${m ? html`<a href="#/learn/${m.id}">Module ${m.num}</a>` : ''}${see.length ? html`<span>See also: ${see.map((s, i) => html`${i ? ', ' : ''}<a href="#/glossary/${s.id}">${s.term}</a>`)}</span>` : ''}</p></li>`;
  }
  function listHTML() {
    const all = terms().filter((t) => matches(t, query));
    const groups = U.groupBy(all, (t) => letterOf(t.term));
    return html`<p class="iq-count" aria-live="polite" data-testid="gl-count">${query ? `${U.plural(all.length, 'term')} match “${query}”` : `${U.plural(all.length, 'term')}`}</p>
      ${all.length ? Array.from(groups.entries()).map(([letter, list]) => { const gid = `gl-${letter === '#' ? 'num' : letter}`; return html`<section class="gl-group" aria-labelledby="${gid}"><h2 class="gl-letter" id="${gid}">${letter}</h2><ul class="gl-list" role="list">${list.map(entry)}</ul></section>`; })
        : html`<div class="card card-flat">${SD.ui.empty({ title: 'No term matches', body: 'Try a shorter word, or the British or American spelling.', compact: true })}</div>`}`;
  }
  function renderList(rootEl) {
    const all = terms();
    const letters = new Set(all.map((t) => letterOf(t.term)));
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Reference', href: '#/reference' }, { label: 'Glossary' }], eyebrow: 'Reference', title: 'Glossary', testid: 'glossary-head',
      lead: 'Every term the course uses, defined in a sentence or two. Search works with British and American spellings and common abbreviations.',
    })}
      ${all.length ? html`<div class="card gl-tools"><div class="search-field">${icon('search', { size: 18 })}<label class="visually-hidden" for="gl-q">Search the glossary</label><input class="input" id="gl-q" type="search" value="${query}" placeholder="Search terms, for example “idempotency” or “optimize”" autocomplete="off" data-testid="gl-search"></div>
        <nav class="az" aria-label="Jump to a letter">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => (letters.has(c) ? html`<a href="#gl-${c}" class="az-l">${c}</a>` : html`<span class="az-l is-off" aria-hidden="true">${c}</span>`))}</nav></div>
        <div class="gl-results" data-gl-results>${listHTML()}</div>`
        : html`<div class="card">${SD.ui.empty({ title: 'No glossary in this build', body: L.srcNote('src/content/reference/glossary*.yaml') })}</div>`}`);
    const res = rootEl.querySelector('[data-gl-results]');
    const paint = U.debounce(() => { if (res) res.innerHTML = String(listHTML()); }, 120);
    const onInput = (e) => { if (e.target.id === 'gl-q') { query = e.target.value; paint(); } };
    rootEl.addEventListener('input', onInput);
    return () => { paint.cancel(); rootEl.removeEventListener('input', onInput); };
  }

  let usedCache = null;
  function usedIn(id) {
    if (!usedCache) {
      usedCache = {};
      for (const l of L.lessonOrder()) {
        const full = L.lesson(l.id);
        if (!full) continue;
        const s = JSON.stringify(full);
        const re = /#\/glossary\/([\w-]+)/g;
        let m;
        while ((m = re.exec(s))) { const arr = usedCache[m[1]] || (usedCache[m[1]] = []); if (!arr.includes(l.id)) arr.push(l.id); }
      }
    }
    return usedCache[id] || [];
  }
  function renderTerm(rootEl, t) {
    const all = terms();
    const i = all.findIndex((x) => x.id === t.id);
    const prev = all[i - 1];
    const next = all[i + 1];
    const m = t.module ? L.module(t.module) : null;
    const see = (t.see || []).map(byId).filter(Boolean);
    const uses = usedIn(t.id);
    rootEl.innerHTML = String(html`${SD.ui.pageHead({ crumbs: [{ label: 'Reference', href: '#/reference' }, { label: 'Glossary', href: '#/glossary' }, { label: t.term }], eyebrow: 'Glossary', title: t.term, testid: 'term-head' })}
      <div class="layout-2"><div class="col-stack">
        <section class="card term-card" data-testid="term"><p class="term-def">${raw(t.def || '')}</p>
          ${(t.aliases || []).length ? html`<p class="gl-alias">Also written: ${t.aliases.join(', ')}</p>` : ''}
          ${see.length ? html`<h2 class="h-sub">See also</h2><ul class="chip-row" role="list">${see.map((s) => html`<li><a class="tag-link" href="#/glossary/${s.id}">${s.term}</a></li>`)}</ul>` : ''}</section>
        ${uses.length ? html`<section class="card" aria-labelledby="t-u-h"><h2 class="card-title" id="t-u-h">${icon('learn', { size: 20 })}Lessons that use it</h2><ul class="xlink-list" role="list">${uses.map((id) => html`<li>${L.lessonLink(id)}</li>`)}</ul></section>` : ''}
        <nav class="lesson-nav" aria-label="Neighbouring terms">${prev ? html`<a class="lnav" href="#/glossary/${prev.id}"><span class="lnav-dir">${icon('chevron-left', { size: 16 })}Previous term</span><span class="lnav-title">${prev.term}</span></a>` : html`<span></span>`}
          ${next ? html`<a class="lnav lnav-next" href="#/glossary/${next.id}"><span class="lnav-dir">Next term${icon('chevron', { size: 16 })}</span><span class="lnav-title">${next.term}</span></a>` : ''}</nav></div>
      <aside class="col-stack"><section class="card side-card"><h2 class="side-title">${icon('info', { size: 16 })}Where it comes from</h2>
        ${m ? html`<p class="side-text">Introduced in <a href="#/learn/${m.id}">module ${m.num}: ${m.title}</a>.</p>` : html`<p class="side-text">Used across the course.</p>`}
        ${SD.ui.button({ label: 'Back to the glossary', href: `#/glossary#g-${t.id}`, kind: 'ghost', size: 'sm', icon: 'arrow-left' })}</section></aside></div>`);
    return null;
  }

  SD.router.register('glossary', (rootEl, args) => {
    if (!args[0]) return renderList(rootEl);
    const t = byId(args[0]);
    if (!t) return L.missing(rootEl, { crumbs: [{ label: 'Reference', href: '#/reference' }, { label: 'Glossary', href: '#/glossary' }, { label: args[0] }], title: 'Term not found', emptyTitle: `“${args[0]}” is not in the glossary`, action: SD.ui.button({ label: 'The glossary', href: '#/glossary', kind: 'primary' }) });
    return renderTerm(rootEl, t);
  }, { title: (args) => { const t = args[0] && (SD.C.glossary || []).find((g) => g.id === args[0]); return t ? `${t.term} (glossary)` : 'Glossary'; }, nav: 'reference' });
})(typeof window !== 'undefined' ? window : globalThis);
