/* problem.js · #/problem/<pid> and #/problem/<pid>/<mode>/<sessionId> (brief A6, AUTHORING §3).
 * mode: practice (default), guided, warmup, weekly, oa, mock, checkpoint, idea, code. For idea
 * and code the third part may be a retry id (or ?retry=<id>); otherwise the problem's oldest
 * pending retry of that kind is used. Parts, in order: header (source, link, difficulty, tier,
 * minutes, "seen before?", patterns: hidden in weekly, OA, mock, checkpoint, retries and
 * unnamed practice sessions until submitted), statement and examples (originals), contract and
 * clarifying questions, constraints and target, the hand-example gate, the six questions, the
 * time ladder and hints, the editor (draft in IndexedDB), Run it locally, the solution one part
 * at a time, the debrief, notes. Extra-bank problems get the light page (problem-extra.js).
 * Sections are in problem-*.js; this file builds the page object they share and the layout. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const K = (DSA.problemPage = DSA.problemPage || {});
  const SIX_MAX = 600;

  function notFound(root, pid) {
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Problems", href: "#/problems" }, { label: "Not found" }], title: "Problem not found", lead: html`There is no problem with the id <code>${pid || ""}</code> in this course.` })}
      ${ui.empty({ icon: "problems", level: 2, title: "Try the problem bank", msg: "Search by number, title or pattern.", actions: html`<a class="btn btn-primary" href="#/problems">${ui.icon("problems")}Problem bank</a>` })}`);
  }

  // ------------------------------------------------------------ static parts
  function headStatic(page) {
    const p = page.p, M = page.M;
    const back = K.sessionLink(page.sessionId);
    const crumbs = back ? [{ label: "Today", href: "#/today" }, { label: back.label, href: back.href }, { label: p.title }] : [{ label: "Problems", href: "#/problems" }, { label: p.title }];
    return ui.pageHead({ crumbs, eyebrow: [p.source, page.mode !== "practice" ? M.label : null].filter(Boolean).join(" · "), title: p.title });
  }
  function headerHTML(page) {
    const p = page.p, st = page.status(), rec = page.rec();
    const hidden = page.patternsHidden();
    const mod = p.module && DSA.course.module(p.module);
    const site = { leetcode: "LeetCode", cses: "CSES", atcoder: "AtCoder" }[p.site];
    return html`<div class="pp-meta cluster" data-testid="problem-meta">
        ${p.url ? html`<a class="btn btn-secondary btn-sm" href="${p.url}" data-testid="official-link">${ui.icon("external")}Open on ${site || "the official site"}</a>` : ui.badge("Rail Saathi original", "info", { icon: "train" })}
        ${p.difficulty ? ui.badge(p.difficulty, p.difficulty === "Hard" ? "bad" : p.difficulty === "Medium" ? "warn" : "ok") : ""}
        ${p.tier ? ui.badge("Tier " + p.tier, "accent", { title: "Pattern tier: 1 is the most common in interviews" }) : ""}
        ${p.minutes ? ui.badge(`About ${p.minutes} min`, "neutral", { icon: "clock" }) : ""}
        ${K.statusBadge(st.status)}${st.next ? ui.badge(K.retryText(st.next), st.due ? "info" : "neutral", { icon: "calendar" }) : ""}
      </div>
      <div class="pp-meta2">
        ${hidden ? html`<p class="pp-hidden-note" data-testid="patterns-hidden">${ui.icon("eye")}<span>The pattern is hidden until you submit this attempt: naming the technique is part of the task.</span></p>`
          : html`<p class="cluster pp-patterns" data-testid="patterns">${K.patternChips(p)}${mod ? html`<a class="small" href="#/learn/${mod.id}">Home module: M${mod.num} ${mod.title}</a>` : ""}</p>`}
        <div class="pp-seen">${ui.toggle({ id: "pp-seen", label: "Seen before?", hint: p.seenInGuide ? "You practised it in the 90-day guide." : "On if you have solved or read this problem before.", checked: rec.seen != null ? !!rec.seen : !!p.seenInGuide })}</div>
      </div>`;
  }
  function statementHTML(p) {
    if (!p.statement) return "";
    return html`<section class="pp-section" id="statement" aria-labelledby="pp-h-statement"><h2 id="pp-h-statement">The problem</h2><div class="prose">${raw(p.statement)}</div>
      ${(p.examples || []).map((ex, i) => html`<div class="pp-example"><p class="label">Example ${i + 1}</p><dl class="meta-list"><dt>Input</dt><dd><code class="pp-wrap">${ex.input}</code></dd><dt>Output</dt><dd><code class="pp-wrap">${ex.output}</code></dd></dl>${ex.explain ? html`<div class="prose small mt-2">${raw(ex.explain)}</div>` : ""}</div>`)}</section>`;
  }
  function contractHTML(p) {
    return html`<section class="pp-section" id="contract" aria-labelledby="pp-h-contract"><h2 id="pp-h-contract">The contract</h2><div class="prose">${raw(p.contract || "")}</div>
      ${(p.clarify || []).length ? html`<h3 class="pp-h3">Clarifying questions</h3><p class="small muted">An interviewer expects these before you plan. Answer each yourself first, then reveal.</p>
        <ul class="pp-clarify">${p.clarify.map(c => html`<li><p class="mb-2"><b>${c.q}</b></p><details class="disclosure"><summary>${ui.icon("chevron")}Show the answer</summary><p class="mb-0">${c.a}</p></details></li>`)}</ul>` : ""}</section>`;
  }
  function constraintsHTML(page) {
    const p = page.p;
    const target = !p.target || page.mode === "idea" ? "" : page.M.hide
      ? html`<details class="disclosure"><summary>${ui.icon("chevron")}What the constraints allow (work it out first)</summary><div class="prose">${raw(p.target)}</div></details>`
      : html`<h3 class="pp-h3">What the constraints allow</h3><div class="prose">${raw(p.target)}</div>`;
    return html`<section class="pp-section" id="constraints" aria-labelledby="pp-h-cons"><h2 id="pp-h-cons">Constraints and the target</h2><div class="prose">${raw(p.constraints || "")}</div>${target}</section>`;
  }
  function gateHTML(page) {
    const he = page.p.handExample;
    if (!he) return html`<p class="muted mb-0">This problem has no hand example yet, so hints and the solution are open.</p>`;
    const g = page.rec().gate || {};
    if (g.ok) {
      const ok = g.by === "match";
      return html`${ok ? ui.callout("ok", html`<p class="mb-0">Correct: <code>${he.answer}</code>. Hints and the solution are unlocked.</p>`, { title: "Hand example done", icon: "check-circle" })
        : ui.callout("info", html`<p class="mb-0">After three tries, here is the worked answer: <code>${he.answer}</code>. Hints and the solution are unlocked, and the attempt log records that the gate opened this way.</p>`, { title: "The worked answer" })}
        <p class="mt-3"><b>Input:</b> <code class="pp-wrap">${he.input}</code></p>
        ${he.explain ? html`<details class="disclosure"${ok ? "" : raw(" open")}><summary>${ui.icon("chevron")}How to work it</summary><div class="prose">${raw(he.explain)}</div></details>` : ""}`;
    }
    const left = 3 - (g.tries | 0);
    return html`<p>Before the hints and the solution unlock, work this example by hand and type the output you expect. The method you use by hand is often the algorithm.</p>
      <div class="pp-example"><p class="label">Input</p><pre class="pp-io" data-testid="gate-example">${he.input}</pre></div>
      <form class="pp-gate-form" data-form="gate" novalidate>
        ${ui.field({ id: "gate-answer", label: "Expected output", hint: "Case and spaces do not matter.", attrs: { autocomplete: "off", spellcheck: "false", autocapitalize: "none", "data-testid": "gate-input" } })}
        <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="gate-check">${ui.icon("check")}Check</button></p>
      </form>
      <p class="pp-gate-msg" data-gate-msg aria-live="polite">${g.tries ? `Not yet. ${U.plural(left, "try", "tries")} left before the worked answer is shown.` : ""}</p>`;
  }
  function sixHTML(page) {
    const qs = (DSA.C.taxonomy && DSA.C.taxonomy.sixQuestions) || [];
    return html`<p>Answer each in a line or two before you code. The answers are saved with the attempt; the model answers open after it.</p>
      <ol class="pp-six">${qs.map((q, i) => html`<li class="pp-six-q"><label class="label" for="six-${q.id}"><span class="pp-six-n" aria-hidden="true">${i + 1}</span>${q.label}<span class="pp-stage-tag">Stage: ${K.stageLabel(q.stage)}</span></label>
        <p class="hint" id="six-${q.id}-hint">${q.prompt}</p>
        <textarea class="textarea" id="six-${q.id}" data-six="${q.id}" rows="2" maxlength="${SIX_MAX}" aria-describedby="six-${q.id}-hint"></textarea>
        <div data-model="${q.id}"></div></li>`)}</ol>`;
  }
  function modelHTML(page, id) {
    const open = ["ended", "review"].includes(page.phase()) || !!page.saved;
    const a = page.p.six && page.p.six[id];
    if (!open || !a) return "";
    return html`<details class="disclosure pp-model"><summary>${ui.icon("chevron")}Model answer</summary><p class="mb-0">${a}</p></details>`;
  }

  // ------------------------------------------------------------ the page object
  function makePage(root, args, ctx, p) {
    const pid = p.id, mode = K.mode(args[1]), M = K.MODES[mode];
    const third = args[2] || null;
    const d = DSA.store.data;
    const isRetryId = !!third && (d.retries || []).some(r => r.id === third);
    const sessionId = isRetryId ? ctx.params.session || null : third;
    let retryId = null;
    if (M.retry) {
      const want = ctx.params.retry || (isRetryId ? third : null);
      const list = (d.retries || []).filter(r => r.problem === pid && r.kind === M.retry);
      const r = list.find(x => x.id === want) || DSA.sched.nextRetry(pid, M.retry);
      retryId = r ? r.id : null;
    }
    const page = {
      pid, p, mode, M, sessionId, retryId, root, ctx, signal: ctx.signal, question: null, saved: null, manual: false, done: null, editor: null,
      ideaState: { left: 180000, running: false, endAt: 0, compared: false, answer: {} },
      rec: () => K.rec(pid),
      retry: () => (retryId ? (DSA.store.data.retries || []).find(r => r.id === retryId) || null : null),
      live() {
        const lv = K.live(pid);
        return lv && lv.mode === mode && (lv.session || null) === (sessionId || null) && (mode !== "code" || (lv.retry || null) === retryId) ? lv : null;
      },
      foreign() { const lv = K.live(pid); return lv && !page.live() ? lv : null; },
      L() { const lv = page.live(); return K.ladderFor(mode, lv ? lv.weekday : K.isWeekday()); },
      phase() {
        const lv = page.live();
        if (lv) return lv.stopped ? "ended" : "live";
        if (M.retry === "code") { const r = page.retry(); return r && r.status ? "review" : "fresh"; }
        if (M.retry === "idea") return "fresh";
        return (M.hide ? K.attemptsOf(pid, mode, sessionId) : K.attemptsOf(pid)).length ? "review" : "fresh";
      },
      gateOk() { if (M.retry === "code" || !p.handExample) return true; const g = page.rec().gate; return !!(g && g.ok); },
      lastAttempt() { const list = K.attemptsOf(pid); return list.length ? list.reduce((a, b) => (String(b.date || "") >= String(a.date || "") ? b : a)) : null; },
      status: () => DSA.sched.problemStatus(pid),
      stopName() {
        const L = page.L(), T = K.timeLadder();
        if (M.ladder === "warmup") return "Warm-up cap";
        if (M.oa) return "Time limit";
        const lv = page.live();
        return (lv ? lv.weekday : K.isWeekday()) && L.stop === T.weekdayStop && L.stop !== T.cap ? "Weekday stop" : "Hard cap";
      },
      patternsHidden() {
        if (!K.hidesPatterns(mode, sessionId)) return false;
        if (M.retry === "idea") { const r = page.retry(); return !(page.ideaState.compared || (r && r.status)); }
        return page.phase() !== "review" && !page.saved;
      },
      seenBefore() { const r = page.rec(); return r.seen != null ? !!r.seen : !!p.seenInGuide; },
      sixValues() {
        const out = {};
        for (const t of root.querySelectorAll("[data-six]")) { const v = t.value.trim().slice(0, SIX_MAX); if (v) out[t.dataset.six] = v; }
        return out;
      },
      draftKey: M.retry === "code" ? (retryId ? DSA.sched.codeDraftKey(DSA.store.data.retries.find(r => r.id === retryId)) : `${pid}#code-practice`) : pid
    };
    const SECTIONS = {
      header: () => headerHTML(page), bar: () => K.barHTML(page), gate: () => gateHTML(page), ladder: () => K.ladderHTML(page),
      run: () => K.runHTML(page), solution: () => K.solutionHTML(page), debrief: () => K.debriefHTML(page), idea: () => K.ideaHTML(page)
    };
    /** Re-renders named sections in place, keeping focus where it was when possible. */
    page.refresh = names => {
      for (const name of names) {
        if (name === "six") { for (const el of root.querySelectorAll("[data-model]")) el.innerHTML = String(modelHTML(page, el.dataset.model)); continue; }
        const el = root.querySelector(`[data-sec="${name}"]`);
        if (!el || !SECTIONS[name]) continue;
        const ae = document.activeElement;
        const had = !!ae && el.contains(ae);
        let key = null, tid = null;
        if (had) {
          key = ae.id ? "#" + CSS.escape(ae.id) : ae.dataset && ae.dataset.act ? `[data-act="${ae.dataset.act}"]${ae.dataset.level ? `[data-level="${ae.dataset.level}"]` : ""}` : null;
          tid = ae.dataset && ae.dataset.testid ? `[data-testid="${CSS.escape(ae.dataset.testid)}"]` : null;
        }
        el.innerHTML = String(SECTIONS[name]());
        if (name === "bar") el.hidden = !page.live();
        ui.enhance(el);
        if (had) {
          // the same control (Pause becomes Resume under the same testid); else, when the control is
          // gone (Start, a hint-stage button), the first control of the section or its heading, so
          // keyboard focus never falls back to <body>
          const sec = el.closest("section");
          const n = (key && el.querySelector(key)) || (tid && el.querySelector(tid)) || el.querySelector('button:not([disabled]), a[href], input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])') || (sec && sec.querySelector("h2[tabindex]"));
          if (n) n.focus({ preventScroll: true });
        }
      }
    };
    return page;
  }

  // ------------------------------------------------------------ render
  function render(root, args, ctx) {
    const t0 = performance.now();
    const pid = args[0];
    const base = pid ? DSA.course.problem(pid) : null;
    if (!base) { notFound(root, pid); return; }
    if (base.kind !== "core") return K.renderLight(root, base, args, ctx);
    const page = makePage(root, args, ctx, base);
    const { p, M, mode } = page;
    const idea = M.retry === "idea", code = M.retry === "code";
    const timedOrHidden = M.hide || M.noPause || mode === "code" || mode === "idea";
    const sec = (id, title, body, extra) => html`<section class="pp-section${extra ? " " + extra : ""}" id="${id}" aria-labelledby="pp-h-${id}"><h2 id="pp-h-${id}" tabindex="-1">${title}</h2>${body}</section>`;
    const fl = page.foreign();
    const back = K.sessionLink(page.sessionId);
    const toc = [];
    const add = (id, label) => toc.push({ id, label });
    if (p.statement) add("statement", "The problem");
    add("contract", "Contract");
    add("constraints", "Constraints");
    let body;
    if (idea) {
      add("idea", "Idea retry"); add("notes", "Notes");
      body = html`${statementHTML(p)}${contractHTML(p)}${constraintsHTML(page)}
        ${sec("idea", "Idea retry: the pattern, the invariant, the complexity", html`<div data-sec="idea">${K.ideaHTML(page)}</div>`)}`;
    } else {
      if (!code) { add("gate", "Hand example"); add("six", "Six questions"); }
      add("ladder", code ? "Clock and hints" : "Time ladder"); add("code", "Your code"); add("run", "Run it locally");
      if (code) add("debrief", "Finish the retry");
      add("solution", "Solution");
      if (!code) add("debrief", "Debrief");
      add("notes", "Notes");
      body = html`${statementHTML(p)}${contractHTML(p)}${constraintsHTML(page)}
        ${code ? "" : sec("gate", "Work one example by hand", html`<div data-sec="gate">${gateHTML(page)}</div>`)}
        ${code ? "" : sec("six", "Six questions before you code", sixHTML(page))}
        ${sec("ladder", code ? "Clock and hints" : "Time ladder and hints", html`<div data-sec="ladder">${K.ladderHTML(page)}</div>`)}
        ${sec("code", "Your code", html`<div class="pp-editor" data-editor data-testid="editor-slot"><pre class="pp-editor-wait" aria-hidden="true">${K.stub(p)}</pre></div>
          <div class="pp-editor-foot"><p class="small muted mb-0" data-draft-status aria-live="polite">${code ? "A code retry starts from the stub, with a draft of its own." : "Your draft is saved in this browser as you type."}</p>
          <button type="button" class="btn btn-ghost btn-sm" data-act="reset-code">${ui.icon("reset")}Reset to the stub</button></div><div data-drafts-note></div>`)}
        ${sec("run", "Run it locally", html`<div data-sec="run">${K.runHTML(page)}</div>`)}
        ${code ? sec("debrief", "Finish the code retry", html`<div data-sec="debrief">${K.debriefHTML(page)}</div>`) : ""}
        ${sec("solution", "Solution, one part at a time", html`<div data-sec="solution">${K.solutionHTML(page)}</div>`)}
        ${code ? "" : sec("debrief", "Debrief", html`<div data-sec="debrief">${K.debriefHTML(page)}</div>`)}`;
    }
    const notes = sec("notes", "Notes", html`${ui.field({ id: "pp-notes", type: "textarea", rows: 4, label: "Your notes on this problem", hint: "Saved as you type. Every note is also listed in Notes.", value: K.notesValue(page.pid), attrs: { "data-testid": "notes" } })}<p class="small muted mb-0" data-notes-status aria-live="polite"></p>`);
    const modeBox = mode !== "practice" || back ? ui.callout("info", html`<p class="mb-0">${M.text}${back ? html` <a href="${back.href}">Back to ${back.label}</a>.` : ""}</p>`, { title: M.label, icon: M.icon, cls: "pp-mode" }) : "";
    const foreignBox = fl ? ui.callout("warn", html`<p>An attempt at this problem is already running in ${(K.MODES[fl.mode] || K.MODES.practice).label.toLowerCase()} mode, started ${U.fmtDateTime(fl.started)}. Only one attempt per problem runs at a time.</p>
      <p class="btn-row mb-0"><a class="btn btn-secondary btn-sm" href="${"#/problem/" + page.pid + (fl.mode !== "practice" || fl.session || fl.retry ? "/" + fl.mode + (fl.session ? "/" + fl.session : fl.retry ? "/" + fl.retry : "") : "")}">Go to that attempt</a><button type="button" class="btn btn-ghost btn-sm" data-act="discard-foreign">Discard it and start here</button></p>`, { title: "Another attempt is running" }) : "";
    const revNote = html`<p class="pp-rev-note rev-only">${ui.icon("bolt")}<span>Revision mode does not apply to a timed or hidden-pattern attempt, so the full page is shown.</span></p>`;
    root.innerHTML = String(html`<div class="pp" data-testid="problem-page" data-mode="${mode}">
      ${headStatic(page)}<div data-sec="header">${headerHTML(page)}</div>
      <div class="pp-bar" data-sec="bar" data-testid="attempt-bar"${page.live() ? "" : raw(" hidden")}>${K.barHTML(page)}</div>
      ${foreignBox}${M.integrity ? K.integrity() : ""}${modeBox}
      ${timedOrHidden ? revNote : K.revisionHTML(page)}
      <div class="pp-body${timedOrHidden ? "" : " rev-hide"}">${body}${notes}</div>
    </div>`);
    page.refresh(["six"]);

    // ---------- behaviour
    const signal = ctx.signal;
    const cleanups = [];
    if (!idea) {
      cleanups.push(K.bindLadder(page), K.bindSolution(page));
      K.bindRun(page);
      if (code) K.bindCodeFinish(page); else K.bindDebrief(page);
    } else cleanups.push(K.bindIdea(page));
    K.bindNotes(root, page.pid, signal);
    U.on(root, "change", "#pp-seen", (e, t) => { K.updateRec(page.pid, r => { r.seen = t.checked; }, "seen"); ui.announce(t.checked ? "Marked as seen before." : "Marked as not seen before."); }, { signal });
    U.on(root, "click", "[data-act=discard-foreign]", () => {
      ui.confirm({ title: "Discard the other attempt?", message: "Its clock, hints and logged stages are removed. Drafts stay.", okLabel: "Discard", danger: true }).then(ok => { if (ok) { K.updateRec(page.pid, r => { delete r.live; }, "attempt-discard"); ctx.refresh(); } });
    }, { signal });

    // the hand-example gate
    U.on(root, "submit", "[data-form=gate]", e => {
      e.preventDefault();
      const he = p.handExample, input = root.querySelector("#gate-answer"), msg = root.querySelector("[data-gate-msg]");
      const v = U.normAnswer(input.value);
      if (!v) { ui.fieldError(input, "Type the output you expect first."); input.focus(); return; }
      ui.fieldError(input, null);
      const ok = [he.answer].concat(he.accept || []).some(a => U.normAnswer(a) === v);
      const tries = ((page.rec().gate || {}).tries | 0) + 1;
      if (ok || tries >= 3) {
        K.updateRec(page.pid, r => { r.gate = { ok: true, by: ok ? "match" : "tries", tries, at: U.todayISO() }; }, "gate");
        page.refresh(["gate", "ladder", "solution"]);
        ui.announce(ok ? "Correct. Hints and the solution are unlocked." : "Three tries: the worked answer is shown and the hints are unlocked.");
        const h = root.querySelector("#pp-h-gate"); if (h) h.focus({ preventScroll: true });
      } else {
        K.updateRec(page.pid, r => { r.gate = { ok: false, tries }; }, "gate");
        msg.textContent = `Not yet. ${U.plural(3 - tries, "try", "tries")} left before the worked answer is shown.`;
        input.select();
      }
    }, { signal });

    // six answers: an IndexedDB draft until the debrief saves them with the attempt
    if (!idea && !code) {
      const sixKey = page.pid + "#six";
      const saveSix = U.debounce(() => { DSA.drafts.put(sixKey, { six: page.sixValues(), at: Date.now() }).catch(() => {}); }, 500);
      DSA.drafts.get(sixKey).then(v => {
        if (signal.aborted || !v || !v.six) return;
        for (const t of root.querySelectorAll("[data-six]")) if (!t.value && v.six[t.dataset.six]) t.value = v.six[t.dataset.six];
      }).catch(() => {});
      U.on(root, "input", "[data-six]", saveSix, { signal });
      cleanups.push(() => saveSix.flush());
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveSix.flush(); }, { signal });
    }

    // the editor and its draft
    if (!idea) {
      const slot = root.querySelector("[data-editor]"), status = root.querySelector("[data-draft-status]");
      let lastSaved = null;
      const saveDraft = U.debounce(() => {
        if (!page.editor) return;
        const codeText = page.editor.value;
        if (codeText === lastSaved) return;
        DSA.drafts.put(page.draftKey, { code: codeText, at: Date.now() }).then(() => {
          lastSaved = codeText;
          if (status && !signal.aborted) status.textContent = `Draft saved at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}${DSA.drafts.persistent ? "" : " (in this tab only)"}.`;
        }).catch(err => { if (status) status.textContent = "The draft could not be saved: " + err.message; });
      }, 400);
      const mountEditor = text => {
        if (signal.aborted || page.editor) return;
        slot.innerHTML = "";
        lastSaved = text;
        page.editor = DSA.editor.mount(slot, { value: text, label: K.fileName(p), blockPaste: !!M.noPaste, testid: "editor", onChange: () => { if (status) status.textContent = "Saving…"; saveDraft(); } });
      };
      DSA.drafts.get(page.draftKey).then(v => mountEditor(v && typeof v === "object" && typeof v.code === "string" ? v.code : typeof v === "string" ? v : K.stub(p)), () => mountEditor(K.stub(p)));
      DSA.drafts.ready().then(ok => {
        const box = root.querySelector("[data-drafts-note]");
        if (!ok && box && !signal.aborted) box.innerHTML = String(ui.callout("warn", html`<p class="mb-0">This browser does not allow the drafts database for this file, so your code lives in this tab only. Copy it or download the harness before you close the tab.</p>`, { title: "Drafts are not saved" }));
      });
      U.on(root, "click", "[data-act=reset-code]", () => {
        ui.confirm({ title: "Reset to the stub?", message: "Your code in this editor is replaced by the starting stub. This cannot be undone.", okLabel: "Reset", danger: true }).then(ok => {
          if (!ok || !page.editor) return;
          page.editor.setValue(K.stub(p)); saveDraft(); saveDraft.flush();
          ui.toast("The editor holds the stub again.", "info");
        });
      }, { signal });
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveDraft.flush(); }, { signal });
      cleanups.push(() => { saveDraft.flush(); if (page.editor) page.editor.destroy(); });
    }

    DSA.shell.setToc(toc);
    ctx.title(p.title);
    root.dataset.renderMs = String(Math.round(performance.now() - t0));
    return () => { for (const c of cleanups) { try { if (typeof c === "function") c(); } catch (e) { console.error("DSA: problem page cleanup failed", e); } } };
  }

  DSA.router.register("problem", render, { nav: "problems" });
})();
