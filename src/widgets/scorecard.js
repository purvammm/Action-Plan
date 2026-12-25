/* Eval scorecard builder (lesson 10.4). Real answers from a small local model under two prompt versions, graded
 * by a larger local model acting as judge (research/scripts/record_scorecard.py). The learner writes a rubric,
 * labels 20 answers, and sees agreement with the judge (percentage and Cohen's kappa); then compares the two
 * prompt versions with a paired bootstrap confidence interval. Statistics run live; GA.scorecard is unit-tested. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA) return;

  // ------------------------------------------------------------------ statistics (unit-tested)
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /** Agreement between two lists of binary labels (1 = pass): observed agreement, Cohen's kappa, confusion counts. */
  function agreement(a, b) {
    const n = a.length;
    let both = 0, none = 0, aOnly = 0, bOnly = 0;
    for (let i = 0; i < n; i++) {
      if (a[i] && b[i]) both++; else if (!a[i] && !b[i]) none++; else if (a[i]) aOnly++; else bOnly++;
    }
    const po = n ? (both + none) / n : 0;
    const pa = n ? (both + aOnly) / n : 0, pb = n ? (both + bOnly) / n : 0;
    const pe = pa * pb + (1 - pa) * (1 - pb);
    const kappa = pe < 1 ? (po - pe) / (1 - pe) : null;
    return { n, po, pe, kappa, both, none, aOnly, bOnly };
  }

  /** Paired bootstrap for the difference in pass rate (y - x) on the same items. Returns mean and 95% interval. */
  function bootstrapDiff(x, y, resamples = 2000, seed = 7) {
    const n = x.length, r = rng(seed), diffs = new Float64Array(resamples);
    for (let s = 0; s < resamples; s++) {
      let d = 0;
      for (let i = 0; i < n; i++) { const k = Math.floor(r() * n); d += y[k] - x[k]; }
      diffs[s] = d / n;
    }
    diffs.sort();
    const q = (p) => diffs[Math.min(resamples - 1, Math.max(0, Math.round(p * (resamples - 1))))];
    const mean = n ? (y.reduce((a, b) => a + b, 0) - x.reduce((a, b) => a + b, 0)) / n : 0;
    return { mean, lo: q(0.025), hi: q(0.975) };
  }

  /** Deterministic 20-answer labelling set: alternate versions, mix judge passes and fails. */
  function labelSet(items, size = 20) {
    const pool = [];
    items.forEach((it, i) => ['v1', 'v2'].forEach((v) => pool.push({ item: i, v, judge: it.answers[v].judge === 'pass' ? 1 : 0 })));
    const fails = pool.filter((p) => !p.judge), passes = pool.filter((p) => p.judge);
    const take = (arr, k, step) => arr.filter((_, i) => i % step === 0).slice(0, k);
    const nf = Math.min(8, fails.length);
    const chosen = take(fails, nf, Math.max(1, Math.floor(fails.length / nf))).concat(take(passes, size - nf, Math.max(1, Math.floor(passes.length / (size - nf)))));
    const r = rng(11);
    for (let i = chosen.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [chosen[i], chosen[j]] = [chosen[j], chosen[i]]; }
    return chosen.slice(0, size);
  }

  GA.scorecard = { agreement, bootstrapDiff, labelSet, rng };
  if (!GA.widgets) return;

  // ------------------------------------------------------------------ widget
  GA.widgets.register('scorecard', {
    title: 'Eval scorecard builder',
    summary: 'Label 20 real answers, measure your agreement with an LLM judge (Cohen\u2019s kappa), then compare two prompt versions with a bootstrap interval.',
    lesson: 'm10-l4',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data;
      if (!d || !d.items) { el.appendChild(h('p', { class: 'muted' }, 'Recording missing from this build.')); return; }
      const saved = ctx.state.get() || {};
      const st = { rubric: saved.rubric || '', labels: Object.assign({}, saved.labels || {}), n: saved.n || d.items.length, shown: false };
      const set = labelSet(d.items, 20);
      const pct = (x) => Math.round(x * 100) + '%';
      const save = () => ctx.state.set({ rubric: st.rubric.slice(0, 2000), labels: st.labels, n: st.n });

      const rubric = h('textarea', { rows: '5', class: 'sc-rubric', id: 'sc-rubric', placeholder: 'For example: Pass only if every fact the grading notes require is present and correct, nothing is invented (prices, dates, parts the scooter does not have), and unanswerable questions are declined.' });
      rubric.value = st.rubric;
      rubric.addEventListener('input', () => { st.rubric = rubric.value; save(); });
      const cards = h('ol', { class: 'sc-cards' });
      const agreeBox = h('div', { class: 'sc-agree', 'aria-live': 'polite' });
      const compareBox = h('div', { class: 'sc-compare' });
      const showBtn = h('button', { type: 'button', class: 'btn primary' }, 'Compare my labels with the judge');
      showBtn.addEventListener('click', () => { st.shown = true; drawAgree(); drawCards(); });

      el.appendChild(h('div', { class: 'sc' },
        h('p', { class: 'small muted' }, `Answers by ${d.generator.model} (temperature ${d.generator.params.temperature}, seed ${d.generator.params.seed}); verdicts by ${d.judge.model} as judge (temperature ${d.judge.params.temperature}); recorded ${d.recorded}. Answers are shown as A and B so you do not know which prompt wrote them.`),
        h('h4', null, '1. Write your rubric'), h('label', { for: 'sc-rubric', class: 'small' }, 'What must a passing answer do? Keep it to a few checkable rules.'), rubric,
        h('h4', null, '2. Label 20 answers'), cards, showBtn, agreeBox,
        h('h4', null, '3. Is prompt v2 better than v1?'), compareBox));

      function drawCards() {
        cards.textContent = '';
        set.forEach((s, k) => {
          const it = d.items[s.item], a = it.answers[s.v];
          const key = `${it.id}:${s.v}`;
          const name = `sc-${k}-${Math.random().toString(36).slice(2, 5)}`;
          const radio = (val, label) => {
            const id = `${name}-${val}`;
            const inp = h('input', { type: 'radio', name, id, value: val, checked: st.labels[key] === val });
            inp.addEventListener('change', () => { st.labels[key] = val; save(); updateProgress(); if (st.shown) drawAgree(); });
            return h('label', { for: id, class: 'sc-choice' }, inp, ' ', label);
          };
          const judge = st.shown ? h('p', { class: 'small' }, h('span', { class: `badge ${a.judge === 'pass' ? 'ok' : 'danger'}` }, `judge: ${a.judge}`), ' ', a.reason,
            st.labels[key] && st.labels[key] !== a.judge ? h('strong', { class: 'sc-dis' }, ' · you disagree') : null) : null;
          cards.appendChild(h('li', { class: 'sc-card' },
            h('div', { class: 'small sc-meta' }, h('span', { class: 'badge muted' }, it.slice), ` expected: ${it.behaviour} · answer ${s.v === 'v1' ? 'A' : 'B'}`),
            h('p', { class: 'sc-q' }, h('strong', null, 'Question: '), it.question),
            h('details', null, h('summary', { class: 'small' }, 'Reference answer and grading notes'),
              h('p', { class: 'small' }, h('strong', null, 'Reference: '), it.reference), h('p', { class: 'small' }, h('strong', null, 'Grading notes: '), it.notes)),
            h('blockquote', { class: 'sc-answer' }, a.text),
            h('div', { class: 'sc-radios', role: 'radiogroup', 'aria-label': `Your verdict for answer ${k + 1}` }, radio('pass', 'Pass'), radio('fail', 'Fail')),
            judge));
        });
        updateProgress();
      }
      function labelled() { return set.filter((s) => st.labels[`${d.items[s.item].id}:${s.v}`]); }
      function updateProgress() {
        const n = labelled().length;
        showBtn.disabled = n < 10;
        showBtn.textContent = n < 10 ? `Label at least 10 answers to compare (${n} of 20 so far)` : `Compare my ${n} labels with the judge`;
      }
      function drawAgree() {
        agreeBox.textContent = '';
        const L = labelled();
        const human = L.map((s) => (st.labels[`${d.items[s.item].id}:${s.v}`] === 'pass' ? 1 : 0));
        const judge = L.map((s) => s.judge);
        const A = agreement(human, judge);
        agreeBox.appendChild(h('p', null, h('strong', null, `You agree with the judge on ${A.both + A.none} of ${A.n} answers (${pct(A.po)}). `),
          `Cohen\u2019s kappa = ${A.kappa == null ? 'n/a' : A.kappa.toFixed(2)}: agreement beyond what chance would give when both sides pass answers at their own rates (chance agreement here: ${pct(A.pe)}).`));
        agreeBox.appendChild(h('div', { class: 'table-wrap' }, h('table', { class: 'cc-table sc-matrix' },
          h('caption', { class: 'small muted' }, 'Your labels (rows) against the judge (columns)'),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, 'Judge: pass'), h('th', { scope: 'col' }, 'Judge: fail'))),
          h('tbody', null, h('tr', null, h('th', { scope: 'row' }, 'You: pass'), h('td', { class: 'num' }, String(A.both)), h('td', { class: 'num' }, String(A.aOnly))),
            h('tr', null, h('th', { scope: 'row' }, 'You: fail'), h('td', { class: 'num' }, String(A.bOnly)), h('td', { class: 'num' }, String(A.none)))))));
        agreeBox.appendChild(h('p', { class: 'small' }, A.bOnly > A.aOnly
          ? `The judge passed ${A.bOnly} answers that you failed: it is more lenient than your rubric. Read its reasons on those cards, tighten the judge prompt with your rule, and re-measure on new labels before trusting it in CI.`
          : A.aOnly > A.bOnly ? `You passed ${A.aOnly} answers the judge failed: check whether your rubric or the judge prompt is missing a rule.`
            : 'Your disagreements are balanced. With 20 labels the kappa estimate is still noisy: teams calibrate on 40 or more.'));
        ctx.announce(`Agreement ${pct(A.po)}, kappa ${A.kappa == null ? 'not defined' : A.kappa.toFixed(2)}`);
      }
      function drawCompare() {
        compareBox.textContent = '';
        const id = 'sc-n-' + Math.random().toString(36).slice(2, 5);
        const out = h('output', { for: id }, String(st.n));
        const slider = h('input', { type: 'range', id, min: '10', max: String(d.items.length), step: '2', value: String(st.n) });
        const res = h('div', { 'aria-live': 'polite' });
        const run = () => {
          const items = d.items.slice(0, st.n);
          const x = items.map((i) => (i.answers.v1.judge === 'pass' ? 1 : 0)), y = items.map((i) => (i.answers.v2.judge === 'pass' ? 1 : 0));
          const B = bootstrapDiff(x, y, 2000, 7);
          let onlyV1 = 0, onlyV2 = 0;
          x.forEach((v, i) => { if (v && !y[i]) onlyV1++; if (!v && y[i]) onlyV2++; });
          res.textContent = '';
          res.appendChild(h('p', null, `On the first ${st.n} items the judge passes v1 ${pct(x.reduce((a, b) => a + b, 0) / st.n)} of the time and v2 ${pct(y.reduce((a, b) => a + b, 0) / st.n)}: a difference of ${(B.mean * 100).toFixed(1)} points.`));
          res.appendChild(h('p', null, h('strong', null, `95% bootstrap interval: ${(B.lo * 100).toFixed(1)} to ${(B.hi * 100).toFixed(1)} points. `),
            B.lo > 0 ? 'The interval excludes zero: v2 is better on this set, as far as this judge can tell.' : B.hi < 0 ? 'The interval is below zero: v2 is worse on this set.' : 'The interval includes zero: this sample cannot tell the versions apart. Add items, or look at the slices where they differ.'));
          res.appendChild(h('p', { class: 'small muted' }, `Only ${onlyV1 + onlyV2} items change verdict between versions (${onlyV1} pass only with v1, ${onlyV2} only with v2); every other item agrees, which is why a paired comparison on the same items needs far fewer of them than two separate samples. 2,000 resamples of items with replacement, seed 7.`));
          ctx.state.set({ n: st.n });
        };
        slider.addEventListener('input', () => { st.n = Number(slider.value); out.textContent = slider.value; run(); });
        compareBox.appendChild(h('div', { class: 'field cc-field' }, h('label', { for: id }, 'Items used: ', out), slider));
        compareBox.appendChild(res);
        run();
      }
      drawCards();
      drawCompare();
    },
  });
})();
