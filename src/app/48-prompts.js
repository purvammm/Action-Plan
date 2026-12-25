/* #/interview/prompts — the bank of unseen design prompts; #/interview/prompts/<id> — the prompt first (with its
   estimate when it has one) and the canvas, then the SDE-2 and senior model answers behind "I have designed it".
   #/interview/calibration — one prompt answered at SDE-1, SDE-2 and senior level side by side.
   #/interview/companies — company formats as a dated table with sources, and the reminder to confirm each round's
   rules (including AI-tool policies) with the recruiter. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;
  const D = () => SD.store.data;
  let tagFilter = '';

  function renderList(rootEl) {
    const all = C().prompts || [];
    const tags = U.uniq(all.flatMap((p) => p.tags || [])).sort();
    const paint = () => {
      const list = tagFilter ? all.filter((p) => (p.tags || []).includes(tagFilter)) : all;
      return html`<p class="iq-count" aria-live="polite">${U.plural(list.length, 'prompt')}${tagFilter ? ` tagged “${tagFilter}”` : ''}</p>
        <div class="prompt-grid">${list.map((p) => { const r = D().interview[p.id] || {}; return html`<article class="card prompt-card" data-testid="prompt-card"><h2 class="hub-title"><a href="#/interview/prompts/${p.id}">${p.title}</a></h2>
          ${p.focus ? html`<p class="hub-sub">${raw(p.focus)}</p>` : ''}<p class="row-sm">${(p.tags || []).map((t) => SD.ui.badge(t, 'neutral'))}${r.designed ? SD.ui.badge('Designed', 'ok', { icon: 'check' }) : ''}</p></article>`; })}</div>`;
    };
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Prompt bank' }], eyebrow: 'Interview', title: 'Prompt bank', testid: 'prompts-head',
      lead: 'Design prompts you have not seen in a lesson. Design first, on the canvas or on paper; the SDE-2 and senior model answers open when you say you have designed it.',
    })}${L.interviewNav('prompts')}
      ${all.length ? html`${tags.length ? html`<div class="chip-row" role="group" aria-label="Filter by tag">${SD.ui.chip('All', { pressed: !tagFilter, act: 'p-tag', value: '' })}${tags.map((t) => SD.ui.chip(t, { pressed: tagFilter === t, act: 'p-tag', value: t, count: all.filter((p) => (p.tags || []).includes(t)).length }))}</div>` : ''}<div data-p-list>${paint()}</div>`
        : html`<div class="card">${SD.ui.empty({ title: 'No prompts in this build', body: L.srcNote('src/content/interview/prompts*.yaml') })}</div>`}`);
    const onClick = (e) => {
      const b = e.target.closest('[data-act="p-tag"]');
      if (!b) return;
      tagFilter = b.dataset.value || '';
      U.$$('[data-act="p-tag"]', rootEl).forEach((c) => c.setAttribute('aria-pressed', (c.dataset.value || '') === tagFilter ? 'true' : 'false'));
      rootEl.querySelector('[data-p-list]').innerHTML = String(paint());
    };
    rootEl.addEventListener('click', onClick);
    return () => rootEl.removeEventListener('click', onClick);
  }

  function estimateTable(p) {
    const e = p.estimate;
    if (!e || !e.inputs) return '';
    return L.estimatesBlock({ id: `pr-${p.id}`, design: { estimates: { inputs: e.inputs, expect: e.expect || {} } } });
  }
  function renderPrompt(rootEl, p) {
    const r = D().interview[p.id] || {};
    const all = C().prompts || [];
    const i = all.indexOf(p);
    const open = !!r.designed;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Prompt bank', href: '#/interview/prompts' }, { label: p.title }], eyebrow: html`<span>Prompt ${i + 1} of ${all.length}</span>${(p.tags || []).length ? html`<span>· ${p.tags.join(', ')}</span>` : ''}`, title: p.title, testid: 'prompt-head',
      actions: all[i + 1] ? SD.ui.button({ label: 'Next prompt', href: `#/interview/prompts/${all[i + 1].id}`, kind: 'ghost', iconRight: 'arrow-right' }) : '',
    })}
      <div class="prompt-page">
        <section class="card" aria-labelledby="pp-h"><h2 class="card-title" id="pp-h">${icon('interview', { size: 20 })}The prompt</h2>${L.prose(p.prompt)}${p.focus ? html`<p class="field-hint">${icon('search', { size: 14 })} Focus: ${raw(p.focus)}</p>` : ''}</section>
        <section class="card" aria-label="Your design"><div class="card-head"><h2 class="card-title">${icon('pen', { size: 20 })}Design it</h2>${SD.ui.button({ label: 'Run it as a timed mock', href: `#/interview/mock/${(p.tags || []).includes('lld') ? 'lld' : 'hld-sde2'}?prompt=${encodeURIComponent(p.id)}`, kind: 'ghost', size: 'sm', icon: 'timer', testid: 'p-mock' })}</div><div data-p-canvas></div></section>
        ${p.estimate && p.estimate.inputs ? html`<details class="card p-est"${raw(open ? ' open' : '')}><summary class="canvas-task-sum">${icon('bolt', { size: 18 })}<span>The estimate (open after your own numbers)</span>${icon('chevron-down', { size: 16, cls: 'acc-chevron' })}</summary>${estimateTable(p)}</details>` : ''}
        <section class="card" aria-labelledby="pm-h"><h2 class="card-title" id="pm-h" tabindex="-1">${icon('check-circle', { size: 20 })}Model answers</h2>
          <div data-p-models${raw(open ? '' : ' hidden')}>${SD.ui.tabs({ id: `${p.id}-models`, label: 'Model answers by level', tabs: [{ id: 'sde2', label: 'SDE-2', html: String(L.prose(p.sde2)) }, { id: 'senior', label: 'Senior', html: String(L.prose(p.senior)) }] })}
            ${(p.checklist || []).length ? html`<h3 class="h-sub">Self-check</h3>${L.checkList(p.checklist)}` : ''}</div>
          ${open ? html`<p class="field-hint">${icon('check', { size: 14 })} Designed ${L.day(r.designedAt || r.seen)}.</p>` : html`<div class="btn-row" data-p-gate><p class="muted small">Committing to your own design first is what makes the comparison useful.</p>${SD.ui.button({ label: 'I have designed it', kind: 'primary', icon: 'check', act: 'p-designed', testid: 'p-designed' })}</div>`}</section>
      </div>`);
    const cv = L.canvas(rootEl.querySelector('[data-p-canvas]'), { id: `prompt-${p.id}`, task: { prompt: p.prompt, checklist: p.checklist || [], model: p.sde2 }, label: 'Your design', onCommit: () => reveal() });
    const offNotes = L.wireNotes(rootEl);
    const calc = p.estimate && p.estimate.inputs ? L.wireCalc(rootEl, p.estimate.inputs, null) : null;
    function reveal() {
      const box = rootEl.querySelector('[data-p-models]');
      if (!box || !box.hidden) return;
      box.hidden = false;
      SD.embeds.hydrate(box);
      const g = rootEl.querySelector('[data-p-gate]');
      if (g) g.outerHTML = String(html`<p class="field-hint">${icon('check', { size: 14 })} Designed ${L.day(U.todayISO())}.</p>`);
      SD.store.update((d) => { d.interview[p.id] = Object.assign({}, d.interview[p.id], { seen: (d.interview[p.id] || {}).seen || U.todayISO(), designed: 1, designedAt: U.todayISO() }); }, { prompt: p.id });
      rootEl.querySelector('#pm-h').focus();
    }
    const onClick = (e) => { if (e.target.closest('[data-act="p-designed"]')) reveal(); };
    rootEl.addEventListener('click', onClick);
    return () => { cv.destroy(); offNotes(); if (calc) calc.destroy(); rootEl.removeEventListener('click', onClick); };
  }

  // ------------------------------------------------------------------ #/interview/calibration
  function renderCalibration(rootEl) {
    const c = C().calibration || {};
    const a = c.answers || {};
    const has = c.prompt || a.sde1 || a.sde2 || a.senior;
    const col = (k, title, tone, desc) => html`<section class="card calib-col calib-${k}" aria-labelledby="cal-${k}-h"><h2 class="calib-title" id="cal-${k}-h">${SD.ui.badge(title, tone)}<span class="muted small">${desc}</span></h2>${L.prose(a[k])}</section>`;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Level calibration' }], eyebrow: 'Interview', title: 'Level calibration', testid: 'calibration-head',
      lead: 'One prompt, answered three times: what an SDE-1, an SDE-2 and a senior candidate say. The difference is less about knowledge than about who drives, which numbers decide, and how trade-offs are tied to risk and cost.',
    })}${L.interviewNav('calibration')}
      ${has ? html`<section class="card calib-prompt" aria-labelledby="cal-p-h"><h2 class="card-title" id="cal-p-h">${icon('interview', { size: 20 })}The prompt</h2>${L.prose(c.prompt)}${c.intro ? L.prose(c.intro, 'calib-intro') : ''}</section>
        <div class="calib-grid">${col('sde1', 'SDE-1', 'neutral', 'a working main flow, with prompting')}${col('sde2', 'SDE-2', 'blue', 'drives the round; numbers change decisions')}${col('senior', 'Senior', 'accent', 'right-sized; risk, cost and failure quantified')}</div>
        ${c.notes ? html`<section class="card card-tint" aria-labelledby="cal-n-h"><h2 class="card-title" id="cal-n-h">${icon('info', { size: 20 })}What separates the levels</h2>${L.prose(c.notes)}</section>` : ''}
        <section class="card" aria-labelledby="cal-r-h"><h2 class="card-title" id="cal-r-h">${icon('star', { size: 20 })}The rubric by level (BRIEF A10)</h2>
          ${SD.ui.table({ caption: 'Rubric by level', columns: [{ label: 'Dimension', render: (d) => html`<strong>${d.label}</strong>` }, { label: 'SDE-1 hire', key: 'sde1' }, { label: 'SDE-2 hire', key: 'sde2' }, { label: 'Senior hire', key: 'senior' }], rows: L.HLD_DIMS })}
          <p class="field-hint">Each dimension scores 1 to 4. A mean of 3 or more with no 1 suggests a hire at that level.</p></section>`
        : html`<div class="card">${SD.ui.empty({ title: 'The calibration page is not in this build', body: L.srcNote('src/content/reference/calibration.yaml') })}</div>`}`);
    return null;
  }

  // ------------------------------------------------------------------ #/interview/companies
  function renderCompanies(rootEl) {
    const list = ((C().interview || {}).companies || []).filter(Boolean);
    // The primary source first, then the supporting sources in `also` (each dated, secondary reports marked).
    const src = (c) => [{ source: c.source, url: c.url, checked: c.checked, secondary: c.secondary }].concat(Array.isArray(c.also) ? c.also : []).filter((s) => s && (s.source || s.url));
    const kindBadge = (s) => (s.secondary ? SD.ui.badge('Secondary report', 'outline', { title: 'Reported by a third party, not the company' }) : SD.ui.badge('Official', 'blue', { title: 'Published by the company' }));
    const srcList = (c) => html`<ol class="src-list" role="list">${src(c).map((s, i) => html`<li class="src-item"><span class="src-n" aria-hidden="true">${i + 1}</span><div class="src-main"><p class="src-title">${L.extLink(s.url, s.source || L.host(s.url))}</p>
      <p class="src-meta">${kindBadge(s)}${s.checked ? html`<span>Checked ${L.day(s.checked)}</span>` : ''}${s.url ? html`<span>${L.host(s.url)}</span>` : ''}</p></div></li>`)}</ol>`;
    const checked = U.uniq(list.flatMap((c) => src(c).map((s) => s.checked)).filter(Boolean)).sort();
    const FIELDS = [['rounds', 'Rounds'], ['design', 'System design'], ['machineCoding', 'Machine coding'], ['ai', 'AI tools']];
    const official = (c) => src(c).filter((s) => !s.secondary).length;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Company formats' }], eyebrow: 'Interview', title: 'Company interview formats', testid: 'companies-head',
      lead: 'What each company says (or is reported to run) for its rounds, dated and sourced. Formats change: treat this as a starting point, not a promise.',
      meta: checked.length ? html`<span class="page-meta-item">${icon('calendar', { size: 16 })}Sources checked ${checked.length === 1 ? L.day(checked[0]) : `${L.day(checked[0])} to ${L.day(checked[checked.length - 1])}`}</span><span class="page-meta-item">${icon('list', { size: 16 })}${U.plural(list.length, 'company', 'companies')}</span>` : '',
    })}${L.interviewNav('companies')}
      ${SD.ui.callout('watch', '<p><strong>Confirm every round with your recruiter.</strong> Ask which rounds you will have, the tool you will draw or code in, the time for each, and whether AI tools are allowed in each round: some companies run AI-assisted rounds and others disqualify candidates for using AI. This course trains without AI.</p>', { title: 'Before every loop' })}
      ${list.length ? html`<section class="card co-summary" aria-labelledby="co-sum-h"><h2 class="card-title" id="co-sum-h">${icon('calendar', { size: 20 })}Sources by company</h2>
          ${SD.ui.table({ caption: 'Company formats: sources and dates', testid: 'companies-table', cls: 'co-table', columns: [
            { label: 'Company', render: (c) => html`<a class="co-name" href="#co-${c.id}">${c.name || c.id}</a>${c.region ? html`<span class="co-region">${c.region}</span>` : ''}` },
            { label: 'Main source', render: (c) => html`${L.extLink(c.url, c.source || L.host(c.url))} ${kindBadge(c)}` },
            { label: 'Sources', align: 'right', render: (c) => html`<span class="nowrap"><span class="nums">${src(c).length}</span><span class="muted small"> (${official(c)} official)</span></span>` },
            { label: 'Checked', render: (c) => html`<span class="nowrap">${c.checked ? L.day(c.checked) : '–'}</span>` },
          ], rows: list })}</section>
        <div class="co-list">${list.map((c) => html`<article class="card co-card" id="co-${c.id}" aria-labelledby="co-${c.id}-h" data-testid="company">
          <header class="co-head"><div><h2 class="co-title" id="co-${c.id}-h">${c.name || c.id}</h2>${c.region ? html`<p class="co-region">${c.region}</p>` : ''}</div>${c.checked ? SD.ui.badge(`Checked ${L.day(c.checked)}`, 'neutral', { icon: 'calendar' }) : ''}</header>
          <dl class="co-fields">${FIELDS.filter(([k]) => c[k]).map(([k, label]) => html`<div class="co-field${k === 'ai' ? ' is-ai' : ''}"><dt>${k === 'ai' ? icon('alert', { size: 16 }) : ''}${label}</dt><dd>${c[k]}</dd></div>`)}</dl>
          <div class="co-sources"><p class="h-sub">Sources (${src(c).length})</p>${srcList(c)}</div></article>`)}</div>`
        : html`<div class="card">${SD.ui.empty({ title: 'No company formats in this build', body: L.srcNote('src/content/interview/companies.yaml') })}</div>`}`);
    SD.layout.tocFrom(rootEl, '.co-title');
    return null;
  }

  SD.router.register('interview/prompts', (rootEl, args) => {
    if (!args[0]) return renderList(rootEl);
    const p = (C().prompts || []).find((x) => x.id === args[0]);
    if (!p) return L.missing(rootEl, { crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Prompt bank', href: '#/interview/prompts' }, { label: args[0] }], title: 'Prompt not found', emptyTitle: `“${args[0]}” is not in the prompt bank`, action: SD.ui.button({ label: 'Prompt bank', href: '#/interview/prompts', kind: 'primary' }) });
    return renderPrompt(rootEl, p);
  }, { title: (args) => { const p = (SD.C.prompts || []).find((x) => x.id === args[0]); return p ? p.title : 'Prompt bank'; }, nav: 'interview' });
  SD.router.register('interview/calibration', renderCalibration, { title: 'Level calibration', nav: 'interview' });
  SD.router.register('interview/companies', renderCompanies, { title: 'Company interview formats', nav: 'interview' });
})(typeof window !== 'undefined' ? window : globalThis);
