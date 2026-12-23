/* Flashcard scheduler: SM-2-lite with four ratings (B5).
 *
 * Card state (state.cards[id]): {ease, interval, due, reps, lapses, last, added, n, r}
 *   ease starts at 2.5 and stays between 1.3 and 3.0; interval is in days; due is a day key;
 *   reps = successful reviews in a row; lapses = times a learned card was forgotten;
 *   n = all reviews; r = reviews of cards that were already learned (for retention).
 *
 * Ratings:
 *   Again: ease -0.20; due again today (interval 0); reps back to 0; a learned card counts a lapse.
 *   Hard:  ease -0.15; first review 1 day, later max(previous + 1, previous x 1.2).
 *   Good:  ease unchanged; first review 1 day, second 3 days, later max(previous + 1, previous x ease).
 *   Easy:  ease +0.15; first review 4 days, later max(Good interval + 1, previous x ease x 1.3).
 *   Intervals are whole days, capped at 180. A card is due when its due day is today or earlier.
 * New cards are due on the day they are added. Retention = share of reviews of learned cards not rated Again.
 * Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const U = App.util;
  const MAX_INTERVAL = 180;
  const st = () => App.store.state;
  const fresh = (day) => ({ ease: 2.5, interval: 0, due: day, reps: 0, lapses: 0, last: null, added: day, n: 0, r: 0 });

  /** The next state of card c for a rating, without saving it. */
  function nextState(c, rating, day) {
    day = day || U.dayKey();
    const s = { ...fresh(day), ...c };
    const prev = s.interval || 0;
    const learned = s.reps > 0 || prev > 0;
    let interval;
    let ease = s.ease;
    if (rating === 'again') {
      ease -= 0.2;
      interval = 0;
      if (learned) s.lapses += 1;
      s.reps = 0;
    } else if (rating === 'hard') {
      ease -= 0.15;
      interval = s.reps === 0 ? 1 : Math.max(prev + 1, Math.round(prev * 1.2));
      s.reps += 1;
    } else if (rating === 'good') {
      interval = s.reps === 0 ? 1 : s.reps === 1 ? 3 : Math.max(prev + 1, Math.round(prev * ease));
      s.reps += 1;
    } else if (rating === 'easy') {
      const good = s.reps === 0 ? 1 : s.reps === 1 ? 3 : Math.max(prev + 1, Math.round(prev * ease));
      ease += 0.15;
      interval = s.reps === 0 ? 4 : Math.max(good + 1, Math.round(prev * ease * 1.3));
      s.reps += 1;
    } else throw new Error('rating must be again, hard, good or easy');
    s.ease = Math.round(U.clamp(ease, 1.3, 3) * 100) / 100;
    s.interval = Math.min(MAX_INTERVAL, interval);
    s.due = U.addDays(day, s.interval);
    s.last = day;
    s.n = (s.n || 0) + 1;
    if (learned) s.r = (s.r || 0) + 1;
    return s;
  }

  /** Text of a card: {id, q, a, html, lesson, module, custom, source, state}. html=true means q/a are trusted course HTML;
   *  custom cards are learner text (html=false) and must be shown with textContent (see render()). */
  function card(cid) {
    const c = App.C && App.C.flashcards ? App.C.flashcards[cid] : null;
    const state = st().cards[cid] || null;
    if (c) return { id: cid, q: c.q, a: c.a, html: true, lesson: c.lesson, module: c.module, custom: false, source: c.lesson ? 'lesson ' + (App.C.lessons[c.lesson] ? App.C.lessons[c.lesson].n : c.lesson) : '', state };
    const cc = (st().customCards || []).find((x) => x.id === cid);
    if (cc) return { id: cid, q: cc.q, a: cc.a, html: false, lesson: null, module: null, custom: true, source: cc.source || 'your card', state };
    return null;
  }
  /** One side of a card as a safe Node. side: 'q' | 'a'. */
  function render(cid, side) {
    const c = card(cid);
    const el = App.h('div.card-side');
    if (!c) return el;
    if (c.html) el.innerHTML = c[side === 'a' ? 'a' : 'q'];
    else { el.textContent = c[side === 'a' ? 'a' : 'q']; el.classList.add('pre-line'); }
    return el;
  }

  /** Add the lesson's flashcards to the deck (idempotent). Returns how many were added. */
  function addLessonCards(lid) {
    const l = App.C && App.C.lessons[lid];
    if (!l) return 0;
    const ids = (l.flashcards || []).filter((id) => !st().cards[id]);
    if (!ids.length) return 0;
    const day = U.dayKey();
    App.store.update((s) => { for (const id of ids) s.cards[id] = fresh(day); }, { what: 'cards' });
    return ids.length;
  }
  /** Remove a lesson's cards that were never reviewed (used when a lesson is un-completed). */
  function removeUnreviewedLessonCards(lid) {
    const l = App.C && App.C.lessons[lid];
    if (!l) return 0;
    const ids = (l.flashcards || []).filter((id) => st().cards[id] && !st().cards[id].n);
    if (ids.length) App.store.update((s) => { for (const id of ids) delete s.cards[id]; }, { what: 'cards' });
    return ids.length;
  }

  /** Learner card: {q, a, source}. Returns the new id, or null when q or a is empty. */
  function addCustom({ q, a, source } = {}) {
    q = String(q || '').trim().slice(0, 1000);
    a = String(a || '').trim().slice(0, 4000);
    if (!q || !a) return null;
    const id = 'cc-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const day = U.dayKey();
    App.store.update((s) => {
      s.customCards.push({ id, q, a, source: String(source || '').slice(0, 200), created: new Date().toISOString() });
      s.cards[id] = fresh(day);
    }, { what: 'cards' });
    return id;
  }
  function editCustom(id, { q, a }) {
    App.store.update((s) => {
      const c = s.customCards.find((x) => x.id === id);
      if (!c) return;
      if (q != null && String(q).trim()) c.q = String(q).trim().slice(0, 1000);
      if (a != null && String(a).trim()) c.a = String(a).trim().slice(0, 4000);
    }, { what: 'cards' });
  }
  function removeCustom(id) {
    App.store.update((s) => { s.customCards = s.customCards.filter((x) => x.id !== id); delete s.cards[id]; }, { what: 'cards' });
  }

  const exists = (cid) => !!((App.C && App.C.flashcards && App.C.flashcards[cid]) || (st().customCards || []).some((x) => x.id === cid));
  /** Card ids due on dayKey (default today), most overdue first. */
  function due(dayKey) {
    dayKey = dayKey || U.dayKey();
    return Object.entries(st().cards)
      .filter(([id, c]) => c && c.due <= dayKey && exists(id))
      .sort((a, b) => (a[1].due === b[1].due ? String(a[1].added).localeCompare(String(b[1].added)) : a[1].due.localeCompare(b[1].due)))
      .map(([id]) => id);
  }

  /** Rate a card. Returns the new card state. Counts the review in today's log. */
  function review(cid, rating) {
    const day = U.dayKey();
    const cur = st().cards[cid] || fresh(day);
    const ns = nextState(cur, rating, day);
    App.store.update((s) => {
      s.cards[cid] = ns;
      const e = (s.log[day] = s.log[day] || { minutes: 0, sessions: [], note: '' });
      e.reviews = (e.reviews || 0) + 1;
    }, { what: 'cards' });
    return ns;
  }

  /** Intervals each rating would give now: {again, hard, good, easy} in days. */
  function preview(cid) {
    const cur = st().cards[cid] || fresh(U.dayKey());
    return Object.fromEntries(['again', 'hard', 'good', 'easy'].map((r) => [r, nextState(cur, r).interval]));
  }
  /** "today", "1 day", "3 days", "2 months" */
  function label(days) {
    if (days <= 0) return 'today';
    if (days === 1) return '1 day';
    if (days < 45) return days + ' days';
    return Math.round(days / 30) + ' months';
  }

  /** {total, due, new, learning, mature, retention (0-1 or null), reviews} for all cards, or for one module. */
  function stats(mid) {
    const t = U.dayKey();
    let total = 0, d = 0, nw = 0, mature = 0, learning = 0, r = 0, lapses = 0, n = 0;
    for (const [id, c] of Object.entries(st().cards)) {
      if (!exists(id)) continue;
      if (mid) { const fc = App.C.flashcards[id]; if (!fc || fc.module !== mid) continue; }
      total++;
      if (c.due <= t) d++;
      if (!c.n) nw++;
      else if (c.interval >= 21) mature++;
      else learning++;
      r += c.r || 0; lapses += c.lapses || 0; n += c.n || 0;
    }
    return { total, due: d, new: nw, learning, mature, reviews: n, retention: r ? Math.max(0, (r - lapses) / r) : null };
  }

  const explain = 'Each card is scheduled with a simple SM-2 method. Again shows the card again today and lowers its ease. '
    + 'Hard brings it back sooner than usual (after 1 day the first time, then about 1.2 times the last gap). '
    + 'Good waits 1 day the first time, 3 days the second time, then multiplies the last gap by the card\'s ease (2.5 to start). '
    + 'Easy waits 4 days the first time, then longer than Good, and raises the ease. '
    + 'Gaps never exceed 180 days. Cards from a lesson join the deck when you mark the lesson complete, and due cards appear on Today.';

  function explainNode() {
    const h = App.h;
    return h('div.stack.srs-explain',
      h('p', 'Each card is scheduled with a simple SM-2 method: the better you remember a card, the longer it waits before you see it again.'),
      h('div.table-wrap', { tabindex: '0', role: 'region', 'aria-label': 'How reviews are scheduled' },
        h('table', h('thead', h('tr', ['Rating', 'First review', 'Second review', 'After that', 'Ease'].map((x) => h('th', { scope: 'col' }, x)))),
          h('tbody',
            h('tr', h('th', { scope: 'row' }, 'Again'), h('td', 'today'), h('td', 'today'), h('td', 'today, starts over'), h('td', '−0.20')),
            h('tr', h('th', { scope: 'row' }, 'Hard'), h('td', '1 day'), h('td', '2 days'), h('td', 'last gap × 1.2'), h('td', '−0.15')),
            h('tr', h('th', { scope: 'row' }, 'Good'), h('td', '1 day'), h('td', '3 days'), h('td', 'last gap × ease'), h('td', 'no change')),
            h('tr', h('th', { scope: 'row' }, 'Easy'), h('td', '4 days'), h('td', 'more than Good'), h('td', 'last gap × ease × 1.3'), h('td', '+0.15'))))),
      h('p.muted', 'Ease starts at 2.5 and stays between 1.3 and 3.0. Gaps are whole days and never exceed 180 days. Cards from a lesson join the deck when you mark the lesson complete; due cards appear on Today.'));
  }

  App.srs = { MAX_INTERVAL, fresh, nextState, card, render, addLessonCards, removeUnreviewedLessonCards, addCustom, editCustom, removeCustom, due, review, preview, label, stats, explain, explainNode };
})();
