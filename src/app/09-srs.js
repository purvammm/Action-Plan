/* SD.srs: Leitner flashcards (ARCHITECTURE §6). Boxes 0–4 with intervals of 1, 3, 7, 16 and 35 days.
   New card: box 0, due tomorrow. Again → box 0, due tomorrow, lapses + 1. Hard → same box, due after half its
   interval (at least 1 day). Good → next box (max 4) and its interval. Easy → two boxes up (max 4).
   Retention = share of Good/Easy ratings on reviews made at box ≥ 2 in the last 30 days.
   Card ids: lesson cards "<lessonId>#<n>" (n from 1), the learner's own cards "u-…" (stored in userCards). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw } = U;
  const INTERVALS = [1, 3, 7, 16, 35];
  const NAMES = ['again', 'hard', 'good', 'easy'];
  const LABELS = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };
  const HISTORY = 6;

  // ------------------------------------------------------------------ pure scheduling
  const newCard = (today) => ({ box: 0, due: U.addDays(today, 1), reps: 0, lapses: 0, last: null });
  const ratingName = (r) => (typeof r === 'number' ? NAMES[r - 1] : String(r || '').toLowerCase());
  /** Days until the next review for a rating, without changing the card. */
  function intervalFor(card, rating) {
    const r = ratingName(rating);
    const box = U.clamp(Math.round((card && card.box) || 0), 0, 4);
    if (r === 'again') return 1;
    if (r === 'hard') return Math.max(1, Math.floor(INTERVALS[box] / 2));
    if (r === 'good') return INTERVALS[Math.min(4, box + 1)];
    if (r === 'easy') return INTERVALS[Math.min(4, box + 2)];
    throw new Error(`Unknown rating: ${rating}`);
  }
  /** New card state after a rating on `today` (pure). */
  function schedule(card, rating, today) {
    const r = ratingName(rating);
    if (!NAMES.includes(r)) throw new Error(`Unknown rating: ${rating}`);
    const c = Object.assign({ box: 0, reps: 0, lapses: 0, last: null }, card);
    const prevBox = U.clamp(Math.round(c.box || 0), 0, 4);
    let box = prevBox;
    if (r === 'again') { box = 0; c.lapses = (c.lapses || 0) + 1; }
    else if (r === 'good') box = Math.min(4, prevBox + 1);
    else if (r === 'easy') box = Math.min(4, prevBox + 2);
    c.due = U.addDays(today, intervalFor({ box: prevBox }, r));
    c.box = box;
    c.reps = (c.reps || 0) + 1;
    c.last = today;
    c.h = (Array.isArray(c.h) ? c.h : []).concat([[today, prevBox, NAMES.indexOf(r) + 1]]).slice(-HISTORY);
    return c;
  }
  /** Ids due on or before `date`, oldest first, then lower boxes first. */
  function dueIds(cards, date) {
    return Object.keys(cards || {})
      .filter((id) => cards[id] && cards[id].due && cards[id].due <= date)
      .sort((a, b) => (cards[a].due < cards[b].due ? -1 : cards[a].due > cards[b].due ? 1 : (cards[a].box || 0) - (cards[b].box || 0)));
  }
  function retention(cards, today, days) {
    const from = U.addDays(today, -((days || 30) - 1));
    let n = 0;
    let ok = 0;
    for (const c of Object.values(cards || {})) {
      for (const e of (c && c.h) || []) {
        if (!Array.isArray(e) || e[0] < from || e[0] > today || (e[1] || 0) < 2) continue;
        n++;
        if (e[2] >= 3) ok++;
      }
    }
    return { rate: n ? ok / n : null, n, ok };
  }
  function statsOf(cards, today) {
    const list = Object.values(cards || {});
    const byBox = [0, 0, 0, 0, 0];
    for (const c of list) byBox[U.clamp(c.box || 0, 0, 4)]++;
    return {
      total: list.length, due: dueIds(cards, today).length, byBox,
      fresh: list.filter((c) => !c.reps).length, learned: list.filter((c) => (c.box || 0) >= 2).length,
      reviewedToday: list.filter((c) => c.last === today).length, retention: retention(cards, today, 30),
    };
  }

  // ------------------------------------------------------------------ content
  const D = () => SD.store.data;
  /** { id, front, back (SafeHtml), source, lessonId, href, kind } for a card id, or null when the content is missing. */
  function contentOf(id) {
    if (String(id).startsWith('u-')) {
      const u = (D().userCards || []).find((c) => c.id === id);
      if (!u) return null;
      const src = String(u.source || '');
      return { id, kind: 'user', front: html`${u.front}`, back: html`${u.back}`, source: src.startsWith('quiz:') ? 'From a quiz' : 'Your card', href: null };
    }
    const m = /^(.+)#(\d+)$/.exec(String(id));
    if (!m) return null;
    const lesson = SD.C && SD.C.lessons && SD.C.lessons[m[1]];
    const card = lesson && lesson.recall && lesson.recall.cards && lesson.recall.cards[Number(m[2]) - 1];
    if (!card) return null;
    return {
      id, kind: 'lesson', lessonId: m[1], front: raw(card.front), back: raw(card.back),
      source: `${lesson.num ? 'Lesson ' + lesson.num : 'Lesson'}: ${lesson.title || m[1]}`, href: `#/learn/${lesson.module}/${m[1]}`,
    };
  }

  // ------------------------------------------------------------------ store wrappers
  const srs = {
    INTERVALS, NAMES, LABELS,
    pure: { newCard, schedule, intervalFor, dueIds, retention, stats: statsOf },
    content: contentOf,
    /** Due card ids with content in this build (cards whose lesson is missing are left out). */
    due(date) { return dueIds(D().cards, date || U.todayISO()).filter((id) => contentOf(id)); },
    stats(date) { return statsOf(D().cards, date || U.todayISO()); },
    has: (id) => !!D().cards[id],
    /** Adds new cards (box 0, due tomorrow); existing ones are left as they are. Returns the ids added. */
    add(ids) {
      const today = U.todayISO();
      const fresh = (ids || []).filter((id) => id && !D().cards[id]);
      if (fresh.length) SD.store.update((d) => { for (const id of fresh) d.cards[id] = newCard(today); }, { cards: fresh.length });
      return fresh;
    },
    /** Adds the "Quick recall" cards of a lesson (called when the lesson is marked complete). */
    addLesson(lessonId) {
      const l = SD.C && SD.C.lessons && SD.C.lessons[lessonId];
      const n = (l && l.recall && l.recall.cards ? l.recall.cards.length : 0);
      return srs.add(Array.from({ length: n }, (_, i) => `${lessonId}#${i + 1}`));
    },
    lessonCardIds(lessonId) {
      const l = SD.C && SD.C.lessons && SD.C.lessons[lessonId];
      const n = (l && l.recall && l.recall.cards ? l.recall.cards.length : 0);
      return Array.from({ length: n }, (_, i) => `${lessonId}#${i + 1}`);
    },
    /** Adds the learner's own card: addUser({ front, back, source }) → { id, existed }. Text is plain (escaped when shown). */
    addUser(o) {
      const source = o.source || 'me';
      if (source !== 'me') {
        const ex = (D().userCards || []).find((c) => c.source === source);
        if (ex) return { id: ex.id, existed: true };
      }
      const id = `u-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      const today = U.todayISO();
      SD.store.update((d) => {
        d.userCards.push({ id, front: String(o.front || '').slice(0, 400), back: String(o.back || '').slice(0, 800), source, createdAt: today });
        d.cards[id] = newCard(today);
      }, { cards: 1 });
      return { id, existed: false };
    },
    editUser(id, o) {
      SD.store.update((d) => {
        const c = d.userCards.find((x) => x.id === id);
        if (c) { if (o.front != null) c.front = String(o.front).slice(0, 400); if (o.back != null) c.back = String(o.back).slice(0, 800); }
      });
    },
    removeUser(id) {
      SD.store.update((d) => { d.userCards = d.userCards.filter((x) => x.id !== id); delete d.cards[id]; });
    },
    /** Rates a card today. Returns the new state. */
    rate(id, rating) {
      const today = U.todayISO();
      let out = null;
      SD.store.update((d) => {
        out = schedule(d.cards[id] || newCard(today), rating, today);
        d.cards[id] = out;
      }, { card: id });
      return out;
    },
    /** "tomorrow", "in 3 days" … for a rating button. */
    preview(id, rating) {
      const days = intervalFor(D().cards[id] || { box: 0 }, rating);
      return days === 1 ? 'tomorrow' : `in ${days} days`;
    },
    review: null, // set below
  };

  // ------------------------------------------------------------------ review component
  /** review(el, { ids, limit, title, onDone(summary) }) — shows cards one at a time: Show answer, then
      Again / Hard / Good / Easy (keys Space, 1–4 while focus is inside). Returns { destroy }. */
  srs.review = function (el, o) {
    o = o || {};
    // Preview mode (dev gallery): o.cards = [{ id, front, back, source }] shown without touching the store.
    const preview = Array.isArray(o.cards) ? new Map(o.cards.map((c) => [c.id, { id: c.id, kind: 'preview', front: html`${c.front}`, back: html`${c.back}`, source: c.source || 'Sample card', href: null }])) : null;
    const content = preview ? (id) => preview.get(id) || null : contentOf;
    const ids = (preview ? Array.from(preview.keys()) : (o.ids || srs.due()).filter((id) => content(id))).slice(0, o.limit || 50);
    const counts = { again: 0, hard: 0, good: 0, easy: 0 };
    let i = 0;
    let shown = false;
    el.classList.add('srs');
    el.setAttribute('data-testid', 'srs-review');
    function paint() {
      if (!ids.length) {
        el.innerHTML = String(SD.ui.empty({ title: 'No cards are due', body: 'Cards join the deck when you mark a lesson complete or make a card from a quiz. Due cards appear on Today.', compact: !!o.compact }));
        return;
      }
      if (i >= ids.length) return summary();
      const c = content(ids[i]);
      el.innerHTML = String(html`<div class="srs-top"><span class="srs-count">Card ${i + 1} of ${ids.length}</span>${c.href ? html`<a class="srs-src" href="${c.href}">${c.source}</a>` : html`<span class="srs-src">${c.source}</span>`}</div>
        ${SD.ui.progressBar(((i) / ids.length) * 100, { label: 'Cards reviewed', size: 'sm' })}
        <div class="srs-card">
          <div class="srs-face"><p class="srs-label">Question</p><div class="srs-text">${c.front}</div></div>
          <div class="srs-face srs-back"${raw(shown ? '' : ' hidden')}><p class="srs-label">Answer</p><div class="srs-text">${c.back}</div></div>
        </div>
        <div class="srs-actions" aria-live="polite">${shown
          ? html`<p class="srs-ask" id="srs-ask-${i}">How well did you remember it?</p><div class="srs-rate" role="group" aria-labelledby="srs-ask-${i}">${NAMES.map((r, k) => html`<button type="button" class="btn btn-secondary srs-btn srs-${r}" data-rate="${r}"><span class="srs-btn-label">${LABELS[r]}</span><span class="srs-btn-when">${preview ? (intervalFor({ box: 0 }, r) === 1 ? 'tomorrow' : `in ${intervalFor({ box: 0 }, r)} days`) : srs.preview(ids[i], r)}</span><kbd class="kbd">${k + 1}</kbd></button>`)}</div>`
          : html`<button type="button" class="btn btn-primary btn-lg" data-srs="show">Show answer <kbd class="kbd kbd-on-accent">Space</kbd></button>`}</div>`);
      const f = el.querySelector(shown ? '[data-rate="good"]' : '[data-srs="show"]');
      if (f && o.autofocus !== false) f.focus({ preventScroll: true });
    }
    function summary() {
      const good = counts.good + counts.easy;
      const st = preview ? { due: 0 } : srs.stats();
      el.innerHTML = String(html`<div class="srs-done" data-testid="srs-done">${SD.ui.icon('check-circle', { size: 32, cls: 'srs-done-icon' })}
        <p class="srs-done-title">Reviewed ${U.plural(ids.length, 'card')}</p>
        <p class="srs-done-text">${good} Good or Easy, ${counts.again + counts.hard} Again or Hard. ${st.due ? `${U.plural(st.due, 'card')} still due.` : 'Nothing else is due today.'}</p></div>`);
      if (o.onDone) o.onDone({ reviewed: ids.length, counts });
    }
    const onClick = (e) => {
      const b = e.target.closest('[data-srs="show"], [data-rate]');
      if (!b) return;
      if (b.dataset.srs === 'show') { shown = true; paint(); return; }
      act(b.dataset.rate);
    };
    function act(r) {
      if (!preview) srs.rate(ids[i], r);
      counts[r]++;
      i++;
      shown = false;
      SD.ui.announce(`${LABELS[r]}. ${i < ids.length ? `Card ${i + 1} of ${ids.length}` : 'Review finished'}`);
      paint();
    }
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select')) return;
      if (i >= ids.length || !ids.length) return;
      if (!shown && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('a, button:not([data-srs])')) { e.preventDefault(); shown = true; paint(); return; }
      if (shown && /^[1-4]$/.test(e.key)) { e.preventDefault(); act(NAMES[Number(e.key) - 1]); }
    };
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    paint();
    return { destroy() { el.removeEventListener('click', onClick); el.removeEventListener('keydown', onKey); } };
  };

  SD.srs = srs;
})(typeof window !== 'undefined' ? window : globalThis);
