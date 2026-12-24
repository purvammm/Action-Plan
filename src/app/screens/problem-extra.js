/* problem-extra.js · the light problem page for extra-bank problems (DSA.C.extras, link only)
 * and for Rail Saathi originals whose full page is not written yet: header, official link,
 * the two hints behind buttons, a self-checked "log an attempt" form that schedules retries
 * like any practice attempt, retry completion in idea and code modes, and notes. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const K = (DSA.problemPage = DSA.problemPage || {});

  K.renderLight = function (root, p, args, ctx) {
    const pid = p.id, mode = K.mode(args[1]), M = K.MODES[mode], sessionId = mode === "idea" || mode === "code" ? null : args[2] || null;
    const hide = () => K.hidesPatterns(mode, args[2]) && !K.attemptsOf(pid, mode, sessionId).length;
    const rec = () => K.rec(pid);
    const st = () => DSA.sched.problemStatus(pid);
    const retry = () => {
      if (!M.retry) return null;
      const want = ctx.params.retry || args[2];
      const all = (DSA.store.data.retries || []).filter(r => r.problem === pid && r.kind === M.retry);
      return all.find(r => r.id === want) || DSA.sched.nextRetry(pid, M.retry) || null;
    };
    const isExtra = p.kind === "extra";
    const title = p.title || pid;
    const hintsSeen = () => rec().xhints | 0;

    function head() {
      const s = st();
      return html`${ui.pageHead({
        crumbs: [{ label: "Problems", href: "#/problems" }, { label: title }],
        eyebrow: [p.source || (isExtra ? "Extra problem" : "Rail Saathi original"), mode !== "practice" ? M.label : null].filter(Boolean).join(" · "),
        title,
        lead: isExtra ? "An extra problem from the bank: the statement and the judge are on the official site. Solve it there, then log the attempt here." : "A Rail Saathi original. Its full page, with tests and a harness, is not written yet."
      })}
      <div class="pp-meta cluster" data-testid="problem-meta">
        ${p.url ? html`<a class="btn btn-secondary btn-sm" href="${p.url}" data-testid="official-link">${ui.icon("external")}Open on ${p.site === "cses" ? "CSES" : p.site === "atcoder" ? "AtCoder" : "LeetCode"}</a>` : ""}
        ${p.difficulty ? ui.badge(p.difficulty, p.difficulty === "Hard" ? "bad" : p.difficulty === "Medium" ? "warn" : "ok") : ""}
        ${p.tier ? ui.badge("Tier " + p.tier, "accent") : ""}
        ${isExtra ? ui.badge("Extra · link only", "neutral", { icon: "link" }) : ""}
        ${K.statusBadge(s.status)}${s.next ? ui.badge(K.retryText(s.next), s.due ? "info" : "neutral", { icon: "calendar" }) : ""}
      </div>
      ${hide() ? html`<p class="pp-hidden-note">${ui.icon("eye")}<span>The pattern is hidden until you log this attempt.</span></p>` : html`<p class="cluster pp-patterns">${K.patternChips(p)}${p.module && DSA.course.module(p.module) ? html`<a class="small" href="#/learn/${p.module}">Taught in M${DSA.course.module(p.module).num} ${DSA.course.module(p.module).title}</a>` : ""}</p>`}
      ${M.integrity ? K.integrity() : ""}
      ${mode !== "practice" ? ui.callout("info", html`<p class="mb-0">${M.text}</p>`, { title: M.label, icon: M.icon }) : ""}`;
    }
    function hintsHTML() {
      const seen = hintsSeen();
      const list = [[1, "Hint 1: a direction", p.hint1], [2, "Hint 2: the key idea", p.hint2]].filter(x => x[2]);
      if (!list.length) return html`<p class="muted">No hints for this problem yet.</p>`;
      return html`<ol class="pp-xhints">${list.map(([n, label, text]) => html`<li class="pp-rung${seen >= n ? " is-shown" : ""}">${seen >= n ? html`<p class="mb-2"><b>${label}</b></p><p class="mb-0" data-testid="extra-hint-${n}">${text}</p>`
        : html`<button type="button" class="btn btn-secondary btn-sm" data-act="xhint" data-level="${n}" data-testid="extra-hint-btn-${n}"${n > seen + 1 ? raw(" disabled") : ""}>${ui.icon("tip")}Show ${label.toLowerCase().replace(/:.*/, "")}</button>${n > seen + 1 ? html` <span class="small muted">after hint ${n - 1}</span>` : ""}`}</li>`)}</ol>
        <p class="small muted mb-0">Hints you open are suggested as the hint level when you log the attempt.</p>`;
    }
    function logHTML() {
      const r = retry();
      if (M.retry) {
        if (!r) return html`<p class="muted mb-0">No ${M.retry} retry is pending for this problem, so nothing is recorded here.</p>`;
        if (r.status) return ui.callout(r.status === "pass" ? "ok" : "warn", html`<p class="mb-0">Recorded on ${U.fmtDate(r.doneAt)}: <b>${r.status}</b>.</p>${done ? K.retryDoneHTML({ pid }, done) : ""}`, { title: "Retry recorded" });
        return html`<form class="form" data-form="xretry" novalidate data-testid="extra-retry">
          <p class="mb-0">${M.retry === "idea" ? "From the statement alone, state the pattern, the invariant or DP state and the complexity (about 3 minutes), then check yourself against your notes and the hints." : "Solve it again from a blank editor on the official site (12–15 minutes)."} Due ${U.fmtDate(r.due)}.</p>
          ${ui.field({ id: "xr-hint", type: "select", label: "Hint level", value: String(Math.min(2, hintsSeen())), options: [0, 1, 2].map(n => ({ value: String(n), label: n ? `Hint ${n}` : "No help" })) })}
          <p class="btn-row"><button type="submit" class="btn btn-primary" name="pass" value="1" data-testid="extra-retry-pass">${ui.icon("check")}Passed (self-checked)</button><button type="submit" class="btn btn-secondary" name="pass" value="0" data-testid="extra-retry-fail">${ui.icon("x")}Failed</button></p></form>`;
      }
      if (saved) return html`${ui.callout("ok", html`<p><b>Logged</b> (self-checked): ${U.plural(saved.attempt.minutes, "minute")}, ${K.outcomeLabel(saved.attempt.outcome)}.</p>${saved.retries.length ? html`<ul class="pp-retries">${saved.retries.map(x => html`<li>${ui.icon(x.kind === "code" ? "code" : "tip")}<span><b>${x.kind === "code" ? "Code retry" : "Idea retry"}</b> on ${U.fmtDate(x.due)} <span class="muted">(${U.relDay(x.due)})</span></span></li>`)}</ul>` : html`<p class="mb-0">No retries for this kind of attempt.</p>`}`, { title: "Attempt logged", icon: "check-circle" })}`;
      const defects = (DSA.C.taxonomy && DSA.C.taxonomy.defects) || [];
      const outs = (DSA.C.taxonomy && DSA.C.taxonomy.outcomes) || [];
      const seen = hintsSeen();
      return html`<form class="form" data-form="xlog" novalidate data-testid="extra-log">
        <div class="field-row">${ui.field({ id: "xl-minutes", type: "number", label: "Minutes", required: true, attrs: { min: 1, max: 240, "data-testid": "extra-minutes" } })}
          ${ui.field({ id: "xl-hint", type: "select", label: "Hint level", value: String(seen), options: [{ value: "0", label: "No help" }, { value: "1", label: "Hint 1" }, { value: "2", label: "Hint 2" }, { value: "4", label: "Read a solution" }] })}</div>
        <fieldset><legend class="label">Outcome</legend><div class="checks">${outs.map(o => html`<label class="check"><input type="radio" name="outcome" value="${o.id}"${o.id === (seen ? "hinted" : "clean") ? raw(" checked") : ""}><span>${o.label}</span></label>`)}</div></fieldset>
        ${ui.field({ id: "xl-defect", type: "select", label: "Defect category", value: "", options: [{ value: "", label: "None" }].concat(defects.map(d => ({ value: d.id, label: d.label }))) })}
        <p class="pp-db-result"><b>Result:</b> ${ui.badge("Self-checked", "neutral")} <span class="small muted">The official judge ran your code, so this page cannot verify it.</span></p>
        <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="extra-save">${ui.icon("check")}Log the attempt and schedule retries</button></p></form>`;
    }
    let saved = null, done = null;
    const parts = { head, hints: hintsHTML, log: logHTML };
    root.innerHTML = String(html`<div class="pp pp-light" data-testid="problem-light"><div data-x="head">${head()}</div>
        ${!isExtra && p.brief ? html`<section class="pp-section"><h2>The problem</h2><p>${p.brief}</p></section>` : ""}
        <section class="pp-section" id="hints" aria-labelledby="x-hints"><h2 id="x-hints">Hints</h2><div data-x="hints">${hintsHTML()}</div></section>
        <section class="pp-section" id="log" aria-labelledby="x-log"><h2 id="x-log">${M.retry ? (M.retry === "idea" ? "Idea retry" : "Code retry") : "Log an attempt"}</h2><div data-x="log">${logHTML()}</div></section>
        <section class="pp-section" id="notes" aria-labelledby="x-notes"><h2 id="x-notes">Notes</h2>${ui.field({ id: "pp-notes", type: "textarea", rows: 4, label: "Your notes on this problem", hint: "Saved as you type. Every note is also in Notes.", value: K.notesValue(pid), attrs: { "data-testid": "notes" } })}<p class="small muted" data-notes-status aria-live="polite"></p></section>
      </div>`);
    function paint(names) {
      for (const n of names) { const el = root.querySelector(`[data-x="${n}"]`); if (el) { el.innerHTML = String(parts[n]()); ui.enhance(el); } }
    }
    U.on(root, "click", "[data-act=xhint]", (e, b) => {
      const n = +b.dataset.level;
      K.updateRec(pid, r => { r.xhints = Math.max(r.xhints | 0, n); r.seen = true; }, "hint");
      paint(["hints", "log"]);
      const shown = root.querySelector(`[data-testid="extra-hint-${n}"]`); if (shown) { shown.tabIndex = -1; shown.focus({ preventScroll: true }); }
      ui.announce(`Hint ${n} is shown.`);
    }, { signal: ctx.signal });
    U.on(root, "submit", "[data-form=xlog]", e => {
      e.preventDefault();
      const f = e.target, mEl = f.querySelector("#xl-minutes"), minutes = Math.round(+mEl.value);
      if (!(minutes >= 1 && minutes <= 240)) { ui.fieldError(mEl, "Enter the minutes, from 1 to 240."); mEl.focus(); return; }
      const outcome = (f.querySelector("input[name=outcome]:checked") || {}).value || "clean";
      saved = DSA.sched.recordAttempt({ problem: pid, minutes, hint: +f.querySelector("#xl-hint").value || 0, outcome, defect: f.querySelector("#xl-defect").value || null, stages: [], mode: mode === "idea" || mode === "code" ? "practice" : mode, sessionId, result: { source: "self" }, extra: isExtra });
      paint(["head", "log"]);
      const box = root.querySelector("#log .callout"); if (box) { box.tabIndex = -1; box.focus(); }
      ui.announce(`Attempt logged. ${U.plural(saved.retries.length, "retry", "retries")} scheduled.`);
    }, { signal: ctx.signal });
    U.on(root, "submit", "[data-form=xretry]", e => {
      e.preventDefault();
      const r = retry(); if (!r) return;
      const pass = e.submitter ? e.submitter.value === "1" : true;
      done = DSA.sched.complete(r.id, { pass, hint: +e.target.querySelector("#xr-hint").value || 0, result: { source: "self" } });
      paint(["head", "log"]);
      ui.announce(done.mastered ? "Passed. The problem is mastered." : pass ? "Pass recorded." : "Fail recorded. The schedule restarts.");
    }, { signal: ctx.signal });
    K.bindNotes(root, pid, ctx.signal);
    ctx.title(title);
  };
})();
