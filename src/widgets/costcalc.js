/* Cost and latency calculator (lessons 2.5 and 12.7). Reads the dated price table from the model matrix
 * (ctx.matrix) and the dated exchange rate (ctx.facts['fx.usd_inr']); all arithmetic runs in the browser.
 * The pure functions live in GA.costcalc so that tests/unit/widgets/costcalc.test.mjs can check the worked
 * examples without a browser. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA) return;

  // ------------------------------------------------------------------ pure arithmetic (unit-tested)
  /** Batch discount as a fraction (0.5 for "50% off ...") parsed from a matrix entry's `batch` text. */
  function batchDiscount(model) {
    const m = /(\d+(?:\.\d+)?)\s*%\s*off/i.exec(String((model && model.batch) || ''));
    return m ? Number(m[1]) / 100 : 0;
  }

  /** Cost of one request on one model, in USD. Prices are USD per 1M tokens.
   *  p = {input, cached_input, output}; r = {tokensIn, tokensOut, cachedShare (0-1), batchShare (0-1), discount}. */
  function requestCost(p, r) {
    const cached = r.tokensIn * clamp01(r.cachedShare);
    const fresh = r.tokensIn - cached;
    const cachedPrice = p.cached_input == null ? p.input : p.cached_input;
    const parts = {
      input: (fresh * p.input) / 1e6,
      cached: (cached * cachedPrice) / 1e6,
      output: (r.tokensOut * p.output) / 1e6,
    };
    const full = parts.input + parts.cached + parts.output;
    // Batch jobs pay (1 - discount) of the price; only the batch share of traffic gets it.
    const factor = 1 - clamp01(r.batchShare) * clamp01(r.discount || 0);
    return { usd: full * factor, parts: { input: parts.input * factor, cached: parts.cached * factor, output: parts.output * factor } };
  }

  /** Daily and monthly cost for a routing split between a primary model and an optional second model.
   *  s = {requestsPerDay, tokensIn, tokensOut, cachedShare, batchShare, routeShare (0-1 to model B), days}. */
  function totals(priceA, priceB, s, discA, discB) {
    const share = priceB ? clamp01(s.routeShare) : 0;
    const a = requestCost(priceA, { ...s, discount: discA });
    const b = priceB ? requestCost(priceB, { ...s, discount: discB }) : { usd: 0, parts: { input: 0, cached: 0, output: 0 } };
    const perRequest = a.usd * (1 - share) + b.usd * share;
    const perDay = perRequest * s.requestsPerDay;
    return { perRequest, per1000: perRequest * 1000, perDay, perMonth: perDay * (s.days || 30), a, b, share };
  }

  /** Latency budget in milliseconds for one answer (no queueing, no retries). */
  function latency(l) {
    const generate = l.tokensPerSecond > 0 ? (l.tokensOut / l.tokensPerSecond) * 1000 : 0;
    const tools = (l.toolCalls || 0) * (l.toolMs || 0);
    const steps = { retrieval: l.retrievalMs || 0, tools, ttft: l.ttftMs || 0, generate };
    const total = steps.retrieval + steps.tools + steps.ttft + steps.generate;
    const firstVisible = steps.retrieval + steps.tools + steps.ttft;
    return { steps, total, firstVisible };
  }

  function clamp01(x) { x = Number(x) || 0; return x < 0 ? 0 : x > 1 ? 1 : x; }

  const PRESETS = [
    { id: 'launch', label: 'Pravah Mitra launch (RAG answers)', s: { requestsPerDay: 20000, tokensIn: 3500, tokensOut: 300, cachedShare: 0.6, batchShare: 0, routeShare: 0 },
      l: { retrievalMs: 120, toolCalls: 0, toolMs: 0, ttftMs: 700, tokensPerSecond: 60 } },
    { id: 'booking', label: 'Booking agent (3 tool calls per conversation)', s: { requestsPerDay: 5000, tokensIn: 9000, tokensOut: 600, cachedShare: 0.7, batchShare: 0, routeShare: 0 },
      l: { retrievalMs: 0, toolCalls: 3, toolMs: 250, ttftMs: 900, tokensPerSecond: 60 } },
    { id: 'backfill', label: 'Email backfill through the batch API', s: { requestsPerDay: 5000, tokensIn: 1200, tokensOut: 250, cachedShare: 0, batchShare: 1, routeShare: 0 },
      l: { retrievalMs: 0, toolCalls: 0, toolMs: 0, ttftMs: 0, tokensPerSecond: 0 } },
    { id: 'festive', label: 'Festive weekend: 3x traffic, route 70% to the low tier', s: { requestsPerDay: 60000, tokensIn: 3500, tokensOut: 300, cachedShare: 0.6, batchShare: 0, routeShare: 0.7 },
      l: { retrievalMs: 120, toolCalls: 0, toolMs: 0, ttftMs: 700, tokensPerSecond: 60 } },
  ];

  GA.costcalc = { batchDiscount, requestCost, totals, latency, PRESETS };
  if (!GA.widgets) return;

  // ------------------------------------------------------------------ widget
  GA.widgets.register('costcalc', {
    title: 'Cost and latency calculator',
    summary: 'Daily and monthly cost in USD and rupees from the dated price table, plus a latency budget per answer.',
    lesson: 'm02-l5',
    mount(el, ctx) {
      const h = ctx.h;
      const models = ((ctx.matrix && ctx.matrix.models) || []).filter((m) => m.price && Number(m.price.input) > 0 && Number(m.price.output) > 0);
      if (!models.length) { el.appendChild(h('p', { class: 'muted' }, 'The price table is missing from this build.')); return; }
      const fx = (ctx.facts && ctx.facts['fx.usd_inr']) || {};
      const rate = Number(fx.number) || 0;
      const byKey = Object.fromEntries(models.map((m) => [m.key, m]));
      const pick = (k, fallback) => (byKey[k] ? k : fallback);
      const saved = ctx.state.get() || {};
      const st = Object.assign({
        preset: 'launch', modelA: pick('openai.balanced', models[0].key), modelB: pick('google.low', ''), days: 30,
      }, PRESETS[0].s, PRESETS[0].l, saved);

      const num = (key, label, opts) => {
        const id = 'cc-' + key + '-' + Math.random().toString(36).slice(2, 6);
        const inp = h('input', { type: 'number', id, inputmode: 'decimal', min: String(opts.min ?? 0), max: opts.max != null ? String(opts.max) : null, step: String(opts.step ?? 1), value: String(opts.pct ? Math.round(st[key] * 100) : st[key]) });
        inp.addEventListener('input', () => { const v = Number(inp.value); if (!Number.isFinite(v)) return; st[key] = opts.pct ? v / 100 : v; st.preset = ''; presetSel.value = ''; draw(); });
        inputs[key] = { inp, pct: !!opts.pct };
        return h('div', { class: 'field cc-field' }, h('label', { for: id }, label, opts.unit ? h('span', { class: 'muted small' }, ' (' + opts.unit + ')') : null), inp);
      };
      const inputs = {};
      const modelSel = (key, label, allowNone) => {
        const id = 'cc-' + key;
        const sel = h('select', { id }, (allowNone ? [h('option', { value: '' }, 'No routing')] : []).concat(models.map((m) => h('option', { value: m.key, selected: m.key === st[key] }, `${m.name} (${m.provider}, ${m.tier})`))));
        if (allowNone && !st[key]) sel.value = '';
        sel.addEventListener('change', () => { st[key] = sel.value; draw(); });
        return h('div', { class: 'field cc-field' }, h('label', { for: id }, label), sel);
      };
      const presetSel = h('select', { id: 'cc-preset', 'aria-label': 'Worked example' }, [h('option', { value: '' }, 'Custom')].concat(PRESETS.map((p) => h('option', { value: p.id, selected: p.id === st.preset }, p.label))));
      presetSel.addEventListener('change', () => {
        const p = PRESETS.find((x) => x.id === presetSel.value);
        if (!p) return;
        Object.assign(st, p.s, p.l, { preset: p.id });
        for (const [k, o] of Object.entries(inputs)) o.inp.value = String(o.pct ? Math.round(st[k] * 100) : st[k]);
        draw();
      });

      const out = h('div', { class: 'cc-out', 'aria-live': 'polite' });
      const lat = h('div', { class: 'cc-lat' });
      el.appendChild(h('div', { class: 'cc' },
        h('div', { class: 'field cc-field cc-wide' }, h('label', { for: 'cc-preset' }, 'Worked example'), presetSel),
        h('fieldset', { class: 'cc-set' }, h('legend', null, 'Traffic and tokens'),
          num('requestsPerDay', 'Requests per day', { step: 100 }),
          num('tokensIn', 'Input tokens per request', { step: 50 }),
          num('tokensOut', 'Output tokens per request', { step: 10 }),
          num('cachedShare', 'Cached share of input', { pct: true, max: 100, unit: '%' }),
          num('batchShare', 'Batch share of traffic', { pct: true, max: 100, unit: '%' })),
        h('fieldset', { class: 'cc-set' }, h('legend', null, 'Models and routing'),
          modelSel('modelA', 'Primary model'),
          modelSel('modelB', 'Route to', true),
          num('routeShare', 'Share routed', { pct: true, max: 100, unit: '%' })),
        out,
        h('fieldset', { class: 'cc-set' }, h('legend', null, 'Latency budget for one answer'),
          num('retrievalMs', 'Retrieval', { step: 10, unit: 'ms' }),
          num('toolCalls', 'Tool calls', { step: 1 }),
          num('toolMs', 'Per tool call', { step: 10, unit: 'ms' }),
          num('ttftMs', 'Time to first token', { step: 50, unit: 'ms' }),
          num('tokensPerSecond', 'Output speed', { step: 5, unit: 'tokens/s' })),
        lat));

      const usd = (x) => (x < 0.01 && x > 0 ? 'USD ' + x.toFixed(5) : ctx.fmt.usd(x));
      const inr = (x) => {
        if (!rate) return 'n/a';
        const v = x * rate;
        return '₹' + (v < 100 ? v.toFixed(2) : Math.round(v).toLocaleString('en-IN'));
      };

      function draw() {
        const A = byKey[st.modelA] || models[0];
        const B = st.modelB ? byKey[st.modelB] : null;
        const t = totals(A.price, B && B.price, st, batchDiscount(A), B ? batchDiscount(B) : 0);
        out.innerHTML = '';
        const row = (label, v) => h('tr', null, h('th', { scope: 'row' }, label), h('td', { class: 'num' }, usd(v)), h('td', { class: 'num' }, inr(v)));
        out.appendChild(h('div', { class: 'table-wrap' }, h('table', { class: 'cc-table' },
          h('caption', { class: 'small muted' }, 'Estimated cost (Standard tier prices; excludes taxes, retries and long-context surcharges)'),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'Cost item')), h('th', { scope: 'col' }, 'USD'), h('th', { scope: 'col' }, 'Rupees'))),
          h('tbody', null, row('Per request', t.perRequest), row('Per 1,000 requests', t.per1000), row('Per day', t.perDay), row(`Per month (${st.days} days)`, t.perMonth)))));
        const pr = (m) => `${m.name}: input ${ctx.fmt.usd(m.price.input)}, cached ${m.price.cached_input == null ? 'n/a' : ctx.fmt.usd(m.price.cached_input)}, output ${ctx.fmt.usd(m.price.output)} per 1M tokens; batch ${Math.round(batchDiscount(m) * 100)}% off (checked ${m.checked || '?'})`;
        out.appendChild(h('ul', { class: 'small muted cc-notes' },
          h('li', null, pr(A)), B ? h('li', null, pr(B), ` — receives ${Math.round(t.share * 100)}% of requests`) : null,
          h('li', null, rate ? `Rupees at ${fx.value || rate} (checked ${fx.checked || '?'})` : 'Exchange rate missing from this build'),
          h('li', null, `Share of the per-request cost: input ${pct(t.a.parts.input, t.a.usd)}, cached input ${pct(t.a.parts.cached, t.a.usd)}, output ${pct(t.a.parts.output, t.a.usd)} (primary model)`)));
        const L = latency(st);
        lat.innerHTML = '';
        const steps = [['Retrieval', L.steps.retrieval], ['Tool calls', L.steps.tools], ['Time to first token', L.steps.ttft], ['Generating the answer', L.steps.generate]];
        const max = Math.max(1, L.total);
        lat.appendChild(h('div', { class: 'cc-bars', role: 'img', 'aria-label': `Latency budget: ${Math.round(L.total)} ms in total, first words after ${Math.round(L.firstVisible)} ms` },
          steps.map(([label, ms]) => h('div', { class: 'cc-bar' }, h('span', { class: 'small' }, label), h('span', { class: 'cc-track' }, h('span', { class: 'cc-fill', style: `width:${(ms / max) * 100}%` })), h('span', { class: 'small num' }, Math.round(ms) + ' ms')))));
        lat.appendChild(h('p', { class: 'small' }, `First words after about ${Math.round(L.firstVisible)} ms; the full answer after about ${(L.total / 1000).toFixed(1)} s. Streaming shows text from the first token, so the second number matters less than the first.`));
        ctx.state.set({ preset: st.preset, modelA: st.modelA, modelB: st.modelB, requestsPerDay: st.requestsPerDay, tokensIn: st.tokensIn, tokensOut: st.tokensOut, cachedShare: st.cachedShare, batchShare: st.batchShare, routeShare: st.routeShare, retrievalMs: st.retrievalMs, toolCalls: st.toolCalls, toolMs: st.toolMs, ttftMs: st.ttftMs, tokensPerSecond: st.tokensPerSecond });
        ctx.announce(`About ${usd(t.perDay)} per day, ${usd(t.perMonth)} per month`);
      }
      const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) + '%' : '0%');
      draw();
    },
  });
})();
