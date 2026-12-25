/* Practice views, part 1: flashcard review (#/practice/flashcards) and the deck (#/practice/cards).
   Review: due cards first (App.cards.due(), most overdue first). Space or Enter reveals the answer; 1–4 rate it
   Again, Hard, Good or Easy (src/lib/srs.js schedules the next review; each button shows its interval).
   Cards come from finished lessons (their recall cards) and from "Make a card" on missed questions. */
(function () {
  'use strict';
  var h = U.h;
  var RATINGS = [
    { key: 'again', label: 'Again', kbd: '1', kind: 'danger' },
    { key: 'hard', label: 'Hard', kbd: '2', kind: null },
    { key: 'good', label: 'Good', kbd: '3', kind: 'primary' },
    { key: 'easy', label: 'Easy', kbd: '4', kind: null }
  ];

  function intervalText(days) {
    if (days == null) return '';
    if (days < 1) return 'today';
    if (days === 1) return '1 day';
    if (days < 30) return days + ' days';
    var months = Math.round(days / 30);
    return months === 1 ? '1 month' : months + ' months';
  }
  function sourceLine(content) {
    if (!content) return null;
    if (content.lesson) {
      var x = App.mdContext().lesson(content.lesson);
      return x ? h('a', { href: x.href || x.hash, class: 'small' }, 'Lesson ' + x.num + ' · ' + x.title) : null;
    }
    if (content.custom) return h('span', { class: 'small muted' }, 'Your card' + (content.src ? ' (from ' + content.src + ')' : ''));
    return null;
  }

  App.route('/practice/flashcards', function (ctx) {
    var queue = App.cards.due();
    var total = queue.length;
    var done = 0;
    var current = null;
    var revealed = false;
    var stage = h('div', { class: 'fc-stage stack' });
    var counter = h('p', { class: 'small muted', 'aria-live': 'polite' });

    function finished() {
      stage.innerHTML = '';
      var deck = App.cards.stats ? App.cards.stats() : null;
      stage.appendChild(UI.emptyState({
        title: total ? 'All due cards reviewed' : 'No cards are due',
        body: total ? 'You reviewed ' + U.plural(done, 'card') + '. Come back tomorrow: spacing the reviews is what makes them stick.'
          : (deck && deck.total ? 'Your deck has ' + U.plural(deck.total, 'card') + '; none is due today.' : 'Cards are added when you mark a lesson complete (its quick-recall cards) or use "Make a card" on a missed question.'),
        actions: [{ label: 'Today', href: '#/today', primary: true }, { label: 'Browse the deck', href: '#/practice/cards' }]
      }));
      counter.textContent = '';
    }
    function show() {
      current = queue[done];
      revealed = false;
      if (!current) { finished(); return; }
      var c = App.cards.content(current) || { front: 'Card ' + current, back: '' };
      var iv = App.cards.intervals ? App.cards.intervals(current) : {};
      counter.textContent = 'Card ' + (done + 1) + ' of ' + total;
      var back = h('div', { class: 'fc-back prose', hidden: true, html: App.md(c.back || '') });
      var rateRow = h('div', { class: 'fc-rate row', hidden: true, role: 'group', 'aria-label': 'How well did you remember it?' },
        RATINGS.map(function (r) {
          return UI.button(r.label + (iv && iv[r.key] != null ? ' · ' + intervalText(iv[r.key]) : ''), { kind: r.kind, onClick: function () { rate(r.key); }, title: 'Key ' + r.kbd });
        }));
      var revealBtn = UI.button('Show answer', { kind: 'primary', onClick: reveal, title: 'Space' });
      stage.innerHTML = '';
      stage.appendChild(h('div', { class: 'card fc-card stack' },
        h('div', { class: 'fc-front prose', html: App.md(c.front || '') }),
        back,
        sourceLine(c)));
      stage.appendChild(h('div', { class: 'row fc-controls' }, revealBtn, rateRow));
      stage.appendChild(h('p', { class: 'tiny muted' }, 'Keys: Space shows the answer; 1 Again, 2 Hard, 3 Good, 4 Easy.'));
      function reveal() {
        if (revealed) return;
        revealed = true;
        back.hidden = false; rateRow.hidden = false; revealBtn.hidden = true;
        var good = rateRow.querySelectorAll('button')[2];
        if (good) good.focus();
        UI.announce('Answer shown. Rate how well you remembered it.');
      }
      stage._reveal = reveal;
      revealBtn.focus();
    }
    function rate(key) {
      if (!current) return;
      App.cards.rate(current, key);
      done += 1;
      show();
    }
    function onKey(e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (!current) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter') && e.target === document.body) { e.preventDefault(); stage._reveal && stage._reveal(); return; }
      if (!revealed && e.key === ' ') { e.preventDefault(); stage._reveal && stage._reveal(); return; }
      if (revealed && /^[1-4]$/.test(e.key)) { e.preventDefault(); rate(RATINGS[Number(e.key) - 1].key); }
    }
    document.addEventListener('keydown', onKey);
    ctx.el.appendChild(h('div', { class: 'fc-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Practice', title: 'Flashcard review', lede: total ? U.plural(total, 'card is', 'cards are') + ' due. Answer in your head first, then rate yourself honestly.' : 'Nothing is due right now.' }),
      counter, stage));
    if (total) show(); else finished();
    return function () { document.removeEventListener('keydown', onKey); };
  }, { tab: 'practice', title: 'Flashcard review' });

  App.route('/practice/cards', function (ctx) {
    var ids = Object.keys((App.state && App.state.cards) || {});
    var rows = ids.map(function (id) {
      var c = App.cards.content(id);
      var st = App.cards.get(id) || {};
      return c ? { id: id, front: c.front, due: st.due || '', lesson: c.lesson } : null;
    }).filter(Boolean).sort(function (a, b) { return String(a.due).localeCompare(String(b.due)); });
    ctx.el.appendChild(h('div', { class: 'stack-lg stack' },
      UI.pageHead({ eyebrow: 'Practice', title: 'Your flashcard deck', lede: U.plural(rows.length, 'card') + ' in your deck. Cards join the deck when you finish a lesson or make one from a missed question.',
        actions: [UI.button('Review due cards', { kind: 'primary', href: '#/practice/flashcards', icon: 'cards' })] }),
      rows.length ? UI.table({ caption: 'Cards by next review date', head: ['Card', 'Next review', 'From'], rows: rows.map(function (r) {
        var x = r.lesson ? App.mdContext().lesson(r.lesson) : null;
        return [App.mdInline(r.front), r.due ? U.fmtDate(r.due, { year: false }) : 'today', x ? 'Lesson ' + x.num : 'Your card'];
      }) }) : UI.emptyState({ title: 'Your deck is empty', body: 'Finish a lesson (Mark complete) to add its quick-recall cards.', actions: [{ label: 'Learn', href: '#/learn', primary: true }] })));
  }, { tab: 'practice', title: 'Flashcard deck' });
})();
