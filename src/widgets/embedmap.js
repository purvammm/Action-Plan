/* Embedding-space map (lesson 4.1). Real embeddings of the 400 Pravah FAQ entries and 60 labelled questions,
 * recorded with the local embedding model (research/scripts/record_embedmap.py), drawn with two 2D projections.
 * The learner predicts a query's nearest entries from the picture, then sees the true top five by cosine
 * similarity in the full space, and how often each projection agrees with it. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA || !GA.widgets) return;
  const NS = 'http://www.w3.org/2000/svg';
  const GROUPS = [
    { id: 'faults', label: 'Faults and software', topics: ['error-codes', 'monsoon', 'bulletins', 'software'] },
    { id: 'money', label: 'Warranty, prices and payments', topics: ['warranty', 'prices', 'payments'] },
    { id: 'power', label: 'Charging, battery and specs', topics: ['charging', 'battery', 'specifications'] },
    { id: 'service', label: 'Service and repairs', topics: ['service-centres', 'booking', 'maintenance', 'roadside', 'tyres', 'brakes'] },
    { id: 'riding', label: 'Riding, safety and features', topics: ['riding', 'safety', 'accessories', 'connectivity'] },
    { id: 'privacy', label: 'Privacy', topics: ['privacy'] },
  ];
  const LANG = { en: 'English', hi: 'Hindi', hinglish: 'Hinglish' };
  const groupOf = (topic) => (GROUPS.find((g) => g.topics.includes(topic)) || GROUPS[0]).id;

  function svgEl(tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function shape(lang, x, y, r, cls) {
    if (lang === 'hi') return svgEl('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, class: cls });
    if (lang === 'hinglish') return svgEl('path', { d: `M${x},${y - r * 1.2} L${x + r * 1.1},${y + r * 0.8} L${x - r * 1.1},${y + r * 0.8} Z`, class: cls });
    return svgEl('circle', { cx: x, cy: y, r, class: cls });
  }

  GA.widgets.register('embedmap', {
    title: 'Embedding-space map',
    summary: 'Predict a question\u2019s nearest FAQ entries from a 2D picture, then compare with the true top five in all dimensions.',
    lesson: 'm04-l1',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data;
      if (!d || !d.docs || !d.queries) { el.appendChild(h('p', { class: 'muted' }, 'Recording missing from this build.')); return; }
      const W = 1000, H = 640, PAD = 24;
      const byId = Object.fromEntries(d.docs.map((x, i) => [x.id, i]));
      const st = Object.assign({ proj: 'umap', q: 0, picks: [], revealed: false, scores: {} }, ctx.state.get() || {});
      st.picks = []; st.revealed = false;
      const projBtns = h('div', { class: 'seg', role: 'group', 'aria-label': 'Projection' });
      const qSel = h('select', { id: 'em-q', 'aria-label': 'Question' }, d.queries.map((q, i) => h('option', { value: String(i), selected: i === st.q }, `${q.id} · ${LANG[q.lang] || q.lang} · ${q.t}`)));
      const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'em-svg', role: 'img' });
      const list = h('ol', { class: 'em-list' });
      const result = h('div', { class: 'em-result', 'aria-live': 'polite' });
      const revealBtn = h('button', { class: 'btn primary', type: 'button' }, 'Reveal the true top 5');
      const legend = h('ul', { class: 'em-legend small' },
        GROUPS.map((g) => h('li', null, h('span', { class: `em-swatch em-g-${g.id}`, 'aria-hidden': 'true' }), g.label)),
        [['en', 'English'], ['hi', 'Hindi'], ['hinglish', 'Hinglish'], ['q', 'Question']].map(([k, label]) => {
          const sv = svgEl('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': 'true', class: 'em-key' });
          sv.appendChild(k === 'q' ? svgEl('path', { d: 'M8,1 L15,8 L8,15 L1,8 Z', class: 'em-query' }) : shape(k, 8, 8, 5.5, 'em-keyshape'));
          return h('li', null, sv, label);
        }));
      el.appendChild(h('div', { class: 'em' },
        h('p', { class: 'small muted' }, `Real embeddings from ${d.model} (${d.dims} dimensions), recorded ${d.recorded}. A 2D projection is a distortion: use it for intuition, never for evaluation.`),
        h('div', { class: 'em-controls' }, projBtns, h('div', { class: 'field cc-field em-qfield' }, h('label', { for: 'em-q' }, 'Question'), qSel)),
        h('div', { class: 'em-layout' },
          h('div', { class: 'em-mapbox' }, svg, legend),
          h('div', { class: 'em-side' },
            h('p', { class: 'small' }, h('strong', null, 'Predict: '), 'tick the five entries you think are the question\u2019s true nearest neighbours. The list holds the ten closest points in this picture.'),
            list, revealBtn, result))));

      for (const [id, label] of [['umap', 'UMAP'], ['pca', 'PCA']]) {
        const b = h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(st.proj === id) }, label);
        b.addEventListener('click', () => { st.proj = id; st.picks = []; st.revealed = false; for (const x of projBtns.children) x.setAttribute('aria-pressed', String(x === b)); draw(); });
        projBtns.appendChild(b);
      }
      qSel.addEventListener('change', () => { st.q = Number(qSel.value); st.picks = []; st.revealed = false; draw(); });
      revealBtn.addEventListener('click', () => { st.revealed = true; draw(); });

      const X = (p) => PAD + p[0] * (W - 2 * PAD), Y = (p) => PAD + (1 - p[1]) * (H - 2 * PAD);
      function nearest2d(q) {
        const qp = q[st.proj];
        return d.docs.map((x, i) => [i, Math.hypot(x[st.proj][0] - qp[0], x[st.proj][1] - qp[1])]).sort((a, b) => a[1] - b[1]);
      }
      let ptEls = [], boxEls = {};
      function draw() {
        const q = d.queries[st.q];
        ptEls = []; boxEls = {};
        const near = nearest2d(q);
        const trueIdx = q.top.map(([id]) => byId[id]);
        const picture5 = new Set(near.slice(0, 5).map(([i]) => i));
        svg.textContent = '';
        svg.appendChild(svgEl('title', {})).textContent = `${st.proj.toUpperCase()} map of 400 FAQ entries and the question ${q.id}`;
        const gDocs = svgEl('g', {});
        d.docs.forEach((x, i) => {
          const cls = `em-pt em-g-${groupOf(x.topic)}${st.picks.includes(i) ? ' em-picked' : ''}${st.revealed && trueIdx.includes(i) ? ' em-true' : ''}`;
          const s = shape(x.lang, X(x[st.proj]), Y(x[st.proj]), st.revealed && trueIdx.includes(i) ? 9 : 5.5, cls);
          const t = svgEl('title', {}); t.textContent = `${x.id} (${LANG[x.lang]}, ${x.topic}): ${x.t}`; s.appendChild(t);
          s.addEventListener('click', () => toggle(i));
          ptEls[i] = s;
          gDocs.appendChild(s);
        });
        svg.appendChild(gDocs);
        if (st.revealed) {
          for (const i of trueIdx) svg.appendChild(svgEl('line', { x1: X(q[st.proj]), y1: Y(q[st.proj]), x2: X(d.docs[i][st.proj]), y2: Y(d.docs[i][st.proj]), class: 'em-link' }));
        }
        const qx = X(q[st.proj]), qy = Y(q[st.proj]);
        svg.appendChild(svgEl('path', { d: `M${qx},${qy - 14} L${qx + 14},${qy} L${qx},${qy + 14} L${qx - 14},${qy} Z`, class: 'em-query' }));
        svg.setAttribute('aria-label', `${st.proj.toUpperCase()} projection with the question ${q.id} marked as a diamond.` + (st.revealed ? ` The true top five are outlined and linked to it; ${q.overlap5[st.proj]} of them are among the five closest points in this picture.` : ''));

        list.textContent = '';
        near.slice(0, 10).forEach(([i, dist], rank) => {
          const x = d.docs[i];
          const id = `em-c-${i}`;
          const cb = h('input', { type: 'checkbox', id, checked: st.picks.includes(i), disabled: st.revealed });
          cb.addEventListener('change', () => toggle(i));
          boxEls[i] = cb;
          const mark = st.revealed ? (trueIdx.includes(i) ? h('span', { class: 'badge ok' }, `true #${trueIdx.indexOf(i) + 1}`) : h('span', { class: 'badge muted' }, 'not in top 5')) : null;
          list.appendChild(h('li', { class: st.revealed && trueIdx.includes(i) ? 'em-hit' : null }, cb, h('label', { for: id }, h('span', { class: 'small muted' }, `${x.id} · ${LANG[x.lang]} · `), x.t), ' ', mark));
        });
        revealBtn.disabled = st.revealed;
        result.textContent = '';
        if (st.revealed) {
          const hits = st.picks.filter((i) => trueIdx.includes(i)).length;
          const missing = trueIdx.filter((i) => !near.slice(0, 10).some(([j]) => j === i));
          result.appendChild(h('p', null, h('strong', null, `You found ${hits} of the true top 5. `), `The five closest points in this ${st.proj.toUpperCase()} picture include ${trueIdx.filter((i) => picture5.has(i)).length} of them.`));
          result.appendChild(h('p', { class: 'small' }, 'True top 5 by cosine similarity in all dimensions:'));
          result.appendChild(h('ol', { class: 'small' }, q.top.map(([id, sim]) => {
            const i = byId[id], rank = near.findIndex(([j]) => j === i) + 1;
            return h('li', null, `${id} (cosine ${sim.toFixed(3)}, ${LANG[d.docs[i].lang]}): ${d.docs[i].t} `, h('span', { class: 'muted' }, `· rank ${rank} in the picture`));
          })));
          if (missing.length) result.appendChild(h('p', { class: 'small muted' }, `${missing.length} of the true neighbours are not even among the ten closest points in the picture: the projection tore that neighbourhood apart.`));
          const P = d.projections || {};
          result.appendChild(h('p', { class: 'small' }, `Across all 60 questions, the five closest points in 2D contain on average ${P.umap ? P.umap.mean_overlap5 : '?'} of the true top 5 with UMAP and ${P.pca ? P.pca.mean_overlap5 : '?'} with PCA (${P.pca ? P.pca.params : ''}).`));
          st.scores[`${st.proj}:${q.id}`] = hits;
          ctx.state.set({ proj: st.proj, q: st.q, scores: st.scores });
          ctx.announce(`You found ${hits} of 5. The picture's own five nearest include ${trueIdx.filter((i) => picture5.has(i)).length}.`);
        } else {
          ctx.state.set({ proj: st.proj, q: st.q, scores: st.scores });
        }
      }
      function toggle(i) {
        if (st.revealed) return;
        const k = st.picks.indexOf(i);
        if (k >= 0) st.picks.splice(k, 1); else if (st.picks.length < 5) st.picks.push(i); else { ctx.ui.toast('Five picks already: untick one first.'); }
        // Update in place (no re-render) so keyboard focus stays on the checkbox.
        const on = st.picks.includes(i);
        if (ptEls[i]) ptEls[i].classList.toggle('em-picked', on);
        if (boxEls[i]) boxEls[i].checked = on;
        ctx.announce(`${st.picks.length} of 5 picked`);
      }
      draw();
    },
  });
})();
