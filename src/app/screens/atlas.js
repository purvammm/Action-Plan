/* atlas.js · #/atlas and #/atlas/<pattern> (brief A11, ARCHITECTURE §7): every pattern from
 * outline.patterns as a tile with its status (learned → practised → retained → mastered) and
 * tier; the pattern page shows its recognition cues, template and invariant (from the lessons
 * whose pattern matches), its problems (core and extra) with statuses, and the learner's own
 * bugs (attempt defects and bug lessons on those problems). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const LADDER = [["learned", "Learned", "Its lesson is complete or tested out"], ["practised", "Practised", "An independent attempt on one of its problems"], ["retained", "Retained", "A retry of one of its problems passed"], ["mastered", "Mastered", "Three of its problems mastered, and an unseen one solved without hints within the target time"]];
  const STATUS = { new: ["Not started", "neutral", "minus"], learned: ["Learned", "info", "learn"], practised: ["Practised", "accent", "practice"], retained: ["Retained", "warn", "refresh"], mastered: ["Mastered", "ok", "star"] };
  const FAMILY = { foundations: "Foundations", arrays: "Arrays and strings", search: "Sorting, searching and intervals", linear: "Linear structures", recursion: "Recursion", trees: "Trees", backtracking: "Backtracking and search", graphs: "Graphs", greedy: "Greedy", dp: "Dynamic programming", maths: "Bits and maths", other: "Other" };
  const FAMILY_ORDER = ["foundations", "arrays", "search", "linear", "recursion", "trees", "backtracking", "graphs", "greedy", "dp", "maths", "other"];
  const badge = st => { const [l, t, i] = STATUS[st] || STATUS.new; return ui.badge(l, t, { icon: i }); };
  const rank = st => ["new", "learned", "practised", "retained", "mastered"].indexOf(st);
  const plabel = pid => { const p = DSA.course.problem(pid); return p ? [p.source, p.title].filter(Boolean).join(" · ") : pid; };

  function ladder(p) {
    return html`<ol class="at-ladder" aria-label="Status ladder">${LADDER.map(([k, l]) => { const on = p[k] || (k === "mastered" && p.status === "mastered"); return html`<li class="${on ? "is-on" : ""}"><span class="at-dot" aria-hidden="true">${on ? ui.icon("check") : ""}</span><span class="at-step">${l}</span><span class="sr-only">${on ? ": reached" : ": not yet"}</span></li>`; })}</ol>`;
  }
  function tile(p) {
    return html`<li class="at-tile-wrap" data-status="${p.status}" data-tier="${p.tier}"><a class="at-tile st-${p.status}" href="#/atlas/${p.id}" data-testid="atlas-tile" data-pattern="${p.id}" data-status="${p.status}">
      <span class="at-tile-head"><span class="at-name">${p.name}</span>${p.tier ? html`<span class="at-tier">Tier ${p.tier}</span>` : html`<span class="at-tier">Foundation</span>`}</span>
      <span class="at-tile-status">${badge(p.status)}</span>
      <span class="at-tile-meta">${p.problems ? `${p.masteredProblems} of ${U.plural(p.problems, "problem")} mastered` : "No problems yet"}</span></a></li>`;
  }
  function index(root, ctx) {
    const all = DSA.metrics.patternStatus();
    const f = { status: ctx.params.status || "", tier: ctx.params.tier || "" };
    const counts = {};
    for (const p of all) counts[p.status] = (counts[p.status] || 0) + 1;
    const draw = () => {
      const list = all.filter(p => (!f.status || p.status === f.status) && (!f.tier || String(p.tier) === f.tier));
      const groups = U.groupBy(list, p => p.family || "other");
      return list.length ? FAMILY_ORDER.filter(k => groups[k]).map(k => html`<section class="at-family" aria-labelledby="fam-${k}"><h2 id="fam-${k}" class="h-md">${FAMILY[k] || k} <span class="muted small">${groups[k].length}</span></h2><ul class="at-tiles list-plain" role="list">${groups[k].map(tile)}</ul></section>`)
        : ui.empty({ icon: "filter", level: 2, title: "No pattern matches", msg: "Change the filters to see more patterns." });
    };
    const chip = (key, value, label) => ui.chip(label, { pressed: f[key] === value, value, attrs: { "data-key": key, "data-testid": `atlas-filter-${key}-${value || "all"}` } });
    root.innerHTML = String(html`<div class="at" data-testid="atlas-page">
      ${ui.pageHead({ title: "Pattern atlas", lead: "Every pattern of the course with its status. A tile opens the pattern page: cues, template, invariant, problems and your own bugs." })}
      <div class="at-summary card card-soft"><ol class="at-ladder at-ladder-key" aria-label="How a pattern moves up">${LADDER.map(([k, l, why]) => html`<li><span class="at-dot" aria-hidden="true">${ui.icon(STATUS[k][2])}</span><span class="at-step"><b>${l}</b> <span class="muted small">${why}</span></span></li>`)}</ol></div>
      <div class="at-filters" role="group" aria-label="Filter patterns">
        <div class="chips" role="group" aria-label="Status">${chip("status", "", `All ${all.length}`)}${["mastered", "retained", "practised", "learned", "new"].map(s => chip("status", s, `${STATUS[s][0]} ${counts[s] || 0}`))}</div>
        <div class="chips" role="group" aria-label="Tier">${chip("tier", "", "Every tier")}${["1", "2", "3", "4", "0"].map(t => chip("tier", t, t === "0" ? "Foundations" : `Tier ${t}`))}</div>
      </div>
      <div id="at-list" aria-live="polite">${draw()}</div></div>`);
    U.on(root, "click", "[data-key]", (e, b) => {
      f[b.dataset.key] = b.dataset.value || "";
      for (const c of root.querySelectorAll(`[data-key="${b.dataset.key}"]`)) c.setAttribute("aria-pressed", String((c.dataset.value || "") === f[b.dataset.key]));
      root.querySelector("#at-list").innerHTML = String(draw());
      ui.enhance(root.querySelector("#at-list"));
    }, { signal: ctx.signal });
  }

  function lessonBlock(lid) {
    const l = DSA.course.lesson(lid);
    if (!l) return "";
    const c = l.content;
    const link = html`<a href="#/learn/${l.module}/${l.id}">Lesson ${l.num} ${l.title}</a>`;
    if (!c) return html`<div class="at-lesson card"><h3 class="h-sm">${link}</h3><p class="muted small mb-0">${l.brief || ""}</p><p class="small muted mb-0">The full lesson is not written yet; its cues, template and invariant appear here when it is.</p></div>`;
    const tplFile = c.template && c.template.file;
    const tpl = tplFile && DSA.C.files && DSA.C.files[tplFile];
    return html`<div class="at-lesson card"><h3 class="h-sm">${link}</h3>
      ${c.idea ? html`<p><b>The idea:</b> ${c.idea}</p>` : ""}
      ${c.cues ? html`<div class="grid-2 at-cues"><div><h4 class="h-xs">Recognition cues</h4><ul>${(c.cues.when || []).map(x => html`<li>${x}</li>`)}</ul></div>${(c.cues.not || []).length ? html`<div><h4 class="h-xs">Not when</h4><ul>${c.cues.not.map(x => html`<li>${x}</li>`)}</ul></div>` : ""}</div>` : ""}
      ${c.invariant ? html`<h4 class="h-xs">The invariant</h4>${ui.codeBlock(c.invariant, "java", { lines: false })}` : ""}
      ${tpl ? html`<h4 class="h-xs">The template</h4>${ui.codeBlock(tpl, "java", { title: tplFile.split("/").pop() })}${c.template.varies ? html`<div class="prose small">${raw(c.template.varies)}</div>` : ""}` : ""}</div>`;
  }
  function page(root, id, ctx) {
    const st = DSA.metrics.patternStatus().find(p => p.id === id);
    if (!st) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Pattern atlas", href: "#/atlas" }, { label: "Not found" }], title: "Pattern not found", lead: html`There is no pattern <code>${id}</code> in this course.` })}${ui.empty({ icon: "atlas", level: 2, title: "Pick one from the atlas", actions: html`<a class="btn btn-primary" href="#/atlas">Pattern atlas</a>` })}`);
      return;
    }
    const d = DSA.store.data, today = U.todayISO();
    const pids = DSA.metrics.problemsByPattern().get(id) || [];
    const sIdx = DSA.sched.pure.statusIndex(d);
    const rows = pids.map(pid => { const p = DSA.course.problem(pid) || {}; const s = DSA.sched.pure.problemStatus(d, pid, today, sIdx); return { pid, p, s }; })
      .sort((a, b) => rank(b.s.status) - rank(a.s.status) || (a.p.kind === b.p.kind ? 0 : a.p.kind === "core" ? -1 : 1) || String(a.p.difficulty).localeCompare(String(b.p.difficulty)));
    const bugs = (d.attempts || []).filter(a => a && pids.includes(a.problem) && a.defect && a.defect !== "none").sort((a, b) => (a.date < b.date ? 1 : -1));
    const lessonsBugs = (d.bugLessons || []).filter(b => b && b.problem && pids.includes(b.problem));
    const builtin = DSA.bugs && DSA.bugs.builtin && pids.includes(DSA.bugs.builtin.problem) ? DSA.bugs.builtin : null;
    const nextNeed = st.status === "mastered" ? "Mastered. Keep it there with the retries in maintenance mode." : html`Mastered needs three of its problems mastered (you have ${st.masteredProblems}) and an unseen problem solved without hints within the target time (${st.unseenClean ? "done" : "not yet"}).`;
    const sColour = s => (s === "mastered" ? "ok" : s === "solved" ? "info" : s === "attempted" ? "warn" : "neutral");
    const pat = DSA.course.pattern(id) || {};
    root.innerHTML = String(html`<div class="at-page" data-testid="atlas-pattern" data-pattern="${id}">
      ${ui.pageHead({ crumbs: [{ label: "Pattern atlas", href: "#/atlas" }, { label: st.name }], eyebrow: `${st.tier ? "Tier " + st.tier : "Foundation"} · ${FAMILY[pat.family] || pat.family || ""}`, title: st.name, lead: html`${badge(st.status)} <span class="small">${nextNeed}</span>` })}
      <section class="section card" aria-labelledby="lad-h"><h2 id="lad-h" class="h-md">Status</h2>${ladder(st)}
        <p class="small muted mb-0">${U.plural(st.attempts, "attempt")} on ${U.plural(st.problems, "problem")} of this pattern.</p></section>
      <section class="section" aria-labelledby="ls-h"><h2 id="ls-h">Cues, template and invariant</h2>${st.lessons.length ? st.lessons.map(lessonBlock) : html`<p class="muted">No lesson teaches this pattern on its own; it appears inside other lessons and in "Go deeper" pages.</p>`}</section>
      <section class="section" aria-labelledby="pr-h"><div class="section-title"><h2 id="pr-h">Problems</h2><a class="btn btn-ghost btn-sm" href="#/problems?pattern=${id}">${ui.icon("problems")}Open in the bank</a></div>
        ${rows.length ? ui.table({ caption: `Problems of ${st.name}`, compact: true, maxHeight: "480px", columns: [
          { key: "t", label: "Problem", rowHeader: true, render: r => html`<a href="#/problem/${r.pid}">${plabel(r.pid)}</a>` },
          { key: "d", label: "Difficulty", render: r => r.p.difficulty || "–" }, { key: "tier", label: "Tier", num: true, render: r => r.p.tier || "–" },
          { key: "bank", label: "Bank", render: r => (r.p.kind === "extra" ? "Extra" : r.p.kind === "original" ? "Original" : "Core") },
          { key: "s", label: "Status", render: r => html`${ui.badge(r.s.status === "new" ? "New" : r.s.status[0].toUpperCase() + r.s.status.slice(1), sColour(r.s.status))}${r.s.due ? html` ${ui.badge("Due", "warn", { icon: "clock" })}` : ""}` },
          { key: "n", label: "Next retry", render: r => (r.s.next ? `${r.s.next.kind} · ${U.fmtShort(r.s.next.due)}` : "–") }], rows }) : html`<p class="muted">No problem is tagged with this pattern yet.</p>`}</section>
      <section class="section" aria-labelledby="bg-h" data-testid="atlas-bugs"><div class="section-title"><h2 id="bg-h">Your own bugs</h2><a class="btn btn-ghost btn-sm" href="#/bugs/new">${ui.icon("plus")}Lesson from a bug</a></div>
        ${builtin || lessonsBugs.length ? html`<ul class="list-plain pv-list" role="list">${builtin ? html`<li class="pv-row"><span class="pv-icon" aria-hidden="true">${ui.icon("bug")}</span><span class="pv-main"><a class="pv-title" href="#/bugs/${builtin.id}">${builtin.title}</a><span class="pv-meta">${plabel(builtin.problem)} · built-in lesson</span></span></li>` : ""}${lessonsBugs.map(b => html`<li class="pv-row"><span class="pv-icon" aria-hidden="true">${ui.icon("bug")}</span><span class="pv-main"><a class="pv-title" href="#/bugs/${b.id}">${b.title || "Lesson from a bug"}</a><span class="pv-meta">${plabel(b.problem)}${b.defect ? " · " + DSA.metrics.defectLabel(b.defect) : ""}</span></span></li>`)}</ul>` : ""}
        ${bugs.length ? ui.table({ caption: "Defects logged on these problems", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: a => U.fmtDate(a.date, { noWeekday: true }) }, { key: "p", label: "Problem", render: a => plabel(a.problem) }, { key: "d", label: "Defect", render: a => DSA.metrics.defectLabel(a.defect) }, { key: "o", label: "Outcome", render: a => a.outcome }], rows: bugs }) : !builtin && !lessonsBugs.length ? html`<p class="muted">No bug logged on this pattern yet. Each defect you choose in a debrief shows up here.</p>` : ""}</section>
    </div>`);
  }

  function render(root, args, ctx) {
    if (args[0]) page(root, args[0], ctx); else index(root, ctx);
  }
  DSA.router.register("atlas", render, { title: args => (args[0] ? (DSA.course.patternName(args[0]) || "Pattern") : "Pattern atlas"), nav: "atlas" });
})();
