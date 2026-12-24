/* lesson.js · the lesson page, #/learn/<mid>/<lid> (learn.js routes here), in the B4 anatomy
 * with the A6 points of a pattern lesson:
 *   header (number, title, minutes, label, prerequisites, Mark complete) · In simple words ·
 *   analogy and its limit · How it works (diagrams) · Worked example · Try it ·
 *   [pattern lessons: recognition cues · idea and invariant · why it is correct · what it costs ·
 *   Java template · prediction-first trace · trace table · completion task · problem ladder ·
 *   common bugs · what-if · look-alike] · Common mistakes · In production · Go deeper ·
 *   Say this in the interview · Quick recall · three quick questions · references · notes.
 * Mark complete sets state.lessons[lid].done/doneAt and adds the recall cards to the deck
 * (DSA.sched.addCards(DSA.sched.lessonCardIds(lid))). "On this page" lists the sections from
 * 1280 px. Revision mode (body.revision) keeps only the interview answer, the traps (mistakes
 * and bugs), key tables, the quick recall and the module cheat sheet. Anchors: #/learn/m05/m05-l4#trace
 * or ?at=trace scroll to a section (ids: simple, analogy, how, example, try, cues, idea, correct,
 * cost, template, trace, trace-table, completion, ladder, bugs, whatif, contrast, mistakes,
 * production, deeper, interview, recall, quick, refs, notes). Missing parts degrade to a note. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});

  function completeHTML(lid, where) {
    const st = L.lessonStatus(lid);
    const tid = where === "bottom" ? "lesson-complete-bottom" : "lesson-complete";
    if (st.key === "done") return html`<p class="ln-done-line">${ui.icon("check-circle")}<span><b>Complete</b>${st.at ? ` since ${U.fmtDate(st.at, { noWeekday: true })}` : ""}.</span><button type="button" class="btn btn-ghost btn-sm" data-act="uncomplete" data-testid="${where === "bottom" ? "lesson-uncomplete-bottom" : "lesson-uncomplete"}">Mark as not complete</button></p>`;
    return html`<button type="button" class="btn btn-primary" data-act="complete" data-testid="${tid}">${ui.icon("check")}<span>Mark complete</span></button>${st.key === "tested" ? html`<span class="small muted">You tested out of this module; completing the lesson adds its cards.</span>` : ""}`;
  }

  function headerHTML(lesson, m) {
    const c = lesson.content || {};
    const st = L.lessonStatus(lesson.id);
    const prereqs = (c.prereqs || []).map(id => {
      const p = DSA.course.lesson(id);
      if (!p) return html`<li><code>${id}</code></li>`;
      const ps = L.lessonStatus(id);
      return html`<li><a href="${DSA.course.link(id)}">Lesson ${p.num} ${p.title}</a>${ps.key === "done" || ps.key === "tested" ? html` <span class="ln-pre-ok">${ui.icon("check", { label: ps.key === "done" ? "complete" : "tested out" })}</span>` : ""}</li>`;
    });
    return html`<div class="ln-meta cluster" data-testid="lesson-meta">
        ${c.minutes ? ui.badge(`${c.minutes} min`, "neutral", { icon: "clock" }) : ""}
        ${L.labelBadge(c.label || m.label)}
        ${lesson.pattern ? ui.chip(DSA.course.patternName(lesson.pattern), { href: "#/atlas/" + lesson.pattern, icon: "atlas" }) : ""}
        <span data-lesson-status>${L.statusBadge(st)}</span>
      </div>
      ${prereqs.length ? html`<div class="ln-prereqs"><p class="ln-prereqs-title">Before this lesson</p><ul class="ln-prereq-list">${prereqs}</ul></div>` : ""}
      <div class="ln-complete" data-complete="top">${completeHTML(lesson.id, "top")}</div>`;
  }

  function notFound(root, args) {
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Learn", href: "#/learn" }, { label: "Not found" }], title: "Lesson not found", lead: html`There is no lesson <code>${args.join("/")}</code> in this course.` })}
      ${ui.empty({ icon: "learn", level: 2, title: "Pick a lesson from the modules", actions: html`<a class="btn btn-primary" href="#/learn">All modules</a>` })}`);
  }

  /** A lesson whose page is not written yet: the outline entry, its first problem, Mark complete and notes. */
  function outlineOnly(root, lesson, m, ctx) {
    const signal = ctx.signal;
    root.innerHTML = String(html`<div class="ln" data-testid="lesson-page" data-lesson="${lesson.id}">
      ${ui.pageHead({ crumbs: [{ label: "Learn", href: "#/learn" }, { label: `M${m.num} ${m.title}`, href: "#/learn/" + m.id }, { label: `Lesson ${lesson.num}` }], eyebrow: `Lesson ${lesson.num} · Module ${m.num}`, title: lesson.title })}
      ${headerHTML(lesson, m)}
      ${ui.callout("info", html`<p>This lesson's page is not in this build yet. It covers:</p><p class="mb-0">${lesson.brief || ""}</p>`, { title: "What this lesson covers" })}
      ${lesson.first ? html`<p class="ln-first">${ui.icon("play")}<span>Its first problem: <a href="#/problem/${lesson.first}/${L.firstMode(lesson.module)}/${lesson.id}">${DSA.course.label(lesson.first)}</a></span></p>` : ""}
      ${L.sec("notes", "Your notes", L.notesHTML(lesson.id, { label: "Your notes on this lesson" }))}
    </div>`);
    bindComplete(root, lesson, signal, () => {});
    L.bindNotes(root, lesson.id, signal);
    ctx.title(`${lesson.num} ${lesson.title}`);
  }

  function bindComplete(root, lesson, signal, onChange) {
    const lid = lesson.id;
    const paint = () => {
      for (const box of root.querySelectorAll("[data-complete]")) box.innerHTML = String(completeHTML(lid, box.dataset.complete));
      const sb = root.querySelector("[data-lesson-status]");
      if (sb) sb.innerHTML = String(L.statusBadge(L.lessonStatus(lid)));
      const cs = root.querySelector("[data-cards-status]");
      if (cs && L.parts) cs.innerHTML = String(L.parts.cardsStatusHTML(lid));
      onChange();
    };
    U.on(root, "click", "[data-act=complete]", (e, b) => {
      const where = b.closest("[data-complete]").dataset.complete;
      L.updateLesson(lid, r => { r.done = true; r.doneAt = U.todayISO(); }, "lesson-complete");
      const added = DSA.sched.addCards(DSA.sched.lessonCardIds(lid));
      paint();
      const m = DSA.course.module(lesson.module);
      const allDone = m && (m.lessons || []).every(l => L.lessonFinished(l.id));
      ui.toast(html`Lesson ${lesson.num} is complete.${added.length ? html` ${added.length === 1 ? "One card joined" : `${added.length} cards joined`} your review deck; the first review is tomorrow.` : ""}${allDone ? html` Every lesson in M${m.num} is done.` : ""}`, "ok");
      if (allDone) { const r = root.querySelector(".ln"); if (r && !U.reducedMotion()) { r.classList.add("ln-celebrate"); setTimeout(() => r.classList.remove("ln-celebrate"), 1200); } }
      const again = root.querySelector(`[data-complete="${where}"] [data-act=uncomplete]`);
      if (again) again.focus();
    }, { signal });
    U.on(root, "click", "[data-act=uncomplete]", (e, b) => {
      const where = b.closest("[data-complete]").dataset.complete;
      L.updateLesson(lid, r => { r.done = false; delete r.doneAt; }, "lesson-complete");
      paint();
      ui.toast("Marked as not complete. Its cards stay in your review deck.", "info");
      const again = root.querySelector(`[data-complete="${where}"] [data-act=complete]`);
      if (again) again.focus();
    }, { signal });
  }

  function render(root, args, ctx) {
    const [mid, rawLid] = args;
    const [lid, hashAnchor] = String(rawLid || "").split("#");
    const lesson = DSA.course.lesson(lid);
    if (!lesson) { notFound(root, args); return; }
    if (lesson.module !== mid) { DSA.router.go(DSA.course.link(lid) + (hashAnchor ? "#" + hashAnchor : ""), { replace: true }); return; }
    const m = DSA.course.module(lesson.module);
    const c = lesson.content;
    if (!c) return outlineOnly(root, lesson, m, ctx);
    const P = L.parts;
    const pattern = !!c.isPattern;
    const items = [];
    const sections = [];
    const add = (id, label, body, o = {}) => { items.push({ id, label: o.toc || label, rev: !!o.rev }); sections.push(L.sec(id, label, body, { cls: (o.rev ? "" : "rev-hide") + (o.cls ? " " + o.cls : ""), icon: o.icon })); };
    add("simple", "In simple words", P.simple(c));
    add("analogy", "An analogy, and where it stops", P.analogy(c), { toc: "Analogy" });
    add("how", "How it works", P.how(c));
    add("example", "Worked example", P.example(c, lesson));
    add("try", "Try it", html`${L.tryHTML(lid, c.tryIt)}${!pattern && lesson.first ? html`<p class="ln-first">${ui.icon("play")}<span>Then the lesson's first problem, ${L.firstMode(lesson.module) === "warmup" ? "as a warm-up" : "guided"}: <a href="#/problem/${lesson.first}/${L.firstMode(lesson.module)}/${lesson.id}">${DSA.course.label(lesson.first)}</a></span></p>` : ""}`);
    const tables = L.keyTables(c);
    if (pattern || c.cues) add("cues", "Recognition cues", P.cues(c), { rev: true });
    if (tables.length) { items.push({ id: "key-tables", label: "Key tables", rev: true, revOnly: true }); sections.push(html`<section class="ln-sec rev-only" id="key-tables" aria-labelledby="key-tables-h"><h2 id="key-tables-h" class="ln-h2" tabindex="-1">Key tables</h2>${tables.map(t => html`<div class="prose prose-wide">${raw(t)}</div>`)}</section>`); }
    if (pattern || c.idea || c.invariant) add("idea", "The idea and the invariant", P.idea(c), { toc: "Idea and invariant" });
    if (pattern || c.correctness) add("correct", "Why it is correct", P.correct(c));
    if (pattern || c.cost) add("cost", "What it costs", P.cost(c));
    if (pattern || c.template) add("template", "The Java template", P.template(c, lesson), { toc: "Java template" });
    if (c.trace) {
      add("trace", "Trace it: predict each step", L.traceHTML(lesson), { toc: "Trace" });
      if (c.trace.second) add("trace-table", "Trace a second input by hand", L.traceTableHTML(lesson), { toc: "Trace table" });
    } else if (pattern) add("trace", "Trace it: predict each step", html`<p class="muted">The trace for this lesson is not written yet.</p>`, { toc: "Trace" });
    if (pattern || c.completion) add("completion", "Completion task", P.completion(c, lesson));
    if (pattern || c.ladder) add("ladder", "Problem ladder", P.ladder(c, lesson));
    if (pattern || c.bugs) add("bugs", "Common bugs and their separating tests", P.bugs(c), { rev: true, toc: "Common bugs" });
    if (pattern || c.whatIf) add("whatif", "What if…", P.whatIf(c), { toc: "What if" });
    if (pattern || c.contrast) add("contrast", "The look-alike", P.contrast(c), { toc: "Look-alike" });
    add("mistakes", "Common mistakes", P.mistakes(c), { rev: true });
    add("production", "In production", P.production(c));
    add("deeper", "Go deeper", P.deeper(c));
    add("interview", "Say this in the interview", P.interview(c, lesson), { rev: true, toc: "Interview answer" });
    add("recall", "Quick recall", P.recall(c, lesson), { rev: true });
    const quickQs = (Array.isArray(c.quick) ? c.quick : []).map((q, index) => (DSA.quiz.validQuestion(q) ? Object.assign({}, q, { src: { lesson: lid, module: lesson.module, index } }) : null)).filter(Boolean);
    const quick = quickQs.length;
    add("quick", "Three quick questions", quick ? html`<div data-quick-mount data-testid="quick"></div><p class="small mt-3 mb-0"><a href="#/quiz/${lid}.quick">Open them as a quiz on their own page</a></p>` : html`<p class="muted">The quick questions are not written yet.</p>`, { toc: "Quick questions" });
    add("refs", "Official references", P.refs(c), { toc: "References" });
    add("notes", "Your notes", html`${L.notesHTML(lid, { label: "Your notes on this lesson" })}<div class="ln-finish"><p class="ln-finish-title">Finished the lesson?</p><div class="ln-complete" data-complete="bottom">${completeHTML(lid, "bottom")}</div></div>`);
    const mc = DSA.course.moduleContent(lesson.module);
    if (mc && mc.cheatsheet) { items.push({ id: "cheatsheet", label: "Cheat sheet", rev: true, revOnly: true }); sections.push(html`<section class="ln-sec rev-only" id="cheatsheet" aria-labelledby="cheatsheet-h"><h2 id="cheatsheet-h" class="ln-h2" tabindex="-1">M${m.num} cheat sheet</h2><div class="prose prose-wide">${raw(mc.cheatsheet)}</div><p class="small"><a href="#/reference/${m.id}">Open the printable cheat sheet</a></p></section>`); }

    root.innerHTML = String(html`<div class="ln${pattern ? " ln-pattern" : ""}" data-testid="lesson-page" data-lesson="${lid}">
      ${ui.pageHead({ crumbs: [{ label: "Learn", href: "#/learn" }, { label: `M${m.num} ${m.title}`, href: "#/learn/" + m.id }, { label: `Lesson ${lesson.num}` }], eyebrow: `Lesson ${lesson.num} · Module ${m.num}${pattern ? " · Pattern lesson" : ""}`, title: lesson.title })}
      ${headerHTML(lesson, m)}
      <p class="ln-rev-note rev-only" data-testid="revision-view">${ui.icon("bolt")}<span>Revision mode: only the interview answer, the traps, the key tables, the quick recall and the cheat sheet are shown. Turn it off with ⚡ for the whole lesson.</span></p>
      ${sections}
    </div>`);

    // ---------- behaviour
    const signal = ctx.signal;
    const cleanups = [];
    bindComplete(root, lesson, signal, () => {});
    L.bindTry(root, lid, c.tryIt || [], signal);
    if (c.trace) cleanups.push(L.bindTrace(root, lesson, signal));
    cleanups.push(P.bind(root, lesson, signal));
    L.bindNotes(root, lid, signal);
    let quickHandle = null;
    const quickEl = root.querySelector("[data-quick-mount]");
    if (quickEl) {
      const qs = quickQs;
      const mountQuick = fresh => {
        if (quickHandle) quickHandle.destroy();
        const saved = L.lessonState(lid).quick || {};
        const complete = qs.every((q, i) => saved[i] && saved[i].a !== undefined);
        quickHandle = DSA.quiz.mount(quickEl, {
          id: lid + ".quick", questions: qs, inline: true, headingLevel: 3, source: lid, label: "Three quick questions",
          restore: !fresh && complete ? { answers: Object.fromEntries(qs.map((q, i) => [i, saved[i].a])) } : null,
          submitLabel: "Check my answers", restartLabel: "Answer them again",
          onRestart: () => { mountQuick(true); const f = quickEl.querySelector("input, select, button"); if (f) f.focus(); },
          onSubmit: res => {
            L.updateLesson(lid, r => { r.quick = {}; for (const [i, a] of Object.entries(res.answers)) r.quick[i] = { a, ok: DSA.quiz.check(qs[i], a).ok }; }, "lesson-quick");
          }
        });
        ui.enhance(quickEl);
      };
      mountQuick(false);
      cleanups.push(() => quickHandle && quickHandle.destroy());
    }

    // ---------- On this page (revision mode shows a shorter list)
    const tocFor = rev => items.filter(it => (rev ? it.rev : !it.revOnly)).map(it => ({ id: it.id, label: it.label }));
    let rev = document.body.classList.contains("revision");
    DSA.shell.setToc(tocFor(rev), { title: "On this page" });
    const off = DSA.store.on("change", () => {
      const now = !!DSA.store.data.settings.revision;
      if (now !== rev) { rev = now; DSA.shell.setToc(tocFor(rev), { title: "On this page" }); }
    });
    cleanups.push(off);

    // ---------- anchors: the router focuses #/learn/m05/m05-l4#trace itself; ?at=trace does the same here
    L.focusPart(hashAnchor || ctx.params.at, signal);
    ctx.title(`${lesson.num} ${lesson.title}`);
    return () => { for (const f of cleanups) { try { if (typeof f === "function") f(); } catch (e) { console.error("DSA: lesson cleanup failed", e); } } };
  }

  L.renderLesson = render;
})();
