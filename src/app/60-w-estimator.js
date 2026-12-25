/* Widget "estimator": the estimation calculator (BRIEF A8 #1, docs/MODELS.md §2). Real arithmetic.
   {{widget:estimator preset=sangamlink}} or explicit inputs ({{widget:estimator dau=1000000 writesPerUser=2}});
   extra keys: mode=commit|explore (commit is the default inside try-it tasks and has no "skip"), ask=<output name>.
   The learner commits an estimate for the `ask` output first; the reveal shows the factor-of-two band, every
   formula with its numbers and the input that moved the result most. Committed estimates go to
   estimates[taskId] and the prediction count to predictions[widgetId] (ctx.log). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw } = U;
  const E = () => root.SDEstimator;
  const C = () => root.SDModels.core;

  const ASKABLE = ['peakQps', 'peakReadQps', 'peakWriteQps', 'totalQps', 'readQps', 'writeQps', 'writesPerDay', 'readsPerDay',
    'storageYear1', 'storageTotal', 'ingressBps', 'peakIngressBps', 'egressBps', 'peakEgressBps', 'egressGbMonth', 'cacheBytes', 'servers', 'costMonthlyInr', 'readWriteRatio'];
  // How a learner types an estimate for each output unit, and how the number is read back.
  const ASK_UNIT = {
    qps: { addon: 'per second', example: '12k', strip: /\s*(qps|rps|req\/s|requests?\s*(a|per)\s*second|requests?\/s|\/s|a second|per second)\s*$/i },
    count: { addon: '', example: '3 million' },
    bytes: { addon: '', example: '12 TB', note: 'Type a size with its unit, such as 50 GB or 12 TB.' },
    Bps: { addon: 'per second', example: '5 MB', strip: /\s*(\/s|ps|a second|per second)\s*$/i, note: 'Bytes a second, such as 2 MB.' },
    gb: { addon: 'GB a month', example: '5,000', strip: /\s*(gb)?\s*(a month|\/month|per month)?\s*$/i },
    servers: { addon: 'servers', example: '20', strip: /\s*servers?\s*$/i },
    inr: { addon: '₹ a month', example: '2.5 lakh', strip: /\s*(a month|\/month|per month|inr|rs\.?)\s*$/i },
    ratio: { addon: 'reads per write', example: '100', strip: /\s*(:\s*1|reads?\s*per\s*write)\s*$/i },
  };
  const GROUPS = [
    { id: 'traffic', title: 'Traffic', open: true },
    { id: 'sizes', title: 'Sizes and retention', open: true },
    { id: 'cache', title: 'Cache', open: false },
    { id: 'servers', title: 'Servers', open: false },
    { id: 'prices', title: 'Prices (₹)', open: false },
  ];
  const FIELD = {
    // name: [group, unit addon, how the value is shown (pct = ×100), hint]
    dau: ['traffic', 'users', '', 'users active on a typical day'],
    writesPerUser: ['traffic', 'a day', '', 'actions that store data, per user'],
    readsPerUser: ['traffic', 'a day', '', 'actions that read data, per user'],
    writesPerDay: ['traffic', 'a day', '', ''],
    writesPerMonth: ['traffic', 'a month', '', 'writes a day = this ÷ 30'],
    readsPerWrite: ['traffic', '×', '', 'reads a day = writes a day × this'],
    readsPerDay: ['traffic', 'a day', '', ''],
    peakFactor: ['traffic', '× average', '', 'peak ÷ average: evening, festival sale, match start'],
    writeSize: ['sizes', 'bytes', '', 'payload plus row or object metadata'],
    readSize: ['sizes', 'bytes', '', 'response size; empty = bytes per write'],
    indexOverhead: ['sizes', '%', 'pct', 'extra for indexes and metadata'],
    replication: ['sizes', 'copies', '', 'stored copies (1.5 = erasure coding)'],
    retentionYears: ['sizes', 'years', '', 'storage is cumulative; 0.25 = three months'],
    growthPerYear: ['sizes', '% a year', 'pct', 'yearly growth of writes'],
    cacheFraction: ['cache', '%', 'pct', 'share of a day of read bytes kept hot'],
    cacheItems: ['cache', 'items', '', 'distinct hot items'],
    cacheItemSize: ['cache', 'bytes', '', 'empty = bytes per read'],
    cacheOverhead: ['cache', '×', '', 'keys and data structures'],
    perServerQps: ['servers', 'QPS', '', 'sustainable requests a second per server'],
    targetUtilisation: ['servers', '%', 'pct', 'plan to run this busy at peak'],
    minServers: ['servers', 'servers', '', 'never fewer, for availability'],
    'prices.serverMonth': ['prices', '₹ a month', '', 'one 2 vCPU, 8 GB server'],
    'prices.storageGbMonth': ['prices', '₹ per GB-month', '', 'object storage'],
    'prices.egressGb': ['prices', '₹ per GB', '', 'internet egress'],
    'prices.cacheGbMonth': ['prices', '₹ per GB-month', '', 'in-memory cache'],
  };
  const PRICE_LABEL = { serverMonth: 'Server', storageGbMonth: 'Storage', egressGb: 'Egress', cacheGbMonth: 'Cache memory' };
  const WRITE_MODES = [{ value: 'month', label: 'A month' }, { value: 'day', label: 'A day' }, { value: 'users', label: 'Per user', hint: 'daily users × writes per user' }];
  const READ_MODES = [{ value: 'perWrite', label: 'Per write' }, { value: 'day', label: 'A day' }, { value: 'users', label: 'Per user', hint: 'daily users × reads per user' }];
  const COST_PARTS = [['servers', 'Servers'], ['storage', 'Storage'], ['egress', 'Egress'], ['cache', 'Cache']];
  const FORMULA_GROUPS = [
    ['Traffic', ['writesPerDay', 'readsPerDay', 'writeQps', 'readQps', 'totalQps', 'peakWriteQps', 'peakReadQps', 'peakQps', 'readWriteRatio']],
    ['Storage', ['storageYear1', 'storageByYear', 'storageTotal']],
    ['Bandwidth', ['ingressBps', 'peakIngressBps', 'egressBps', 'peakEgressBps', 'egressGbMonth']],
    ['Cache and servers', ['cacheBytes', 'servers']],
    ['Monthly cost', ['costBreakdown.servers', 'costBreakdown.storage', 'costBreakdown.egress', 'costBreakdown.cache', 'costMonthlyInr']],
  ];

  const inputDef = (name) => E().inputs.find((d) => d.name === name) || null;
  const outputDef = (name) => E().outputs.find((o) => o.name === name) || { name, label: name, unit: 'num' };
  /** Lower-cases the first letter of a label unless it starts an acronym ("Peak total QPS" → "peak total QPS", "QPS per server" stays). */
  const lower = (s) => (s && s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s);
  const labelOf = (name) => (name.startsWith('prices.') ? `${PRICE_LABEL[name.slice(7)]} price` : (inputDef(name) || { label: name }).label);
  function exact(n) {
    if (n == null || !Number.isFinite(n)) return '';
    return n.toLocaleString('en-GB', { maximumFractionDigits: 6 });
  }
  function hintFor(name, v) {
    if (v == null || !Number.isFinite(v)) return '';
    const kind = (inputDef(name) || {}).kind || (name.startsWith('prices.') ? 'price' : '');
    const c = C();
    if (kind === 'bytes' && v >= 1000) return c.fmtBytes(v);
    if (kind === 'count' && v >= 1e5) return `${c.fmtCount(v)} (${c.fmtIndian(v)})`;
    if (name === 'retentionYears' && v < 1) return `about ${Math.round(v * 365)} days`;
    return '';
  }
  function readField(name, text) {
    const t = String(text == null ? '' : text).trim();
    if (!t) return { empty: true };
    const pct = FIELD[name] && FIELD[name][2] === 'pct';
    const n = U.parseNumber(t.replace(/%$/, ''), pct ? '%' : null);
    if (!Number.isFinite(n)) return { error: 'not a number' };
    return { value: pct ? n / 100 : n };
  }
  /** The learner's estimate as a number in the output's own unit. */
  function readAsk(unit, text) {
    const u = ASK_UNIT[unit] || {};
    let t = String(text == null ? '' : text).trim();
    if (!t) return NaN;
    if (u.strip) t = t.replace(u.strip, '').trim();
    if (unit === 'gb') {
      const m = /^(.*?)(tb|pb|mb)?$/i.exec(t.replace(/\s+/g, ''));
      const n = U.parseNumber(m[1]);
      const f = { tb: 1e3, pb: 1e6, mb: 1e-3 }[(m[2] || '').toLowerCase()] || 1;
      return n * f;
    }
    return U.parseNumber(t);
  }
  function presetGroups() {
    const all = (SD.C && SD.C.presets) || {};
    const groups = [['SangamOne products', []], ['Public figures (calibration)', []], ['M1 lab estimation sprint', []], ['Lesson scenarios', []]];
    for (const id of Object.keys(all)) {
      const p = all[id];
      if (id === E().pricePreset || !p || !p.inputs) continue;
      const g = /^sprint-/.test(id) ? 2 : /^m\d\d-/.test(id) ? 3 : p.source ? 1 : 0;
      groups[g][1].push(p);
    }
    return groups.filter((g) => g[1].length);
  }

  function mount(el, config, ctx) {
    const K = SD.wkit;
    const c = C();
    const own = ['preset', 'mode', 'ask'];
    const given = Object.assign({}, config || {});
    const warnings = [];
    const known = new Set(E().inputs.map((d) => d.name));
    for (const k of Object.keys(given)) if (k !== 'id' && !own.includes(k) && !known.has(k)) warnings.push(`estimator: unknown setting "${k}" (ignored)`);
    const presetId = given.preset ? String(given.preset) : '';
    let preset = presetId ? E().preset(presetId) : null;
    if (presetId && !preset) warnings.push(`estimator: preset "${presetId}" is not in COURSE.presets (using the defaults)`);
    const inTryit = !!(el.closest && el.closest('#part-tryit, [data-part="tryit"]'));
    const modeRaw = given.mode != null ? String(given.mode).toLowerCase() : (inTryit ? 'commit' : 'explore');
    const mode = modeRaw === 'commit' ? 'commit' : 'explore';
    if (given.mode != null && !['commit', 'explore'].includes(modeRaw)) warnings.push(`estimator: mode "${given.mode}" is not commit or explore (using ${mode})`);
    // Default output to estimate: the preset's own `ask`, the cache for presets that size it by hot items, else peak QPS.
    const defaultAsk = (p) => (p && Array.isArray(p.ask) && p.ask[0]) || (p && p.inputs && p.inputs.cacheRule === 'items' ? 'cacheBytes' : 'peakQps');
    let ask = given.ask ? String(given.ask) : defaultAsk(preset);
    if (!ASKABLE.includes(ask)) { warnings.push(`estimator: ask "${given.ask}" is not an output that can be estimated (using peakQps)`); ask = 'peakQps'; }
    const id = K.uid('est');
    const st = {
      presetId: preset ? presetId : '', vals: {}, writeMode: 'month', readMode: 'perWrite', cacheRule: 'pareto',
      result: null, error: null, state: 'open', guess: null, committed: null, changedSince: false,
    };
    const prices = () => E().prices().prices;
    function load(inputs, overrides) {
      const inp = Object.assign({}, inputs || {}, overrides || {});
      const d = E().defaults;
      st.vals = {};
      for (const k of Object.keys(FIELD)) {
        if (k.startsWith('prices.')) continue;
        const v = inp[k] != null ? Number(inp[k]) : d[k];
        st.vals[k] = v == null || !Number.isFinite(v) ? null : v;
      }
      const pr = Object.assign({}, prices(), inp.prices || {});
      for (const k of Object.keys(PRICE_LABEL)) st.vals[`prices.${k}`] = Number(pr[k]);
      st.writeMode = inp.writesPerDay != null ? 'day' : inp.writesPerMonth != null ? 'month' : 'users';
      st.readMode = inp.readsPerDay != null ? 'day' : inp.readsPerWrite != null ? 'perWrite' : 'users';
      st.cacheRule = inp.cacheRule ? String(inp.cacheRule).toLowerCase() : 'pareto';
      if (!['pareto', 'items', 'none'].includes(st.cacheRule)) st.cacheRule = 'pareto';
      if (st.vals.dau == null && (st.writeMode === 'users' || st.readMode === 'users')) st.vals.dau = 1000000;
    }
    /** The estimator inputs that the chosen modes put in effect. */
    function inputs() {
      const v = st.vals;
      const o = {};
      const put = (k) => { if (v[k] != null) o[k] = v[k]; };
      if (st.writeMode === 'users') { put('dau'); o.writesPerUser = v.writesPerUser || 0; }
      else if (st.writeMode === 'day') o.writesPerDay = v.writesPerDay || 0;
      else o.writesPerMonth = v.writesPerMonth || 0;
      if (st.readMode === 'users') { put('dau'); o.readsPerUser = v.readsPerUser || 0; }
      else if (st.readMode === 'day') o.readsPerDay = v.readsPerDay || 0;
      else o.readsPerWrite = v.readsPerWrite || 0;
      ['peakFactor', 'writeSize', 'readSize', 'indexOverhead', 'replication', 'retentionYears', 'growthPerYear', 'cacheOverhead', 'perServerQps', 'targetUtilisation', 'minServers'].forEach(put);
      o.cacheRule = st.cacheRule;
      if (st.cacheRule === 'pareto') put('cacheFraction');
      if (st.cacheRule === 'items') { put('cacheItems'); put('cacheItemSize'); }
      o.prices = {};
      for (const k of Object.keys(PRICE_LABEL)) o.prices[k] = v[`prices.${k}`];
      return o;
    }
    function compute() {
      try { st.result = E().compute(inputs()); st.error = null; } catch (e) { st.result = null; st.error = e.message; }
    }
    const taskId = given.id ? String(given.id) : `${ctx.lessonId || 'sim'}/estimator/${presetId || 'custom'}/${ask}`;

    // ---------------------------------------------------------------- markup
    function fieldHtml(name) {
      const f = FIELD[name];
      const v = st.vals[name];
      const shown = v == null ? '' : exact(f[2] === 'pct' ? Math.round(v * 1e6) / 1e4 : v);
      const def = inputDef(name);
      const placeholder = name === 'readSize' ? 'same as a write' : name === 'cacheItemSize' ? 'same as a read' : '';
      const h = hintFor(name, v);
      return html`<div class="field wk-field ew-field" data-field="${name}"><label class="field-label" for="${id}-${name}">${labelOf(name)}</label>
        <div class="input-group"><input class="input" id="${id}-${name}" data-in="${name}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${shown}" placeholder="${placeholder}" aria-describedby="${id}-${name}-h"><span class="input-addon">${f[1]}</span></div>
        <p class="field-hint" id="${id}-${name}-h"><span class="ew-read" data-read="${name}">${h}</span>${h && f[3] ? ' · ' : ''}${f[3] || (def && def.help) || ''}</p></div>`;
    }
    function segHtml(name, label, options, value) {
      return SD.ui.segmented({ name: `${id}-${name}`, label, options, value, size: 'sm', hideLabel: false, cls: 'ew-seg' });
    }
    function groupHtml(g) {
      let body;
      if (g.id === 'traffic') {
        const w = st.writeMode === 'users' ? ['writesPerUser'] : st.writeMode === 'day' ? ['writesPerDay'] : ['writesPerMonth'];
        const r = st.readMode === 'users' ? ['readsPerUser'] : st.readMode === 'day' ? ['readsPerDay'] : ['readsPerWrite'];
        const users = st.writeMode === 'users' || st.readMode === 'users';
        body = html`<div class="ew-modes">${segHtml('wmode', 'Writes are given', WRITE_MODES, st.writeMode)}${segHtml('rmode', 'Reads are given', READ_MODES, st.readMode)}</div>
          <div class="wk-form-grid">${users ? fieldHtml('dau') : ''}${w.map(fieldHtml)}${r.map(fieldHtml)}${fieldHtml('peakFactor')}</div>`;
      } else if (g.id === 'sizes') {
        body = html`<div class="wk-form-grid">${['writeSize', 'readSize', 'indexOverhead', 'replication', 'retentionYears', 'growthPerYear'].map(fieldHtml)}</div>`;
      } else if (g.id === 'cache') {
        const rule = [{ value: 'pareto', label: 'Share of reads' }, { value: 'items', label: 'Hot items' }, { value: 'none', label: 'No cache' }];
        const list = st.cacheRule === 'pareto' ? ['cacheFraction', 'cacheOverhead'] : st.cacheRule === 'items' ? ['cacheItems', 'cacheItemSize', 'cacheOverhead'] : [];
        body = html`<div class="ew-modes">${segHtml('crule', 'Size the cache by', rule, st.cacheRule)}</div>${list.length ? html`<div class="wk-form-grid">${list.map(fieldHtml)}</div>` : html`<p class="wk-muted wk-small">No cache: every read goes to the store.</p>`}`;
      } else if (g.id === 'servers') {
        body = html`<div class="wk-form-grid">${['perServerQps', 'targetUtilisation', 'minServers'].map(fieldHtml)}</div>`;
      } else {
        const src = E().prices().source;
        const pp = E().preset(E().pricePreset);
        body = html`<div class="wk-form-grid">${Object.keys(PRICE_LABEL).map((k) => fieldHtml(`prices.${k}`))}</div><p class="wk-muted wk-small ew-price-src">Rough list prices, not quotes${pp && pp.checked ? html` (checked ${U.fmtDate(pp.checked, { weekday: false })})` : ''}: ${pp && pp.title ? pp.title : src}.</p>`;
      }
      return html`<details class="ew-group" data-group="${g.id}"${raw(g.open ? ' open' : '')}><summary class="ew-group-sum"><span>${g.title}</span><span class="ew-group-meta" data-meta="${g.id}"></span></summary><div class="ew-group-body">${body}</div></details>`;
    }
    function scenarioHtml() {
      const p = st.presetId ? E().preset(st.presetId) : null;
      if (!p) return html`<p class="wk-intro">Your own scenario: change any input. Defaults: peak factor 3, 1,000 bytes a write, 30% index overhead, 3 copies, 5 years, a cache of 20% of a day's read bytes, 1,000 QPS per server at 60% busy.</p>`;
      const checked = p.checked ? U.fmtDate(p.checked, { weekday: false }) : '';
      return html`<div class="ew-scenario"><p class="ew-scenario-title">${p.title || st.presetId}</p>${p.prompt ? html`<p class="ew-scenario-text">${p.prompt}</p>` : ''}${p.note ? html`<p class="ew-scenario-note">${p.note}</p>` : ''}
        ${p.source ? html`<p class="ew-source">${SD.ui.icon('info', { size: 14 })}<span>Source: ${p.url ? html`<a href="${p.url}" target="_blank" rel="noopener noreferrer" data-ext="1" class="ext">${p.source}<span class="visually-hidden"> (opens in a new tab)</span></a>` : p.source}${checked ? `, checked ${checked}` : ''}.</span></p>` : ''}</div>`;
    }
    function presetSelect() {
      const groups = presetGroups();
      return html`<div class="field wk-field ew-preset"><label class="field-label" for="${id}-preset">Scenario</label><select class="select" id="${id}-preset" data-act="preset"><option value=""${raw(st.presetId ? '' : ' selected')}>Your own numbers</option>${groups.map((g) => html`<optgroup label="${g[0]}">${g[1].map((p) => html`<option value="${p.id}"${raw(p.id === st.presetId ? ' selected' : '')}>${p.title || p.id}</option>`)}</optgroup>`)}</select></div>`;
    }
    function askOptions() {
      return ASKABLE.map((n) => ({ value: n, label: outputDef(n).label }));
    }
    function predictHtml() {
      const od = outputDef(ask);
      const u = ASK_UNIT[od.unit] || {};
      const q = st.state === 'open'
        ? html`<p class="wk-predict-q" id="${id}-q">Read the scenario and the inputs, then commit your estimate. The numbers stay hidden until you do.</p>`
        : '';
      if (st.state === 'open') {
        return html`<div class="wk-predict-head"><span class="wk-predict-icon" aria-hidden="true">${SD.ui.icon('tip', { size: 18 })}</span><div class="wk-predict-text"><p class="wk-predict-title" id="${id}-t">Estimate first</p>${q}</div></div>
          <form class="wk-predict-form" data-act="commit-form" novalidate aria-labelledby="${id}-t" aria-describedby="${id}-q">
            <div class="wk-predict-fields ew-ask-fields">
              ${mode === 'explore' ? html`<div class="field wk-field"><label class="field-label" for="${id}-ask">Output to estimate</label><select class="select" id="${id}-ask" data-act="ask">${askOptions().map((o) => html`<option value="${o.value}"${raw(o.value === ask ? ' selected' : '')}>${o.label}</option>`)}</select></div>` : html`<p class="ew-ask-fixed"><span class="wk-muted">Estimate:</span> <strong>${od.label}</strong></p>`}
              <div class="field wk-field"><label class="field-label" for="${id}-guess">Your estimate</label><div class="input-group"><input class="input" id="${id}-guess" data-act="guess" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="for example ${u.example || '100'}" aria-describedby="${id}-gread ${id}-err"${raw(st.guessText ? ` value="${U.esc(st.guessText)}"` : '')}>${u.addon ? html`<span class="input-addon">${u.addon}</span>` : ''}</div><p class="field-hint" id="${id}-gread" data-gread>${u.note || 'Numbers such as 2.5k, 3 million or 1.5 lakh work.'}</p></div>
            </div>
            <p class="wk-predict-error" id="${id}-err" role="alert" hidden></p>
            <div class="wk-predict-actions">${SD.ui.button({ label: 'Commit estimate', kind: 'primary', size: 'sm', icon: 'check', type: 'submit', testid: 'ew-commit' })}${mode === 'explore' ? SD.ui.button({ label: 'Show the numbers without estimating', kind: 'ghost', size: 'sm', act: 'skip' }) : ''}</div>
          </form>`;
      }
      const mine = st.state === 'skipped'
        ? html`<p class="wk-predict-mine">${SD.ui.icon('arrow-right', { size: 16 })}<span>No estimate this time: the numbers are shown below.</span></p>`
        : html`<p class="wk-predict-mine">${SD.ui.icon('check', { size: 16 })}<span>Your estimate of the ${lower(od.label)}: <strong>${E().format(ask, st.guess)}</strong></span></p>`;
      return html`<div class="wk-predict-head"><span class="wk-predict-icon" aria-hidden="true">${SD.ui.icon('tip', { size: 18 })}</span><div class="wk-predict-text"><p class="wk-predict-title" id="${id}-t">Estimate first</p>${mine}</div></div>
        <div class="wk-predict-result" data-verdict aria-live="polite"></div>
        <div class="wk-predict-actions">${SD.ui.button({ label: 'Estimate again', kind: 'secondary', size: 'sm', icon: 'reset', act: 'again', testid: 'ew-again' })}</div>`;
    }
    function pricesNote() {
      const d = prices();
      const same = Object.keys(PRICE_LABEL).every((k) => Math.abs(Number(st.vals[`prices.${k}`]) - Number(d[k])) < 1e-9);
      const pp = E().preset(E().pricePreset);
      if (!same) return 'your own prices (Prices group)';
      return `rough list prices from ${E().pricePreset}${pp && pp.checked ? `, checked ${U.fmtDate(pp.checked, { weekday: false })}` : ''}`;
    }
    function bandSvg(guess, value, w) {
      // A log scale around the value: the band is value ÷ 2 … value × 2.
      const W = Math.max(260, Math.round(w || 560));
      const H = 74;
      const pad = 18;
      const g = guess > 0 ? guess : value / 16;
      const lo = Math.min(value / 4, g / 1.5);
      const hi = Math.max(value * 4, g * 1.5);
      const L = Math.log(lo);
      const R = Math.log(hi);
      const X = (v) => pad + ((Math.log(Math.max(v, lo)) - L) / (R - L)) * (W - 2 * pad);
      const f = (v) => E().format(ask, v);
      const x1 = X(value / 2), x2 = X(value * 2), xv = X(value), xg = X(g);
      const ok = guess >= value / 2 && guess <= value * 2;
      const lab = (x, anchor) => (x < 60 ? 'start' : x > W - 60 ? 'end' : anchor);
      // The computed value gets a label under its tick when it does not run into the band-end labels.
      const roomFor = (x, others, chars) => others.every((o) => Math.abs(o - x) > (chars + 14) * 3.4);
      return `<svg class="wk-chart ew-band" width="100%" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Factor-of-two band from ${U.esc(f(value / 2))} to ${U.esc(f(value * 2))}; computed value ${U.esc(f(value))}; your estimate ${U.esc(f(guess))}, ${ok ? 'inside' : 'outside'} the band." focusable="false">` +
        `<line x1="${pad}" x2="${W - pad}" y1="40" y2="40" style="stroke:var(--d-line);stroke-width:1.2"/>` +
        `<rect x="${x1.toFixed(1)}" y="31" width="${(x2 - x1).toFixed(1)}" height="18" rx="4" style="fill:var(--d-ok);fill-opacity:0.16;stroke:var(--d-ok);stroke-width:1.2"/>` +
        `<text x="${x1.toFixed(1)}" y="64" text-anchor="${lab(x1, 'middle')}" class="wk-ch-tick">÷2 ${U.esc(f(value / 2))}</text>` +
        `<text x="${x2.toFixed(1)}" y="64" text-anchor="${lab(x2, 'middle')}" class="wk-ch-tick">×2 ${U.esc(f(value * 2))}</text>` +
        `<line x1="${xv.toFixed(1)}" x2="${xv.toFixed(1)}" y1="27" y2="53" style="stroke:var(--d-ink);stroke-width:2.4"/>` +
        `<path d="M${xg.toFixed(1)} 26 l-6 -9 h12 z" style="fill:${ok ? 'var(--d-ok)' : 'var(--d-hot)'};stroke:var(--d-fill);stroke-width:1"/>` +
        `<text x="${xg.toFixed(1)}" y="12" text-anchor="${lab(xg, 'middle')}" class="wk-ch-value">You: ${U.esc(f(guess))}</text>` +
        (roomFor(xv, [x1, x2], f(value).length + 2) ? `<text x="${xv.toFixed(1)}" y="64" text-anchor="middle" class="wk-ch-value">= ${U.esc(f(value))}</text>` : '') +
        '</svg>';
    }
    function askDriver(r) {
      // Doubles each input in effect and measures the asked output: the input that moves it most.
      const base = E().value(r, ask);
      if (!(base > 0)) return null;
      const inp = inputs();
      const rows = [];
      for (const s of r.sensitivity) {
        let v;
        try { v = E().value(E().compute(Object.assign({}, inp, { [s.input]: s.to })), ask); } catch (e) { continue; }
        rows.push({ input: s.input, from: s.from, to: s.to, factor: v / base, value: v });
      }
      const w = (x) => Math.abs(Math.log(x.factor > 0 ? x.factor : 1e-12));
      rows.sort((a, b) => w(b) - w(a));
      if (!rows.length || w(rows[0]) < 1e-9) return { rows, top: [] };
      const top = rows.filter((x) => Math.abs(w(x) - w(rows[0])) < 1e-6);
      return { rows, top };
    }
    const inputText = (name, v) => {
      const kind = (inputDef(name) || {}).kind;
      if (kind === 'fraction') return c.fmtPct(v);
      if (kind === 'bytes') return c.fmtBytes(v);
      if (kind === 'count') return c.fmtCount(v);
      return c.fmtNum(v, 4);
    };
    const joinOr = (arr) => (arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} or ${arr[arr.length - 1]}`);
    function verdictHtml() {
      const r = st.committed;
      if (!r) return '';
      const od = outputDef(ask);
      const value = E().value(r.result, ask);
      const chk = E().check(st.guess, value);
      const ratio = chk.ratio;
      const how = ratio == null ? '' : ratio >= 1 ? `${c.fmtNum(ratio, 2)} times the computed value` : `${c.fmtNum(1 / ratio, 2)} times smaller than the computed value`;
      const drv = r.askDriver;
      const drvText = drv && drv.top.length
        ? html`<p><strong>The input that moved it most:</strong> doubling ${joinOr(drv.top.map((x) => `${lower(labelOf(x.input))} (${inputText(x.input, x.from)} → ${inputText(x.input, x.to)})`))} multiplies the ${lower(od.label)} by ${c.fmtNum(drv.top[0].factor, 3)}${drv.top.length > 1 ? ' each' : ''}.</p>`
        : '';
      const formula = r.result.formulas.find((f) => f.name === ask);
      return html`<div class="wk-verdict ${chk.ok ? 'wk-verdict-ok' : 'wk-verdict-off'}" data-testid="ew-verdict">${SD.ui.icon(chk.ok ? 'check-circle' : 'alert', { size: 18 })}<div>
        <p class="wk-verdict-title">${chk.ok ? 'Inside the factor-of-two band' : 'Outside the factor-of-two band'}</p>
        <p>You said <strong>${E().format(ask, st.guess)}</strong>; the arithmetic gives <strong>${E().format(ask, value)}</strong>${how ? `, so your number is ${how}` : ''}. The band runs from ${E().format(ask, chk.low)} to ${E().format(ask, chk.high)}${chk.ok ? ': close enough for a design round, where a factor of two rarely changes the design.' : ': in a design round, a miss this size can change the design, so check the formula below.'}</p>
        ${formula ? html`<p class="ew-formula-inline"><span class="wk-muted">Formula:</span> <code>${formula.formula}</code></p>` : ''}
        ${drvText}
        <div class="ew-band-box" data-band></div>
      </div></div>`;
    }
    function outputsHtml() {
      const r = st.result;
      if (st.state === 'open') {
        return html`<div class="ew-locked" data-testid="ew-locked">${SD.ui.icon('lock', { size: 20 })}<div><p class="ew-locked-title">The numbers appear after your estimate</p><p class="wk-muted wk-small">Average and peak QPS, storage by year, bandwidth, cache memory, servers and the monthly cost in rupees, each with its formula.</p></div></div>`;
      }
      if (!r) return html`<div class="wk-verdict wk-verdict-off" role="alert">${SD.ui.icon('alert', { size: 18 })}<div><p class="wk-verdict-title">These inputs cannot be computed</p><p>${st.error || ''}</p></div></div>`;
      const f = (n) => E().format(n, E().value(r, n));
      const yrs = r.resolved.retentionYears;
      const tiles = [
        { id: 'peakQps', label: 'Peak QPS', value: c.fmtQps(r.peakQps), sub: `average ${c.fmtQps(r.totalQps)}`, icon: 'bolt' },
        { id: 'storageTotal', label: `Storage after ${c.fmtNum(yrs, 3)} year${yrs === 1 ? '' : 's'}`, value: c.fmtBytes(r.storageTotal), sub: `year 1: ${c.fmtBytes(r.storageYear1)}`, icon: 'database' },
        { id: 'peakEgressBps', label: 'Peak egress', value: c.fmtBytesPerSec(r.peakEgressBps), sub: c.fmtBitsPerSec(r.peakEgressBps * 8), icon: 'network' },
        { id: 'cacheBytes', label: 'Cache memory', value: c.fmtBytes(r.cacheBytes), sub: st.cacheRule === 'none' ? 'no cache' : st.cacheRule === 'items' ? 'hot items rule' : 'share of reads rule', icon: 'layers' },
        { id: 'servers', label: 'Servers', value: c.fmtNum(r.servers), sub: `at ${c.fmtNum(r.resolved.perServerQps)} QPS, ${c.fmtPct(r.resolved.targetUtilisation)} busy`, icon: 'server' },
        { id: 'costMonthlyInr', label: 'Monthly cost', value: c.fmtInr(r.costMonthlyInr), sub: 'rough list prices', icon: 'flag' },
      ].map((t) => (t.id === ask ? Object.assign(t, { tone: 'blue', sub: `${t.sub} · you estimated this` }) : t));
      const cb = r.costBreakdown;
      const total = r.costMonthlyInr || 1;
      const costRows = COST_PARTS.map(([k, label]) => ({ k, label, v: cb[k], share: cb[k] / total }));
      const drv = r.driver;
      const drvLine = drv && drv.input
        ? html`Doubling <strong>${lower(labelOf(drv.input))}</strong> (${inputText(drv.input, drv.from)} → ${inputText(drv.input, drv.to)}) multiplies the monthly cost by <strong>${c.fmtNum(drv.factor, 3)}</strong> (${c.fmtInr(r.costMonthlyInr)} → ${c.fmtInr(drv.costMonthlyInr)}).`
        : html`No single input changes the monthly cost when doubled.`;
      const sens = r.sensitivity.filter((s) => Math.abs(s.factor - 1) > 1e-9).slice(0, 4);
      const byName = new Map(r.formulas.map((x) => [x.name, x]));
      return html`
        ${st.changedSince && st.committed ? html`<p class="ew-changed" role="status">${SD.ui.icon('info', { size: 14 })}<span>You changed inputs after your estimate; the results below are for the new inputs.</span></p>` : ''}
        ${SD.wkit.stats(tiles)}
        <div class="ew-two">
          <div class="wk-panel ew-chart-panel"><p class="wk-section-title">Storage by year (cumulative)</p><div class="wk-chart-box" data-chart="storage"></div></div>
          <div class="wk-panel ew-cost-panel"><p class="wk-section-title">Monthly cost: ${c.fmtInr(r.costMonthlyInr)}</p>
            <ul class="ew-cost" role="list">${costRows.map((x) => html`<li class="ew-cost-row"><span class="ew-cost-label">${x.label}</span><span class="ew-cost-bar" aria-hidden="true"><span class="ew-cost-fill ew-cost-${x.k}" style="width:${(Math.max(0, x.share) * 100).toFixed(1)}%"></span></span><span class="ew-cost-val">${c.fmtInr(x.v)} <span class="wk-muted">(${c.fmtPct(x.share, 2)})</span></span></li>`)}</ul>
            <p class="wk-small ew-driver"><strong>What moves the cost most:</strong> ${drvLine}</p>
            ${sens.length > 1 ? html`<p class="wk-small wk-muted">Doubling one input at a time: ${sens.map((s, i) => html`${i ? '; ' : ''}${lower(labelOf(s.input))} × ${c.fmtNum(s.factor, 3)}`)}.</p>` : ''}
          </div>
        </div>
        <details class="ew-formulas" open><summary class="ew-group-sum"><span>Every output with its formula</span></summary>
          <div class="ew-formula-groups">${FORMULA_GROUPS.map(([title, names]) => html`<section class="ew-fgroup"><p class="wk-section-title">${title}</p><dl class="ew-flist">${names.filter((n) => byName.has(n)).map((n) => {
            const x = byName.get(n);
            return html`<div class="ew-frow${n === ask ? ' is-ask' : ''}" data-out="${n}"><dt>${x.label}${n === ask ? html` ${SD.ui.badge('your estimate', 'blue')}` : ''}</dt><dd><span class="ew-fval">${x.display}</span><code class="ew-ftext">${x.formula}</code></dd></div>`;
          })}</dl></section>`)}</div>
          <p class="wk-small wk-muted">Prices: ${pricesNote()}. Decimal units (1 KB = 1,000 bytes), as in interviews.${r.warnings.length ? ` Notes: ${r.warnings.join('; ')}.` : ''}</p>
        </details>`;
    }

    // ---------------------------------------------------------------- drawing
    let widthObs = null;
    function drawCharts() {
      const r = st.result;
      const box = el.querySelector('[data-chart="storage"]');
      if (box && r) {
        const w = box.clientWidth || 300;
        const bars = r.storageByYear.map((v, i) => ({ label: `Year ${i + 1}`, value: v, text: c.fmtBytes(v), tone: 'accent' }));
        const partial = r.resolved.retentionYears % 1 > 1e-9;
        if (partial && bars.length) bars[bars.length - 1].label = `End (${c.fmtNum(r.resolved.retentionYears, 3)} y)`;
        box.innerHTML = SD.wkit.barChart({ width: w, height: 190, title: 'Storage by year', desc: `Cumulative storage: ${bars.map((b) => `${b.label} ${b.text}`).join(', ')}.`, y: { label: 'Bytes stored (all copies)', fmt: (v) => (v ? c.fmtBytes(v, 2) : '0') }, bars });
      }
      const band = el.querySelector('[data-band]');
      if (band && st.committed) {
        const v = E().value(st.committed.result, ask);
        if (Number.isFinite(v) && v > 0) band.innerHTML = bandSvg(st.guess, v, band.clientWidth || 480);
      }
    }
    function drawOutputs() {
      el.querySelector('[data-out-box]').innerHTML = String(outputsHtml());
      drawCharts();
    }
    function drawPredict() {
      const box = el.querySelector('[data-predict]');
      box.dataset.state = st.state;
      box.innerHTML = String(predictHtml());
      const v = box.querySelector('[data-verdict]');
      if (v && st.state === 'committed') { v.innerHTML = String(verdictHtml()); drawCharts(); }
    }
    function drawInputs() {
      const box = el.querySelector('[data-inputs]');
      const open = new Map(U.$$('details.ew-group', box).map((d) => [d.dataset.group, d.open]));
      box.innerHTML = String(html`${GROUPS.map((g) => groupHtml(open.has(g.id) ? Object.assign({}, g, { open: open.get(g.id) }) : g))}`);
      metas();
    }
    function metas() {
      const r = st.result;
      const set = (g, t) => { const m = el.querySelector(`[data-meta="${g}"]`); if (m) m.textContent = t; };
      if (!r) return;
      set('traffic', `${c.fmtCount(r.writesPerDay)} writes, ${c.fmtCount(r.readsPerDay)} reads a day`);
      set('sizes', `${c.fmtBytes(r.resolved.writeSize)} a write, ${c.fmtNum(r.resolved.retentionYears, 3)} y`);
      set('cache', st.cacheRule === 'none' ? 'none' : st.cacheRule === 'items' ? `${c.fmtCount(r.resolved.cacheItems || 0)} items` : `${c.fmtPct(r.resolved.cacheFraction)} of reads`);
      set('servers', `${c.fmtNum(r.resolved.perServerQps)} QPS each`);
      set('prices', `${c.fmtInr(r.prices.serverMonth)} a server`);
    }
    function render() {
      el.innerHTML = String(html`<div class="wk ew" data-testid="widget-estimator" data-mode="${mode}">
        <div class="wk-top">${presetSelect()}${SD.wkit.honest(el, { label: 'Real arithmetic', model: 'SDEstimator.compute: the same arithmetic you would write on the board, simplified on purpose (MODELS.md §2).', assumptions: [
          'Averages are spread over 86,400 seconds a day; the peak is the average times the peak factor.',
          'Storage counts every write for the whole retention: write size × (1 + index overhead) × copies, adding each year (with growth).',
          'Cache memory: a share of one day of read bytes (or hot items × item size), times an overhead for keys and data structures.',
          'Servers: peak QPS ÷ (QPS per server × target utilisation), rounded up, never below the minimum.',
          'Cost: rough on-demand list prices in rupees (servers, first-year storage, egress, cache), not quotes. Decimal units: 1 KB = 1,000 bytes.',
        ] })}</div>
        ${SD.wkit.devNote(warnings)}
        <div data-scenario>${scenarioHtml()}</div>
        <div class="wk-cols ew-cols">
          <form class="ew-inputs" data-inputs novalidate aria-label="Estimator inputs"></form>
          <div class="ew-right">
            <section class="wk-predict ew-predict" data-predict data-testid="ew-predict" aria-label="Your estimate"></section>
            <div class="ew-out" data-out-box aria-live="off"></div>
          </div>
        </div>
      </div>`);
      drawInputs();
      drawPredict();
      drawOutputs();
      if (widthObs) widthObs.stop();
      widthObs = SD.wkit.observeWidth(el.querySelector('.ew'), () => drawCharts());
    }
    function refreshOutputs() {
      compute();
      metas();
      if (st.state !== 'open') drawOutputs();
    }
    function applyPreset(pid) {
      st.presetId = pid;
      const p = pid ? E().preset(pid) : null;
      load(p ? p.inputs : { dau: 1000000, writesPerUser: 1, readsPerUser: 10 });
      if (!given.ask && mode === 'explore') { const d = defaultAsk(p); if (ASKABLE.includes(d)) ask = d; }
      st.state = 'open';
      st.committed = null;
      st.guess = null;
      st.guessText = '';
      st.changedSince = false;
      compute();
      el.querySelector('[data-scenario]').innerHTML = String(scenarioHtml());
      drawInputs();
      drawPredict();
      drawOutputs();
    }

    // ---------------------------------------------------------------- events
    function commit(skip) {
      if (skip) {
        st.state = 'skipped';
        compute();
        drawPredict();
        drawOutputs();
        SD.ui.announce('The numbers are shown below the inputs.');
        return;
      }
      const inp = el.querySelector(`#${id}-guess`);
      const err = el.querySelector(`#${id}-err`);
      const od = outputDef(ask);
      const g = readAsk(od.unit, inp.value);
      if (!Number.isFinite(g) || g < 0) {
        err.hidden = false;
        err.textContent = `Enter a number for ${lower(od.label)}, for example ${(ASK_UNIT[od.unit] || {}).example || '100'}.`;
        inp.setAttribute('aria-invalid', 'true');
        inp.focus();
        return;
      }
      compute();
      if (!st.result) {
        err.hidden = false;
        err.textContent = `Fix the inputs first: ${st.error}`;
        return;
      }
      st.guess = g;
      st.guessText = inp.value;
      st.committed = { result: st.result, askDriver: askDriver(st.result) };
      st.state = 'committed';
      st.changedSince = false;
      const value = E().value(st.result, ask);
      const ok = E().check(g, value).ok;
      if (ctx && typeof ctx.log === 'function') ctx.log(ok);
      try { SD.store.update((d) => { d.estimates = d.estimates || {}; d.estimates[taskId] = { value: g, at: new Date().toISOString(), ok }; }, { estimate: taskId }); } catch (e) { /* storage problems are reported by the store */ }
      drawPredict();
      drawOutputs();
      const t = el.querySelector('.wk-predict-mine');
      if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
      if (ctx && typeof ctx.onCommit === 'function') ctx.onCommit({ value: g, ok, ask });
    }
    const offs = [
      U.on(el, 'submit', '[data-act="commit-form"]', (e) => { e.preventDefault(); commit(false); }),
      U.on(el, 'submit', '[data-inputs]', (e) => e.preventDefault()),
      U.on(el, 'click', '[data-act="skip"]', () => commit(true)),
      U.on(el, 'click', '[data-act="again"]', () => {
        st.state = 'open';
        st.committed = null;
        st.changedSince = false;
        drawPredict();
        drawOutputs();
        const g = el.querySelector(`#${id}-guess`);
        if (g) g.focus();
      }),
      U.on(el, 'change', '[data-act="preset"]', (e, s) => applyPreset(s.value)),
      U.on(el, 'change', '[data-act="ask"]', (e, s) => {
        ask = s.value;
        const keep = el.querySelector(`#${id}-guess`);
        st.guessText = keep ? keep.value : '';
        drawPredict();
        const g = el.querySelector(`#${id}-ask`);
        if (g) g.focus();
      }),
      U.on(el, 'input', '[data-act="guess"]', (e, inp) => {
        const od = outputDef(ask);
        const g = readAsk(od.unit, inp.value);
        const out = el.querySelector('[data-gread]');
        inp.removeAttribute('aria-invalid');
        const err = el.querySelector(`#${id}-err`);
        if (err) err.hidden = true;
        if (out) out.textContent = inp.value.trim() ? (Number.isFinite(g) ? `Read as ${E().format(ask, g)}.` : 'Not a number yet.') : ((ASK_UNIT[od.unit] || {}).note || 'Numbers such as 2.5k, 3 million or 1.5 lakh work.');
      }),
      U.on(el, 'input', '[data-in]', (e, inp) => {
        const name = inp.dataset.in;
        const r = readField(name, inp.value);
        const def = inputDef(name);
        let bad = !!r.error;
        if (!bad && r.value != null && def) bad = (def.min != null && r.value < def.min) || (def.max != null && r.value > def.max);
        if (!bad && r.value != null && name.startsWith('prices.')) bad = r.value < 0;
        inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
        const read = el.querySelector(`[data-read="${CSS.escape(name)}"]`);
        if (bad) { if (read) read.textContent = r.error ? 'Not a number' : `Out of range${def && def.min != null ? ` (at least ${def.min})` : ''}`; return; }
        if (r.empty) st.vals[name] = ['readSize', 'cacheItems', 'cacheItemSize', 'dau'].includes(name) ? null : (E().defaults[name] != null ? E().defaults[name] : 0);
        else st.vals[name] = r.value;
        if (read) read.textContent = hintFor(name, st.vals[name]);
        if (st.committed) st.changedSince = true;
        refreshOutputs();
      }),
      U.on(el, 'change', '.ew-seg input[type="radio"]', (e, inp) => {
        const kind = inp.name.slice(id.length + 1);
        const v = st.vals;
        const wpd = st.result ? st.result.writesPerDay : 0;
        const rpd = st.result ? st.result.readsPerDay : 0;
        if (kind === 'wmode') {
          st.writeMode = inp.value;
          if (inp.value === 'day') v.writesPerDay = Math.round(wpd * 1000) / 1000;
          if (inp.value === 'month') v.writesPerMonth = Math.round(wpd * 30);
          if (inp.value === 'users') { if (v.dau == null) v.dau = 1000000; v.writesPerUser = Math.round((wpd / v.dau) * 1e4) / 1e4; }
        } else if (kind === 'rmode') {
          st.readMode = inp.value;
          if (inp.value === 'day') v.readsPerDay = Math.round(rpd * 1000) / 1000;
          if (inp.value === 'perWrite') v.readsPerWrite = wpd > 0 ? Math.round((rpd / wpd) * 1e4) / 1e4 : 1;
          if (inp.value === 'users') { if (v.dau == null) v.dau = 1000000; v.readsPerUser = Math.round((rpd / v.dau) * 1e4) / 1e4; }
        } else if (kind === 'crule') {
          st.cacheRule = inp.value;
          if (inp.value === 'items' && v.cacheItems == null) v.cacheItems = 1000000;
        }
        if (st.committed) st.changedSince = true;
        compute();
        drawInputs();
        const again = el.querySelector(`input[name="${inp.name}"][value="${inp.value}"]`);
        if (again) again.focus();
        if (st.state !== 'open') drawOutputs();
      }),
    ];

    load(preset ? preset.inputs : null, Object.fromEntries(Object.keys(given).filter((k) => known.has(k)).map((k) => [k, given[k]])));
    if (!preset && !Object.keys(given).some((k) => known.has(k))) load({ dau: 1000000, writesPerUser: 1, readsPerUser: 10 });
    compute();
    if (st.error && warnings.indexOf(st.error) < 0) warnings.push(`estimator: ${st.error}`);
    render();
    return {
      destroy() { offs.forEach((f) => f()); if (widthObs) widthObs.stop(); },
      // test hooks
      _state: () => ({ mode, ask, state: st.state, result: st.result, guess: st.guess }),
    };
  }

  SD.widgets.register('estimator', { title: 'Estimation calculator', label: 'Real arithmetic', mount });
})(typeof window !== 'undefined' ? window : globalThis);
