/* RAG pipeline step-through (lesson 6.1). Five labelled questions go through lab 6's pipeline stage by stage:
 * rewriting, the two retrieval legs, weighted fusion, the cross-encoder, prompt assembly, the answer, lab 5's
 * citation check and lab 6's judge. Variants switch one stage at a time (no rewrite, vectors only, no reranker,
 * k = 3 or 10, and for the trap question no date filter). Everything shown was recorded by
 * research/scripts/record_ragstep.py from lab 6's code and fixtures; nothing is generated in the browser.
 * The pure helpers (context from scores, recall, the shown answer, differences between variants) are exposed as
 * GA.ragstep for tests/unit/widgets/ragstep.test.mjs. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA) return;

  // ------------------------------------------------------------------ pure helpers (unit-tested)
  /** The labelled unit of a chunk id: a table piece counts as its section, a Hindi document as its English source. */
  const sectionOf = (id) => id.replace(/\/\d+$/, '').replace(/\.hi#/, '#');
  const chunkId = (rec, ci) => rec.chunks[ci][0];

  /** Share of the must-cite sections found among the first k chunks (lab 5's recall@k at section level). */
  function recallAt(ids, must, k) {
    const got = new Set(ids.slice(0, k).map(sectionOf));
    return must.length ? must.filter((m) => got.has(m)).length / must.length : 0;
  }
  /** 1 / rank of the first chunk whose section is labelled must-cite, within k; 0 when none is. */
  function reciprocalRank(ids, must, k) {
    const i = ids.slice(0, k).findIndex((c) => must.includes(sectionOf(c)));
    return i < 0 ? 0 : 1 / (i + 1);
  }
  /** The reranker's order: candidates by score, highest first, ties by chunk id (lab 6's retrieve()). */
  function rerankOrder(rec, scores, k) {
    return scores.map(([c, s]) => ({ c, s, id: chunkId(rec, c) }))
      .sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, k).map((x) => x.c);
  }
  /** The chunk indices a variant put into the prompt, derived from its recorded first stage and reranking. */
  function contextOf(rec, q, vid) {
    const v = q.variants[vid];
    if (v.rerank) return rerankOrder(rec, q.reranks[v.rerank].scores, v.k);
    return q.stages[v.stage].fused.slice(0, v.k).map((x) => x[0]);
  }
  /** The model's evidence-first JSON, or null when the reply did not parse. */
  function parseAnswer(raw) {
    try {
      const d = JSON.parse(raw);
      if (d && typeof d.answer === 'string' && Array.isArray(d.citations)) return d;
    } catch (e) { /* not JSON: shown as text */ }
    return null;
  }
  /** What the customer sees for an answer record: the checked answer, a decline, or the hand-over text. */
  function shownAnswer(rec, a) {
    const last = a.attempts[a.attempts.length - 1];
    const d = parseAnswer(last.raw);
    if (a.status === 'answered' && d) {
      return { status: a.status, text: d.answer.trim(), citations: d.citations.map((c, i) => ({ chunk: c.chunk_id, quote: c.quote, ok: !!last.checks[i] })) };
    }
    if (a.status === 'not_in_documents' && d) return { status: a.status, text: d.answer.trim(), citations: [] };
    return { status: a.status, text: rec.fallback, citations: [] };
  }
  /** One row of the comparison table. */
  function summary(rec, q, vid) {
    const v = q.variants[vid];
    const ids = v.context.map((c) => chunkId(rec, c));
    const a = v.answer ? rec.answers[v.answer] : null;
    const j = v.answer ? rec.verdicts[v.answer] : null;
    const shown = a ? shownAnswer(rec, a) : null;
    const rr = v.rerank ? q.reranks[v.rerank] : null;
    const checks = a ? a.attempts.reduce((n, at) => n + (at.checks || []).length, 0) : 0;
    const passed = a ? a.attempts.reduce((n, at) => n + (at.checks || []).filter(Boolean).length, 0) : 0;
    return {
      vid, k: v.k, ids, recall: recallAt(ids, q.must, v.k), mrr: reciprocalRank(ids, q.must, v.k),
      rerankS: rr ? rr.s20 : 0, promptTokens: a ? a.attempts[0].in : null, outTokens: a ? a.attempts.reduce((n, at) => n + at.out, 0) : null,
      answerMs: a ? a.attempts.reduce((n, at) => n + at.ms, 0) : null, attempts: a ? a.attempts.length : 0,
      status: a ? a.status : null, quotes: checks, verified: passed, shown,
      faith: j ? j.faith : null, verdict: j ? j.verdict : null, correct: j ? j.correct : null, answerId: v.answer || null,
    };
  }
  /** The ways a variant differs from the full pipeline on this question, in words. */
  function differences(rec, q, vid, base = 'full') {
    if (vid === base) return [];
    const a = summary(rec, q, base), b = summary(rec, q, vid), out = [];
    if (a.ids.join() === b.ids.join() && a.k === b.k) {
      out.push(a.answerId && a.answerId === b.answerId ? 'same prompt, same answer' : 'same chunks');
      return out;
    }
    if (a.recall !== b.recall) out.push(`recall ${fmt2(a.recall)} → ${fmt2(b.recall)}`);
    if (!b.answerId) { out.push('other chunks; answer not recorded'); return out; }
    if (a.status !== b.status) out.push(`${STATUS[a.status] || a.status} → ${STATUS[b.status] || b.status}`);
    if (allVerified(a) !== allVerified(b)) out.push(`quotes verified ${a.verified}/${a.quotes} → ${b.verified}/${b.quotes}`);
    if (a.faith !== b.faith) out.push(`faithfulness ${fmtF(a.faith)} → ${fmtF(b.faith)}`);
    if (a.verdict !== b.verdict) out.push(`judge ${a.verdict} → ${b.verdict}`);
    if (!out.length) out.push('other chunks, same scores');
    return out;
  }
  const allVerified = (s) => s.quotes > 0 && s.verified === s.quotes;
  const fmt2 = (x) => (x == null ? '–' : x.toFixed(2));
  const fmtF = (x) => (x == null ? 'not judged' : x.toFixed(2));
  const STATUS = { answered: 'answered', not_in_documents: 'declined', unsupported: 'hand-over' };

  GA.ragstep = { sectionOf, recallAt, reciprocalRank, rerankOrder, contextOf, parseAnswer, shownAnswer, summary, differences };
  if (!GA.widgets) return;

  // ------------------------------------------------------------------ widget
  const STAGES = ['Rewrite the query', 'Two retrieval legs', 'Fuse the rankings', 'Rerank the top 20', 'Assemble the prompt', 'Generate the answer', 'Check the citations', 'Judge the answer'];
  const SHORT = { 'RQ-001': 'Exact error code', 'RQ-016': 'Price-table row', 'RQ-023': 'Follow-up', 'RQ-044': 'Hindi question', 'RQ-012': 'Superseded warranty' };

  GA.widgets.register('ragstep', {
    title: 'RAG pipeline step-through',
    summary: 'One recorded question at a time through rewriting, hybrid retrieval, fusion, reranking, prompt assembly, the answer, the citation check and the judge. Switch one stage off and see what it does to recall, citations and the verdict.',
    lesson: 'm06-l1',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data;
      if (!d || !d.questions) { el.appendChild(h('p', { class: 'muted' }, 'Recording missing from this build.')); return; }
      const saved = ctx.state.get() || {};
      let qi = Math.min(Math.max(0, saved.q | 0), d.questions.length - 1);
      let vid = saved.v && d.questions[qi].variants[saved.v] ? saved.v : 'full';
      let step = -1;
      const uid = Math.random().toString(36).slice(2, 7);
      const M = d.models;
      const variantInfo = Object.fromEntries(d.variants.map((v) => [v.id, v]));
      const chunk = (ci) => { const c = d.chunks[ci]; return { ci, id: c[0], doc: d.docs[c[1]], title: c[2], text: c[3] }; };
      const superseded = (c) => !!(c.doc.to && c.doc.to <= d.today);
      const pct = (x) => (x == null ? '–' : x.toFixed(2));
      const secs = (ms) => (ms >= 90000 ? `${Math.floor(ms / 60000)} min ${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')} s` : `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`);
      const src = (s) => ({ lab6: 'lab 6\u2019s fixtures', lab5: 'lab 5\u2019s fixtures', here: 'recorded for this widget' }[s] || s);
      const dates = (list) => [...new Set(list)].sort().map((x) => GA.fmt && GA.fmt.date ? GA.fmt.date(x) : x).join(', ');

      // provenance line, from the recording only
      const prov = h('p', { class: 'small muted rs-prov' },
        `Recorded from lab 6\u2019s code and fixtures (${d.lab}). Generator and judge: ${M.generator.model} through Ollama (temperature ${M.generator.params.temperature}, seed ${M.generator.params.seed}, thinking off, ${M.generator.params.num_ctx}-token context); reranker ${M.reranker.model} (${M.reranker.dtype}, CPU); embeddings ${M.embedder.model}. Requests dated ${d.today}; this recording assembled ${d.recorded}. Nothing runs in your browser.`);

      // question picker
      const qGroup = h('div', { class: 'rs-seg', role: 'radiogroup', 'aria-label': 'Question' });
      d.questions.forEach((q, i) => {
        const id = `rs-q-${uid}-${i}`;
        const inp = h('input', { type: 'radio', name: `rs-q-${uid}`, id, value: String(i), checked: i === qi });
        inp.addEventListener('change', () => { qi = i; if (!d.questions[qi].variants[vid]) vid = 'full'; save(); drawAll(); ctx.announce(`Question ${i + 1}: ${SHORT[q.id] || q.id}`); });
        qGroup.appendChild(h('label', { for: id }, inp, h('span', null, SHORT[q.id] || q.id)));
      });
      const qBox = h('div', { class: 'rs-qbox' });
      const vGroup = h('div', { class: 'rs-seg', role: 'radiogroup', 'aria-label': 'Pipeline variant' });
      const vNote = h('p', { class: 'small rs-vnote', 'aria-live': 'polite' });
      const controls = h('div', { class: 'rs-controls' });
      const strip = h('ol', { class: 'rs-strip', 'aria-label': 'Pipeline stages' });
      const panel = h('div', { class: 'rs-panel', id: `rs-panel-${uid}`, tabindex: '-1' });
      const table = h('div', { class: 'rs-compare' });

      el.appendChild(h('div', { class: 'rs' }, prov,
        h('div', { class: 'field cc-field' }, h('span', { class: 'label' }, 'Question'), qGroup), qBox,
        h('div', { class: 'field cc-field' }, h('span', { class: 'label' }, 'Variant: one change from the full pipeline'), vGroup, vNote),
        controls, strip, panel, h('h4', null, 'What each variant changes on this question'), table));

      const ctrl = ctx.ui.stepper(controls, {
        total: STAGES.length,
        onStep: (i) => { step = i; drawStage(); },
        onReset: () => { step = -1; drawStage(); },
        label: (i) => `${STAGES[i]}: ${headline(i)}`,
      });
      // Reduced motion: Play and Space show every stage at once instead of advancing on a timer.
      const playBtn = controls.querySelector('button');
      controls.addEventListener('click', (e) => { if (ctx.reducedMotion && playBtn && playBtn.contains(e.target)) { e.stopPropagation(); ctrl.go(STAGES.length - 1); } }, true);
      // Keys reach the shared stepper on the widget shell. Listening there in the capture phase runs first, also
      // when the shell itself has focus: Space presses this widget's own buttons, and under reduced motion Space
      // shows every stage at once instead of starting the timer.
      const shell = el.closest('.widget-shell') || el;
      shell.addEventListener('keydown', (e) => {
        const t = e.target;
        if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || e.key !== ' ') return;
        if (t.tagName === 'BUTTON' && el.contains(t) && !controls.contains(t)) { e.stopImmediatePropagation(); return; }
        if (ctx.reducedMotion) { e.preventDefault(); e.stopImmediatePropagation(); ctrl.go(STAGES.length - 1); }
      }, true);

      function save() { ctx.state.set({ q: qi, v: vid }); }
      const Q = () => d.questions[qi];
      const V = () => Q().variants[vid];
      const ST = () => Q().stages[V().stage];
      const RR = () => (V().rerank ? Q().reranks[V().rerank] : null);
      const ANS = () => (V().answer ? d.answers[V().answer] : null);
      const JDG = () => (V().answer ? d.verdicts[V().answer] : null);
      const isMust = (c) => Q().must.includes(GA.ragstep.sectionOf(c.id));

      function chunkLabel(c, opts = {}) {
        return h('span', { class: 'rs-chunk' }, h('span', { class: 'rs-ctitle' }, c.title), ' ', h('code', { class: 'rs-cid' }, c.id),
          isMust(c) ? h('span', { class: 'badge ok' }, 'labelled must-cite') : null,
          superseded(c) ? h('span', { class: 'badge danger' }, `superseded ${c.doc.to}`) : null,
          c.doc.lang !== 'en' ? h('span', { class: 'badge muted' }, c.doc.lang === 'hi' ? 'Hindi' : c.doc.lang) : null,
          opts.extra || null);
      }

      function drawQuestion() {
        const q = Q();
        qBox.textContent = '';
        if (q.history.length) {
          qBox.appendChild(h('p', { class: 'small muted rs-turns-label' }, 'Earlier turns'));
          qBox.appendChild(h('ul', { class: 'rs-turns' }, q.history.map((t) => h('li', null, h('strong', null, t.role === 'user' ? 'Customer: ' : 'Pravah Mitra: '), t.content))));
        }
        qBox.appendChild(h('p', { class: 'rs-q', lang: q.lang === 'hi' ? 'hi' : null }, h('strong', null, `${q.id} · Customer: `), q.q));
        if (q.lesson) qBox.appendChild(h('p', { class: 'small rs-lesson' }, h('strong', null, 'Why this question: '), q.lesson));
        qBox.appendChild(h('p', { class: 'small muted' }, `Labelled must-cite: ${q.must.join(', ')}. Reference answer: ${q.reference}`));
      }

      function drawVariants() {
        const q = Q();
        const hadFocus = vGroup.contains(document.activeElement);   // a redraw must not drop keyboard focus
        vGroup.textContent = '';
        d.variants.filter((v) => q.variants[v.id]).forEach((v) => {
          const id = `rs-v-${uid}-${v.id}`;
          const inp = h('input', { type: 'radio', name: `rs-v-${uid}`, id, value: v.id, checked: v.id === vid });
          inp.addEventListener('change', () => { vid = v.id; save(); drawAll(); ctx.announce(`${v.label}: ${GA.ragstep.differences(d, Q(), vid).join('; ') || 'the full pipeline'}`); });
          const same = v.id !== 'full' && GA.ragstep.differences(d, q, v.id)[0] === 'same prompt, same answer';
          const partial = !q.variants[v.id].answer;
          vGroup.appendChild(h('label', { for: id }, inp, h('span', null, v.label, same ? h('span', { class: 'rs-same' }, ' (same prompt here)') : null, partial ? h('span', { class: 'rs-same' }, ' (retrieval only)') : null)));
        });
        if (hadFocus) { const inp = vGroup.querySelector(`input[value="${vid}"]`); if (inp) inp.focus(); }
        const diff = GA.ragstep.differences(d, q, vid);
        vNote.textContent = '';
        vNote.appendChild(h('span', null, variantInfo[vid].note + ' '));
        if (vid !== 'full') vNote.appendChild(h('strong', null, `Compared with the full pipeline: ${diff.join('; ')}.`));
        if (!q.variants[vid].answer) vNote.appendChild(h('span', null, ' Stages 6 to 8 were not recorded for this variant; see stage 6.'));
      }

      // ---------------------------------------------------------------- stage headlines (stepper status, strip)
      function headline(i) {
        const q = Q(), v = V(), st = ST(), s = GA.ragstep.summary(d, q, vid);
        switch (i) {
          case 0: return st.plan.condensed ? 'follow-up condensed' : st.plan.english ? 'translated for BM25' : (Q().stages[Q().variants.full.stage].plan.condensed || Q().stages[Q().variants.full.stage].plan.english) ? 'switched off' : 'no trigger';
          case 1: return st.lexical ? `vectors and BM25 over ${st.readable} chunks` : `vectors only, ${st.readable} chunks`;
          case 2: return st.lexical ? 'weighted fusion 0.8 / 0.2' : 'no fusion';
          case 3: return RR() ? `cross-encoder, ${RR().s20.toFixed(1)} s` : 'switched off';
          case 4: return `k = ${v.k}, recall@${v.k} ${pct(s.recall)}`;
          case 5: return s.attempts ? `${s.attempts} call${s.attempts > 1 ? 's' : ''}, ${s.promptTokens.toLocaleString('en-IN')} tokens in` : 'not recorded';
          case 6: return s.status ? `${STATUS[s.status]} (${s.verified} of ${s.quotes} quotes verified)` : 'not recorded';
          case 7: return s.verdict ? `faithfulness ${fmtF(s.faith)}, ${s.verdict}` : 'not recorded';
          default: return '';
        }
      }

      function drawStrip() {
        strip.textContent = '';
        STAGES.forEach((name, i) => {
          const b = h('button', { type: 'button', class: 'rs-stage' + (i === step ? ' current' : i < step ? ' done' : ''), 'aria-current': i === step ? 'step' : null, 'aria-controls': panel.id },
            h('span', { class: 'rs-n' }, String(i + 1)), h('span', { class: 'rs-sname' }, name), h('span', { class: 'rs-shead small' }, i <= step ? headline(i) : 'not yet'));
          b.addEventListener('click', () => { ctrl.go(i); panel.focus({ preventScroll: true }); });
          strip.appendChild(h('li', null, b));
        });
      }

      // ---------------------------------------------------------------- stage panels
      const para = (...kids) => h('p', null, ...kids);
      function rankList(rows, scoreLabel, opts = {}) {
        return h('div', { class: 'table-wrap' }, h('table', { class: 'rs-table' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, '#'), h('th', { scope: 'col' }, 'Chunk'), h('th', { scope: 'col', class: 'num' }, scoreLabel), opts.extraHead ? h('th', { scope: 'col' }, opts.extraHead) : null)),
          h('tbody', null, rows.map((r, i) => h('tr', { class: isMust(chunk(r[0])) ? 'rs-hit' : null },
            h('td', { class: 'num' }, String(i + 1)), h('td', null, chunkLabel(chunk(r[0]))), h('td', { class: 'num' }, typeof r[1] === 'number' ? r[1].toFixed(opts.digits == null ? 3 : opts.digits) : String(r[1])),
            opts.extra ? h('td', { class: 'small' }, opts.extra(r, i)) : null)))));
      }
      function mustRank(list) {
        const i = list.findIndex((r) => isMust(chunk(r[0])));
        return i < 0 ? null : i + 1;
      }

      function gap() {
        return [para(h('strong', null, 'Not recorded. '), (d.gaps && d.gaps.reason) || 'This variant\u2019s answer is not in the recording.', ' The recall above is real; faithfulness and the verdict are unknown for this variant.')];
      }

      function stageRewrite() {
        const q = Q(), st = ST(), p = st.plan, full = q.stages[q.variants.full.stage].plan;
        const out = [];
        const call = (prompt) => st.rewrites.find((r) => r.prompt === prompt);
        if (p.condensed) {
          const c = call(M.rewriter.prompts[0]) || {};
          out.push(para(`The question has an earlier turn, so it is a follow-up. ${M.rewriter.prompts[0]} rewrote it as one standalone question in ${c.s} s (${c.in} tokens in, ${c.out} out), and the entity check found nothing added. Search uses the rewrite; the answer prompt still gets the customer\u2019s own words and the earlier turns.`));
        } else if (p.english) {
          const c = call(M.rewriter.prompts[1]) || {};
          out.push(para(`Code detected ${p.language === 'hi' ? 'Hindi (Devanagari letters)' : 'Hinglish'}, so ${M.rewriter.prompts[1]} translated the question for BM25 in ${c.s} s (${c.in} tokens in, ${c.out} out). The vectors search with both texts and each chunk keeps its better cosine. The answer prompt gets the question as typed, so a loose translation can cost recall but cannot change the customer\u2019s words.`));
        } else if (full.condensed || full.english) {
          out.push(para(h('strong', null, 'Switched off. '), full.condensed ? 'The search uses the follow-up as typed: "' + q.q + '" says nothing about what "it" is, so both legs search for the wrong thing.' : 'The search uses the Hindi as typed: BM25 can match only the Latin words in it (codes, model names), and only the vectors understand the rest.'));
        } else {
          out.push(para(`No trigger: the question is in English and has no earlier turn, so nothing is rewritten and no model call is made. The \u201cNo rewrite\u201d switch changes nothing for this question.`));
        }
        if (p.refused && p.refused.length) out.push(para(`Refused by the entity check: ${p.refused.join('; ')}.`));
        out.push(h('div', { class: 'table-wrap' }, h('table', { class: 'rs-table' }, h('tbody', null,
          h('tr', null, h('th', { scope: 'row' }, 'Vectors search with'), h('td', null, p.dense.map((t, i) => h('div', { lang: /[\u0900-\u097F]/.test(t) ? 'hi' : null }, (p.dense.length > 1 ? `${i + 1}. ` : '') + t)))),
          h('tr', null, h('th', { scope: 'row' }, 'BM25 searches with'), h('td', { lang: /[\u0900-\u097F]/.test(p.lexical) ? 'hi' : null }, st.lexical ? p.lexical : '(BM25 is switched off)')),
          h('tr', null, h('th', { scope: 'row' }, 'The reranker reads'), h('td', { lang: /[\u0900-\u097F]/.test(p.search) ? 'hi' : null }, p.search))))));
        return out;
      }

      function stageLegs() {
        const st = ST(), ix = d.index, out = [];
        out.push(para(vid === 'no-date-filter'
          ? `${st.readable} chunks are searchable. With no date filter, the ${ix.superseded} chunks of warranty v1, superseded on 1 April 2026, are back in the candidate set; row-level security still removes the ${ix.staff} staff-only chunks.`
          : `${st.readable} of ${ix.rows} chunks are searchable for a customer on ${d.today}: the date filter in SQL drops the ${ix.superseded} chunks of the superseded warranty v1, and row-level security drops ${ix.staff} staff-only chunks, before any score is computed.`));
        const dr = st.dense ? mustRank(st.dense) : null, lr = st.lexical ? mustRank(st.lexical) : null;
        out.push(para(`Vectors: cosine similarity with ${M.embedder.model} vectors in pgvector. BM25: term statistics over the same rows, codes such as e-35 kept as one token. ` +
          (st.lexical ? `The first labelled chunk is ${dr ? `#${dr}` : 'outside the top 8'} by vectors and ${lr ? `#${lr}` : 'outside the top 8'} by BM25.` : `BM25 is switched off; the first labelled chunk is ${dr ? `#${dr}` : 'outside the top 8'} by vectors.`)));
        out.push(h('div', { class: 'rs-cols' },
          h('div', null, h('h5', null, 'Vectors (cosine)'), rankList(st.dense, 'cosine', { digits: 3 })),
          h('div', null, h('h5', null, 'BM25'), st.lexical ? rankList(st.lexical, 'BM25', { digits: 2 }) : h('p', { class: 'muted small' }, 'Switched off in this variant.'))));
        if (st.superseded) out.push(para(h('strong', null, 'Superseded chunks in the ranking: '), st.superseded.map(([c, r]) => `${chunk(c).id} at #${r}`).join(', '), '.'));
        return out;
      }

      function stageFuse() {
        const st = ST(), out = [];
        const r = mustRank(st.fused);
        out.push(para(st.lexical
          ? `Weighted fusion: ${d.index.alpha} \u00d7 min-max(cosine) + ${(1 - d.index.alpha).toFixed(1)} \u00d7 min-max(BM25), over all ${st.readable} chunks, ties broken by chunk id. The first labelled chunk is ${r ? `#${r}` : 'outside the top 20'} after fusion. The top 20 go to the reranker.`
          : `No fusion: with BM25 off, the cosine ranking is the ranking. The first labelled chunk is ${r ? `#${r}` : 'outside the top 20'}.`));
        out.push(rankList(st.fused.slice(0, 10), st.lexical ? 'fused' : 'cosine', { digits: 3, extraHead: st.lexical ? 'Vectors / BM25' : 'Vectors', extra: (row, i) => { const l = st.legs[i]; return st.lexical ? `${l[0]} / ${l[1]}` : String(l[0]); } }));
        return out;
      }

      function stageRerank() {
        const v = V(), rr = RR(), st = ST(), out = [];
        if (!rr) {
          const fr = Q().variants.full.rerank ? Q().reranks[Q().variants.full.rerank] : null;
          out.push(para(h('strong', null, 'Switched off. '), `The fused order goes straight to the prompt.` + (fr ? ` On this CPU that saves about ${fr.s20.toFixed(0)} s per question: the cross-encoder took ${fr.s20.toFixed(1)} s for 20 pairs in the full pipeline.` : '')));
          return out;
        }
        const order = GA.ragstep.rerankOrder(d, rr.scores, Math.max(v.k, 10));
        const fusedRank = new Map(st.fused.map((r, i) => [r[0], i + 1]));
        const score = new Map(rr.scores);
        out.push(para(`${M.reranker.model} read the reranker text and each of the 20 candidates together, one forward pass per pair, ${M.reranker.dtype} on the CPU: ${rr.s20.toFixed(1)} s for 20 pairs (${rr.s10.toFixed(1)} s for the first 10), timed ${rr.recorded} (${src(rr.src)}). The ${v.k} it scores highest go to the prompt.`));
        const lost = st.fused.slice(0, v.k).map((r) => r[0]).filter((c) => !order.slice(0, v.k).includes(c));
        out.push(rankList(order.map((c) => [c, score.get(c)]), 'score', { digits: 3, extraHead: 'Fused rank', extra: (row) => { const f = fusedRank.get(row[0]); return f ? `#${f}` : ''; } }));
        if (lost.length) out.push(para(h('strong', null, 'Dropped from the prompt by the reranker: '), lost.map((c) => chunk(c).id + (isMust(chunk(c)) ? ' (labelled must-cite)' : '')).join(', '), '.'));
        return out;
      }

      function stageAssemble() {
        const v = V(), s = GA.ragstep.summary(d, Q(), vid), out = [];
        const hits = Q().must.filter((m) => s.ids.slice(0, v.k).map(GA.ragstep.sectionOf).includes(m)).length;
        out.push(para(`Lab 5\u2019s grounded prompt (${M.generator.prompt}): the rules, then the ${v.k} chunks best first inside <chunks> tags with their id, document, version and effective date, then \u201cToday is ${d.today}\u201d and the question. ` +
          `Recall@${v.k} against the labels: ${pct(s.recall)} (${hits} of ${Q().must.length} must-cite section${Q().must.length > 1 ? 's' : ''})` + (s.mrr ? `; the first labelled chunk is at #${Math.round(1 / s.mrr)}.` : '.') +
          (s.promptTokens ? ` Prompt size: ${s.promptTokens.toLocaleString('en-IN')} tokens.` : '')));
        const need = Q().needs;
        if (need) {
          const present = v.context.some((ci) => (chunk(ci).text || '').includes(need.text));
          out.push(para(h('strong', null, present ? 'The row the answer needs is in the prompt: ' : 'The row the answer needs is not in the prompt: '), need.label, present ? '.' : '. Section-level recall can still say 1.00 when another piece of the same table is there.'));
        }
        const stale = v.context.map(chunk).filter(superseded);
        if (stale.length) out.push(para(h('strong', null, 'A superseded chunk is in the prompt: '), stale.map((c) => c.id).join(', '), `. Prompt rule 4 says to follow the version in effect today, but nothing in code stops the model from quoting it.`));
        out.push(h('ol', { class: 'rs-ctx' }, v.context.map((ci) => { const c = chunk(ci); return h('li', null, h('details', null, h('summary', null, chunkLabel(c)), c.text ? h('pre', { class: 'rs-text' }, c.text) : h('p', { class: 'small muted' }, 'Text not stored.'))); })));
        out.push(h('details', { class: 'rs-sys' }, h('summary', { class: 'small' }, `The system prompt (${M.generator.prompt})`), h('pre', { class: 'rs-text' }, M.generator.prompt_text)));
        return out;
      }

      function stageAnswer() {
        const a = ANS(), out = [];
        if (!a) return gap();
        const s = GA.ragstep.summary(d, Q(), vid);
        out.push(para(`${M.generator.model} replied evidence first, under a JSON Schema whose chunk_id must be one of the ${V().k} ids in the prompt: ${s.attempts} call${s.attempts > 1 ? 's' : ''}, ${s.promptTokens.toLocaleString('en-IN')} tokens in for the first, ${s.outTokens} out in all, ${secs(s.answerMs)} on a shared CPU as recorded (${dates(a.attempts.map((x) => x.recorded))}; ${[...new Set(a.attempts.map((x) => src(x.src)))].join(', ')}).` +
          (a.repairs ? ` Its first reply failed the citation check, so the app sent lab 5\u2019s repair turn (${M.generator.repair}) once.` : '')));
        a.attempts.forEach((at, i) => {
          out.push(h('div', { class: 'rs-attempt' }, h('p', { class: 'small' }, h('strong', null, a.attempts.length > 1 ? `Call ${i + 1}` : 'The reply'), ` · ${at.in.toLocaleString('en-IN')} tokens in, ${at.out} out, ${secs(at.ms)}, stop: ${at.stop}`, at.problem ? ` · problem sent back: ${at.problem}` : ''),
            h('pre', { class: 'rs-text rs-raw' }, at.raw)));
        });
        return out;
      }

      function stageCheck() {
        const a = ANS(), out = [];
        if (!a) return gap();
        const sh = GA.ragstep.shownAnswer(d, a);
        const last = a.attempts[a.attempts.length - 1];
        const parsed = GA.ragstep.parseAnswer(last.raw);
        out.push(para('Code checks every quote: after list markers, emphasis and table pipes are flattened, it must appear in the chunk it cites. The status is decided in code, never by the model. ' +
          (sh.status === 'answered' ? 'Every quote verified, so the answer is shown with its citations.'
            : sh.status === 'not_in_documents' ? `The reply begins with \u201c${d.decline}\u201d: a decline, shown as written.`
              : `A quote failed ${a.repairs ? 'again after the repair turn' : ''}, so the customer gets the hand-over message instead of an unchecked answer.`)));
        if (parsed && parsed.citations.length) {
          out.push(h('ul', { class: 'rs-cites' }, parsed.citations.map((c, i) => h('li', null,
            h('span', { class: `badge ${last.checks[i] ? 'ok' : 'danger'}` }, last.checks[i] ? 'quote found' : 'quote not found'), ' ', h('code', null, c.chunk_id),
            h('blockquote', { class: 'rs-quote' }, c.quote)))));
        }
        out.push(h('div', { class: 'rs-shown' }, h('p', { class: 'small muted' }, 'What the customer sees'), h('p', { lang: Q().lang === 'hi' ? 'hi' : null }, sh.text)));
        return out;
      }

      function stageJudge() {
        const j = JDG(), out = [];
        if (!j) return gap();
        const calls = j.jcalls || [];
        out.push(para(`Lab 6\u2019s judge v2 (${M.judge.model}, temperature ${M.judge.params.temperature}): faithfulness sentence by sentence against the cited chunks only, then correctness against the reference answer. ` +
          (calls.length ? `${calls.length} call${calls.length > 1 ? 's' : ''}, ${secs(calls.reduce((n, c) => n + c.ms, 0))} as recorded (${[...new Set(calls.map((c) => src(c.src)))].join(', ')}).` : 'No judge call: declines and hand-overs are scored in code.')));
        if (j.faith != null) {
          out.push(para(h('strong', null, `Faithfulness ${j.faith.toFixed(2)}: `), `${j.claims.filter((c) => c.ok).length} of ${j.claims.length} sentence${j.claims.length > 1 ? 's' : ''} supported.`));
          out.push(h('ul', { class: 'rs-claims' }, j.claims.map((c) => h('li', null, h('span', { class: `badge ${c.ok ? 'ok' : 'danger'}` }, c.ok ? 'supported' : 'not supported'), ' ', h('span', { lang: Q().lang === 'hi' ? 'hi' : null }, c.c),
            c.ev ? h('div', { class: 'small muted' }, 'Evidence the judge copied: ', c.ev) : null))));
        } else {
          out.push(para(h('strong', null, 'Faithfulness: not judged. '), 'Only an answer shown with verified citations is judged for faithfulness.'));
        }
        out.push(para(h('strong', null, `Correctness: ${j.verdict}`), j.correct != null ? ` (score ${j.correct})` : '', j.reason ? ` \u2014 ${j.reason}` : ''));
        if (j.key_facts != null) out.push(para(`Key facts (amounts with units from the reference, matched in code): ${(j.key_facts * 100).toFixed(0)}% found in the answer.`));
        return out;
      }

      const RENDER = [stageRewrite, stageLegs, stageFuse, stageRerank, stageAssemble, stageAnswer, stageCheck, stageJudge];
      function drawStage() {
        drawStrip();
        panel.textContent = '';
        if (step < 0) {
          panel.appendChild(h('p', { class: 'muted' }, 'Press Play, Step or a stage above to follow this question through the pipeline. Space plays or pauses, the right arrow steps, R resets.'));
          return;
        }
        panel.appendChild(h('h4', null, `${step + 1}. ${STAGES[step]}`));
        for (const node of RENDER[step]()) panel.appendChild(node);
      }

      function drawTable() {
        const q = Q();
        table.textContent = '';
        const rows = d.variants.filter((v) => q.variants[v.id]).map((v) => ({ v, s: GA.ragstep.summary(d, q, v.id), diff: GA.ragstep.differences(d, q, v.id) }));
        const base = rows.find((r) => r.v.id === 'full').s;
        const cell = (val, changed, text) => h('td', { class: 'num' + (changed ? ' rs-changed' : '') }, text, changed ? h('span', { class: 'visually-hidden' }, ' (changed)') : null, changed ? h('span', { class: 'rs-dot', 'aria-hidden': 'true' }, '\u2022') : null);
        table.appendChild(h('p', { class: 'small muted' }, 'A dot marks a value that differs from the full pipeline. Reranker seconds are as recorded on a busy shared CPU on different days; compare prompt tokens for cost. Choose a row to step through that variant.'));
        table.appendChild(h('div', { class: 'table-wrap' }, h('table', { class: 'rs-table rs-cmp' },
          h('caption', { class: 'visually-hidden' }, `Variants of ${q.id} compared with the full pipeline`),
          h('thead', null, h('tr', null, ['Variant', 'Recall@k', 'First hit', 'Reranker', 'Prompt tokens', 'Status', 'Quotes verified', 'Faithfulness', 'Judge'].map((x) => h('th', { scope: 'col' }, x)))),
          h('tbody', null, rows.map(({ v, s }) => {
            const b = h('button', { type: 'button', class: 'btn small ghost' + (v.id === vid ? ' active' : ''), 'aria-pressed': String(v.id === vid) }, v.label);
            b.addEventListener('click', () => { vid = v.id; save(); drawAll(); const inp = vGroup.querySelector(`input[value="${v.id}"]`); if (inp) inp.focus(); });
            const isBase = v.id === 'full';
            return h('tr', { class: v.id === vid ? 'rs-sel' : null },
              h('th', { scope: 'row' }, b),
              cell(s.recall, !isBase && s.recall !== base.recall, `${pct(s.recall)} @${s.k}`),
              cell(s.mrr, !isBase && s.mrr !== base.mrr, s.mrr ? `#${Math.round(1 / s.mrr)}` : 'none'),
              cell(s.rerankS, !isBase && !!s.rerankS !== !!base.rerankS, s.rerankS ? `${s.rerankS.toFixed(1)} s` : 'off'),
              cell(s.promptTokens, !isBase && !!s.promptTokens && s.promptTokens !== base.promptTokens, s.promptTokens ? s.promptTokens.toLocaleString('en-IN') : '–'),
              cell(s.status, !isBase && !!s.status && s.status !== base.status, s.status ? STATUS[s.status] : 'retrieval only'),
              cell(s.verified, !isBase && !!s.status && allVerified(s) !== allVerified(base), s.quotes ? `${s.verified} of ${s.quotes}` : '–'),
              cell(s.faith, !isBase && !!s.status && s.faith !== base.faith, s.status ? fmtF(s.faith) : '–'),
              cell(s.verdict, !isBase && !!s.status && s.verdict !== base.verdict, s.verdict || '–'));
          })))));
      }

      function drawAll() {
        for (const inp of qGroup.querySelectorAll('input')) inp.checked = Number(inp.value) === qi;
        drawQuestion(); drawVariants(); drawStage(); drawTable();
      }
      drawAll();
      return () => { ctrl.pause(); };
    },
  });
})();
