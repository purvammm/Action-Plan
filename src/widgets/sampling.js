/* Sampling playground (lesson 1.4). Real next-token logits recorded from the small open model for five prompts
 * (top 200 logits plus a histogram of the rest), and an editable toy distribution. All maths runs in the browser. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA || !GA.widgets) return;

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /** Reshape: temperature, then top-k, top-p, min-p. Returns kept tokens with probabilities and the tail mass. */
  function reshape(dist, s) {
    const T = Math.max(0.01, s.temperature);
    const z = dist.top.map((x) => x.l / T);
    const m = Math.max(...z);
    let w = z.map((v) => Math.exp(v - m));
    let tail = (dist.tail || []).reduce((a, [c, n]) => a + n * Math.exp(c / T - m), 0);
    let total = w.reduce((a, b) => a + b, 0) + tail;
    let p = w.map((v) => v / total), tailP = tail / total;
    let keep = p.map(() => true), keepTail = true;
    if (s.greedy) { keep = p.map((_, i) => i === 0); keepTail = false; }
    if (s.topK > 0) { keep = keep.map((k, i) => k && i < s.topK); keepTail = false; }
    if (s.topP < 1) {
      let cum = 0;
      keep = keep.map((k, i) => { const before = cum; cum += p[i]; return k && before < s.topP; });
      if (cum >= s.topP) keepTail = false;
    }
    if (s.minP > 0) { const thr = s.minP * p[0]; keep = keep.map((k, i) => k && p[i] >= thr); keepTail = false; }
    const kp = p.map((v, i) => (keep[i] ? v : 0));
    const sum = kp.reduce((a, b) => a + b, 0) + (keepTail ? tailP : 0);
    const probs = kp.map((v) => v / sum);
    const tp = keepTail ? tailP / sum : 0;
    const kept = keep.filter(Boolean).length + (keepTail ? Math.round((dist.vocab || 0) - dist.top.length) : 0);
    let H = 0; for (const q of probs) if (q > 0) H -= q * Math.log2(q);
    return { probs, tailP: tp, kept, entropy: H, top: probs[0] };
  }

  GA.widgets.register('sampling', {
    title: 'Sampling playground',
    summary: 'Reshape real next-token distributions with temperature, top-k, top-p and min-p, then draw samples.',
    lesson: 'm01-l4',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data;
      if (!d || !d.prompts) { el.appendChild(h('p', { class: 'muted' }, 'Recording missing from this build.')); return; }
      const toy = { prompt: 'Toy distribution (edit the logits)', top: [{ t: ' charge', l: 3 }, { t: ' wait', l: 2.2 }, { t: ' dry', l: 2 }, { t: ' call', l: 1 }, { t: ' ride', l: 0.2 }, { t: ' panic', l: -1 }], tail: [], vocab: 6 };
      const dists = d.prompts.concat([toy]);
      const st = Object.assign({ prompt: 0, temperature: 1, topK: 0, topP: 1, minP: 0, greedy: false, done: {} }, ctx.state.get());
      const slider = (key, label, min, max, step, fmt) => {
        const id = 'sp-' + key + Math.random().toString(36).slice(2, 6);
        const out = h('output', { for: id, class: 'num' });
        const inp = h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step), value: String(st[key]), style: 'width:100%' });
        const set = () => { st[key] = Number(inp.value); out.textContent = fmt(st[key]); draw(); };
        inp.addEventListener('input', set);
        out.textContent = fmt(st[key]);
        return h('div', { class: 'field' }, h('label', { for: id }, label, ' ', out), inp);
      };
      const sel = h('select', { 'aria-label': 'Prompt' }, dists.map((x, i) => h('option', { value: String(i), selected: i === st.prompt }, x.prompt.replace(/\n/g, ' '))));
      const greedy = h('input', { type: 'checkbox', id: 'sp-greedy', checked: st.greedy });
      const bars = h('div', { class: 'samp-bars', role: 'img' });
      const stats = h('p', { class: 'small', 'aria-live': 'polite' });
      const samplesBox = h('p', { class: 'small mono samp-draws' });
      const toyBox = h('div', { class: 'samp-toy', hidden: true });
      const tasks = h('ul', { class: 'samp-tasks' });
      const TASKS = [
        ['three', 'Allow exactly three candidate tokens', (r) => r.kept === 3],
        ['sharp', 'Make the top token\'s probability exceed 0.9 without using top-k or greedy', (r) => r.top > 0.9 && st.topK === 0 && !st.greedy],
        ['nucleus', 'Keep between 20 and 40 candidates using only top-p (top-k off, min-p 0, temperature 1)', (r) => r.kept >= 20 && r.kept <= 40 && st.topK === 0 && st.minP === 0 && st.temperature === 1 && st.topP < 1],
      ];
      function drawToy() {
        toyBox.innerHTML = '';
        toy.top.forEach((x, i) => {
          const inp = h('input', { type: 'number', step: '0.1', value: String(x.l), 'aria-label': `Logit for ${x.t}`, style: 'width:90px' });
          inp.addEventListener('input', () => { toy.top[i].l = Number(inp.value) || 0; toy.top.sort((a, b) => b.l - a.l); draw(); });
          toyBox.appendChild(h('label', { class: 'small', style: 'display:inline-flex;gap:6px;align-items:center;margin:4px 10px 4px 0' }, x.t, inp));
        });
      }
      function draw() {
        const dist = dists[st.prompt];
        toyBox.hidden = dist !== toy;
        const r = reshape(dist, st);
        bars.innerHTML = '';
        const show = 12;
        dist.top.slice(0, show).forEach((x, i) => {
          const p = r.probs[i];
          bars.appendChild(h('div', { class: ['samp-row', p === 0 && 'cut'] }, h('span', { class: 'samp-tok mono' }, JSON.stringify(x.t)),
            h('span', { class: 'samp-bar' }, h('i', { style: { width: `${Math.max(0.5, p * 100)}%` } })), h('span', { class: 'num small' }, p === 0 ? 'filtered' : p.toFixed(3))));
        });
        if (dist.tail && dist.tail.length) bars.appendChild(h('div', { class: ['samp-row', r.tailP === 0 && 'cut'] }, h('span', { class: 'samp-tok' }, `other ${(dist.vocab - dist.top.length).toLocaleString('en-IN')} tokens`),
          h('span', { class: 'samp-bar' }, h('i', { style: { width: `${Math.max(0.5, r.tailP * 100)}%` } })), h('span', { class: 'num small' }, r.tailP === 0 ? 'filtered' : r.tailP.toFixed(3))));
        bars.setAttribute('aria-label', `Top token probability ${r.top.toFixed(3)}, ${r.kept} candidates kept`);
        stats.textContent = `Candidates kept: ${r.kept.toLocaleString('en-IN')} · top token ${(r.top * 100).toFixed(1)}% · entropy of kept tokens ${r.entropy.toFixed(2)} bits${r.tailP ? ' (plus the long tail)' : ''}.`;
        tasks.innerHTML = '';
        for (const [id, label, test] of TASKS) {
          if (test(r) && !st.done[id]) { st.done[id] = true; ctx.announce(`Task done: ${label}`); }
          tasks.appendChild(h('li', { class: st.done[id] ? 'ok-text' : '' }, st.done[id] ? '✓ ' : '○ ', label));
        }
        ctx.state.set({ prompt: st.prompt, temperature: st.temperature, topK: st.topK, topP: st.topP, minP: st.minP, greedy: st.greedy, done: st.done });
        lastR = r;
      }
      let lastR = null, seed = 7;
      const drawBtn = h('button', { type: 'button', class: 'btn small' }, 'Draw 20 samples');
      drawBtn.addEventListener('click', () => {
        const dist = dists[st.prompt], r = lastR, rand = rng(seed++);
        const outs = [];
        for (let n = 0; n < 20; n++) {
          let u = rand(), pick = null;
          for (let i = 0; i < r.probs.length; i++) { u -= r.probs[i]; if (u <= 0) { pick = dist.top[i].t; break; } }
          outs.push(pick == null ? '…(tail)' : pick);
        }
        samplesBox.textContent = `seed ${seed - 1}: ` + outs.map((x) => JSON.stringify(x)).join(' ');
      });
      sel.addEventListener('change', () => { st.prompt = Number(sel.value); samplesBox.textContent = ''; draw(); });
      greedy.addEventListener('change', () => { st.greedy = greedy.checked; draw(); });
      drawToy();
      el.append(h('div', { class: 'field' }, h('span', { class: 'label' }, 'Prompt (next-token distribution recorded from ' + (d.model || 'the model') + ')'), sel), toyBox,
        h('div', { class: 'grid two' }, slider('temperature', 'Temperature', 0.05, 2, 0.05, (v) => v.toFixed(2)), slider('topK', 'Top-k (0 = off)', 0, 50, 1, (v) => (v ? String(v) : 'off')),
          slider('topP', 'Top-p (1 = off)', 0.05, 1, 0.01, (v) => (v >= 1 ? 'off' : v.toFixed(2))), slider('minP', 'Min-p (0 = off)', 0, 0.5, 0.01, (v) => (v ? v.toFixed(2) : 'off'))),
        h('label', { class: 'check-row', for: 'sp-greedy' }, greedy, h('span', null, 'Greedy (always take the top token)')),
        bars, stats, h('div', { class: 'btn-row' }, drawBtn), samplesBox, h('h4', null, 'Tasks (checked automatically)'), tasks,
        h('p', { class: 'small muted' }, `Recorded ${d.recorded} with ${d.model} on CPU (float32). The tail beyond the top 200 tokens is summarised as a histogram, so its probability is approximate.`));
      draw();
    },
  });
})();
