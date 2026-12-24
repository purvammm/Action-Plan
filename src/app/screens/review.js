/* review.js · #/review: the flashcards due today (lesson, insight and user cards, including the
 * cards made from missed predictions and wrong quiz answers), one at a time. Space shows the
 * answer, 1–4 rate it Again, Hard, Good or Easy; each button shows the next interval
 * (DSA.sched.intervals) and rating moves the due date (DSA.sched.rate, Leitner boxes 1, 3, 7,
 * 16 and 35 days). A count shows what is left. The learner can add a card of their own. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const RATES = [["again", "Again", "1"], ["hard", "Hard", "2"], ["good", "Good", "3"], ["easy", "Easy", "4"]];
  const KIND = { lesson: ["Lesson card", "learn"], insight: ["Insight card", "tip"], user: ["Your card", "user"] };
  const days = n => (n === 1 ? "1 day" : `${n} days`);

  function deckStats() {
    const cards = DSA.store.data.cards || {};
    const today = U.todayISO(), week = U.addDays(today, 7);
    let total = 0, week7 = 0, next = null;
    for (const [id, c] of Object.entries(cards)) {
      if (!c || !DSA.sched.cardText(id)) continue;
      total++;
      if (c.due > today && c.due <= week) week7++;
      if (c.due > today && (!next || c.due < next)) next = c.due;
    }
    return { total, week7, next };
  }

  function render(root, args, ctx) {
    const signal = ctx.signal;
    const queue = DSA.sched.due();
    const st = { i: 0, flipped: false, counts: { again: 0, hard: 0, good: 0, easy: 0 }, total: queue.length };
    const stats = deckStats();
    root.innerHTML = String(html`<div class="rv-page" data-testid="review-page">
      ${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: "Flashcard review" }], title: "Flashcard review", lead: "Say the answer to yourself before you flip the card. Rate honestly: the next review is spaced by how well you remembered (Leitner boxes of 1, 3, 7, 16 and 35 days)." })}
      <div class="stats rv-stats">${ui.stat({ label: "Due now", icon: "bolt", value: queue.length })}${ui.stat({ label: "Due in the next 7 days", icon: "calendar", value: stats.week7 })}${ui.stat({ label: "Cards in your deck", icon: "grid", value: stats.total })}</div>
      <section class="section" aria-labelledby="rv-h"><h2 id="rv-h" class="sr-only">Cards due</h2><div data-rv-area></div></section>
      <section class="section" id="add" aria-labelledby="rv-add-h">
        <h2 id="rv-add-h">Add your own card</h2>
        <p class="muted">Turn something you keep forgetting into a card. Write the front as a question. It is due tomorrow.</p>
        <form class="rv-add form" data-form="add-card" novalidate data-testid="review-add-form">
          ${ui.field({ id: "rv-front", type: "textarea", rows: 2, label: "Front (the question)", attrs: { maxlength: "600", "data-testid": "review-add-front" } })}
          ${ui.field({ id: "rv-back", type: "textarea", rows: 3, label: "Back (the answer)", attrs: { maxlength: "600", "data-testid": "review-add-back" } })}
          <p class="btn-row"><button type="submit" class="btn btn-secondary" data-testid="review-add-save">${ui.icon("plus")}<span>Add the card</span></button></p>
        </form>
      </section></div>`);
    const area = root.querySelector("[data-rv-area]");

    function paint(focus) {
      if (st.i >= queue.length) return paintDone(focus);
      const id = queue[st.i];
      const t = DSA.sched.cardText(id);
      if (!t) { st.i++; return paint(focus); }
      const iv = DSA.sched.intervals(DSA.sched.card(id) || DSA.sched.fresh(U.todayISO()));
      const left = queue.length - st.i;
      const kind = KIND[t.kind] || KIND.user;
      area.innerHTML = String(html`<div class="rv">
        <p class="rv-left" data-testid="review-left">Card ${st.i + 1} of ${queue.length} · <b>${U.plural(left, "card")} left</b></p>
        ${ui.progressBar(U.pct(st.i, queue.length), { label: "Review progress", size: "sm", valueText: `${st.i} of ${queue.length} reviewed` })}
        <div class="rv-card${st.flipped ? " is-flipped" : ""}" tabindex="-1" role="group" aria-roledescription="flashcard" aria-label="Card ${st.i + 1} of ${queue.length}" data-testid="review-card" data-card="${id}">
          <p class="rv-kind">${ui.badge(kind[0], t.kind === "insight" ? "info" : t.kind === "user" ? "neutral" : "accent", { icon: kind[1] })}${t.source ? html`<span class="rv-src">${t.href ? html`<a href="${t.href}">${t.source}</a>` : t.source}</span>` : ""}</p>
          <p class="rv-side-label">Question</p>
          <div class="rv-front" data-testid="review-front">${t.front}</div>
          <div class="rv-back" data-testid="review-back"${st.flipped ? "" : raw(" hidden")}><p class="rv-side-label">Answer</p><div class="rv-back-text">${t.back}</div></div>
        </div>
        <p class="btn-row rv-flip-row"${st.flipped ? raw(" hidden") : ""}><button type="button" class="btn btn-primary btn-lg" data-act="flip" data-testid="review-flip">${ui.icon("eye")}<span>Show the answer</span> ${ui.kbd("Space")}</button></p>
        <div class="rv-rate" role="group" aria-label="How well did you remember it?"${st.flipped ? "" : raw(" hidden")}>
          ${RATES.map(([r, label, key]) => html`<button type="button" class="btn ${r === "good" ? "btn-primary" : "btn-secondary"} rv-rate-btn rv-${r}" data-rate="${r}" aria-keyshortcuts="${key}" data-testid="review-rate-${r}"><span class="rv-rate-label">${label}</span><span class="rv-rate-next">${days(iv[r])}</span><kbd aria-hidden="true">${key}</kbd></button>`)}
        </div>
        <p class="rv-keys small muted">Keys: ${ui.kbd("Space")} shows the answer, ${ui.kbd("1")}–${ui.kbd("4")} rate it Again, Hard, Good or Easy.</p>
      </div>`);
      if (focus) { const c = area.querySelector(".rv-card"); if (c) c.focus(); }
    }
    function paintDone(focus) {
      const s = deckStats();
      const reviewed = st.total;
      area.innerHTML = String(reviewed
        ? html`<div class="rv-done" data-testid="review-done" tabindex="-1">${ui.callout("ok", html`<p>You reviewed ${U.plural(reviewed, "card")}: ${RATES.map(([r, label]) => `${label} ${st.counts[r]}`).join(", ")}.</p><p class="mb-0">${s.next ? `The next card is due ${U.relDay(s.next)} (${U.fmtDate(s.next, { noWeekday: true })}).` : "No more cards are scheduled."}</p>`, { title: "All done for today" })}<p class="btn-row"><a class="btn btn-secondary" href="#/practice">${ui.icon("practice")}Back to Practice</a><a class="btn btn-ghost" href="#/today">${ui.icon("today")}Today</a></p></div>`
        : html`<div data-testid="review-done" tabindex="-1">${ui.empty({ icon: "check-circle", level: 3, title: "Nothing is due today", msg: s.total ? `Your deck has ${U.plural(s.total, "card")}. ${s.next ? `The next is due ${U.relDay(s.next)} (${U.fmtDate(s.next, { noWeekday: true })}).` : ""}` : "Cards join your deck when you complete a lesson, save an insight card in a debrief, miss a prediction in a trace or choose Make a card on a wrong quiz answer.", actions: html`<a class="btn btn-secondary" href="#/learn">${ui.icon("learn")}Learn</a><a class="btn btn-ghost" href="#add">${ui.icon("plus")}Add a card</a>` })}</div>`);
      if (focus) { const d = area.querySelector("[data-testid=review-done]"); if (d) d.focus(); }
    }
    function flip() {
      if (st.i >= queue.length || st.flipped) return;
      st.flipped = true;
      paint(true);
      const t = DSA.sched.cardText(queue[st.i]);
      ui.announce("Answer: " + (t ? t.back : ""));
    }
    function rate(r) {
      if (st.i >= queue.length || !st.flipped) { if (st.i < queue.length) ui.announce("Show the answer first: press Space."); return; }
      const id = queue[st.i];
      const next = DSA.sched.rate(id, r);
      st.counts[r]++;
      st.i++; st.flipped = false;
      paint(true);
      ui.announce(`${RATES.find(x => x[0] === r)[1]}: next review ${U.relDay(next.due)}, ${U.fmtShort(next.due)}.${st.i < queue.length ? ` ${U.plural(queue.length - st.i, "card")} left.` : " That was the last card."}`);
    }
    U.on(area, "click", "[data-act=flip]", flip, { signal });
    U.on(area, "click", "[data-rate]", (e, b) => rate(b.dataset.rate), { signal });
    document.addEventListener("keydown", e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === "INPUT" && !/^(checkbox|radio|button)$/.test(t.type)));
      if (typing) return;
      if (e.key === " " || e.code === "Space") {
        if (t && t.closest && t.closest("button, a, summary")) return;      // the focused control gets its own Space
        if (st.i < queue.length && !st.flipped) { e.preventDefault(); flip(); }
        return;
      }
      const k = RATES.find(x => x[2] === e.key);
      if (k && st.i < queue.length) { e.preventDefault(); rate(k[0]); }
    }, { signal });
    U.on(root, "submit", "form[data-form=add-card]", e => {
      e.preventDefault();
      const f = root.querySelector("#rv-front"), b = root.querySelector("#rv-back");
      ui.fieldError(f, f.value.trim() ? null : "Write the question first.");
      ui.fieldError(b, b.value.trim() ? null : "Write the answer too.");
      if (!f.value.trim()) { f.focus(); return; }
      if (!b.value.trim()) { b.focus(); return; }
      try {
        DSA.sched.makeCard({ front: f.value, back: b.value, source: null });
        f.value = ""; b.value = "";
        ui.toast("Card added. It is due tomorrow.", "ok");
        f.focus();
      } catch (err) { ui.toast("The card could not be added: " + err.message, "bad"); }
    }, { signal });
    paint(false);
    ctx.title("Flashcard review");
  }

  DSA.router.register("review", render, { nav: "practice", title: "Flashcard review" });
})();
