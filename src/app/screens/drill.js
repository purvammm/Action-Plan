/* drill.js · widget 16, the statement-to-pattern drill (brief A8.16), and DSA.drill.
 *   #/drill               what the drill is, its sets, your recent sets and most-missed patterns
 *   #/drill/weekly-<n>    the weekly set: 8 cards seeded by n from the patterns you have covered;
 *                         the pattern choices are the covered patterns only
 *   #/drill/mixed         8 cards from the whole bank, a new set each day
 *   #/drill/misses        the cards you missed last time
 *   #/drill/all           every card in the bank, in a seeded order
 * Each card shows a statement fragment and its constraints, with a clock; the learner names the
 * pattern (a choice from outline.patterns) and the target complexity, then sees the cue that
 * should have triggered it. Every answer is logged in state.widgetLog["pattern-drill/<cardId>"]
 * = { right, wrong, last, ok, given }; a finished set is saved to state.quizzes["drill:<setId>"]
 * as { at, score, total, seconds, wrong, miss, cx } (score: patterns right; cx: complexities right). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});
  const SET_SIZE = 8, TARGET_S = 40;
  const D = (DSA.drill = DSA.drill || {});

  D.cards = () => {
    const dr = DSA.C && DSA.C.drills;
    return (dr && Array.isArray(dr.patternCards) ? dr.patternCards : []).filter(c => c && c.id && c.statement && c.pattern);
  };
  const logOf = id => (DSA.store.data.widgetLog || {})["pattern-drill/" + id] || null;
  const allPatternIds = () => DSA.course.patterns().map(p => p.id);
  /** resolve(setId) → { id, kind, title, lead, cards, choices, weekly } or null for an unknown set. */
  D.resolve = function (setId) {
    const cards = D.cards();
    const m = /^weekly-(\d+)$/.exec(String(setId || ""));
    if (m) {
      const n = +m[1];
      if (n < 1) return null;
      const covered = L.covered().patterns;
      const pool = cards.filter(c => covered.has(c.pattern));
      const pick = U.rng("drill-weekly-" + n).shuffle(pool).slice(0, SET_SIZE);
      const choices = allPatternIds().filter(id => covered.has(id));
      return { id: setId, kind: "weekly", weekly: n, title: `Week ${n} set`, lead: `${SET_SIZE} cards on the patterns you have covered, the same set all week. The choices are only those patterns, as in a real weekly session.`, cards: pick, choices };
    }
    if (setId === "mixed") {
      const day = U.todayISO();
      return { id: setId, kind: "mixed", title: "Today's mixed set", lead: `${SET_SIZE} cards from the whole bank, a new set each day. Choose from every pattern in the course.`, cards: U.rng("drill-mixed-" + day).shuffle(cards).slice(0, SET_SIZE), choices: allPatternIds() };
    }
    if (setId === "misses") {
      const missed = cards.filter(c => { const r = logOf(c.id); return r && r.ok === false; });
      return { id: setId, kind: "misses", title: "The cards you missed", lead: "Every card whose last answer named the wrong pattern. Get it right once and it leaves this set.", cards: missed.slice(0, 30), choices: allPatternIds() };
    }
    if (setId === "all") return { id: setId, kind: "all", title: "The whole bank", lead: "Every card in the bank once, in a fixed order.", cards: U.rng("drill-all").shuffle(cards), choices: allPatternIds() };
    return null;
  };
  /** True when the pattern named is the card's pattern or one of its alternatives. */
  D.patternOk = (card, given) => !!given && (given === card.pattern || (card.alternatives || []).includes(given));

  // ------------------------------------------------------------ the intro page
  function intro(root, ctx) {
    const cards = D.cards();
    const n = L.weekNo();
    const weekly = D.resolve("weekly-" + n);
    const misses = D.resolve("misses");
    const q = DSA.store.data.quizzes || {};
    const recent = Object.entries(q).filter(([k]) => k.startsWith("drill:")).flatMap(([k, list]) => (list || []).map(x => Object.assign({ set: k.slice(6) }, x))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 6);
    const wrongBy = {};
    for (const c of cards) { const r = logOf(c.id); if (r && r.wrong) wrongBy[c.pattern] = (wrongBy[c.pattern] || 0) + r.wrong; }
    const weakest = Object.entries(wrongBy).sort((a, b) => b[1] - a[1]).slice(0, 5);
    root.innerHTML = String(html`<div class="dr-intro" data-testid="drill-index">
      ${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: "Statement-to-pattern drill" }], title: "Statement-to-pattern drill", lead: "Recognising the pattern is the step most often missed in an interview. Each card shows a statement fragment and its constraints: name the pattern and the target complexity before the clock runs long, then compare with the cue that should have triggered it." })}
      ${cards.length ? html`<section class="section" aria-labelledby="dr-sets-h"><h2 id="dr-sets-h">Sets</h2><div class="grid grid-2 dr-sets">
          ${ui.card({ level: 3, tone: "accent", icon: "calendar", eyebrow: "This week", title: `Week ${n} set`, href: "#/drill/weekly-" + n, body: weekly.cards.length ? `${U.plural(weekly.cards.length, "card")} on the ${U.plural(weekly.choices.length, "pattern")} you have covered.` : "No cards on the patterns you have covered yet: complete a lesson first, or try the mixed set.", attrs: { "data-testid": "drill-weekly" } })}
          ${ui.card({ level: 3, icon: "refresh", title: "Today's mixed set", href: "#/drill/mixed", body: `${Math.min(SET_SIZE, cards.length)} cards from the whole bank of ${cards.length}.` })}
          ${misses.cards.length ? ui.card({ level: 3, icon: "x-circle", title: "The cards you missed", href: "#/drill/misses", body: `${U.plural(misses.cards.length, "card")} to try again.` }) : ""}
          ${ui.card({ level: 3, icon: "grid", title: "The whole bank", href: "#/drill/all", body: `All ${U.plural(cards.length, "card")}, once each.` })}
        </div></section>` : ui.empty({ icon: "practice", level: 2, title: "No drill cards in this build yet", msg: "The cards are written with the course content; each names a pattern, its target complexity and the cue in the statement." })}
      ${recent.length ? html`<section class="section" aria-labelledby="dr-recent-h"><h2 id="dr-recent-h">Your recent sets</h2>${ui.table({ caption: "Recent drill sets", compact: true, columns: [{ key: "when", label: "When", rowHeader: true }, { key: "set", label: "Set" }, { key: "score", label: "Pattern right", num: true }, { key: "cx", label: "Complexity right", num: true }, { key: "time", label: "Time", num: true }], rows: recent.map(r => ({ when: U.fmtDateTime(r.at), set: (D.resolve(r.set) || { title: r.set }).title, score: `${r.score}/${r.total}`, cx: r.cx != null ? `${r.cx}/${r.total}` : "", time: U.formatClock(r.seconds || 0) })) })}</section>` : ""}
      ${weakest.length ? html`<section class="section" aria-labelledby="dr-weak-h"><h2 id="dr-weak-h">Patterns you miss most</h2><ul class="list-rows">${weakest.map(([pid, k]) => html`<li><a class="grow" href="#/atlas/${pid}">${DSA.course.patternName(pid)}</a><span class="small muted">${U.plural(k, "miss", "misses")}</span></li>`)}</ul></section>` : ""}
    </div>`);
    ctx.title("Statement-to-pattern drill");
  }

  // ------------------------------------------------------------ a set
  function choiceOptions(ids) {
    const fam = new Map();
    for (const id of ids) { const p = DSA.course.pattern(id); const f = p ? p.family : "other"; if (!fam.has(f)) fam.set(f, []); fam.get(f).push(p || { id, name: id }); }
    return Array.from(fam.entries()).map(([f, list]) => `<optgroup label="${esc(L.familyName(f))}">${list.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</optgroup>`).join("");
  }

  function runSet(root, spec, ctx) {
    const signal = ctx.signal;
    const total = spec.cards.length;
    const crumbs = [{ label: "Practice", href: "#/practice" }, { label: "Drill", href: "#/drill" }, { label: spec.title }];
    if (!total) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs, eyebrow: "Statement-to-pattern drill", title: spec.title })}${ui.empty({ icon: "practice", level: 2, title: "No cards in this set", msg: spec.kind === "weekly" ? "None of the drill cards is on a pattern you have covered yet. Complete a lesson, or take the mixed set." : spec.kind === "misses" ? "You have no missed cards. Well done." : "The drill cards are not in this build yet.", actions: html`<a class="btn btn-primary" href="#/drill/mixed">Today's mixed set</a><a class="btn btn-secondary" href="#/drill">The drill</a>` })}`);
      ctx.title(spec.title);
      return;
    }
    const st = { i: 0, results: [], started: Date.now(), cardStart: Date.now(), checked: false, timer: 0 };
    root.innerHTML = String(html`<div class="dr-run" data-testid="drill-run" data-set="${spec.id}">
      ${ui.pageHead({ crumbs, eyebrow: "Statement-to-pattern drill", title: spec.title, lead: spec.lead })}
      <div data-dr-area></div></div>`);
    const area = root.querySelector("[data-dr-area]");
    const options = choiceOptions(spec.choices);
    const tick = () => {
      const c = area.querySelector("[data-dr-clock]");
      if (!c || st.checked) return;
      const s = Math.floor((Date.now() - st.cardStart) / 1000);
      c.textContent = U.formatClock(s);
      c.classList.toggle("is-long", s >= TARGET_S);
      const tt = area.querySelector("[data-dr-total]");
      if (tt) tt.textContent = U.formatClock(Math.floor((Date.now() - st.started) / 1000));
    };
    st.timer = setInterval(tick, 500);
    function paintCard() {
      const c = spec.cards[st.i];
      st.checked = false;
      st.cardStart = Date.now();
      area.innerHTML = String(html`<article class="dr-card" data-testid="drill-card" data-card="${c.id}" aria-labelledby="dr-card-h">
        <div class="dr-top"><h2 class="dr-count" id="dr-card-h" tabindex="-1">Card ${st.i + 1} of ${total}</h2>
          <p class="dr-clocks"><span class="dr-clock-label">This card</span> <span class="dr-clock" data-dr-clock role="timer" aria-label="Time on this card" data-testid="drill-clock">0:00</span><span class="dr-clock-label">Set</span> <span class="dr-clock dr-clock-total" data-dr-total role="timer" aria-label="Time on the set">${U.formatClock(Math.floor((Date.now() - st.started) / 1000))}</span></p></div>
        ${ui.progressBar(U.pct(st.i, total), { label: "Cards done", size: "sm", valueText: `${st.i} of ${total} done` })}
        <blockquote class="dr-statement" data-testid="drill-statement">${L.rich(c.statement)}</blockquote>
        ${c.constraints ? html`<p class="dr-cons"><b>Constraints:</b> ${L.rich(c.constraints)}</p>` : ""}
        <form class="dr-form" data-form="drill" novalidate>
          <div class="field"><label class="label" for="dr-pattern">The pattern</label><div class="select-wrap"><select class="select" id="dr-pattern" data-testid="drill-pattern"><option value="">Choose a pattern…</option>${raw(options)}</select>${ui.icon("chevron")}</div><p class="field-error" id="dr-pattern-err" hidden>${ui.icon("alert")}<span></span></p></div>
          ${ui.field({ id: "dr-cx", label: "The target complexity", hint: "For example O(n), O(n log n) or O(n + q).", attrs: { autocomplete: "off", spellcheck: "false", autocapitalize: "off", "data-testid": "drill-complexity" } })}
          <p class="btn-row mb-0"><button type="submit" class="btn btn-primary" data-testid="drill-check">${ui.icon("check")}<span>Check</span></button></p>
        </form>
        <div class="dr-verdict" data-dr-verdict data-testid="drill-verdict" tabindex="-1" hidden></div>
        <p class="sr-only">Target: about ${TARGET_S} seconds per card, five minutes for eight.</p>
      </article>`);
      const h = area.querySelector("#dr-card-h");
      if (h && st.i > 0) h.focus();
    }
    function check(form) {
      const c = spec.cards[st.i];
      const sel = form.querySelector("#dr-pattern"), cx = form.querySelector("#dr-cx");
      ui.fieldError(sel, sel.value ? null : "Choose the pattern first.");
      ui.fieldError(cx, cx.value.trim() ? null : "Write the target complexity too.");
      if (!sel.value) { sel.focus(); return; }
      if (!cx.value.trim()) { cx.focus(); return; }
      st.checked = true;
      const ms = Date.now() - st.cardStart;
      const okP = D.patternOk(c, sel.value);
      const okC = c.complexity ? DSA.quiz.matchComplexity(cx.value, c.complexity) === true : null;
      st.results.push({ id: c.id, given: sel.value, cx: cx.value.trim().slice(0, 40), okP, okC, ms });
      DSA.store.update(d => {
        const k = "pattern-drill/" + c.id;
        const r = (d.widgetLog[k] = Object.assign({ right: 0, wrong: 0 }, d.widgetLog[k]));
        if (okP) r.right = (r.right | 0) + 1; else r.wrong = (r.wrong | 0) + 1;
        r.ok = okP; r.last = U.todayISO(); r.given = sel.value;
      }, { reason: "drill" });
      sel.disabled = true; cx.readOnly = true;
      form.querySelector("[type=submit]").hidden = true;
      const alts = (c.alternatives || []).map(a => DSA.course.patternName(a));
      const box = area.querySelector("[data-dr-verdict]");
      const last = st.i === total - 1;
      box.innerHTML = String(html`<ul class="dr-marks">
          <li class="${okP ? "is-right" : "is-wrong"}">${ui.icon(okP ? "check-circle" : "x-circle")}<span><b>Pattern: ${okP ? "right" : "not this one"}.</b> ${DSA.course.patternName(c.pattern)}${alts.length ? html` <span class="muted">(also accepted: ${alts.join(", ")})</span>` : ""}${okP ? "" : html`. You chose ${DSA.course.patternName(sel.value)}.`}</span></li>
          ${c.complexity ? html`<li class="${okC ? "is-right" : "is-wrong"}">${ui.icon(okC ? "check-circle" : "x-circle")}<span><b>Complexity: ${okC ? "right" : "not quite"}.</b> The target is <code>${c.complexity}</code>${okC ? "" : html`; you wrote <code>${cx.value.trim()}</code>`}.</span></li>` : ""}
          <li class="dr-time">${ui.icon("clock")}<span>${Math.round(ms / 1000)} seconds${ms / 1000 > TARGET_S ? ` (aim for about ${TARGET_S})` : ""}.</span></li></ul>
        ${c.cue ? html`<div class="dr-cue"><p class="dr-cue-title">${ui.icon("tip")}<span>The cue that should have triggered it</span></p><p class="mb-0">${L.rich(c.cue)}</p></div>` : ""}
        <p class="btn-row">${!okP || okC === false ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="dr-card">${ui.icon("plus")}<span>Make a card</span></button>` : ""}<button type="button" class="btn btn-primary" data-act="dr-next" data-testid="drill-next">${last ? html`${ui.icon("check")}<span>See the results</span>` : html`<span>Next card</span>${ui.icon("arrow-right")}`}</button></p>`);
      box.hidden = false;
      box.focus();
      ui.announce(`${okP ? "Pattern right" : "Pattern not right: " + DSA.course.patternName(c.pattern)}.${c.complexity ? (okC ? " Complexity right." : " The complexity is " + c.complexity + ".") : ""}`);
    }
    function finish() {
      clearInterval(st.timer);
      const seconds = Math.round((Date.now() - st.started) / 1000);
      const score = st.results.filter(r => r.okP).length;
      const cxRight = st.results.filter(r => r.okC).length;
      const wrong = st.results.map((r, i) => (r.okP ? -1 : i)).filter(i => i >= 0);
      DSA.store.update(d => {
        const k = "drill:" + spec.id;
        const list = Array.isArray(d.quizzes[k]) ? d.quizzes[k] : (d.quizzes[k] = []);
        list.push({ at: new Date().toISOString(), score, total, seconds, wrong, miss: wrong.map(i => st.results[i].id), cx: cxRight });
        if (list.length > 30) list.splice(0, list.length - 30);
      }, { reason: "drill" });
      area.innerHTML = String(html`<section class="dr-summary" data-testid="drill-summary" aria-labelledby="dr-sum-h">
        <h2 id="dr-sum-h" tabindex="-1">${score} of ${total} patterns right · ${cxRight} of ${total} complexities</h2>
        <p>Time: ${U.formatClock(seconds)} for ${U.plural(total, "card")}${total === SET_SIZE ? ` (the weekly session gives five minutes)` : ""}. ${wrong.length ? "The misses are logged and come back in “The cards you missed”." : "No misses."}</p>
        ${ui.table({ caption: "Your answers", compact: true, columns: [{ key: "n", label: "Card", num: true }, { key: "statement", label: "Statement", rowHeader: true, render: r => html`<span class="dr-sum-st">${L.plain(r.statement)}</span>` }, { key: "given", label: "You named" }, { key: "right", label: "Pattern", render: r => html`${ui.icon(r.okP ? "check" : "x", { label: r.okP ? "right" : "wrong" })} ${r.right}` }, { key: "cx", label: "Complexity", render: r => html`${r.okC === null ? "" : ui.icon(r.okC ? "check" : "x", { label: r.okC ? "right" : "wrong" })} ${r.cxRight}` }, { key: "t", label: "Seconds", num: true }],
          rows: st.results.map((r, i) => { const c = spec.cards[i]; return { n: i + 1, statement: c.statement, given: DSA.course.patternName(r.given), right: DSA.course.patternName(c.pattern), okP: r.okP, okC: r.okC, cxRight: c.complexity || "", t: Math.round(r.ms / 1000) }; }) })}
        <p class="btn-row">${wrong.length ? html`<a class="btn btn-primary" href="#/drill/misses">${ui.icon("refresh")}Try the misses again</a>` : ""}<a class="btn btn-secondary" href="#/drill">${ui.icon("practice")}All sets</a><a class="btn btn-ghost" href="#/practice">Practice</a></p>
      </section>`);
      ui.enhance(area);
      const h = area.querySelector("#dr-sum-h");
      if (h) h.focus();
      ui.announce(`${score} of ${total} patterns right.`);
    }
    U.on(area, "submit", "form[data-form=drill]", (e, f) => { e.preventDefault(); if (!st.checked) check(f); }, { signal });
    U.on(area, "change", "#dr-pattern", (e, s) => ui.fieldError(s, null), { signal });
    U.on(area, "click", "[data-act=dr-next]", () => { st.i++; if (st.i >= total) finish(); else paintCard(); }, { signal });
    U.on(area, "click", "[data-act=dr-card]", (e, b) => {
      const c = spec.cards[st.i];
      try {
        const r = L.makeCardOnce({ front: `Which pattern and complexity?\n${L.plain(c.statement)}${c.constraints ? "\nConstraints: " + L.plain(c.constraints) : ""}`, back: `${DSA.course.patternName(c.pattern)}${c.complexity ? ", " + L.plain(c.complexity) : ""}.${c.cue ? "\nCue: " + L.plain(c.cue) : ""}`, source: c.module || null });
        b.disabled = true;
        b.innerHTML = String(html`${ui.icon("check")}<span>${r.existed ? "Already in your deck" : "Card added"}</span>`);
      } catch (err) { ui.toast("The card could not be made: " + err.message, "bad"); }
    }, { signal });
    paintCard();
    ctx.title(spec.title);
    return () => clearInterval(st.timer);
  }

  function render(root, args, ctx) {
    if (!args[0]) return intro(root, ctx);
    const spec = D.resolve(args[0]);
    if (!spec) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: "Drill", href: "#/drill" }, { label: "Not found" }], title: "Drill set not found", lead: html`There is no set <code>${args[0]}</code>.` })}${ui.empty({ icon: "practice", level: 2, title: "Pick a set", actions: html`<a class="btn btn-primary" href="#/drill">All sets</a>` })}`);
      return;
    }
    return runSet(root, spec, ctx);
  }
  DSA.router.register("drill", render, { nav: "practice", title: args => (args[0] ? "Drill" : "Statement-to-pattern drill") });
})();
