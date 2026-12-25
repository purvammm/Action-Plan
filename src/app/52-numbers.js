/* #/numbers — numbers to know (SD.C.facts) grouped, each with its source, period, dates and the label
   "Calibration data" (or "Version or rule" for facts that are not calibration figures). Values follow the
   build's factValue rule: "value unit" without repeating a unit the value already carries.
   #/commands — the command and API quick reference, grouped, searchable, with copy buttons (#/commands#<id>). */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;

  // Facts carry no group field: group by id prefix (the order of src/content/facts-*.yaml).
  const GROUPS = [
    [/^lat-/, 'Latency', 'Time per operation on 2026 hardware and networks: the ladder every estimate climbs.'],
    [/^price-|^fx-/, 'Rough cloud prices', 'On-demand, Mumbai region, in rupees, excluding taxes: enough to compare designs, not to quote.'],
    [/^upi-/, 'UPI (NPCI)', 'Public volumes for India’s real-time payments network.'],
    [/^rail-/, 'Rail bookings', 'Public figures for ticket booking capacity and bot traffic.'],
    [/^stream-/, 'Live streaming', 'Reported peaks for live sport.'],
    [/^radar-/, 'Web protocols (Cloudflare Radar)', 'Shares of HTTP versions and post-quantum TLS on the public web.'],
    [/^jdk|^cve-/, 'Java and security', 'Versions, release dates and the advisory the course pins against.'],
    [/^pay-/, 'Pay context', 'Reported pay bands quoted in the course brief.'],
    [/^rule-dpdp-/, 'Rules: India DPDP', 'Data protection rules that shape designs for Indian users.'],
    [/^rule-rbi-/, 'Rules: RBI payment data', 'Where payment data may be stored and processed.'],
    [/^rule-trai-/, 'Rules: TRAI DLT (commercial SMS)', 'What an OTP or marketing SMS must comply with.'],
    [/^rule-gdpr-/, 'Rules: EU GDPR transfers', 'How personal data of EU users may leave the EU.'],
  ];
  const groupOf = (f) => (f.group ? [f.group, ''] : (GROUPS.find(([re]) => re.test(f.id || '')) || [null, 'Other figures', ''] ).slice(1));

  function factRow(f) {
    const cal = f.calibration !== false;
    return html`<tr id="fact-${f.id}" data-testid="fact-row" role="row"><th scope="row" role="rowheader" data-label="Figure"><span class="fact-label">${f.label || f.id}</span>${f.period ? html`<span class="fact-period">${f.period}</span>` : ''}
        ${f.note ? html`<details class="fact-note"><summary>Note</summary><p>${f.note}</p></details>` : ''}</th>
      <td role="cell" data-label="Value" class="fact-value"><span class="nums">${L.factValue(f)}</span></td>
      <td role="cell" data-label="Source" class="fact-src"><div><span class="fact-src-name">${L.extLink(f.url, f.source || L.host(f.url))}</span>
        <span class="fact-dates">${f.published ? html`<span>Published ${L.day(f.published)}</span>` : ''}<span data-checked>${f.checked ? `Checked ${L.day(f.checked)}` : 'Check date not given'}</span></span></div></td>
      <td role="cell" data-label="Label">${cal ? SD.ui.badge('Calibration data', 'blue') : SD.ui.badge('Version or rule', 'outline')}</td></tr>`;
  }
  function renderNumbers(rootEl) {
    const facts = C().facts || [];
    const groups = new Map();
    for (const f of facts) { const [g, d] = groupOf(f); if (!groups.has(g)) groups.set(g, { desc: d, list: [] }); groups.get(g).list.push(f); }
    const order = GROUPS.map((x) => x[1]);
    const names = Array.from(groups.keys()).sort((a, b) => (order.indexOf(a) < 0 ? 99 : order.indexOf(a)) - (order.indexOf(b) < 0 ? 99 : order.indexOf(b)));
    const checked = U.uniq(facts.map((f) => f.checked).filter(Boolean)).sort();
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Reference', href: '#/reference' }, { label: 'Numbers to know' }], eyebrow: 'Reference', title: 'Numbers to know', testid: 'numbers-head',
      lead: 'Every public figure the course uses, with its source and the date it was checked. Public figures are calibration data for estimates: they describe scale, never how any company built its systems.',
      meta: html`<span class="page-meta-item">${icon('list', { size: 16 })}${U.plural(facts.length, 'figure')}</span>${checked.length ? html`<span class="page-meta-item">${icon('calendar', { size: 16 })}Checked ${L.day(checked[checked.length - 1])}</span>` : ''}${SD.C.meta.factsDated ? html`<span class="page-meta-item">Figures dated ${L.day(SD.C.meta.factsDated)}</span>` : ''}`,
    })}
      ${facts.length ? names.map((g) => {
        const x = groups.get(g);
        return html`<section class="card facts-group" aria-labelledby="fg-${U.normAnswer(g)}"><div class="card-head"><div><h2 class="card-title" id="fg-${U.normAnswer(g)}">${g}</h2>${x.desc ? html`<p class="card-sub">${x.desc}</p>` : ''}</div><span class="muted small">${U.plural(x.list.length, 'figure')}</span></div>
          <div class="table-wrap rtable facts-table" tabindex="0" role="region" aria-label="${g}"><table role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Figure</th><th scope="col" role="columnheader">Value</th><th scope="col" role="columnheader">Source and dates</th><th scope="col" role="columnheader">Label</th></tr></thead>
          <tbody role="rowgroup">${x.list.map(factRow)}</tbody></table></div></section>`;
      }) : html`<div class="card">${SD.ui.empty({ title: 'No figures in this build', body: L.srcNote('src/content/facts*.yaml') })}</div>`}`);
    SD.layout.tocFrom(rootEl, '.facts-group h2');
    return null;
  }

  // ------------------------------------------------------------------ #/commands
  let cq = '';
  function renderCommands(rootEl, args, ctx) {
    const all = C().commands || [];
    const paint = () => {
      const words = U.normAnswer(cq) ? cq.toLowerCase().split(/\s+/).filter(Boolean) : [];
      const list = all.filter((c) => !words.length || words.every((w) => `${c.title} ${c.cmd} ${c.group} ${U.textOf(c.note)}`.toLowerCase().includes(w)));
      const groups = U.groupBy(list, (c) => c.group || 'Other');
      return html`<p class="iq-count" aria-live="polite">${U.plural(list.length, 'command')}${cq ? ` match “${cq}”` : ''}</p>
        ${Array.from(groups.entries()).map(([g, cs]) => html`<section class="card cmd-group" aria-labelledby="cg-${U.normAnswer(g)}"><h2 class="card-title" id="cg-${U.normAnswer(g)}">${icon('terminal', { size: 20 })}${g}</h2>
          <ul class="cmd-list" role="list">${cs.map((c) => html`<li class="cmd" id="${c.id}" data-testid="cmd"><p class="cmd-title">${c.title}</p>${SD.ui.codeBlock(c.cmd, c.lang || 'bash', { wrap: true })}${c.note ? html`<p class="cmd-note">${raw(c.note)}</p>` : ''}</li>`)}</ul></section>`)}`;
    };
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Reference', href: '#/reference' }, { label: 'Commands and APIs' }], eyebrow: 'Reference', title: 'Commands and APIs', testid: 'commands-head',
      lead: 'The commands the labs and worked examples use, grouped by tool, each with a copy button.',
    })}
      ${all.length ? html`<div class="card gl-tools"><div class="search-field">${icon('search', { size: 18 })}<label class="visually-hidden" for="cmd-q">Search the commands</label><input class="input" id="cmd-q" type="search" value="${cq}" placeholder="Search, for example “psql” or “docker compose”" autocomplete="off"></div></div><div data-cmd-results>${paint()}</div>`
        : html`<div class="card">${SD.ui.empty({ title: 'No commands in this build', body: L.srcNote('src/content/reference/commands.yaml') })}</div>`}`);
    const res = rootEl.querySelector('[data-cmd-results]');
    const re = U.debounce(() => { if (res) res.innerHTML = String(paint()); }, 120);
    const onInput = (e) => { if (e.target.id === 'cmd-q') { cq = e.target.value; re(); } };
    rootEl.addEventListener('input', onInput);
    if (ctx && ctx.anchor) setTimeout(() => { const el = document.getElementById(ctx.anchor); if (el) el.classList.add('is-target'); }, 50);
    return () => { re.cancel(); rootEl.removeEventListener('input', onInput); };
  }

  SD.router.register('numbers', renderNumbers, { title: 'Numbers to know', nav: 'reference' });
  SD.router.register('commands', renderCommands, { title: 'Commands and APIs', nav: 'reference' });
})(typeof window !== 'undefined' ? window : globalThis);
