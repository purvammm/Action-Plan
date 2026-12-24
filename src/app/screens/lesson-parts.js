/* lesson-parts.js · the parts of the lesson page (brief B4 and A6), each a function from the
 * lesson to markup, plus their behaviour. lesson.js puts them in order:
 *   B4: simple, analogy, how (with diagrams), example (tabs, real output), mistakes, production,
 *       deeper, interview (spoken-answer timer, follow-ups), recall, references
 *   A6: cues, idea and invariant, correctness, cost, template (copy, download), completion
 *       (Parsons or blanks, widget 15), ladder (with problem statuses), bugs (verified wrong
 *       versions with their separating tests), what-if, contrast
 *   revision mode: key tables pulled out of the authored HTML, and the module cheat sheet.
 * Every part renders nothing (or a short note) when its field is absent. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});
  const P = (L.parts = L.parts || {});

  // ------------------------------------------------------------ B4 parts
  P.simple = c => L.prose(c.simple);
  P.analogy = c => {
    const a = c.analogy || {};
    return html`${L.prose(a.text)}${a.limit ? ui.callout("watch", raw(a.limit), { title: "Where the analogy stops working" }) : ""}`;
  };
  function diagramHTML(dg, i) {
    const id = "dg-" + U.slug(dg.id || String(i + 1));
    let svg = String(dg.svg || "").trim();
    if (/^<svg\b/i.test(svg)) {
      const extra = [];
      if (!/\srole=/.test(svg.slice(0, 400))) extra.push('role="img"');
      if (!/\saria-label/.test(svg.slice(0, 400))) extra.push(`aria-labelledby="${id}-t" aria-describedby="${id}-d"`);
      extra.push('focusable="false"');
      svg = svg.replace(/^<svg\b/i, "<svg " + extra.join(" "));
    } else svg = "";
    return html`<figure class="diagram ln-diagram" id="${id}">
      <p class="diagram-title" id="${id}-t">${dg.title || "Diagram " + (i + 1)}</p>
      ${svg ? raw(svg) : html`<p class="muted">This diagram could not be drawn.</p>`}
      ${dg.alt ? html`<details class="disclosure ln-dg-desc"><summary>${ui.icon("chevron")}Text description</summary><p class="mb-0" id="${id}-d">${dg.alt}</p></details>` : ""}
    </figure>`;
  }
  P.how = c => html`${L.prose(c.how)}${(c.diagrams || []).map(diagramHTML)}`;

  P.example = (c, lesson) => {
    const ex = c.example;
    if (!ex || !(ex.tabs || []).length) return html`<p class="muted">This lesson has no worked example yet.</p>`;
    const tabs = ex.tabs.map((t, i) => {
      const code = L.fileText(t.file) || t.code || null;
      const name = t.file ? L.baseName(t.file) : t.label || "Example.java";
      const real = L.ranOk(t.file, t);
      const run = L.run(t.file);
      const output = String(real ? run.output : t.output || "");
      const outLines = output.replace(/\n+$/, "").split("\n").map(l => ({ out: l }));
      const cmd = `java --source 21 ${name}${t.stdin ? " < input.txt" : ""}`;
      const label = real
        ? html`<p class="ln-run is-real" data-testid="example-real">${ui.icon("terminal")}<span><b>Output from a real run (Java 21)</b>${run.ms ? html` <span class="muted">· ${run.ms} ms</span>` : ""}</span></p>`
        : html`<p class="ln-run is-illustrative" data-testid="example-illustrative">${ui.icon("info")}<span><b>Illustrative (not run)</b>${t.illustrative ? "" : " · this build has no recorded run of it"}</span></p>`;
      const body = html`${code ? ui.codeBlock(code, "java", { title: name }) : html`<p class="muted">The file <code>${t.file || name}</code> is not in this build.</p>`}
        ${code ? html`<p class="btn-row ln-ex-tools"><button type="button" class="btn btn-ghost btn-sm" data-act="dl-file" data-name="${name}" data-file="${t.file || ""}" data-i="${i}">${ui.icon("download")}<span>Download ${name}</span></button></p>` : ""}
        ${t.stdin ? html`<p class="label mb-2">Standard input</p>${ui.codeBlock(t.stdin, "text", { title: "input.txt" })}` : ""}
        ${label}${output ? ui.terminal([{ cmd }].concat(outLines), { title: "Terminal" }) : ""}`;
      return { id: "ex-" + (i + 1), label: t.label || name, html: body };
    });
    return html`${ex.title ? html`<h3 class="ln-h3">${ex.title}</h3>` : ""}${tabs.length > 1 ? ui.tabs({ id: "ln-ex-tabs", label: "Versions of the worked example", tabs }) : raw(String(tabs[0].html))}${L.prose(ex.note, "mt-3")}`;
  };

  P.mistakes = c => {
    const list = [].concat(c.mistakes || []).filter(x => x && (x.mistake || x.fix));
    if (!list.length) return html`<p class="muted">No common mistakes are listed for this lesson yet.</p>`;
    return html`<ul class="ln-mistakes">${list.map((x, i) => html`<li class="ln-mistake" data-testid="mistake-${i}"><div class="ln-mk"><p class="ln-mk-label">${ui.icon("x-circle")}<span>Mistake</span></p>${L.prose(x.mistake)}</div><div class="ln-fix"><p class="ln-mk-label">${ui.icon("check-circle")}<span>Fix</span></p>${L.prose(x.fix)}</div></li>`)}</ul>`;
  };
  P.production = c => (c.production ? ui.callout("production", raw(c.production)) : html`<p class="muted">Not written yet.</p>`);
  P.deeper = c => (c.deeper ? html`<details class="disclosure ln-deeper" data-testid="deeper"><summary>${ui.icon("chevron")}Show the details for follow-up questions</summary>${L.prose(c.deeper)}</details>` : html`<p class="muted">Nothing extra for this lesson.</p>`);

  P.interview = (c, lesson) => {
    const iv = c.interview || {};
    const pattern = !!c.isPattern;
    const fu = iv.followups || [];
    return html`${iv.answer ? html`<div class="ln-iv-answer">${ui.callout("interview", raw(iv.answer), { title: pattern ? "A 60–90 second answer" : "A 30–45 second answer" })}</div>` : html`<p class="muted">The model answer is not written yet.</p>`}
      ${L.sayHTML(pattern ? 60 : 30, pattern ? 90 : 45, "say")}
      ${fu.length ? html`<h3 class="ln-h3">Likely follow-up questions</h3><p class="small muted">Answer each aloud first, then reveal.</p>${fu.map((f, i) => html`<details class="disclosure ln-follow" data-testid="followup-${i}"><summary>${ui.icon("chevron")}${L.rich(f.q)}</summary><div class="ln-follow-a">${L.rich(f.a)}</div></details>`)}` : ""}`;
  };

  /** How many of a lesson's cards are in the deck, and the next due date. */
  L.cardsStatus = function (lid) {
    const ids = DSA.sched.lessonCardIds(lid);
    const deck = DSA.store.data.cards || {};
    const inDeck = ids.filter(id => deck[id]);
    const due = inDeck.map(id => deck[id].due).filter(Boolean).sort()[0] || null;
    return { ids, inDeck: inDeck.length, due };
  };
  P.cardsStatusHTML = lid => {
    const s = L.cardsStatus(lid);
    if (!s.ids.length) return "";
    if (!s.inDeck) return html`${ui.icon("info")}<span>${s.ids.length === 1 ? "This card joins" : `These ${s.ids.length} cards join`} your review deck when you mark the lesson complete.</span>`;
    return html`${ui.icon("check-circle")}<span>${s.inDeck === s.ids.length ? (s.ids.length === 1 ? "The card is" : `All ${s.ids.length} cards are`) : `${s.inDeck} of ${s.ids.length} cards are`} in your review deck${s.due ? `; the next is due ${U.relDay(s.due)} (${U.fmtShort(s.due)})` : ""}. <a href="#/review">Review</a></span>`;
  };
  P.recall = (c, lesson) => {
    const rc = c.recall || {};
    const cards = rc.cards || [];
    return html`${rc.line ? html`<p class="ln-recall-line" data-testid="recall-line">${ui.icon("bolt")}<span>${rc.line}</span></p>` : ""}
      ${cards.length ? html`<ol class="ln-cards" data-testid="recall-cards">${cards.map(cd => html`<li><details class="ln-card"><summary><span class="ln-card-q">${cd.front}</span><span class="ln-card-show">Answer</span></summary><p class="ln-card-a">${cd.back}</p></details></li>`)}</ol>
        <p class="ln-cards-status" data-cards-status>${P.cardsStatusHTML(lesson.id)}</p>` : html`<p class="muted">No recall cards for this lesson yet.</p>`}`;
  };
  P.refs = c => {
    const list = c.references || [];
    if (!list.length) return html`<p class="muted">No references listed yet.</p>`;
    return html`<ul class="ln-refs">${list.map(r => html`<li><a href="${r.url}">${r.title}</a></li>`)}</ul>`;
  };

  // ------------------------------------------------------------ A6 parts
  P.cues = c => {
    const cu = c.cues || {};
    const col = (title, iconName, raw0, cls) => { const items = [].concat(raw0 || []).filter(Boolean); return html`<div class="ln-cue-col ${cls}"><p class="ln-cue-title">${ui.icon(iconName)}<span>${title}</span></p>${items.length ? html`<ul class="ln-cue-list">${items.map(x => html`<li>${L.rich(x)}</li>`)}</ul>` : html`<p class="muted small mb-0">None listed.</p>`}</div>`; };
    return html`<div class="ln-cues" data-testid="cues">${col("Cues: use it when the statement says", "check-circle", cu.when, "is-when")}${col("Anti-cues: look elsewhere", "x-circle", cu.not, "is-not")}</div>`;
  };
  P.idea = c => html`${c.idea ? html`<p class="ln-idea"><span class="ln-idea-label">The idea</span><span class="ln-idea-text">${L.rich(c.idea)}</span></p>` : ""}
    ${c.invariant ? html`<p class="ln-idea-label mb-2">The invariant, as the comment above the loop</p>${ui.codeBlock(c.invariant, "java", { title: "Invariant", lines: false })}` : ""}`;
  P.correct = c => L.prose(c.correctness) || html`<p class="muted">Not written yet.</p>`;
  P.cost = c => L.prose(c.cost) || html`<p class="muted">Not written yet.</p>`;
  P.template = (c, lesson) => {
    const t = c.template || {};
    const code = L.fileText(t.file);
    const name = L.baseName(t.file) || "Template.java";
    return html`${code ? html`${ui.codeBlock(code, "java", { title: name })}
        <p class="btn-row ln-tpl-tools"><button type="button" class="btn btn-secondary btn-sm" data-act="dl-template" data-testid="template-download">${ui.icon("download")}<span>Download ${name}</span></button><a class="btn btn-ghost btn-sm" href="#/reference/${lesson.id}">${ui.icon("print")}<span>Printable template page</span></a></p>
        ${L.ranOk(t.file) || (L.run(t.file) && L.run(t.file).ok) ? html`<p class="ln-run is-real small">${ui.icon("check-circle")}<span>Compiles with <code>javac --release 21</code> (checked by the build).</span></p>` : ""}`
      : html`<p class="muted">The template file ${t.file ? html`<code>${t.file}</code>` : ""} is not in this build.</p>`}
      ${t.varies ? html`<h3 class="ln-h3">What varies between problems</h3>${L.prose(t.varies)}` : ""}`;
  };
  P.completion = (c, lesson) => {
    const cp = c.completion;
    const st = L.lessonState(lesson.id).completion || {};
    const status = st.done ? html`<p class="ln-cp-status" data-cp-status>${ui.icon("check-circle")}<span>Solved${st.at ? ` on ${U.fmtShort(st.at)}` : ""}${st.tries ? ` · ${U.plural(st.tries, "check")} in all` : ""}. You can do it again.</span></p>` : html`<p class="ln-cp-status" data-cp-status hidden></p>`;
    if (!cp || !["parsons", "blanks"].includes(cp.type)) return html`<p class="muted">This lesson has no completion task yet.</p>`;
    if (!DSA.widgets || !DSA.widgets.parsons) return ui.callout("warn", html`<p class="mb-0">The Parsons player is not in this build.</p>`, { title: "Not available" });
    return html`<p class="ln-intro">${cp.type === "parsons" ? "Build the template from its lines. Distractor lines carry the bugs learners really make." : "Fill each blank. The wrong choices are the bugs learners really make."}</p>${status}<div class="ln-cp-mount" data-completion-mount></div>`;
  };
  const RUNGS = [["warmup", "Warm-up", "Short and direct: the pattern in its plainest form."], ["core", "Core", "The problems interviewers ask most often with this pattern."], ["stretch", "Stretch", "A twist on the pattern: a different key, a second dimension, a harder bound."], ["disguised", "Disguised", "The statement hides the pattern. Read it cold and find the cue yourself."]];
  P.ladder = (c, lesson) => {
    const ld = {};
    for (const [k, v] of Object.entries(c.ladder || {})) ld[k] = [].concat(v || []).filter(Boolean);
    const first = lesson.first;
    const firstBox = first ? html`<p class="ln-first">${ui.icon("play")}<span>The lesson's first problem, ${L.firstMode(lesson.module) === "warmup" ? "as an unguided warm-up (15-minute cap, one hint at 10 minutes)" : "guided, with a worked start"}: <a href="#/problem/${first}/${L.firstMode(lesson.module)}/${lesson.id}">${DSA.course.label(first)}</a></span></p>` : "";
    const rungs = RUNGS.filter(([k]) => (ld[k] || []).length).map(([k, label, note]) => html`<div class="ln-rung" data-rung="${k}"><h3 class="ln-h3">${label}</h3><p class="small muted">${note}</p><ul class="ln-probs">${ld[k].map(pid => L.problemRow(pid))}</ul></div>`);
    const deeper = (ld.deeper || []).length ? html`<div class="ln-rung" data-rung="deeper"><h3 class="ln-h3">Deeper practice</h3><ul class="ln-refs">${ld.deeper.map(x => html`<li><a href="${x.url}">${x.title}</a></li>`)}</ul></div>` : "";
    if (!rungs.length && !deeper) return html`${firstBox}<p class="muted">The problem ladder is not written yet.</p>`;
    return html`${firstBox}<div class="ln-ladder" data-testid="ladder">${rungs}${deeper}</div>`;
  };

  function bugHTML(ref, n) {
    const [pid, wid] = String(ref || "").split("#");
    const p = DSA.C.problems && DSA.C.problems[pid];
    const w = p && (p.wrong || []).find(x => x.id === wid);
    if (!p || !w) return html`<article class="ln-bug" data-testid="bug-${n}"><h3 class="ln-h3">Bug ${n + 1}</h3><p class="muted">The wrong version <code>${ref}</code> is not in this build.</p></article>`;
    const K = DSA.problemPage || {};
    const st = K.separatingTest ? K.separatingTest(p, w) : null;
    const out = s => (K.fmtOutput ? K.fmtOutput(s) : String(s));
    const isPerf = st && st.kind === "perf";
    const input = !st ? "" : isPerf ? html`${st.label}: ${st.input} (limit ${U.fmtNum(st.limitMs)} ms, generated inside the harness)` : st.raw ? html`<pre class="ln-io">${st.input}</pre>` : html`<code>${st.input}</code>`;
    const refOut = isPerf ? "passes within the time limit" : w.referenceOutput != null && w.referenceOutput !== "" ? html`<code>${out(w.referenceOutput)}</code>` : st && st.expected != null ? html`<code>${st.expected}</code>` : "passes";
    const bugOut = w.buggyOutput != null && w.buggyOutput !== "" ? html`<code class="bad-text">${out(w.buggyOutput)}</code>` : "fails this test";
    return html`<article class="ln-bug" data-testid="bug-${n}" aria-labelledby="bug-${n}-h">
      <h3 class="ln-h3" id="bug-${n}-h">Bug ${n + 1}: ${w.label}</h3>
      <p class="cluster ln-bug-tags">${ui.badge(L.defectLabel(w.defect), "warn", { icon: "bug" })}<a class="small" href="#/problem/${pid}">${p.source} · ${p.title}</a></p>
      ${p.code && w.code ? L.diffHTML(p.code, w.code, `Bug ${n + 1}`) : ""}
      ${st ? html`<dl class="meta-list ln-sep"><dt>Separating test</dt><dd>${input}</dd></dl>` : ""}
      <details class="disclosure ln-bug-more"><summary>${ui.icon("chevron")}Predict what this version ${isPerf ? "does on the test" : "returns"}, then show both outputs</summary>
        <dl class="meta-list ln-sep"><dt>Reference</dt><dd>${refOut}</dd><dt>This version</dt><dd>${bugOut}</dd></dl>
        ${L.prose(w.why)}
        ${w.verified ? html`<p class="ln-verified">${ui.icon("check-circle")}<span><b>Verified by running both versions</b> with Java 21: the reference passes this test and this version fails it${w.fullSuite ? html` (on the whole suite this version passes ${w.fullSuite.replace("/", " of ")})` : ""}.</span></p>` : html`<p class="ln-unverified">${ui.icon("alert")}<span>Not verified by a Java run yet.</span></p>`}
      </details>
    </article>`;
  }
  P.bugs = c => {
    const list = [].concat(c.bugs || []).map(b => (typeof b === "string" ? { ref: b } : b)).filter(b => b && b.ref);
    if (!list.length) return html`<p class="muted">No bugs are listed for this lesson yet.</p>`;
    return html`<p class="ln-intro">Each bug is a real wrong version of a problem in this course, with the smallest input that separates it from the reference.</p><div class="ln-bugs">${list.map((b, i) => bugHTML(b.ref, i))}</div>`;
  };
  P.whatIf = c => {
    const list = [].concat(c.whatIf || []).filter(x => x && x.q);
    if (!list.length) return html`<p class="muted">No what-if questions yet.</p>`;
    return html`<p class="small muted">Change one constraint and decide what breaks before you reveal.</p>${list.map((x, i) => html`<details class="disclosure ln-whatif" data-testid="whatif-${i}"><summary>${ui.icon("chevron")}${L.rich(x.q)}</summary><div class="ln-follow-a">${L.rich(x.a)}</div></details>`)}`;
  };
  P.contrast = c => {
    const ct = c.contrast;
    if (!ct) return html`<p class="muted">No look-alike is listed yet.</p>`;
    const name = ct.pattern ? DSA.course.patternName(ct.pattern) : null;
    return html`${name ? html`<p class="ln-contrast-name">${ui.icon("eye")}<span>Often confused with <a href="#/atlas/${ct.pattern}">${name}</a></span></p>` : ""}${L.prose(ct.text)}`;
  };

  // ------------------------------------------------------------ revision mode: key tables and the cheat sheet
  L.keyTables = function (c) {
    const sources = [c.how, c.correctness, c.cost, c.production, c.deeper, c.contrast && c.contrast.text, c.template && c.template.varies, c.example && c.example.note];
    const out = [];
    for (const s of sources) for (const m of String(s || "").match(/<table[\s\S]*?<\/table>/gi) || []) out.push(m);
    return out;
  };

  // ------------------------------------------------------------ behaviour
  P.bind = function (root, lesson, signal) {
    const c = lesson.content, lid = lesson.id;
    const cleanups = [L.bindSay(root, signal)];
    U.on(root, "click", "[data-act=dl-template]", () => { const t = c.template || {}; const code = L.fileText(t.file); if (code) L.download(L.baseName(t.file), code); }, { signal });
    U.on(root, "click", "[data-act=dl-file]", (e, b) => {
      const tab = ((c.example && c.example.tabs) || [])[+b.dataset.i] || {};
      const code = L.fileText(tab.file) || tab.code;
      if (code) L.download(b.dataset.name, code);
    }, { signal });
    const mount = root.querySelector("[data-completion-mount]");
    if (mount && DSA.widgets && DSA.widgets.parsons) {
      const statusEl = root.querySelector("[data-cp-status]");
      const h = DSA.widgets.parsons.mount(mount, {
        task: c.completion, id: "cp-" + lid, seed: lid + ":completion", headingLevel: 3,
        onEvent(e) {
          if (e.type === "check") L.updateLesson(lid, r => { r.completion = Object.assign({ done: false, tries: 0 }, r.completion); r.completion.tries = (r.completion.tries | 0) + 1; }, "completion");
          else if (e.type === "solved") {
            L.updateLesson(lid, r => { r.completion = Object.assign({}, r.completion, { done: true, at: U.todayISO() }); }, "completion");
            if (statusEl) { const st = L.lessonState(lid).completion || {}; statusEl.hidden = false; statusEl.innerHTML = String(html`${ui.icon("check-circle")}<span>Solved on ${U.fmtShort(st.at)} · ${U.plural(st.tries | 0, "check")} in all.</span>`); }
            ui.announce("Correct. The completion task is solved.");
          } else if (e.type === "reveal") L.updateLesson(lid, r => { r.completion = Object.assign({ done: false, tries: 0 }, r.completion, { revealed: true }); }, "completion");
        }
      });
      ui.enhance(mount);
      cleanups.push(() => h.destroy());
    }
    return () => { for (const f of cleanups) { try { if (typeof f === "function") f(); } catch (e) { console.error(e); } } };
  };
})();
