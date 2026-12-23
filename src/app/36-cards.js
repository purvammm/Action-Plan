/* Flashcard review (#/practice/cards, B5 spaced review): due cards one at a time, Again/Hard/Good/Easy with the
 * next interval shown on each button (App.srs), Space flips and 1–4 rate, counts for the deck, adding a card of
 * your own, your cards (edit by deleting and re-adding) and how the scheduler works. Owned by shell-learn. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const L = App.learn;
  const st = () => App.store.state;
  const RATINGS = [['again', 'Again', '1'], ['hard', 'Hard', '2'], ['good', 'Good', '3'], ['easy', 'Easy', '4']];
  const isField = (el) => !!(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]'));
  const isControl = (el) => !!(el && el.closest && el.closest('button, a[href], summary, input, textarea, select, [role="tab"]'));

  function statsRow() {
    const s = App.srs.stats();
    const item = (label, value) => h('li.fc-stat', h('span.fc-stat-n.tnum', String(value)), h('span.fc-stat-l', label));
    return h('ul.fc-stats', { 'aria-label': 'Your deck' },
      item('due now', s.due), item('in the deck', s.total), item('new', s.new), item('learning', s.learning), item('mature (21+ days)', s.mature),
      item('retention', s.retention == null ? '–' : Math.round(s.retention * 100) + '%'));
  }
  function nextDue() {
    const days = Object.values(st().cards || {}).map((c) => c && c.due).filter(Boolean).sort();
    const t = App.util.dayKey();
    return days.find((d) => d > t) || null;
  }

  function cardsPage() {
    const page = h('div.page.cards-page');
    const statsBox = h('div.fc-stats-box', statsRow());
    const reviewBox = h('section.fc-review', { 'aria-labelledby': 'fc-review-h' });
    const live = h('p.visually-hidden', { 'aria-live': 'polite' });
    page.append(
      L.ui.pageHeader({ kicker: 'Practice', title: 'Flashcards', back: { href: '#/practice', label: 'Practice' }, lead: 'Cards from completed lessons, from wrong quiz answers and your own. Rate how well you remembered each one; the better you remember it, the longer it waits.' }),
      statsBox, reviewBox, live);
    const queue = App.srs.due();
    let i = 0;
    let flipped = false;
    let reviewed = 0;
    let again = 0;
    let cardEl = null;

    function render() {
      flipped = false;
      const refreshStats = () => statsBox.replaceChildren(statsRow());
      refreshStats();
      if (i >= queue.length) {
        const nd = nextDue();
        reviewBox.replaceChildren(h('h2#fc-review-h', reviewed ? 'Done for today' : 'Nothing is due'),
          L.ui.empty(reviewed ? `You reviewed ${L.plural(reviewed, 'card')}${again ? `; ${again} came back with Again` : ''}. ${nd ? `The next card is due on ${App.util.fmtDate(nd)}.` : ''}` : `No cards are due today. ${nd ? `The next card is due on ${App.util.fmtDate(nd)}.` : 'Cards join the deck when you mark lessons complete, make a card from a wrong quiz answer or add your own below.'}`, { title: reviewed ? 'All caught up' : 'All clear', icon: 'check' }));
        cardEl = null;
        return;
      }
      const cid = queue[i];
      const c = App.srs.card(cid);
      if (!c) { i += 1; render(); return; }
      const pv = App.srs.preview(cid);
      const back = h('div.fc-back', { hidden: true }, h('p.fc-side-label', 'Answer'), App.srs.render(cid, 'a'));
      const showBtn = h('button.btn.btn-primary.fc-show', { type: 'button' }, 'Show answer', h('kbd.fc-key', { 'aria-hidden': 'true' }, 'Space'));
      const rate = h('div.fc-rate', { role: 'group', 'aria-label': 'How well did you remember it?', hidden: true }, RATINGS.map(([r, label, key]) =>
        h('button.btn.fc-rate-btn', { type: 'button', class: 'fc-' + r, dataset: { rating: r }, onclick: () => doRate(r) },
          h('span.fc-rate-l', label), h('span.fc-rate-i.tnum', App.srs.label(pv[r])), h('kbd.fc-key', { 'aria-hidden': 'true' }, key))));
      cardEl = h('div.fc-card', { tabindex: '-1', 'aria-describedby': 'fc-keys' },
        h('p.fc-side-label', 'Question'), App.srs.render(cid, 'q'), back);
      showBtn.addEventListener('click', flip);
      reviewBox.replaceChildren(
        h('div.fc-top', h('h2#fc-review-h', `Card ${i + 1} of ${queue.length}`), h('span.muted.fc-source', c.custom ? `Your card${c.source && c.source !== 'your card' ? ' · ' + c.source : ''}` : c.source ? `From ${c.source}` : '')),
        L.ui.bar((i / queue.length) * 100, 'Cards reviewed', { valueText: `${i} of ${queue.length} reviewed` }),
        cardEl, h('div.fc-actions', showBtn, rate),
        h('p.fc-keys.muted#fc-keys', 'Keyboard: Space shows the answer, then 1 Again, 2 Hard, 3 Good, 4 Easy.'));
      cardEl._flip = { back, showBtn, rate };
    }
    function flip() {
      if (!cardEl || flipped) return;
      flipped = true;
      const { back, showBtn, rate } = cardEl._flip;
      back.hidden = false;
      showBtn.hidden = true;
      rate.hidden = false;
      L.focus(cardEl);
      live.textContent = 'Answer shown. Rate it: 1 Again, 2 Hard, 3 Good, 4 Easy.';
    }
    function doRate(r) {
      if (!cardEl || !flipped) return;
      const cid = queue[i];
      const ns = App.srs.review(cid, r);
      reviewed += 1;
      if (r === 'again') { again += 1; queue.push(cid); }
      i += 1;
      live.textContent = `Rated ${r}. ${r === 'again' ? 'It comes back at the end of this round.' : `Next review in ${App.srs.label(ns.interval)}.`}`;
      render();
      L.focus(cardEl || App.$('#fc-review-h', reviewBox));
    }
    function onKey(e) {
      if (!page.isConnected || e.ctrlKey || e.metaKey || e.altKey || isField(e.target)) return;
      if (e.key === ' ' || e.code === 'Space') {
        if (isControl(e.target)) return; // a focused button handles Space itself
        if (cardEl && !flipped) { e.preventDefault(); flip(); }
        return;
      }
      const k = RATINGS.find((x) => x[2] === e.key);
      if (k && flipped) { e.preventDefault(); doRate(k[0]); }
    }
    document.addEventListener('keydown', onKey);
    L.onLeave(page, () => document.removeEventListener('keydown', onKey));
    render();

    // add your own
    const qid = 'fc-add-q';
    const aid = 'fc-add-a';
    const q = h('textarea', { id: qid, rows: '2', maxlength: '1000' });
    const a = h('textarea', { id: aid, rows: '3', maxlength: '4000' });
    const msg = h('p.qz-msg', { 'aria-live': 'polite' });
    const mine = h('div.fc-mine');
    const paintMine = () => {
      const list = (st().customCards || []).slice().reverse();
      if (!list.length) { mine.replaceChildren(h('p.muted', 'You have not added cards of your own yet.')); return; }
      mine.replaceChildren(h('ul.fc-mine-list', list.map((c) => {
        const d = st().cards[c.id];
        return h('li.fc-mine-item', h('p.fc-mine-q', c.q), h('p.fc-mine-meta.muted', `${c.source || 'your card'}${d ? ` · due ${App.util.fmtDate(d.due)}` : ''}`),
          h('button.btn.btn-sm.btn-ghost', { type: 'button', onclick: async () => {
            const ok = await L.ui.confirm(`Delete this card? "${c.q.slice(0, 80)}${c.q.length > 80 ? '…' : ''}"`, { title: 'Delete the card', ok: 'Delete', danger: true });
            if (!ok) return;
            App.srs.removeCustom(c.id);
            paintMine();
            statsBox.replaceChildren(statsRow());
            L.ui.toast('Card deleted.', { kind: 'info' });
          } }, 'Delete', h('span.visually-hidden', ` the card: ${c.q.slice(0, 60)}`)));
      })));
    };
    const form = h('form.fc-add.stack', { 'aria-labelledby': 'fc-add-h' },
      h('h2#fc-add-h', 'Add a card'),
      h('div.field', h('label', { for: qid }, 'Front: the question'), q),
      h('div.field', h('label', { for: aid }, 'Back: the answer'), a),
      h('div.row', h('button.btn.btn-primary', { type: 'submit' }, 'Add the card')), msg);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = App.srs.addCustom({ q: q.value, a: a.value, source: 'your card' });
      if (!id) { msg.textContent = 'Write both sides of the card first.'; (q.value.trim() ? a : q).focus(); return; }
      q.value = ''; a.value = '';
      msg.textContent = 'Card added. It is due today.';
      queue.push(id);
      if (!cardEl) render();
      statsBox.replaceChildren(statsRow());
      paintMine();
    });
    paintMine();
    const how = h('details.accordion.fc-how', h('summary', 'How scheduling works'));
    how.appendChild(App.srs.explainNode ? App.srs.explainNode() : h('p', App.srs.explain));
    page.append(form, h('section.fc-mine-sec', { 'aria-labelledby': 'fc-mine-h' }, h('h2#fc-mine-h', 'Your cards'), mine), how);
    return page;
  }

  App.route('/practice/cards', cardsPage, { title: 'Flashcards', tab: 'practice' });
})();
