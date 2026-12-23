// Flashcards: SM-2-lite scheduler.
//   New card: ease 2.5, interval 0, reps 0, due today.
//   Again (0): reps 0, lapses + 1 (if it had been learned), ease - 0.2 (min 1.3), due tomorrow
//              (and shown again later in the same review session).
//   Hard  (1): interval max(1, round(interval x 1.2)), ease - 0.15 (min 1.3).
//   Good  (2): interval 1 (first), 3 (second), then round(interval x ease); reps + 1.
//   Easy  (3): interval 3 (first), else round(interval x ease x 1.3); ease + 0.15; reps + 1.
//   due = today + interval. Retention = share of reviews rated Good or Easy (last 30 days).

const SRS = (() => {
  const st = () => Store.state.cards;
  function content(id) {
    const c = Data.card(id);
    if (c) return { id, front: c.card.front, back: c.card.back, source: `${c.lesson.num} ${c.lesson.title}`, route: `#/learn/${c.module.id}/${c.lesson.id}`, module: c.module.id };
    const my = Store.state.myCards.find((x) => x.id === id);
    if (my) return { id, front: my.front, back: my.back, source: my.from ? `Your card · ${my.from}` : 'Your card', route: '#/practice/cards', module: null, mine: true };
    return null;
  }
  function due(iso = U.todayISO()) {
    return Object.entries(st())
      .filter(([id, c]) => c.d <= iso && content(id))
      .sort((a, b) => (a[1].d < b[1].d ? -1 : a[1].d > b[1].d ? 1 : a[1].i - b[1].i))
      .map(([id]) => id);
  }
  function preview(id, grade) {
    const c = { ...(st()[id] || Store.newCard()) };
    return schedule(c, grade).i;
  }
  function schedule(c, grade) {
    if (grade === 0) {
      if (c.r > 0) c.l = (c.l || 0) + 1;
      c.r = 0;
      c.e = Math.max(1.3, c.e - 0.2);
      c.i = 1;
    } else if (grade === 1) {
      c.i = Math.max(1, Math.round((c.i || 1) * 1.2));
      c.e = Math.max(1.3, c.e - 0.15);
    } else if (grade === 2) {
      c.i = c.r === 0 ? 1 : c.r === 1 ? 3 : Math.max(1, Math.round(c.i * c.e));
      c.r += 1;
    } else {
      c.i = c.r === 0 ? 3 : Math.max(2, Math.round(c.i * c.e * 1.3));
      c.e = Math.min(3.2, c.e + 0.15);
      c.r += 1;
    }
    c.e = Math.round(c.e * 100) / 100;
    return c;
  }
  function rate(id, grade) {
    Store.update((s) => {
      const c = schedule({ ...(s.cards[id] || Store.newCard()) }, grade);
      c.d = U.addDays(U.todayISO(), c.i);
      c.at = new Date().toISOString();
      c.n = (c.n || 0) + 1;
      s.cards[id] = c;
      const day = (s.log[U.todayISO()] ||= { min: 0, s: [], note: '' });
      day.rv = (day.rv || 0) + 1;
      day.ok = (day.ok || 0) + (grade >= 2 ? 1 : 0);
    }, 'cards');
  }
  function stats() {
    const all = Object.entries(st()).filter(([id]) => content(id));
    const today = U.todayISO();
    let reviews = 0,
      good = 0;
    for (let i = 0; i < 30; i++) {
      const d = Store.state.log[U.addDays(today, -i)];
      if (d) {
        reviews += d.rv || 0;
        good += d.ok || 0;
      }
    }
    return {
      total: all.length,
      due: all.filter(([, c]) => c.d <= today).length,
      learned: all.filter(([, c]) => c.r >= 2).length,
      lapses: all.reduce((a, [, c]) => a + (c.l || 0), 0),
      retention: reviews ? Math.round((good / reviews) * 100) : null,
      reviews30: reviews,
    };
  }
  return { content, due, rate, preview, stats, schedule };
})();
