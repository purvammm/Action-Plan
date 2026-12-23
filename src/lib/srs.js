/* Spaced repetition: an SM-2-lite scheduler for the flashcards.
   Pure functions, shared by the browser app (global Srs) and the unit tests (module.exports).

   A card's state: { ease, interval, due, reps, lapses, last, n, again }
     ease      growth factor, starts at 2.5, never below 1.3 (MIN_EASE)
     interval  days until the next review after the last rating (0 for a new card)
     due       YYYY-MM-DD; a card is due when due <= today
     reps      successful reviews in a row (reset by Again)
     lapses    how often a learned card (reps > 0) was forgotten
     last      YYYY-MM-DD of the last review (null for a new card)
     n, again  total reviews and total Again ratings (used for the retention figure)

   Ratings and the next interval (days), with I = the current interval:
     Again  1 day; reps = 0; ease - 0.20; lapses + 1 if the card had been learned
     Hard   new or first step: 1; then max(1, round(I x 1.2)), never above Good; ease - 0.15
     Good   new: 1; second step: 3; then max(I + 1, round(I x ease))
     Easy   new: 4; then max(Good + 1, round(Good x 1.3)); ease + 0.15
   Intervals are capped at 365 days. The app also shows an Again card once more at the end of the
   same review session; that repeat does not change the schedule.
   Retention = 1 - (Again ratings / all ratings), over every card that has been reviewed. */
(function (root) {
  'use strict';

  var DEFAULT_EASE = 2.5;
  var MIN_EASE = 1.3;
  var MAX_EASE = 3.0;
  var MAX_INTERVAL = 365;
  var RATINGS = ['again', 'hard', 'good', 'easy'];

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function addDays(ymd, n) {
    var p = String(ymd).split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function round2(x) { return Math.round(x * 100) / 100; }
  function clampEase(e) { return round2(Math.min(MAX_EASE, Math.max(MIN_EASE, e))); }
  function cap(i) { return Math.min(MAX_INTERVAL, Math.max(1, i)); }

  function newCard(today) {
    return { ease: DEFAULT_EASE, interval: 0, due: today, reps: 0, lapses: 0, last: null, n: 0, again: 0 };
  }

  function ratingName(r) {
    if (typeof r === 'number') return RATINGS[r] || null;
    r = String(r || '').toLowerCase();
    return RATINGS.indexOf(r) >= 0 ? r : null;
  }

  // Next intervals for every rating, without changing the card.
  function intervals(card) {
    var c = card || newCard('1970-01-01');
    var reps = c.reps || 0;
    var I = c.interval || 0;
    var ease = typeof c.ease === 'number' ? c.ease : DEFAULT_EASE;
    var good = reps === 0 ? 1 : reps === 1 ? 3 : Math.max(I + 1, Math.round(I * ease));
    var hard = reps <= 1 ? 1 : Math.max(1, Math.round(I * 1.2));
    if (good > 1 && hard >= good) hard = good - 1;
    var easy = reps === 0 ? 4 : Math.max(good + 1, Math.round(good * 1.3));
    return { again: 1, hard: cap(hard), good: cap(good), easy: cap(easy) };
  }

  function rate(card, rating, today) {
    var name = ratingName(rating);
    if (!name) throw new Error('Unknown rating: ' + rating);
    var c = Object.assign(newCard(today), card || {});
    var next = intervals(c)[name];
    var out = Object.assign({}, c);
    out.n = (c.n || 0) + 1;
    out.last = today;
    if (name === 'again') {
      if ((c.reps || 0) > 0) out.lapses = (c.lapses || 0) + 1;
      out.reps = 0;
      out.again = (c.again || 0) + 1;
      out.ease = clampEase(c.ease - 0.2);
    } else {
      out.reps = (c.reps || 0) + 1;
      if (name === 'hard') out.ease = clampEase(c.ease - 0.15);
      if (name === 'easy') out.ease = clampEase(c.ease + 0.15);
    }
    out.interval = next;
    out.due = addDays(today, next);
    return out;
  }

  function isDue(card, today) { return !!card && typeof card.due === 'string' && card.due <= today; }

  // Ids of due cards, most overdue first (ties keep insertion order).
  function dueIds(cards, today) {
    return Object.keys(cards || {})
      .filter(function (id) { return isDue(cards[id], today); })
      .map(function (id, i) { return { id: id, due: cards[id].due, i: i }; })
      .sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : a.i - b.i; })
      .map(function (x) { return x.id; });
  }

  function retention(cards) {
    var n = 0;
    var again = 0;
    Object.keys(cards || {}).forEach(function (id) { var c = cards[id]; if (c && c.n) { n += c.n; again += c.again || 0; } });
    return { reviews: n, again: again, rate: n ? 1 - again / n : null };
  }

  // How many cards fall due on each of the next `days` days (index 0 = today, including overdue cards).
  function forecast(cards, today, days) {
    var out = [];
    for (var i = 0; i < days; i += 1) out.push(0);
    Object.keys(cards || {}).forEach(function (id) {
      var c = cards[id];
      if (!c || !c.due) return;
      for (var i = 0; i < days; i += 1) {
        if (c.due <= addDays(today, i)) { out[i] += 1; return; }
      }
    });
    return out;
  }

  var api = { DEFAULT_EASE: DEFAULT_EASE, MIN_EASE: MIN_EASE, MAX_INTERVAL: MAX_INTERVAL, RATINGS: RATINGS,
    newCard: newCard, intervals: intervals, rate: rate, isDue: isDue, dueIds: dueIds, retention: retention, forecast: forecast, addDays: addDays };
  root.Srs = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
