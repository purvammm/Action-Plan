/* codebase.js · #/codebase, the M28 codebase round (brief A4 outcome 12, A6 M28 lessons 28.2 and
 * 28.3, A10; DATA.md "COURSE.codebase"). A read-only viewer for the multi-file Rail Saathi
 * project (file texts from DSA.C.files), the whole project as one zip, the run commands, the
 * three tasks (find and fix the bug, add a feature, make it faster) with their checks, and a
 * simulated, pre-scripted, offline AI assistant: per task the learner writes a plan first (the
 * assistant stays locked until it is saved), then picks one of the scripted questions; each
 * reply is shown, and the learner marks it "correct", "subtly wrong" or "unsure" and says why
 * before the verdict and the flaw are shown. The log lists what the assistant got wrong.
 * State: state.codebase = { plans: { [taskId]: { text, at } }, asked: { [id]: at },
 * judged: { [id]: { verdict, why, ok, at } }, done: { [taskId]: true } }.
 * DSA.interview loads after this file, so it is read at render time. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const IVk = () => DSA.interview;
  const arr = v => (Array.isArray(v) ? v : []);
  const PLAN_MIN = 40, WHY_MIN = 12;
  const VERDICTS = [["correct", "Correct"], ["wrong", "Subtly wrong"], ["unsure", "Unsure"]];
  const vLabel = v => (VERDICTS.find(x => x[0] === v) || [v, v])[1];
  const cbState = () => { const c = DSA.store.data.codebase; return c && typeof c === "object" ? c : {}; };
  const upd = fn => DSA.store.update(d => { const c = (d.codebase = d.codebase && typeof d.codebase === "object" ? d.codebase : {}); for (const k of ["plans", "asked", "judged", "done"]) c[k] = Object.assign({}, c[k]); fn(c); }, { reason: "codebase" });
  const langOf = f => (/\.java$/.test(f) ? "java" : /\.json$/.test(f) ? "json" : /\.(sh|bash)$/.test(f) ? "bash" : /\.ps1$/.test(f) ? "powershell" : "text");
  const rich = s => (IVk() ? IVk().rich(s) : raw(U.esc(s)));
  const plain = s => (IVk() ? IVk().plain(s) : U.stripTags(String(s || "")));

  function render(root, args, ctx) {
    const IV = IVk();
    const cb = DSA.C && DSA.C.codebase && typeof DSA.C.codebase === "object" ? DSA.C.codebase : null;
    const sim = ui.callout("warn", html`<p class="mb-0">This round is a <b>simulation</b>. The assistant on this page is pre-scripted and offline: every reply was written in advance, some correct and some subtly wrong, so that you practise checking suggestions before you use them. In a real round where AI is not allowed, using any assistant can disqualify you; in rounds that allow it, interviewers watch how you plan, prompt and verify.</p>`, { title: "A simulation, not a real assistant", icon: "shield", cls: "cb-sim" });
    const head = ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "Codebase round" }], eyebrow: "M28 · reading, fixing and extending unfamiliar Java", title: cb && cb.title ? cb.title : "Codebase round", lead: "Read a small multi-file Java project, find and fix a bug, add a feature, then make it faster, with a scripted assistant whose suggestions you must judge." });
    if (!cb) {
      root.innerHTML = String(html`${head}${IV ? IV.subnav("codebase") : ""}<div class="cb" data-testid="codebase-page">${sim}${ui.empty({ icon: "code", level: 2, title: "The Rail Saathi codebase is not in this build yet", msg: "The project, its tasks and the scripted assistant arrive with the M28 content. The mock format that uses it is already on the mocks page.", actions: html`<a class="btn btn-secondary" href="#/mocks">${ui.icon("interview")}Mock formats</a>` })}</div>`);
      return;
    }
    const folder = String(cb.folder || "").replace(/\/+$/, "");
    const files = arr(cb.files).filter(f => typeof f === "string");
    const text = f => (DSA.C.files && typeof DSA.C.files[f] === "string" ? DSA.C.files[f] : null);
    const rel = f => (folder && f.startsWith(folder + "/") ? f.slice(folder.length + 1) : f);
    const have = files.filter(f => text(f) != null);
    const tasks = arr(cb.tasks).filter(t => t && t.id);
    const assistant = arr(cb.assistant).filter(a => a && a.id && a.ask);
    let current = have.find(f => f === ctx.params.file || rel(f) === ctx.params.file) || have.find(f => /\.java$/.test(f) && !/test/i.test(f)) || have[0] || null;
    const zipName = (folder.split("/").pop() || "codebase") + ".zip";

    const fileList = () => html`<ul class="list-plain cb-files" role="list" aria-label="Project files">${files.map(f => html`<li><button type="button" class="cb-file" data-file="${f}"${f === current ? raw(' aria-current="true"') : ""}${text(f) == null ? raw(" disabled") : ""} data-testid="cb-file">${ui.icon(/\.java$/.test(f) ? "code" : "notes")}<span>${rel(f)}</span>${text(f) == null ? html`<span class="sr-only"> (not in this build)</span>` : ""}</button></li>`)}</ul>`;
    const viewer = () => (current ? html`<div class="cb-view" data-testid="cb-viewer" data-file="${current}">${ui.codeBlock(text(current), langOf(current), { title: rel(current), lines: true, maxHeight: "560px" })}</div>` : html`<p class="muted">No file of the project is in this build.</p>`);
    const runHTML = cb.run && (cb.run.compile || cb.run.test) ? ui.terminal([{ com: "# in the project folder, after unzipping" }].concat(cb.run.compile ? [{ cmd: cb.run.compile }] : [], cb.run.test ? [{ cmd: cb.run.test }] : []), { shell: "bash", title: "Compile and run the tests (WSL or Linux)" }) : "";

    function taskHTML(t, n) {
      const st = cbState();
      const plan = (st.plans || {})[t.id];
      const unlocked = !!(plan && String(plan.text || "").trim().length >= PLAN_MIN);
      const qs = assistant.filter(a => a.task === t.id);
      return html`<section class="section cb-task card" id="cb-task-${t.id}" aria-labelledby="cb-h-${t.id}" data-testid="cb-task-${t.id}">
        <div class="split"><h2 id="cb-h-${t.id}" class="cb-h">${n}. ${t.title || t.id}</h2>${ui.check({ id: "cb-done-" + t.id, name: "cb-done", value: t.id, label: "Done: the tests pass", checked: !!(st.done || {})[t.id] })}</div>
        ${t.html ? html`<div class="prose">${rich(t.html)}</div>` : ""}
        ${t.check ? html`<details class="disclosure"><summary>${ui.icon("chevron")}How to check it</summary><div class="prose small">${rich(t.check)}</div></details>` : ""}
        <h3 class="cb-h3">Step 1: your plan</h3>
        <form class="cb-plan" data-form="plan" data-task="${t.id}" novalidate>
          ${ui.field({ id: "cb-plan-" + t.id, type: "textarea", rows: 3, label: "Write your plan before you ask the assistant", hint: `Where you will look, what you expect to find, and how you will check it. At least ${PLAN_MIN} characters.`, value: plan ? plan.text : "", attrs: { maxlength: 2000, "data-testid": "cb-plan-" + t.id } })}
          <p class="btn-row mb-0"><button type="submit" class="btn btn-secondary btn-sm" data-testid="cb-plan-save-${t.id}">${ui.icon("check")}${plan ? "Update the plan" : "Save the plan"}</button>${unlocked ? html`<span class="small ok-text">${ui.icon("check")} Plan saved: the assistant is unlocked</span>` : ""}</p></form>
        <h3 class="cb-h3">Step 2: ask the assistant</h3>
        ${!unlocked ? html`<p class="cb-locked" data-testid="cb-locked-${t.id}">${ui.icon("lock")}<span>Locked until your plan is saved. Plan first, prompt second.</span></p>`
          : qs.length ? html`<p class="small muted">Pick a question. Judge the reply before you use any of it.</p><div class="cb-asks">${qs.map(a => askHTML(a))}</div>` : html`<p class="muted">No scripted questions for this task.</p>`}
      </section>`;
    }
    function askHTML(a) {
      const st = cbState();
      const asked = !!(st.asked || {})[a.id], j = (st.judged || {})[a.id];
      if (!asked) return html`<p class="mb-2"><button type="button" class="btn btn-secondary btn-sm cb-ask" data-ask="${a.id}" data-testid="ai-ask-${a.id}">${ui.icon("help")}<span>Ask: “${plain(a.ask)}”</span></button></p>`;
      return html`<div class="cb-thread" data-thread="${a.id}" data-testid="ai-thread-${a.id}">
        <p class="cb-msg cb-me"><span class="cb-who">You asked</span>${plain(a.ask)}</p>
        <div class="cb-msg cb-ai" role="group" aria-label="Scripted assistant reply"><span class="cb-who">${ui.icon("terminal")}Assistant (scripted, offline)</span><div class="prose small">${rich(a.reply || "")}</div></div>
        ${j ? verdictHTML(a, j) : html`<form class="cb-judge" data-form="judge" data-id="${a.id}" novalidate>
          ${ui.segmented({ name: "v-" + a.id, legend: "Is the reply correct?", options: VERDICTS.map(([value, label]) => ({ value, label })), value: "" })}
          ${ui.field({ id: "cb-why-" + a.id, type: "textarea", rows: 2, label: "Why? Name the line, the input or the claim you checked", attrs: { maxlength: 1000, "data-testid": "ai-why-" + a.id } })}
          <p class="field-error" data-judge-err hidden>${ui.icon("alert")}<span></span></p>
          <p class="btn-row mb-0"><button type="submit" class="btn btn-primary btn-sm" data-testid="ai-check-${a.id}">${ui.icon("eye")}See the verdict</button></p></form>`}</div>`;
    }
    function verdictHTML(a, j) {
      const right = j.verdict === "unsure" ? null : j.ok;
      const truth = a.correct ? "The reply was correct." : "The reply was subtly wrong.";
      const you = `You said: ${vLabel(j.verdict).toLowerCase()}.`;
      const body = html`<p>${truth} ${you}${j.verdict === "unsure" ? " Unsure is honest: run the tests or trace the code before trusting it." : ""}</p>${!a.correct && a.flaw ? html`<p class="mb-1"><b>The flaw:</b></p><div class="prose small">${rich(a.flaw)}</div>` : ""}<p class="small muted mb-0">Your reason: ${j.why}</p>`;
      return html`<div class="cb-verdict" data-testid="ai-verdict-${a.id}" data-correct="${String(!!a.correct)}" data-ok="${right == null ? "unsure" : String(right)}">${ui.callout(right === true ? "ok" : right === false ? "bad" : "info", body, { title: right === true ? "Well judged" : right === false ? (a.correct ? "It was right after all" : "You trusted a wrong reply") : "You were unsure", icon: right === true ? "check-circle" : right === false ? "x-circle" : "help" })}</div>`;
    }
    function logHTML() {
      const st = cbState(), judged = st.judged || {};
      const rows = assistant.filter(a => judged[a.id]).map(a => ({ a, j: judged[a.id], t: tasks.find(x => x.id === a.task) }));
      if (!rows.length) return html`<p class="muted mb-0" data-testid="cb-log-empty">Nothing judged yet. Each reply you judge is logged here, with what the assistant got wrong.</p>`;
      const wrong = rows.filter(r => !r.a.correct), caught = wrong.filter(r => r.j.verdict === "wrong").length, trusted = wrong.filter(r => r.j.verdict === "correct").length;
      const doubted = rows.filter(r => r.a.correct && r.j.verdict === "wrong").length, unsure = rows.filter(r => r.j.verdict === "unsure").length;
      return html`<p data-testid="cb-log-summary">The assistant was wrong in <b>${wrong.length} of ${rows.length}</b> replies you judged. You caught ${caught}${trusted ? `, trusted ${trusted}` : ""}${unsure ? `, were unsure about ${unsure}` : ""}${doubted ? `, and doubted ${doubted} correct ${doubted === 1 ? "reply" : "replies"}` : ""}.</p>
        <ul class="list-plain cb-log" role="list" data-testid="cb-log">${rows.map(r => html`<li class="cb-log-row${r.a.correct ? "" : " is-wrong"}"><p class="mb-1"><b>${r.t ? r.t.title || r.t.id : r.a.task}</b> · “${plain(r.a.ask)}”</p>
          <p class="small mb-1">${ui.badge(r.a.correct ? "Correct reply" : "Subtly wrong reply", r.a.correct ? "ok" : "bad", { icon: r.a.correct ? "check" : "x" })} ${ui.badge(`You: ${vLabel(r.j.verdict)}`, r.j.verdict === "unsure" ? "neutral" : r.j.ok ? "ok" : "warn")}</p>
          ${!r.a.correct && r.a.flaw ? html`<div class="prose small">${rich(r.a.flaw)}</div>` : ""}</li>`)}</ul>
        <p class="btn-row"><button type="button" class="btn btn-ghost btn-sm" data-act="log-md" data-testid="cb-log-download">${ui.icon("download")}Download the log (Markdown)</button></p>`;
    }
    function draw() {
      root.innerHTML = String(html`${head}${IV ? IV.subnav("codebase") : ""}<div class="cb" data-testid="codebase-page">${sim}
        <section class="section" aria-labelledby="cb-h-proj"><div class="section-title"><h2 id="cb-h-proj">The project</h2>${have.length ? html`<button type="button" class="btn btn-secondary btn-sm" data-act="zip" data-testid="cb-zip">${ui.icon("download")}Download ${zipName}</button>` : ""}</div>
          <p class="small muted">${U.plural(files.length, "file")}${folder ? html` in <code>${folder}</code>` : ""}. Read-only here: unzip it and work in your own editor.</p>
          <div class="cb-browser"><nav class="cb-nav" aria-label="Files">${fileList()}</nav><div class="cb-pane" data-pane>${viewer()}</div></div>
          ${runHTML}</section>
        ${tasks.length ? tasks.map((t, i) => taskHTML(t, i + 1)) : html`<section class="section"><h2>The tasks</h2><p class="muted">The tasks are not in this build yet.</p></section>`}
        <section class="section" aria-labelledby="cb-h-log"><h2 id="cb-h-log">What the assistant got wrong</h2><div data-log>${logHTML()}</div></section>
      </div>`);
      ui.enhance(root);
    }
    const refreshTask = tid => {
      const t = tasks.find(x => x.id === tid), el = root.querySelector(`#cb-task-${CSS.escape(tid)}`);
      if (!t || !el) return;
      el.outerHTML = String(taskHTML(t, tasks.indexOf(t) + 1));
      const fresh = root.querySelector(`#cb-task-${CSS.escape(tid)}`); ui.enhance(fresh);
      const log = root.querySelector("[data-log]"); if (log) log.innerHTML = String(logHTML());
      return fresh;
    };
    const sig = { signal: ctx.signal };
    U.on(root, "click", "[data-file]", (e, b) => {
      current = b.dataset.file;
      for (const x of root.querySelectorAll("[data-file]")) { if (x === b) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); }
      const pane = root.querySelector("[data-pane]"); pane.innerHTML = String(viewer()); ui.enhance(pane);
      ui.announce(`Showing ${rel(current)}.`);
      try { history.replaceState(history.state, "", "#/codebase?file=" + encodeURIComponent(rel(current))); } catch (err) { /* ignore */ }
    }, sig);
    U.on(root, "submit", "[data-form=plan]", e => {
      e.preventDefault();
      const tid = e.target.dataset.task, ta = e.target.querySelector("textarea"), v = ta.value.trim();
      if (v.length < PLAN_MIN) { ui.fieldError(ta, `Write a little more: at least ${PLAN_MIN} characters (you have ${v.length}).`); ta.focus(); return; }
      ui.fieldError(ta, null);
      upd(c => { c.plans[tid] = { text: v.slice(0, 2000), at: new Date().toISOString() }; });
      const el = refreshTask(tid);
      ui.announce("Plan saved. The assistant is unlocked for this task.");
      const first = el && el.querySelector("[data-ask]");
      if (first) first.focus();
    }, sig);
    U.on(root, "click", "[data-ask]", (e, b) => {
      const aid = b.dataset.ask, a = assistant.find(x => x.id === aid);
      upd(c => { c.asked[aid] = new Date().toISOString(); });
      const el = refreshTask(a.task);
      const radio = el && el.querySelector(`[data-thread="${CSS.escape(aid)}"] input[type=radio]`);
      if (radio) radio.focus();
      ui.announce("The assistant replied. Judge it before you see the verdict.");
    }, sig);
    U.on(root, "submit", "[data-form=judge]", e => {
      e.preventDefault();
      const f = e.target, aid = f.dataset.id, a = assistant.find(x => x.id === aid);
      const r = f.querySelector("input[type=radio]:checked"), ta = f.querySelector("textarea"), err = f.querySelector("[data-judge-err]");
      const why = ta.value.trim();
      const msg = !r ? "Mark the reply correct, subtly wrong or unsure first." : why.length < WHY_MIN ? "Say why in a few words first: the line, the input or the claim you checked." : null;
      if (msg) { err.querySelector("span").textContent = msg; err.hidden = false; (r ? ta : f.querySelector("input[type=radio]")).focus(); return; }
      err.hidden = true;
      const ok = (r.value === "correct" && !!a.correct) || (r.value === "wrong" && !a.correct);
      upd(c => { c.judged[aid] = { verdict: r.value, why: why.slice(0, 1000), ok, at: new Date().toISOString() }; });
      const el = refreshTask(a.task);
      const v = el && el.querySelector(`[data-testid="ai-verdict-${CSS.escape(aid)}"]`);
      if (v) { v.setAttribute("tabindex", "-1"); v.focus(); }
      ui.announce(a.correct ? "The reply was correct." : "The reply was subtly wrong. The flaw is shown.");
    }, sig);
    U.on(root, "change", 'input[name="cb-done"]', (e, cb2) => { upd(c => { if (cb2.checked) c.done[cb2.value] = true; else delete c.done[cb2.value]; }); ui.announce(cb2.checked ? "Task marked done." : "Task not done."); }, sig);
    U.on(root, "click", "[data-act]", (e, b) => {
      if (b.dataset.act === "zip") {
        const bytes = window.HarnessCore.zip(have.map(f => ({ name: rel(f), content: text(f) })), zipName.replace(/\.zip$/, ""));
        U.download(zipName, bytes, "application/zip");
        ui.toast(`Downloaded ${zipName} with ${U.plural(have.length, "file")}.`, "ok", { timeout: 3000 });
      } else if (b.dataset.act === "log-md") {
        const st = cbState(), judged = st.judged || {};
        const lines = [`# What the assistant got wrong`, "", `${cb.title || "Codebase round"} · ${U.fmtDate(U.todayISO(), { long: true })} · a scripted, offline simulation`, ""];
        for (const t of tasks) {
          const qs = assistant.filter(a => a.task === t.id && judged[a.id]);
          if (!qs.length && !(st.plans || {})[t.id]) continue;
          lines.push(`## ${t.title || t.id}`, "");
          if ((st.plans || {})[t.id]) lines.push(`**My plan:** ${st.plans[t.id].text.replace(/\s+/g, " ")}`, "");
          for (const a of qs) { const j = judged[a.id]; lines.push(`- **Asked:** ${plain(a.ask)}`, `  - The reply was ${a.correct ? "correct" : "subtly wrong"}; I said ${vLabel(j.verdict).toLowerCase()} (${j.why.replace(/\s+/g, " ")})`); if (!a.correct && a.flaw) lines.push(`  - The flaw: ${plain(a.flaw)}`); }
          lines.push("");
        }
        U.download("assistant-log.md", lines.join("\n") + "\n", "text/markdown;charset=utf-8");
        ui.toast("The log was downloaded.", "ok", { timeout: 3000 });
      }
    }, sig);
    draw();
  }
  DSA.router.register("codebase", render, { title: "Codebase round", nav: "interview" });
})();
