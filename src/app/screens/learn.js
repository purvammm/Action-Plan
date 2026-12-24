/* learn.js · the Learn screens.
 *   #/learn               phases and modules with progress and labels, the next lesson, and the
 *                         placement offer for M1–M9 ("I already know this: test me")
 *   #/learn/<mid>         the module page: introduction, objectives, lessons with status, practice
 *                         sessions and their problems, the lab in the B5 anatomy (with the harness
 *                         downloads of lab.problem and the starter files), the quiz, the summary,
 *                         the cheat sheet and the references (?at=lab and the other ids scroll)
 *   #/learn/<mid>/<lid>   the lesson page (lesson.js)
 * Modules whose content is not written yet show their outline. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});

  // ------------------------------------------------------------ the Learn index
  function placementCard() {
    const d = DSA.store.data;
    const mods = DSA.course.modules().filter(L.placementOffered);
    if (!mods.length) return "";
    const open = mods.filter(m => !L.placementPassed(m.id));
    if (!open.length) return "";
    const planned = open.filter(m => d.placement[m.id] && d.placement[m.id].planned);
    return html`<section class="section ln-place" aria-labelledby="ln-place-h" data-testid="learn-placement">
      <div class="card card-soft"><div class="card-head"><div class="grow"><p class="card-eyebrow">${ui.icon("star")} Placement</p><h2 class="card-title" id="ln-place-h">Already know some of M1–M${L.PLACEMENT_MAX}? Test out</h2></div></div>
        <div class="card-body"><p>“I already know this: test me” is a 20-minute check: one trace, one template from a blank editor and one timed problem. Passing marks the module's lessons as tested out; its problems stay in the bank and its patterns still come up in mixed sets.</p>
        ${planned.length ? html`<p class="small"><b>You planned to test out of:</b> ${planned.map(m => `M${m.num}`).join(", ")}.</p>` : ""}
        <ul class="ln-place-list">${mods.map(m => html`<li>${L.placementPassed(m.id) ? html`<span class="ln-place-done">${ui.icon("check-circle")}<span>M${m.num} tested out</span></span>` : html`<a class="chip" href="${L.placementHref(m.id)}" data-testid="placement-${m.id}"${d.placement[m.id] && d.placement[m.id].planned ? raw(' aria-describedby="ln-place-planned"') : ""}>${ui.icon("timer")}<span>M${m.num} ${m.title}</span></a>`}</li>`)}</ul>
        ${planned.length ? html`<p class="sr-only" id="ln-place-planned">Planned on the welcome page</p>` : ""}</div></div></section>`;
  }

  function moduleCard(m) {
    const pr = L.moduleProgress(m.id);
    const mc = DSA.course.moduleContent(m.id);
    const written = mc ? Object.keys(mc.lessons || {}).length : 0;
    const passed = L.placementPassed(m.id);
    const last = DSA.quiz && DSA.quiz.lastAttempt ? DSA.quiz.lastAttempt(m.id) : null;
    const body = html`<p class="ln-mod-brief">${m.brief || ""}</p>
      ${ui.progressBar(pr.pct, { label: `M${m.num} lessons complete`, size: "sm", showValue: true, meta: pr.lessons ? `${pr.lessonsDone} of ${U.plural(pr.lessons, "lesson")}` : `${pr.sessionsDone} of ${U.plural(pr.sessions, "session")}`, valueText: `${pr.pct}%` })}`;
    const foot = html`<span class="cluster">${L.labelBadge(m.label)}${passed ? ui.badge("Tested out", "info", { icon: "star" }) : ""}${last ? ui.badge(`Quiz ${last.last.score}/${last.last.total}`, "neutral", { icon: "help" }) : ""}${pr.lessons && written < pr.lessons ? html`<span class="small muted">${written ? `${written} of ${pr.lessons} lessons written` : "Outline only in this build"}</span>` : ""}</span>`;
    return ui.card({ level: 3, eyebrow: `Module ${m.num} · ${U.plural((m.sessions || []).length, "session")}`, title: m.title, href: "#/learn/" + m.id, body, foot, cls: "ln-mod-card", attrs: { "data-testid": "learn-module-" + m.id } });
  }

  function renderIndex(root, ctx) {
    const phases = DSA.course.phases();
    const next = L.nextLesson();
    const mods = DSA.course.modules();
    const totalLessons = mods.reduce((a, m) => a + (m.lessons || []).length, 0);
    const doneLessons = mods.reduce((a, m) => a + (m.lessons || []).filter(l => L.lessonFinished(l.id)).length, 0);
    const nm = next ? DSA.course.module(next.module) : null;
    const nextCard = next ? html`<section class="section ln-next-sec" aria-labelledby="ln-next-h"><div class="card card-accent ln-next" data-testid="learn-next"><div class="card-head"><div class="grow"><p class="card-eyebrow">${ui.icon("play")} Next lesson${nm ? ` · Module ${nm.num}` : ""}</p><h2 class="card-title" id="ln-next-h">Lesson ${next.num} ${next.title}</h2></div></div>
        <div class="card-body"><p class="ln-next-brief">${next.brief || ""}</p>${next.content ? "" : html`<p class="small muted mb-0">This lesson's page is not in this build yet; its outline and first problem are.</p>`}</div>
        <div class="card-foot"><a class="btn btn-primary" href="${DSA.course.link(next.id)}">${ui.icon("play")}<span>${L.lessonStatus(next.id).key === "started" ? "Continue" : "Start"} lesson ${next.num}</span></a></div></div></section>`
      : totalLessons ? html`<section class="section">${ui.callout("ok", html`<p class="mb-0">Every lesson is complete or tested out. Keep the review going in Practice.</p>`, { title: "All lessons done" })}</section>` : "";
    const due = DSA.sched ? DSA.sched.due().length : 0;
    root.innerHTML = String(html`<div class="ln-index" data-testid="learn-index">
      ${ui.pageHead({ title: "Learn", lead: html`${mods.length} modules in ${phases.length} phases, ${doneLessons} of ${U.plural(totalLessons, "lesson")} complete. Nothing is locked: open any lesson at any time.${due ? html` <a href="#/review">${U.plural(due, "card")} due for review</a>.` : ""}` })}
      ${nextCard}
      ${placementCard()}
      ${phases.map(ph => {
        const pm = mods.filter(m => m.phase === ph.id);
        const lessons = pm.reduce((a, m) => a + (m.lessons || []).length, 0);
        const done = pm.reduce((a, m) => a + (m.lessons || []).filter(l => L.lessonFinished(l.id)).length, 0);
        return html`<section class="section ln-phase" id="phase-${ph.id}" aria-labelledby="phase-${ph.id}-h">
          <div class="section-title"><h2 id="phase-${ph.id}-h">Phase ${ph.id} · ${ph.title}</h2><span class="small muted">${done} of ${U.plural(lessons, "lesson")} complete</span></div>
          ${ph.focus ? html`<p class="ln-phase-focus">${ph.focus}.</p>` : ""}
          <div class="grid ln-mods">${pm.map(moduleCard)}</div>
          ${ph.checkpoint ? html`<p class="ln-phase-cp">${ui.icon("check-circle")}<span><b>Phase checkpoint:</b> ${ph.checkpoint}.</span></p>` : ""}
        </section>`;
      })}
    </div>`);
    DSA.shell.setToc(phases.map(ph => ({ id: "phase-" + ph.id, label: `Phase ${ph.id} · ${ph.title}` })));
    ctx.title("Learn");
  }

  // ------------------------------------------------------------ the module page
  const sessionStatus = sid => { const s = DSA.store.data.sessions[sid]; return s && s.status ? s.status : null; };
  const SESSION_TONE = { done: ["Done", "ok", "check"], partial: ["Partly done", "warn", "clock"], missed: ["Missed", "bad", "x"], rest: ["Rest", "neutral", null] };
  function sessionBadge(sid) {
    const s = sessionStatus(sid);
    if (!s || !SESSION_TONE[s]) return "";
    const [label, tone, iconName] = SESSION_TONE[s];
    return ui.badge(label, tone, { icon: iconName || undefined });
  }

  function lessonsHTML(m) {
    const mc = DSA.course.moduleContent(m.id);
    return html`<ol class="ln-lessons" data-testid="module-lessons">${(m.lessons || []).map(l => {
      const c = mc && mc.lessons && mc.lessons[l.id];
      const st = L.lessonStatus(l.id);
      return html`<li class="ln-lesson-row" data-lesson="${l.id}"><span class="ln-lesson-num" aria-hidden="true">${l.num}</span>
        <div class="grow"><a class="ln-lesson-title" href="${DSA.course.link(l.id)}"><span class="sr-only">Lesson ${l.num}: </span>${l.title}</a>
          <p class="ln-lesson-brief">${l.brief || ""}</p>
          <p class="cluster ln-lesson-tags">${L.statusBadge(st)}${c && c.minutes ? ui.badge(`${c.minutes} min`, "neutral", { icon: "clock" }) : ""}${c && c.label ? L.labelBadge(c.label) : ""}${c && c.isPattern ? ui.badge("Pattern lesson", "accent") : ""}${!c ? html`<span class="small muted">Outline only in this build</span>` : ""}${l.pattern ? html`<span class="small muted">${DSA.course.patternName(l.pattern)}</span>` : ""}</p></div></li>`;
    })}</ol>`;
  }

  function practiceHTML(m) {
    const blocks = [];
    for (const p of m.practice || []) blocks.push({ s: p, mode: "practice", kind: "Practice session" });
    if (m.diagnostic) blocks.push({ s: m.diagnostic, mode: "checkpoint", kind: "Diagnostic" });
    if (m.checkpoint) blocks.push({ s: m.checkpoint, mode: "checkpoint", kind: "Phase checkpoint" });
    if (m.assessment) blocks.push({ s: m.assessment, mode: "oa", kind: "Assessment" });
    if (!blocks.length) return html`<p class="muted">This module has no separate practice sessions: each lesson ends with its first problem.</p>`;
    return html`<div class="ln-practice">${blocks.map(({ s, mode, kind }) => html`<article class="card card-flat ln-ps" aria-labelledby="ps-${s.id}-h">
      <div class="card-head"><div class="grow"><p class="card-eyebrow">${kind}</p><h3 class="card-title" id="ps-${s.id}-h">${s.title}</h3></div>${sessionBadge(s.id)}</div>
      <div class="card-body">${s.brief ? html`<p>${s.brief}</p>` : ""}${(s.problems || []).length ? html`<ul class="ln-probs">${s.problems.map(pid => L.problemRow(pid, { mode, session: s.id }))}</ul>` : ""}</div>
      <div class="card-foot"><a class="btn btn-secondary btn-sm" href="#/session/${s.id}">${ui.icon("timer")}<span>Open the session</span></a></div></article>`)}</div>`;
  }

  function labHTML(m, lab) {
    if (!lab) return html`<p class="muted">The lab for this module is not in this build yet. Each lab runs one practice problem end to end on your machine with the downloadable harness.</p>`;
    const p = lab.problem ? DSA.course.problem(lab.problem) : null;
    const ready = p && p.kind === "core" && p.ready && p.harness;
    const stdin = ready && p.harness.kind === "stdin";
    const files = (lab.files || []).filter(f => L.fileText(f) != null);
    const h3 = (t, iconName) => html`<h3 class="ln-h3 ln-lab-h">${ui.icon(iconName)}<span>${t}</span></h3>`;
    const downloads = html`${ready ? html`<div class="ln-lab-dl"><p class="mb-2">The harness for <a href="#/problem/${p.id}">${p.source} · ${p.title}</a>, built <span data-lab-from>from the starting stub</span>:</p>
        <p class="btn-row">${stdin ? html`<button type="button" class="btn btn-primary" data-act="lab-judge" data-testid="lab-download-judge">${ui.icon("download")}<span>Download ${p.id}.zip</span></button>`
          : html`<button type="button" class="btn btn-primary" data-act="lab-method" data-testid="lab-download-harness">${ui.icon("download")}<span>Download ${p.id}.java</span></button>${p.harness.stress ? html`<button type="button" class="btn btn-secondary" data-act="lab-stress" data-testid="lab-download-stress">${ui.icon("download")}<span>Download Stress${p.id}.java</span></button>` : ""}`}</p></div>`
        : lab.problem ? html`<p class="muted">The harness for <code>${lab.problem}</code> is not available in this build.</p>` : ""}
      ${files.length ? html`<div class="ln-lab-files"><p class="mb-2">Starter files (also in the repository under <code>labs/${m.id}/</code>):</p><ul class="ln-lab-filelist">${files.map((f, i) => html`<li><code>${f.replace(/^labs\/[^/]+\//, "")}</code><button type="button" class="btn btn-ghost btn-sm" data-act="lab-file" data-i="${i}">${ui.icon("download")}<span>Download</span></button></li>`)}</ul>${files.length > 1 ? html`<p class="btn-row"><button type="button" class="btn btn-secondary btn-sm" data-act="lab-zip" data-testid="lab-files-zip">${ui.icon("download")}<span>All starter files as a zip</span></button></p>` : ""}</div>` : ""}`;
    const fixes = (lab.fixes || []).slice(0, 3);
    return html`<div class="ln-lab" data-testid="module-lab">
      ${h3("Goal", "practice")}${L.prose(lab.goal) || html`<p class="muted">Not written yet.</p>`}
      ${h3("Setup", "terminal")}${L.prose(lab.setup)}${downloads}
      ${h3("Steps", "arrow-right")}${(lab.steps || []).length ? html`<ol class="ln-lab-steps">${lab.steps.map(s => html`<li class="prose">${raw(s)}</li>`)}</ol>` : html`<p class="muted">Not written yet.</p>`}
      ${h3("Expected output", "eye")}${L.prose(lab.expected) || html`<p class="muted">Not written yet.</p>`}
      ${h3("Check that it worked", "check-circle")}${L.prose(lab.verify) || html`<p class="muted">Not written yet.</p>`}
      ${h3("If something goes wrong", "alert")}${fixes.length ? html`<dl class="ln-lab-fixes">${fixes.map((f, i) => html`<div class="ln-lab-fix"><dt><span class="ln-lab-fix-n">${i + 1}</span>${L.rich(f.problem)}</dt><dd>${L.rich(f.fix)}</dd></div>`)}</dl>` : html`<p class="muted">Not written yet.</p>`}
      ${h3("Clean up", "trash")}${L.prose(lab.cleanup) || html`<p class="muted">Nothing to clean up: nothing here runs in the cloud or costs money.</p>`}
      ${h3("Reflect", "tip")}${lab.reflection ? html`<p class="ln-lab-reflect">${L.rich(lab.reflection)}</p>${L.notesHTML(m.id, { id: "lab-notes", rows: 3, label: "Your answer", hint: "Saved in your notes for this module.", testid: "lab-notes" })}` : html`<p class="muted">Not written yet.</p>`}
    </div>`;
  }

  function quizHTML(m, mc) {
    const n = mc && (mc.quiz || []).length;
    if (!n) return html`<p class="muted">The module quiz is not in this build yet.</p>`;
    const t = DSA.quiz && DSA.quiz.lastAttempt ? DSA.quiz.lastAttempt(m.id) : null;
    return html`<p>${U.plural(n, "question")} covering every lesson: single and multiple answers, short typed answers, ordering and matching. Each option comes with its explanation.</p>
      ${t ? html`<p class="small">Last attempt: <b>${t.last.score} of ${t.last.total}</b> on ${U.fmtDate(t.last.at.slice(0, 10), { noWeekday: true })}${t.n > 1 ? ` · best ${t.best.score} of ${t.best.total}` : ""}.</p>` : ""}
      <p class="btn-row"><a class="btn btn-primary" href="#/quiz/${m.id}" data-testid="module-quiz-link">${ui.icon("help")}<span>${t ? "Take the quiz again" : "Take the quiz"}</span></a></p>`;
  }

  function renderModule(root, mid, ctx) {
    const m = DSA.course.module(mid);
    if (!m) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Learn", href: "#/learn" }, { label: "Not found" }], title: "Module not found", lead: html`There is no module <code>${mid}</code>.` })}${ui.empty({ icon: "learn", level: 2, title: "Pick a module", actions: html`<a class="btn btn-primary" href="#/learn">All modules</a>` })}`);
      return;
    }
    const mc = DSA.course.moduleContent(mid) || {};
    const ph = DSA.course.phase(m.phase);
    const pr = L.moduleProgress(mid);
    const next = (m.lessons || []).find(l => !L.lessonFinished(l.id));
    const items = [];
    const secs = [];
    const add = (id, label, body, toc) => { items.push({ id, label: toc || label }); secs.push(L.sec(id, label, body, { cls: id === "cheat" || id === "summary" ? "" : "rev-hide" })); };
    if (mc.intro) add("intro", "Introduction", L.prose(mc.intro));
    add("objectives", "By the end of this module you can", (mc.objectives || []).length ? html`<ul class="ln-objectives">${mc.objectives.map(o => html`<li>${ui.icon("check")}<span>${L.rich(o)}</span></li>`)}</ul>` : html`<p class="muted">The objectives are not in this build yet.</p>`, "Objectives");
    add("lessons", "Lessons", lessonsHTML(m));
    add("practice", "Practice sessions", practiceHTML(m), "Practice");
    add("lab", mc.lab && mc.lab.title ? "Lab: " + mc.lab.title : "Lab", labHTML(m, mc.lab), "Lab");
    add("quiz", "Module quiz", quizHTML(m, mc), "Quiz");
    add("summary", "Summary", L.prose(mc.summary, "prose-wide") || html`<p class="muted">The summary is not in this build yet.</p>`);
    add("cheat", "Cheat sheet", mc.cheatsheet ? html`<div class="prose prose-wide ln-cheat" data-testid="module-cheatsheet">${raw(mc.cheatsheet)}</div><p class="btn-row"><a class="btn btn-secondary btn-sm" href="#/reference/${mid}">${ui.icon("print")}<span>Printable cheat sheet</span></a></p>` : html`<p class="muted">The cheat sheet is not in this build yet.</p>`);
    add("refs", "References", (mc.references || []).length ? html`<ul class="ln-refs">${mc.references.map(r => html`<li><a href="${r.url}">${r.title}</a></li>`)}</ul>` : html`<p class="muted">No references listed yet.</p>`);

    const placement = L.placementOffered(m) && !L.placementPassed(mid) ? html`<a class="btn btn-secondary" href="${L.placementHref(mid)}" data-testid="module-placement">${ui.icon("timer")}I already know this: test me</a>` : "";
    root.innerHTML = String(html`<div class="ln-module" data-testid="module-page" data-module="${mid}">
      ${ui.pageHead({ crumbs: [{ label: "Learn", href: "#/learn" }, { label: `Phase ${m.phase}${ph ? " · " + ph.title : ""}`, href: "#/learn" }, { label: `M${m.num}` }], eyebrow: `Module ${m.num} · Phase ${m.phase}`, title: m.title, lead: m.brief,
        actions: html`${next ? html`<a class="btn btn-primary" href="${DSA.course.link(next.id)}">${ui.icon("play")}${L.lessonStatus(next.id).key === "new" ? "Start" : "Continue"}: Lesson ${next.num}</a>` : ""}${(mc.quiz || []).length ? html`<a class="btn btn-secondary" href="#/quiz/${mid}">${ui.icon("help")}Quiz</a>` : ""}${placement}` })}
      <div class="ln-mod-meta cluster">${L.labelBadge(m.label)}${L.placementPassed(mid) ? ui.badge("Tested out", "info", { icon: "star" }) : ""}<span class="small muted">${pr.lessonsDone} of ${U.plural(pr.lessons, "lesson")} complete · ${pr.sessionsDone} of ${U.plural(pr.sessions, "session")} done</span></div>
      ${ui.progressBar(pr.pct, { label: `Module ${m.num} lessons complete`, valueText: `${pr.lessonsDone} of ${pr.lessons} lessons` })}
      ${secs}
    </div>`);
    const signal = ctx.signal;
    DSA.shell.setToc(items);
    bindLab(root, m, mc.lab, signal);
    if (mc.lab && mc.lab.reflection) L.bindNotes(root, mid, signal, "lab-notes");
    L.focusPart(ctx.params.at, signal);
    ctx.title(`M${m.num} ${m.title}`);
  }

  /** Harness and starter-file downloads, built with the same functions as the problem page. */
  function bindLab(root, m, lab, signal) {
    if (!lab) return;
    const p = lab.problem ? DSA.course.problem(lab.problem) : null;
    const K = DSA.problemPage;
    let code = p && p.harness ? (K && K.stub ? K.stub(p) : p.harness.stub) : null;
    if (p && p.kind === "core" && p.ready && DSA.drafts) {
      DSA.drafts.get(p.id).then(v => {
        if (signal.aborted || !v) return;
        const text = typeof v === "string" ? v : v && typeof v.code === "string" ? v.code : null;
        if (!text) return;
        code = text;
        const from = root.querySelector("[data-lab-from]");
        if (from) from.textContent = `from your saved draft${v.at ? ` (${U.fmtDateTime(v.at)})` : ""}`;
      }).catch(() => {});
    }
    U.on(root, "click", "[data-act^=lab-]", (e, b) => {
      const act = b.dataset.act;
      try {
        if (act === "lab-file" || act === "lab-zip") {
          const files = (lab.files || []).filter(f => L.fileText(f) != null);
          if (act === "lab-file") { const f = files[+b.dataset.i]; if (f) L.download(L.baseName(f), L.fileText(f)); return; }
          const entries = files.map(f => ({ name: f.replace(/^labs\/[^/]+\//, ""), content: L.fileText(f) }));
          U.download(`${m.id}-lab.zip`, window.HarnessCore.zip(entries, `${m.id}-lab`), "application/zip");
          ui.toast(`Downloaded ${m.id}-lab.zip.`, "ok", { timeout: 3000 });
          return;
        }
        if (!p || !K || !K.harness) return;
        const H = K.harness();
        if (act === "lab-method") { const f = H.methodHarness(p, code); L.download(f.name, f.content); }
        else if (act === "lab-stress") { const f = H.stressHarness(p, code); if (f) L.download(f.name, f.content); }
        else if (act === "lab-judge") { U.download(p.id + ".zip", window.HarnessCore.zip(H.judgePackage(p, code), p.id), "application/zip"); ui.toast(`Downloaded ${p.id}.zip.`, "ok", { timeout: 3000 }); }
      } catch (err) {
        console.error("DSA: the lab download could not be built", err);
        ui.toast("The download could not be built: " + err.message, "bad");
      }
    }, { signal });
  }

  // ------------------------------------------------------------ routing
  function render(root, args, ctx) {
    if (!args[0]) return renderIndex(root, ctx);
    if (args[1]) return L.renderLesson(root, args, ctx);
    return renderModule(root, args[0], ctx);
  }
  DSA.router.register("learn", render, {
    nav: "learn",
    title: args => {
      if (args[1]) { const l = DSA.course.lesson(String(args[1]).split("#")[0]); return l ? `${l.num} ${l.title}` : "Lesson"; }
      if (args[0]) { const m = DSA.course.module(args[0]); return m ? `M${m.num} ${m.title}` : "Module"; }
      return "Learn";
    }
  });
})();
