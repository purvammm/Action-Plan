/* problem-debrief.js · the debrief form of the problem page (brief A6.9) and the two retry
 * flows: the idea retry (about 3 minutes from the statement alone, then compare with the
 * insight card and mark pass or fail) and the code-retry finish (pass from the verified
 * RESULT line, hint level, minutes). Saving a debrief records the attempt
 * (DSA.sched.pure.recordAttempt: attempts, problem status, retries), the insight in
 * state.insights, adds the insight card "ins:<pid>" to the deck, and shows the dates. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const K = (DSA.problemPage = DSA.problemPage || {});
  const MAXLEN = 300;
  const OUTCOME_SHORT = { clean: "Clean", hinted: "Hinted", read: "Read the solution", failed: "Failed" };

  /** The outcome the form suggests from what happened during the attempt. */
  K.suggestOutcome = function (lv, result) {
    if (!lv) return "clean";
    if (lv.level >= 4) return "read";
    if (result && result.full) return lv.level ? "hinted" : "clean";
    if (lv.stopReason === "cap" || (result && !result.full)) return (lv.after || 0) >= 4 ? "read" : "failed";
    return lv.level ? "hinted" : "clean";
  };
  const outcomes = () => (DSA.C.taxonomy && DSA.C.taxonomy.outcomes) || ["clean", "hinted", "read", "failed"].map(id => ({ id, label: OUTCOME_SHORT[id] }));
  const lastStage = lv => { const e = lv && lv.ladder.slice().reverse().find(x => x.stage); return e ? e.stage : ""; };

  function retryList(list) {
    const today = U.todayISO();
    if (!list || !list.length) return html`<p class="mb-0">No retries: this kind of attempt does not schedule any.</p>`;
    return html`<ul class="pp-retries">${list.map(r => html`<li>${ui.icon(r.kind === "code" ? "code" : "tip")}<span><b>${r.kind === "code" ? "Code retry" : "Idea retry"}</b> on ${U.fmtDate(r.due)} <span class="muted">(${U.relDay(r.due, today)}${r.offset ? `, +${r.offset} days` : ""})</span></span></li>`)}</ul>`;
  }

  function form(page, manual) {
    const p = page.p, lv = page.live(), rec = page.rec();
    const result = K.currentResult(page);
    const minutes = lv ? Math.max(1, K.minutes(K.elapsedMs(lv))) : "";
    const level = lv ? lv.level : 0;
    const outcome = K.suggestOutcome(lv, result);
    const ins = Object.assign({}, p.insight || {}, DSA.store.data.insights[page.pid] || {});
    const course = p.insight || null;
    const defects = (DSA.C.taxonomy && DSA.C.taxonomy.defects) || [];
    const ins4 = [["trigger", "Trigger", "The cue in the statement that should make you think of this technique"], ["technique", "Technique", "The pattern and the data structure"], ["invariant", "Invariant", "What stays true after every step"], ["trap", "Trap", "The mistake to avoid next time"]];
    return html`<form class="form pp-debrief-form" data-form="debrief" novalidate data-testid="debrief-form">
      ${manual ? html`<p class="pp-manual">${ui.icon("edit")}<span>Logging an attempt without the timer (self-checked unless a verified RESULT line is on this page).</span></p>` : ""}
      <div class="field-row">
        ${ui.field({ id: "db-minutes", name: "minutes", type: "number", label: "Minutes", value: minutes, required: true, hint: lv ? "From the attempt clock; change it if you kept working." : "How long the attempt took.", attrs: { min: 1, max: 240, inputmode: "numeric", "data-testid": "debrief-minutes" } })}
        ${ui.field({ id: "db-hint", name: "hint", type: "select", label: "Hint level reached", value: String(level), options: [0, 1, 2, 3, 4].map(n => ({ value: String(n), label: K.levelLabel(n) })), hint: lv ? "From the ladder log." : null, attrs: { "data-testid": "debrief-hint" } })}
      </div>
      <fieldset class="pp-outcome"><legend class="label">Outcome</legend><div class="checks">${outcomes().map(o => html`<label class="check"><input type="radio" name="outcome" value="${o.id}"${o.id === outcome ? raw(" checked") : ""} data-testid="outcome-${o.id}"><span>${o.label}</span></label>`)}</div></fieldset>
      <div class="field-row">
        ${ui.field({ id: "db-defect", name: "defect", type: "select", label: "Defect category", value: "", hint: "The main reason for a miss or a bug, if there was one.", options: [{ value: "", label: "None" }].concat(defects.map(d => ({ value: d.id, label: d.label }))) })}
        ${ui.field({ id: "db-stage", name: "stage", type: "select", label: "Stage where you were stuck", value: lastStage(lv), hint: lv && lastStage(lv) ? "The last stage you logged on the ladder." : null, options: [{ value: "", label: "I was not stuck" }].concat(K.stages().map(s => ({ value: s.id, label: s.label }))) })}
      </div>
      <p class="pp-db-result"><b>Result:</b> ${result ? html`${ui.badge(K.resultLabel(result), result.full ? "ok" : "warn", { icon: result.full ? "check" : "alert" })}` : html`${ui.badge("Self-checked", "neutral")} <span class="small muted">Paste a RESULT line under <a href="#run">Run it locally</a> to record a verified result.</span>`}</p>
      <fieldset class="pp-insight-form"><legend class="label">Insight card</legend>
        <p class="hint">${DSA.store.data.insights[page.pid] ? "Your card from last time. Sharpen it in your own words: you will review it later." : "Prefilled from the course's card. Rewrite it in your own words: you will review this card later."}</p>
        <div class="pp-ins-grid">${ins4.map(([k, label, hint]) => ui.field({ id: "db-" + k, name: k, type: "textarea", rows: 3, label, hint, value: ins[k] || "", attrs: { maxlength: MAXLEN } }))}</div>
        ${course ? html`<details class="disclosure"><summary>${ui.icon("chevron")}Compare with the course's card</summary><dl class="meta-list pp-course-card">${ins4.map(([k, label]) => (course[k] ? html`<dt>${label}</dt><dd>${course[k]}</dd>` : ""))}</dl></details>` : ""}
      </fieldset>
      <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="debrief-save">${ui.icon("check")}Save the debrief and schedule retries</button>${manual ? html`<button type="button" class="btn btn-ghost" data-act="manual-cancel">Cancel</button>` : ""}</p>
    </form>`;
  }

  function savedHTML(page, out) {
    const a = out.attempt;
    const card = DSA.store.data.cards["ins:" + page.pid];
    const back = K.sessionLink(page.sessionId);
    return ui.callout("ok", html`<p><b>Saved:</b> ${U.plural(a.minutes, "minute")}, ${a.hint ? `hint level ${a.hint}` : "no hints"}, ${K.outcomeLabel(a.outcome)}, ${K.resultLabel(a.result)}.</p>
      <p class="mb-2"><b>Retries scheduled</b></p>${retryList(out.retries)}
      ${card ? html`<p>Your insight card is in the review deck: next review ${U.fmtDate(card.due)} (${U.relDay(card.due)}).</p>` : ""}
      <p class="btn-row mb-0">${back ? html`<a class="btn btn-secondary btn-sm" href="${back.href}">${ui.icon("arrow-left")}Back to ${back.label}</a>` : ""}<a class="btn btn-ghost btn-sm" href="#/problems">Problem bank</a><a class="btn btn-ghost btn-sm" href="#/today">Today</a></p>`, { title: "Debrief saved", icon: "check-circle" });
  }

  K.debriefHTML = function (page) {
    if (page.M.retry === "code") return K.codeFinishHTML(page);
    const phase = page.phase();
    if (page.saved) return html`<div data-testid="debrief-saved">${savedHTML(page, page.saved)}</div>${page.manual ? form(page, true) : html`<p class="btn-row mt-3"><button type="button" class="btn btn-ghost btn-sm" data-act="manual">${ui.icon("plus")}Log another attempt without the timer</button></p>`}`;
    if (phase === "ended") return form(page, false);
    if (phase === "live") return html`<p>When you are done, stop the clock: the form appears here, prefilled from the ladder and the harness result.</p><p class="btn-row"><button type="button" class="btn btn-secondary" data-act="finish">${ui.icon("check")}Finish and debrief</button></p>`;
    if (page.manual) return form(page, true);
    const last = page.lastAttempt();
    const st = page.status();
    return html`${last ? html`<div class="card card-soft pp-last-card"><p class="card-eyebrow">Last attempt</p><p class="mb-2">${U.fmtDate(last.date)} · ${U.plural(last.minutes || 0, "minute")} · ${K.levelLabel(last.hint | 0)} · <b>${K.outcomeLabel(last.outcome)}</b> · ${K.resultLabel(last.result)}</p>${st.next ? html`<p class="mb-0">${ui.icon("calendar")} Next: ${K.retryText(st.next)}</p>` : html`<p class="mb-0 muted">No retry pending.</p>`}</div>` : html`<p>The debrief records an attempt and schedules its retries. Start the attempt above; the form appears when you stop the clock.</p>`}
      <p class="btn-row mt-3"><button type="button" class="btn btn-ghost btn-sm" data-act="manual" data-testid="debrief-manual">${ui.icon("plus")}Log an attempt without the timer</button></p>`;
  };

  K.bindDebrief = function (page) {
    const { root, signal, pid } = page;
    U.on(root, "click", "[data-act=manual], [data-act=manual-cancel]", (e, b) => {
      page.manual = b.dataset.act === "manual";
      page.refresh(["debrief"]);
      const f = root.querySelector("#debrief input, #debrief button"); if (f) f.focus();
    }, { signal });
    U.on(root, "submit", "[data-form=debrief]", e => {
      e.preventDefault();
      const f = e.target;
      const minutesEl = f.querySelector("#db-minutes");
      const minutes = Math.round(+minutesEl.value);
      if (!(minutes >= 1 && minutes <= 240)) { ui.fieldError(minutesEl, "Enter the minutes, from 1 to 240."); minutesEl.focus(); return; }
      ui.fieldError(minutesEl, null);
      const outcome = (f.querySelector("input[name=outcome]:checked") || {}).value || "clean";
      const hint = +f.querySelector("#db-hint").value || 0;
      const lv = page.live();
      const result = K.currentResult(page);
      const rec = page.rec();
      const six = page.sixValues();
      const insight = {};
      for (const k of ["trigger", "technique", "invariant", "trap"]) { const v = String(f.querySelector("#db-" + k).value || "").trim().slice(0, MAXLEN); if (v) insight[k] = v; }
      const attempt = {
        id: lv ? lv.id : U.uid("att"), problem: pid, date: lv ? lv.date : U.todayISO(), minutes, hint, outcome,
        defect: f.querySelector("#db-defect").value || null,
        stages: lv ? lv.ladder.filter(x => x.stage).map(x => x.stage) : [],
        stuck: f.querySelector("#db-stage").value || null,
        mode: page.mode, sessionId: page.sessionId || null,
        result: result ? { passed: result.passed, total: result.total, pattern: result.pattern, source: "local" } : { source: "self" },
        handOk: !!(rec.gate && rec.gate.ok && rec.gate.by === "match"),
        gateTries: rec.gate ? rec.gate.tries | 0 : 0,
        seenBefore: !!page.seenBefore(),
        timed: !!lv
      };
      if (Object.keys(six).length) attempt.six = six;
      if (lv) attempt.ladder = lv.ladder.map(x => [x.level, x.min, x.stage || null, x.kind === "stop" ? 2 : x.asked ? 1 : x.declined ? -1 : 0]);
      let out;
      try {
        out = DSA.store.update(d => {
          const res = DSA.sched.pure.recordAttempt(d, attempt);
          if (Object.keys(insight).length) d.insights[pid] = insight;
          DSA.sched.pure.addCards(d, ["ins:" + pid]);
          const r = d.problems[pid];
          if (r.live && r.live.result) r.lastRun = r.live.result;
          delete r.live;
          return res;
        }, { reason: "attempt", now: true });
      } catch (err) {
        console.error("DSA: the debrief could not be saved", err);
        ui.toast("The debrief could not be saved: " + err.message, "bad");
        return;
      }
      DSA.drafts.delete(pid + "#six").catch(() => {});
      page.saved = out; page.manual = false; page.question = null;
      page.refresh(["debrief", "ladder", "bar", "header", "six", "solution", "run"]);
      ui.announce(`Debrief saved. ${U.plural(out.retries.length, "retry", "retries")} scheduled.`);
      const box = root.querySelector('[data-testid="debrief-saved"]');
      if (box) { box.scrollIntoView({ block: "center" }); box.tabIndex = -1; box.focus({ preventScroll: true }); }
    }, { signal });
  };

  // ------------------------------------------------------------ code retry: finish
  K.codeFinishHTML = function (page) {
    const r = page.retry();
    if (!r) return html`<p class="mb-0">No code retry is pending for this problem, so this is practice only and nothing is recorded. Retries are scheduled by debriefs.</p>`;
    if (r.status) return ui.callout(r.status === "pass" ? "ok" : "warn", html`<p class="mb-0">This code retry was recorded on ${U.fmtDate(r.doneAt)}: <b>${r.status === "pass" ? "passed" : "failed"}</b>${r.hint ? `, with ${K.levelLabel(r.hint).toLowerCase()}` : ""}.</p>${page.done ? doneHTML(page, page.done) : ""}`, { title: "Code retry recorded" });
    const phase = page.phase(), lv = page.live();
    if (phase !== "live" && phase !== "ended") return html`<p>Due ${U.fmtDate(r.due)}. Start the clock above, write the solution from the stub, run the harness and paste the RESULT line; then record the retry here.</p>`;
    const result = K.currentResult(page);
    const pass = result ? (result.full ? "pass" : "fail") : "";
    return html`<form class="form" data-form="code-finish" novalidate data-testid="code-finish">
      <p class="pp-db-result"><b>Result:</b> ${result ? ui.badge(K.resultLabel(result), result.full ? "ok" : "warn") : html`${ui.badge("Self-checked", "neutral")} <span class="small muted">No verified RESULT line yet.</span>`}</p>
      <fieldset><legend class="label">Did the retry pass?</legend><div class="checks">
        <label class="check"><input type="radio" name="pass" value="pass"${pass === "pass" ? raw(" checked") : ""} data-testid="retry-pass"><span>Passed: all tests, from a blank editor</span></label>
        <label class="check"><input type="radio" name="pass" value="fail"${pass === "fail" ? raw(" checked") : ""} data-testid="retry-fail"><span>Failed: the schedule restarts (idea +1, +3, code +7, +30)</span></label></div></fieldset>
      <div class="field-row">${ui.field({ id: "cr-minutes", type: "number", label: "Minutes", value: lv ? Math.max(1, K.minutes(K.elapsedMs(lv))) : "", attrs: { min: 1, max: 240 } })}
        ${ui.field({ id: "cr-hint", type: "select", label: "Hint level reached", value: String(lv ? lv.level : 0), options: [0, 1, 2, 3, 4].map(n => ({ value: String(n), label: K.levelLabel(n) })) })}</div>
      <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="retry-record">${ui.icon("check")}Record the code retry</button></p></form>`;
  };
  function doneHTML(page, res) {
    return html`${res.mastered ? html`<p class="pp-mastered">${ui.icon("star")}<b>Mastered.</b> The last retry of the schedule passed without hints.</p>` : ""}
      ${res.restarted && res.restarted.length ? html`<p class="mb-2">The schedule restarts from today:</p>${retryList(res.restarted)}` : ""}
      ${res.extended ? html`<p class="mb-2">A hinted pass of the last retry adds one more:</p>${retryList([res.extended])}` : ""}
      ${!res.mastered && !(res.restarted || []).length && !res.extended ? (() => { const n = DSA.sched.pending(page.pid); return n.length ? html`<p class="mb-0">Next: ${K.retryText(n[0])}.</p>` : ""; })() : ""}`;
  }
  K.retryDoneHTML = doneHTML;

  K.bindCodeFinish = function (page) {
    const { root, signal, pid } = page;
    U.on(root, "submit", "[data-form=code-finish]", e => {
      e.preventDefault();
      const f = e.target, r = page.retry();
      if (!r || r.status) return;
      const choice = f.querySelector("input[name=pass]:checked");
      if (!choice) { ui.toast("Choose passed or failed first.", "warn"); f.querySelector("input[name=pass]").focus(); return; }
      const result = K.currentResult(page);
      const res = DSA.store.update(d => {
        const out = DSA.sched.pure.complete(d, r.id, { pass: choice.value === "pass", hint: +f.querySelector("#cr-hint").value || 0, minutes: +f.querySelector("#cr-minutes").value || 0, result: result ? { passed: result.passed, total: result.total, pattern: result.pattern, source: "local" } : { source: "self" } });
        const pr = d.problems[pid];
        if (pr && pr.live) { if (pr.live.result) pr.lastRun = pr.live.result; delete pr.live; }
        return out;
      }, { reason: "retries", now: true });
      page.done = res;
      page.refresh(["debrief", "ladder", "bar", "header", "solution"]);
      ui.announce(res.mastered ? "Code retry passed. The problem is mastered." : res.retry.status === "pass" ? "Code retry passed." : "Code retry failed. The schedule restarts.");
    }, { signal });
  };

  // ------------------------------------------------------------ idea retry
  K.ideaHTML = function (page) {
    const r = page.retry(), p = page.p;
    const fields = [["pattern", "The pattern", "Which technique, and the cue in the statement that points to it"], ["invariant", "The invariant or DP state", "What stays true after every step, or what a table cell means"], ["complexity", "The complexity", "Time and space, from the constraints"]];
    const mine = DSA.store.data.insights[page.pid];
    const st = page.ideaState;
    const head = r ? (r.status ? ui.callout(r.status === "pass" ? "ok" : "warn", html`<p class="mb-0">Recorded on ${U.fmtDate(r.doneAt)}: <b>${r.status === "pass" ? "pass" : "fail"}</b>.</p>${page.done ? doneHTML(page, page.done) : ""}`, { title: "Idea retry recorded" })
      : html`<p>Due ${U.fmtDate(r.due)}${U.diffDays(U.todayISO(), r.due) > 0 ? html` <span class="badge badge-warn">early: due ${U.relDay(r.due)}</span>` : ""}. Work from the statement alone; the comparison opens when you are ready.</p>`)
      : html`<p class="muted">No idea retry is pending for this problem, so this is practice only and nothing is recorded.</p>`;
    const ins = Object.assign({}, p.insight || {});
    const compare = st.compared ? html`<div class="pp-compare" data-testid="idea-compare">
        <div class="grid-2">${mine ? html`<div class="card card-soft"><p class="card-eyebrow">Your insight card</p><dl class="meta-list">${["trigger", "technique", "invariant", "trap"].map(k => (mine[k] ? html`<dt>${k[0].toUpperCase() + k.slice(1)}</dt><dd>${mine[k]}</dd>` : ""))}</dl></div>` : ""}
          <div class="card card-soft"><p class="card-eyebrow">The course's card</p><dl class="meta-list">${["trigger", "technique", "invariant", "trap"].map(k => (ins[k] ? html`<dt>${k[0].toUpperCase() + k.slice(1)}</dt><dd>${ins[k]}</dd>` : ""))}<dt>Patterns</dt><dd>${(p.patterns || []).map(DSA.course.patternName).join(", ")}</dd></dl></div></div>
        ${p.target ? html`<details class="disclosure"><summary>${ui.icon("chevron")}The target complexity</summary><div class="prose">${raw(p.target)}</div></details>` : ""}
        ${r && !r.status ? html`<p class="label mt-3">Did you state the pattern, the invariant or state, and the complexity correctly?</p><p class="btn-row"><button type="button" class="btn btn-primary" data-act="idea-pass" data-testid="idea-pass">${ui.icon("check")}Pass</button><button type="button" class="btn btn-secondary" data-act="idea-fail" data-testid="idea-fail">${ui.icon("x")}Fail: restart the schedule</button></p>` : ""}
      </div>` : "";
    return html`${head}
      <div class="pp-idea-clock"><span class="pp-clock" data-idea-clock role="timer" aria-label="Time left">${U.formatClock(Math.ceil(st.left / 1000))}</span><button type="button" class="btn btn-secondary btn-sm" data-act="idea-timer" data-testid="idea-timer">${ui.icon(st.running ? "pause" : "play")}${st.running ? "Pause" : st.left < 180000 ? "Resume" : "Start the 3 minutes"}</button></div>
      <form class="form" data-form="idea" novalidate>${fields.map(([k, label, hint]) => ui.field({ id: "idea-" + k, type: "textarea", rows: 2, label, hint, value: st.answer[k] || "", attrs: { maxlength: MAXLEN, "data-idea": k } }))}
        ${st.compared ? "" : html`<p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="idea-compare-btn">${ui.icon("eye")}Compare with the insight card</button></p>`}</form>
      ${compare}`;
  };
  K.bindIdea = function (page) {
    const { root, signal } = page;
    let iv = null;
    const st = page.ideaState;
    const paint = () => { const c = root.querySelector("[data-idea-clock]"); if (c) c.textContent = U.formatClock(Math.ceil(st.left / 1000)); };
    const stopTimer = () => { if (iv) clearInterval(iv); iv = null; st.running = false; };
    U.on(root, "input", "[data-idea]", (e, t) => { st.answer[t.dataset.idea] = t.value.slice(0, MAXLEN); }, { signal });
    U.on(root, "click", "[data-act=idea-timer]", () => {
      if (st.running) { st.left = Math.max(0, st.endAt - Date.now()); stopTimer(); page.refresh(["idea"]); return; }
      if (st.left <= 0) st.left = 180000;
      st.running = true; st.endAt = Date.now() + st.left;
      iv = setInterval(() => {
        st.left = Math.max(0, st.endAt - Date.now()); paint();
        if (!st.left) { stopTimer(); page.refresh(["idea"]); ui.announce("Three minutes are up. Compare with the insight card."); }
      }, 250);
      page.refresh(["idea"]);
      ui.announce("Three minutes: start.");
    }, { signal });
    U.on(root, "submit", "[data-form=idea]", e => {
      e.preventDefault();
      if (st.running) { st.left = Math.max(0, st.endAt - Date.now()); stopTimer(); }
      st.compared = true;
      page.refresh(["idea", "header"]);
      const c = root.querySelector('[data-testid="idea-compare"]'); if (c) { c.tabIndex = -1; c.focus(); }
    }, { signal });
    U.on(root, "click", "[data-act=idea-pass], [data-act=idea-fail]", (e, b) => {
      const r = page.retry();
      if (!r || r.status) return;
      const answer = {};
      for (const [k, v] of Object.entries(st.answer)) if (String(v || "").trim()) answer[k] = String(v).trim().slice(0, MAXLEN);
      const res = DSA.sched.complete(r.id, { pass: b.dataset.act === "idea-pass", hint: 0, minutes: Math.max(1, Math.round((180000 - st.left) / 60000)), answer: Object.keys(answer).length ? answer : undefined });
      page.done = res;
      page.refresh(["idea", "header"]);
      ui.announce(res.mastered ? "Pass recorded. The problem is mastered." : res.retry.status === "pass" ? "Pass recorded." : "Fail recorded. The schedule restarts from today.");
    }, { signal });
    return stopTimer;
  };
})();
