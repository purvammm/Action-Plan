/* oa.js · #/oa (OA simulations: formats, schedule, history) and #/oa/<id> (one OA simulation)
 * (brief A7, A10, B2). id: a weekly or interview-mode session (wk-<n>, iv-<n>-<k>), the final
 * OA (m28-oa, from COURSE.assessments.finalOA) or an ad-hoc one (adhoc-<timestamp>).
 * Before the start: the format (COURSE.interview.oaFormats: CodeSignal style, 4 tasks of rising
 * difficulty in 70 minutes with partial credit per passed test; Amazon or HackerRank style, 2–3
 * standard-input problems in 90 minutes), the OA rules, an honour-system checklist that must be
 * ticked, and the integrity statement. Then a fixed clock that cannot be paused and survives
 * reloads (state.ivLive.oa keeps the end time), a task switcher (any order), each task in OA
 * mode (no hints, no pattern labels, paste blocked in the editor, the harness built with
 * { oa: true } so hidden inputs are not printed), and per task the latest verified RESULT line,
 * whose pass pattern gives the partial credit. At the end of the time the OA is submitted by
 * itself, also when another screen is open. The results page (score per task, total, time used,
 * comparison with earlier OAs) reads the record saved to state.oas; every task that was opened
 * is recorded as an attempt in mode "oa", so retries follow the usual rules. Plan sessions are
 * finished with DSA.plan.finishSession; m28-oa only ticks its step (its session page asks
 * whether it passed). Task code lives in IndexedDB drafts under "oa:<id>:<pid>". */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const IV = (DSA.interview = DSA.interview || {});
  const data = () => DSA.store.data;
  const savedOf = id => (data().oas || []).filter(o => o && o.session === id).pop() || null;
  const draftKey = (id, pid) => `oa:${id}:${pid}`;
  const RESULT_RE = /RESULT\s+\S+\s+\S+\s+\d+\/\d+\s+[01]*\s+[0-9a-z]{7}/;
  let H = null, HC = null;
  const harness = () => { if (!H || HC !== DSA.C) { H = window.HarnessCore.create(DSA.C.templates); HC = DSA.C; } return H; };
  const pct = v => (v == null ? "–" : Math.round(100 * v) + "%");
  const fmtOf = (id, L) => IV.oaFormat(id) || (L && L.minutes ? { id, title: "OA simulation", minutes: L.minutes, tasks: (L.problems || []).length, difficulty: [], partialCredit: true, html: "" } : IV.oaFormats()[0]);
  const stub = p => (p.harness && p.harness.stub) || (p.harness && p.harness.kind === "stdin" ? "public class Main {\n    public static void main(String[] args) throws Exception {\n    }\n}\n" : "class Solution {\n}\n");

  // ================================================================ submission (also used by the watchdog)
  /**
   * submit(reason: "submit" | "time") → the saved oas[] record, or null when nothing runs.
   * One store update: the OA record, one attempt per opened task (mode "oa", result from the
   * verified RESULT line, else self-checked), and the running OA cleared. Then the plan session.
   */
  function submit(reason) {
    const L = IV.live().oa;
    if (!L) return null;
    const now = Date.now();
    const end = Math.min(now, L.endsAt);
    const spent = Object.assign({}, L.spent);
    if (L.active && L.activeSince) spent[L.active] = (spent[L.active] || 0) + Math.max(0, end - L.activeSince);
    const results = L.results || {}, self = L.self || {};
    const tasks = IV.arr(L.problems).map(pid => {
      const p = IV.problem(pid), r = results[pid];
      if (r) return { pid, passed: r.passed, total: r.total, pattern: r.pattern };
      if (!IV.ready(p)) return { pid, passed: self[pid] ? 1 : 0, total: 1, self: true };
      return { pid, passed: 0, total: IV.expectedTotal(p), pattern: null };
    });
    const used = Math.max(1, Math.round((end - L.startedAt) / 60000));
    const rec = { id: U.uid("oa"), date: U.todayISO(), format: L.format, problems: tasks, minutes: used, session: L.id, limit: L.minutes,
      startedAt: new Date(L.startedAt).toISOString(), endedAt: new Date(end).toISOString(), reason: reason === "time" ? "time" : "submit",
      spent: Object.fromEntries(IV.arr(L.problems).map(pid => [pid, Math.round((spent[pid] || 0) / 1000)])) };
    const opened = new Set(IV.arr(L.problems).filter(pid => (spent[pid] || 0) >= 1000 || results[pid] || pid in self));
    const S = DSA.sched && DSA.sched.pure;
    DSA.store.update(d => {
      d.oas = Array.isArray(d.oas) ? d.oas : [];
      d.oas.push(rec);
      if (S && S.recordAttempt) for (const t of tasks) {
        if (!opened.has(t.pid)) continue;
        const verified = !t.self && !!results[t.pid];
        const full = t.self ? t.passed === 1 : verified && t.total > 0 && t.passed === t.total;
        const a = { problem: t.pid, minutes: Math.max(1, Math.round((spent[t.pid] || 0) / 60000)), hint: 0, outcome: full ? "clean" : "failed", mode: "oa", sessionId: L.id,
          seenBefore: !!(L.seen && L.seen[t.pid]), timed: true, result: verified ? { passed: t.passed, total: t.total, pattern: t.pattern, source: "local" } : { source: "self" } };
        try { S.recordAttempt(d, a, { date: rec.date }); } catch (e) { console.error("DSA: an OA attempt could not be recorded", e); }
      }
      if (d.ivLive) { delete d.ivLive.oa; if (!d.ivLive.mock) delete d.ivLive; }
    }, { reason: "oa", now: true });
    if (IV.isPlanId(L.id) && DSA.plan) {
      try {
        const had = +(((data().sessions || {})[L.id] || {}).minutes) || 0;
        DSA.plan.setStep(L.id, "oa", true);
        if (L.id !== "m28-oa") DSA.plan.finishSession(L.id, { minutes: Math.min(600, had + used) });
      } catch (e) { console.error("DSA: the OA session could not be finished", e); }
    }
    return rec;
  }
  IV.oa = { submit };

  // the watchdog: an OA that runs out while another screen is open is submitted there and then
  let watch = null;
  function check() {
    const L = IV.live().oa;
    if (!L) { if (watch) { clearInterval(watch); watch = null; } return; }
    if (Date.now() < L.endsAt) return;
    const cur = DSA.router.current();
    if (cur && cur.name === "oa" && cur.args[0] === L.id) return;       // the OA screen submits it itself
    const rec = submit("time");
    if (!rec) return;
    DSA.shell.clearBanner("iv-oa");
    DSA.shell.banner("iv-oa-done", { tone: "warn", icon: "shield", title: "Time is up", text: "Your OA simulation was submitted automatically with the RESULT lines you had checked.", dismissible: true, actions: [{ label: "See the results", primary: true, onClick: () => { DSA.shell.clearBanner("iv-oa-done"); DSA.router.go("#/oa/" + encodeURIComponent(rec.session)); } }] });
  }
  function ensureWatch() {
    if (!DSA.store.data) return;
    const L = IV.live().oa;
    if (!L) { if (watch) { clearInterval(watch); watch = null; } return; }
    if (!watch) watch = setInterval(check, 5000);
    check();
  }
  IV.oa.ensureWatch = ensureWatch;
  if (DSA.router && DSA.router.on) DSA.router.on("route", r => { try { if (r && r.name === "oa") DSA.shell.clearBanner("iv-oa-done"); ensureWatch(); } catch (e) { console.error("DSA: the OA watchdog failed", e); } });

  // ================================================================ #/oa
  function oaIndex(root, ctx) {
    const live = IV.live().oa;
    const list = DSA.metrics && DSA.metrics.oas ? DSA.metrics.oas().list.slice().reverse() : [];
    const raw0 = (data().oas || []).filter(Boolean);
    const sessionOf = rid => { const r = raw0.find(o => o.id === rid); return r && r.session; };
    const chart = list.filter(o => o.score != null).length && DSA.charts ? scoreChart(list.slice().reverse(), null) : ui.empty({ icon: "trend", title: "No OA simulation yet", msg: "Scores (tests passed of the total, with partial credit) appear here after the first one." });
    root.innerHTML = String(html`${ui.pageHead({ eyebrow: "Interview preparation", title: "OA simulations", lead: "Online assessments under real conditions: a fixed clock, hidden tests, partial credit for every passed test, plain mode and an honour-system checklist.",
        actions: html`<a class="btn btn-primary" href="#/oa/adhoc-0" data-adhoc="" data-testid="oa-new">${ui.icon("shield")}Start an ad-hoc OA</a>` })}
      ${IV.subnav("oa")}
      <div class="oa-index" data-testid="oa-index">
      ${live ? ui.callout("info", html`<p class="mb-0">${IV.titleOf(live.id, "OA simulation")} ends at ${IV.hm(live.endsAt)}. <a href="#/oa/${encodeURIComponent(live.id)}" data-testid="oa-live-link">Go back to it</a>.</p>`, { title: "An OA simulation is running", icon: "timer" }) : ""}
      <section class="section" aria-labelledby="oa-h-f"><h2 id="oa-h-f">Formats</h2><div class="grid grid-2">${IV.oaFormats().map(f => ui.card({ level: 3, title: f.title, eyebrow: `${f.minutes} minutes · ${U.plural(f.tasks, "task")}${f.stdin ? " · standard input" : ""}`, attrs: { "data-testid": "oa-format-card", "data-format": f.id },
        body: html`${f.html ? raw(f.html) : ""}<p class="small muted mb-0">Difficulty: ${f.difficulty.slice(0, f.tasks).join(", ")}${f.partialCredit ? " · partial credit per passed test" : ""}</p>`,
        foot: html`<a class="btn btn-secondary btn-sm" href="#/oa/adhoc-0?format=${encodeURIComponent(f.id)}" data-adhoc="${f.id}">${ui.icon("play")}Start in this format</a>` }))}</div></section>
      <section class="section" aria-labelledby="oa-h-s"><h2 id="oa-h-s">In your plan</h2>${IV.scheduleHTML ? IV.scheduleHTML("oa", "oa-schedule") : ""}</section>
      <section class="section" aria-labelledby="oa-h-h"><h2 id="oa-h-h">History</h2>
        ${list.length ? ui.table({ caption: "OA simulations, newest first", compact: true, columns: [
          { key: "date", label: "Date", rowHeader: true, render: o => html`<span class="nowrap">${U.fmtDate(o.date, { noWeekday: true })}</span>` },
          { key: "format", label: "Format", render: o => (IV.oaFormat(o.format) || { title: o.format || "–" }).title },
          { key: "score", label: "Score", num: true, render: o => (o.score == null ? "–" : `${pct(o.score)} (${o.passed}/${o.total})`) },
          { key: "minutes", label: "Minutes", num: true, render: o => (o.minutes == null ? "–" : o.minutes) },
          { key: "open", label: html`<span class="sr-only">Open</span>`, render: o => { const s = sessionOf(o.id); return s ? html`<a href="#/oa/${encodeURIComponent(s)}" aria-label="Open the results of ${U.fmtDate(o.date)}">Results</a>` : ""; } }
        ], rows: list }) : html`<p class="muted mb-0">No OA simulation yet.</p>`}</section>
      <section class="section" aria-labelledby="oa-h-c"><h2 id="oa-h-c">Scores over time</h2>${chart}</section>
      <section class="section" aria-labelledby="oa-h-r"><h2 id="oa-h-r">The rules</h2><ul class="oa-rules">${IV.oaRules().map(r => html`<li>${r}</li>`)}</ul></section>
      </div>`);
    if (DSA.charts) DSA.charts.wire(root, ctx.signal);
    U.on(root, "click", "[data-adhoc]", (e, a) => { e.preventDefault(); const f = a.dataset.adhoc; DSA.router.go(`#/oa/${IV.newAdhoc()}${f ? "?format=" + encodeURIComponent(f) : ""}`); }, { signal: ctx.signal });
  }
  function scoreChart(list, currentId) {
    const pts = list.filter(o => o.score != null).slice(-10);
    return DSA.charts.bars({ id: "oa-scores", title: "OA simulation scores", max: 1, fmt: pct,
      bars: pts.map(o => ({ label: U.fmtDate(o.date), axis: U.fmtShort(o.date), value: o.score, text: `${pct(o.score)} (${o.passed} of ${o.total} tests)${o.id === currentId ? ", this one" : ""}`, short: pct(o.score), muted: !!currentId && o.id !== currentId })),
      label: `OA scores: ${pts.map(o => `${U.fmtShort(o.date)} ${pct(o.score)}`).join(", ")}.`,
      table: ui.table({ caption: "OA simulations", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date) }, { key: "format", label: "Format", render: r => (IV.oaFormat(r.format) || { title: r.format || "–" }).title }, { key: "passed", label: "Tests passed", num: true }, { key: "total", label: "Tests", num: true }, { key: "score", label: "Score", num: true, render: r => pct(r.score) }, { key: "minutes", label: "Minutes", num: true, render: r => (r.minutes == null ? "–" : r.minutes) }], rows: pts }) });
  }

  // ================================================================ #/oa/<id>
  function notFound(root, id) {
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "OA simulations", href: "#/oa" }, { label: "Not found" }], title: "OA simulation not found", lead: html`<code>${id}</code> is not an OA session. OA simulations are weekly sessions (wk-<n>), interview-mode sessions (iv-<n>-<k>), the final OA (m28-oa) or ad-hoc ones.` })}
      ${ui.empty({ icon: "shield", level: 2, title: "Start one from the OA page", actions: html`<a class="btn btn-primary" href="#/oa">${ui.icon("shield")}OA simulations</a>` })}`);
  }
  function wrongType(root, id, type) {
    const link = IV.sessionLink(id);
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "OA simulations", href: "#/oa" }, { label: IV.titleOf(id, "OA simulation") }], title: IV.titleOf(id, "OA simulation"), lead: type === "mock" ? "This session is a mock interview, not an OA simulation." : `This session is a ${type === "revision" ? "revision session" : "mixed set"}, not an OA simulation.` })}
      <div class="btn-row">${type === "mock" ? html`<a class="btn btn-primary" href="#/mock/${encodeURIComponent(id)}" data-testid="oa-to-mock">${ui.icon("interview")}Open the mock</a>` : ""}${link ? html`<a class="btn btn-secondary" href="${link.href}">${ui.icon("calendar")}Open the session</a>` : ""}<a class="btn btn-ghost" href="#/oa/adhoc-0">Start an ad-hoc OA instead</a></div>`);
  }

  function oaPage(root, args, ctx) {
    const id = String(args[0] || "");
    if (id === "adhoc-0") { DSA.router.go(`#/oa/${IV.newAdhoc()}${ctx.params.format ? "?format=" + encodeURIComponent(ctx.params.format) : ""}`, { replace: true }); return; }
    if (!IV.validOAId(id)) return notFound(root, id);
    const type = IV.planType(id);
    if (type && type !== "oa") return wrongType(root, id, type);
    const signal = ctx.signal;
    const link = IV.sessionLink(id);
    const planFmt = () => { if (id === "m28-oa") return IV.oaChoice(id).format; if (IV.isAdhoc(id)) return null; const r = (data().sessions || {})[id]; const it = IV.planInfo(id); return (r && r.format) || (it && it.format) || null; };
    let fmtId = (IV.live().oa && IV.live().oa.id === id && IV.live().oa.format) || (savedOf(id) && savedOf(id).format) || planFmt() || (ctx.params.format && IV.oaFormat(ctx.params.format) && ctx.params.format) || IV.oaFormats()[0].id;
    const L = () => { const o = IV.live().oa; return o && o.id === id ? o : null; };
    const editors = new Map();           // pid → { ed, save }
    let shown = null, warned = {}, tabsEl = null;
    function stage() {
      const o = IV.live().oa;
      if (o && o.id === id) return Date.now() >= o.endsAt ? "expired" : "live";
      if (savedOf(id)) return "results";
      if (o) return "other";
      return "setup";
    }
    const head = (title, eyebrow) => ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "OA simulations", href: "#/oa" }, { label: IV.titleOf(id, "OA simulation") }], eyebrow, title: title || IV.titleOf(id, "OA simulation"), lead: link ? html`Part of your plan: <a href="${link.href}">${link.label}</a>.` : null });

    // ---------------------------------------------------------- setup
    function fmtCard(f, fixed) {
      return html`<div class="oa-fmt card card-soft" data-testid="oa-format" data-format="${f.id}"><p class="oa-fmt-title"><b>${f.title}</b></p>
        <dl class="meta-list"><dt>Time</dt><dd>${f.minutes} minutes, one fixed clock</dd><dt>Tasks</dt><dd>${U.plural(f.tasks, "task")}${f.difficulty.length ? `: ${f.difficulty.slice(0, f.tasks).join(", ")}` : ""}, in any order</dd><dt>Scoring</dt><dd>${f.partialCredit ? "Partial credit: every passed test counts, from the pass pattern of your RESULT line" : "Full passes only"}</dd>${f.stdin ? html`<dt>Input</dt><dd>Standard input where the problem is judge-style</dd>` : ""}</dl>
        ${f.html ? html`<div class="prose small mt-2">${raw(f.html)}</div>` : ""}${fixed ? html`<p class="small muted mt-2 mb-0">${fixed}</p>` : ""}</div>`;
    }
    function setupView() {
      const f = fmtOf(fmtId);
      const ch = IV.oaChoice(id, f);
      const fixed = id === "m28-oa" ? "The final OA uses its fixed problems." : !IV.isAdhoc(id) ? "The plan chose this format for the week." : "";
      const minutes = (id === "m28-oa" && ch.minutes) || f.minutes;
      const missing = ch.problems.filter(pid => !IV.ready(IV.problem(pid)));
      const pickFmt = IV.isAdhoc(id) ? html`<fieldset><legend class="sr-only">Format</legend><div class="option-cards">${IV.oaFormats().map(x => html`<label class="option-card" data-testid="oa-format-${x.id}"><input type="radio" name="oa-format" value="${x.id}"${x.id === f.id ? raw(" checked") : ""} aria-describedby="oaf-${x.id}-meta"><span class="option-card-body"><span class="option-card-title">${x.title}</span><span class="option-card-figures" id="oaf-${x.id}-meta"><b>${x.minutes} minutes</b> · ${U.plural(x.tasks, "task")}${x.stdin ? " · standard input" : ""}</span></span></label>`)}</div></fieldset>${fmtCard(f)}` : fmtCard(f, fixed);
      return html`<section class="oa-stage" aria-labelledby="oa-h-fmt" data-stage="setup"><h2 id="oa-h-fmt" class="oa-h" tabindex="-1">The format</h2><div data-sec="fmt">${pickFmt}</div>
          <p class="small" data-testid="oa-task-count">${ch.problems.length ? html`${U.plural(ch.problems.length, "task")} chosen${ch.frozen ? " and kept for this session" : ""}. Their titles appear when the clock starts.` : html`<b>No problem is ready for this OA yet.</b>`}${ch.note ? html` <span class="muted">${ch.note}</span>` : ""}</p>
          ${missing.length ? ui.callout("warn", html`<p class="mb-0">${U.plural(missing.length, "task")} of this OA ${missing.length === 1 ? "has" : "have"} no runnable page in this build yet, so ${missing.length === 1 ? "it is" : "they are"} self-checked: you mark ${missing.length === 1 ? "it" : "them"} solved or not, worth one test each.</p>`, { title: "Some tasks cannot be run here" }) : ""}</section>
        <section class="oa-stage" aria-labelledby="oa-h-rules"><h2 id="oa-h-rules" class="oa-h">The rules</h2><ul class="oa-rules">${IV.oaRules().map(r => html`<li>${r}</li>`)}</ul></section>
        <section class="oa-stage" aria-labelledby="oa-h-honour"><h2 id="oa-h-honour" class="oa-h">Honour system</h2>
          <form class="form oa-honour" data-form="honour" novalidate><fieldset><legend class="label">Tick each one before you start</legend><div class="checks">${IV.HONOUR.map(h => html`<div data-testid="oa-check-${h.id}">${ui.check({ id: "oa-ck-" + h.id, name: "honour", value: h.id, label: h.label })}</div>`)}</div></fieldset>
          <p class="field-error" id="oa-honour-err" hidden>${ui.icon("alert")}<span>Tick every item first: the simulation only means something under real conditions.</span></p>
          ${IV.integrity()}
          <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="oa-start"${ch.problems.length ? "" : raw(" disabled")}>${ui.icon("play")}Start the clock: ${minutes} minutes</button></p></form></section>`;
    }
    function start(form) {
      const ticked = Array.from(form.querySelectorAll('input[name="honour"]:checked')).map(x => x.value);
      const err = form.querySelector("#oa-honour-err");
      if (ticked.length < IV.HONOUR.length) { err.hidden = false; const first = form.querySelector('input[name="honour"]:not(:checked)'); if (first) first.focus(); ui.announce("Tick every item of the honour checklist first."); return; }
      err.hidden = true;
      if (IV.live().oa) return;
      if (IV.isPlanId(id) && DSA.plan && DSA.plan.startSession) { try { DSA.plan.startSession(id); } catch (e) { console.error("DSA: the session could not start", e); } }
      const f = fmtOf(fmtId);
      const ch = IV.oaChoice(id, f);
      if (!ch.problems.length) return;
      const minutes = (id === "m28-oa" && ch.minutes) || f.minutes;
      const now = Date.now();
      const seenSet = DSA.plan && DSA.plan.pure && DSA.plan.pure.seenProblems ? DSA.plan.pure.seenProblems(data(), id) : new Set();
      IV.setLive("oa", { id, format: ch.format || f.id, problems: ch.problems.slice(), minutes, startedAt: now, endsAt: now + minutes * 60000, checks: ticked, results: {}, self: {}, spent: {}, active: ch.problems[0], activeSince: now, seen: Object.fromEntries(ch.problems.map(pid => [pid, seenSet.has(pid)])) });
      if (IV.isPlanId(id)) DSA.store.update(d => { const s = d.sessions[id]; if (s) { s.format = ch.format || f.id; s.problems = ch.problems.slice(); } }, { reason: "oa" });
      ui.announce(`The clock has started: ${minutes} minutes for ${U.plural(ch.problems.length, "task")}.`);
      ensureWatch();
      draw(true);
    }

    // ---------------------------------------------------------- the workspace
    function statusOf(pid) {
      const o = L(), p = IV.problem(pid), r = o && o.results && o.results[pid];
      if (r) return { text: `${r.passed}/${r.total}`, tone: r.full ? "ok" : "warn", label: r.full ? "Full" : "Partial" };
      if (!IV.ready(p)) { const s = o && o.self && pid in o.self ? o.self[pid] : null; return { text: s == null ? "–" : s ? "1/1" : "0/1", tone: s ? "ok" : "neutral", label: "Self-checked" }; }
      return { text: "–", tone: "neutral", label: "No result yet" };
    }
    function liveView() {
      const o = L();
      const f = fmtOf(o.format, o);
      const n = o.problems.length;
      const tabs = o.problems.map((pid, i) => ({ id: pid, label: `Task ${i + 1}`, html: html`<div class="oa-task-slot" data-slot="${pid}"></div>`, badge: statusOf(pid).text }));
      return html`<div class="oa-bar card" data-testid="oa-bar"><div class="oa-clock"><span class="oa-clock-label">Time left</span><span class="oa-clock-time tabular" role="timer" data-clock data-testid="oa-clock">${IV.clock(o.endsAt - Date.now() + 999)}</span><span class="small muted">ends at ${IV.hm(o.endsAt)}</span></div>
          <p class="oa-bar-sum small mb-0" data-sum data-testid="oa-summary"></p>
          <div class="btn-row"><button type="button" class="btn btn-secondary btn-sm" data-act="submit" data-testid="oa-submit">${ui.icon("check-circle")}Submit now</button></div>
          <p class="oa-bar-note small muted mb-0">${f.title} · no pause, no hints, paste blocked · ${o.minutes} minutes</p></div>
        <section class="oa-stage" aria-labelledby="oa-h-tasks" data-stage="live"><h2 id="oa-h-tasks" class="sr-only" tabindex="-1">Tasks</h2>
          ${ui.tabs({ id: "oa-tasks", label: `Tasks, ${n} in all, any order`, tabs, selected: o.active || o.problems[0], pills: true })}</section>`;
    }
    function taskHTML(pid, i, n) {
      const p = IV.problem(pid);
      if (!p) return html`<p class="muted">This task (${pid}) is not in the course data.</p>`;
      const ready = IV.ready(p);
      const kinds = IV.suiteKinds(p);
      const count = k => kinds.filter(x => x === k).length;
      const total = IV.expectedTotal(p);
      const o = L();
      const r = o && o.results && o.results[pid];
      const stdin = ready && p.harness.kind === "stdin";
      const body = ready ? html`
        <section class="oa-part" aria-labelledby="oa-h-code-${i}"><h3 id="oa-h-code-${i}" class="oa-h3">Your code</h3>
          <div class="oa-editor" data-editor="${pid}" data-testid="oa-editor-slot-${i}" data-no-enhance><pre class="pp-editor-wait" aria-hidden="true">${stub(p)}</pre></div>
          <p class="small muted mb-0" data-draft="${pid}" aria-live="polite">Saved in this browser as you type.</p></section>
        <section class="oa-part" aria-labelledby="oa-h-run-${i}"><h3 id="oa-h-run-${i}" class="oa-h3">Run it and submit the RESULT line</h3>
          <p class="small">The ${stdin ? "judge package" : "harness"} is built from your code above. As in a real OA it does not print the inputs of hidden tests: ${[count("visible") && U.plural(count("visible"), "visible test"), count("hidden") && U.plural(count("hidden"), "hidden test"), count("perf") && U.plural(count("perf"), "performance test", "performance tests")].filter(Boolean).join(", ")}, ${total} in all.</p>
          <p class="btn-row"><button type="button" class="btn btn-secondary btn-sm" data-act="download" data-pid="${pid}" data-testid="oa-download-${i}">${ui.icon("download")}Download ${stdin ? p.id + ".zip" : p.id + ".java"}</button></p>
          ${ui.terminal(stdin ? [{ cmd: `unzip -o ${p.id}.zip && cd ${p.id}` }, { cmd: "bash run-tests.sh" }] : [{ cmd: `java --source 21 ${p.id}.java` }], { shell: "bash", title: "WSL or Linux (PowerShell: the same java command, or run-tests.ps1)" })}
          <form class="oa-result-form" data-form="result" data-pid="${pid}" novalidate>
            ${ui.field({ id: "oa-res-" + i, type: "textarea", rows: 2, label: "Paste the RESULT line", hint: `The last line it printed: RESULT ${p.id} ${p.harness.suite} …/${total} followed by the pass pattern and a check code. The latest verified line is your submission for this task.`, attrs: { "data-testid": "oa-result-input-" + i, spellcheck: "false", autocomplete: "off", autocapitalize: "none" } })}
            <p class="btn-row"><button type="submit" class="btn btn-primary btn-sm" data-testid="oa-result-check-${i}">${ui.icon("check")}Check and submit the line</button></p></form>
          <div class="oa-result" data-result="${pid}" aria-live="polite" data-testid="oa-result-status-${i}">${resultHTML(p, r)}</div></section>`
        : html`${ui.callout("info", html`<p>This problem has no runnable page in this build yet${p.url ? html`. Solve it on <a href="${p.url}">the official site</a> under the same clock` : ""}, then say whether your solution passed. Self-checked tasks are worth one test.</p>`, { title: "Self-checked task" })}
          <fieldset class="oa-self" data-pid="${pid}"><legend class="label">Did your solution pass?</legend><div class="cluster">${[["1", "Solved"], ["0", "Not solved"]].map(([v, l]) => html`<label class="check"><input type="radio" name="oa-self-${i}" value="${v}" data-self="${pid}"${o && o.self && pid in o.self && String(+o.self[pid]) === v ? raw(" checked") : ""} data-testid="oa-self-${i}-${v}"><span>${l}</span></label>`)}</div></fieldset>`;
      return html`<div class="oa-task" data-task="${pid}" data-testid="oa-task-${i}">
        <div class="oa-task-head"><h2 class="oa-h" id="oa-task-h-${i}" tabindex="-1">Task ${i + 1} of ${n}: ${p.title}</h2><p class="cluster mb-0">${IV.diffBadge(p.difficulty)}${ready ? ui.badge(U.plural(total, "test"), "neutral") : ""}${p.source ? html`<span class="small muted">${p.source}</span>` : ""}</p></div>
        <section class="oa-part oa-statement" aria-labelledby="oa-h-st-${i}"><h3 id="oa-h-st-${i}" class="oa-h3">The task</h3>${IV.problemSheet(p, { level: 4, clarify: true })}</section>
        ${body}</div>`;
    }
    function resultHTML(p, r, err) {
      if (err) return ui.callout("bad", html`<p class="mb-0">${err} Nothing was recorded.</p>`, { title: "Not accepted", icon: "x-circle" });
      if (!r) return html`<p class="small muted mb-0">${ui.icon("info")} No verified line yet: this task scores 0 until one is checked.</p>`;
      return r.full ? ui.callout("ok", html`<p>All ${r.total} tests passed, checked at ${IV.hm(r.at)}.</p>${IV.patternHTML(p, r.pattern)}<p class="small muted mb-0">${IV.patternParts(p, r.pattern)}</p>`, { title: `Full credit: ${r.passed}/${r.total}`, icon: "check-circle" })
        : ui.callout("warn", html`<p>${r.passed} of ${r.total} tests passed, checked at ${IV.hm(r.at)}. Partial credit counts; improve it and submit a new line if there is time.</p>${IV.patternHTML(p, r.pattern)}<p class="small muted mb-0">${IV.patternParts(p, r.pattern)}</p>`, { title: `Partial credit: ${r.passed}/${r.total}` });
    }
    function mountTask(pid) {
      const o = L();
      if (!o || !tabsEl) return;
      const slot = root.querySelector(`[data-slot="${CSS.escape(pid)}"]`);
      if (!slot || slot.dataset.mounted) return;
      slot.dataset.mounted = "1";
      const i = o.problems.indexOf(pid);
      slot.innerHTML = String(taskHTML(pid, i, o.problems.length));
      ui.enhance(slot);
      const p = IV.problem(pid);
      if (!IV.ready(p)) return;
      const box = slot.querySelector("[data-editor]"), status = slot.querySelector(`[data-draft="${CSS.escape(pid)}"]`);
      const key = draftKey(id, pid);
      let last = null, ed = null;
      const save = U.debounce(() => {
        if (!ed || ed.value === last) return;
        const code = ed.value;
        DSA.drafts.put(key, { code, at: Date.now() }).then(() => { last = code; if (status && !signal.aborted) status.textContent = `Saved at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}${DSA.drafts.persistent ? "" : " (in this tab only)"}.`; }).catch(e => { if (status) status.textContent = "The draft could not be saved: " + e.message; });
      }, 400);
      const mount = text => {
        if (signal.aborted || ed) return;
        box.innerHTML = "";
        last = text;
        ed = DSA.editor.mount(box, { value: text, label: p.harness.kind === "stdin" ? "Main.java" : "Solution.java", blockPaste: true, testid: "oa-editor-" + i, onChange: () => { if (status) status.textContent = "Saving…"; save(); } });
        editors.set(pid, { ed, save, p });
      };
      DSA.drafts.get(key).then(v => mount(v && typeof v.code === "string" ? v.code : stub(p)), () => mount(stub(p)));
    }
    function paintSummary() {
      const o = L();
      const box = root.querySelector("[data-sum]");
      if (!o || !box) return;
      let passed = 0, total = 0, done = 0;
      for (const pid of o.problems) {
        const p = IV.problem(pid), r = o.results && o.results[pid];
        if (r) { passed += r.passed; total += r.total; done++; }
        else if (!IV.ready(p)) { total += 1; if (o.self && pid in o.self) { done++; passed += o.self[pid] ? 1 : 0; } }
        else total += IV.expectedTotal(p);
      }
      box.textContent = `${done} of ${U.plural(o.problems.length, "task")} submitted · ${passed} of ${total} tests so far`;
      for (const pid of o.problems) {
        const tab = root.querySelector(`[role="tab"][data-tab="${CSS.escape(pid)}"]`);
        if (!tab) continue;
        const st = statusOf(pid), b = tab.querySelector(".badge");
        if (b) { b.textContent = st.text; b.className = "badge" + (st.tone === "neutral" ? "" : " badge-" + st.tone); }
        tab.setAttribute("aria-label", `${tab.querySelector("span") ? tab.querySelector("span").textContent : "Task"}: ${st.label}${st.text !== "–" ? ", " + st.text + " tests" : ""}`);
      }
    }
    function switchTo(pid) {
      const o = L();
      if (!o || o.active === pid) { mountTask(pid); return; }
      const prev = editors.get(o.active);
      if (prev) prev.save.flush();
      IV.updateLive("oa", x => { const now = Date.now(); if (x.active && x.activeSince) x.spent = Object.assign({}, x.spent, { [x.active]: ((x.spent || {})[x.active] || 0) + Math.max(0, now - x.activeSince) }); x.active = pid; x.activeSince = now; });
      mountTask(pid);
    }

    // ---------------------------------------------------------- results
    function resultsView() {
      const rec = savedOf(id);
      const f = fmtOf(rec.format, { minutes: rec.limit, problems: rec.problems });
      const tasks = IV.arr(rec.problems);
      const passed = tasks.reduce((a, t) => a + (+t.passed || 0), 0), total = tasks.reduce((a, t) => a + (+t.total || 0), 0);
      const score = total ? passed / total : null;
      const full = tasks.filter(t => t.total && t.passed === t.total).length;
      const all = DSA.metrics && DSA.metrics.oas ? DSA.metrics.oas().list : [];
      const earlier = all.filter(o => o.id !== rec.id && o.score != null && (String(o.date) < String(rec.date) || (o.date === rec.date && (data().oas || []).findIndex(x => x.id === o.id) < (data().oas || []).findIndex(x => x.id === rec.id))));
      const last = earlier[earlier.length - 1] || null;
      const meanE = earlier.length ? earlier.reduce((a, o) => a + o.score, 0) / earlier.length : null;
      const pts = v => Math.round(100 * v);
      const attempts = (data().attempts || []).filter(a => a && a.mode === "oa" && a.sessionId === id);
      const defects = (DSA.C.taxonomy && DSA.C.taxonomy.defects) || [];
      const limit = rec.limit || f.minutes;
      const cmp = score == null ? "" : last ? html`<p class="oa-cmp" data-testid="oa-compare">${pts(score) === pts(last.score) ? "The same score as" : pts(score) > pts(last.score) ? `Up ${pts(score) - pts(last.score)} points on` : `Down ${pts(last.score) - pts(score)} points on`} your last OA simulation (${pct(last.score)} on ${U.fmtDate(last.date, { noWeekday: true })})${earlier.length > 1 ? `; your earlier mean is ${pct(meanE)} over ${earlier.length}` : ""}.</p>` : html`<p class="oa-cmp" data-testid="oa-compare">Your first OA simulation: the next ones are compared with this score.</p>`;
      const rows = tasks.map((t, i) => {
        const p = IV.problem(t.pid);
        const st = t.self ? ["Self-checked", t.passed ? "ok" : "neutral", t.passed ? "check" : null] : t.pattern == null ? ["Not submitted", "bad", "x"] : t.passed === t.total ? ["Full credit", "ok", "check"] : ["Partial credit", "warn", null];
        const a = attempts.filter(x => x.problem === t.pid).pop();
        return { i, t, p, st, a };
      });
      return html`<section class="oa-stage" aria-labelledby="oa-h-res" data-stage="results" data-testid="oa-results"><h2 id="oa-h-res" class="oa-h" tabindex="-1">Results</h2>
        <div class="stats">${ui.stat({ label: "Score", icon: "star", value: score == null ? "–" : pct(score), sub: `${passed} of ${total} tests passed` })}${ui.stat({ label: "Full passes", icon: "check-circle", value: `${full} of ${tasks.length}`, sub: "tasks with every test passed" })}${ui.stat({ label: "Time used", icon: "clock", value: rec.minutes, unit: "min", sub: `of ${limit} · ${rec.reason === "time" ? "time ran out" : "submitted early"}` })}</div>
        <p class="sr-only" data-testid="oa-total">${passed}/${total}</p>${cmp}
        <div class="table-wrap" role="region" aria-label="Score per task" tabindex="0"><table class="table table-compact oa-res-table" data-testid="oa-task-table"><caption class="sr-only">Score per task</caption>
          <thead><tr><th scope="col">Task</th><th scope="col">Problem</th><th scope="col" class="num">Tests</th><th scope="col">Result</th><th scope="col" class="num">Time on it</th><th scope="col">Pattern</th></tr></thead>
          <tbody>${rows.map(r => html`<tr data-testid="oa-row-${r.i}" data-pid="${r.t.pid}"><th scope="row">Task ${r.i + 1}</th><td><a href="#/problem/${r.t.pid}">${r.p ? r.p.title : r.t.pid}</a><div class="small muted">${r.p ? [r.p.source, r.p.difficulty].filter(Boolean).join(" · ") : ""}${r.p && IV.arr(r.p.patterns).length ? html` · ${r.p.patterns.map(x => DSA.course.patternName(x)).join(", ")}` : ""}</div></td>
            <td class="num" data-testid="oa-row-score-${r.i}">${r.t.passed}/${r.t.total}</td><td>${ui.badge(r.st[0], r.st[1], { icon: r.st[2] })}</td><td class="num">${rec.spent && rec.spent[r.t.pid] != null ? IV.clock(rec.spent[r.t.pid] * 1000) : "–"}</td>
            <td>${r.t.pattern ? IV.patternHTML(r.p, r.t.pattern) : html`<span class="muted small">–</span>`}</td></tr>`)}</tbody></table></div>
        <h3 class="oa-h3 mt-4">Debrief</h3><p class="small">Open each task to read the solution and write its insight card. For every task without full credit, name what went wrong: the defect Pareto grows from these.</p>
        <ul class="list-plain oa-debrief" role="list">${rows.filter(r => r.a && r.a.outcome !== "clean").map(r => html`<li class="oa-debrief-row"><span class="grow"><b>Task ${r.i + 1}</b> · <a href="#/problem/${r.t.pid}">${r.p ? r.p.title : r.t.pid}</a></span>
            <span class="field oa-defect"><label class="label small" for="oa-df-${r.a.id}">Defect category</label><span class="select-wrap"><select class="select" id="oa-df-${r.a.id}" data-defect="${r.a.id}" data-testid="oa-defect-${r.i}"><option value="">Choose…</option>${defects.map(d => html`<option value="${d.id}"${r.a.defect === d.id ? raw(" selected") : ""}>${d.label}</option>`)}</select>${ui.icon("chevron")}</span></span></li>`)}</ul>
        ${all.filter(o => o.score != null).length > 1 && DSA.charts ? html`<h3 class="oa-h3 mt-4">Compared with earlier OA simulations</h3>${scoreChart(all, rec.id)}` : ""}
        <p class="btn-row mt-4">${link ? html`<a class="btn btn-primary" href="${link.href}">${ui.icon("calendar")}Back to the session</a>` : ""}<a class="btn btn-secondary" href="#/oa">${ui.icon("shield")}All OA simulations</a><a class="btn btn-ghost" href="#/oa/adhoc-0">Start another OA</a></p></section>`;
    }
    function otherView() {
      const o = IV.live().oa;
      return html`<section class="oa-stage" data-stage="other">${ui.callout("warn", html`<p>${IV.titleOf(o.id, "OA simulation")} is running until ${IV.hm(o.endsAt)}. Only one OA simulation runs at a time, as on a real platform.</p><p class="btn-row mb-0"><a class="btn btn-primary btn-sm" href="#/oa/${encodeURIComponent(o.id)}" data-testid="oa-other-link">Go to it</a><button type="button" class="btn btn-ghost btn-sm" data-act="submit-other" data-testid="oa-submit-other">Submit it now and start here</button></p>`, { title: "Another OA simulation is running" })}</section>`;
    }

    // ---------------------------------------------------------- drawing and the clock
    function draw(focus) {
      let st = stage();
      if (st === "expired") { flushAll(); const rec = submit("time"); st = rec ? "results" : stage(); if (rec) { ui.announce("Time is up. Your OA simulation was submitted."); } }
      shown = st;
      editors.clear(); tabsEl = null;
      const view = st === "setup" ? setupView() : st === "live" ? liveView() : st === "results" ? resultsView() : otherView();
      root.innerHTML = String(html`<div class="oa-page" data-testid="oa-page" data-stage="${st}" data-oa="${id}">${head(null, st === "results" ? "OA simulation · results" : "OA simulation")}${view}</div>`);
      ui.enhance(root);
      if (st === "live") {
        tabsEl = root.querySelector('[data-ui="tabs"]');
        const o = L();
        if (o.active && !o.activeSince) IV.updateLive("oa", x => { if (x.active && !x.activeSince) x.activeSince = Date.now(); });
        mountTask(o.active || o.problems[0]);
        paintSummary();
        tick();
      }
      if (st === "results" && DSA.charts) { /* the chart toggles are wired once below */ }
      if (focus) { const h = root.querySelector(".oa-stage .oa-h") || root.querySelector("h1"); if (h) { if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1"); window.scrollTo(0, 0); h.focus({ preventScroll: true }); } }
    }
    function flushAll() { for (const e of editors.values()) { try { e.save.flush(); } catch (err) { /* ignore */ } } }
    function tick() {
      if (shown !== "live") return;
      const o = L();
      if (!o) { draw(true); return; }
      const left = o.endsAt - Date.now();
      const c = root.querySelector("[data-clock]");
      if (left <= 0) {
        flushAll();
        submit("time");
        ui.announce("Time is up. Your OA simulation was submitted.");
        ui.toast("Time is up: the OA simulation was submitted with the lines you had checked.", "warn", { timeout: 8000 });
        draw(true);
        return;
      }
      if (c) { c.textContent = IV.clock(left + 999); c.parentElement.classList.toggle("is-low", left <= 5 * 60000); }
      for (const m of [10, 5, 1]) if (left <= m * 60000 && !warned[m]) { warned[m] = true; ui.announce(`${U.plural(m, "minute")} left.`); if (m === 5) ui.toast("Five minutes left: submit what you have.", "info"); }
    }
    for (const m of [10, 5, 1]) { const o = L(); if (o && o.endsAt - Date.now() <= m * 60000) warned[m] = true; }
    const iv = setInterval(tick, 1000);

    // ---------------------------------------------------------- events
    U.on(root, "change", 'input[name="oa-format"]', (e, r) => {
      fmtId = r.value;
      root.innerHTML = "";
      draw(false);
      const again = root.querySelector(`input[name="oa-format"][value="${CSS.escape(fmtId)}"]`); if (again) again.focus();
      try { history.replaceState(history.state, "", `#/oa/${id}?format=${encodeURIComponent(fmtId)}`); } catch (err) { /* ignore */ }
    }, { signal });
    U.on(root, "submit", "[data-form=honour]", e => { e.preventDefault(); start(e.target); }, { signal });
    U.on(root, "change", 'input[name="honour"]', () => { const err = root.querySelector("#oa-honour-err"); if (err && root.querySelectorAll('input[name="honour"]:not(:checked)').length === 0) err.hidden = true; }, { signal });
    U.on(root, "tabchange", '[data-ui="tabs"]', e => { if (shown === "live" && e.detail && e.detail.id) switchTo(e.detail.id); }, { signal });
    U.on(root, "change", "[data-self]", (e, r) => {
      const pid = r.dataset.self;
      if (!L() || Date.now() >= L().endsAt) { tick(); return; }
      IV.updateLive("oa", x => { x.self = Object.assign({}, x.self, { [pid]: r.value === "1" }); }, { now: true });
      paintSummary();
      ui.announce(r.value === "1" ? "Marked as solved." : "Marked as not solved.");
    }, { signal });
    U.on(root, "submit", "[data-form=result]", e => {
      e.preventDefault();
      const form = e.target, pid = form.dataset.pid, p = IV.problem(pid);
      const input = form.querySelector("textarea"), box = root.querySelector(`[data-result="${CSS.escape(pid)}"]`);
      if (!L() || Date.now() >= L().endsAt) { box.innerHTML = String(resultHTML(p, null, "Time is up, so this line was not counted.")); tick(); return; }
      const text = String(input.value || "");
      const m = RESULT_RE.exec(text);
      const line = m ? m[0] : text.trim();
      if (!line) { ui.fieldError(input, "Paste the RESULT line first."); input.focus(); return; }
      ui.fieldError(input, null);
      const v = window.HarnessCore.verifyResult(line, p.id, p.harness.suite, IV.expectedTotal(p));
      if (!v.ok) { box.innerHTML = String(resultHTML(p, null, v.reason)); ui.announce("The RESULT line was not accepted: " + v.reason); return; }
      const r = { passed: v.passed, total: v.total, pattern: v.pattern, full: v.full, at: Date.now() };
      IV.updateLive("oa", x => { x.results = Object.assign({}, x.results, { [pid]: r }); }, { now: true });
      box.innerHTML = String(resultHTML(p, r));
      input.value = "";
      paintSummary();
      ui.announce(v.full ? `Full credit: ${v.passed} of ${v.total} tests.` : `Partial credit: ${v.passed} of ${v.total} tests.`);
    }, { signal });
    U.on(root, "click", "[data-act]", (e, b) => {
      const act = b.dataset.act;
      if (act === "download") {
        const pid = b.dataset.pid, p = IV.problem(pid), ent = editors.get(pid);
        if (!IV.ready(p)) return;
        const code = ent && ent.ed ? ent.ed.value : stub(p);
        try {
          if (p.harness.kind === "stdin") { const bytes = window.HarnessCore.zip(harness().judgePackage(p, code), p.id); U.download(p.id + ".zip", bytes, "application/zip"); ui.toast(`Downloaded ${p.id}.zip.`, "ok", { timeout: 3000 }); }
          else { const f = harness().methodHarness(p, code, { oa: true }); U.download(f.name, f.content, "text/x-java;charset=utf-8"); ui.toast(`Downloaded ${f.name}.`, "ok", { timeout: 3000 }); }
        } catch (err) { console.error("DSA: the OA harness could not be built", err); ui.toast("The harness could not be built: " + err.message, "bad"); }
      } else if (act === "submit") {
        const o = L();
        if (!o) return;
        const left = Math.max(0, Math.ceil((o.endsAt - Date.now()) / 60000));
        ui.confirm({ title: "Submit the OA simulation?", message: `${U.plural(left, "minute")} ${left === 1 ? "is" : "are"} left. The latest verified RESULT line of each task counts; you cannot change anything afterwards.`, okLabel: "Submit" }).then(ok => {
          if (!ok || signal.aborted) return;
          flushAll();
          submit("submit");
          ui.toast("OA simulation submitted.", "ok");
          draw(true);
        });
      } else if (act === "submit-other") {
        ui.confirm({ title: "Submit the other OA simulation?", message: "It is scored with the RESULT lines checked so far.", okLabel: "Submit it", danger: true }).then(ok => { if (ok && !signal.aborted) { submit("submit"); draw(true); } });
      }
    }, { signal });
    U.on(root, "change", "[data-defect]", (e, sel) => {
      const aid = sel.dataset.defect, v = sel.value || null;
      DSA.store.update(d => { const a = (d.attempts || []).find(x => x && x.id === aid); if (a) a.defect = v; }, { reason: "attempt-defect" });
      ui.toast(v ? `Sorted as “${DSA.metrics ? DSA.metrics.defectLabel(v) : v}”.` : "Defect cleared.", "ok", { timeout: 2500 });
    }, { signal });
    if (DSA.charts) DSA.charts.wire(root, signal);
    const onHide = () => { if (document.visibilityState === "hidden") flushAll(); };
    document.addEventListener("visibilitychange", onHide, { signal });
    draw(false);
    return () => {
      clearInterval(iv);
      flushAll();
      for (const e of editors.values()) { try { e.ed.destroy(); } catch (err) { /* ignore */ } }
      // time on a task counts only while its tab is open on this screen
      if (L()) IV.updateLive("oa", x => { const now = Date.now(); if (x.active && x.activeSince) x.spent = Object.assign({}, x.spent, { [x.active]: ((x.spent || {})[x.active] || 0) + Math.max(0, Math.min(now, x.endsAt) - x.activeSince) }); x.activeSince = null; }, { now: true });
    };
  }

  function render(root, args, ctx) {
    if (!args[0]) return oaIndex(root, ctx);
    return oaPage(root, args, ctx);
  }
  DSA.router.register("oa", render, { title: args => (args[0] ? "OA simulation" : "OA simulations"), nav: "interview" });
})();
