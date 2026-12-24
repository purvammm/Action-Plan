/* interview.js · #/interview (the question bank), #/interview/<questionId> (one question) and
 * #/interview?view=star (behavioural prompts tied to the projects) (brief A10, B2; AUTHORING §6).
 * The bank filters by module, category, difficulty and how often a question is asked, with a
 * search; the filters live in the query string (q, module, cat, diff, freq) so any screen can
 * link to a filtered bank. A question page is "practise aloud": the question, a 2-minute timer,
 * then the model answer, why it works and the two follow-ups behind reveals, and a self-rating
 * (widgetLog["iq/<id>"]) that can make a review card. Revision mode (⚡) shows the answers only.
 * STAR stories are saved in projects[<project>].star[<promptId>]. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const IV = (DSA.interview = DSA.interview || {});
  const PAGE = 30;
  const RATINGS = [["yes", "Nailed it"], ["partly", "Partly"], ["no", "Missed it"]];
  const rateLabel = v => (RATINGS.find(r => r[0] === v) || [v, ""])[1];
  const logKey = id => "iq/" + id;
  const logOf = id => ((DSA.store.data.widgetLog || {})[logKey(id)]) || null;

  // ------------------------------------------------------------ filters (query string)
  const FACETS = ["cat", "diff", "freq"];
  function readFilters(params) {
    const set = v => new Set(String(v || "").split(",").map(s => s.trim()).filter(Boolean));
    return { q: String(params.q || ""), module: String(params.module || ""), cat: set(params.cat), diff: set(params.diff), freq: set(params.freq) };
  }
  function toQuery(f) {
    const p = new URLSearchParams();
    if (f.q.trim()) p.set("q", f.q.trim());
    if (f.module) p.set("module", f.module);
    for (const k of FACETS) if (f[k].size) p.set(k, Array.from(f[k]).join(","));
    const s = p.toString();
    return s ? "?" + s : "";
  }
  const textOf = q => `${IV.plain(q.q)} ${IV.plain(q.answer)} ${q.id}`.toLowerCase();
  function matcher(f, skip) {
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    return q => (!f.module || q.module === f.module) && (skip === "cat" || !f.cat.size || f.cat.has(q.category)) && (skip === "diff" || !f.diff.size || f.diff.has(IV.levelOf(q)))
      && (skip === "freq" || !f.freq.size || f.freq.has(IV.freqOf(q))) && (!words.length || words.every(w => textOf(q).includes(w)));
  }
  const levelLabel = v => (IV.LEVELS.find(l => l[0] === v) || ["", ""])[1];
  const freqLabel = v => (IV.FREQ.find(l => l[0] === v) || ["", ""])[1];
  const moduleLabel = mid => { const m = DSA.course.module(mid); return m ? `M${m.num} ${m.title}` : mid; };
  /** The lesson or module a question links to: q.lesson when given, else its module. */
  function related(q) {
    if (q.lesson && DSA.course.lesson(q.lesson)) { const l = DSA.course.lesson(q.lesson); return { href: DSA.course.link(q.lesson), label: `Lesson ${l.num} ${l.title}` }; }
    if (q.module && DSA.course.module(q.module)) return { href: "#/learn/" + q.module, label: moduleLabel(q.module) };
    return null;
  }
  function practisedBadge(id) {
    const r = logOf(id);
    if (!r || !r.given) return "";
    const tone = r.given === "yes" ? "ok" : r.given === "partly" ? "warn" : "bad";
    return ui.badge(`Practised: ${rateLabel(r.given).toLowerCase()}${r.last ? ", " + U.fmtShort(r.last) : ""}`, tone, { icon: r.given === "yes" ? "check" : "refresh" });
  }

  // ------------------------------------------------------------ the 2-minute timer (questions and STAR prompts)
  const timerHTML = (key, testid) => html`<div class="iv-timer" data-timer="120" data-key="${key}">
      <span class="iv-timer-time" role="timer" aria-label="Time left to answer" data-testid="${testid || "iq-timer"}">2:00</span>
      <button type="button" class="btn btn-secondary btn-sm" data-act="timer" data-testid="${(testid || "iq-timer") + "-start"}">${ui.icon("play")}<span>Start the 2 minutes</span></button>
      <p class="iv-timer-msg small mb-0" aria-live="polite"></p></div>`;
  function bindTimers(root, signal) {
    const timers = new Map();
    const stop = (box, msg) => { const t = timers.get(box); if (t) clearInterval(t.iv); timers.delete(box); const b = box.querySelector("[data-act=timer]"); b.innerHTML = String(html`${ui.icon("reset")}<span>Start again</span>`); if (msg) { box.querySelector(".iv-timer-msg").textContent = msg; ui.announce(msg); } box.classList.remove("is-running"); };
    U.on(root, "click", "[data-act=timer]", (e, b) => {
      const box = b.closest("[data-timer]"), total = +box.dataset.timer * 1000, out = box.querySelector(".iv-timer-time");
      if (timers.has(box)) { const used = Date.now() - timers.get(box).start; stop(box, `Stopped after ${IV.clock(used)}. Now compare with the model answer.`); return; }
      const start = Date.now();
      out.textContent = IV.clock(total);
      box.querySelector(".iv-timer-msg").textContent = "Speak now, as if the interviewer were listening.";
      b.innerHTML = String(html`${ui.icon("x")}<span>Stop</span>`);
      box.classList.add("is-running");
      ui.announce("Two minutes. Speak now.");
      const iv = setInterval(() => {
        const left = Math.max(0, total - (Date.now() - start));
        out.textContent = IV.clock(left + 999);
        if (!left) { out.textContent = "0:00"; stop(box, "Two minutes are up. Compare with the model answer."); }
      }, 250);
      timers.set(box, { iv, start });
    }, { signal });
    return () => { for (const t of timers.values()) clearInterval(t.iv); timers.clear(); };
  }

  // ------------------------------------------------------------ #/interview
  function row(q, query) {
    const lv = IV.levelOf(q), fr = IV.freqOf(q);
    return html`<li class="iq-row" data-id="${q.id}">
      <div class="iq-main"><a class="iq-title" href="#/interview/${encodeURIComponent(q.id)}${query}">${IV.rich(q.q)}</a>
        <p class="iq-sub">${IV.categoryLabel(q.category)}${q.module ? html` · M${(DSA.course.module(q.module) || {}).num || q.module.replace(/^m0?/, "")}` : ""}</p>
        <div class="rev-only iq-rev-answer prose">${q.answer ? IV.rich(q.answer) : html`<p class="muted">No model answer yet.</p>`}</div></div>
      <div class="iq-tags">${lv ? ui.badge(levelLabel(lv), lv === "3" ? "bad" : lv === "2" ? "warn" : "ok") : ""}${fr ? ui.badge(freqLabel(fr), fr === "very common" ? "accent" : "neutral", { icon: fr === "very common" ? "flame" : null }) : ""}${practisedBadge(q.id)}</div></li>`;
  }
  const chips = (key, label, list, f, counts) => html`<div class="iq-group" role="group" aria-labelledby="iq-g-${key}"><p class="iq-group-label" id="iq-g-${key}">${label}</p><div class="chips">${list.map(([v, l]) => ui.chip(html`${l} <span class="iq-n">${counts[v] || 0}</span><span class="sr-only"> questions</span>`, { pressed: f[key].has(v), value: v, attrs: { "data-facet": key, "data-testid": `iq-${key}-${U.slug(v)}` } }))}</div></div>`;

  function bank(root, ctx) {
    const all = IV.questions();
    const head = ui.pageHead({ eyebrow: "Interview preparation", title: "Interview questions", lead: all.length ? `${U.plural(all.length, "explanation question")} with model answers, why they work and two follow-ups each. Answer aloud first, then reveal.` : "Explanation questions with model answers, why they work and two follow-ups each." });
    if (!all.length) {
      root.innerHTML = String(html`${head}${IV.subnav("interview")}<div class="iq" data-testid="question-bank">${ui.empty({ icon: "interview", level: 2, title: "The question bank is not in this build yet", msg: "The explanation questions arrive with a later content step. Meanwhile, practise with mocks, OA simulations and the company formats.", actions: html`<a class="btn btn-primary" href="#/mocks">${ui.icon("interview")}Mocks</a><a class="btn btn-secondary" href="#/oa">${ui.icon("shield")}OA simulations</a><a class="btn btn-secondary" href="#/companies">Company formats</a>` })}</div>`);
      return;
    }
    const f = readFilters(ctx.params);
    const mods = U.uniq(all.map(q => q.module).filter(Boolean)).sort();
    const cats = IV.CATEGORIES.filter(([id]) => all.some(q => q.category === id)).concat(U.uniq(all.map(q => q.category).filter(c => c && !IV.CATEGORIES.some(x => x[0] === c))).map(c => [c, IV.categoryLabel(c)]));
    let shown = PAGE;
    const revOn = !!DSA.store.data.settings.revision;
    root.innerHTML = String(html`${head}${IV.subnav("interview")}
      <div class="iq" data-testid="question-bank">
        <form class="iq-filters card" role="search" aria-label="Filter the questions" data-form="iq" novalidate>
          <div class="iq-top">
            ${ui.field({ id: "iq-q", type: "search", label: "Search", value: f.q, placeholder: "A word from the question or the answer", attrs: { autocomplete: "off", "data-testid": "iq-search", enterkeyhint: "search" }, cls: "iq-search" })}
            ${ui.field({ id: "iq-module", type: "select", label: "Module", value: f.module, options: [{ value: "", label: "Every module" }].concat(mods.map(m => ({ value: m, label: moduleLabel(m) }))), attrs: { "data-testid": "iq-module" } })}
          </div>
          <div data-facets></div>
          <p class="btn-row mb-0"><button type="button" class="btn btn-ghost btn-sm" data-act="clear" data-testid="iq-clear">${ui.icon("x")}Clear all filters</button></p>
        </form>
        <div class="iq-bar split"><p class="iq-count mb-0" data-count aria-live="polite" data-testid="iq-count"></p>
          <div class="btn-row"><a class="btn btn-primary btn-sm" data-practise href="#" data-testid="iq-practise">${ui.icon("play")}Practise aloud</a>
          <button type="button" class="btn btn-secondary btn-sm" data-act="revision" aria-pressed="${String(revOn)}" data-testid="iq-revision">${ui.icon("bolt")}${revOn ? "Answers only: on" : "Answers only"}</button></div></div>
        <p class="small muted rev-only iq-rev-note">${ui.icon("bolt")} Revision mode: the answers are shown under each question.</p>
        <ul class="iq-list list-plain" data-list role="list" data-testid="iq-list"></ul>
        <p class="btn-row"><button type="button" class="btn btn-secondary" data-act="more" data-testid="iq-more" hidden>Show more</button></p>
      </div>`);
    const $ = s => root.querySelector(s);
    function paint(keep) {
      if (!keep) shown = PAGE;
      const list = all.filter(matcher(f));
      const counts = {};
      for (const key of FACETS) {
        const m = matcher(f, key), c = {};
        for (const q of all) { if (!m(q)) continue; const v = key === "cat" ? q.category : key === "diff" ? IV.levelOf(q) : IV.freqOf(q); if (v) c[v] = (c[v] || 0) + 1; }
        counts[key] = c;
      }
      $("[data-facets]").innerHTML = String(html`${chips("cat", "Category", cats, f, counts.cat)}${chips("diff", "Difficulty", IV.LEVELS.filter(([v]) => all.some(q => IV.levelOf(q) === v)), f, counts.diff)}${chips("freq", "How often it is asked", IV.FREQ.filter(([v]) => all.some(q => IV.freqOf(q) === v)), f, counts.freq)}`);
      $("[data-count]").textContent = list.length === all.length ? U.plural(all.length, "question") : `Showing ${list.length} of ${U.plural(all.length, "question")}`;
      const query = toQuery(f);
      $("[data-list]").innerHTML = list.length ? String(html`${list.slice(0, shown).map(q => row(q, query))}`) : String(html`<li>${ui.empty({ icon: "search", level: 2, title: "No question matches", msg: "Remove a filter or search for something else.", actions: html`<button type="button" class="btn btn-secondary" data-act="clear">Clear all filters</button>` })}</li>`);
      const pr = $("[data-practise]");
      pr.hidden = !list.length;
      if (list.length) pr.setAttribute("href", "#/interview/" + encodeURIComponent(list[0].id) + query);
      const more = $("[data-act=more]");
      more.hidden = list.length <= shown;
      more.textContent = `Show ${Math.min(PAGE, list.length - shown)} more (${list.length - shown} left)`;
      const hash = "#/interview" + query;
      if (location.hash !== hash) { try { history.replaceState(history.state, "", hash); } catch (e) { /* ignore */ } }
    }
    const search = U.debounce(() => { f.q = $("#iq-q").value; paint(); }, 120);
    U.on(root, "input", "#iq-q", search, { signal: ctx.signal });
    U.on(root, "submit", "[data-form=iq]", e => { e.preventDefault(); search.flush(); }, { signal: ctx.signal });
    U.on(root, "change", "#iq-module", (e, el) => { f.module = el.value; paint(); }, { signal: ctx.signal });
    U.on(root, "click", "[data-facet]", (e, b) => {
      const set = f[b.dataset.facet], v = b.dataset.value;
      if (set.has(v)) set.delete(v); else set.add(v);
      paint();
      const again = root.querySelector(`[data-facet="${b.dataset.facet}"][data-value="${CSS.escape(v)}"]`); if (again) again.focus();
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act=clear]", () => {
      f.q = ""; f.module = ""; for (const k of FACETS) f[k].clear();
      $("#iq-q").value = ""; $("#iq-module").value = "";
      paint(); $("#iq-q").focus(); ui.announce("All filters cleared.");
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act=more]", () => { const before = shown; shown += PAGE; paint(true); const n = root.querySelectorAll("[data-list] .iq-title")[before]; if (n) n.focus(); }, { signal: ctx.signal });
    const syncRev = () => {
      const b = root.querySelector("[data-act=revision]"), on = !!DSA.store.data.settings.revision;
      if (b && b.getAttribute("aria-pressed") !== String(on)) { b.setAttribute("aria-pressed", String(on)); b.innerHTML = String(html`${ui.icon("bolt")}${on ? "Answers only: on" : "Answers only"}`); }
      return on;
    };
    U.on(root, "click", "[data-act=revision]", () => {
      DSA.shell.toggleRevision();
      const on = syncRev();
      ui.announce(on ? "Revision mode on: answers are shown under each question." : "Revision mode off.");
    }, { signal: ctx.signal });
    const off = DSA.store.on("change", syncRev);          // the ⚡ button in the top bar toggles the same mode
    paint();
    return off;
  }

  // ------------------------------------------------------------ #/interview/<id>
  function questionPage(root, id, ctx) {
    const q = IV.question(id);
    if (!q) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "Not found" }], title: "Question not found", lead: html`There is no interview question <code>${id}</code> in this build.` })}
        ${ui.empty({ icon: "interview", level: 2, title: "Pick one from the bank", actions: html`<a class="btn btn-primary" href="#/interview">${ui.icon("interview")}Question bank</a>` })}`);
      return;
    }
    const f = readFilters(ctx.params);
    const query = toQuery(f);
    const list = IV.questions().filter(matcher(f));
    const at = list.findIndex(x => x.id === q.id);
    const prev = at > 0 ? list[at - 1] : null, next = at >= 0 && at < list.length - 1 ? list[at + 1] : null;
    const rel = related(q);
    const lv = IV.levelOf(q), fr = IV.freqOf(q);
    const fus = IV.arr(q.followups).filter(x => x && x.q).slice(0, 2);
    const log = logOf(q.id);
    const answer = q.answer ? IV.rich(q.answer) : html`<p class="muted">The model answer is not written yet.</p>`;
    const why = q.why ? IV.rich(q.why) : html`<p class="muted">Not written yet.</p>`;
    const follow = (x, i, open) => html`<details class="disclosure iq-follow" data-testid="iq-followup-${i}"${open ? raw(" open") : ""}><summary>${ui.icon("chevron")}<span><b>Follow-up ${i + 1}:</b> ${IV.rich(x.q)}</span></summary><div class="iq-follow-a">${IV.rich(x.a)}</div></details>`;
    root.innerHTML = String(html`<div class="iq-page" data-testid="question-page" data-question="${q.id}">
      ${ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" + query }, { label: "Question" }], eyebrow: [IV.categoryLabel(q.category), lv ? levelLabel(lv) : null, fr ? freqLabel(fr) : null].filter(Boolean).join(" · "), title: IV.plain(q.q) })}
      <div class="iq-meta cluster">${rel ? html`<a class="btn btn-secondary btn-sm" href="${rel.href}" data-testid="iq-lesson">${ui.icon("learn")}${rel.label}</a>` : ""}${practisedBadge(q.id)}</div>
      ${list.length > 1 && at >= 0 ? html`<nav class="iq-nav split no-print" aria-label="Questions in your filter"><span class="small muted">Question ${at + 1} of ${list.length}${query ? " in your filter" : ""}</span><span class="btn-row">${prev ? html`<a class="btn btn-ghost btn-sm" href="#/interview/${encodeURIComponent(prev.id)}${query}" data-testid="iq-prev">${ui.icon("arrow-left")}Previous</a>` : ""}${next ? html`<a class="btn btn-ghost btn-sm" href="#/interview/${encodeURIComponent(next.id)}${query}" data-testid="iq-next">Next${ui.icon("arrow-right")}</a>` : ""}</span></nav>` : ""}
      <div class="iq-practise rev-hide" data-testid="iq-practise-mode">
        <section class="iq-step card" aria-labelledby="iq-h-say"><h2 id="iq-h-say" class="iq-h">${ui.icon("interview")}1. Answer aloud</h2>
          <p>Say your answer as you would to an interviewer: the claim first, then the reason, then an example. Aim to finish within two minutes.</p>${timerHTML("q-" + q.id)}</section>
        <section class="iq-step card" aria-labelledby="iq-h-check"><h2 id="iq-h-check" class="iq-h">${ui.icon("eye")}2. Compare</h2>
          <details class="disclosure iq-reveal" data-testid="iq-answer"><summary>${ui.icon("chevron")}Show the model answer</summary><div class="prose">${answer}</div></details>
          <details class="disclosure iq-reveal" data-testid="iq-why"><summary>${ui.icon("chevron")}Why it works</summary><div class="prose">${why}</div></details>
          ${fus.length ? html`<h3 class="iq-h3">Two likely follow-ups</h3><p class="small muted">Answer each aloud before you open it.</p>${fus.map((x, i) => follow(x, i))}` : ""}</section>
        <section class="iq-step card" aria-labelledby="iq-h-rate"><h2 id="iq-h-rate" class="iq-h">${ui.icon("check-circle")}3. Rate yourself</h2>
          <form class="iq-rate" data-form="rate" novalidate>${ui.segmented({ name: "iq-rate", legend: "How close was your answer to the model answer?", options: RATINGS.map(([value, label]) => ({ value, label })), value: "" })}</form>
          <div class="iq-rate-out" data-rate-out aria-live="polite">${log && log.given ? rateNote(q, log.given) : ""}</div></section>
      </div>
      <section class="iq-revision rev-only card" aria-labelledby="iq-h-rev" data-testid="iq-revision-view"><h2 id="iq-h-rev" class="iq-h">${ui.icon("bolt")}The answer</h2><div class="prose">${answer}</div>
        <h3 class="iq-h3">Why it works</h3><div class="prose">${why}</div>${fus.length ? html`<h3 class="iq-h3">Follow-ups</h3>${fus.map((x, i) => follow(x, i, true))}` : ""}</section>
      ${next ? html`<p class="btn-row mt-4 no-print"><a class="btn btn-primary" href="#/interview/${encodeURIComponent(next.id)}${query}">${ui.icon("arrow-right")}Practise the next question</a><a class="btn btn-ghost" href="#/interview${query}">Back to the bank</a></p>` : html`<p class="btn-row mt-4 no-print"><a class="btn btn-secondary" href="#/interview${query}">${ui.icon("arrow-left")}Back to the bank</a></p>`}
    </div>`);
    // rating radios: an unchecked group, so the first choice is deliberate
    for (const r of root.querySelectorAll('input[name="iq-rate"]')) { r.dataset.testid = "iq-rate-" + r.value; if (log && log.given === r.value) r.checked = true; }
    U.on(root, "change", 'input[name="iq-rate"]', (e, r) => {
      const v = r.value, today = U.todayISO();
      DSA.store.update(d => {
        const w = (d.widgetLog = d.widgetLog || {});
        const cur = Object.assign({ right: 0, wrong: 0 }, w[logKey(q.id)]);
        if (v === "yes") cur.right++; else cur.wrong++;
        cur.last = today; cur.given = v; cur.ok = v === "yes";
        w[logKey(q.id)] = cur;
      }, { reason: "interview-rate" });
      root.querySelector("[data-rate-out]").innerHTML = String(rateNote(q, v));
      ui.announce(`Rated: ${rateLabel(v)}.`);
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act=card]", (e, b) => {
      const made = makeCard(q);
      b.replaceWith(U.frag(html`<span data-testid="iq-card-made">${ui.badge(made.existed ? "Already in your review deck" : "Added to your review deck", "ok", { icon: "check" })}</span>`));
      ui.toast(made.existed ? "This question is already a review card." : "Review card made: it is due tomorrow.", "ok", { action: { label: "Open review", onClick: () => DSA.router.go("#/review") } });
    }, { signal: ctx.signal });
    const stopTimers = bindTimers(root, ctx.signal);
    ctx.title(IV.plain(q.q).slice(0, 70));
    return stopTimers;
  }
  const cardFront = q => IV.plain(q.q).slice(0, 400);
  const hasCard = q => (DSA.store.data.userCards || []).some(c => c && c.front === cardFront(q));
  function rateNote(q, v) {
    const msg = v === "yes" ? "Good. It comes back as you work through the bank; nothing else to do." : v === "partly" ? "Note the point you missed. A review card brings this question back tomorrow." : "Read the model answer once more and say it aloud. A review card brings it back tomorrow.";
    return html`<p class="small mb-2">${msg}</p>${hasCard(q) ? html`<span data-testid="iq-card-made">${ui.badge("In your review deck", "ok", { icon: "check" })}</span>` : html`<button type="button" class="btn ${v === "yes" ? "btn-ghost" : "btn-secondary"} btn-sm" data-act="card" data-testid="iq-card">${ui.icon("plus")}Make a review card</button>`}`;
  }
  function makeCard(q) {
    const plain = IV.plain(q.answer || "");
    const back = plain.length > 600 ? plain.slice(0, 597).replace(/\s+\S*$/, "") + "…" : plain || "See the question in the interview bank.";
    const source = q.lesson && DSA.course.lesson(q.lesson) ? q.lesson : q.module && DSA.course.module(q.module) ? q.module : null;
    const card = { front: cardFront(q), back, source };
    if (DSA.learn && DSA.learn.makeCardOnce) return DSA.learn.makeCardOnce(card);
    const hit = (DSA.store.data.userCards || []).find(c => c && c.front === card.front);
    return hit ? { id: hit.id, existed: true } : { id: DSA.sched.makeCard(card), existed: false };
  }

  // ------------------------------------------------------------ #/interview?view=star
  function starView(root, ctx) {
    const prompts = IV.star();
    const projects = IV.arr(DSA.C && DSA.C.projects);
    const pTitle = id => { const p = projects.find(x => x && x.id === id); return p ? p.title : id ? `Project ${id}` : "Any project"; };
    const head = ui.pageHead({ eyebrow: "Interview preparation", title: "Behavioural questions (STAR)", lead: "Stories in four parts: the situation, your task, the action you took and the result, with a number. Each prompt is tied to a portfolio project, so every story is about work you can show." });
    if (!prompts.length) {
      root.innerHTML = String(html`${head}${IV.subnav("star")}<div class="iq-star" data-testid="star-page">${ui.empty({ icon: "user", level: 2, title: "The STAR prompts are not in this build yet", msg: "Meanwhile, tell the story of one project in two minutes: the situation, your task, what you did and the result with a number.", actions: html`<a class="btn btn-secondary" href="#/projects">${ui.icon("projects")}Projects</a>` })}</div>`);
      return;
    }
    const groups = U.groupBy(prompts, s => s.project || "");
    const d = DSA.store.data;
    const story = s => (((d.projects || {})[s.project || "general"] || {}).star || {})[s.id] || "";
    root.innerHTML = String(html`${head}${IV.subnav("star")}<div class="iq-star" data-testid="star-page">
      ${Object.entries(groups).map(([pid, list]) => html`<section class="section" aria-labelledby="st-h-${U.slug(pid || "general")}">
        <div class="section-title"><h2 id="st-h-${U.slug(pid || "general")}">${pTitle(pid)}</h2>${pid && projects.some(x => x && x.id === pid) ? html`<a class="small" href="#/projects/${encodeURIComponent(pid)}">Open the project</a>` : ""}</div>
        <ol class="list-plain iq-star-list" role="list">${list.map(s => html`<li class="card iq-star-item" data-testid="star-${s.id}">
          <p class="iq-star-prompt">${IV.rich(s.prompt)}</p>
          ${IV.arr(s.hints).length ? html`<details class="disclosure"><summary>${ui.icon("chevron")}Hints for this story</summary><ul>${s.hints.map(h => html`<li>${IV.rich(h)}</li>`)}</ul></details>` : ""}
          ${timerHTML("s-" + s.id, "star-timer-" + s.id)}
          ${ui.field({ id: "st-" + s.id, type: "textarea", rows: 4, label: "Your story: situation, task, action, result", hint: "Saved as you type, with the project.", value: story(s), attrs: { "data-star": s.id, "data-project": s.project || "general", "data-testid": "star-story-" + s.id, maxlength: 3000 } })}
          <p class="small muted mb-0" data-star-status="${s.id}" aria-live="polite"></p></li>`)}</ol></section>`)}
    </div>`);
    const save = U.debounce((sid, pid, text) => {
      DSA.store.update(dd => {
        const p = (dd.projects[pid] = Object.assign({ done: {} }, dd.projects[pid]));
        p.star = Object.assign({}, p.star);
        if (text.trim()) p.star[sid] = text.slice(0, 3000); else delete p.star[sid];
        p.at = new Date().toISOString();
      }, { reason: "star" });
      const st = root.querySelector(`[data-star-status="${CSS.escape(sid)}"]`); if (st) st.textContent = text.trim() ? "Saved." : "Cleared.";
    }, 500);
    U.on(root, "input", "[data-star]", (e, ta) => save(ta.dataset.star, ta.dataset.project, ta.value), { signal: ctx.signal });
    const stop = bindTimers(root, ctx.signal);
    return () => { save.flush(); stop(); };
  }

  function render(root, args, ctx) {
    if (args[0]) return questionPage(root, args[0], ctx);
    if (ctx.params.view === "star") return starView(root, ctx);
    return bank(root, ctx);
  }
  IV.bindTimers = bindTimers;
  IV.timerHTML = timerHTML;
  DSA.router.register("interview", render, { title: (args, ctx) => (args[0] ? "Interview question" : ctx && ctx.params && ctx.params.view === "star" ? "Behavioural questions" : "Interview questions"), nav: "interview" });
})();
