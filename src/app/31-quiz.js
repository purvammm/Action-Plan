/* Quiz engine (B5, retrieval first): single, multi, order, match and text questions; every option's
 * explanation after answering; score, time and a saved attempt; Retry incorrect; Make a card on wrong
 * answers; weekly mixed quizzes that interleave modules; the retry queue.
 *   App.quiz.renderQuestion(q, {onAnswer, checkLabel, hint, seed}) -> Node   (renders and grades; records nothing)
 *   App.quiz.run({title, questionIds, kind, ref, onDone(result), headingLevel}) -> Node   (records answers and the attempt)
 *   App.quiz.mixed(moduleIds, count, seed) -> qids        App.quiz.retryQueue() -> qids due for a retry
 * Routes: #/quiz/module/m06, #/quiz/lesson/l6.2, #/quiz/mixed/rev2, #/quiz/retry/all, #/quiz/placement/m05,
 *         #/quiz/checkpoint/cp2. Owned by shell-learn. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const U = App.util;
  const L = App.learn;
  const st = () => App.store.state;

  const HINT = {
    single: 'Choose one answer.',
    multi: 'Choose every answer that applies.',
    order: 'Put the items in order with the Move up and Move down buttons.',
    match: 'Match each item on the left with one on the right.',
    text: 'Type a short answer. Case, spaces and quotes do not matter.',
  };
  const isRe = (a) => /^\/.*\/[a-z]*$/.test(String(a));
  const plainAnswer = (answers) => (answers || []).find((a) => !isRe(a)) || (answers || [])[0] || '';
  const getQ = (q) => (typeof q === 'string' ? L.question(q) : q);
  const verdictBadge = (ok, words) => {
    const b = L.ui.badge(words || (ok ? 'Correct' : 'Not quite'), ok ? 'ok' : 'bad');
    const i = L.icon(ok ? 'check' : 'close', 14);
    if (i) b.prepend(i); else b.prepend(ok ? '✓ ' : '✗ ');
    return b;
  };
  L.verdictBadge = verdictBadge;

  /** The right answer as plain text (feedback, the result list and cards). */
  function correctText(q) {
    switch (q.type) {
      case 'single': case 'multi': case 'predict': case 'choose':
        return q.options.filter((o) => o.correct).map((o) => App.text(o.text).trim()).join('; ');
      case 'order': return q.items.map((x, i) => `${i + 1}. ${App.text(x).trim()}`).join('  ');
      case 'match': return q.pairs.map(([a, b]) => `${App.text(a).trim()} → ${App.text(b).trim()}`).join('; ');
      case 'text': return plainAnswer(q.answers);
      default: return '';
    }
  }
  /** Back of a "Make a card" card: the right answer and why (plain text; custom cards are learner text). */
  function cardAnswer(q) {
    let why = '';
    if (q.options) why = q.options.filter((o) => o.correct).map((o) => App.text(o.why).trim()).filter(Boolean).join(' ');
    if (!why && q.explain) why = App.text(q.explain).trim();
    return (correctText(q) + (why ? `\n\n${why}` : '')).slice(0, 3900);
  }

  // ------------------------------------------------------------------ one question
  function choiceUi(q, uid, ids, multi, opts) {
    const order = U.shuffle(q.options.map((_, i) => i), opts.seed);
    const group = h('div.qz-options', { role: multi ? 'group' : 'radiogroup', 'aria-labelledby': ids.text, 'aria-describedby': ids.hint });
    const inputs = [];
    const rows = order.map((i) => {
      const o = q.options[i];
      const inp = h('input', { type: multi ? 'checkbox' : 'radio', name: uid, value: String(i), id: `${uid}-o${i}` });
      inputs[i] = inp;
      const row = h('div.opt', { dataset: { i: String(i) } }, h('label.opt-label', { for: inp.id }, inp, L.inlineHtml(o.text, 'span', 'opt-text')), h('div.opt-why', { hidden: true }));
      group.appendChild(row);
      return row;
    });
    const tag = (correct, picked) => {
      if (correct && picked) return 'Correct, and you chose it.';
      if (correct) return multi ? 'Correct, but you did not choose it.' : 'This is the correct answer.';
      if (picked) return 'You chose this; it is not correct.';
      return 'Not correct.';
    };
    return {
      el: group,
      emptyMsg: multi ? 'Choose at least one answer first.' : 'Choose an answer first.',
      focusFirst: () => { const f = rows[0] && rows[0].querySelector('input'); if (f) f.focus(); },
      read: () => { const sel = order.filter((i) => inputs[i].checked); return sel.length ? (multi ? sel.slice().sort((a, b) => a - b) : sel[0]) : null; },
      grade: (a) => {
        if (!multi) return !!(q.options[a] && q.options[a].correct);
        const right = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
        return right.length === a.length && right.every((i) => a.includes(i));
      },
      lock: () => inputs.forEach((x) => { if (x) x.disabled = true; }),
      reveal: (a) => {
        const picked = new Set([].concat(a));
        for (const row of rows) {
          const i = Number(row.dataset.i);
          const o = q.options[i];
          const p = picked.has(i);
          row.classList.add(o.correct ? 'is-correct' : p ? 'is-wrong' : 'is-other');
          if (p) row.classList.add('is-picked');
          const why = row.querySelector('.opt-why');
          why.hidden = false;
          why.append(h('strong.opt-tag', (o.correct ? '✓ ' : p ? '✗ ' : '') + tag(o.correct, p)), ' ', L.inlineHtml(o.why || ''));
        }
      },
    };
  }

  function orderUi(q, uid, ids, opts) {
    const n = q.items.length;
    const plain = q.items.map((x) => App.text(x).trim());
    let perm = U.shuffle(q.items.map((_, i) => i), opts.seed);
    for (let k = 1; k < 6 && n > 1 && perm.every((v, i) => v === i); k++) perm = U.shuffle(perm, opts.seed == null ? undefined : opts.seed + k);
    if (n > 1 && perm.every((v, i) => v === i)) perm = perm.slice(1).concat(perm[0]);
    const live = h('p.visually-hidden', { 'aria-live': 'polite' });
    const list = h('ol.qz-order', { 'aria-labelledby': ids.text, 'aria-describedby': ids.hint });
    const number = () => Array.from(list.children).forEach((li, k) => { li.querySelector('.ord-pos').textContent = String(k + 1); });
    function move(li, d, btn) {
      const items = Array.from(list.children);
      const k = items.indexOf(li);
      const j = k + d;
      const name = plain[Number(li.dataset.i)];
      if (j < 0 || j >= items.length) { live.textContent = `“${name}” is already ${d < 0 ? 'first' : 'last'}.`; return; }
      if (d < 0) list.insertBefore(li, items[j]); else list.insertBefore(li, items[j].nextSibling);
      number();
      btn.focus();
      live.textContent = `“${name}” moved to position ${j + 1} of ${items.length}.`;
    }
    for (const i of perm) {
      const upIcon = L.icon('chevronDown', 16);
      if (upIcon) upIcon.classList.add('icon-flip');
      const up = h('button.btn.btn-sm.ord-btn.ord-up', { type: 'button', 'aria-label': `Move up: ${plain[i]}` }, upIcon, h('span.ord-btn-t', { 'aria-hidden': 'true' }, 'Up'));
      const down = h('button.btn.btn-sm.ord-btn.ord-down', { type: 'button', 'aria-label': `Move down: ${plain[i]}` }, L.icon('chevronDown', 16), h('span.ord-btn-t', { 'aria-hidden': 'true' }, 'Down'));
      const li = h('li.ord-item', { dataset: { i: String(i) } }, h('span.ord-pos.tnum', { 'aria-hidden': 'true' }), L.inlineHtml(q.items[i], 'span', 'ord-text'), h('span.ord-btns', up, down), h('p.ord-why', { hidden: true }));
      up.addEventListener('click', () => move(li, -1, up));
      down.addEventListener('click', () => move(li, 1, down));
      list.appendChild(li);
    }
    number();
    return {
      el: h('div.qz-order-wrap', list, live),
      focusFirst: () => { const b = list.querySelector('button'); if (b) b.focus(); },
      read: () => Array.from(list.children).map((li) => Number(li.dataset.i)),
      grade: (a) => a.every((v, k) => v === k),
      lock: () => list.querySelectorAll('.ord-btns').forEach((x) => x.remove()),
      reveal: () => {
        Array.from(list.children).forEach((li, k) => {
          const i = Number(li.dataset.i);
          const ok = i === k;
          li.classList.add(ok ? 'is-correct' : 'is-wrong');
          const w = li.querySelector('.ord-why');
          w.hidden = false;
          w.textContent = ok ? '✓ Right place' : `✗ Belongs at position ${i + 1}`;
        });
      },
      extra: () => h('div.qz-correct-order', h('p.qz-sub', 'The correct order'), h('ol', q.items.map((x) => h('li', L.inlineHtml(x))))),
    };
  }

  function matchUi(q, uid, ids, opts) {
    const rights = U.shuffle(q.pairs.map((_, i) => i), opts.seed == null ? undefined : opts.seed + 11);
    const rows = q.pairs.map(([left], i) => {
      const id = `${uid}-m${i}`;
      const sel = h('select.qz-select', { id }, h('option', { value: '' }, 'Choose…'), rights.map((j) => h('option', { value: String(j) }, App.text(q.pairs[j][1]).trim())));
      const why = h('p.match-why', { hidden: true });
      const row = h('div.match-row', L.inlineHtml(left, 'label', 'match-left'), sel, why);
      row.querySelector('label').setAttribute('for', id);
      return { i, sel, why, row };
    });
    const same = (j, i) => j === i || App.text(q.pairs[j][1]).trim() === App.text(q.pairs[i][1]).trim();
    return {
      el: h('div.qz-match', { role: 'group', 'aria-labelledby': ids.text, 'aria-describedby': ids.hint }, rows.map((r) => r.row)),
      emptyMsg: 'Match every item first.',
      focusFirst: () => { const r = rows.find((x) => !x.sel.value) || rows[0]; r.sel.focus(); },
      read: () => (rows.some((r) => r.sel.value === '') ? null : rows.map((r) => Number(r.sel.value))),
      grade: (a) => a.every((j, i) => same(j, i)),
      lock: () => rows.forEach((r) => { r.sel.disabled = true; }),
      reveal: (a) => rows.forEach((r, i) => {
        const ok = same(a[i], i);
        r.row.classList.add(ok ? 'is-correct' : 'is-wrong');
        r.why.hidden = false;
        r.why.textContent = ok ? '✓ Correct' : `✗ The match is: ${App.text(q.pairs[i][1]).trim()}`;
      }),
    };
  }

  function textUi(q, uid, ids) {
    const id = uid + '-in';
    const inp = h('input.qz-input', { type: 'text', id, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': `${ids.text} ${ids.hint}` });
    const note = h('p.qz-accepted', { hidden: true });
    return {
      el: h('div.qz-text-answer', h('label.qz-label', { for: id }, 'Your answer'), inp, note),
      emptyMsg: 'Type an answer first.',
      focusFirst: () => inp.focus(),
      read: () => (inp.value.trim() ? inp.value : null),
      grade: (a) => U.matches(a, q.answers),
      lock: () => { inp.readOnly = true; },
      reveal: (a, ok) => { inp.classList.add(ok ? 'is-correct' : 'is-wrong'); note.hidden = false; note.textContent = ok ? `✓ Accepted. The expected answer is “${plainAnswer(q.answers)}”.` : `✗ The expected answer is “${plainAnswer(q.answers)}”.`; },
      onEnter: (fn) => inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); fn(); } }),
    };
  }

  /** Render one question with a Check button. Grading and explanations happen here; nothing is saved.
   *  opts: {onAnswer({qid, correct, answer, node}), checkLabel, hint, seed, focus} */
  function renderQuestion(qIn, opts = {}) {
    const q = getQ(qIn);
    if (!q) return h('p.error', 'This question is not in this build of the course.');
    const uid = U.uid('q');
    const ids = { text: uid + '-t', hint: uid + '-h' };
    const root = h('div.qz', { dataset: { qid: q.id, type: q.type } });
    root.appendChild(L.prose(q.q || '', 'qz-text', { top: 4 }));
    root.lastChild.id = ids.text;
    root.appendChild(h('p.qz-hint', { id: ids.hint }, opts.hint || HINT[q.type] || HINT.single));
    let ui;
    if (q.type === 'single' || q.type === 'predict' || q.type === 'choose') ui = choiceUi(q, uid, ids, false, opts);
    else if (q.type === 'multi') ui = choiceUi(q, uid, ids, true, opts);
    else if (q.type === 'order') ui = orderUi(q, uid, ids, opts);
    else if (q.type === 'match') ui = matchUi(q, uid, ids, opts);
    else if (q.type === 'text') ui = textUi(q, uid, ids);
    else return h('p.error', `Unknown question type “${q.type}”.`);
    const msg = h('p.qz-msg', { 'aria-live': 'polite' });
    const feedback = h('div.qz-feedback', { tabindex: '-1', hidden: true });
    const checkBtn = h('button.btn.btn-primary.qz-check', { type: 'button' }, opts.checkLabel || 'Check answer');
    root.append(ui.el, h('div.qz-actions.row', checkBtn), msg, feedback);
    let result = null;
    function check() {
      if (result) return result;
      const answer = ui.read();
      if (answer == null) { msg.textContent = ui.emptyMsg || 'Choose an answer first.'; if (ui.focusFirst) ui.focusFirst(); return null; }
      msg.textContent = '';
      const correct = !!ui.grade(answer);
      ui.lock();
      ui.reveal(answer, correct);
      checkBtn.closest('.qz-actions').remove();
      root.classList.add(correct ? 'is-right' : 'is-wrong');
      feedback.hidden = false;
      feedback.appendChild(h('p.qz-verdict', verdictBadge(correct), correct ? null : h('span.qz-right', ' The answer: ', h('span', correctText(q)))));
      if (ui.extra && !correct) feedback.appendChild(ui.extra());
      if (q.explain) feedback.appendChild(L.prose(q.explain, 'qz-explain', { top: 4 }));
      L.code.enhance(feedback);
      result = { qid: q.id, correct, answer, node: root };
      if (opts.onAnswer) { try { opts.onAnswer(result); } catch (e) { console.error(e); } }
      if (opts.focus !== false) L.focus(feedback);
      return result;
    }
    checkBtn.addEventListener('click', check);
    if (ui.onEnter) ui.onEnter(check);
    root.check = check;
    return root;
  }

  // ------------------------------------------------------------------ cards from wrong answers
  const cardSource = (q) => `Quiz question ${q.id}${q.module && L.mod(q.module) ? ` (Module ${L.mod(q.module).n})` : ''}`;
  function makeCardButton(q) {
    const src = cardSource(q);
    const existing = () => (st().customCards || []).find((c) => c.source === src);
    const label = h('span', 'Make a card');
    const btn = h('button.btn.btn-sm.make-card', { type: 'button' }, label);
    const paint = () => { const has = !!existing(); label.textContent = has ? 'Card in your deck' : 'Make a card'; btn.setAttribute('aria-disabled', String(has)); btn.classList.toggle('is-made', has); };
    btn.addEventListener('click', () => {
      if (existing()) return;
      const id = App.srs.addCustom({ q: App.text(q.q).trim(), a: cardAnswer(q), source: src });
      if (!id) return;
      paint();
      L.ui.toast('Card added to your flashcards. It is due today.', { kind: 'ok', action: { label: 'Undo', fn: () => { App.srs.removeCustom(id); paint(); } } });
    });
    paint();
    return btn;
  }

  // ------------------------------------------------------------------ a whole quiz
  /** run({title, questionIds, kind, ref, onDone(result), headingLevel, emptyText}) -> Node */
  function run(opts = {}) {
    const all = (opts.questionIds || []).filter((id) => L.question(id));
    const lvl = U.clamp(opts.headingLevel || 2, 2, 5);
    const root = h('section.quiz', { 'aria-label': opts.title || 'Quiz', dataset: { kind: opts.kind || 'module', ref: opts.ref || '' } });
    if (!all.length) { root.appendChild(L.ui.empty(opts.emptyText || 'There are no questions for this quiz in this build of the course.')); return root; }
    const head = h('div.quiz-head');
    const stage = h('div.quiz-stage');
    root.append(head, stage);
    let r = null;
    let seedBase = L.hashSeed((opts.ref || '') + Date.now());

    function start(ids, retry) {
      seedBase = (seedBase + 977) % 233280;
      r = { ids: ids.slice(), retry, i: 0, results: {}, t0: Date.now() };
      show();
    }
    function show(focus) {
      const n = r.ids.length;
      const qid = r.ids[r.i];
      const title = h('h' + lvl + '.quiz-pos', { tabindex: '-1' }, r.retry ? `Retry incorrect · question ${r.i + 1} of ${n}` : `Question ${r.i + 1} of ${n}`);
      head.replaceChildren(title, L.ui.bar((r.i / n) * 100, 'Questions answered', { valueText: `${r.i} of ${n} answered` }));
      const after = h('div.quiz-after.row');
      const node = renderQuestion(qid, {
        seed: (seedBase + r.i * 131) % 233280,
        onAnswer: (res) => {
          r.results[qid] = res.correct ? 1 : 0;
          App.progress.recordAnswer(qid, res.correct);
          if (!res.correct) after.appendChild(makeCardButton(L.question(qid)));
          const last = r.i === n - 1;
          after.appendChild(h('button.btn.btn-primary.quiz-next', { type: 'button', onclick: () => { if (last) finish(); else { r.i += 1; show(true); } } }, last ? 'See your result' : 'Next question'));
        },
      });
      stage.replaceChildren(node, after);
      if (focus) L.focus(title);
    }
    function finish() {
      const ms = Date.now() - r.t0;
      const total = r.ids.length;
      const score = r.ids.reduce((a, id) => a + (r.results[id] || 0), 0);
      const kind = r.retry ? 'retry' : opts.kind || 'module';
      const att = { id: 'at-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind, ref: opts.ref || null, at: new Date().toISOString(), ms, score, total, answers: { ...r.results } };
      if (r.retry) att.of = opts.kind || 'module';
      App.store.update((s) => { s.attempts.push(att); if (s.attempts.length > 300) s.attempts.splice(0, s.attempts.length - 300); }, { what: 'attempt' });
      const wrong = r.ids.filter((id) => !r.results[id]);
      const res = { attempt: att, score, total, ms, wrong, kind, ref: att.ref, pct: L.pct(score, total) };
      summary(res);
      if (opts.onDone) { try { opts.onDone(res); } catch (e) { console.error(e); } }
    }
    function summary(res) {
      const t = h('h' + lvl + '.quiz-result-title', { tabindex: '-1' }, `Your result: ${res.score} of ${res.total} (${res.pct}%)`);
      head.replaceChildren(t, L.ui.bar(res.pct, 'Score', { kind: res.pct >= 80 ? 'ok' : res.pct >= 50 ? 'warn' : 'bad', valueText: `${res.score} of ${res.total} correct` }));
      const actions = h('div.row.quiz-actions');
      if (res.wrong.length) actions.appendChild(h('button.btn.btn-primary.retry-btn', { type: 'button', onclick: () => { start(res.wrong, true); L.focus(head.firstChild); } }, `Retry incorrect (${res.wrong.length})`));
      actions.appendChild(h('button.btn.again-btn', { type: 'button', onclick: () => { start(all, false); L.focus(head.firstChild); } }, 'Start the quiz again'));
      const ids = r.ids;
      const results = r.results;
      stage.replaceChildren(
        h('p.quiz-meta', `Time: ${L.fmtDuration(res.ms)}. `, res.wrong.length ? `${L.plural(res.wrong.length, 'question')} will come back for a retry tomorrow. ` : 'Every answer was right. ', 'Saved to your progress.'),
        actions,
        h('h' + Math.min(6, lvl + 1) + '.quiz-review-title', 'Question by question'),
        h('ol.quiz-review', ids.map((id) => {
          const q = L.question(id);
          const ok = !!results[id];
          const why = q.explain || (q.options ? q.options.filter((o) => o.correct).map((o) => `<p>${o.why}</p>`).join('') : '');
          return h('li.qr-item', { class: ok ? 'is-right' : 'is-wrong' },
            h('p.qr-verdict', verdictBadge(ok, ok ? 'Correct' : 'Wrong')),
            L.prose(q.q, 'qr-q', { top: 5 }),
            h('p.qr-answer', h('strong', 'Answer: '), correctText(q)),
            why ? (() => { const d = h('details.qr-why', h('summary', 'Why')); d.appendChild(L.prose(why, null, { top: 5 })); return d; })() : null,
            ok ? null : makeCardButton(q));
        })));
      L.focus(t);
    }
    start(all, false);
    return root;
  }

  // ------------------------------------------------------------------ question pools
  /** Interleaved questions from several modules' quizzes (quick questions fill in for unwritten quizzes).
   *  Within each module, questions answered wrongly last time come first, then unseen ones. */
  function mixed(moduleIds, count, seed) {
    const C = App.C;
    const s0 = seed == null ? Math.floor(Math.random() * 233280) : typeof seed === 'number' ? Math.abs(Math.floor(seed)) % 233280 : L.hashSeed(seed);
    const rank = (id) => { const x = st().qstats[id]; return !x ? 1 : x.lastOk === false ? 0 : 2; };
    const pools = (moduleIds || []).map((mid, k) => {
      const m = L.mod(mid);
      let ids = m ? m.quiz.filter((id) => C.questions[id]) : [];
      if (ids.length < 5) ids = ids.concat(Object.values(C.questions).filter((q) => q.module === mid && q.quick).map((q) => q.id));
      return U.shuffle(ids, (s0 + k * 7919) % 233280).map((id, i) => ({ id, r: rank(id), i })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.id);
    }).filter((p) => p.length);
    const out = [];
    const n = Math.max(0, count || 0);
    while (out.length < n && pools.some((p) => p.length)) for (const p of pools) if (p.length && out.length < n) out.push(p.shift());
    return U.shuffle(out, (s0 + 104729) % 233280);
  }
  /** Questions answered wrongly on an earlier day whose retry day has come. */
  function retryQueue() { return App.progress.retryDue(); }
  /** Wrong answers waiting for a later retry day (shown as "Retry them now"). */
  const retryLater = () => Object.entries(st().qstats).filter(([id, x]) => x && x.retry && x.retry > U.dayKey() && L.question(id)).map(([id]) => id);

  App.quiz = { renderQuestion, run, mixed, retryQueue, correctText, cardAnswer, makeCardButton };

  // ------------------------------------------------------------------ #/quiz/:kind/:ref
  function history(kind, ref) {
    const all = L.attemptsFor(kind, ref);
    if (!all.length) return null;
    const best = all.reduce((a, x) => Math.max(a, x.total ? x.score / x.total : 0), 0);
    const recent = all.slice(-3).reverse().map((a) => `${a.score} of ${a.total} on ${L.fmtDay(a.at)}`).join(', ');
    return h('p.quiz-history.muted', `Best so far ${Math.round(best * 100)}%. Recent attempts: ${recent}.`);
  }
  const KICKER = { module: 'Module quiz', lesson: 'Quick questions', mixed: 'Mixed quiz', retry: 'Retry incorrect', placement: 'Placement check', checkpoint: 'Checkpoint test' };

  function quizPage(p) {
    const kind = p.kind;
    const ref = p.ref;
    let title = '';
    let lead = '';
    let ids = [];
    let attKind = kind;
    let back = null;
    let onDone = null;
    let empty = null;
    const extra = h('div.quiz-extra');
    if (kind === 'module' || kind === 'placement') {
      const m = L.mod(ref);
      if (!m) return L.notFound('Quiz not found');
      ids = m.quiz.slice();
      back = { href: `#/learn/${m.id}`, label: `Module ${m.n}` };
      if (kind === 'module') {
        title = `Module ${m.n} quiz: ${m.title}`;
        lead = `${L.plural(ids.length, 'question')}. Every option is explained after you answer. Wrong answers come back for a retry tomorrow.`;
      } else {
        title = `Placement check: Module ${m.n}`;
        lead = `“I already know this: test me.” Score 80% or more and you can mark the module's ${L.plural(m.lessons.filter((x) => L.lesson(x)).length, 'lesson')} complete. Nothing is locked either way.`;
        onDone = (res) => {
          const passed = res.pct >= 80;
          App.store.update((s) => { s.placement[m.id] = { score: res.score, total: res.total, at: res.attempt.at, passed }; }, { what: 'placement' });
          const lids = m.lessons.filter((x) => L.lesson(x) && !App.progress.lessonDone(x));
          extra.replaceChildren(h('div.callout', { class: passed ? 'callout-tip' : 'callout-note', role: 'note' },
            h('p.callout-title', passed ? 'You passed the placement check' : 'Not yet: work through the module'),
            h('p', passed ? `${res.pct}% is enough to skip ahead. Marking the lessons complete adds their flashcards to your review deck, so the ideas still come back for review.` : `${res.pct}% is below 80%. The lessons will fill the gaps quickly; start with the questions you missed.`),
            passed && lids.length ? h('p', h('button.btn.btn-primary', { type: 'button', onclick: (e) => {
              for (const lid of lids) App.progress.completeLesson(lid, { tested: true });
              e.currentTarget.replaceWith(h('span', L.statusBadge('done', `${L.plural(lids.length, 'lesson')} marked complete`)));
              L.ui.toast(`Module ${m.n}: ${L.plural(lids.length, 'lesson')} marked complete after the placement check.`, { kind: 'ok' });
            } }, `Mark the ${L.plural(lids.length, 'lesson')} complete`)) : null,
            h('p', h('a', { href: `#/learn/${m.id}` }, `Go to Module ${m.n}`))));
        };
      }
    } else if (kind === 'lesson') {
      const l = L.lesson(ref);
      if (!l) return L.notFound('Quiz not found');
      ids = l.quick.slice();
      attKind = 'quick';
      title = `Quick questions: ${l.n} ${l.title}`;
      lead = 'The three questions from the end of the lesson.';
      back = { href: `#/learn/${l.module}/${l.id}`, label: `Lesson ${l.n}` };
    } else if (kind === 'mixed' || kind === 'checkpoint') {
      const rv = App.C.reviews[ref];
      const cp = App.C.checkpoints[ref];
      if (kind === 'mixed' && rv) {
        ids = mixed(rv.quizFrom, rv.quizCount, `${ref}:${U.dayKey()}`);
        title = `${rv.title}: mixed quiz`;
        lead = `${L.plural(ids.length, 'question')} that interleave Modules ${rv.quizFrom.map((x) => L.mod(x).n).join(', ')}. Mixing topics makes you choose the right idea, not just recall it.`;
        back = { href: `#/review/${ref}`, label: 'The review' };
      } else if (cp) {
        const c = cp.content && cp.content.mixed;
        const mods = c ? c.modules : (L.phase(cp.phase) || { modules: [] }).modules;
        ids = mixed(mods, c ? c.count : 20, `${ref}:${U.dayKey()}`);
        attKind = 'checkpoint';
        title = `${cp.title}: mixed test`;
        lead = `${L.plural(ids.length, 'question')} from Modules ${mods.map((x) => L.mod(x).n).join(', ')}.`;
        back = { href: `#/checkpoint/${ref}`, label: 'The checkpoint' };
      } else {
        const mods = String(ref).split(',').filter((x) => L.mod(x));
        if (!mods.length) return L.notFound('Quiz not found');
        ids = mixed(mods, 15, `${ref}:${U.dayKey()}`);
        title = 'Mixed quiz';
        lead = `${L.plural(ids.length, 'question')} from Modules ${mods.map((x) => L.mod(x).n).join(', ')}.`;
      }
    } else if (kind === 'retry') {
      ids = retryQueue();
      attKind = 'retry';
      title = 'Retry incorrect answers';
      lead = 'Questions you answered wrongly on an earlier day. A right answer clears the question; a wrong one brings it back tomorrow.';
      if (!ids.length) {
        const later = retryLater();
        empty = h('div.stack', L.ui.empty(later.length ? `Nothing is due for a retry today. ${L.plural(later.length, 'question')} you missed today will come back tomorrow.` : 'Nothing is waiting for a retry. Wrong answers from quizzes come back here the next day.', { title: 'All clear', icon: 'check' }));
        if (later.length) {
          const box = h('div');
          empty.appendChild(h('p', h('button.btn', { type: 'button', onclick: (e) => { e.currentTarget.closest('p').remove(); box.appendChild(run({ title: 'Retry now', questionIds: later, kind: 'retry', ref: 'later' })); } }, `Retry them now (${later.length})`)));
          empty.appendChild(box);
        }
      }
    } else return L.notFound('Quiz not found');

    const page = h('div.page.quiz-page', { dataset: { kind } },
      L.ui.pageHeader({ kicker: KICKER[kind] || 'Quiz', title, lead, back }),
      history(attKind, attKind === 'retry' ? null : ref),
      empty || run({ title, questionIds: ids, kind: attKind, ref, onDone }),
      extra);
    return page;
  }
  App.route('/quiz/:kind/:ref', quizPage, {
    tab: 'learn',
    title: (p) => {
      const m = L.mod(p.ref); const l = L.lesson(p.ref); const rv = App.C.reviews[p.ref];
      if (p.kind === 'module' && m) return `Module ${m.n} quiz`;
      if (p.kind === 'placement' && m) return `Placement check, Module ${m.n}`;
      if (p.kind === 'lesson' && l) return `Quick questions ${l.n}`;
      if (p.kind === 'mixed' && rv) return `${rv.title}: mixed quiz`;
      if (p.kind === 'retry') return 'Retry incorrect';
      return 'Quiz';
    },
  });
})();
