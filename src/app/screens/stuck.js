/* stuck.js · #/stuck, "When stuck": the method on one page (COURSE.method.stuck: [{ id, title,
 * html }] in order: the rules, the time ladder and hint levels, the six questions, after reading
 * a solution, the retry rules, pattern signals, the constraints table, a debugging checklist, the
 * insight-card format, saying it aloud) and the research behind the rules (COURSE.method.research:
 * [{ id, claim, finding, source, url }]). Until those sections are written, the page shows the
 * parts of the method that the course data already holds: the six questions with their stages,
 * the time ladder, the hint levels, the outcomes and the defect categories. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});

  function fromTaxonomy() {
    const T = DSA.C.taxonomy || {};
    const out = [];
    const stage = id => ((T.stages || []).find(s => s.id === id) || {}).label || id;
    if ((T.sixQuestions || []).length) out.push({ id: "six", title: "The six questions", body: html`<p>Answer each in a line or two before you code. Each belongs to a problem-solving stage.</p><ol class="st-six">${T.sixQuestions.map(q => html`<li><p class="mb-2"><b>${q.label}</b> <span class="pp-stage-tag st-stage">Stage: ${stage(q.stage)}</span></p><p class="mb-0 muted">${q.prompt}</p></li>`)}</ol>` });
    if ((T.stages || []).length) out.push({ id: "stages", title: "The problem-solving stages", body: html`<ol class="st-stages">${T.stages.map(s => html`<li><b>${s.label}.</b> ${s.question || ""}</li>`)}</ol>` });
    const tl = T.timeLadder;
    if (tl) out.push({ id: "ladder", title: "The time ladder", body: html`${ui.table({ caption: "What opens at each minute of the time ladder", compact: true, columns: [{ key: "at", label: "Minute", num: true, rowHeader: true }, { key: "what", label: "What opens" }], rows: [{ at: tl.hint1, what: "Hint 1: a direction" }, { at: tl.hint2, what: "Hint 2: the key invariant or state" }, { at: tl.idea, what: "The key idea" }, { at: tl.solution, what: "The full solution" }, { at: tl.cap, what: "The hard cap" }] })}<p class="small muted">On weekdays an attempt stops at ${tl.weekdayStop} minutes; at weekends the ${tl.cap}-minute cap applies. Hints never appear early unless you ask, and asking is logged as a hint level.</p>` });
    if ((T.hintLevels || []).length) out.push({ id: "hints", title: "Hint levels", body: html`<ul class="st-list">${T.hintLevels.map(h => html`<li><b>H${h.level}</b> ${h.label}</li>`)}</ul>` });
    if ((T.outcomes || []).length) {
      const rules = (DSA.sched && DSA.sched.RULES) || {};
      const plan = id => (rules[id] || []).map(([kind, d]) => `${kind === "code" ? "a code retry" : "an idea retry"} at +${d} days`).join(", ");
      out.push({ id: "outcomes", title: "Outcomes and the retries they schedule", body: html`<ul class="st-list">${T.outcomes.map(o => html`<li><b>${o.label}.</b> ${plan(o.id) ? `Schedules ${plan(o.id)}.` : ""}</li>`)}</ul><p class="small muted">Only independent attempts schedule retries. A failed retry restarts the problem's schedule as failed; a problem is mastered when the last retry of its schedule passes without hints.</p>` });
    }
    if ((T.defects || []).length) out.push({ id: "defects", title: "When the code is wrong: the defect categories", body: html`<dl class="st-defects">${T.defects.map(dd => html`<div><dt>${dd.label}</dt><dd>${dd.hint || ""}</dd></div>`)}</dl>` });
    return out;
  }

  function render(root, args, ctx) {
    const M = DSA.C.method && typeof DSA.C.method === "object" ? DSA.C.method : {};
    const sections = (Array.isArray(M.stuck) ? M.stuck : []).filter(s => s && s.title);
    const research = (Array.isArray(M.research) ? M.research : []).filter(r => r && (r.claim || r.finding));
    const fallback = sections.length ? [] : fromTaxonomy();
    const toc = sections.map((s, i) => ({ id: "st-" + (s.id || i), label: s.title })).concat(fallback.map(s => ({ id: "st-" + s.id, label: s.title })));
    if (research.length) toc.push({ id: "st-research", label: "The research behind these rules" });
    root.innerHTML = String(html`<div class="st-page" data-testid="stuck">
      ${ui.pageHead({ crumbs: [{ label: "Reference", href: "#/reference" }, { label: "When stuck" }], title: "When stuck", lead: "The method on one page. Stuck is a stage, not a verdict: name the stage, then take the next step on the ladder.", actions: L.printButton("Print this page", "print-stuck") })}
      ${sections.map((s, i) => html`<section class="section st-sec" id="st-${s.id || i}" aria-labelledby="st-${s.id || i}-h"><h2 id="st-${s.id || i}-h" tabindex="-1">${s.title}</h2><div class="prose prose-wide">${raw(s.html || "")}</div></section>`)}
      ${fallback.length ? html`${ui.callout("info", html`<p class="mb-0">The full page (the rules, what to do after reading a solution, pattern signals, the constraints table, the debugging checklist, the insight-card format and saying it aloud) is not in this build yet. These parts come from the course's own method data.</p>`, { title: "The method at a glance" })}${fallback.map(s => html`<section class="section st-sec" id="st-${s.id}" aria-labelledby="st-${s.id}-h"><h2 id="st-${s.id}-h" tabindex="-1">${s.title}</h2>${s.body}</section>`)}` : ""}
      ${research.length ? html`<section class="section st-sec" id="st-research" aria-labelledby="st-research-h"><h2 id="st-research-h" tabindex="-1">The research behind these rules</h2>
        <ul class="st-research" data-testid="stuck-research">${research.map(r => html`<li class="st-claim">${r.claim ? html`<p class="st-claim-text"><b>${L.rich(r.claim)}</b></p>` : ""}${r.finding ? html`<p class="mb-2">${L.rich(r.finding)}</p>` : ""}${r.source ? html`<p class="st-source small">${ui.icon("reference")}<span>${r.url ? html`<a href="${r.url}">${r.source}</a>` : r.source}</span></p>` : ""}</li>`)}</ul></section>`
        : sections.length ? "" : html`<section class="section st-sec"><h2>The research behind these rules</h2><p class="muted">The list of studies and their sources is not in this build yet.</p></section>`}
    </div>`);
    L.bindPrint(root, ctx.signal);
    DSA.shell.setToc(toc);
    ctx.title("When stuck");
  }
  DSA.router.register("stuck", render, { nav: "reference", title: "When stuck" });
})();
