/* log.js · #/log, "Log and retries" (brief A11, ARCHITECTURE §10): the attempt log (filter,
 * edit, delete with confirmation), the due list, a retry calendar, the code-retry backlog, the
 * defect Pareto, and contest results and ratings (contests, from Phase 2). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const OUTCOMES = [["clean", "Clean solve"], ["hinted", "Solved with hints"], ["read", "Read the solution"], ["failed", "Failed"]];
  const MODES = [["practice", "Practice"], ["guided", "Guided"], ["warmup", "Warm-up"], ["weekly", "Weekly"], ["checkpoint", "Checkpoint"], ["oa", "OA"], ["mock", "Mock"], ["imported", "Imported"]];
  const SITES = ["LeetCode", "Codeforces", "AtCoder", "CodeChef", "Other"];
  const outLabel = id => (OUTCOMES.find(o => o[0] === id) || [id, id || "–"])[1];
  const modeLabel = id => (MODES.find(o => o[0] === id) || [id, id || "Practice"])[1];
  const defects = () => (DSA.C.taxonomy && DSA.C.taxonomy.defects) || [];
  const plabel = (pid, a) => { const p = DSA.course.problem(pid); return p ? [p.source, p.title].filter(Boolean).join(" · ") : (a && a.title) || pid; };
  const tone = o => (o === "clean" ? "ok" : o === "hinted" ? "info" : o === "read" ? "warn" : "bad");
  /** "11 Apr" this year, "11 Apr 2026" in another year. */
  const day = d => (String(d).slice(0, 4) === U.todayISO().slice(0, 4) ? U.fmtShort(d) : U.fmtDate(d, { noWeekday: true }));
  /** A defect label without its bracketed examples: "Update order (record before query…)" → "Update order". */
  const shortDefect = id => DSA.metrics.defectLabel(id).replace(/\s*\(.*\)\s*$/, "");

  function resultText(a) {
    const r = a.result || {};
    if (r.source === "local" && r.total) return `${r.passed} of ${r.total} (local run)`;
    return a.mode === "imported" ? "Imported" : "Self-checked";
  }
  function filtered(list, f) {
    const q = f.q.trim().toLowerCase();
    return list.filter(a => (!f.outcome || a.outcome === f.outcome) && (!f.mode || (a.mode || "practice") === f.mode) && (!f.defect || a.defect === f.defect)
      && (!q || `${a.problem} ${plabel(a.problem, a)}`.toLowerCase().includes(q)));
  }
  function logTable(list, f) {
    const rows = filtered(list, f);
    const shown = f.all ? rows : rows.slice(0, 50);
    if (!list.length) return ui.empty({ icon: "log", level: 3, title: "No attempts yet", msg: "Every attempt you finish on a problem page is logged here with its minutes, hints, outcome and defect." });
    return html`<p class="small muted" data-testid="log-count" aria-live="polite">${rows.length === list.length ? U.plural(list.length, "attempt") : `${rows.length} of ${U.plural(list.length, "attempt")}`}${!f.all && rows.length > 50 ? " · showing the latest 50" : ""}</p>
      ${ui.table({ caption: "Attempts, newest first", compact: true, maxHeight: "560px", columns: [
        { key: "date", label: "Date", rowHeader: true, render: a => html`<span class="nowrap">${day(a.date)}</span>` },
        { key: "problem", label: "Problem", render: a => (DSA.course.problem(a.problem) ? html`<a href="#/problem/${a.problem}">${plabel(a.problem, a)}</a>` : plabel(a.problem, a)) },
        { key: "mode", label: "Mode", render: a => modeLabel(a.mode || "practice") },
        { key: "minutes", label: "Min", num: true, render: a => a.minutes || 0 },
        { key: "hint", label: "Hint", num: true, render: a => a.hint | 0 },
        { key: "outcome", label: "Outcome", render: a => ui.badge(outLabel(a.outcome), tone(a.outcome)) },
        { key: "defect", label: "Defect", render: a => (a.defect ? html`<span title="${DSA.metrics.defectLabel(a.defect)}">${shortDefect(a.defect)}</span>` : html`<span class="muted">–</span>`) },
        { key: "result", label: "Result", render: resultText },
        { key: "x", label: html`<span class="sr-only">Actions</span>`, render: a => html`<span class="lg-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="edit" data-id="${a.id}" data-testid="log-edit" aria-label="Edit the attempt on ${plabel(a.problem, a)}, ${U.fmtDate(a.date)}">${ui.icon("edit")}</button><button type="button" class="btn btn-ghost btn-sm" data-act="delete" data-id="${a.id}" data-testid="log-delete" aria-label="Delete the attempt on ${plabel(a.problem, a)}, ${U.fmtDate(a.date)}">${ui.icon("trash")}</button></span>` }
      ], rows: shown, empty: { icon: "filter", title: "No attempt matches", msg: "Change or clear the filters." } })}
      ${!f.all && rows.length > 50 ? html`<button type="button" class="btn btn-secondary btn-sm mt-2" data-act="all">Show all ${rows.length}</button>` : ""}`;
  }
  function filters(f) {
    const sel = (id, label, opts, v) => ui.field({ id, type: "select", label, value: v, options: [{ value: "", label: "All" }].concat(opts.map(([value, l]) => ({ value, label: l }))), attrs: { "data-filter": id.replace("lf-", "") } });
    return html`<form class="lg-filters" role="search" aria-label="Filter the attempt log" data-testid="log-filters" novalidate>
      ${ui.field({ id: "lf-q", type: "search", label: "Problem", value: f.q, placeholder: "Title or number", attrs: { "data-filter": "q", autocomplete: "off", "data-testid": "log-search" } })}
      ${sel("lf-outcome", "Outcome", OUTCOMES, f.outcome)}${sel("lf-mode", "Mode", MODES, f.mode)}${sel("lf-defect", "Defect", defects().map(d => [d.id, d.label]), f.defect)}
      <button type="button" class="btn btn-ghost btn-sm lg-clear" data-act="clear">${ui.icon("x")}Clear</button></form>`;
  }
  function dueList(today) {
    const due = DSA.sched.backlog(today);
    if (!due.length) return html`<p class="muted mb-0" data-testid="due-list">Nothing is due. Upcoming retries are in the calendar below.</p>`;
    return html`<div data-testid="due-list">${ui.table({ caption: "Retries due", compact: true, columns: [
      { key: "problem", label: "Problem", rowHeader: true, render: r => plabel(r.problem) }, { key: "kind", label: "Kind", render: r => (r.kind === "idea" ? "Idea retry" : "Code retry") },
      { key: "due", label: "Due", render: r => html`<span class="nowrap">${day(r.due)}</span>` }, { key: "overdue", label: "Overdue", num: true, render: r => (r.overdue ? U.plural(r.overdue, "day") : "today") },
      { key: "tier", label: "Tier", num: true, render: r => (r.tier < 5 ? r.tier : "–") }, { key: "go", label: html`<span class="sr-only">Open</span>`, render: r => html`<a class="btn btn-secondary btn-sm" href="#/problem/${r.problem}/${r.kind}/${r.id}" aria-label="Start the ${r.kind} retry of ${plabel(r.problem)}">${ui.icon("play")}Start</a>` }], rows: due })}</div>`;
  }
  function retryCalendar(today) {
    const pend = DSA.sched.pending().filter(r => r.due > today);
    const start = U.weekStart(today);
    const by = U.groupBy(pend, r => r.due);
    const weeks = [];
    for (let w = 0; w < 6; w++) {
      const ws = U.addDays(start, 7 * w);
      weeks.push({ ws, days: U.DAY_KEYS.map((k, i) => { const d = U.addDays(ws, i); const list = by[d] || []; return { d, idea: list.filter(r => r.kind === "idea").length, code: list.filter(r => r.kind === "code").length, past: d <= today }; }) });
    }
    const later = pend.filter(r => r.due >= U.addDays(start, 42)).length;
    const cell = c => (c.past ? html`<span class="muted" aria-label="past">·</span>` : c.idea + c.code ? html`<span class="lg-cal-n">${c.idea ? html`<span class="lg-idea">${c.idea} idea</span>` : ""}${c.code ? html`<span class="lg-code">${c.code} code</span>` : ""}</span>` : html`<span class="muted" aria-label="none">–</span>`);
    return html`<div class="lg-cal" data-testid="retry-calendar"><div class="table-wrap" role="region" aria-label="Retry calendar, the next six weeks" tabindex="0"><table class="table table-compact lg-cal-table"><caption class="sr-only">Upcoming retries per day for six weeks</caption>
      <thead><tr><th scope="col">Week of</th>${U.DAY_KEYS.map(k => html`<th scope="col">${U.DAY_NAMES[k].slice(0, 3)}</th>`)}</tr></thead>
      <tbody>${weeks.map(w => html`<tr><th scope="row">${U.fmtShort(w.ws)}</th>${w.days.map(c => html`<td${c.d === today ? raw(' class="is-today" aria-current="date"') : ""}>${cell(c)}</td>`)}</tr>`)}</tbody></table></div>
      <p class="small muted mt-2 mb-0">${U.plural(pend.length, "pending retry", "pending retries")} after today${later ? `, ${later} of them later than six weeks` : ""}. Idea retries go in review blocks; code retries in the Saturday retry-and-repair session.</p></div>`;
  }
  function backlogView(plan) {
    const today = plan.today;
    const wk = plan.byWeek.get(plan.todayWeek);
    const rp = wk ? plan.items.find(it => it.type === "repair" && it.week === wk.n) : null;
    const rep = DSA.plan.repair(today, rp ? rp.minutes : 60, rp ? rp.id : null);
    if (!rep.due.length) return html`<p class="muted mb-0" data-testid="backlog">No code retry is due.</p>`;
    return html`<p class="small">${U.plural(rep.due.length, "code retry", "code retries")} due: ${rep.fit.length} fit in one retry-and-repair session (about 13 minutes each, ${rp ? `${U.formatMinutes(rp.minutes)} on ${U.fmtDate(rp.date)}` : "60 minutes"}); <b>${rep.backlog.length}</b> wait in the backlog. Tier 1–2 first, then the oldest.</p>
      <ol class="lg-backlog" data-testid="backlog">${rep.due.map((r, i) => html`<li class="${i < rep.fit.length ? "is-fit" : ""}"><a href="#/problem/${r.problem}/code/${r.id}">${plabel(r.problem)}</a> <span class="muted small">· Tier ${r.tier < 5 ? r.tier : "?"} · due ${U.fmtShort(r.due)}${r.overdue ? `, ${r.overdue} days overdue` : ""}</span> ${i < rep.fit.length ? ui.badge("This session", "accent") : ui.badge("Backlog", "neutral")}</li>`)}</ol>`;
  }
  function contestsView(list) {
    const rows = list.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((c, i) => Object.assign({ i }, c));
    return html`<p class="muted small">Optional, from Phase 2: a weekly contest on LeetCode, Codeforces or AtCoder trains speed under a clock. Ratings appear in the interview record.</p>
      ${rows.length ? ui.table({ caption: "Contests", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: c => U.fmtDate(c.date, { noWeekday: true }) }, { key: "site", label: "Site" }, { key: "name", label: "Contest" }, { key: "rank", label: "Rank", num: true, render: c => (c.rank == null ? "–" : U.fmtNum(c.rank)) }, { key: "rating", label: "Rating", num: true, render: c => (c.rating == null ? "–" : U.fmtNum(c.rating)) },
        { key: "x", label: html`<span class="sr-only">Actions</span>`, render: c => html`<button type="button" class="btn btn-ghost btn-sm" data-act="contest-delete" data-key="${[c.date, c.site, c.name].join("|")}" aria-label="Delete ${c.name}">${ui.icon("trash")}</button>` }], rows }) : ""}
      <form class="lg-contest form" data-testid="contest-form" novalidate><h3 class="h-sm">Add a contest</h3><div class="field-row">
        ${ui.field({ id: "ct-date", type: "date", label: "Date", value: U.todayISO(), required: true })}${ui.field({ id: "ct-site", type: "select", label: "Site", value: "LeetCode", options: SITES.map(s => ({ value: s, label: s })) })}
        ${ui.field({ id: "ct-name", label: "Contest", placeholder: "Weekly Contest 431", required: true, attrs: { maxlength: 80, autocomplete: "off" } })}
        ${ui.field({ id: "ct-rank", type: "number", label: "Rank", optional: true, attrs: { min: 1, inputmode: "numeric" } })}${ui.field({ id: "ct-rating", type: "number", label: "Rating after", optional: true, attrs: { min: 0, max: 5000, inputmode: "numeric" } })}
      </div><button type="submit" class="btn btn-secondary" data-testid="contest-add">${ui.icon("plus")}Add contest</button></form>`;
  }

  function editDialog(a) {
    const h = ui.dialog({
      title: "Edit the attempt", size: "md",
      body: html`<p class="muted">${plabel(a.problem, a)} · ${modeLabel(a.mode || "practice")}</p><div class="field-row">
        ${ui.field({ id: "ed-date", type: "date", label: "Date", value: a.date })}${ui.field({ id: "ed-min", type: "number", label: "Minutes", value: a.minutes || 0, attrs: { min: 0, max: 600, inputmode: "numeric" } })}
        ${ui.field({ id: "ed-hint", type: "select", label: "Hint level reached", value: String(a.hint | 0), options: [0, 1, 2, 3, 4].map(n => ({ value: String(n), label: (DSA.C.taxonomy.hintLevels || []).find(h => h.level === n) ? DSA.C.taxonomy.hintLevels.find(h => h.level === n).label : String(n) })) })}</div>
        <div class="field-row">${ui.field({ id: "ed-out", type: "select", label: "Outcome", value: a.outcome, options: OUTCOMES.map(([value, label]) => ({ value, label })) })}${ui.field({ id: "ed-def", type: "select", label: "Defect category", value: a.defect || "", options: [{ value: "", label: "None" }].concat(defects().map(d => ({ value: d.id, label: d.label }))) })}</div>
        ${ui.check({ id: "ed-resched", label: "Reschedule this problem's retries from the new outcome", hint: "Only for your latest independent attempt on it: its pending retries are replaced." })}`,
      actions: [{ label: "Cancel", value: false, tone: "secondary" }, { label: "Save", value: true, tone: "primary", onClick: hh => {
        const date = hh.el.querySelector("#ed-date"), min = hh.el.querySelector("#ed-min");
        if (!U.isISODate(date.value)) { ui.fieldError(date, "Enter a date."); date.focus(); return false; }
        const m = Math.round(+min.value);
        if (!isFinite(m) || m < 0 || m > 600) { ui.fieldError(min, "Enter 0 to 600 minutes."); min.focus(); return false; }
        hh.values = { date: date.value, minutes: m, hint: +hh.el.querySelector("#ed-hint").value, outcome: hh.el.querySelector("#ed-out").value, defect: hh.el.querySelector("#ed-def").value || null, resched: hh.el.querySelector("#ed-resched").checked };
        return true;
      } }],
      onOpen: hh => { const cb = hh.el.querySelector("#ed-resched"); const out = hh.el.querySelector("#ed-out"); out.addEventListener("change", () => { cb.checked = out.value !== a.outcome; }); }
    });
    return h.closed.then(v => (v === true ? h.values : null));
  }
  /** Recomputes problems[pid].status from its remaining attempts (keeps "mastered" when it was earned by a retry). */
  function restatus(d, pid) {
    const rec = d.problems[pid];
    if (!rec) return;
    const atts = d.attempts.filter(a => a && a.problem === pid);
    if (!atts.length && !d.retries.some(r => r && r.problem === pid && r.status)) { delete rec.status; return; }
    if (rec.status === "mastered") return;
    let st = null;
    for (const a of atts.slice().sort((x, y) => (x.date < y.date ? -1 : 1))) st = DSA.sched.statusAfter(st, a.outcome);
    if (st) rec.status = st;
  }

  function render(root, args, ctx) {
    const plan = DSA.plan.build();
    const today = plan.today;
    const f = Object.assign({ q: "", outcome: "", mode: "", defect: "", all: false }, { q: ctx.params.q || "", outcome: ctx.params.outcome || "", mode: ctx.params.mode || "", defect: ctx.params.defect || "" });
    const list = () => (DSA.store.data.attempts || []).filter(Boolean).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const par = DSA.metrics.pareto();
    const sec = (id, title, body) => html`<section class="section" id="${id}" aria-labelledby="${id}-h"><div class="section-title"><h2 id="${id}-h">${title}</h2></div>${body}</section>`;
    root.innerHTML = String(html`<div class="lg" data-testid="log-page">
      ${ui.pageHead({ title: "Log and retries", lead: "Every attempt, what is due, and the defects that cost you most.", actions: html`<a class="btn btn-secondary" href="#/bugs">${ui.icon("bug")}Lessons from my bugs</a>` })}
      ${sec("lg-due", "Due now", dueList(today))}
      ${sec("lg-log", "Attempt log", html`${filters(f)}<div id="lg-table">${logTable(list(), f)}</div>`)}
      ${sec("lg-backlog", "Code-retry backlog", backlogView(plan))}
      ${sec("lg-cal", "Retry calendar", retryCalendar(today))}
      ${sec("lg-pareto", "Defect Pareto", html`<div id="lg-par">${DSA.charts ? paretoBlock(par) : ""}</div>`)}
      ${sec("lg-contests", "Contests and ratings", html`<div id="lg-contests">${contestsView(DSA.store.data.contests || [])}</div>`)}
    </div>`);
    if (DSA.charts) DSA.charts.wire(root, ctx.signal);
    DSA.shell.setToc([["lg-due", "Due now"], ["lg-log", "Attempt log"], ["lg-backlog", "Backlog"], ["lg-cal", "Retry calendar"], ["lg-pareto", "Defect Pareto"], ["lg-contests", "Contests"]].map(([id, label]) => ({ id, label })), { title: "On this page" });

    const redraw = () => { const box = root.querySelector("#lg-table"); box.innerHTML = String(logTable(list(), f)); ui.enhance(box); };
    const fromForm = () => { for (const el of root.querySelectorAll("[data-filter]")) f[el.dataset.filter] = el.value; };
    const typed = U.debounce(() => { fromForm(); redraw(); }, 150);
    U.on(root, "input", "#lf-q", typed, { signal: ctx.signal });
    U.on(root, "change", "select[data-filter]", () => { fromForm(); redraw(); }, { signal: ctx.signal });
    U.on(root, "submit", ".lg-filters", e => e.preventDefault(), { signal: ctx.signal });
    U.on(root, "submit", "[data-testid='contest-form']", e => {
      e.preventDefault();
      const fm = e.target, date = fm.querySelector("#ct-date"), name = fm.querySelector("#ct-name");
      let bad = null;
      ui.fieldError(date, null); ui.fieldError(name, null);
      if (!U.isISODate(date.value)) { ui.fieldError(date, "Enter the contest date."); bad = bad || date; }
      if (!name.value.trim()) { ui.fieldError(name, "Name the contest, for example Weekly Contest 431."); bad = bad || name; }
      if (bad) { bad.focus(); return; }
      const num = id => { const v = fm.querySelector(id).value; return v === "" ? null : Math.max(0, Math.round(+v)); };
      DSA.store.update(d => { d.contests.push({ date: date.value, site: fm.querySelector("#ct-site").value, name: name.value.trim().slice(0, 80), rank: num("#ct-rank"), rating: num("#ct-rating") }); }, { reason: "contest" });
      ui.toast("Contest added.", "ok");
      root.querySelector("#lg-contests").innerHTML = String(contestsView(DSA.store.data.contests));
      ui.enhance(root.querySelector("#lg-contests"));
      const first = root.querySelector("#ct-name"); if (first) first.focus();
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act]", async (e, b) => {
      const act = b.dataset.act;
      if (act === "clear") { f.q = f.outcome = f.mode = f.defect = ""; for (const el of root.querySelectorAll("[data-filter]")) el.value = ""; redraw(); root.querySelector("#lf-q").focus(); }
      else if (act === "all") { f.all = true; redraw(); }
      else if (act === "edit") {
        const a = (DSA.store.data.attempts || []).find(x => x && x.id === b.dataset.id);
        if (!a) return;
        const v = await editDialog(a);
        if (!v) return;
        DSA.store.update(d => {
          const x = d.attempts.find(y => y && y.id === a.id);
          if (!x) return;
          const changed = x.outcome !== v.outcome;
          Object.assign(x, { date: v.date, minutes: v.minutes, hint: v.hint, outcome: v.outcome, defect: v.defect });
          const latest = d.attempts.filter(y => y && y.problem === x.problem && DSA.sched.INDEPENDENT.includes(y.mode || "practice")).sort((p, q) => (p.date < q.date ? -1 : 1)).pop();
          if (v.resched && changed && latest && latest.id === x.id) DSA.sched.pure.scheduleFor(d, x, { date: x.date });
          restatus(d, x.problem);
        }, { reason: "attempt-edit" });
        ui.toast("Attempt updated.", "ok");
        ctx.refresh();
        const again = root.querySelector(`[data-act="edit"][data-id="${a.id}"]`); if (again) again.focus();
      } else if (act === "delete") {
        const a = (DSA.store.data.attempts || []).find(x => x && x.id === b.dataset.id);
        if (!a) return;
        const pend = (DSA.store.data.retries || []).filter(r => r && r.attempt === a.id && !r.status).length;
        const ok = await ui.confirm({ title: "Delete this attempt?", message: `${plabel(a.problem, a)} on ${U.fmtDate(a.date)}${pend ? `, and ${U.plural(pend, "pending retry", "pending retries")} it scheduled` : ""}. This cannot be undone, except by restoring a backup.`, okLabel: "Delete", danger: true });
        if (!ok) return;
        DSA.store.update(d => {
          d.attempts = d.attempts.filter(x => x && x.id !== a.id);
          d.retries = d.retries.filter(r => !(r && r.attempt === a.id && !r.status));
          restatus(d, a.problem);
        }, { reason: "attempt-delete" });
        ui.toast("Attempt deleted.", "ok");
        ctx.refresh();
        const h = root.querySelector("#lg-log-h"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
      } else if (act === "contest-delete") {
        const key = b.dataset.key;
        const ok = await ui.confirm({ title: "Delete this contest?", message: key.split("|").reverse().slice(0, 1).join("") + " will be removed from your record.", okLabel: "Delete", danger: true });
        if (!ok) return;
        DSA.store.update(d => { const i = d.contests.findIndex(c => [c.date, c.site, c.name].join("|") === key); if (i >= 0) d.contests.splice(i, 1); }, { reason: "contest" });
        root.querySelector("#lg-contests").innerHTML = String(contestsView(DSA.store.data.contests));
        ui.enhance(root.querySelector("#lg-contests"));
      }
    }, { signal: ctx.signal });
    return () => typed.cancel();
  }
  function paretoBlock(par) {
    if (!par.total) return ui.empty({ icon: "bug", level: 3, title: "No defects logged yet", msg: "Sort each miss into a defect category in its debrief; the most frequent categories show here first." });
    const rows = par.rows;
    return html`${DSA.charts.bars({ id: "log-pareto", title: "Defects by category, most frequent first", horizontal: true, bars: rows.map(r => ({ label: r.label, value: r.count, text: `${r.count} · ${DSA.charts.fmtPct(r.cumulative)} cumulative` })), label: `Defect Pareto: ${rows.slice(0, 3).map(r => `${r.label} ${r.count}`).join(", ")}; ${par.total} in all.`,
      table: ui.table({ caption: "Defects by category", compact: true, columns: [{ key: "label", label: "Category", rowHeader: true }, { key: "count", label: "Count", num: true }, { key: "cumulative", label: "Cumulative", num: true, render: r => DSA.charts.fmtPct(r.cumulative) }, { key: "hint", label: "The check to add" }], rows }) })}
      <p class="small mt-2 mb-0">Top category: <b>${rows[0].label}</b>. ${rows[0].hint} <a href="#/practice/defect/${rows[0].id}">Drills for it</a>.</p>`;
  }

  DSA.router.register("log", render, { title: "Log and retries", nav: "log" });
})();
