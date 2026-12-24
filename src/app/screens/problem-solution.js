/* problem-solution.js · the solution on the problem page, revealed one part at a time (brief A6.7):
 * the subgoal steps, the Java code, the correctness argument, the complexity derivation, the
 * trace table recorded from a real Java 21 run, the wrong versions (changed lines against the
 * reference, the separating test with both recorded outputs, the defect category, the
 * explanation and the verification), the variations and the explain-aloud script with a
 * two-minute timer. Also the revision view (insight card, invariant, traps, complexity).
 * Parts are built only when revealed, so the page itself renders fast. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const K = (DSA.problemPage = DSA.problemPage || {});

  K.solutionParts = function (p) {
    const out = [];
    (p.steps || []).forEach((s, i) => out.push({ id: "step-" + (i + 1), label: `Step ${i + 1}: ${s.label}`, kind: "step", step: s }));
    if (p.code) out.push({ id: "code", label: "The Java code", kind: "code" });
    if (p.correctness) out.push({ id: "correct", label: "Why it is correct", kind: "html", html: p.correctness });
    if (p.complexity) out.push({ id: "cost", label: "Complexity", kind: "html", html: p.complexity });
    if (p.run && p.run.trace) out.push({ id: "trace", label: "A trace recorded from a real run", kind: "trace" });
    (p.wrong || []).forEach((w, i) => out.push({ id: "wrong-" + w.id, label: `Wrong version ${i + 1}: ${w.label}`, kind: "wrong", w, i }));
    if ((p.variations || []).length || (p.related || []).length) out.push({ id: "variations", label: "Variations", kind: "variations" });
    if (p.explain) out.push({ id: "explain", label: "Explain it aloud", kind: "explain" });
    return out;
  };

  // ------------------------------------------------------------ line diff (LCS)
  /** [{ t: " " | "-" | "+", a: line number in ref, b: line number in bug, text }] */
  K.lineDiff = function (refText, bugText) {
    const A = String(refText || "").replace(/\s+$/, "").split("\n"), B = String(bugText || "").replace(/\s+$/, "").split("\n");
    const n = A.length, m = B.length;
    const w = m + 1, T = new Uint16Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * w + j] = A[i].trimEnd() === B[j].trimEnd() ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]);
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i].trimEnd() === B[j].trimEnd()) { out.push({ t: " ", a: i + 1, b: j + 1, text: B[j] }); i++; j++; }
      else if (T[(i + 1) * w + j] >= T[i * w + j + 1]) { out.push({ t: "-", a: i + 1, text: A[i] }); i++; }
      else { out.push({ t: "+", b: j + 1, text: B[j] }); j++; }
    }
    while (i < n) { out.push({ t: "-", a: i + 1, text: A[i] }); i++; }
    while (j < m) { out.push({ t: "+", b: j + 1, text: B[j] }); j++; }
    return out;
  };
  function diffHTML(ref, bug, title) {
    const rows = K.lineDiff(ref, bug);
    const changed = rows.filter(r => r.t !== " ").length;
    const same = rows.length - changed;
    if (!changed) return html`<p class="muted">The code is identical to the reference.</p>`;
    if (same < changed) return html`<p class="small muted">A different approach, so here is the whole version:</p>${ui.codeBlock(bug, "java", { title })}`;
    const keep = new Set();
    rows.forEach((r, k) => { if (r.t !== " ") for (let d = -2; d <= 2; d++) keep.add(k + d); });
    const hl = ui.highlightLines(rows.map(r => r.text).join("\n"), "java");
    let body = "", last = -1;
    rows.forEach((r, k) => {
      if (!keep.has(k)) return;
      if (last >= 0 && k > last + 1) body += `<span class="line pp-gap" aria-hidden="true">⋯</span>`;
      last = k;
      const cls = r.t === "-" ? " pp-del" : r.t === "+" ? " pp-add" : "";
      const mark = r.t === "-" ? "−" : r.t === "+" ? "+" : " ";
      const sr = r.t === "-" ? "Reference line, removed: " : r.t === "+" ? "Wrong version, added: " : "";
      body += `<span class="line${cls}"><span class="pp-dmark" aria-hidden="true">${mark}</span>${sr ? `<span class="sr-only">${sr}</span>` : ""}${hl[k] || ""}</span>`;
    });
    return raw(`<figure class="code pp-diff" aria-label="${esc(title)}: changed lines against the reference"><div class="code-head"><span class="code-title">${esc(title)}</span><span class="code-lang">− reference · + this version</span></div><pre><code>${body}</code></pre></figure>`);
  }

  // ------------------------------------------------------------ parts
  const javaShort = s => { const m = /version "([^"]+)"/.exec(String(s || "")); return m ? "Java " + m[1] : "Java 21"; };
  K.recordedLabel = p => html`<p class="pp-recorded">${ui.icon("terminal")}<span><b>Recorded from a real Java 21 run</b>${p.run && p.run.java ? html` (${javaShort(p.run.java)}${p.run.ranAt ? `, ${U.fmtDate(p.run.ranAt.slice(0, 10), { noWeekday: true })}` : ""})` : ""}</span></p>`;
  function traceHTML(p) {
    const tr = p.run.trace;
    const cols = [];
    for (const r of tr.rows || []) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
    return html`${K.recordedLabel(p)}
      <p><b>Input:</b> <code>${K.fmtInput(p, tr.input, 400)}</code></p>
      ${p.traceNote ? html`<div class="prose">${raw(p.traceNote)}</div>` : ""}
      ${ui.table({ caption: "Trace table recorded from the reference solution", compact: true, maxHeight: "420px", columns: cols.map((k, i) => ({ key: k, label: k, rowHeader: i === 0 })), rows: (tr.rows || []).map(r => Object.fromEntries(cols.map(k => [k, r[k] == null ? "" : String(r[k])]))) })}
      ${tr.returned != null ? html`<p class="mb-0"><b>Returned:</b> <code>${K.clip(String(tr.returned), 300)}</code>${tr.truncated ? html` <span class="muted small">(the table shows the first ${tr.rows.length} rows)</span>` : ""}</p>` : ""}`;
  }
  K.wrongHTML = function (p, w, opts = {}) {
    const st = K.separatingTest(p, w);
    const isPerf = st && st.kind === "perf";
    const io = text => text.length > 160 ? html`<pre class="pp-io pp-io-long" tabindex="0" aria-label="Test data">${text}</pre>` : html`<pre class="pp-io">${text}</pre>`;
    const testRows = st ? html`<dl class="meta-list pp-sep">
        <dt>${isPerf ? "Test" : "Input"}</dt><dd>${isPerf ? html`${st.label}: ${st.input} (limit ${U.fmtNum(st.limitMs)} ms; generated inside the harness)` : st.raw ? io(st.input) : html`<code>${st.input}</code>`}</dd>
        <dt>Reference</dt><dd>${isPerf ? "passes within the limit" : w.referenceOutput != null && w.referenceOutput !== "" ? html`<code>${K.fmtOutput(w.referenceOutput)}</code>` : st.expected != null ? (st.raw ? io(st.expected) : html`<code>${st.expected}</code>`) : "passes"}</dd>
        <dt>This version</dt><dd>${w.buggyOutput != null && w.buggyOutput !== "" ? html`<code class="bad-text">${K.fmtOutput(w.buggyOutput)}</code>` : "fails this test in the recorded run"}</dd>
      </dl>` : "";
    const verified = w.verified ? html`<p class="pp-verified">${ui.icon("check-circle")}<span><b>Verified:</b> the reference passes this test and this version fails it${w.fullSuite ? html` (on the whole suite this version passes ${w.fullSuite.replace("/", " of ")})` : ""}.${w.stressCaught ? html` The stress test also catches it, after ${U.plural(w.stressCaught, "random input")}.` : ""}</span></p>` : html`<p class="pp-unverified">${ui.icon("alert")}<span>Not verified by a Java run yet.</span></p>`;
    const head = html`<p class="cluster pp-wrong-tags">${ui.badge(K.defectLabel(w.defect), "warn", { icon: "bug" })}${w.verified ? ui.badge("Verified by a Java run", "ok", { icon: "check" }) : ""}</p>`;
    if (opts.compact) return html`${head}<div class="prose">${raw(w.why || "")}</div>${testRows}`;
    return html`${head}
      ${p.code && w.code ? diffHTML(p.code, w.code, `Wrong version ${opts.n || ""}`.trim()) : ""}
      <details class="disclosure pp-sep-disc"><summary>${ui.icon("chevron")}Predict first: which small input breaks it? Then show the separating test</summary>
        ${testRows}<div class="prose">${raw(w.why || "")}</div>${verified}
      </details>`;
  };
  function partBody(page, part) {
    const p = page.p;
    if (part.kind === "step") return html`<div class="prose">${raw(part.step.html || "")}</div>`;
    if (part.kind === "code") return html`${ui.codeBlock(p.code, "java", { title: K.fileName(p) })}<p class="small muted">The reference solution, compiled and tested with Java 21 (${U.plural(K.expectedTotal(p), "test")} in the suite). Trace lines used for the recording are removed.</p>`;
    if (part.kind === "html") return html`<div class="prose">${raw(part.html)}</div>`;
    if (part.kind === "trace") return traceHTML(p);
    if (part.kind === "wrong") return K.wrongHTML(p, part.w, { n: part.i + 1 });
    if (part.kind === "variations") return html`${(p.variations || []).length ? html`<ul class="pp-vars">${p.variations.map(v => html`<li class="prose">${raw(v)}</li>`)}</ul>` : ""}
      ${(p.related || []).length ? html`<p class="mb-2"><b>Related problems</b></p><ul class="pp-related">${p.related.map(id => { const href = DSA.course.problem(id) ? "#/problem/" + id : null; return html`<li>${href ? html`<a href="${href}">${DSA.course.label(id)}</a>` : id}</li>`; })}</ul>` : ""}`;
    if (part.kind === "explain") return html`<div class="prose">${raw(p.explain)}</div>
      <div class="pp-say" data-say><p class="pp-say-title">${ui.icon("interview")}Say it aloud for two minutes, as if to an interviewer: what you checked first, the idea, the invariant, the complexity and the tests you would run.</p>
        <p class="pp-say-row"><span class="pp-say-clock" data-say-clock role="timer" aria-label="Speaking time left">2:00</span><button type="button" class="btn btn-secondary btn-sm" data-act="say" data-testid="say-aloud">${ui.icon("play")}Start the two minutes</button></p></div>
      ${(p.followups || []).length ? html`<h4 class="pp-h4">Likely follow-up questions</h4>${p.followups.map(f => html`<details class="disclosure pp-follow"><summary>${ui.icon("chevron")}${f.q}</summary><p>${f.a}</p></details>`)}` : ""}`;
    return "";
  }

  // ------------------------------------------------------------ the section
  /** Why the solution is closed, or null when it is open. */
  K.solutionLock = function (page) {
    const phase = page.phase(), lv = page.live();
    if (!page.gateOk()) return { why: "gate" };
    if (phase === "review" || phase === "ended") return null;
    if (phase === "live") return lv.level >= 4 ? null : { why: "live" };
    if (page.M.hide) return { why: "submit" };
    return page.rec().peeked ? null : { why: "fresh" };
  };
  K.solutionHTML = function (page) {
    const p = page.p, parts = K.solutionParts(p);
    if (!parts.length) return html`<p class="muted">This problem's solution is not written yet.</p>`;
    const lock = K.solutionLock(page);
    if (lock) {
      const L = page.L();
      const msg = {
        gate: html`The solution unlocks after you <a href="#gate">work the hand example</a>.`,
        live: (() => {
          const off4 = L.offers.find(o => o.level === 4);
          if (L.maxLevel < 4) return html`The solution opens when the attempt ends${L.stop != null ? html` (at ${U.formatClock(L.stop * 60)} at the latest)` : ""}.`;
          return off4 ? html`The full solution opens at ${U.formatClock(off4.at * 60)} on the ladder, or when the attempt ends. Reading it earlier counts as hint level 4.`
            : html`The full solution opens when the attempt ends. Reading it earlier counts as hint level 4.`;
        })(),
        submit: html`The solution opens after you submit this attempt (stop the clock and save the debrief).`,
        fresh: html`Start the attempt and the solution opens on the time ladder. You can also read it now without an attempt; the problem then counts as seen.`
      }[lock.why];
      const btn = lock.why === "live" && L.maxLevel >= 4 ? html`<button type="button" class="btn btn-secondary" data-act="ask" data-level="4" data-testid="read-solution">${ui.icon("eye")}Read the solution now</button>`
        : lock.why === "fresh" ? html`<button type="button" class="btn btn-secondary" data-act="peek" data-testid="peek-solution">${ui.icon("eye")}Read it without an attempt</button>` : "";
      return html`<div class="pp-locked" data-testid="solution-locked">${ui.icon("lock")}<div><p class="mb-2">${msg}</p><p class="small muted">${U.plural(parts.length, "part")} in all: ${parts.slice(0, 3).map(x => x.label.replace(/^Step \d+: /, "")).join(", ")} and more.</p>${btn ? html`<p class="btn-row mb-0">${btn}</p>` : ""}</div></div>`;
    }
    const shown = U.clamp(page.rec().sol | 0, page.M.worked ? 1 : 0, parts.length);
    const first = Math.max(1, shown);
    const items = parts.slice(0, first).map((part, i) => html`<li class="pp-part" id="sol-${part.id}" data-part="${i + 1}"><h3 class="pp-part-title" tabindex="-1"><span class="pp-part-n">${i + 1}</span>${part.label}</h3>${partBody(page, part)}</li>`);
    const nextPart = parts[first];
    return html`<ol class="pp-parts" data-testid="solution-parts">${items}</ol>
      <div class="pp-sol-nav"><p class="small muted mb-0" aria-live="polite">Part ${first} of ${parts.length}${nextPart ? `. Next: ${nextPart.label}` : ". That is the whole solution."}</p>
      ${nextPart ? html`<p class="btn-row mb-0"><button type="button" class="btn btn-primary" data-act="sol-next" data-testid="solution-next">${ui.icon("arrow-down")}Show the next part</button><button type="button" class="btn btn-ghost" data-act="sol-all">Show all the remaining parts</button></p>` : ""}</div>`;
  };

  K.bindSolution = function (page) {
    const { root, signal, pid } = page;
    let sayTimer = null;
    U.on(root, "click", "[data-act=sol-next], [data-act=sol-all], [data-act=peek], [data-act=say]", (e, b) => {
      const act = b.dataset.act;
      if (act === "peek") {
        K.updateRec(pid, r => { r.peeked = true; r.seen = true; r.sol = Math.max(r.sol | 0, 1); }, "solution");
        page.refresh(["solution", "header", "six"]);
        ui.announce("The solution is open. This problem now counts as seen.");
        const h = root.querySelector("#solution .pp-part-title"); if (h) h.focus();
        return;
      }
      if (act === "say") {
        const box = b.closest("[data-say]"), clock = box.querySelector("[data-say-clock]");
        if (sayTimer) { clearInterval(sayTimer); sayTimer = null; b.innerHTML = String(html`${ui.icon("play")}Start the two minutes`); clock.textContent = "2:00"; ui.announce("Stopped."); return; }
        const end = Date.now() + 120000;
        b.innerHTML = String(html`${ui.icon("x")}Stop`);
        ui.announce("Two minutes: start speaking.");
        sayTimer = setInterval(() => {
          const left = Math.max(0, end - Date.now());
          clock.textContent = U.formatClock(Math.ceil(left / 1000));
          if (!left) { clearInterval(sayTimer); sayTimer = null; b.innerHTML = String(html`${ui.icon("reset")}Again`); ui.announce("Two minutes are up."); ui.toast("Two minutes are up. How did it go? Note what you missed.", "info"); }
        }, 250);
        return;
      }
      const parts = K.solutionParts(page.p);
      const cur = Math.max(1, page.rec().sol | 0);
      const next = act === "sol-all" ? parts.length : Math.min(parts.length, cur + 1);
      K.updateRec(pid, r => { r.sol = next; }, "solution");
      page.refresh(["solution"]);
      const target = root.querySelector(`#solution [data-part="${act === "sol-all" ? cur + 1 : next}"] .pp-part-title`);
      if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ block: "start", behavior: U.reducedMotion() ? "auto" : "smooth" }); }
      ui.announce(act === "sol-all" ? "All parts are shown." : `Part ${next}: ${parts[next - 1].label}`);
    }, { signal });
    return () => { if (sayTimer) clearInterval(sayTimer); };
  };

  // ------------------------------------------------------------ revision mode
  K.revisionHTML = function (page) {
    const p = page.p, mine = DSA.store.data.insights[page.pid];
    const ins = Object.assign({}, p.insight, mine);
    const rows = [["Trigger", ins.trigger], ["Technique", ins.technique], ["Invariant", ins.invariant], ["Trap", ins.trap]].filter(r => r[1]);
    return html`<section class="pp-rev rev-only" aria-labelledby="pp-rev-title" data-testid="revision-view">
      <h2 id="pp-rev-title">${ui.icon("bolt")}Revision</h2>
      <p class="muted">Revision mode shows only the insight card, the invariant, the traps and the complexity. Turn it off with ⚡ for the full page.</p>
      <div class="card pp-insight"><p class="card-eyebrow">${mine ? "Your insight card" : "Insight card"}</p><dl class="meta-list">${rows.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl></div>
      ${p.six && p.six.invariant ? html`<h3>The invariant and what breaks it</h3><p>${p.six.invariant}</p>` : ""}
      ${(p.wrong || []).length ? html`<h3>Traps</h3><ul class="pp-traps">${p.wrong.map(w => html`<li><p class="mb-2"><b>${w.label}</b></p>${K.wrongHTML(p, w, { compact: true })}</li>`)}</ul>` : ""}
      ${p.complexity ? html`<h3>Complexity</h3><div class="prose">${raw(p.complexity)}</div>` : ""}
    </section>`;
  };
})();
