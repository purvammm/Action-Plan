/* problem-run.js · "Run it locally" on the problem page (brief A7, ARCHITECTURE §2).
 * Downloads the single-file harness built from the current draft (P0560.java), the stress test
 * when the problem has one (StressP0560.java), or for judge-style problems a zip of the judge
 * package (Main.java, Checker.java, tests/, run-tests.sh, run-tests.ps1). OA mode builds the
 * harness with { oa: true } so hidden inputs are not printed. A pasted RESULT line is checked
 * with HarnessCore.verifyResult: a full verified pass is "Passed (local run)", a verified
 * partial score keeps its pass pattern, anything else stays "Self-checked". */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const K = (DSA.problemPage = DSA.problemPage || {});
  const RESULT_RE = /RESULT\s+\S+\s+\S+\s+\d+\/\d+\s+[01]*\s+[0-9a-z]{7}/;

  /** The verified result shown for this page: the live attempt's, else the last one saved here. */
  K.currentResult = page => {
    const lv = page.live();
    if (lv) return lv.result || null;
    if (page.M.retry) return null;                 // a retry starts blank: an older run does not count
    const r = page.rec().lastRun;
    return r && r.suite === (page.p.harness && page.p.harness.suite) ? r : null;
  };
  /** "Passed (local run) · 14/14", "Partial score (local run) · 8/14" or "Self-checked". */
  K.resultLabel = r => {
    if (!r || r.source === "self" || r.passed == null) return "Self-checked";
    const full = r.full != null ? r.full : r.passed === r.total;
    return full ? `Passed (local run) · ${r.passed}/${r.total}` : `Partial score (local run) · ${r.passed}/${r.total}`;
  };

  function patternHTML(p, r) {
    const tests = K.suiteTests(p);
    const cells = [...r.pattern].map((c, i) => {
      const t = tests[i] || { kind: "test", label: `Test ${i + 1}` };
      const ok = c === "1";
      const kind = t.kind === "perf" ? "performance" : t.kind;
      return html`<li class="pp-pat ${ok ? "is-pass" : "is-fail"}" title="${`#${i + 1} ${kind}: ${t.label}`}">${ui.icon(ok ? "check" : "x")}<span class="pp-pat-n">${i + 1}</span><span class="sr-only"> ${kind} test, ${ok ? "passed" : "failed"}</span></li>`;
    });
    const counts = { visible: [0, 0], hidden: [0, 0], perf: [0, 0] };
    [...r.pattern].forEach((c, i) => { const k = (tests[i] || {}).kind || "visible"; if (counts[k]) { counts[k][1]++; if (c === "1") counts[k][0]++; } });
    const parts = [["visible", "visible"], ["hidden", "hidden"], ["perf", "performance"]].filter(([k]) => counts[k][1]).map(([k, label]) => `${counts[k][0]}/${counts[k][1]} ${label}`);
    return html`<ol class="pp-pattern" aria-label="Pass pattern, one entry per test">${cells}</ol><p class="small muted mb-0">${parts.join(" · ")} · pattern <code>${r.pattern}</code></p>`;
  }
  K.resultHTML = function (page, r, err) {
    if (err) return ui.callout("bad", html`<p class="mb-0">${err} Nothing was recorded.</p>`, { title: "Not accepted", icon: "x-circle" });
    if (!r) return html`<p class="pp-selfcheck">${ui.icon("info")}<span>Until a verified RESULT line is pasted here, this attempt counts as <b>Self-checked</b>.</span></p>`;
    const when = r.at ? ` · checked ${U.fmtDateTime(r.at)}` : "";
    return r.full
      ? ui.callout("ok", html`<p>All ${r.total} tests passed on your machine${when}.</p>${patternHTML(page.p, r)}`, { title: "Passed (local run)", icon: "check-circle" })
      : ui.callout("warn", html`<p>${r.passed} of ${r.total} tests passed${when}. The pass pattern is kept, so OA simulations give partial credit.</p>${patternHTML(page.p, r)}`, { title: `Partial score: ${r.passed}/${r.total}` });
  };

  function instructions(p, files) {
    const stdin = p.harness.kind === "stdin";
    const main = files[0];
    const cdWsl = { cmd: 'cd "/mnt/c/Users/YOUR_NAME/Downloads"' };
    const wsl = stdin
      ? [{ com: "# replace YOUR_NAME with your Windows user name" }, cdWsl, { cmd: `unzip -o ${p.id}.zip` }, { cmd: `cd ${p.id}` }, { cmd: "bash run-tests.sh" }]
      : [{ com: "# replace YOUR_NAME with your Windows user name" }, cdWsl, { cmd: `java --source 21 ${main}` }].concat(files[1] ? [{ cmd: `java --source 21 ${files[1]}` }] : []);
    const ps = stdin
      ? [{ cmd: "cd $HOME\\Downloads" }, { cmd: `Expand-Archive -Force ${p.id}.zip -DestinationPath .` }, { cmd: `cd ${p.id}` }, { cmd: "powershell -ExecutionPolicy Bypass -File run-tests.ps1" }]
      : [{ cmd: "cd $HOME\\Downloads" }, { cmd: `java --source 21 ${main}` }].concat(files[1] ? [{ cmd: `java --source 21 ${files[1]}` }] : []);
    const note = stdin
      ? html`<p class="small muted">The scripts compile <code>Main.java</code> once with <code>javac --release 21</code>, run every test with a ${p.harness.stdin.limitS || 3}-second limit (<code>LIMIT=5 bash run-tests.sh</code> or <code>-Limit 5</code> to change it) and print the RESULT line. In WSL, <code>unzip</code> may need installing first (<code>sudo apt install unzip</code>); you can also extract the zip in File Explorer.</p>`
      : html`<p class="small muted">The file runs the visible, hidden and performance tests and ends with one RESULT line. It needs JDK 21 or newer (<code>java -version</code>). On a slow or busy machine, <code>java -DlimitFactor=2 --source 21 ${main}</code> doubles the time limits.${files[1] ? html` <code>${files[1]}</code> compares your method with a brute force on random inputs and prints the first failing input and its seed.` : ""}</p>`;
    return html`${ui.tabs({ id: "pp-run-tabs", label: "Where you run it", pills: true, tabs: [
      { id: "wsl", label: "WSL or Linux", html: ui.terminal(wsl, { shell: "bash", title: "WSL (bash)" }) },
      { id: "ps", label: "Windows PowerShell", html: ui.terminal(ps, { shell: "powershell", title: "Windows PowerShell" }) }
    ] })}${note}`;
  }

  K.runHTML = function (page) {
    const p = page.p;
    if (!K.ready(p)) return ui.callout("info", html`<p class="mb-0">The tests for this problem have not been run with Java yet, so there is no harness to download. Read and trace the solution instead.</p>`, { title: "Harness not available yet" });
    const h = p.harness, stdin = h.kind === "stdin";
    const files = stdin ? [`${p.id}.zip`] : [`${p.id}.java`].concat(h.stress ? [`Stress${p.id}.java`] : []);
    const total = K.expectedTotal(p);
    const counts = K.suiteTests(p).reduce((m, t) => { m[t.kind] = (m[t.kind] || 0) + 1; return m; }, {});
    const what = [counts.visible && U.plural(counts.visible, "visible test"), counts.hidden && U.plural(counts.hidden, "hidden test"), counts.perf && U.plural(counts.perf, "performance test", "performance tests")].filter(Boolean).join(", ");
    return html`
      ${ui.callout("info", html`<p class="mb-0">Running Java needs a laptop: open this page there, download the harness and run it. On the phone you can work the hand example, trace, read the solution and paste a RESULT line.</p>`, { title: "On a phone", cls: "only-mobile pp-phone-note" })}
      <p>The ${stdin ? "judge package" : "harness"} is built from <b>your current code</b> in the editor above. Suite <code>${h.suite}</code>: ${what} (${total} in all).</p>
      ${page.M.oa ? html`<p class="pp-oa-note">${ui.icon("shield")}<span>OA mode: the harness does not print the inputs of hidden tests, as on a real assessment.</span></p>` : ""}
      <div class="btn-row pp-downloads">${stdin
        ? html`<button type="button" class="btn btn-primary" data-act="dl-judge" data-testid="download-judge">${ui.icon("download")}Download ${p.id}.zip</button>`
        : html`<button type="button" class="btn btn-primary" data-act="dl-method" data-testid="download-harness">${ui.icon("download")}Download ${p.id}.java</button>${h.stress ? html`<button type="button" class="btn btn-secondary" data-act="dl-stress" data-testid="download-stress">${ui.icon("download")}Download Stress${p.id}.java</button>` : ""}`}</div>
      ${instructions(p, files)}
      <form class="pp-result-form" data-form="result" novalidate>
        ${ui.field({ id: "pp-result", type: "textarea", rows: 2, label: "Paste the RESULT line", hint: `The last line the ${stdin ? "script" : "harness"} printed, which looks like RESULT ${p.id} ${h.suite} ${total}/${total} ${"1".repeat(Math.min(total, 40))} followed by a 7-character check code. Pasting the whole output also works.`, attrs: { "data-testid": "result-input", spellcheck: "false", autocomplete: "off", autocapitalize: "none" } })}
        <p class="btn-row"><button type="submit" class="btn btn-secondary" data-testid="result-check">${ui.icon("check")}Check the line</button></p>
      </form>
      <div class="pp-result" data-result aria-live="polite" data-testid="result-status">${K.resultHTML(page, K.currentResult(page))}</div>`;
  };

  K.bindRun = function (page) {
    const { root, signal, p } = page;
    const code = () => (page.editor ? page.editor.value : K.stub(p));
    function save(name, data, mime) { U.download(name, data, mime); ui.toast(`Downloaded ${name}.`, "ok", { timeout: 3000 }); }
    U.on(root, "click", "[data-act^=dl-]", (e, b) => {
      if (!K.ready(p)) return;
      const H = K.harness();
      try {
        if (b.dataset.act === "dl-method") { const f = H.methodHarness(p, code(), { oa: !!page.M.oa }); save(f.name, f.content, "text/x-java;charset=utf-8"); }
        else if (b.dataset.act === "dl-stress") { const f = H.stressHarness(p, code()); if (f) save(f.name, f.content, "text/x-java;charset=utf-8"); }
        else if (b.dataset.act === "dl-judge") { const bytes = window.HarnessCore.zip(H.judgePackage(p, code()), p.id); save(p.id + ".zip", bytes, "application/zip"); }
      } catch (err) {
        console.error("DSA: the harness could not be built", err);
        ui.toast("The harness could not be built: " + err.message, "bad");
      }
    }, { signal });
    U.on(root, "submit", "[data-form=result]", e => {
      e.preventDefault();
      const input = root.querySelector("#pp-result");
      const box = root.querySelector("[data-result]");
      const text = String(input.value || "");
      const m = RESULT_RE.exec(text);
      const line = m ? m[0] : text.trim();
      if (!line) { ui.fieldError(input, "Paste the RESULT line first."); input.focus(); return; }
      ui.fieldError(input, null);
      const v = window.HarnessCore.verifyResult(line, p.id, p.harness.suite, K.expectedTotal(p));
      if (!v.ok) { box.innerHTML = String(K.resultHTML(page, null, v.reason)); ui.announce("The RESULT line was not accepted: " + v.reason); return; }
      const r = { passed: v.passed, total: v.total, pattern: v.pattern, full: v.full, source: "local", at: new Date().toISOString(), suite: p.harness.suite };
      K.updateRec(p.id, rec => { if (rec.live && page.live()) rec.live.result = r; else rec.lastRun = r; }, "result");
      DSA.drafts.put(page.draftKey + "#run", Object.assign({ line }, r)).catch(() => {});
      box.innerHTML = String(K.resultHTML(page, r));
      ui.announce(r.full ? `Passed (local run): ${r.passed} of ${r.total} tests.` : `Partial score: ${r.passed} of ${r.total} tests.`);
      input.value = "";
      page.refresh(["debrief"]);
    }, { signal });
  };
})();
