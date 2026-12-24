/* practice.js · the Practice hub and its drills.
 *   #/practice                 module quizzes and the weekly mixed quiz, flashcard review, the
 *                              statement-to-pattern drill, drills by defect category, labs by
 *                              module, and links into the problem bank
 *   #/practice/defect/<id>     one defect category: its tracing drills and find-the-bug items
 *   #/practice/trace/<id>      a tracing drill (COURSE.drills.tracing): predict the output, then
 *                              the real output and the explanation
 *   #/practice/bug/<id>        a find-the-bug item: COURSE.drills.findBug, or a verified wrong
 *                              version of a core problem (<pid>-<wrongId>, e.g. P0560-w1). The
 *                              buggy code and its separating test; the learner names the wrong
 *                              line and says why, then sees the changed lines and the reason.
 * Results go to state.widgetLog["trace-drill/<id>"] and ["find-bug/<id>"] as
 * { right, wrong, last, ok } (ok: the latest result). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});

  // ------------------------------------------------------------ catalogues
  const drills = () => (DSA.C.drills && typeof DSA.C.drills === "object" ? DSA.C.drills : {});
  const modIndex = () => new Map(DSA.course.modules().map((m, i) => [m.id, i]));
  /** Tracing drills: [{ id, defect, module, title, file, question, output, explain }]. */
  L.tracingDrills = () => (Array.isArray(drills().tracing) ? drills().tracing : []).filter(t => t && t.id);
  /**
   * Find-the-bug items: COURSE.drills.findBug plus every verified wrong version of a core problem
   * ({ id: "P0560-w1", kind: "wrong", pid, w, p }), in module order.
   */
  L.bugItems = function () {
    const out = [];
    for (const f of Array.isArray(drills().findBug) ? drills().findBug : []) if (f && f.id && f.code) out.push({ id: f.id, kind: "drill", defect: f.defect || "other", module: f.module || null, title: f.title || "Find the bug", item: f });
    const mi = modIndex();
    const probs = Object.entries(DSA.C.problems || {}).sort((a, b) => ((mi.get(a[1].module) ?? 99) - (mi.get(b[1].module) ?? 99)) || (a[0] < b[0] ? -1 : 1));
    for (const [pid, p] of probs) (p.wrong || []).forEach((w, k) => {
      if (!w || !w.verified || !w.code || !p.code) return;
      out.push({ id: `${pid}-${w.id}`, kind: "wrong", defect: w.defect || "other", module: p.module || null, title: `${p.source} · ${p.title}`, sub: `bug ${k + 1}`, pid, w, p });
    });
    return out;
  };
  const logKey = (kind, id) => `${kind}/${id}`;
  const logOf = (kind, id) => (DSA.store.data.widgetLog || {})[logKey(kind, id)] || null;
  function logResult(kind, id, ok) {
    DSA.store.update(d => {
      const k = logKey(kind, id);
      const r = (d.widgetLog[k] = Object.assign({ right: 0, wrong: 0 }, d.widgetLog[k]));
      if (ok) r.right = (r.right | 0) + 1; else r.wrong = (r.wrong | 0) + 1;
      r.ok = !!ok; r.last = U.todayISO();
    }, { reason: "drill" });
  }
  L.drillLog = logOf;
  const resultBadge = r => (!r ? ui.badge("New", "neutral") : r.ok ? ui.badge("Got it", "ok", { icon: "check" }) : ui.badge("Missed", "warn", { icon: "x" }));

  // ------------------------------------------------------------ the hub
  function hub(root, ctx) {
    const n = L.weekNo();
    const due = DSA.sched ? DSA.sched.due().length : 0;
    const weekly = DSA.quiz.resolve("weekly-" + n);
    const mods = DSA.course.modules();
    const quizMods = mods.filter(m => { const mc = DSA.course.moduleContent(m.id); return mc && (mc.quiz || []).length; });
    const labMods = mods.filter(m => { const mc = DSA.course.moduleContent(m.id); return mc && mc.lab; });
    const cards = DSA.drill ? DSA.drill.cards() : [];
    const weeklySet = DSA.drill ? DSA.drill.resolve("weekly-" + n) : null;
    const tracing = L.tracingDrills(), bugs = L.bugItems();
    const defects = L.defects();
    const wq = DSA.quiz.lastAttempt("weekly-" + n);
    const covered = L.covered();
    const toc = [["review", "Flashcard review"], ["quizzes", "Quizzes"], ["drill", "Statement-to-pattern drill"], ["defects", "Drills by defect category"], ["labs", "Labs"], ["bank", "Problem bank"]];
    root.innerHTML = String(html`<div class="pr-hub" data-testid="practice-hub">
      ${ui.pageHead({ title: "Practice", lead: "Retrieval, spacing and mixing: recall before you reread, review on a schedule, and practise choosing the technique as well as applying it." })}
      <div class="stats">${ui.stat({ label: "Cards due", icon: "bolt", value: due, sub: html`<a href="#/review">Review now</a>` })}${ui.stat({ label: `Week ${n} mixed quiz`, icon: "help", value: wq ? `${wq.last.score}/${wq.last.total}` : weekly && weekly.questions.length ? weekly.questions.length : "None", unit: !wq && weekly && weekly.questions.length ? "questions" : "", sub: weekly && weekly.questions.length ? html`<a href="#/quiz/weekly-${n}">${wq ? "Take it again" : "Take it"}</a>` : "No covered module has a quiz yet" })}${ui.stat({ label: "Find-the-bug items", icon: "bug", value: bugs.length, sub: `${tracing.length} tracing drills` })}</div>

      ${L.sec("review", "Flashcard review", html`<div class="grid grid-2">${ui.card({ level: 3, icon: "bolt", title: due ? `${U.plural(due, "card")} due` : "Nothing due today", href: "#/review", body: "Lesson cards, insight cards, your own cards and the cards made from missed predictions and wrong quiz answers.", attrs: { "data-testid": "hub-review" } })}${ui.card({ level: 3, icon: "plus", title: "Make your own card", href: "#/review", body: "Add a card for anything you keep forgetting, at the bottom of the review page." })}</div>`)}

      ${L.sec("quizzes", "Quizzes", html`${weekly && weekly.questions.length ? ui.card({ level: 3, tone: "accent", icon: "calendar", eyebrow: "This week", title: `Weekly mixed quiz, week ${n}`, href: "#/quiz/weekly-" + n, body: html`${weekly.questions.length} questions interleaved from ${U.plural(weekly.modules.length, "covered module")}; the module of each question stays hidden until you check.${wq ? html` Last score: <b>${wq.last.score}/${wq.last.total}</b>.` : ""}`, attrs: { "data-testid": "hub-weekly-quiz" } }) : ui.callout("info", html`<p class="mb-0">The weekly mixed quiz draws on the quizzes of the modules you have covered${covered.modules.size ? ", and none of them has a quiz in this build yet" : ". Complete a lesson to start"}.</p>`, { title: `Weekly mixed quiz, week ${n}` })}
        <h3 class="pr-h3">Module quizzes</h3>
        ${quizMods.length ? html`<ul class="list-rows pr-rows">${quizMods.map(m => { const t = DSA.quiz.lastAttempt(m.id); return html`<li><a class="grow" href="#/quiz/${m.id}"><b>M${m.num}</b> ${m.title}</a><span class="small muted">${U.plural(DSA.course.moduleContent(m.id).quiz.length, "question")}</span>${t ? ui.badge(`${t.last.score}/${t.last.total}`, t.last.score === t.last.total ? "ok" : "neutral") : ui.badge("Not taken", "neutral")}</li>`; })}</ul>` : html`<p class="muted">No module quizzes in this build yet. Each module ends with one.</p>`}
        <p class="small"><a href="#/quiz">All quizzes</a> · each lesson's three quick questions are on the lesson page.</p>`)}

      ${L.sec("drill", "Statement-to-pattern drill", html`<p>Timed cards with a statement fragment and its constraints: name the pattern and the target complexity, then see the cue that should have triggered it. Every weekly session starts with eight of them.</p>
        ${cards.length ? html`<p class="btn-row">${weeklySet && weeklySet.cards.length ? html`<a class="btn btn-primary" href="#/drill/weekly-${n}" data-testid="hub-drill-weekly">${ui.icon("timer")}Week ${n} set (${weeklySet.cards.length} cards)</a>` : ""}<a class="btn btn-secondary" href="#/drill/mixed">${ui.icon("refresh")}Today's mixed set</a><a class="btn btn-ghost" href="#/drill">About the drill</a></p><p class="small muted">${U.plural(cards.length, "card")} in the bank.</p>` : html`<p class="muted">The drill cards are not in this build yet. <a href="#/drill">About the drill</a>.</p>`}`)}

      ${L.sec("defects", "Drills by defect category", html`<p>Each category of the defect taxonomy has tracing drills (predict the output) and find-the-bug items (name the wrong line and why). Every verified wrong version of a problem in this course is a find-the-bug item.</p>
        <ul class="pr-defects" data-testid="hub-defects">${defects.map(dd => {
          const nt = tracing.filter(t => t.defect === dd.id).length, nb = bugs.filter(b => b.defect === dd.id).length;
          const done = bugs.filter(b => b.defect === dd.id && logOf("find-bug", b.id)).length + tracing.filter(t => t.defect === dd.id && logOf("trace-drill", t.id)).length;
          return html`<li class="pr-defect${nt + nb ? "" : " is-empty"}">${nt + nb ? html`<a href="#/practice/defect/${dd.id}" class="pr-defect-name">${dd.label}</a>` : html`<span class="pr-defect-name">${dd.label}</span>`}<span class="pr-defect-counts small muted">${nt ? U.plural(nt, "tracing drill") + " · " : ""}${nb ? U.plural(nb, "find-the-bug item") : nt ? "" : "no items yet"}${done ? ` · ${done} done` : ""}</span></li>`;
        })}</ul>`)}

      ${L.sec("labs", "Labs", labMods.length ? html`<ul class="list-rows pr-rows">${labMods.map(m => { const lab = DSA.course.moduleContent(m.id).lab; return html`<li><a class="grow" href="#/learn/${m.id}?at=lab"><b>M${m.num}</b> ${lab.title || m.title}</a>${lab.problem ? html`<span class="small muted">${DSA.course.label(lab.problem)}</span>` : ""}</li>`; })}</ul>` : html`<p class="muted">No labs in this build yet. Each module's lab runs one practice problem end to end with the downloadable harness.</p>`)}

      ${L.sec("bank", "Problem bank", html`<p class="btn-row"><a class="btn btn-secondary" href="#/problems">${ui.icon("problems")}All problems</a><a class="btn btn-ghost" href="#/problems?status=due&sort=due">${ui.icon("calendar")}Retries due</a><a class="btn btn-ghost" href="#/problems?bank=extra">Extra bank</a></p>
        ${covered.patterns.size ? html`<p class="small mb-2">By the patterns you have covered:</p><p class="chips">${Array.from(covered.patterns).map(pid => ui.chip(DSA.course.patternName(pid), { href: "#/problems?pattern=" + encodeURIComponent(pid) }))}</p>` : ""}`)}
    </div>`);
    DSA.shell.setToc(toc.map(([id, label]) => ({ id, label })));
    ctx.title("Practice");
  }

  // ------------------------------------------------------------ one defect category
  function defectPage(root, id, ctx) {
    const dd = L.defects().find(x => x.id === id);
    if (!dd) return notFound(root, "defect category", id);
    const tracing = L.tracingDrills().filter(t => t.defect === id);
    const bugs = L.bugItems().filter(b => b.defect === id);
    const next = bugs.find(b => !logOf("find-bug", b.id)) || bugs[0];
    root.innerHTML = String(html`<div class="pr-defect-page" data-testid="defect-page">
      ${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: "Defect categories" }, { label: dd.label }], eyebrow: "Defect category", title: dd.label, lead: dd.hint || "", actions: next ? html`<a class="btn btn-primary" href="#/practice/bug/${next.id}">${ui.icon("bug")}Next find-the-bug item</a>` : "" })}
      <section class="section" aria-labelledby="pr-tr-h"><h2 id="pr-tr-h">Tracing drills</h2>
        ${tracing.length ? html`<ul class="list-rows pr-rows">${tracing.map(t => html`<li><a class="grow" href="#/practice/trace/${t.id}">${t.title || t.id}</a>${t.module && DSA.course.module(t.module) ? html`<span class="small muted">M${DSA.course.module(t.module).num}</span>` : ""}${resultBadge(logOf("trace-drill", t.id))}</li>`)}</ul>` : html`<p class="muted">No tracing drills for this category in this build yet.</p>`}</section>
      <section class="section" aria-labelledby="pr-fb-h"><h2 id="pr-fb-h">Find the bug</h2>
        ${bugs.length ? html`<ul class="list-rows pr-rows" data-testid="defect-bugs">${bugs.map(b => html`<li><a class="grow" href="#/practice/bug/${b.id}" data-testid="bug-item">${b.title}${b.sub ? html` <span class="muted">(${b.sub})</span>` : ""}</a>${b.module && DSA.course.module(b.module) ? html`<span class="small muted">M${DSA.course.module(b.module).num}</span>` : ""}${resultBadge(logOf("find-bug", b.id))}</li>`)}</ul>` : html`<p class="muted">No find-the-bug items for this category yet.</p>`}</section>
    </div>`);
    ctx.title(dd.label);
  }

  function notFound(root, what, id) {
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: "Not found" }], title: "Not found", lead: html`There is no ${what} <code>${id || ""}</code> in this build.` })}${ui.empty({ icon: "practice", level: 2, title: "Back to Practice", actions: html`<a class="btn btn-primary" href="#/practice">Practice</a>` })}`);
  }

  // ------------------------------------------------------------ a tracing drill
  function tracePage(root, id, ctx) {
    const t = L.tracingDrills().find(x => x.id === id);
    if (!t) return notFound(root, "tracing drill", id);
    const code = L.fileText(t.file) || t.code || null;
    const name = t.file ? L.baseName(t.file) : "Drill.java";
    const real = L.ranOk(t.file);
    const output = real ? L.run(t.file).output : t.output || "";
    const list = L.tracingDrills().filter(x => x.defect === t.defect);
    const nextT = list[list.indexOf(t) + 1] || null;
    const prev = logOf("trace-drill", id);
    root.innerHTML = String(html`<div class="pr-drill" data-testid="trace-drill">
      ${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: L.defectLabel(t.defect), href: "#/practice/defect/" + t.defect }, { label: "Tracing drill" }], eyebrow: "Tracing drill · " + L.defectLabel(t.defect), title: t.title || "Predict the output" })}
      ${prev ? html`<p class="small muted">${resultBadge(prev)} Last tried ${U.fmtDate(prev.last, { noWeekday: true })}.</p>` : ""}
      ${L.prose(t.question || "<p>What does this program print?</p>")}
      ${code ? ui.codeBlock(code, "java", { title: name }) : ui.callout("warn", html`<p class="mb-0">The program <code>${t.file || ""}</code> is not in this build.</p>`, { title: "Program missing" })}
      <form class="pr-form" data-form="trace" novalidate>
        ${ui.field({ id: "tr-answer", type: "textarea", rows: 4, label: "What it prints", hint: "Type the output line by line. Spacing inside a line does not matter.", attrs: { spellcheck: "false", autocapitalize: "off", "data-testid": "trace-drill-answer" } })}
        <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="trace-drill-check">${ui.icon("check")}<span>Check</span></button></p>
      </form>
      <div class="pr-reveal" data-reveal data-testid="trace-drill-reveal" hidden></div>
    </div>`);
    const signal = ctx.signal;
    U.on(root, "submit", "form[data-form=trace]", e => {
      e.preventDefault();
      const inp = root.querySelector("#tr-answer");
      const ok = DSA.quiz.matchOutput(inp.value, output);
      if (ok === null) { ui.fieldError(inp, "Type what you expect it to print first."); inp.focus(); return; }
      ui.fieldError(inp, null);
      logResult("trace-drill", id, ok);
      const box = root.querySelector("[data-reveal]");
      box.innerHTML = String(html`${ok ? ui.callout("ok", html`<p class="mb-0">Your prediction matches the output.</p>`, { title: "Right" }) : ui.callout("bad", html`<p class="mb-0">Compare your prediction with the real output line by line, and find the first line that differs.</p>`, { title: "Not quite", icon: "x-circle" })}
        <p class="ln-run ${real ? "is-real" : "is-illustrative"}">${ui.icon(real ? "terminal" : "info")}<span><b>${real ? "Output from a real run (Java 21)" : "Illustrative (not run)"}</b></span></p>
        ${ui.terminal([{ cmd: `java --source 21 ${name}` }].concat(String(output).replace(/\n+$/, "").split("\n").map(l => ({ out: l }))), { title: real ? "Output from a real run (Java 21)" : "Illustrative output (not run)" })}
        ${L.prose(t.explain)}
        <p class="btn-row">${nextT ? html`<a class="btn btn-primary" href="#/practice/trace/${nextT.id}">Next tracing drill</a>` : ""}<a class="btn btn-secondary" href="#/practice/defect/${t.defect}">${L.defectLabel(t.defect)}</a></p>`);
      box.hidden = false;
      ui.enhance(box);
      inp.readOnly = true;
      root.querySelector("form[data-form=trace] [type=submit]").hidden = true;
      box.setAttribute("tabindex", "-1");
      box.focus();
    }, { signal });
    ctx.title(t.title || "Tracing drill");
  }

  // ------------------------------------------------------------ a find-the-bug item
  function bugPage(root, id, ctx) {
    const all = L.bugItems();
    const it = all.find(x => x.id === id);
    if (!it) return notFound(root, "find-the-bug item", id);
    const K = DSA.problemPage || {};
    let code, title, intro, testRows, bugLines, revealExtra, why;
    if (it.kind === "wrong") {
      const p = it.p, w = it.w;
      code = w.code;
      title = `Find the bug: ${p.title}`;
      const st = K.separatingTest ? K.separatingTest(p, w) : null;
      const isPerf = st && st.kind === "perf";
      const out = s => (K.fmtOutput ? K.fmtOutput(s) : String(s));
      intro = html`<p>This version of a solution to <a href="#/problem/${p.id}">${p.source} · ${p.title}</a> fails ${isPerf ? "a performance test: it is too slow" : "the test below"}. Read the contract, then find the line that is wrong.</p>
        <details class="disclosure"><summary>${ui.icon("chevron")}What the method must do (the contract)</summary>${L.prose(p.contract)}</details>`;
      testRows = st ? html`<dl class="meta-list pr-test" data-testid="bug-test"><dt>${isPerf ? "Test" : "Input"}</dt><dd>${isPerf ? html`${st.label}: ${st.input} (limit ${U.fmtNum(st.limitMs)} ms)` : st.raw ? html`<pre class="ln-io">${st.input}</pre>` : html`<code>${st.input}</code>`}</dd>
        <dt>Expected</dt><dd>${isPerf ? "finishes within the limit" : w.referenceOutput != null && w.referenceOutput !== "" ? html`<code>${out(w.referenceOutput)}</code>` : st.expected != null ? html`<code>${st.expected}</code>` : "the reference output"}</dd>
        <dt>This code gives</dt><dd>${w.buggyOutput != null && w.buggyOutput !== "" ? html`<code class="bad-text">${out(w.buggyOutput)}</code>` : "a different result"}</dd></dl>` : "";
      bugLines = L.bugLines(p.code, w.code);
      why = w.why;
      revealExtra = html`${L.diffHTML(p.code, w.code, "The bug")}
        <p class="cluster">${ui.badge(L.defectLabel(w.defect), "warn", { icon: "bug" })}${w.label ? html`<b>${w.label}</b>` : ""}</p>${L.prose(w.why)}
        ${w.verified ? html`<p class="ln-verified">${ui.icon("check-circle")}<span><b>Verified by running both versions</b> with Java 21: the reference passes this test and this version fails it.</span></p>` : ""}`;
    } else {
      const f = it.item;
      code = f.code;
      title = f.title ? `Find the bug: ${f.title}` : "Find the bug";
      intro = html`<p>This code gives the wrong result for the input below. Find the line that is wrong.</p>`;
      testRows = html`<dl class="meta-list pr-test" data-testid="bug-test">${f.input != null ? html`<dt>Input</dt><dd><code>${f.input}</code></dd>` : ""}${f.expected != null ? html`<dt>Expected</dt><dd><code>${f.expected}</code></dd>` : ""}${f.observed != null ? html`<dt>This code gives</dt><dd><code class="bad-text">${f.observed}</code></dd>` : ""}</dl>`;
      bugLines = new Set([+f.bugLine].filter(Boolean));
      why = f.explain;
      revealExtra = html`${f.fix ? html`<p class="mb-2"><b>The fixed line ${f.bugLine ? f.bugLine : ""}:</b></p>${ui.codeBlock(f.fix, "java", { title: "Fix", lines: false })}` : ""}
        <p class="cluster">${ui.badge(L.defectLabel(f.defect), "warn", { icon: "bug" })}</p>${L.prose(f.explain)}`;
    }
    const lines = String(code || "").replace(/\s+$/, "").split("\n");
    const opts = lines.map((t, i) => [i + 1, t]).filter(([n, t]) => bugLines.has(n) || (t.trim() && !/^\s*(\/\/|\*|\/\*)/.test(t) && !/^\s*import\s/.test(t) && !/^\s*[{}]\s*$/.test(t)));
    // a different approach changes most lines: then the question is why the approach fails, not which line
    const whole = bugLines.size > Math.max(3, Math.round(opts.length * 0.4));
    const sameCat = all.filter(x => x.defect === it.defect);
    const nextB = sameCat[sameCat.indexOf(it) + 1] || null;
    const prev = logOf("find-bug", id);
    root.innerHTML = String(html`<div class="pr-bug" data-testid="bug-page">
      ${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: L.defectLabel(it.defect), href: "#/practice/defect/" + it.defect }, { label: "Find the bug" }], eyebrow: "Find the bug · " + L.defectLabel(it.defect), title })}
      ${prev ? html`<p class="small muted">${resultBadge(prev)} Last tried ${U.fmtDate(prev.last, { noWeekday: true })}.</p>` : ""}
      ${intro}
      ${testRows}
      ${ui.codeBlock(code, "java", { title: it.kind === "wrong" ? "Solution.java (buggy)" : "The code" })}
      <form class="pr-form" data-form="bug" novalidate>
        ${whole ? html`<p class="pr-whole">${ui.icon("info")}<span>Most of this version differs from a correct solution: the approach itself is the bug. Say why it fails on the test.</span></p>`
          : ui.field({ id: "bug-line", type: "select", label: "Which line is wrong?", hint: "If a line is missing, choose the line just before or after the place where it belongs.", options: [{ value: "", label: "Choose a line…" }].concat(opts.map(([n, t]) => ({ value: String(n), label: `Line ${n}: ${t.trim().slice(0, 70) || "(blank)"}` }))), attrs: { "data-testid": "bug-line" } })}
        ${ui.field({ id: "bug-why", type: "textarea", rows: 3, label: whole ? "Why does this approach fail?" : "Why is it wrong?", hint: "Say it in terms of the invariant or the test: what does the code do, and what should it do?", attrs: { "data-testid": "bug-why" } })}
        <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="bug-check">${ui.icon("check")}<span>Check</span></button></p>
      </form>
      <div class="pr-reveal" data-reveal data-testid="bug-reveal" hidden></div>
    </div>`);
    const signal = ctx.signal;
    U.on(root, "submit", "form[data-form=bug]", e => {
      e.preventDefault();
      const sel = root.querySelector("#bug-line"), ta = root.querySelector("#bug-why");
      if (sel) ui.fieldError(sel, sel.value ? null : "Choose the line you think is wrong.");
      ui.fieldError(ta, ta.value.trim() ? null : "Say why, in a sentence.");
      if (sel && !sel.value) { sel.focus(); return; }
      if (!ta.value.trim()) { ta.focus(); return; }
      const line = sel ? +sel.value : null;
      const ok = whole ? null : bugLines.has(line);
      if (!whole) logResult("find-bug", id, ok);
      const want = Array.from(bugLines).sort((a, b) => a - b);
      const box = root.querySelector("[data-reveal]");
      box.innerHTML = String(html`${whole ? ui.callout("info", html`<p class="mb-0">Compare your reason with the explanation below, then mark how close it was.</p>`, { title: "Self-checked" }) : ok ? ui.callout("ok", html`<p class="mb-0">Line ${line} is where the bug is.</p>`, { title: "Right line" }) : ui.callout("bad", html`<p class="mb-0">You chose line ${line}. The bug is on line${want.length > 1 ? "s" : ""} ${want.join(", ")}.</p>`, { title: "Not that line", icon: "x-circle" })}
        ${revealExtra}
        <div class="ln-model"><p class="ln-model-title">Your reason</p><p class="pre-wrap mb-0">${ta.value.trim()}</p></div>
        <fieldset class="ln-self" data-self-bug><legend class="label">Self-check: does your reason match the explanation above?</legend><div class="seg seg-sm">${[["yes", "Yes"], ["partly", "Partly"], ["no", "No"]].map(([v, l]) => html`<label class="seg-opt"><input type="radio" name="bug-self" value="${v}"><span>${l}</span></label>`)}</div></fieldset>
        <p class="btn-row">${nextB ? html`<a class="btn btn-primary" href="#/practice/bug/${nextB.id}">Next item in this category</a>` : ""}<a class="btn btn-secondary" href="#/practice/defect/${it.defect}">${L.defectLabel(it.defect)}</a>${it.kind === "wrong" ? html`<a class="btn btn-ghost" href="#/problem/${it.pid}">The problem page</a>` : ""}</p>`);
      box.hidden = false;
      ui.enhance(box);
      if (sel) sel.disabled = true;
      ta.readOnly = true;
      root.querySelector("form[data-form=bug] [type=submit]").hidden = true;
      box.setAttribute("tabindex", "-1");
      box.focus();
      ui.announce(whole ? "Compare your reason with the explanation." : ok ? "Right line." : `Not that line. The bug is on line ${want.join(", ")}.`);
    }, { signal });
    U.on(root, "change", "[data-self-bug] input", (e, r) => { if (whole) logResult("find-bug", id, r.value === "yes"); ui.announce("Saved as self-checked."); }, { signal });
    ctx.title(title);
  }

  function render(root, args, ctx) {
    const [sub, id] = args;
    if (!sub) return hub(root, ctx);
    if (sub === "defect") return defectPage(root, id, ctx);
    if (sub === "trace") return tracePage(root, id, ctx);
    if (sub === "bug") return bugPage(root, id, ctx);
    return notFound(root, "practice page", args.join("/"));
  }
  DSA.router.register("practice", render, { nav: "practice", title: args => (args[0] ? "Practice" : "Practice") });
})();
