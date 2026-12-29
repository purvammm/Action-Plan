/* 32-quiz.js — quiz engine (single, multi, order, match, short), retry incorrect, make-a-card, mixed quizzes. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;

  // index every question with its module and lesson so mixed quizzes and mastery can find them
  const QIDX = {};
  for (const m of D.modules) {
    for (const q of m.quiz || []) QIDX[q.id] = { q, module: m.id, lesson: null, src: 'module' };
    for (const L of m.lessons || []) for (const q of L.quick || []) QIDX[q.id] = { q, module: m.id, lesson: L.id, src: 'quick' };
  }
  GA.qindex = QIDX;

  function stats() { const s = store.state; s.qstats = s.qstats || {}; return s.qstats; }
  function record(qid, ok) {
    store.update((s) => { s.qstats = s.qstats || {}; const e = (s.qstats[qid] = s.qstats[qid] || { seen: 0, wrong: 0, last: null }); e.seen++; if (!ok) e.wrong++; e.last = ok ? 1 : 0; e.at = GA.today(); }, { silent: true });
  }
  const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

  function correctText(q) {
    if (q.type === 'single') return strip(q.options[q.answer].text_html);
    if (q.type === 'multi') return q.answer.map((i) => strip(q.options[i].text_html)).join('; ');
    if (q.type === 'order') return q.items.map(strip).join(' → ');
    if (q.type === 'match') return q.pairs.map((p) => `${strip(p.left_html)} = ${strip(p.right_html)}`).join('; ');
    if (q.type === 'short') return (q.accept || [])[0] || '';
    return '';
  }

  function shuffled(a) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }

  /** Build the answer UI for one question; returns {el, read(), grade(), lock()} */
  function questionUI(q, n, total) {
    const box = h('fieldset', { class: 'q', 'data-qid': q.id });
    box.appendChild(h('legend', { class: 'q-text' }, total > 1 ? h('span', { class: 'q-n' }, `${n}/${total}`) : null, h('span', { html: q.q_html })));
    const name = GA.ui.id('q');
    let read = () => null;
    let grade = () => false;
    let lock = () => {};
    if (q.type === 'single' || q.type === 'multi') {
      const multi = q.type === 'multi';
      if (multi) box.appendChild(h('p', { class: 'muted small', style: 'margin:.2em 0' }, 'Choose all that apply.'));
      const order = GA.seededOrder ? GA.seededOrder(q.options.length, q.id || q.q_html || '') : q.options.map((o, i) => i);   // stable shuffle; answers stay authored indices
      const rows = order.map((i) => {
        const id = GA.ui.id('qo');
        const input = h('input', { type: multi ? 'checkbox' : 'radio', name, id, value: String(i) });
        const row = h('label', { class: 'check-row opt', for: id }, input, h('span', { html: q.options[i].text_html }));
        box.appendChild(row);
        return { i, row, input };
      });
      read = () => (multi ? rows.filter((r) => r.input.checked).map((r) => r.i) : (rows.find((r) => r.input.checked) || {}).i);
      grade = (v) => (multi ? Array.isArray(v) && v.length === q.answer.length && v.every((x) => q.answer.includes(x)) : v === q.answer);
      lock = (v) => rows.forEach((r) => {
        r.input.disabled = true;
        const right = multi ? q.answer.includes(r.i) : r.i === q.answer;
        const picked = multi ? (v || []).includes(r.i) : v === r.i;
        r.row.classList.add(right ? 'right' : picked ? 'wrong' : 'other');
        const why = q.options[r.i].why_html || '';
        const labelled = /^\s*(<strong>)?\s*(correct|wrong|incorrect|not this one)\b/i.test(why); // the explanation already says it
        r.row.appendChild(h('span', { class: 'why', html: `${labelled ? '' : right ? '<strong>Correct.</strong> ' : picked ? '<strong>Not this one.</strong> ' : ''}${why}` }));
      });
    } else if (q.type === 'order') {
      let order = GA.shuffleKeep(q.items.map((x, i) => i));
      const ol = h('ol', { class: 'order-list' });
      const draw = () => {
        ol.innerHTML = '';
        order.forEach((idx, pos) => ol.appendChild(h('li', { class: 'order-item' }, h('span', { class: 'order-text', html: q.items[idx] }), h('span', { class: 'order-btns' },
          h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': `Move "${strip(q.items[idx])}" up`, disabled: pos === 0, on: { click: () => { [order[pos - 1], order[pos]] = [order[pos], order[pos - 1]]; draw(); const b = ol.children[pos - 1].querySelector('button'); if (b) b.focus(); } } }, '↑'),
          h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': `Move "${strip(q.items[idx])}" down`, disabled: pos === order.length - 1, on: { click: () => { [order[pos + 1], order[pos]] = [order[pos], order[pos + 1]]; draw(); const b = ol.children[pos + 1].querySelectorAll('button')[1]; if (b) b.focus(); } } }, '↓')))));
      };
      draw();
      box.appendChild(ol);
      read = () => order.slice();
      grade = (v) => v.every((x, i) => x === i);
      lock = (v) => { ol.querySelectorAll('button').forEach((b) => { b.disabled = true; }); Array.from(ol.children).forEach((li, pos) => li.classList.add(v[pos] === pos ? 'right' : 'wrong')); };
    } else if (q.type === 'match') {
      const rights = shuffled(q.pairs.map((p, i) => i));
      const sels = q.pairs.map((p, i) => {
        const id = GA.ui.id('qm');
        const sel = h('select', { id }, h('option', { value: '' }, 'Choose…'), rights.map((j) => h('option', { value: String(j) }, strip(q.pairs[j].right_html))));
        box.appendChild(h('div', { class: 'match-row' }, h('label', { for: id, html: q.pairs[i].left_html }), sel));
        return sel;
      });
      read = () => sels.map((s) => (s.value === '' ? null : Number(s.value)));
      grade = (v) => v.every((x, i) => x === i);
      lock = (v) => sels.forEach((s, i) => { s.disabled = true; s.parentElement.classList.add(v[i] === i ? 'right' : 'wrong'); if (v[i] !== i) s.parentElement.appendChild(h('span', { class: 'why' }, `Answer: ${strip(q.pairs[i].right_html)}`)); });
    } else if (q.type === 'short') {
      const id = GA.ui.id('qs');
      const input = h('input', { type: 'text', id, autocomplete: 'off', spellcheck: 'false' });
      box.appendChild(h('div', { class: 'field' }, h('label', { for: id, class: 'visually-hidden' }, 'Your answer'), input));
      read = () => input.value;
      grade = (v) => GA.match.matches(v, q.accept);
      lock = () => { input.disabled = true; };
      box._input = input;
    }
    return { el: box, read, grade, lock };
  }

  function explain(q, ok) {
    const fb = h('div', { class: ['q-feedback', ok ? 'ok' : 'bad'] }, h('p', { class: ok ? 'ok-text' : 'bad-text' }, ok ? 'Correct.' : 'Not quite.'));
    if (q.type !== 'single' && q.type !== 'multi') {
      if (!ok) fb.appendChild(h('p', { class: 'small' }, h('strong', null, 'Answer: '), correctText(q)));
      if (q.why_html) fb.appendChild(h('p', { class: 'small', html: q.why_html }));
    }
    return fb;
  }

  function makeCard(q) {
    const id = `w-${q.id}`;
    if (store.state.cards[id]) { GA.ui.toast('That card is already in your deck.'); return; }
    GA.cards.add([{ id, front_html: q.q_html, back_html: `${GA.esc(correctText(q))}${q.why_html ? '<br><span class="muted">' + q.why_html + '</span>' : ''}` }], 'wrong-answer', true);
    GA.ui.toast('Card added to your deck (due today).', { tone: 'ok' });
  }

  /** Main entry. mode: quick (all on one screen), quiz | review | checkpoint (one at a time). */
  function render(el, questions, opts) {
    opts = opts || {};
    el.innerHTML = '';
    const qs = (questions || []).filter((q) => q && q.type);
    if (!qs.length) { el.appendChild(h('p', { class: 'muted' }, 'No questions available yet for this quiz.')); return; }
    const results = {};
    const started = Date.now();
    const wrap = h('div', { class: ['quiz', `quiz-${opts.mode || 'quiz'}`] });
    el.appendChild(wrap);
    let timerEl = null, timerHandle = null;
    const finish = () => {
      clearInterval(timerHandle);
      const total = qs.length, score = Object.values(results).filter((r) => r.ok).length;
      const secs = Math.round((Date.now() - started) / 1000);
      const wrong = qs.filter((q) => !(results[q.id] && results[q.id].ok)).map((q) => q.id);
      if (opts.id) store.update((s) => { s.quiz[opts.id] = (s.quiz[opts.id] || []).concat([{ at: new Date().toISOString(), score, total, secs, wrong }]).slice(-5); });
      const res = { score, total, secs, wrong };
      if (opts.mode !== 'quick') {
        wrap.innerHTML = '';
        const pct = total ? score / total : 0;
        wrap.appendChild(h('div', { class: 'card quiz-result' }, h('div', { class: 'card-head' }, h('div', null, h('h3', { style: 'margin:0' }, `You scored ${score} out of ${total}`),
          h('p', { class: 'card-sub' }, `${GA.fmt.pct(pct)} · ${Math.floor(secs / 60)} min ${secs % 60} s${pct >= 0.8 ? ' · strong' : pct >= 0.6 ? ' · getting there' : ' · revisit the lessons below'}`)), GA.ui.ring(pct, { size: 56, label: 'Score' })),
          wrong.length ? h('div', null, h('p', { class: 'small' }, 'Missed:'), h('ul', { class: 'small' }, wrong.map((id) => { const info = QIDX[id] || {}; const q = qs.find((x) => x.id === id); const L = info.lesson && GA.idx.lesson[info.lesson];
            return h('li', null, h('span', { html: q ? q.q_html : id }), ' ', L ? h('a', { href: GA.lessonRoute(L) }, `(lesson ${L.num})`) : info.module ? h('a', { href: `#/learn/${info.module}` }, `(module ${GA.idx.module[info.module].num})`) : null,
              ' ', h('button', { type: 'button', class: 'btn small ghost', on: { click: () => makeCard(q) } }, 'Make a card')); }))) : h('p', null, 'Every answer correct.'),
          h('div', { class: 'btn-row' }, wrong.length ? h('button', { type: 'button', class: 'btn primary', on: { click: () => render(el, qs.filter((q) => wrong.includes(q.id)), Object.assign({}, opts, { id: opts.id ? `${opts.id}` : null, timed: null })) } }, `Retry incorrect (${wrong.length})`) : null,
            h('button', { type: 'button', class: 'btn', on: { click: () => render(el, questions, opts) } }, 'Start again'))));
      }
      if (opts.onDone) opts.onDone(res);
      return res;
    };
    if (opts.timed) {
      let left = opts.timed;
      timerEl = h('div', { class: 'quiz-timer', role: 'timer', 'aria-live': 'off' });
      const draw = () => { timerEl.textContent = `Time left ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; };
      draw();
      timerHandle = setInterval(() => { left--; draw(); if (left <= 0) { GA.ui.toast('Time is up: the test was submitted.'); finish(); } }, 1000);
      el.insertBefore(timerEl, wrap);
    }
    if (opts.mode === 'quick') {
      qs.forEach((q, i) => {
        const ui = questionUI(q, i + 1, qs.length);
        const btn = h('button', { type: 'button', class: 'btn small' }, 'Check');
        const slot = h('div');
        btn.addEventListener('click', () => {
          const v = ui.read();
          if (v == null || (Array.isArray(v) && !v.length) || v === '') { GA.ui.toast('Choose or type an answer first.'); return; }
          const ok = ui.grade(v);
          ui.lock(v); btn.disabled = true;
          slot.appendChild(explain(q, ok));
          results[q.id] = { ok };
          record(q.id, ok);
          if (!ok) slot.appendChild(h('button', { type: 'button', class: 'btn small ghost', on: { click: () => makeCard(q) } }, 'Make a card'));
          if (Object.keys(results).length === qs.length) finish();
        });
        if (ui.el._input) ui.el._input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } });
        wrap.appendChild(h('div', { class: 'quick-q card tight' }, ui.el, h('div', { class: 'btn-row' }, btn), slot));
      });
      return;
    }
    let idx = 0;
    const step = () => {
      wrap.innerHTML = '';
      const q = qs[idx];
      const ui = questionUI(q, idx + 1, qs.length);
      const prog = GA.ui.progressBar(idx / qs.length, `Question ${idx + 1} of ${qs.length}`);
      const check = h('button', { type: 'button', class: 'btn primary' }, 'Check');
      const next = h('button', { type: 'button', class: 'btn primary', hidden: true }, idx === qs.length - 1 ? 'See results' : 'Next question');
      const slot = h('div', { 'aria-live': 'polite' });
      check.addEventListener('click', () => {
        const v = ui.read();
        if (v == null || (Array.isArray(v) && !v.length) || v === '' || (Array.isArray(v) && v.some((x) => x == null))) { GA.ui.toast('Answer the question first.'); return; }
        const ok = ui.grade(v);
        ui.lock(v);
        results[q.id] = { ok };
        record(q.id, ok);
        slot.appendChild(explain(q, ok));
        if (!ok) slot.appendChild(h('button', { type: 'button', class: 'btn small ghost', on: { click: () => makeCard(q) } }, 'Make a card'));
        check.hidden = true; next.hidden = false; next.focus();
      });
      next.addEventListener('click', () => { idx++; if (idx >= qs.length) finish(); else { step(); const f = wrap.querySelector('input,select,button'); if (f) f.focus(); } });
      if (ui.el._input) ui.el._input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!check.hidden) check.click(); else next.click(); } });
      const info = QIDX[q.id];
      wrap.appendChild(h('div', { class: 'card' }, prog, info && opts.mode !== 'quiz' ? h('p', { class: 'muted small', style: 'margin:8px 0 0' }, `From module ${(GA.idx.module[info.module] || {}).num}`) : null, ui.el, slot, h('div', { class: 'btn-row' }, check, next)));
    };
    step();
  }

  /** Interleaved questions from several modules; recent misses first when weakFirst. */
  function mixed({ modules, count, weakFirst, focus } = {}) {
    const st = stats();
    const mods = (modules && modules.length ? modules : D.modules.map((m) => m.id)).filter((id) => GA.idx.module[id]);
    const pools = {};
    for (const [id, info] of Object.entries(QIDX)) {
      if (!mods.includes(info.module)) continue;
      const s = st[id] || {};
      let w = 1 + Math.random();
      if (weakFirst) w += (s.last === 0 ? 4 : 0) + Math.min(3, s.wrong || 0) - (s.seen && s.last === 1 ? 0.5 : 0);
      if (focus && info.module === focus) w += 1.5;
      if (info.src === 'module') w += 0.3;
      (pools[info.module] = pools[info.module] || []).push([w, info.q]);
    }
    for (const k of Object.keys(pools)) pools[k].sort((a, b) => b[0] - a[0]);
    const out = [];
    const keys = Object.keys(pools).sort((a, b) => (focus === a ? -1 : focus === b ? 1 : (pools[b][0] || [0])[0] - (pools[a][0] || [0])[0]));
    const want = count || 12;
    while (out.length < want && keys.some((k) => pools[k].length)) {
      for (const k of keys) { if (out.length >= want) break; const nx = pools[k].shift(); if (nx) out.push(nx[1]); }
    }
    return out;
  }

  /** Questions answered wrongly last time. */
  function retryPool(limit) {
    const st = stats();
    return Object.entries(st).filter(([id, s]) => s.last === 0 && QIDX[id]).sort((a, b) => (b[1].wrong || 0) - (a[1].wrong || 0)).slice(0, limit || 15).map(([id]) => QIDX[id].q);
  }

  GA.quiz = { render, mixed, retryPool, correctText, makeCard };
})();
