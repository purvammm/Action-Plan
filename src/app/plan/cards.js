/* plan/cards.js · DSA.sched, part 1: the flashcard deck (ARCHITECTURE §6, brief B5).
 * Leitner boxes 0–4 with intervals of 1, 3, 7, 16 and 35 days. A card enters box 0, due the
 * next day. Again → box 0, due tomorrow, one more lapse; Hard → same box, due after half its
 * interval (at least 1 day); Good → the next box; Easy → two boxes up; box 4 repeats every
 * 35 days. Card ids: "<lessonId>#<i>" (lesson card i of recall.cards, 0-based), "ins:<pid>"
 * (the insight card of a problem), "u:<uid>" (a card the learner made).
 * State: data.cards[id] = { box, due, reps, lapses, last } and data.userCards.
 * The functions in DSA.sched.pure take the state object as their first argument and never
 * touch the store, so they can be tested without a browser; the top-level ones wrap them in
 * DSA.store.update. Reference: docs/APP-API.md §13. */
(function () {
  "use strict";
  const DSA = (window.DSA = window.DSA || {});
  const S = (DSA.sched = DSA.sched || {});
  const P = (S.pure = S.pure || {});
  const U = () => DSA.util;

  const BOXES = [1, 3, 7, 16, 35];
  const RATINGS = ["again", "hard", "good", "easy"];
  const MAX_TEXT = 600;
  const today = () => U().todayISO();
  const clampBox = b => Math.min(BOXES.length - 1, Math.max(0, Math.round(Number(b) || 0)));

  /** The state of a card that has just joined the deck on `date`. */
  function fresh(date) { return { box: 0, due: U().addDays(date, BOXES[0]), reps: 0, lapses: 0, last: null }; }

  /** Days until the next review for each rating: { again, hard, good, easy }. */
  function intervals(card) {
    const box = clampBox(card && card.box);
    return {
      again: BOXES[0],
      hard: Math.max(1, Math.round(BOXES[box] / 2)),
      good: BOXES[Math.min(BOXES.length - 1, box + 1)],
      easy: BOXES[Math.min(BOXES.length - 1, box + 2)]
    };
  }

  /** Pure: the card's state after `rating` on `date` (the input is not changed). */
  function next(card, rating, date) {
    if (!RATINGS.includes(rating)) throw new Error(`Unknown rating "${rating}" (use ${RATINGS.join(", ")})`);
    const d = date || today();
    const c = Object.assign(fresh(d), card || {});
    const days = intervals(c)[rating];
    let box = clampBox(c.box), lapses = Math.max(0, c.lapses | 0);
    if (rating === "again") { box = 0; lapses += 1; }
    else if (rating === "good") box = Math.min(BOXES.length - 1, box + 1);
    else if (rating === "easy") box = Math.min(BOXES.length - 1, box + 2);
    return { box, due: U().addDays(d, days), reps: Math.max(0, c.reps | 0) + 1, lapses, last: d };
  }

  // ------------------------------------------------------------ pure state functions
  /** Adds the ids that are not in the deck yet (box 0, due the next day). Returns the added ids. */
  P.addCards = function (data, ids, date) {
    const d = date || today(), added = [];
    data.cards = data.cards || {};
    for (const raw of Array.isArray(ids) ? ids : [ids]) {
      const id = String(raw || "").trim();
      if (!id || data.cards[id]) continue;
      data.cards[id] = fresh(d);
      added.push(id);
    }
    return added;
  };
  /** Ids due on or before `date`, the most overdue first (then the lower box). */
  P.dueCards = function (data, date) {
    const d = date || today();
    return Object.entries(data.cards || {})
      .filter(([, c]) => c && typeof c.due === "string" && c.due <= d)
      .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : (a[1].box | 0) - (b[1].box | 0) || (a[0] < b[0] ? -1 : 1)))
      .map(([id]) => id);
  };
  /** Rates a card (adding it first if it is not in the deck). Returns the new state. */
  P.rate = function (data, id, rating, date) {
    data.cards = data.cards || {};
    const state = next(data.cards[id], rating, date);
    data.cards[id] = state;
    return Object.assign({}, state);
  };
  /** Creates a user card ("u:<uid>") and adds it to the deck. Returns its id. */
  P.makeCard = function (data, card, date) {
    const clean = v => String(v == null ? "" : v).replace(/\r\n?/g, "\n").trim().slice(0, MAX_TEXT);
    const front = clean(card && card.front), back = clean(card && card.back);
    if (!front || !back) throw new Error("A card needs a front and a back.");
    const id = "u:" + U().uid("c").replace(/^c-/, "");
    data.userCards = Array.isArray(data.userCards) ? data.userCards : [];
    data.userCards.push({ id, front, back, source: card.source ? String(card.source).slice(0, 80) : null, createdAt: new Date().toISOString() });
    P.addCards(data, [id], date);
    return id;
  };
  /** Removes a card from the deck (and a user card from userCards). */
  P.removeCard = function (data, id) {
    const had = !!(data.cards && data.cards[id]);
    if (had) delete data.cards[id];
    if (String(id).startsWith("u:") && Array.isArray(data.userCards)) {
      const n = data.userCards.length;
      data.userCards = data.userCards.filter(c => c && c.id !== id);
      return had || data.userCards.length !== n;
    }
    return had;
  };

  // ------------------------------------------------------------ card text
  /** The ids of a lesson's recall cards: ["m05-l4#0", "m05-l4#1", …]. */
  function lessonCardIds(lessonId) {
    const l = DSA.course && DSA.course.lesson(lessonId);
    const cards = l && l.content && l.content.recall && Array.isArray(l.content.recall.cards) ? l.content.recall.cards : [];
    return cards.map((c, i) => `${lessonId}#${i}`);
  }
  /**
   * cardText(id) → { id, kind: "lesson" | "insight" | "user", front, back, source, href } or null
   * when the card's content no longer exists. front and back are plain text (they may contain
   * line breaks: render them escaped with white-space: pre-line).
   */
  function cardText(id, data) {
    const d = data || (DSA.store && DSA.store.data) || {};
    id = String(id || "");
    let m = /^(m\d\d-l\d+)#(\d+)$/.exec(id);
    if (m) {
      const l = DSA.course && DSA.course.lesson(m[1]);
      const c = l && l.content && l.content.recall && (l.content.recall.cards || [])[+m[2]];
      if (!c || !c.front) return null;
      return { id, kind: "lesson", front: String(c.front), back: String(c.back || ""), source: `Lesson ${l.num} ${l.title}`, href: DSA.course.link(m[1]) };
    }
    m = /^ins:(.+)$/.exec(id);
    if (m) {
      const pid = m[1];
      const p = DSA.course && DSA.course.problem(pid);
      const mine = d.insights && d.insights[pid];
      const ins = Object.assign({}, p && p.insight, mine);
      if (!p && !mine) return null;
      const label = p ? [p.source, p.title].filter(Boolean).join(" · ") : pid;
      const front = `${label}\n${ins.trigger ? "Cue: " + ins.trigger + "\n" : ""}Name the technique, the invariant and the trap.`;
      const back = [ins.technique && "Technique: " + ins.technique, ins.invariant && "Invariant: " + ins.invariant, ins.trap && "Trap: " + ins.trap].filter(Boolean).join("\n");
      if (!back) return null;
      return { id, kind: "insight", front, back, source: label, href: "#/problem/" + pid };
    }
    if (id.startsWith("u:")) {
      const c = (d.userCards || []).find(x => x && x.id === id);
      if (!c) return null;
      const src = c.source ? String(c.source) : null;
      return { id, kind: "user", front: c.front, back: c.back, source: src ? (DSA.course ? DSA.course.label(src) : src) : "Your card", href: src && DSA.course ? DSA.course.link(src) : null };
    }
    return null;
  }

  // ------------------------------------------------------------ store-bound API
  const store = () => DSA.store;
  /** addCards(ids, { date }) → the ids that joined the deck. */
  function addCards(ids, opts = {}) { return store().update(d => P.addCards(d, ids, opts.date), { reason: "cards" }); }
  /** due(date, { all }) → card ids due on or before date (only cards whose text exists unless all). */
  function due(date, opts = {}) {
    const d = store().data;
    const ids = P.dueCards(d, date);
    return opts.all ? ids : ids.filter(id => cardText(id, d));
  }
  /** rate(id, "again" | "hard" | "good" | "easy", { date }) → the card's new state. */
  function rate(id, rating, opts = {}) { return store().update(d => P.rate(d, id, rating, opts.date), { reason: "cards" }); }
  /** makeCard({ front, back, source }) → "u:<uid>" (a user card, added to the deck). */
  function makeCard(card, opts = {}) { return store().update(d => P.makeCard(d, card || {}, opts.date), { reason: "cards" }); }
  function removeCard(id) { return store().update(d => P.removeCard(d, id), { reason: "cards" }); }
  /** The state of one card or null. */
  const card = id => { const c = store().data.cards[id]; return c ? Object.assign({}, c) : null; };

  Object.assign(S, { BOXES, RATINGS, next, intervals, fresh, addCards, due, rate, makeCard, removeCard, card, cardText, lessonCardIds });
})();
