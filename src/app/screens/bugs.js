/* bugs.js · "Lesson from my bug" (widget 17 in brief A8; ARCHITECTURE §10): #/bugs (the list),
 * #/bugs/new and #/bugs/<id>/edit (the builder), #/bugs/<id> (the step-through page).
 * The learner enters the buggy line, the input, the expected and observed output, the first
 * wrong state, the cause, the fix and a separating test, plus a few steps (a state and a
 * question with its answer). The page replays them one step at a time with a prediction
 * committed before each reveal, like the lessons in the 90-day guide, and the lesson joins the
 * review deck as a card (DSA.sched.makeCard). State: bugLessons[] (ARCHITECTURE §4) with
 * { defect, card, createdAt } as well. Built in: his own LeetCode 34 midpoint bug.
 * Also DSA.bugs: { builtin, all(), get(id) }. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;

  // ------------------------------------------------------------ the built-in lesson (trace checked with a Java 21 run)
  const BUILTIN = {
    id: "lc34-midpoint", builtin: true, problem: "P0034", defect: "invariant",
    title: "The binary search that could run forever",
    line: "int mid = left = (right - left) / 2;",
    input: "nums = [1, 3, 5, 7], target = 7 (the search for the first position)",
    expected: "The first position of 7: index 3, so [3, 3] for LeetCode 34",
    observed: "Time Limit Exceeded: the loop never ends",
    first: "With bounds (2, 3) the line gives mid = 0, outside the interval [2, 3], and it overwrites left from 2 to 0.",
    cause: "The line stores (right − left) / 2, half the width of the interval, in left and in mid. It should add that half-width to left: the midpoint is an offset from left, not the offset itself.",
    fix: "int mid = left + (right - left) / 2;",
    test: "nums = [1, 3, 5, 7], target = 7: the fixed search returns 3 after three iterations; the buggy one cycles (2, 3) → (1, 3) → (2, 3) and never returns. With target 3 both versions return 1, so that input does not separate them; with target 1 the buggy search returns −1 (left is overwritten to 1 before index 0 is checked) and the fixed one returns 0.",
    steps: [
      { state: "Bounds (left, right) = (0, 3). The loop runs your line: int mid = left = (right - left) / 2;", question: "After the line, what are mid and left? nums[mid] < 7 sends the search right: what are the new bounds?", answer: "Java evaluates (3 − 0) / 2 = 1, stores it in left and then in mid: mid = 1, left = 1. nums[1] = 3 < 7, so left = mid + 1 = 2. The bounds are (2, 3). Nothing looks wrong yet, which is why a quick test lets the bug through." },
      { state: "Bounds (2, 3). Run the line once more and stop before the comparison.", question: "Which midpoint does the line give, and is it inside [2, 3]? What has happened to left?", answer: "(3 − 2) / 2 = 0, so mid = 0: outside [2, 3]. And left has been overwritten from 2 to 0, so the interval grew back to [0, 3] before any comparison. This is the first wrong state.", wrong: true },
      { state: "nums[0] = 1 < 7, so left = mid + 1 = 1. The bounds are (1, 3).", question: "Run the line from (1, 3). Where does the loop go next?", answer: "(3 − 1) / 2 = 1, so mid = left = 1; nums[1] = 3 < 7, so left = 2. The bounds are (2, 3) again, a state already seen: the loop cycles (2, 3) → (1, 3) → (2, 3) for ever and never looks at index 3, where 7 is." },
      { state: "The repair: int mid = left + (right - left) / 2;", question: "Why does every iteration now make [left, right] strictly smaller?", answer: "0 ≤ (right − left) / 2 ≤ right − left, so left ≤ mid ≤ right: the midpoint is always inside. Each branch sets left = mid + 1 or right = mid − 1, so the width drops by at least one, and by about half, so the loop ends after O(log n) iterations: (0, 3) → (2, 3) → (3, 3) → stop with 3. Adding the offset to left also avoids the int overflow of (left + right) / 2." }
    ]
  };
  const CARD_FRONT = b => `Lesson from my bug: ${b.title}\n${b.line}\nInput: ${b.input}\nWhat is the first wrong state, and what is the fix?`;
  const CARD_BACK = b => `First wrong state: ${b.first}\nCause: ${b.cause}\nFix: ${b.fix}${b.test ? "\nSeparating test: " + b.test : ""}`;
  const clip = (s, n) => String(s || "").slice(0, n);
  const all = () => [BUILTIN].concat((DSA.store.data.bugLessons || []).filter(b => b && b.id));
  const get = id => all().find(b => b.id === id) || null;
  DSA.bugs = { builtin: BUILTIN, all, get };
  /** The user card that holds a bug lesson (the built-in one is found by its source and front). */
  const cardOf = b => {
    const d = DSA.store.data;
    if (b.card && (d.userCards || []).some(c => c && c.id === b.card)) return b.card;
    if (b.builtin) { const c = (d.userCards || []).find(x => x && x.source === b.problem && String(x.front).startsWith("Lesson from my bug: " + b.title)); return c ? c.id : null; }
    return null;
  };
  const plabel = pid => { const p = pid && DSA.course.problem(pid); return p ? [p.source, p.title].filter(Boolean).join(" · ") : pid || ""; };
  /** "34", "LC34", "lc 34", "P0034" → "P0034" when that problem exists; otherwise the text as typed. */
  function problemId(text) {
    const t = String(text || "").trim();
    if (!t) return null;
    if (DSA.course.problem(t.toUpperCase())) return t.toUpperCase();
    const m = /^(?:lc|leetcode)?\s*#?\s*(\d{1,4})$/i.exec(t);
    if (m) { const id = "P" + m[1].padStart(4, "0"); if (DSA.course.problem(id)) return id; }
    return null;
  }

  // ------------------------------------------------------------ the list
  function list(root, ctx) {
    const mine = (DSA.store.data.bugLessons || []).filter(b => b && b.id);
    const cardRow = b => html`<li class="bg-item card" data-testid="bug-item" data-id="${b.id}"><span class="bg-item-icon" aria-hidden="true">${ui.icon("bug")}</span><div class="grow">
        <h2 class="h-sm mb-0"><a href="#/bugs/${b.id}">${b.title || "Lesson from a bug"}</a></h2>
        <p class="muted small mb-1">${[plabel(b.problem) || b.problemText, b.defect ? DSA.metrics.defectLabel(b.defect) : null, `${U.plural((b.steps || []).length, "step")}`, b.builtin ? "built in" : b.createdAt ? `made ${U.fmtDate(b.createdAt, { noWeekday: true })}` : null].filter(Boolean).join(" · ")}</p>
        <code class="bg-line">${b.line}</code></div>${cardOf(b) ? ui.badge("In your review deck", "ok", { icon: "check" }) : ""}</li>`;
    root.innerHTML = String(html`<div class="bg" data-testid="bugs-page">
      ${ui.pageHead({ crumbs: [{ label: "Log and retries", href: "#/log" }, { label: "Lessons from my bugs" }], title: "Lessons from my bugs", lead: "Turn a real bug from your own code into a step-through lesson with predictions, then keep it in your review deck.", actions: html`<a class="btn btn-primary" href="#/bugs/new" data-testid="bug-new">${ui.icon("plus")}New lesson from a bug</a>` })}
      <ul class="list-plain bg-list" role="list">${cardRow(BUILTIN)}${mine.map(cardRow)}</ul>
      ${mine.length ? "" : html`<p class="muted small mt-3">The first lesson is your own LeetCode 34 midpoint bug. Build the next one from the defect log: pick a miss, find its first wrong state, and replay it here.</p>`}</div>`);
  }

  // ------------------------------------------------------------ the builder
  function stepFields(s, i) {
    return html`<li class="bg-step-edit card card-soft" data-step-index="${i}"><div class="split"><h3 class="h-sm mb-0">Step ${i + 1}</h3><span class="cluster">
        <button type="button" class="btn btn-ghost btn-sm" data-act="up" data-i="${i}" aria-label="Move step ${i + 1} up"${i === 0 ? raw(" disabled") : ""}>${ui.icon("arrow-up")}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="down" data-i="${i}" aria-label="Move step ${i + 1} down">${ui.icon("arrow-down")}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="remove" data-i="${i}" aria-label="Remove step ${i + 1}">${ui.icon("trash")}</button></span></div>
      ${ui.field({ id: `bs-state-${i}`, type: "textarea", rows: 2, label: "The state", hint: "What the learner sees: the variables before the line runs.", value: s.state || "", attrs: { "data-f": "state", maxlength: 400 } })}
      ${ui.field({ id: `bs-q-${i}`, type: "textarea", rows: 2, label: "The question", hint: "Ask for a prediction: a value, a branch, the next bounds.", value: s.question || "", attrs: { "data-f": "question", maxlength: 300 } })}
      ${ui.field({ id: `bs-a-${i}`, type: "textarea", rows: 3, label: "The answer", value: s.answer || "", attrs: { "data-f": "answer", maxlength: 600 } })}
      ${ui.check({ id: `bs-w-${i}`, label: "This step shows the first wrong state", checked: !!s.wrong })}</li>`;
  }
  function builder(root, id, ctx) {
    const existing = id ? get(id) : null;
    if (id && (!existing || existing.builtin)) { DSA.router.go(existing ? "#/bugs/" + id : "#/bugs", { replace: true }); return; }
    const b = existing ? U.clone(existing) : { title: "", problem: "", line: "", input: "", expected: "", observed: "", first: "", cause: "", fix: "", test: "", defect: "", steps: [{ state: "", question: "", answer: "" }, { state: "", question: "", answer: "" }] };
    let steps = (b.steps || []).map(s => Object.assign({}, s));
    if (!steps.length) steps = [{ state: "", question: "", answer: "" }];
    const defects = (DSA.C.taxonomy && DSA.C.taxonomy.defects) || [];
    root.innerHTML = String(html`<div class="bg bg-builder" data-testid="bug-builder">
      ${ui.pageHead({ crumbs: [{ label: "Lessons from my bugs", href: "#/bugs" }, { label: existing ? "Edit" : "New lesson" }], title: existing ? "Edit the lesson from your bug" : "A lesson from your bug", lead: "Fill in what happened, then write two to five steps that replay it until the first wrong state appears. Every step asks for a prediction before it reveals the answer." })}
      <form class="form stack-lg" id="bug-form" novalidate data-testid="bug-form">
        <section class="card" aria-labelledby="bf-what"><h2 id="bf-what" class="h-md">The bug</h2><div class="stack">
          ${ui.field({ id: "bf-title", label: "Title", required: true, value: b.title, placeholder: "The binary search that could run forever", attrs: { maxlength: 90, "data-testid": "bf-title" } })}
          <div class="field-row">${ui.field({ id: "bf-problem", label: "Problem", optional: true, hint: "A course id or a LeetCode number, for example P0034 or 34.", value: b.problem || b.problemText || "", attrs: { maxlength: 80, autocomplete: "off" } })}
            ${ui.field({ id: "bf-defect", type: "select", label: "Defect category", value: b.defect || "", options: [{ value: "", label: "Choose…" }].concat(defects.map(d => ({ value: d.id, label: d.label }))) })}</div>
          ${ui.field({ id: "bf-line", label: "The buggy line", required: true, value: b.line, placeholder: "int mid = left = (right - left) / 2;", cls: "bg-mono", attrs: { maxlength: 200, spellcheck: "false", autocomplete: "off", "data-testid": "bf-line" } })}
          ${ui.field({ id: "bf-input", label: "The input", value: b.input, attrs: { maxlength: 200 } })}
          <div class="field-row">${ui.field({ id: "bf-expected", label: "Expected output", value: b.expected, attrs: { maxlength: 200 } })}${ui.field({ id: "bf-observed", label: "Observed output", value: b.observed, attrs: { maxlength: 200 } })}</div>
          ${ui.field({ id: "bf-first", type: "textarea", rows: 2, label: "The first wrong state", required: true, hint: "The earliest point where a value differs from what it should be.", value: b.first, attrs: { maxlength: 400, "data-testid": "bf-first" } })}
          ${ui.field({ id: "bf-cause", type: "textarea", rows: 2, label: "The cause", value: b.cause, attrs: { maxlength: 400 } })}
          ${ui.field({ id: "bf-fix", label: "The fix", required: true, value: b.fix, placeholder: "int mid = left + (right - left) / 2;", cls: "bg-mono", attrs: { maxlength: 200, spellcheck: "false", autocomplete: "off", "data-testid": "bf-fix" } })}
          ${ui.field({ id: "bf-test", type: "textarea", rows: 2, label: "A separating test", hint: "An input that the buggy version fails and the fixed version passes.", value: b.test, attrs: { maxlength: 400 } })}
        </div></section>
        <section class="card" aria-labelledby="bf-steps"><h2 id="bf-steps" class="h-md">The steps</h2><p class="muted small">A state and a question each; the answer is revealed after the prediction.</p>
          <ol class="list-plain stack" id="bf-step-list" role="list">${steps.map(stepFields)}</ol>
          <button type="button" class="btn btn-secondary mt-3" data-act="add" data-testid="bf-add-step">${ui.icon("plus")}Add a step</button></section>
        <div class="btn-row"><button type="submit" class="btn btn-primary btn-lg" data-testid="bf-save">${ui.icon("check")}${existing ? "Save the lesson" : "Make the lesson"}</button><a class="btn btn-ghost" href="${existing ? "#/bugs/" + existing.id : "#/bugs"}">Cancel</a></div>
        <p class="field-error" id="bf-err" hidden>${ui.icon("alert")}<span></span></p>
      </form></div>`);
    const form = root.querySelector("#bug-form");
    const readSteps = () => Array.from(form.querySelectorAll("[data-step-index]")).map(li => ({ state: li.querySelector('[data-f="state"]').value.trim(), question: li.querySelector('[data-f="question"]').value.trim(), answer: li.querySelector('[data-f="answer"]').value.trim(), wrong: li.querySelector('input[type="checkbox"]').checked }));
    const redrawSteps = focusSel => { const ol = form.querySelector("#bf-step-list"); ol.innerHTML = String(html`${steps.map(stepFields)}`); ui.enhance(ol); const f = focusSel && form.querySelector(focusSel); if (f) f.focus(); };
    U.on(form, "click", "[data-act]", (e, btn) => {
      steps = readSteps();
      const i = +btn.dataset.i, act = btn.dataset.act;
      if (act === "add") { if (steps.length >= 8) { ui.toast("Eight steps is the most: keep the replay short.", "info"); return; } steps.push({ state: "", question: "", answer: "" }); redrawSteps(`#bs-state-${steps.length - 1}`); ui.announce(`Step ${steps.length} added.`); }
      else if (act === "remove") { if (steps.length <= 1) { ui.toast("A lesson needs at least one step.", "info"); return; } steps.splice(i, 1); redrawSteps(`#bs-state-${Math.max(0, i - 1)}`); ui.announce(`Step ${i + 1} removed.`); }
      else if (act === "up" && i > 0) { [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]; redrawSteps(`[data-act="up"][data-i="${i - 1}"]`); }
      else if (act === "down" && i < steps.length - 1) { [steps[i + 1], steps[i]] = [steps[i], steps[i + 1]]; redrawSteps(`[data-act="down"][data-i="${i + 1}"]`); }
    }, { signal: ctx.signal });
    U.on(form, "submit", e => {
      e.preventDefault();
      const v = id2 => form.querySelector(id2).value.trim();
      const need = [["#bf-title", "Give the lesson a title."], ["#bf-line", "Paste the buggy line."], ["#bf-first", "Name the first wrong state."], ["#bf-fix", "Write the fixed line."]];
      let bad = null;
      for (const [sel, msg] of need) { const el = form.querySelector(sel); if (!el.value.trim()) { ui.fieldError(el, msg); bad = bad || el; } else ui.fieldError(el, null); }
      const st = readSteps().filter(s => s.state || s.question || s.answer);
      const err = form.querySelector("#bf-err");
      const incomplete = st.findIndex(s => !s.state || !s.question || !s.answer);
      if (!st.length || incomplete >= 0) { err.hidden = false; err.querySelector("span").textContent = !st.length ? "Write at least one step: a state, a question and its answer." : `Step ${incomplete + 1} needs a state, a question and an answer.`; bad = bad || form.querySelector(`#bs-state-${Math.max(0, incomplete)}`); }
      else err.hidden = true;
      if (bad) { bad.focus(); ui.announce("Please complete the highlighted fields."); return; }
      const pidText = v("#bf-problem"), pid = problemId(pidText);
      const rec = {
        title: clip(v("#bf-title"), 90), problem: pid, problemText: pid ? null : clip(pidText, 80) || null, line: clip(v("#bf-line"), 200), input: clip(v("#bf-input"), 200),
        expected: clip(v("#bf-expected"), 200), observed: clip(v("#bf-observed"), 200), first: clip(v("#bf-first"), 400), cause: clip(v("#bf-cause"), 400),
        fix: clip(v("#bf-fix"), 200), test: clip(v("#bf-test"), 400), defect: v("#bf-defect") || null,
        steps: st.map(s => Object.assign({ state: clip(s.state, 400), question: clip(s.question, 300), answer: clip(s.answer, 600) }, s.wrong ? { wrong: true } : {}))
      };
      let newId = existing ? existing.id : null;
      DSA.store.update(d => {
        d.bugLessons = Array.isArray(d.bugLessons) ? d.bugLessons : [];
        if (existing) {
          const x = d.bugLessons.find(y => y && y.id === existing.id);
          Object.assign(x, rec);
          const c = (d.userCards || []).find(y => y && y.id === x.card);
          if (c) { c.front = clip(CARD_FRONT(x), 600); c.back = clip(CARD_BACK(x), 600); c.source = x.problem || null; }
          else x.card = DSA.sched.pure.makeCard(d, { front: CARD_FRONT(x), back: CARD_BACK(x), source: x.problem || null });
        } else {
          const x = Object.assign({ id: U.uid("bug") }, rec, { createdAt: U.todayISO() });
          x.card = DSA.sched.pure.makeCard(d, { front: CARD_FRONT(x), back: CARD_BACK(x), source: x.problem || null });
          d.bugLessons.push(x);
          newId = x.id;
        }
      }, { reason: "bug-lesson", now: true });
      ui.toast(existing ? "Lesson saved; its review card is updated." : "Lesson made and added to your review deck.", "ok");
      DSA.router.go("#/bugs/" + newId);
    }, { signal: ctx.signal });
  }

  // ------------------------------------------------------------ the step-through page
  function lesson(root, id, ctx) {
    const b = get(id);
    if (!b) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Lessons from my bugs", href: "#/bugs" }, { label: "Not found" }], title: "Lesson not found", lead: "It may have been deleted." })}${ui.empty({ icon: "bug", level: 2, title: "Pick a lesson", actions: html`<a class="btn btn-primary" href="#/bugs">Lessons from my bugs</a>` })}`);
      return;
    }
    const steps = b.steps || [];
    const res = steps.map(() => null);                 // per step: { given, match }
    let at = 0;
    const isLc34 = b.problem === "P0034" && /left\s*=\s*\(\s*right\s*-\s*left\s*\)/.test(b.line || "");
    const card = cardOf(b);
    const cardState = card && DSA.store.data.cards[card];
    root.innerHTML = String(html`<div class="bg bg-lesson" data-testid="bug-lesson" data-id="${b.id}">
      ${ui.pageHead({ crumbs: [{ label: "Lessons from my bugs", href: "#/bugs" }, { label: b.title }], eyebrow: [b.problem ? plabel(b.problem) : b.problemText, b.defect ? DSA.metrics.defectLabel(b.defect) : null].filter(Boolean).join(" · ") || "Lesson from my bug", title: b.title,
        lead: "Commit to a prediction before each reveal: write it down, then compare.", actions: b.builtin ? null : html`<a class="btn btn-secondary btn-sm" href="#/bugs/${b.id}/edit" data-testid="bug-edit">${ui.icon("edit")}Edit</a><button type="button" class="btn btn-ghost btn-sm" data-act="delete" data-testid="bug-delete">${ui.icon("trash")}Delete</button>` })}
      <section class="card bg-facts" aria-labelledby="bl-facts"><h2 id="bl-facts" class="h-md">What happened</h2>
        ${b.problem ? html`<p>Problem: <a href="#/problem/${b.problem}">${plabel(b.problem)}</a>. The line from your attempt:</p>` : html`<p>The line from your attempt:</p>`}
        ${ui.codeBlock(b.line, "java", { lines: false, title: "The buggy line" })}
        <dl class="meta-list mt-3">${b.input ? html`<dt>Input</dt><dd>${b.input}</dd>` : ""}${b.expected ? html`<dt>Expected</dt><dd>${b.expected}</dd>` : ""}${b.observed ? html`<dt>Observed</dt><dd>${b.observed}</dd>` : ""}</dl></section>
      <section class="section" aria-labelledby="bl-steps"><h2 id="bl-steps">Step through it</h2>
        <ol class="bg-steps list-plain" role="list" id="bl-list" data-testid="bug-steps"></ol></section>
      <section class="section card bg-end" id="bl-end" aria-labelledby="bl-end-h" hidden data-testid="bug-summary"><h2 id="bl-end-h" class="h-md" tabindex="-1">The first wrong state, the cause and the fix</h2>
        <p class="bg-score" id="bl-score" aria-live="polite"></p>
        <dl class="meta-list"><dt>First wrong state</dt><dd>${b.first}</dd>${b.cause ? html`<dt>Cause</dt><dd>${b.cause}</dd>` : ""}</dl>
        ${ui.codeBlock(b.fix, "java", { lines: false, title: "The fix" })}
        ${b.test ? html`<p class="mt-3"><b>Separating test:</b> ${b.test}</p>` : ""}
        <div class="bg-deck mt-3" id="bl-deck">${deckLine(b, card, cardState)}</div>
        <p class="btn-row mt-3"><button type="button" class="btn btn-secondary btn-sm" data-act="again">${ui.icon("reset")}Step through it again</button></p></section>
      ${isLc34 && DSA.widgets && DSA.widgets.engines && DSA.widgets.engines["binary-search/midpoint-bug"] ? html`<details class="disclosure bg-replay mt-4" data-testid="bug-replay"><summary>${ui.icon("chevron")}Replay it in the binary search lab</summary><div class="bg-widget" id="bl-widget"></div></details>` : ""}
    </div>`);
    const listEl = root.querySelector("#bl-list");
    const stepHTML = (s, i) => {
      const r = res[i];
      const revealed = !!r;
      return html`<li class="bg-step card${s.wrong ? " is-wrong" : ""}${revealed ? " is-revealed" : ""}" data-step="${i}" data-testid="bug-step">
        <h3 class="h-sm bg-step-h" tabindex="-1" id="bl-h-${i}">Step ${i + 1} of ${steps.length}</h3>
        <p class="bg-state">${s.state}</p>
        <p class="bg-q"><b>${s.question}</b></p>
        ${revealed ? html`<p class="bg-given small"><span class="muted">Your prediction:</span> ${r.given || "(none: you chose to reveal it)"}</p>
            <div class="bg-answer" id="bl-a-${i}" tabindex="-1">${s.wrong ? html`<p class="bg-flag">${ui.badge("First wrong state", "bad", { icon: "alert" })}</p>` : ""}<p class="mb-0">${s.answer}</p></div>
            ${r.match == null ? html`<div class="cluster mt-2" role="group" aria-label="Did your prediction match?"><span class="small">Did your prediction match?</span><button type="button" class="btn btn-secondary btn-sm" data-act="match" data-i="${i}" data-v="1" data-testid="bug-match-yes">${ui.icon("check")}Yes</button><button type="button" class="btn btn-secondary btn-sm" data-act="match" data-i="${i}" data-v="0" data-testid="bug-match-no">${ui.icon("x")}Not quite</button></div>`
              : html`<p class="small mt-2 mb-0">${r.match ? ui.badge("Matched", "ok", { icon: "check" }) : ui.badge("Not quite: worth a card", "warn", { icon: "alert" })}</p>`}
            ${i === at && r.match != null ? html`<button type="button" class="btn btn-primary btn-sm mt-3" data-act="next" data-testid="bug-next">${i + 1 < steps.length ? html`${ui.icon("arrow-right")}Next step` : html`${ui.icon("check")}See the fix`}</button>` : ""}`
          : html`<div class="field"><label class="label" for="bl-p-${i}">Your prediction</label><textarea class="textarea" id="bl-p-${i}" rows="2" maxlength="400" data-testid="bug-prediction" aria-describedby="bl-ph-${i}"></textarea><p class="hint" id="bl-ph-${i}">Write it before revealing: committing first is what makes the replay stick.</p></div>
            <div class="btn-row"><button type="button" class="btn btn-primary btn-sm" data-act="reveal" data-i="${i}" data-testid="bug-reveal" disabled>${ui.icon("eye")}Reveal</button><button type="button" class="btn btn-ghost btn-sm" data-act="skip" data-i="${i}">I don't know yet: reveal</button></div>`}
      </li>`;
    };
    const draw = focus => {
      listEl.innerHTML = String(html`${steps.slice(0, at + 1).map(stepHTML)}`);
      ui.enhance(listEl);
      if (focus) { const el = root.querySelector(focus); if (el) el.focus(); }
    };
    const finish = () => {
      const end = root.querySelector("#bl-end");
      end.hidden = false;
      const done = res.filter(r => r && r.match != null), right = done.filter(r => r.match).length;
      root.querySelector("#bl-score").textContent = steps.length ? `Your predictions matched on ${right} of ${steps.length} steps.` : "";
      root.querySelector("#bl-end-h").focus();
      end.scrollIntoView({ block: "start" });
    };
    draw();
    U.on(root, "input", "[data-testid='bug-prediction']", (e, ta) => { const btn = ta.closest(".bg-step").querySelector('[data-act="reveal"]'); btn.disabled = !ta.value.trim(); }, { signal: ctx.signal });
    U.on(root, "click", "[data-act]", async (e, btn) => {
      const act = btn.dataset.act, i = +btn.dataset.i;
      if (act === "reveal" || act === "skip") {
        const ta = root.querySelector(`#bl-p-${i}`);
        res[i] = { given: act === "reveal" ? ta.value.trim() : "", match: act === "skip" ? false : null };
        draw(`#bl-a-${i}`);
        ui.announce(`Step ${i + 1} revealed.`);
        if (act === "skip") { const nx = root.querySelector('[data-act="next"]'); if (nx) nx.focus(); }
      } else if (act === "match") {
        res[i].match = btn.dataset.v === "1";
        draw('[data-act="next"]');
      } else if (act === "next") {
        if (at + 1 < steps.length) { at++; draw(`#bl-p-${at}`); }
        else finish();
      } else if (act === "again") {
        for (let k = 0; k < res.length; k++) res[k] = null;
        at = 0; root.querySelector("#bl-end").hidden = true; draw(`#bl-p-0`);
      } else if (act === "add-card") {
        const cid = DSA.sched.makeCard({ front: CARD_FRONT(b), back: CARD_BACK(b), source: b.problem || null });
        if (!b.builtin) DSA.store.update(d => { const x = d.bugLessons.find(y => y && y.id === b.id); if (x) x.card = cid; }, { reason: "bug-lesson" });
        root.querySelector("#bl-deck").innerHTML = String(deckLine(b, cid, DSA.store.data.cards[cid]));
        ui.toast("Added to your review deck: due tomorrow.", "ok");
        const f = root.querySelector("#bl-deck a, #bl-deck button"); if (f) f.focus();
      } else if (act === "delete") {
        const ok = await ui.confirm({ title: "Delete this lesson?", message: `“${b.title}” and its review card will be removed.`, okLabel: "Delete", danger: true });
        if (!ok) return;
        DSA.store.update(d => {
          const x = d.bugLessons.find(y => y && y.id === b.id);
          if (x && x.card) DSA.sched.pure.removeCard(d, x.card);
          d.bugLessons = d.bugLessons.filter(y => y && y.id !== b.id);
        }, { reason: "bug-lesson" });
        ui.toast("Lesson deleted.", "ok");
        DSA.router.go("#/bugs");
      }
    }, { signal: ctx.signal });
    let widget = null;
    const rep = root.querySelector("[data-testid='bug-replay']");
    if (rep) rep.addEventListener("toggle", () => {
      if (!rep.open || widget) return;
      try { widget = DSA.widgets.mount(root.querySelector("#bl-widget"), { widget: "binary-search", engine: "midpoint-bug", input: { nums: [1, 3, 5, 7], target: 7 }, mode: "predict", headingLevel: 3 }); }
      catch (err) { console.warn("DSA: the replay could not be mounted", err); }
    }, { signal: ctx.signal });
    return () => { if (widget) widget.destroy(); };
  }
  function deckLine(b, card, st) {
    if (card) return html`<p class="mb-0" data-testid="bug-in-deck">${ui.icon("check-circle")} In your review deck${st && st.due ? `, next due ${U.fmtDate(st.due)}` : ""}. <a href="#/review">Review cards</a></p>`;
    return html`<p class="mb-2">Keep it: a card asks for the first wrong state and the fix, on the Leitner schedule.</p><button type="button" class="btn btn-secondary btn-sm" data-act="add-card" data-testid="bug-add-card">${ui.icon("plus")}Add to my review deck</button>`;
  }

  function render(root, args, ctx) {
    if (!args[0]) return list(root, ctx);
    if (args[0] === "new") return builder(root, null, ctx);
    if (args[1] === "edit") return builder(root, args[0], ctx);
    return lesson(root, args[0], ctx);
  }
  DSA.router.register("bugs", render, { title: args => (!args[0] ? "Lessons from my bugs" : args[0] === "new" ? "New lesson from a bug" : (get(args[0]) || {}).title || "Lesson from my bug"), nav: "log" });
})();
