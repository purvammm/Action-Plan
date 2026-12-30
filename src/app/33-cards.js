/* 33-cards.js — spaced flashcards and mastery.
 *
 * Scheduler: Leitner boxes with review intervals of 1, 3, 7, 16 and 35 days (box 1 to 5).
 *   Again → box 1, due tomorrow, counts a lapse.   Hard → stay in the same box, due after that box's interval.
 *   Good  → next box (max 5), due after the new box's interval.   Easy → skip one box (max 5).
 * New cards are due the day they are added. State per card: {box, due, reps, lapses, last, rating, src, front_html?, back_html?}.
 */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;
  const INTERVALS = [1, 3, 7, 16, 35];

  // lesson cards are looked up by id, so their text stays current after rebuilds
  const CARD_SRC = {};
  for (const m of D.modules) for (const L of m.lessons || []) for (const c of (L.recall && L.recall.cards) || []) CARD_SRC[c.id] = { c, lesson: L.id, module: m.id };

  function content(id, st) {
    const src = CARD_SRC[id];
    if (src) return { front: src.c.front_html, back: src.c.back_html, lesson: src.lesson, module: src.module };
    return { front: st.front_html || '', back: st.back_html || '', lesson: null, module: st.module || null };
  }

  function add(cards, source, inline) {
    const today = GA.today();
    store.update((s) => {
      for (const c of cards || []) {
        if (!c || !c.id || s.cards[c.id]) continue;
        const e = { box: 1, due: today, reps: 0, lapses: 0, last: null, src: source || 'lesson' };
        if (inline || !CARD_SRC[c.id]) { e.front_html = c.front_html; e.back_html = c.back_html; }
        s.cards[c.id] = e;
      }
    });
  }
  function schedule(id, rating) {
    const today = GA.today();
    store.update((s) => {
      const c = s.cards[id];
      if (!c) return;
      let box = c.box || 1;
      if (rating === 'again') { box = 1; c.lapses = (c.lapses || 0) + 1; c.due = GA.dates.add(today, 1); }
      else {
        if (rating === 'good') box = Math.min(5, box + 1);
        else if (rating === 'easy') box = Math.min(5, box + 2);
        c.due = GA.dates.add(today, INTERVALS[box - 1]);
      }
      c.box = box; c.reps = (c.reps || 0) + 1; c.last = today; c.rating = rating;
    });
  }
  // oldest due first; cards due on the same day keep the order they joined the deck (a consistent comparator)
  function due(date) { const d = date || GA.today(); return Object.entries(store.state.cards).filter(([, c]) => c && c.due <= d).sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : 0)).map(([id]) => id); }
  const dueCount = (date) => due(date).length;

  function renderReview(el, opts) {
    opts = opts || {};
    el.innerHTML = '';
    const queue = due().slice(0, opts.limit || 50);
    if (!queue.length) {
      const total = Object.keys(store.state.cards).length;
      const next = Object.values(store.state.cards).map((c) => c.due).sort()[0];
      el.appendChild(GA.ui.empty(total ? `No cards due now. ${total} card${total === 1 ? '' : 's'} in your deck; next review ${GA.fmt.rel(next)}.` : 'Your deck is empty. Cards join it when you mark lessons complete, or when you press "Make a card" after a wrong answer.'));
      if (opts.onDone) opts.onDone({ reviewed: 0 });
      return;
    }
    let i = 0, flipped = false, reviewed = 0;
    const box = h('div', { class: 'review', tabindex: '-1' });
    el.appendChild(box);
    const keyHandler = (e) => {
      if (!document.body.contains(box)) { document.removeEventListener('keydown', keyHandler); return; }
      if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
      if (e.key === ' ' && !flipped) { e.preventDefault(); flip(); }
      else if (flipped && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); rate(['again', 'hard', 'good', 'easy'][Number(e.key) - 1]); }
    };
    document.addEventListener('keydown', keyHandler);
    function flip() { flipped = true; draw(); }
    function rate(r) { schedule(queue[i], r); reviewed++; i++; flipped = false; if (i >= queue.length) end(); else draw(); }
    function end() {
      box.innerHTML = '';
      box.appendChild(GA.ui.card({ tone: 'ok', title: `Reviewed ${reviewed} card${reviewed === 1 ? '' : 's'}`, sub: `Next due: ${dueCount() ? 'now' : GA.fmt.rel(Object.values(store.state.cards).map((c) => c.due).sort()[0])}.` }));
      document.removeEventListener('keydown', keyHandler);
      if (opts.onDone) opts.onDone({ reviewed });
    }
    function draw() {
      const id = queue[i];
      const st = store.state.cards[id] || {};
      const c = content(id, st);
      const L = c.lesson && GA.idx.lesson[c.lesson];
      box.innerHTML = '';
      box.appendChild(GA.ui.progressBar(i / queue.length, `Card ${i + 1} of ${queue.length}`));
      const face = h('div', { class: 'card flashcard' }, h('p', { class: 'eyebrow', style: 'margin:0 0 6px' }, L ? `Lesson ${L.num}` : st.src === 'wrong-answer' ? 'From a missed question' : 'Your card'),
        h('div', { class: 'fc-front', html: c.front }), flipped ? h('hr') : null, flipped ? h('div', { class: 'fc-back', html: c.back }) : null);
      box.appendChild(face);
      if (!flipped) box.appendChild(h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn primary', on: { click: flip } }, 'Show answer'), h('span', { class: 'muted small' }, 'or press Space')));
      else {
        const lbl = (r, k, sub) => h('button', { type: 'button', class: ['btn', r === 'good' && 'primary'], on: { click: () => rate(r) } }, `${k}. ${r[0].toUpperCase() + r.slice(1)}`, h('span', { class: 'muted small' }, ` ${sub}`));
        const b = st.box || 1;
        box.appendChild(h('div', { class: 'btn-row rate-row' }, lbl('again', 1, '1 day'), lbl('hard', 2, `${INTERVALS[b - 1]} d`), lbl('good', 3, `${INTERVALS[Math.min(5, b + 1) - 1]} d`), lbl('easy', 4, `${INTERVALS[Math.min(5, b + 2) - 1]} d`)));
        const first = box.querySelector('.rate-row .btn.primary'); if (first) first.focus();
      }
    }
    draw();
  }

  function addForm(onAdd) {
    const f = h('input', { type: 'text', id: 'nc-front', placeholder: 'Question or prompt' });
    const b = h('textarea', { id: 'nc-back', rows: '2', placeholder: 'Answer' });
    return h('form', { class: 'card', on: { submit: (e) => { e.preventDefault(); if (!f.value.trim() || !b.value.trim()) { GA.ui.toast('Write both sides of the card.'); return; }
      add([{ id: `u-${Date.now().toString(36)}`, front_html: GA.esc(f.value.trim()), back_html: GA.esc(b.value.trim()).replace(/\n/g, '<br>') }], 'learner', true);
      f.value = ''; b.value = ''; GA.ui.toast('Card added (due today).', { tone: 'ok' }); if (onAdd) onAdd(); } } },
      // h2: the form follows the Flashcards page's h1 (axe heading-order); drawn at the h3 size of styles.css as before
      h('h2', { style: 'font-size:1.17rem;margin-top:0' }, 'Add your own card'),
      h('div', { class: 'field' }, h('label', { for: 'nc-front' }, 'Front'), f), h('div', { class: 'field' }, h('label', { for: 'nc-back' }, 'Back'), b),
      h('button', { type: 'submit', class: 'btn' }, 'Add card'));
  }

  // ------------------------------------------------------------------ mastery
  function byModule() {
    const s = store.state, st = s.qstats || {}, out = {};
    for (const m of D.modules) {
      const ls = m.lessons || [];
      const done = ls.length ? ls.filter((L) => s.lessons[L.id] && s.lessons[L.id].done).length / ls.length : 0;
      const attempts = (s.quiz[`${m.id}-quiz`] || []).map((a) => (a.total ? a.score / a.total : 0));
      let quiz = attempts.length ? Math.max(...attempts) : null;
      if (quiz == null) {
        let seen = 0, right = 0;
        for (const [qid, e] of Object.entries(st)) { const info = GA.qindex[qid]; if (info && info.module === m.id) { seen++; if (e.last === 1) right++; } }
        quiz = seen >= 3 ? right / seen : null;
      }
      const cards = Object.entries(s.cards).filter(([id, c]) => (CARD_SRC[id] && CARD_SRC[id].module === m.id) && c.reps > 0);
      const retention = cards.length ? cards.filter(([, c]) => c.rating === 'good' || c.rating === 'easy' || (c.box || 1) >= 3).length / cards.length : null;
      const parts = [[done, 0.4], [quiz, 0.35], [retention, 0.25]].filter(([v]) => v != null);
      const wsum = parts.reduce((a, [, w]) => a + w, 0);
      out[m.id] = { done, quiz, retention, mastery: wsum ? parts.reduce((a, [v, w]) => a + v * w, 0) / wsum : 0 };
    }
    return out;
  }
  const RUBRIC_LINKS = { framing: 'm15', architecture: 'm15', depth: 'm06', retrieval: 'm06', agents: 'm09', evaluation: 'm10', evals: 'm10', safety: 'm11', cost: 'm12', latency: 'm12', operations: 'm13', communication: 'm15' };
  const rubricLabel = (id) => { const d = (((D.interview || {}).rubric || {}).dimensions || []).find((x) => x.id === id); return d ? String(d.label || d.label_html || id).replace(/<[^>]+>/g, '') : id; };
  function weakest(n) {
    const s = store.state, st = s.qstats || {};
    const lessonMiss = {};
    for (const [qid, e] of Object.entries(st)) {
      const info = GA.qindex[qid];
      if (!info || !e.wrong) continue;
      const k = info.lesson || info.module;
      lessonMiss[k] = (lessonMiss[k] || 0) + e.wrong + (e.last === 0 ? 1 : 0);
    }
    for (const [id, c] of Object.entries(s.cards)) { const src = CARD_SRC[id]; if (src && c.lapses) lessonMiss[src.lesson] = (lessonMiss[src.lesson] || 0) + c.lapses; }
    const out = Object.entries(lessonMiss).sort((a, b) => b[1] - a[1]).map(([k, v]) => {
      const L = GA.idx.lesson[k];
      if (L) return { label: `${L.num} ${L.title}`, route: GA.lessonRoute(L), reason: `${v} miss${v === 1 ? '' : 'es'} in quizzes and flashcards`, score: v };
      const m = GA.idx.module[k];
      return m ? { label: `Module ${m.num}: ${m.title}`, route: `#/learn/${m.id}`, reason: `${v} quiz miss${v === 1 ? '' : 'es'}`, score: v } : null;
    }).filter(Boolean);
    // The latest mock of each format saved within a day of the newest one, so both rounds of a loop count; a
    // dimension weak in both keeps its lower score.
    const mocks = (s.mocks || []).filter((m) => m && m.scores);
    const newest = mocks.length ? Date.parse(mocks[mocks.length - 1].at) || 0 : 0;
    const latestByFormat = {};
    for (const m of mocks) if (newest - (Date.parse(m.at) || 0) <= 864e5) latestByFormat[m.format] = m;
    const weakDims = {};
    for (const m of Object.values(latestByFormat)) for (const [dim, v] of Object.entries(m.scores)) {
      if (v <= 2 && (!weakDims[dim] || v < weakDims[dim].v)) weakDims[dim] = { v, title: m.title || m.format };
    }
    for (const [dim, w] of Object.entries(weakDims)) {
      const key = Object.keys(RUBRIC_LINKS).find((k) => dim.toLowerCase().includes(k));
      const m = key && GA.idx.module[RUBRIC_LINKS[key]];
      out.push({ label: `Mock interview: ${rubricLabel(dim)}`, route: m ? `#/learn/${m.id}` : '#/interview/mock', reason: `scored ${w.v}/4 in your ${w.title} mock`, score: 3 - w.v + 2 });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, n || 5);
  }

  GA.cards = { add, schedule, due, dueCount, renderReview, addForm, content, INTERVALS };
  GA.mastery = { byModule, weakest };
})();
