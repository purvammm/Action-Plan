/* lesson-trace.js · the prediction-first trace of a pattern lesson (brief A6.6, A8):
 *   1. the visualiser (DSA.widgets.mount) on lesson.trace.input in Predict mode. Every committed
 *      prediction adds to state.widgetLog[key] ({ right, wrong, last }); the end of a pass sets
 *      state.lessons[lid].trace = { done, right, wrong, total, at }; a missed prediction becomes a
 *      review card (DSA.sched.makeCard via DSA.learn.makeCardOnce) with the state, the question
 *      and the answer, so the miss comes back in the spaced review.
 *   2. the second input (lesson.trace.second) as a trace table the learner fills in by hand,
 *      without the visualiser: the rows are the engine's own states for that input (the steps
 *      that record every column), each cell is checked tolerantly (DSA.quiz.matchCell), and the
 *      answers can be revealed after a first check. Saved as state.lessons[lid].trace.table =
 *      { right, total, at }. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});
  const MAX_ROWS = 30;

  const keyOf = tr => tr.widget + "/" + tr.engine;
  const engineOf = tr => (DSA.widgets && DSA.widgets.engines && DSA.widgets.engines[keyOf(tr)]) || null;
  const charsOf = tr => { const e = engineOf(tr); return new Set((e && e.spec && e.spec.chars) || []); };
  const fmt = (v, ch) => (DSA.widgets && DSA.widgets._h ? DSA.widgets._h.fmt(v, { char: ch }) : DSA.quiz.fmtValue(v, { char: ch }));
  const canon = v => (DSA.widgets && DSA.widgets._h ? DSA.widgets._h.canon(v) : JSON.stringify(v));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);

  /**
   * tableRows(trace.widget/engine, input, columns) → { ok, code, rows: [{ subgoal, vars }], missing }
   * The steps that record every column (or, when none does, the steps with the most columns),
   * without consecutive repeats: one row per state the learner writes down.
   */
  L.traceTableRows = function (tr, input, columns) {
    const W = DSA.widgets;
    if (!W || !W.trace || !engineOf(tr)) return { ok: false, reason: "engine" };
    const t = W.trace(keyOf(tr), input);
    if (!t.ok) return { ok: false, reason: "input", errors: t.errors };
    const count = s => columns.filter(c => has(s.vars, c)).length;
    let best = 0;
    for (const s of t.steps) best = Math.max(best, count(s));
    if (!best) return { ok: false, reason: "columns" };
    const rows = [];
    let prev = null;
    for (const s of t.steps) {
      if (count(s) !== best) continue;
      const sig = columns.map(c => (has(s.vars, c) ? canon(s.vars[c]) : "·")).join("|");
      if (sig === prev) continue;
      prev = sig;
      rows.push({ subgoal: s.subgoal, vars: s.vars, line: s.line });
    }
    return { ok: true, code: t.code, rows: rows.slice(0, MAX_ROWS), truncated: rows.length > MAX_ROWS, missing: columns.filter(c => !rows.some(r => has(r.vars, c))) };
  };

  // ------------------------------------------------------------ markup
  L.traceHTML = function (lesson) {
    const c = lesson.content, tr = c.trace;
    const st = L.lessonState(lesson.id).trace || {};
    const last = st.done ? html`<p class="ln-trace-last" data-trace-last>${ui.icon("check-circle")}<span>Your last full pass: ${st.right} of ${st.total || (st.right || 0) + (st.wrong || 0)} predictions right${st.at ? ` (${U.fmtShort(st.at)})` : ""}.</span></p>` : html`<p class="ln-trace-last" data-trace-last hidden></p>`;
    const W = DSA.widgets;
    const body = !W || !W.mount
      ? ui.callout("warn", html`<p class="mb-0">The visualisers are not in this build, so this trace cannot run here.</p>`, { title: "Visualiser not available" })
      : html`<div class="ln-trace-mount" data-trace-mount data-testid="trace-widget"></div>`;
    return html`${L.prose(tr.intro)}
      <p class="ln-trace-how">${ui.icon("tip")}<span>Answer each question before the step is revealed. Every missed prediction becomes a review card, so the step comes back in your spaced review.</span></p>
      ${last}${body}
      <p class="ln-trace-cards" data-trace-cards aria-live="polite" hidden></p>`;
  };

  L.traceTableHTML = function (lesson) {
    const tr = lesson.content.trace, sec = tr.second;
    const cols = (sec.columns || []).map(String);
    const res = L.traceTableRows(tr, sec.input, cols);
    const inputLine = html`<p class="ln-tt-input"><b>Input:</b> <code>${L.inputText(sec.input)}</code></p>`;
    if (!res.ok) {
      const why = res.reason === "engine" ? "The table is checked against the visualiser's own states, and that visualiser is not in this build."
        : res.reason === "input" ? `The second input cannot be traced: ${(res.errors || []).map(e => e.message).join(" ")}`
        : "None of the table's columns is recorded by the visualiser.";
      return html`${L.prose(sec.intro)}${inputLine}<p class="ln-tt-cols"><b>Columns:</b> ${cols.map(x => html`<code>${x}</code> `)}</p>${ui.callout("info", html`<p class="mb-0">${why}</p>`, { title: "Not checkable here" })}`;
    }
    const prev = (L.lessonState(lesson.id).trace || {}).table;
    const chars = charsOf(tr);
    const subs = new Set(res.rows.map(r => r.subgoal));
    const head = html`<thead><tr><th scope="col">Row</th>${cols.map(c => html`<th scope="col"><code>${c}</code></th>`)}</tr></thead>`;
    const body = res.rows.map((r, ri) => html`<tr><th scope="row"><span class="ln-tt-n">${ri + 1}</span>${subs.size > 1 ? html`<span class="ln-tt-sub">${r.subgoal}</span>` : ""}</th>${cols.map((c, ci) => has(r.vars, c)
      ? html`<td><input class="input input-sm ln-tt-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Row ${ri + 1}, ${c}" data-r="${ri}" data-c="${ci}" data-testid="trace-cell-${ri}-${ci}"></td>`
      : html`<td class="ln-tt-na"><span aria-hidden="true">—</span><span class="sr-only">not recorded in this row</span></td>`)}</tr>`);
    const answers = html`<div class="table-wrap" role="region" aria-label="The recorded states"><table class="table table-compact ln-tt-table ln-tt-key"><caption class="sr-only">The answers: the recorded states for this input</caption>${head}<tbody>${res.rows.map((r, ri) => html`<tr><th scope="row">${ri + 1}</th>${cols.map(c => html`<td><code>${has(r.vars, c) ? fmt(r.vars[c], chars.has(c)) : "—"}</code></td>`)}</tr>`)}</tbody></table></div>`;
    return html`${L.prose(sec.intro)}${inputLine}
      <details class="disclosure ln-tt-code"><summary>${ui.icon("chevron")}The method you are tracing</summary>${ui.codeBlock(res.code, "java", { title: "Java" })}</details>
      <form class="ln-tt" data-form="trace-table" novalidate data-testid="trace-table">
        <p class="ln-tt-help">Fill one row per state: ${subs.size === 1 ? html`each time the loop reaches <i>${[...subs][0]}</i>` : "each row is labelled with its step"}. Write values as Java would print them (lists as <code>[1, 2]</code>, maps as <code>{0=1}</code>); spaces do not matter.</p>
        <div class="table-wrap"><table class="table table-compact ln-tt-table"><caption class="sr-only">Trace table for ${L.inputText(sec.input)}: ${res.rows.length} rows, columns ${cols.join(", ")}</caption>${head}<tbody>${body}</tbody></table></div>
        ${res.truncated ? html`<p class="small muted">The table shows the first ${MAX_ROWS} states.</p>` : ""}
        <p class="btn-row mt-3 mb-0"><button type="submit" class="btn btn-primary" data-testid="trace-check">${ui.icon("check")}<span>Check the table</span></button><button type="button" class="btn btn-secondary" data-act="tt-reveal" data-testid="trace-reveal"${prev ? "" : raw(" hidden")}>${ui.icon("eye")}<span>Show the answers</span></button></p>
        <div class="ln-tt-result" data-tt-result data-testid="trace-result" aria-live="polite">${prev ? html`<p class="small muted mb-0">Your last check: ${prev.right} of ${prev.total} cells right${prev.at ? ` (${U.fmtShort(prev.at)})` : ""}.</p>` : ""}</div>
      </form>
      <div class="ln-tt-answers" data-tt-answers data-testid="trace-answers" hidden><p class="ln-tt-answers-title"><b>The recorded states</b> (from the same engine as the visualiser, which mirrors a Java method checked by a real run)</p>${answers}</div>
      <div class="print-only" data-tt-print><p><b>Answers</b></p>${answers}</div>`;
  };

  // ------------------------------------------------------------ behaviour
  L.bindTrace = function (root, lesson, signal) {
    const lid = lesson.id, tr = lesson.content.trace;
    const key = keyOf(tr);
    const cleanups = [];
    const mountEl = root.querySelector("[data-trace-mount]");
    const W = DSA.widgets;
    if (mountEl && W && W.mount) {
      let made = 0;
      const cardsLine = root.querySelector("[data-trace-cards]");
      const chars = charsOf(tr);
      let handle = null;
      const missCard = e => {
        const steps = handle ? handle.steps : [];
        const prev = steps[e.step - 1], step = steps[e.step];
        if (!step || !step.ask) return;
        const a = step.ask;
        const title = (engineOf(tr) && engineOf(tr).spec.title) || key;
        const input = handle.state().input;
        const vars = prev ? Object.keys(prev.vars).map(k => `${k} = ${fmt(prev.vars[k], chars.has(k))}`).join(", ") : "";
        const strip = s => String(s || "").replace(/`/g, "");
        const answer = a.kind === "number" ? String(a.answer).replace(/^-/, "−") : strip(a.answer);
        const front = `Trace: ${title}\nInput: ${L.inputText(input)}\n${vars ? `State before the step: ${vars}\n` : ""}${strip(a.prompt)}`;
        const back = `${answer}.${a.why ? " " + strip(a.why) : ""}${step.note ? "\n" + strip(step.note) : ""}`;
        try {
          const r = L.makeCardOnce({ front, back, source: lid });
          if (!r.existed) made++;
        } catch (err) { console.error("DSA: the review card for a missed prediction could not be made", err); return; }
        if (cardsLine) {
          cardsLine.hidden = false;
          cardsLine.innerHTML = String(html`${ui.icon("plus")}<span>${made ? html`${made === 1 ? "One missed prediction has" : `${made} missed predictions have`} become review cards, due tomorrow. <a href="#/review">Open the review</a>.` : "That miss is already in your review deck."}</span>`);
        }
      };
      handle = W.mount(mountEl, {
        widget: tr.widget, engine: tr.engine, input: tr.input, mode: "predict", headingLevel: 3,
        onEvent(e) {
          if (e.type === "prediction") {
            DSA.store.update(d => {
              const w = (d.widgetLog[key] = Object.assign({ right: 0, wrong: 0 }, d.widgetLog[key]));
              if (e.correct) w.right = (w.right | 0) + 1; else w.wrong = (w.wrong | 0) + 1;
              w.last = U.todayISO();
            }, { reason: "widget" });
            if (!e.correct) missCard(e);
          } else if (e.type === "complete") {
            L.updateLesson(lid, r => { r.trace = Object.assign({}, r.trace, { done: true, right: e.right, wrong: e.wrong, total: e.total, pass: e.pass, at: U.todayISO() }); }, "trace");
            const last = root.querySelector("[data-trace-last]");
            if (last) { last.hidden = false; last.innerHTML = String(html`${ui.icon("check-circle")}<span>This pass: ${e.right} of ${e.total} predictions right${e.wrong ? `. Review the ${e.wrong === 1 ? "miss" : e.wrong + " misses"} tomorrow.` : ": every one."}</span>`); }
          }
        }
      });
      cleanups.push(() => handle.destroy());
    }

    // the trace table
    const form = root.querySelector("form[data-form=trace-table]");
    if (form) {
      const sec = tr.second, cols = (sec.columns || []).map(String);
      const res = L.traceTableRows(tr, sec.input, cols);
      const result = form.querySelector("[data-tt-result]"), revealBtn = form.querySelector("[data-act=tt-reveal]");
      const answersBox = root.querySelector("[data-tt-answers]");
      U.on(form, "submit", e => {
        e.preventDefault();
        if (!res.ok) return;
        let right = 0, total = 0, empty = 0;
        for (const inp of form.querySelectorAll(".ln-tt-in")) {
          const r = res.rows[+inp.dataset.r], c = cols[+inp.dataset.c];
          const v = DSA.quiz.matchCell(inp.value, r.vars[c]);
          total++;
          const td = inp.closest("td");
          td.classList.remove("is-right", "is-wrong", "is-empty");
          inp.removeAttribute("aria-invalid");
          const old = td.querySelector(".ln-tt-mark");
          if (old) old.remove();
          if (v === true) { right++; td.classList.add("is-right"); }
          else { if (v === null) empty++; td.classList.add(v === null ? "is-empty" : "is-wrong"); inp.setAttribute("aria-invalid", "true"); }
          td.insertAdjacentHTML("beforeend", `<span class="ln-tt-mark">${String(ui.icon(v === true ? "check" : "x"))}<span class="sr-only">${v === true ? "right" : v === null ? "empty" : "not right"}</span></span>`);
        }
        L.updateLesson(lid, r => { r.trace = Object.assign({}, r.trace, { table: { right, total, at: U.todayISO() } }); }, "trace");
        result.innerHTML = String(right === total
          ? ui.callout("ok", html`<p class="mb-0">All ${total} cells match the recorded states.</p>`, { title: "The whole table is right" })
          : html`<p class="ln-tt-score"><b>${right} of ${total} cells are right.</b> ${empty ? `${empty} ${empty === 1 ? "is" : "are"} still empty. ` : ""}The marked cells differ from the recorded states: trace those rows again, or show the answers.</p>`);
        revealBtn.hidden = false;
        ui.announce(`${right} of ${total} cells right.`);
        const firstBad = form.querySelector(".ln-tt-in[aria-invalid=true]");
        if (firstBad && right < total) firstBad.focus();
      }, { signal });
      U.on(form, "click", "[data-act=tt-reveal]", () => {
        answersBox.hidden = false;
        const pr = root.querySelector("[data-tt-print]");
        if (pr) pr.remove();
        answersBox.setAttribute("tabindex", "-1");
        answersBox.focus();
        requestAnimationFrame(() => ui.markScrollable(answersBox));
        ui.announce("The recorded states are shown below the table.");
      }, { signal });
    }
    return () => { for (const c of cleanups) { try { c(); } catch (e) { console.error(e); } } };
  };
})();
