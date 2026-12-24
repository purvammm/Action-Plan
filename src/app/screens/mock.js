/* mock.js · #/mocks (formats, schedule, history, rubric trends), #/mock/<id> (one mock
 * interview) and #/mock/<id>/pack (the printable interviewer sheet) (brief A4, A10, B2).
 * id: a weekly or interview-mode session (wk-<n>, iv-<n>-<k>), the final checkpoint (m28-cp) or
 * an ad-hoc mock (adhoc-<timestamp>). A mock runs: pick the format, the integrity reminder, a
 * 5-minute warm-up on an easy problem, the main round with a clock that cannot be paused, the
 * protocol card and the problem pages opened in mock mode, then scoring on the five-dimension
 * rubric (1–4 with written anchors) plus the time to a working solution, notes and one repair
 * action, saved to state.mocks. The running mock lives in state.ivLive.mock, so the clock
 * survives reloads. Formats with their own shape: "defend your submission" (one of the
 * learner's solved problems and its saved draft, with "why this line?" prompts), the paper
 * round (print the problem, solve on paper, type it in) and the AI-enabled codebase round
 * (#/codebase). Plan sessions are finished with DSA.plan.finishSession when the mock is saved;
 * m28-cp only ticks its step, because its session page holds the readiness review. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const IV = (DSA.interview = DSA.interview || {});
  const data = () => DSA.store.data;
  const savedOf = id => (data().mocks || []).filter(m => m && m.session === id).pop() || null;
  const byDate = (a, b) => String(a.date || "").localeCompare(String(b.date || "")) || String(a.startedAt || "").localeCompare(String(b.startedAt || ""));
  const roundStart = L => L.roundAt || (L.warmup && L.warmupMin ? L.startedAt + L.warmupMin * 60000 : L.startedAt);
  const fmtTitle = id => { const f = IV.format(id); return f ? f.title : id === "dsa90" ? "90-day guide mock" : id || "Mock"; };
  const attemptsIn = (pid, sid) => (data().attempts || []).filter(a => a && a.problem === pid && a.sessionId === sid);
  const OUT = { clean: "Clean solve", hinted: "Solved with hints", read: "Read the solution", failed: "Not solved" };

  // ================================================================ #/mocks
  function scheduleItems() {
    if (!DSA.plan || !DSA.plan.projected) return [];
    let items = [];
    try { items = DSA.plan.projected({}); } catch (e) { items = []; }
    return items.filter(it => ((it.kind === "weekly" || it.kind === "interview") && (it.sub === "mock" || it.sub === "oa")) || it.id === "m28-cp" || it.id === "m28-oa");
  }
  IV.scheduleItems = scheduleItems;
  /** The upcoming plan mocks or OA simulations as rows linking to #/mock/<id> or #/oa/<id>. */
  IV.scheduleHTML = function (want, testid) {
    const all = scheduleItems().filter(it => (want === "oa" ? it.sub === "oa" || it.id === "m28-oa" : it.sub === "mock" || it.id === "m28-cp"));
    if (!DSA.plan) return html`<p class="muted mb-0">The plan engine is not in this build, so nothing is scheduled. Start an ad-hoc ${want === "oa" ? "OA simulation" : "mock"} any time.</p>`;
    if (!all.length) return html`<p class="muted mb-0" data-testid="${testid}">None in the projected plan yet: from the second half of the course the weekly sessions rotate mock, OA simulation, mock, mixed set.</p>`;
    const today = U.todayISO();
    const open = all.filter(it => !it.done), done = all.filter(it => it.done);
    const next = open.filter(it => it.date >= today).slice(0, 6).concat(open.filter(it => it.date < today).slice(-2));
    const href = it => (want === "oa" ? "#/oa/" : "#/mock/") + encodeURIComponent(it.id);
    const badge = it => (DSA.planView && DSA.planView.statusBadge ? DSA.planView.statusBadge(it) : ui.badge(it.done ? "Done" : U.fmtShort(it.date), it.done ? "ok" : "neutral"));
    return html`<p class="small muted">${U.plural(all.length, want === "oa" ? "OA simulation" : "mock")} in the projected plan: ${done.length} done, ${open.length} to come.</p>
      <ul class="list-plain mk-sched" role="list" data-testid="${testid}">${next.sort((a, b) => (a.date < b.date ? -1 : 1)).map(it => html`<li class="mk-sched-row"><span class="mk-sched-date">${U.fmtDate(it.date)}</span><a href="${href(it)}">${it.title}</a><span>${badge(it)}</span></li>`)}</ul>`;
  };
  function rubricHTML(R, opts = {}) {
    return html`<div class="mk-rubric-ref">${R.dims.map(d => html`<section class="mk-rubric-dim" aria-labelledby="rb-${opts.prefix || "r"}-${d.id}"><h3 id="rb-${opts.prefix || "r"}-${d.id}" class="mk-h3">${d.label}</h3><ol class="mk-anchors">${d.anchors.map(a => html`<li><span class="mk-anchor-n" aria-hidden="true">${a.n}</span><span><span class="sr-only">${a.n}: </span>${a.text}</span></li>`)}</ol></section>`)}
      ${R.time ? html`<div class="prose small mt-3">${raw(R.time)}</div>` : html`<p class="small muted mt-3 mb-0">Also record the minutes from the start of the round to the first working solution (it passes the examples). It matters in every format: in three consecutive mocks it should be under 45.</p>`}</div>`;
  }
  IV.rubricHTML = rubricHTML;

  function mocksIndex(root, ctx) {
    const formats = IV.formats();
    const live = IV.live().mock;
    const mk = DSA.metrics && DSA.metrics.mocks ? DSA.metrics.mocks() : null;
    const list = (data().mocks || []).filter(m => m && m.scores).slice().sort(byDate).reverse();
    const R = IV.rubric();
    const rec = DSA.metrics && DSA.metrics.record ? DSA.metrics.record() : null;
    const checks = rec ? rec.checks.filter(c => c.id === "mocks" || c.id === "consecutive") : [];
    const chart = (() => {
      if (!mk || !mk.mocks.length || !DSA.charts) return ui.empty({ icon: "trend", title: "No scored mock yet", msg: "Score each mock on the five dimensions and the trend of each one appears here." });
      return DSA.charts.line({ id: "mk-trend", title: "Rubric scores per mock, 1 to 4", xLabels: mk.mocks.map(m => U.fmtShort(m.date)), yMin: 0, yMax: 4, ticks: [0, 1, 2, 3, 4],
        series: mk.dims.map(d => ({ name: d.label, values: d.series.map(p => p.value) })),
        label: `Rubric trends over ${U.plural(mk.mocks.length, "mock")}; the latest mean is ${(mk.mocks[mk.mocks.length - 1].mean || 0).toFixed(1)} of 4.`,
        table: ui.table({ caption: "Rubric scores per mock", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date, { noWeekday: true }) }].concat(mk.dims.map(d => ({ key: d.id, label: d.label.split(" ")[0], num: true, render: r => (r.scores[d.id] != null ? r.scores[d.id] : "–") })), [{ key: "workingAt", label: "Working at (min)", num: true, render: r => (r.workingAt == null ? "–" : r.workingAt) }]), rows: mk.mocks }) });
    })();
    const fmtCard = f => ui.card({ level: 3, title: f.title, eyebrow: `${IV.KIND_LABEL[f.kind] || "Mock"} · ${f.minutes} min${f.warmup ? ` + ${f.warmup}-minute warm-up` : ""}`, attrs: { "data-testid": "mk-format-card", "data-format": f.id },
      body: html`${f.structure ? raw(f.structure) : ""}<ol class="mk-steps-mini">${f.steps.map(s => html`<li><span class="nowrap tabular">${s.minutes} min</span> ${s.label}</li>`)}</ol>`,
      foot: html`<a class="btn btn-secondary btn-sm" href="#/mock/adhoc-0?format=${encodeURIComponent(f.id)}" data-adhoc="${f.id}">${ui.icon("play")}Practise this format</a>` });
    root.innerHTML = String(html`${ui.pageHead({ eyebrow: "Interview preparation", title: "Mock interviews", lead: "Timed rounds the way interviewers run them: a warm-up, the round with a clock you cannot pause, then scoring on five dimensions. Run them alone or hand a friend the mock pack.",
        actions: html`<a class="btn btn-primary" href="#/mock/adhoc-0" data-adhoc="" data-testid="mk-new">${ui.icon("play")}Start an ad-hoc mock</a>` })}
      ${IV.subnav("mocks")}
      <div class="mk-index" data-testid="mocks-page">
      ${live ? ui.callout("info", html`<p class="mb-0">${IV.titleOf(live.id, "mock")} started at ${IV.hm(live.startedAt)}. <a href="#/mock/${encodeURIComponent(live.id)}" data-testid="mk-live-link">Go back to it</a>.</p>`, { title: "A mock is in progress", icon: "timer" }) : ""}
      <section class="section" aria-labelledby="mk-h-formats"><div class="section-title"><h2 id="mk-h-formats">Formats</h2>${IV.formatsFromBank() ? "" : html`<span class="small muted">From the course brief; the detailed format notes arrive with the interview bank.</span>`}</div>
        <div class="grid grid-2 mk-formats">${formats.map(fmtCard)}</div></section>
      <section class="section" aria-labelledby="mk-h-sched"><h2 id="mk-h-sched">In your plan</h2>${IV.scheduleHTML("mock", "mk-schedule")}</section>
      <section class="section" aria-labelledby="mk-h-hist"><h2 id="mk-h-hist">History</h2>
        ${list.length ? ui.table({ caption: "Mock interviews, newest first", compact: true, columns: [
          { key: "date", label: "Date", rowHeader: true, render: m => html`<span class="nowrap">${U.fmtDate(m.date, { noWeekday: true })}</span>` },
          { key: "format", label: "Format", render: m => (m.legacy || m.format === "dsa90" ? "90-day guide" : fmtTitle(m.format)) },
          { key: "mean", label: "Mean", num: true, render: m => { const v = IV.mean(m.scores); return v == null ? "–" : v.toFixed(1); } },
          { key: "workingAt", label: "Working at", num: true, render: m => (m.workingAt == null ? "–" : `${m.workingAt} min`) },
          { key: "repair", label: "Repair action", render: m => (m.repair ? html`<span class="mk-repair-cell">${m.repair}</span>` : "–") },
          { key: "open", label: html`<span class="sr-only">Open</span>`, render: m => (m.session ? html`<a href="#/mock/${encodeURIComponent(m.session)}" aria-label="Open the mock of ${U.fmtDate(m.date)}">Open</a>` : "") }
        ], rows: list }) : html`<p class="muted mb-0" data-testid="mk-history-empty">No mock yet. The first one is the hardest: start an ad-hoc mock in the format you expect first.</p>`}</section>
      <section class="section" aria-labelledby="mk-h-trend"><h2 id="mk-h-trend">Rubric trends</h2>${chart}
        ${checks.length ? html`<ul class="list-plain mk-checks" role="list">${checks.map(c => html`<li>${ui.icon(c.ok ? "check-circle" : "x-circle", { label: c.ok ? "Done" : "Not yet" })} ${c.label} <span class="muted small">(${c.detail})</span></li>`)}</ul><p class="small"><a href="#/progress/report">The interview performance record (P4)</a> collects the mocks, OA scores and retention on one page.</p>` : ""}</section>
      <section class="section" aria-labelledby="mk-h-rubric"><h2 id="mk-h-rubric">The rubric</h2><p class="small muted">Five dimensions, each scored 1 to 4 against these anchors, plus the time to a working solution.</p>${rubricHTML(R, { prefix: "ix" })}</section>
      </div>`);
    if (DSA.charts) DSA.charts.wire(root, ctx.signal);
    // ad-hoc links carry the time they were clicked, not the time the page was drawn
    U.on(root, "click", "[data-adhoc]", (e, a) => { e.preventDefault(); const f = a.dataset.adhoc; DSA.router.go(`#/mock/${IV.newAdhoc()}${f ? "?format=" + encodeURIComponent(f) : ""}`); }, { signal: ctx.signal });
  }

  // ================================================================ "defend your submission": solved problems with drafts
  async function defendCandidates() {
    const d = data(), C = DSA.C || {};
    const solved = Object.entries(d.problems || {}).filter(([pid, r]) => r && (r.status === "solved" || r.status === "mastered") && C.problems && C.problems[pid]).map(([pid]) => pid);
    const lastDate = pid => (d.attempts || []).filter(a => a && a.problem === pid).reduce((m, a) => (String(a.date || "") > m ? String(a.date) : m), "");
    // the problem page's draft (<pid>), else the newest OA task draft (oa:<session>:<pid>)
    const plainD = {}, oaD = {};
    try {
      for (const e of await DSA.drafts.entries()) {
        if (!e || !e.value || typeof e.value.code !== "string") continue;
        const rec = { code: e.value.code, at: e.value.at || e.updatedAt || 0 };
        if (!/[#:]/.test(e.id)) plainD[e.id] = rec;
        const m = /^oa:[^:]+:([^:#]+)$/.exec(e.id);
        if (m && (!oaD[m[1]] || rec.at > oaD[m[1]].at)) oaD[m[1]] = rec;
      }
    } catch (e) { /* no drafts database: reference solutions only */ }
    const stub = pid => String(((C.problems[pid] || {}).harness || {}).stub || "").trim();
    const real = (pid, x) => !!(x && x.code.trim() && x.code.trim() !== stub(pid));
    const draftOf = pid => (real(pid, plainD[pid]) ? plainD[pid] : real(pid, oaD[pid]) ? oaD[pid] : null);
    return solved.map(pid => ({ pid, draft: draftOf(pid), last: lastDate(pid) }))
      .sort((a, b) => (!!b.draft - !!a.draft) || (b.last > a.last ? 1 : b.last < a.last ? -1 : 0));
  }
  async function defendCode(pid) {
    let v = null;
    try { v = await DSA.drafts.get(pid); } catch (e) { v = null; }
    let code = v && typeof v.code === "string" ? v.code : typeof v === "string" ? v : "";
    const p = DSA.C.problems && DSA.C.problems[pid];
    const real = c => c.trim() && (!p || !p.harness || c.trim() !== String(p.harness.stub || "").trim());
    if (!real(code)) {
      // solved in an OA simulation: its task draft
      try { const oa = (await DSA.drafts.entries()).filter(e => e && e.value && typeof e.value.code === "string" && new RegExp("^oa:[^:]+:" + pid + "$").test(e.id)).sort((a, b) => (b.value.at || 0) - (a.value.at || 0))[0]; if (oa) code = oa.value.code; } catch (e) { /* none */ }
    }
    if (real(code)) return { code, from: "draft" };
    return { code: (p && p.code) || "", from: "reference" };
  }

  // ================================================================ #/mock/<id>
  function notFound(root, id) {
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "Mocks", href: "#/mocks" }, { label: "Not found" }], title: "Mock not found", lead: html`<code>${id}</code> is not a mock session. Mocks are the weekly sessions (wk-<n>), interview-mode sessions (iv-<n>-<k>), the final checkpoint (m28-cp) or ad-hoc mocks.` })}
      ${ui.empty({ icon: "interview", level: 2, title: "Start one from the mocks page", actions: html`<a class="btn btn-primary" href="#/mocks">${ui.icon("interview")}Mocks</a>` })}`);
  }
  function wrongType(root, id, type) {
    const link = IV.sessionLink(id);
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "Mocks", href: "#/mocks" }, { label: IV.titleOf(id, "mock") }], title: IV.titleOf(id, "mock"), lead: type === "oa" ? "This session is an OA simulation, not a mock." : `This session is a ${type === "revision" ? "revision session" : "mixed set"}, not a mock.` })}
      <div class="btn-row">${type === "oa" ? html`<a class="btn btn-primary" href="#/oa/${encodeURIComponent(id)}" data-testid="mk-to-oa">${ui.icon("shield")}Open the OA simulation</a>` : ""}${link ? html`<a class="btn btn-secondary" href="${link.href}">${ui.icon("calendar")}Open the session</a>` : ""}<a class="btn btn-ghost" href="#/mock/adhoc-0">Start an ad-hoc mock instead</a></div>`);
  }
  const planFormat = id => { const r = (data().sessions || {})[id]; const it = IV.planInfo(id); return (r && r.format && IV.format(r.format) && r.format) || (it && it.format && IV.format(it.format) && it.format) || null; };

  function mockPage(root, args, ctx) {
    const id = String(args[0] || "");
    if (id === "adhoc-0") { DSA.router.go(`#/mock/${IV.newAdhoc()}${ctx.params.format ? "?format=" + encodeURIComponent(ctx.params.format) : ""}`, { replace: true }); return; }
    if (!IV.validMockId(id)) return notFound(root, id);
    if (args[1] === "pack") return packPage(root, id, ctx);
    const type = IV.planType(id);
    if (type && type !== "mock") return wrongType(root, id, type);
    const signal = ctx.signal;
    const link = IV.sessionLink(id);
    const R = IV.rubric();
    let editing = false;
    // the running or saved mock keeps its format; before the start, ?format= picks one
    let fmtId = (IV.live().mock && IV.live().mock.id === id && IV.format(IV.live().mock.format) && IV.live().mock.format) || (savedOf(id) && IV.format(savedOf(id).format) && savedOf(id).format) || (ctx.params.format && IV.format(ctx.params.format) && ctx.params.format) || planFormat(id) || IV.formats()[0].id;
    let defendList = null, defendPick = null;
    const fmt = () => IV.format(fmtId) || IV.formats()[0];
    const L = () => { const m = IV.live().mock; return m && m.id === id ? m : null; };
    function stage() {
      const m = IV.live().mock;
      if (m && m.id === id) return m.endedAt ? "score" : Date.now() >= roundStart(m) ? "round" : "warmup";
      if (m) return "other";
      if (savedOf(id)) return editing ? "score" : "summary";
      return "setup";
    }
    let shown = null;

    // ---------------------------------------------------------- views
    const head = () => ui.pageHead({ crumbs: [{ label: "Interview", href: "#/interview" }, { label: "Mocks", href: "#/mocks" }, { label: IV.titleOf(id, "mock") }], eyebrow: `Mock interview${type ? "" : IV.isAdhoc(id) ? " · ad hoc" : ""}`, title: IV.titleOf(id, "mock"),
      lead: link ? html`Part of your plan: <a href="${link.href}">${link.label}</a>.` : null });
    function setupView() {
      const f = fmt();
      const ch = IV.mockChoice(id, f);
      const opts = IV.formats().map(x => html`<label class="option-card mk-format" data-testid="mk-format-${x.id}"><input type="radio" name="mk-format" value="${x.id}"${x.id === f.id ? raw(" checked") : ""} aria-describedby="mkf-${x.id}-meta"><span class="option-card-body">
          <span class="option-card-title">${x.title}</span><span class="option-card-figures" id="mkf-${x.id}-meta"><b class="nowrap">${x.minutes} minutes</b>${x.warmup ? html` <span class="nowrap">+ ${x.warmup}-minute warm-up</span>` : ""} · ${IV.KIND_LABEL[x.kind] || "Mock"}</span>
          ${x.structure ? html`<span class="option-card-meta">${IV.plain(x.structure)}</span>` : ""}</span></label>`);
      return html`<section class="mk-stage" aria-labelledby="mk-h-fmt" data-stage="setup"><h2 id="mk-h-fmt" class="mk-h" tabindex="-1">1. Pick the format</h2>
          <fieldset><legend class="sr-only">Format</legend><div class="option-cards mk-format-cards">${opts}</div></fieldset></section>
        <section class="mk-stage" aria-labelledby="mk-h-before" data-sec="before"><h2 id="mk-h-before" class="mk-h">2. Before you start</h2>${beforeHTML(f, ch)}</section>`;
    }
    function beforeHTML(f, ch) {
      const kind = f.kind;
      const total = f.minutes + (f.warmup || 0);
      let problemLine;
      if (kind === "codebase") problemLine = html`<p>The round uses the Rail Saathi codebase: read it, fix the bug, add the feature, make it faster. ${DSA.C.codebase ? "" : html`<b>The codebase is not in this build yet</b>, so the round shows its tasks only when it arrives.`}</p>`;
      else if (kind === "defend") problemLine = html`<div data-defend-pick>${ui.spinner("Finding your solved problems")}</div>`;
      else problemLine = html`<p>${ch.problems.length ? html`${U.plural(ch.problems.length, "problem")} chosen for you${ch.source === "plan" ? " by the plan" : ""}, shown when the round starts${ch.warmup ? ", after an easy warm-up problem" : ""}.` : html`<b>No problem is ready for this format.</b> You can still run the round on any unseen problem from the <a href="#/problems?status=new">bank</a>.`}</p>${ch.note ? html`<p class="small muted">${ch.note}</p>` : ""}`;
      return html`${IV.integrity()}
        <h3 class="mk-h3">How it runs (${U.formatMinutes(total)})</h3>
        <ol class="mk-timeline">${f.warmup ? html`<li><span class="tabular">${f.warmup} min</span> Warm-up on an easy problem, out loud</li>` : ""}${f.steps.map(s => html`<li><span class="tabular">${s.minutes} min</span> ${s.label}${s.html ? html`<span class="small muted"> · ${IV.plain(s.html)}</span>` : ""}</li>`)}<li><span class="tabular">10 min</span> Score yourself on the rubric</li></ol>
        ${problemLine}
        <p class="small">The clock cannot be paused, paste is blocked on the problem pages, and hints are there only if you ask. Think aloud the whole time.</p>
        <p class="btn-row"><button type="button" class="btn btn-primary" data-act="start" data-testid="mk-start">${ui.icon("play")}${f.warmup ? "Start the warm-up" : "Start the round"}</button>
          <a class="btn btn-secondary" href="#/mock/${encodeURIComponent(id)}/pack?format=${encodeURIComponent(f.id)}" data-testid="mk-pack-link">${ui.icon("print")}Export the mock pack</a></p>
        <p class="small muted mb-0">Running it with a friend? The mock pack is a printable sheet for the interviewer: the problem, the hints in order, the follow-ups and the rubric.</p>`;
    }
    function barHTML(st) {
      const m = L();
      const f = fmt();
      return html`<div class="mk-bar card" data-testid="mk-bar"><div class="mk-clock"><span class="mk-clock-label">${st === "warmup" ? "Warm-up" : "Main round"}</span><span class="mk-clock-time tabular" role="timer" data-clock data-testid="mk-clock">0:00</span><span class="mk-clock-plan small muted" data-clock-plan></span></div>
        <div class="mk-bar-actions">${st === "warmup" ? html`<button type="button" class="btn btn-primary btn-sm" data-act="round" data-testid="mk-round">${ui.icon("play")}Start the main round</button>`
          : html`${m && m.workingAt != null ? html`<span class="mk-working" data-testid="mk-working-at">${ui.badge(`Working at ${m.workingAt} min`, "ok", { icon: "check" })}</span><button type="button" class="btn btn-ghost btn-sm" data-act="unworking">Undo</button>` : html`<button type="button" class="btn btn-secondary btn-sm" data-act="working" data-testid="mk-working">${ui.icon("check")}Mark a working solution</button>`}
            <button type="button" class="btn btn-primary btn-sm" data-act="end" data-testid="mk-end">${ui.icon("check-circle")}End the round</button>`}
          <button type="button" class="btn btn-ghost btn-sm" data-act="discard" data-testid="mk-discard">${ui.icon("trash")}Discard</button></div>
        <p class="mk-bar-note small muted mb-0">${f.title} · no pause</p></div>`;
    }
    function warmupView() {
      const m = L();
      const p = m.warmup ? IV.problem(m.warmup) : null;
      return html`${barHTML("warmup")}<section class="mk-stage" aria-labelledby="mk-h-warm" data-stage="warmup"><h2 id="mk-h-warm" class="mk-h" tabindex="-1">Warm-up: ${m.warmupMin || 5} minutes</h2>
        <p>Performance drops when someone is watching, so loosen up first. Talk through this one out loud: the contract, one example, the brute force, the better idea. Code it if there is time.</p>
        ${p ? html`<div class="mk-prob card card-soft" data-testid="mk-warmup"><div class="grow"><p class="mk-prob-title"><b>${IV.plabel(m.warmup)}</b> ${IV.diffBadge(p.difficulty)}</p></div>
          <a class="btn btn-secondary btn-sm" href="#/problem/${m.warmup}/warmup/${encodeURIComponent(id)}" data-testid="mk-warmup-link">${ui.icon("arrow-right")}Open the warm-up</a></div>`
          : html`<p class="muted" data-testid="mk-warmup">No easy problem is ready, so warm up by explaining a problem you solved last week, in two minutes.</p>`}
        <p class="small muted mb-0">The main round starts by itself when the warm-up time is over.</p></section>`;
    }
    function problemCard(pid, i, n) {
      const p = IV.problem(pid);
      const f = fmt();
      const at = attemptsIn(pid, id).filter(a => a.mode === "mock");
      const a = at[at.length - 1];
      const st = a ? html`<span data-testid="mk-attempt">${ui.badge(`${OUT[a.outcome] || a.outcome} · ${U.formatMinutes(a.minutes || 0)}${a.result && a.result.source === "local" ? ` · ${a.result.passed}/${a.result.total} tests` : ""}`, a.outcome === "clean" ? "ok" : a.outcome === "hinted" ? "info" : "warn")}</span>` : "";
      const m = L();
      const fu = f.pick && f.pick.followup !== false && p && IV.arr(p.followups).length && m && m.workingAt != null ? html`<details class="disclosure mk-follow" data-testid="mk-followup"><summary>${ui.icon("chevron")}Your solution works: now the follow-up</summary><p class="mb-0"><b>${IV.rich(p.followups[0].q)}</b></p><details class="disclosure mt-2"><summary>${ui.icon("chevron")}A short answer</summary><p class="mb-0">${IV.rich(p.followups[0].a)}</p></details></details>` : "";
      return html`<div class="mk-prob card" data-testid="mk-problem" data-pid="${pid}"><div class="grow"><p class="mk-prob-title"><b>${n > 1 ? `Problem ${i + 1}: ` : ""}${p ? p.title : pid}</b> ${p ? IV.diffBadge(p.difficulty) : ""} ${st}</p>
          <p class="small muted mb-0">${p && p.source ? p.source : ""}${p && p.kind !== "core" ? " · no full page yet: solve it on the official site" : ""}</p>${fu}</div>
        <a class="btn btn-primary btn-sm" href="#/problem/${pid}/mock/${encodeURIComponent(id)}" data-testid="mk-problem-link">${ui.icon("arrow-right")}${f.kind === "paper" ? "Type it in (mock mode)" : "Open in mock mode"}</a></div>`;
    }
    function kindHTML(m) {
      const f = fmt(), ps = IV.arr(m.problems);
      if (f.kind === "codebase") {
        const cb = DSA.C.codebase;
        return html`<div class="mk-kind card card-soft" data-testid="mk-codebase"><p><b>The Rail Saathi codebase round.</b> Plan before you prompt, check every reply of the scripted assistant, and log what it gets wrong.</p>
          ${cb && IV.arr(cb.tasks).length ? html`<ol>${cb.tasks.map(t => html`<li>${t.title || t.id}</li>`)}</ol>` : html`<p class="muted">The codebase is not in this build yet.</p>`}
          <p class="mb-0"><a class="btn btn-primary btn-sm" href="#/codebase" data-testid="mk-codebase-link">${ui.icon("code")}Open the codebase round</a></p></div>`;
      }
      if (f.kind === "defend") return html`<div class="mk-kind" data-defend-round data-testid="mk-defend">${ui.spinner("Loading your saved code")}</div>`;
      const paper = f.kind === "paper" ? html`<div class="mk-kind card card-soft" data-testid="mk-paper"><ol class="mb-2"><li>Print the problem: the statement, the examples and the constraints, nothing else.</li><li>Solve it on paper, including the code, while you talk.</li><li>Type the paper code in exactly as written, then run the harness and note what broke.</li></ol>
          <p class="mb-0"><button type="button" class="btn btn-secondary btn-sm" data-act="print-problem" data-testid="mk-print-problem">${ui.icon("print")}Print the problem</button></p></div>
        <div class="mk-paper-sheet print-only" aria-hidden="true">${ps.map(pid => html`<h2 class="iv-sheet-title">${IV.plabel(pid)}</h2>${IV.problemSheet(IV.problem(pid), { level: 3 })}`)}</div>` : "";
      const pair = f.kind === "pair" ? html`<div class="mk-kind card card-soft" data-testid="mk-pair"><p class="mb-0"><b>Tests first.</b> Before any code, agree three tests with your partner and say why each matters (a typical case, an edge case, a large input). Keep the tone of a colleague: think aloud, invite questions.</p></div>` : "";
      return html`${paper}${pair}`;
    }
    function protocolHTML(m) {
      const ticks = m.ticks || {};
      const extra = IV.protocolHTML();
      return html`<section class="mk-protocol card" aria-labelledby="mk-h-proto" data-testid="mk-protocol"><h2 id="mk-h-proto" class="mk-h3">${ui.icon("check-circle")}The protocol</h2>
        <ol class="list-plain mk-proto-list">${IV.PROTOCOL.map((s, i) => html`<li>${ui.check({ id: "mkp-" + s.id, name: "mkp", value: s.id, checked: !!ticks[s.id], label: html`<b>${i + 1}. ${s.label}.</b> <span class="muted">${s.text}</span>` })}</li>`)}</ol>
        ${extra ? html`<details class="disclosure"><summary>${ui.icon("chevron")}The protocol in full</summary><div class="prose small">${raw(extra)}</div></details>` : ""}</section>`;
    }
    function roundView() {
      const m = L();
      const ps = IV.arr(m.problems);
      const f = fmt();
      return html`${barHTML("round")}<div class="mk-round" data-stage="round"><div class="mk-round-main">
          <section class="mk-stage" aria-labelledby="mk-h-round"><h2 id="mk-h-round" class="mk-h" tabindex="-1">The round: ${f.title}</h2>
            ${f.kind === "codebase" || f.kind === "defend" ? "" : ps.length ? html`<div class="stack-sm">${ps.map((pid, i) => problemCard(pid, i, ps.length))}</div>` : html`<p class="muted">No problem was ready for this format. Pick any unseen medium from the <a href="#/problems?status=new&diff=Medium">bank</a> and open it in mock mode.</p>`}
            ${kindHTML(m)}
            <p class="small muted mt-3 mb-0">Press <b>Mark a working solution</b> the first time your code passes the examples, then <b>End the round</b> to score it.</p></section>
        </div><aside class="mk-round-aside" aria-label="Protocol card">${protocolHTML(m)}<p class="small mt-2 mb-0"><a href="#/mock/${encodeURIComponent(id)}/pack?format=${encodeURIComponent(f.id)}">${ui.icon("print")} Mock pack for an interviewer</a></p></aside></div>`;
    }
    function suggestedWorking(m) {
      if (m && m.workingAt != null) return m.workingAt;
      for (const pid of IV.arr(m && m.problems)) { const a = attemptsIn(pid, id).filter(x => x.mode === "mock" && (x.outcome === "clean" || x.outcome === "hinted")).pop(); if (a && a.minutes) return a.minutes; }
      return null;
    }
    function scoreView() {
      const m = L();
      const sv = savedOf(id);
      const src = m || sv || {};
      const scores = (sv && editing && sv.scores) || {};
      const working = m ? suggestedWorking(m) : sv ? sv.workingAt : null;
      const plan = IV.isPlanId(id) && id !== "m28-cp" && DSA.plan && !(sv && editing);
      const had = +(((data().sessions || {})[id] || {}).minutes) || 0;
      const took = m ? Math.max(1, Math.round((Date.now() - m.startedAt) / 60000)) : 0;
      return html`<section class="mk-stage" aria-labelledby="mk-h-score" data-stage="score"><h2 id="mk-h-score" class="mk-h" tabindex="-1">${editing ? "Edit the scores" : "Score the round"}</h2>
        <p>Be strict: the trend over several mocks matters more than any one number. Score what an interviewer would have seen.</p>
        <form class="form mk-score" data-testid="mk-rubric" novalidate>
          ${R.dims.map(d => html`<fieldset class="mk-dim" data-dim="${d.id}" aria-describedby="mkd-${d.id}-err"><legend class="mk-dim-label">${d.label}</legend>
            <div class="mk-dim-opts">${d.anchors.map(a => html`<label class="mk-opt"><input type="radio" name="dim-${d.id}" value="${a.n}"${+scores[d.id] === a.n ? raw(" checked") : ""} data-testid="mk-score-${d.id}-${a.n}"><span class="mk-opt-body"><span class="mk-opt-n">${a.n}</span><span class="mk-opt-text">${a.text}</span></span></label>`)}</div>
            <p class="field-error" id="mkd-${d.id}-err" hidden>${ui.icon("alert")}<span>Choose a score for this dimension.</span></p></fieldset>`)}
          ${R.time ? html`<div class="prose small">${raw(R.time)}</div>` : ""}
          <div class="field-row">${ui.field({ id: "mk-working-min", type: "number", label: "Minutes to a working solution", hint: m && m.workingAt != null ? "From the button you pressed during the round." : working != null ? "From your mock attempt on the problem page." : "From the start of the round to the first run that passed the examples.", value: working == null ? "" : String(working), attrs: { min: 0, max: 240, inputmode: "numeric", "data-testid": "mk-working-min" } })}
            <div class="field mk-noworking">${ui.check({ id: "mk-no-working", label: "No working solution in this round", checked: !!(sv && editing && sv.workingAt == null) })}</div></div>
          ${ui.field({ id: "mk-notes", type: "textarea", rows: 3, label: "Notes", optional: true, hint: "What went well, where you stalled, what the interviewer would have asked.", value: (src.notes || ""), attrs: { maxlength: 2000, "data-testid": "mk-notes" } })}
          ${ui.field({ id: "mk-repair", label: "One repair action before the next mock", hint: "One concrete thing, small enough to do this week.", value: src.repair || "", attrs: { maxlength: 240, "data-testid": "mk-repair", autocomplete: "off" } })}
          <div class="mk-suggest" data-suggest aria-live="polite"></div>
          ${plan ? ui.field({ id: "mk-session-min", type: "number", label: "Minutes for this session", hint: `The mock took about ${U.plural(took, "minute")}${had ? `; ${U.plural(had, "minute")} were already logged to this session` : ""}. Saving finishes the session.`, value: String(Math.min(240, had + took)), attrs: { min: 0, max: 600, inputmode: "numeric", "data-testid": "mk-session-min" } }) : ""}
          <p class="btn-row"><button type="submit" class="btn btn-primary" data-testid="mk-save">${ui.icon("check")}${editing ? "Save the changes" : "Save the mock"}</button>${editing ? html`<button type="button" class="btn btn-ghost" data-act="cancel-edit">Cancel</button>` : ""}</p>
        </form></section>`;
    }
    function summaryView() {
      const sv = savedOf(id);
      const mean = IV.mean(sv.scores);
      const prev = (data().mocks || []).filter(x => x && x.scores && x !== sv && !x.legacy && x.format !== "dsa90" && byDate(x, sv) < 0).sort(byDate).pop() || null;
      const delta = d => { if (!prev || prev.scores[d] == null || sv.scores[d] == null) return ""; const v = sv.scores[d] - prev.scores[d]; return v ? html` <span class="small ${v > 0 ? "ok-text" : "bad-text"}">${v > 0 ? "+" : "−"}${Math.abs(v)}<span class="sr-only"> since the last mock</span></span>` : html` <span class="small muted">same</span>`; };
      const ps = IV.arr(sv.problems);
      return html`<section class="mk-stage" aria-labelledby="mk-h-sum" data-stage="summary" data-testid="mk-summary"><h2 id="mk-h-sum" class="mk-h" tabindex="-1">Scored on ${U.fmtDate(sv.date)}</h2>
        <div class="stats">${ui.stat({ label: "Mean score", icon: "star", value: mean == null ? "–" : mean.toFixed(1), unit: "of 4", sub: prev ? `last mock ${(IV.mean(prev.scores) || 0).toFixed(1)}` : "your first scored mock" })}${ui.stat({ label: "Working solution", icon: "clock", value: sv.workingAt == null ? "None" : sv.workingAt, unit: sv.workingAt == null ? "" : "min", sub: sv.workingAt != null && sv.workingAt <= 45 ? "within 45 minutes" : "aim for under 45" })}${ui.stat({ label: "Format", icon: "interview", value: fmtTitle(sv.format).split(",")[0], sub: sv.minutes ? `${sv.minutes}-minute round` : "" })}</div>
        ${ui.table({ caption: "Rubric scores", compact: true, columns: [{ key: "label", label: "Dimension", rowHeader: true }, { key: "score", label: "Score", num: true, render: d => html`<span data-testid="mk-sum-${d.id}">${sv.scores[d.id] != null ? sv.scores[d.id] : "–"}</span>${delta(d.id)}` }, { key: "anchor", label: "What it means", render: d => { const a = d.anchors.find(x => x.n === +sv.scores[d.id]); return a ? a.text : "–"; } }], rows: R.dims })}
        <div class="grid grid-2 mt-3"><div class="card card-flat"><h3 class="mk-h3">Repair action</h3><p class="mb-0" data-testid="mk-sum-repair">${sv.repair || "–"}</p></div><div class="card card-flat"><h3 class="mk-h3">Notes</h3><p class="mb-0 pre-wrap">${sv.notes || "–"}</p></div></div>
        ${ps.length ? html`<h3 class="mk-h3 mt-4">Problems in this mock</h3><p class="small muted">Open each to read the solution, debrief it and write the insight card.</p><ul class="list-plain stack-sm">${ps.map(pid => html`<li><a href="#/problem/${pid}">${IV.plabel(pid)}</a></li>`)}</ul>` : ""}
        <p class="btn-row mt-4"><button type="button" class="btn btn-secondary" data-act="edit" data-testid="mk-edit">${ui.icon("edit")}Edit the scores</button><a class="btn btn-secondary" href="#/mock/${encodeURIComponent(id)}/pack?format=${encodeURIComponent(sv.format || "")}">${ui.icon("print")}Mock pack</a>${link ? html`<a class="btn btn-primary" href="${link.href}">${ui.icon("calendar")}${id === "m28-cp" ? "Back to the session: the readiness review" : "Back to the session"}</a>` : ""}<a class="btn btn-ghost" href="#/mocks">All mocks and trends</a></p></section>`;
    }
    function otherView() {
      const m = IV.live().mock;
      return html`<section class="mk-stage" data-stage="other">${ui.callout("warn", html`<p>${IV.titleOf(m.id, "mock")} started at ${IV.hm(m.startedAt)} and is not scored yet. One mock runs at a time.</p><p class="btn-row mb-0"><a class="btn btn-primary btn-sm" href="#/mock/${encodeURIComponent(m.id)}" data-testid="mk-other-link">Go to that mock</a><button type="button" class="btn btn-ghost btn-sm" data-act="discard-other" data-testid="mk-discard-other">Discard it and start here</button></p>`, { title: "Another mock is in progress" })}</section>`;
    }

    // ---------------------------------------------------------- drawing
    function draw(focus) {
      const st = stage();
      shown = st;
      const body = st === "setup" ? setupView() : st === "warmup" ? warmupView() : st === "round" ? roundView() : st === "score" ? scoreView() : st === "summary" ? summaryView() : otherView();
      root.innerHTML = String(html`<div class="mk-page" data-testid="mock-page" data-stage="${st}" data-mock="${id}">${head()}${body}</div>`);
      ui.enhance(root);
      if (st === "setup" && fmt().kind === "defend") fillDefendPick();
      if (st === "round" && fmt().kind === "defend") fillDefendRound();
      if (st === "score") suggest();
      tick();
      if (focus) { const h = root.querySelector(".mk-stage .mk-h"); if (h) { window.scrollTo(0, 0); h.focus({ preventScroll: true }); } }
    }
    let warned = { warm: false, round: false, five: false };
    function tick() {
      const m = L();
      const clock = root.querySelector("[data-clock]");
      if (!m || !clock) return;
      const now = Date.now(), rs = roundStart(m);
      if (shown === "warmup" && now >= rs) { draw(true); ui.announce("The warm-up is over. The main round has started."); return; }
      const plan = root.querySelector("[data-clock-plan]");
      if (shown === "warmup") {
        clock.textContent = IV.clock(rs - now + 999);
        if (plan) plan.textContent = "left of the warm-up";
      } else if (shown === "round") {
        const el = now - rs, lim = (m.minutes || fmt().minutes) * 60000;
        clock.textContent = IV.clock(el);
        if (plan) plan.textContent = el > lim ? `over the ${m.minutes || fmt().minutes} minutes` : `of ${m.minutes || fmt().minutes}:00`;
        clock.parentElement.classList.toggle("is-over", el > lim);
        if (!warned.five && lim - el <= 5 * 60000 && el < lim) { warned.five = true; ui.announce("Five minutes left in the round."); }
        if (!warned.round && el >= lim) { warned.round = true; ui.announce("Time is up for the round. Finish your sentence, then end the round."); ui.toast("Time is up for the round: end it and score it.", "info"); }
      }
    }
    const iv = setInterval(tick, 1000);

    // ---------------------------------------------------------- defend
    async function fillDefendPick() {
      const box = root.querySelector("[data-defend-pick]");
      if (!box) return;
      if (!defendList) defendList = await defendCandidates();
      if (signal.aborted || !root.contains(box)) return;
      if (!defendList.length) { box.innerHTML = String(html`<p data-testid="mk-defend-empty"><b>No solved problem yet.</b> This format defends one of your own past solutions: solve a problem first (its draft is what you defend), then come back.</p>`); return; }
      if (!defendPick || !defendList.some(c => c.pid === defendPick)) { const withDraft = defendList.filter(c => c.draft); defendPick = (withDraft.length ? U.rng("defend-" + id).pick(withDraft) : defendList[0]).pid; }
      box.innerHTML = String(html`${ui.field({ id: "mk-defend", type: "select", label: "The solution you will defend", hint: "Chosen like an interviewer would: one of your solved problems with a saved draft. Change it if you like.", value: defendPick, options: defendList.map(c => ({ value: c.pid, label: `${IV.plabel(c.pid)}${c.draft ? "" : " (no draft saved: the reference solution)"}` })), attrs: { "data-testid": "mk-defend-select" } })}`);
    }
    async function fillDefendRound() {
      const box = root.querySelector("[data-defend-round]");
      const m = L();
      if (!box || !m || !m.defend) { if (box) box.innerHTML = String(html`<p class="muted">No solution was chosen for this review.</p>`); return; }
      const got = await defendCode(m.defend);
      if (signal.aborted || !root.contains(box)) return;
      const p = IV.problem(m.defend);
      const pr = IV.whyPrompts(got.code, p);
      box.innerHTML = String(html`<div class="card"><p class="mk-prob-title"><b>${IV.plabel(m.defend)}</b> ${p ? IV.diffBadge(p.difficulty) : ""}</p>
        <p class="small muted">${got.from === "draft" ? "Your saved draft, as you left it." : "No draft of yours was found, so this is the reference solution: explain it as if you had written it."} Walk through it line by line, out loud.</p>
        ${got.code ? ui.codeBlock(got.code, "java", { lines: true, copy: false, title: got.from === "draft" ? "Your solution" : "Reference solution" }) : html`<p class="muted">No code to show.</p>`}
        <h3 class="mk-h3 mt-3">Why this line?</h3>${pr.lines.length ? html`<ol class="mk-why" data-testid="mk-why">${pr.lines.map(x => html`<li><span class="small muted">Line ${x.line}:</span> <code>${x.code}</code><br>${x.q}</li>`)}</ol>` : html`<p class="muted">Explain each loop, each condition and each data structure.</p>`}
        <h3 class="mk-h3">What if…</h3><ul class="mk-whatif">${pr.whatIf.map(w => html`<li>${w}</li>`)}</ul>
        <p class="mb-0"><a class="btn btn-ghost btn-sm" href="#/problem/${m.defend}">${ui.icon("external")}The problem page</a></p></div>`);
      ui.enhance(box);
    }
    function suggest() {
      const box = root.querySelector("[data-suggest]");
      if (!box) return;
      const form = root.querySelector("[data-testid='mk-rubric']");
      const vals = R.dims.map(d => { const r = form.querySelector(`input[name="dim-${CSS.escape(d.id)}"]:checked`); return { d, v: r ? +r.value : null }; }).filter(x => x.v != null).sort((a, b) => a.v - b.v);
      const low = vals.length ? vals.filter(x => x.v === vals[0].v).slice(0, 2) : [];
      box.innerHTML = low.length && vals[0].v < 4 ? String(html`<p class="small muted mb-1">Suggestions for your lowest ${low.length > 1 ? "dimensions" : "dimension"}:</p><div class="chips">${low.map(x => ui.chip(IV.REPAIRS[x.d.id] || `Work on ${x.d.label.toLowerCase()}.`, { value: x.d.id, attrs: { "data-repair": IV.REPAIRS[x.d.id] || `Work on ${x.d.label.toLowerCase()}.` } }))}</div>`) : "";
    }

    // ---------------------------------------------------------- actions
    function start() {
      const f = fmt();
      if (f.kind === "defend" && !defendPick) { ui.toast("Solve a problem first: this format defends one of your own solutions.", "warn"); return; }
      if (IV.isPlanId(id) && DSA.plan && DSA.plan.startSession) { try { DSA.plan.startSession(id); } catch (e) { console.error("DSA: the session could not start", e); } }
      const ch = IV.mockChoice(id, f);
      const now = Date.now();
      const warm = f.warmup > 0 ? ch.warmup : null;
      const problems = f.kind === "defend" ? [defendPick] : f.kind === "codebase" ? [] : ch.problems;
      const rec = { id, format: f.id, kind: f.kind, problems, warmup: warm, defend: f.kind === "defend" ? defendPick : null, startedAt: now, roundAt: f.warmup > 0 ? null : now, warmupMin: f.warmup || 0, minutes: f.minutes, workingAt: null, endedAt: null, ticks: {} };
      if (f.warmup > 0 && !warm) rec.warmup = null;
      IV.setLive("mock", rec);
      if (IV.isPlanId(id)) DSA.store.update(d => { const s = d.sessions[id]; if (s) { s.format = f.id; if (problems.length && f.kind !== "defend") s.problems = problems.slice(); if (warm) s.warmup = warm; } }, { reason: "mock" });
      ui.announce(f.warmup ? `Warm-up started: ${f.warmup} minutes.` : "The round has started. The clock does not stop.");
      draw(true);
    }
    function save(form) {
      let missing = null;
      const scores = {};
      for (const d of R.dims) {
        const fs = form.querySelector(`[data-dim="${CSS.escape(d.id)}"]`);
        const r = fs.querySelector("input:checked"), err = fs.querySelector(".field-error");
        if (!r) { err.hidden = false; fs.classList.add("has-error"); missing = missing || fs.querySelector("input"); } else { err.hidden = true; fs.classList.remove("has-error"); scores[d.id] = +r.value; }
      }
      const rep = form.querySelector("#mk-repair");
      if (!rep.value.trim()) { ui.fieldError(rep, "Write one repair action."); missing = missing || rep; } else ui.fieldError(rep, null);
      const wIn = form.querySelector("#mk-working-min"), none = form.querySelector("#mk-no-working").checked;
      let working = null;
      if (!none && wIn.value !== "") { const v = Math.round(+wIn.value); if (!isFinite(v) || v < 0 || v > 240) { ui.fieldError(wIn, "Enter the minutes, from 0 to 240, or tick “No working solution”."); missing = missing || wIn; } else { ui.fieldError(wIn, null); working = v; } }
      const sIn = form.querySelector("#mk-session-min");
      let sessMin = null;
      if (sIn) { const v = Math.round(+sIn.value); if (!isFinite(v) || v < 0 || v > 600) { ui.fieldError(sIn, "Enter the minutes, from 0 to 600."); missing = missing || sIn; } else { ui.fieldError(sIn, null); sessMin = v; } }
      if (missing) { missing.focus(); ui.announce("Some answers are missing."); return; }
      const notes = form.querySelector("#mk-notes").value.trim().slice(0, 2000), repair = rep.value.trim().slice(0, 240);
      const m = L(), sv = savedOf(id);
      if (sv && editing) {
        DSA.store.update(d => { const x = (d.mocks || []).find(k => k && k.id === sv.id); if (x) Object.assign(x, { scores, workingAt: working, notes, repair }); }, { reason: "mock", now: true });
        editing = false;
        ui.toast("Mock scores updated.", "ok");
        draw(true);
        return;
      }
      if (!m) return;
      const now = Date.now();
      const tookMin = Math.max(1, Math.round((now - m.startedAt) / 60000));
      const rec = { id: U.uid("mk"), date: U.todayISO(), format: m.format, problems: IV.arr(m.problems).slice(), warmup: m.warmup || null, scores, workingAt: working, notes, repair, session: id, minutes: m.minutes || fmt().minutes, startedAt: new Date(m.startedAt).toISOString(), endedAt: new Date(m.endedAt || now).toISOString() };
      DSA.store.update(d => {
        d.mocks = Array.isArray(d.mocks) ? d.mocks : [];
        d.mocks.push(rec);
        if (d.ivLive) { delete d.ivLive.mock; if (!d.ivLive.oa) delete d.ivLive; }
        if (IV.isAdhoc(id)) { const t = U.todayISO(); d.daily[t] = Object.assign({ minutes: 0, note: "" }, d.daily[t]); d.daily[t].minutes = (+d.daily[t].minutes || 0) + tookMin; }
      }, { reason: "mock", now: true });
      let msg = "Mock saved.";
      if (IV.isPlanId(id) && DSA.plan) {
        try {
          DSA.plan.setStep(id, "mock", true);
          if (id !== "m28-cp" && sessMin != null) { DSA.plan.finishSession(id, { minutes: sessMin }); msg = `Mock saved and the session finished: ${U.formatMinutes(sessMin)} logged.`; }
          else if (id === "m28-cp") msg = "Mock saved. Finish the readiness review on the session page.";
        } catch (e) { console.error("DSA: the session could not be updated", e); }
      } else if (IV.isAdhoc(id)) msg = `Mock saved: ${U.formatMinutes(tookMin)} added to today's log.`;
      ui.toast(msg, "ok", { timeout: 7000 });
      draw(true);
    }

    U.on(root, "change", 'input[name="mk-format"]', (e, r) => {
      fmtId = r.value;
      const box = root.querySelector("[data-sec=before]");
      if (box) { box.innerHTML = String(html`<h2 id="mk-h-before" class="mk-h">2. Before you start</h2>${beforeHTML(fmt(), IV.mockChoice(id, fmt()))}`); ui.enhance(box); if (fmt().kind === "defend") fillDefendPick(); }
      try { history.replaceState(history.state, "", `#/mock/${id}?format=${encodeURIComponent(fmtId)}`); } catch (err) { /* ignore */ }
    }, { signal });
    U.on(root, "change", "#mk-defend", (e, s) => { defendPick = s.value; }, { signal });
    U.on(root, "change", 'input[name="mkp"]', (e, cb) => { IV.updateLive("mock", m => { m.ticks = Object.assign({}, m.ticks, { [cb.value]: cb.checked }); if (!cb.checked) delete m.ticks[cb.value]; }); }, { signal });
    U.on(root, "change", '[data-testid="mk-rubric"] input[type=radio]', () => suggest(), { signal });
    U.on(root, "change", "#mk-no-working", (e, cb) => { const w = root.querySelector("#mk-working-min"); if (w) { w.disabled = cb.checked; if (cb.checked) ui.fieldError(w, null); } }, { signal });
    U.on(root, "click", "[data-repair]", (e, b) => { const inp = root.querySelector("#mk-repair"); if (inp) { inp.value = b.dataset.repair; ui.fieldError(inp, null); inp.focus(); } }, { signal });
    U.on(root, "submit", "[data-testid='mk-rubric']", e => { e.preventDefault(); save(e.target); }, { signal });
    U.on(root, "click", "[data-act]", (e, b) => {
      const act = b.dataset.act;
      if (act === "start") start();
      else if (act === "round") { IV.updateLive("mock", m => { m.roundAt = Date.now(); }, { now: true }); ui.announce("The main round has started."); draw(true); }
      else if (act === "working") { IV.updateLive("mock", m => { m.workingAt = Math.max(0, Math.round((Date.now() - roundStart(m)) / 60000)); }, { now: true }); const m = L(); ui.announce(`Working solution at ${m.workingAt} minutes.`); draw(false); const n = root.querySelector("[data-act=end]"); if (n) n.focus(); }
      else if (act === "unworking") { IV.updateLive("mock", m => { m.workingAt = null; }, { now: true }); draw(false); const n = root.querySelector("[data-act=working]"); if (n) n.focus(); }
      else if (act === "end") {
        ui.confirm({ title: "End the round?", message: "The clock stops and you score the round on the rubric.", okLabel: "End the round" }).then(ok => {
          if (!ok || signal.aborted) return;
          IV.updateLive("mock", m => { m.endedAt = Date.now(); if (!m.roundAt) m.roundAt = roundStart(m); }, { now: true });
          draw(true);
        });
      }
      else if (act === "edit") { editing = true; draw(true); }
      else if (act === "cancel-edit") { editing = false; draw(true); }
      else if (act === "discard") {
        ui.confirm({ title: "Discard this mock?", message: "Its clock and protocol ticks are removed and nothing is scored. Attempts on the problem pages stay.", okLabel: "Discard", danger: true }).then(ok => { if (ok && !signal.aborted) { IV.setLive("mock", null); ui.toast("The mock was discarded.", "info"); draw(true); } });
      }
      else if (act === "discard-other") {
        ui.confirm({ title: "Discard the other mock?", message: "It was not scored, so nothing is lost except its clock.", okLabel: "Discard", danger: true }).then(ok => { if (ok && !signal.aborted) { IV.setLive("mock", null); draw(true); } });
      }
      else if (act === "print-problem") {
        document.body.classList.add("mk-printing-sheet");
        const off = () => { document.body.classList.remove("mk-printing-sheet"); window.removeEventListener("afterprint", off); };
        window.addEventListener("afterprint", off);
        window.print();
        setTimeout(off, 1500);
      }
    }, { signal });
    draw(false);
    return () => { clearInterval(iv); document.body.classList.remove("mk-printing-sheet"); };
  }

  // ================================================================ #/mock/<id>/pack
  function packBody(id, f, ch, extra) {
    const R = IV.rubric();
    const name = data().profile.name || "Purvam";
    const ps = f.kind === "defend" ? [] : IV.arr(ch.problems);
    const warm = f.warmup > 0 && ch.warmup ? IV.problem(ch.warmup) : null;
    const box = '<span class="mk-box" aria-hidden="true"></span>';
    return html`<header class="mk-pack-head"><p class="mk-pack-eyebrow">For the interviewer · keep it away from the candidate</p>
        <dl class="meta-list"><dt>Candidate</dt><dd>${name}</dd><dt>Format</dt><dd>${f.title} (${f.minutes} minutes${f.warmup ? ` + ${f.warmup}-minute warm-up` : ""})</dd><dt>Date</dt><dd>${U.fmtDate(U.todayISO(), { long: true })}</dd><dt>Session</dt><dd>${IV.titleOf(id, "mock")}</dd></dl></header>
      <section class="mk-pack-sec" aria-labelledby="pk-run"><h2 id="pk-run">How to run it</h2>
        <ol class="mk-timeline">${f.warmup ? html`<li><span class="tabular">${f.warmup} min</span> Warm-up${warm ? `: ${warm.title}` : ""}</li>` : ""}${f.steps.map(s => html`<li><span class="tabular">${s.minutes} min</span> ${s.label}</li>`)}</ol>
        <ul><li>Let the candidate drive. Answer clarifying questions from this sheet; do not volunteer the approach.</li><li>Give a hint only after about five minutes without progress, in the order below, and tick it.</li><li>Note the minute the code first passes the examples: that is the time to a working solution.</li><li>Stop at ${f.minutes} minutes, then score each dimension against its anchors.</li><li>No AI assistants or other tools for the candidate, as in a real round.</li></ul></section>
      ${warm ? html`<section class="mk-pack-sec" aria-labelledby="pk-warm"><h2 id="pk-warm">Warm-up (${f.warmup} minutes): ${warm.title}</h2><p class="small">${warm.source || ""}</p><div class="prose">${raw(warm.contract || warm.statement || "")}</div></section>` : ""}
      ${ps.map((pid, i) => { const p = IV.problem(pid); return html`<section class="mk-pack-sec print-break-soft" aria-labelledby="pk-p${i}"><h2 id="pk-p${i}">${ps.length > 1 ? `Problem ${i + 1}: ` : "The problem: "}${p ? p.title : pid}</h2><p class="small muted">${p && p.source ? p.source : ""}${p && p.difficulty ? ` · ${p.difficulty}` : ""}${p && p.url ? ` · ${p.url}` : ""}</p>${p ? IV.problemSheet(p, { level: 3, clarify: true, hints: true, followups: true }) : html`<p>This problem is not in the course data.</p>`}</section>`; })}
      ${extra || ""}
      ${f.kind === "codebase" ? html`<section class="mk-pack-sec" aria-labelledby="pk-cb"><h2 id="pk-cb">The codebase round</h2>${DSA.C.codebase && IV.arr(DSA.C.codebase.tasks).length ? html`<ol>${DSA.C.codebase.tasks.map(t => html`<li><b>${t.title || t.id}.</b> ${IV.plain(t.html || "")}${t.check ? html`<br><span class="small">Check: ${IV.plain(t.check)}</span>` : ""}</li>`)}</ol>` : html`<p>The Rail Saathi codebase is not in this build yet.</p>`}<p>Watch whether the candidate writes a plan before prompting the assistant and checks each reply before using it.</p></section>` : ""}
      <section class="mk-pack-sec print-break-soft" aria-labelledby="pk-score"><h2 id="pk-score">Scoring</h2>
        <div class="table-wrap mk-pack-tablewrap" role="region" aria-label="The rubric" tabindex="0"><table class="mk-pack-rubric"><caption class="sr-only">The rubric: tick one score per dimension</caption><thead><tr><th scope="col">Dimension</th>${[1, 2, 3, 4].map(n => html`<th scope="col">${n}</th>`)}</tr></thead>
          <tbody>${R.dims.map(d => html`<tr><th scope="row">${d.label}</th>${d.anchors.map(a => html`<td>${raw(box)} ${a.text}</td>`)}</tr>`)}</tbody></table></div>
        <p class="mk-pack-line">Time to a working solution: ________ minutes ${raw(box)} no working solution</p>
        <p class="mk-pack-line">Hints given: ${raw(box)} 1 ${raw(box)} 2 ${raw(box)} 3 (the key idea)</p>
        <p class="mk-pack-label">Notes</p><div class="mk-pack-notes" aria-hidden="true"></div>
        <p class="mk-pack-line">One repair action: _______________________________________________</p></section>`;
  }
  const PACK_CSS = ".mk-box{display:inline-block;width:.95em;height:.95em;margin:0 .25em -.1em 0;border:1.5px solid #333;border-radius:2px}body{font:13.5px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#111;margin:22px;max-width:880px}h1{font-size:21px;margin:0 0 6px}h2{font-size:15.5px;margin:18px 0 6px;border-bottom:1px solid #ccc;padding-bottom:3px}h3,h4{font-size:13.5px;margin:12px 0 4px}dl{display:grid;grid-template-columns:max-content 1fr;gap:2px 14px}dt{font-weight:600}dd{margin:0}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #bbb;padding:5px 6px;vertical-align:top;text-align:left}pre{white-space:pre-wrap;background:#f6f6f8;padding:6px 8px;border-radius:4px}code{font-family:ui-monospace,Menlo,Consolas,monospace}.mk-pack-notes{height:120px;border:1px solid #bbb;border-radius:4px;background:repeating-linear-gradient(#fff 0 23px,#ddd 23px 24px)}.sr-only{position:absolute;left:-9999px}.muted{color:#555}.small{font-size:12px}@page{size:A4;margin:14mm}";

  function packPage(root, id, ctx) {
    const f = IV.format(ctx.params.format) || IV.format((IV.live().mock && IV.live().mock.id === id && IV.live().mock.format) || (savedOf(id) && savedOf(id).format) || planFormat(id)) || IV.formats()[0];
    const ch = IV.mockChoice(id, f);
    const back = `#/mock/${encodeURIComponent(id)}${ctx.params.format ? "?format=" + encodeURIComponent(ctx.params.format) : ""}`;
    root.innerHTML = String(html`<div class="mk-pack-page" data-testid="mock-pack">
      <nav class="crumbs no-print" aria-label="Breadcrumb"><ol><li><a href="#/mocks">Mocks</a></li><li><a href="${back}">${IV.titleOf(id, "mock")}</a></li><li><span aria-current="page">Mock pack</span></li></ol></nav>
      <h1 class="page-title" tabindex="-1">Mock interview pack</h1>
      <div class="no-print mk-pack-tools">${ui.callout("info", html`<p>This sheet is for the person who interviews you: it shows the hints and the follow-up questions. It stays hidden on screen so you do not read it yourself. Print it or download it and hand it over.</p>
        <p class="btn-row mb-0"><button type="button" class="btn btn-primary btn-sm" data-act="print" data-testid="pack-print">${ui.icon("print")}Print the pack</button><button type="button" class="btn btn-secondary btn-sm" data-act="download" data-testid="pack-download">${ui.icon("download")}Download (.html)</button><button type="button" class="btn btn-ghost btn-sm" data-act="show" aria-pressed="false" aria-controls="mk-pack-sheet" data-testid="pack-show">${ui.icon("eye")}<span>Show it on screen</span></button><a class="btn btn-ghost btn-sm" href="${back}">${ui.icon("arrow-left")}Back to the mock</a></p>`, { title: "For the interviewer", icon: "user" })}</div>
      <article class="mk-pack print-only" id="mk-pack-sheet" data-testid="mock-pack-sheet" data-format="${f.id}">${packBody(id, f, ch, html`<div data-defend-pack></div>`)}</article></div>`);
    let defendHTML = "";
    if (f.kind === "defend") {
      (async () => {
        const L0 = IV.live().mock;
        let pid = L0 && L0.id === id ? L0.defend : null;
        if (!pid) { const list = await defendCandidates(); const wd = list.filter(c => c.draft); pid = wd.length ? U.rng("defend-" + id).pick(wd).pid : list[0] && list[0].pid; }
        if (ctx.signal.aborted) return;
        const box = root.querySelector("[data-defend-pack]");
        if (!box) return;
        if (!pid) { box.innerHTML = String(html`<section class="mk-pack-sec"><h2>The solution to discuss</h2><p>The candidate has no solved problem yet.</p></section>`); return; }
        const got = await defendCode(pid);
        const pr = IV.whyPrompts(got.code, IV.problem(pid));
        defendHTML = String(html`<section class="mk-pack-sec" aria-labelledby="pk-def"><h2 id="pk-def">The solution to discuss: ${IV.plabel(pid)}</h2><p class="small">${got.from === "draft" ? "The candidate's saved draft." : "The reference solution (no draft was saved)."}</p><pre data-no-enhance><code>${got.code}</code></pre><h3>Ask: why this line?</h3><ol>${pr.lines.map(x => html`<li>Line ${x.line} <code>${x.code}</code>: ${x.q}</li>`)}</ol><h3>Then: what if…</h3><ul>${pr.whatIf.map(w => html`<li>${w}</li>`)}</ul></section>`);
        box.innerHTML = defendHTML;
      })();
    }
    U.on(root, "click", "[data-act]", (e, b) => {
      const act = b.dataset.act;
      if (act === "print") window.print();
      else if (act === "show") { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); b.querySelector("span").textContent = on ? "Hide it" : "Show it on screen"; root.querySelector("#mk-pack-sheet").classList.toggle("is-shown", on); }
      else if (act === "download") {
        const sheet = root.querySelector("#mk-pack-sheet").innerHTML;
        const doc = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Mock interview pack</title><style>${PACK_CSS}</style></head><body><h1>Mock interview pack</h1>${sheet}</body></html>`;
        U.download(`mock-pack-${id}.html`, doc, "text/html;charset=utf-8");
        ui.toast("The mock pack was downloaded.", "ok");
      }
    }, { signal: ctx.signal });
    ctx.title("Mock interview pack");
  }

  function render(root, args, ctx) {
    if (!args[0]) { DSA.router.go("#/mocks", { replace: true }); return; }
    return mockPage(root, args, ctx);
  }
  DSA.router.register("mocks", (root, args, ctx) => mocksIndex(root, ctx), { title: "Mock interviews", nav: "interview" });
  DSA.router.register("mock", render, { title: args => (args[1] === "pack" ? "Mock interview pack" : "Mock interview"), nav: "interview" });
})();
