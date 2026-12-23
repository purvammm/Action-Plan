/* Tokeniser explorer (lesson 1.1). Real byte-level BPE trained at build time on the Pravah corpus (8,000 merges,
 * research/scripts/record_m01_widgets.py) plus recorded counts from two production tokenisers. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA || !GA.widgets) return;
  const STAGES = [0, 10, 50, 200, 500, 1000, 2000, 4000, 8000];
  const PRETOK = / ?[^\s]+|\s+/gu;

  function hexBytes(str) { return Array.from(new TextEncoder().encode(str), (b) => b.toString(16).padStart(2, '0')); }
  function show(hex) {
    const bytes = new Uint8Array(hex.match(/../g).map((x) => parseInt(x, 16)));
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/ /g, '␣').replace(/\n/g, '↵'); }
    catch (e) { return '‹' + hex.match(/../g).join(' ') + '›'; } // a partial UTF-8 character
  }

  function makeEncoder(merges) {
    const rank = new Map();
    merges.forEach(([a, b], i) => { const k = a + '|' + b; if (!rank.has(k)) rank.set(k, i); });
    return function encode(text, limit) {
      const out = [];
      for (const word of (text.match(PRETOK) || [])) {
        let sym = hexBytes(word);
        for (;;) {
          let best = -1, bestRank = Infinity;
          for (let i = 0; i < sym.length - 1; i++) {
            const r = rank.get(sym[i] + '|' + sym[i + 1]);
            if (r !== undefined && r < limit && r < bestRank) { bestRank = r; best = i; }
          }
          if (best < 0) break;
          sym = sym.slice(0, best).concat([sym[best] + sym[best + 1]], sym.slice(best + 2));
        }
        out.push(...sym);
      }
      return out;
    };
  }

  GA.widgets.register('tokeniser', {
    title: 'Tokeniser explorer',
    summary: 'Step through byte-level BPE merges on Pravah sentences, predict token counts, and compare with two production tokenisers.',
    lesson: 'm01-l1',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data;
      if (!d || !d.merges) { el.appendChild(h('p', { class: 'muted' }, 'Recording missing from this build.')); return; }
      const encode = makeEncoder(d.merges);
      const st = ctx.state.get();
      let sampleIdx = st.sample || 0, limit = d.merges.length, custom = '';
      const models = ((ctx.matrix && ctx.matrix.models) || []).filter((m) => m.price && m.price.input > 0);

      const sel = h('select', { 'aria-label': 'Sentence' }, d.samples.map((s, i) => h('option', { value: String(i), selected: i === sampleIdx }, `${s.lang === 'hi' ? 'Hindi' : s.lang === 'en' ? 'English' : 'Hinglish'}: ${s.text.slice(0, 48)}…`)),
        h('option', { value: 'custom' }, 'Your own text…'));
      const ta = h('textarea', { rows: '2', hidden: true, 'aria-label': 'Your text', placeholder: 'Type any sentence (English, Hindi or Hinglish)' });
      const range = h('input', { type: 'range', min: '0', max: String(d.merges.length), step: '1', value: String(limit), 'aria-label': 'Merges applied', style: 'width:100%' });
      const rangeLbl = h('span', { class: 'num' });
      const tiles = h('div', { class: 'tok-tiles', role: 'list', 'aria-label': 'Tokens' });
      const count = h('p', { class: 'tok-count', 'aria-live': 'polite' });
      const predict = h('div', { class: 'card tight tok-predict' });
      const compare = h('div');
      const controls = h('div');

      const text = () => (sel.value === 'custom' ? ta.value : d.samples[sampleIdx].text);
      function draw() {
        const toks = encode(text(), limit);
        rangeLbl.textContent = `${limit.toLocaleString('en-IN')} of ${d.merges.length.toLocaleString('en-IN')} merges`;
        tiles.innerHTML = '';
        toks.slice(0, 400).forEach((t) => tiles.appendChild(h('span', { class: 'tok-tile', role: 'listitem', title: t.match(/../g).join(' ') }, show(t))));
        count.textContent = `${toks.length} tokens with ${limit.toLocaleString('en-IN')} merges (${hexBytes(text()).length} bytes before merging).`;
      }
      function drawCompare() {
        compare.innerHTML = '';
        const full = (s) => encode(s.text, d.merges.length).length;
        const priceSel = h('select', { 'aria-label': 'Price model' }, models.map((m, i) => h('option', { value: String(i) }, `${m.name} (USD ${m.price.input} / 1M input)`)));
        const body = h('tbody');
        const drawRows = () => {
          body.innerHTML = '';
          const m = models[Number(priceSel.value) || 0];
          d.samples.forEach((s) => {
            const usd = m ? (s.o200k_base * m.price.input) : 0;
            body.appendChild(h('tr', null, h('td', null, s.lang), h('td', { class: 'small tok-sent' }, s.text.slice(0, 60) + (s.text.length > 60 ? '…' : '')), h('td', { class: 'num' }, String(full(s))), h('td', { class: 'num' }, String(s.o200k_base)), h('td', { class: 'num' }, String(s.qwen)),
              h('td', { class: 'num' }, m ? `USD ${usd.toFixed(2)}` : '—')));
          });
        };
        priceSel.addEventListener('change', drawRows);
        drawRows();
        compare.appendChild(h('h4', null, 'Compare tokenisers (recorded counts)'));
        compare.appendChild(h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Language', 'Sentence', 'Toy BPE (8,000 merges)', 'o200k_base', 'Qwen3.5', 'Input cost per 1M messages (o200k count)'].map((x) => h('th', null, x)))), body)));
        compare.appendChild(h('div', { class: 'field' }, h('span', { class: 'label' }, 'Price the input tokens with (dated model matrix)'), priceSel));
        compare.appendChild(h('p', { class: 'small muted' }, `The toy tokeniser has 256 byte tokens plus ${d.merges.length.toLocaleString('en-IN')} merges learned from ${d.trained_on.replace(/^Pravah course corpus /, 'the course corpus ')}. It was trained on the very documents these sentences come from, so it compresses them unusually well; production vocabularies are far larger (o200k_base about 200,000 entries, Qwen3.5 about 248,000) and trained on general web text.`));
      }
      function drawPredict() {
        predict.innerHTML = '';
        if (sel.value === 'custom') { predict.appendChild(h('p', { class: 'small muted' }, 'Predictions work on the recorded sample sentences.')); return; }
        const s = d.samples[sampleIdx];
        const key = 'p' + sampleIdx, saved = (ctx.state.get().pred || {})[key];
        const inp = h('input', { type: 'number', min: '1', 'aria-label': 'Predicted o200k_base tokens', style: 'width:110px', value: saved != null ? String(saved) : '' });
        const fb = h('span', { class: 'small', 'aria-live': 'polite' });
        const btn = h('button', { type: 'button', class: 'btn small primary' }, 'Commit prediction');
        btn.addEventListener('click', () => {
          const v = Number(inp.value);
          if (!v) { fb.textContent = 'Enter a number first.'; return; }
          const err = Math.abs(v - s.o200k_base) / s.o200k_base;
          fb.textContent = `o200k_base uses ${s.o200k_base} tokens (Qwen3.5: ${s.qwen}). You were ${err <= 0.15 ? 'within 15%: well calibrated.' : `off by ${Math.round(err * 100)}%.`}`;
          const pred = Object.assign({}, ctx.state.get().pred || {}, { [key]: v });
          ctx.state.set({ pred });
          ctx.announce(fb.textContent);
        });
        predict.appendChild(h('p', { class: 'small', style: 'margin:0 0 6px' }, h('strong', null, 'Predict first: '), 'how many tokens will OpenAI\'s o200k_base use for this sentence?'));
        predict.appendChild(h('div', { class: 'btn-row', style: 'margin:0' }, inp, btn, fb));
      }

      sel.addEventListener('change', () => { if (sel.value !== 'custom') { sampleIdx = Number(sel.value); ctx.state.set({ sample: sampleIdx }); } ta.hidden = sel.value !== 'custom'; draw(); drawPredict(); });
      ta.addEventListener('input', () => { custom = ta.value; draw(); });
      range.addEventListener('input', () => { limit = Number(range.value); draw(); });
      el.append(h('div', { class: 'field' }, h('span', { class: 'label' }, 'Sentence'), sel, ta), predict,
        h('div', { class: 'field' }, h('span', { class: 'label' }, 'Merges applied: ', rangeLbl), range), controls, count, tiles, compare);
      ctx.ui.stepper(controls, {
        total: STAGES.length,
        onStep: (i) => { limit = Math.min(STAGES[i], d.merges.length); range.value = String(limit); draw(); },
        onReset: () => { limit = 0; range.value = '0'; draw(); },
        label: (i) => `${STAGES[i]} merges: ${encode(text(), Math.min(STAGES[i], d.merges.length)).length} tokens`,
      });
      draw(); drawPredict(); drawCompare();
      void custom;
    },
  });
})();
