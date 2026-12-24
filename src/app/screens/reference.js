/* reference.js · the Reference screens.
 *   #/reference          the printable cheat sheets (COURSE.reference.cheatsheets), every module
 *                        cheat sheet, every lesson template as a printable page, and links to the
 *                        glossary, the Java toolbox and When stuck
 *   #/reference/<id>     one printable page: a cheat sheet id, a module id (its cheat sheet, as
 *                        search links it: #/reference/m05) or a lesson id (its template page:
 *                        the idea, the invariant, the cues, the template code and what varies)
 * COURSE.reference may also be a list of sheets or { sheets: [...] }, as search.js reads it. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});
  const R = (DSA.reference = DSA.reference || {});

  /** The printable cheat sheets: [{ id, title, module, html }]. */
  R.sheets = function () {
    const ref = DSA.C.reference;
    const list = Array.isArray(ref) ? ref : ref && Array.isArray(ref.cheatsheets) ? ref.cheatsheets : ref && Array.isArray(ref.sheets) ? ref.sheets : [];
    return list.filter(s => s && s.title).map(s => Object.assign({}, s, { id: s.id || U.slug(s.title) }));
  };
  /** Modules with a cheat sheet. */
  R.moduleSheets = () => DSA.course.modules().filter(m => { const mc = DSA.course.moduleContent(m.id); return mc && mc.cheatsheet; });
  /** Lessons with a template file: [{ lesson, module, file }] in course order. */
  R.templates = function () {
    const out = [];
    for (const m of DSA.course.modules()) for (const l of m.lessons || []) {
      const les = DSA.course.lesson(l.id);
      const t = les && les.content && les.content.template;
      if (t && t.file) out.push({ lesson: les, module: m, file: t.file });
    }
    return out;
  };
  R.resolve = function (id) {
    const sheet = R.sheets().find(s => s.id === id);
    if (sheet) return { kind: "sheet", id, sheet };
    if (/^m\d\d$/.test(id)) { const m = DSA.course.module(id); const mc = DSA.course.moduleContent(id); if (m && mc && mc.cheatsheet) return { kind: "module", id, module: m, html: mc.cheatsheet }; return m ? { kind: "module-missing", id, module: m } : null; }
    if (/^m\d\d-l\d+$/.test(id)) { const t = R.templates().find(x => x.lesson.id === id); if (t) return { kind: "template", id, t }; const l = DSA.course.lesson(id); return l ? { kind: "template-missing", id, lesson: l } : null; }
    return null;
  };

  const tierBadge = pid => { const p = pid && DSA.course.pattern(pid); return p && p.tier ? ui.badge("Tier " + p.tier, p.tier <= 2 ? "accent" : "neutral", { title: "Pattern tier: 1 is the most common in interviews" }) : ""; };

  function index(root, ctx) {
    const sheets = R.sheets(), mods = R.moduleSheets(), tpls = R.templates();
    const glossary = Array.isArray(DSA.C.glossary) ? DSA.C.glossary.length : 0;
    const byModule = U.groupBy(tpls, t => t.module.id);
    root.innerHTML = String(html`<div class="rf-index" data-testid="reference-index">
      ${ui.pageHead({ title: "Reference", lead: "Printable cheat sheets and templates, the glossary, the Java toolbox and the method for when you are stuck." })}
      <div class="grid grid-3 rf-links">
        ${ui.card({ level: 2, icon: "reference", title: "Glossary", href: "#/glossary", body: glossary ? `${U.plural(glossary, "term")}, each with the module where it is taught.` : "The terms of the course." })}
        ${ui.card({ level: 2, icon: "code", title: "Java toolbox", href: "#/toolbox", body: "Collections and their costs, the pitfalls, fast input and output, and the commands for running the harnesses." })}
        ${ui.card({ level: 2, icon: "help", title: "When stuck", href: "#/stuck", body: "The method on one page: the rules, the time ladder, the six questions, and the research behind them." })}
      </div>
      <section class="section" aria-labelledby="rf-sheets-h"><h2 id="rf-sheets-h">Cheat sheets</h2>
        ${sheets.length ? html`<ul class="list-rows rf-rows">${sheets.map(s => html`<li><a class="grow" href="#/reference/${encodeURIComponent(s.id)}">${s.title}</a>${s.module && DSA.course.module(s.module) ? html`<span class="small muted">M${DSA.course.module(s.module).num}</span>` : ""}${ui.icon("print")}</li>`)}</ul>`
          : ui.empty({ icon: "reference", title: "No cheat sheets in this build yet", msg: "Constraints to complexity, Java collections and their costs, the graph-algorithm decision table, the DP method card, the edge-case checklist, the interview protocol and the defect taxonomy appear here as they are written." })}
      </section>
      <section class="section" aria-labelledby="rf-mods-h"><h2 id="rf-mods-h">Module cheat sheets</h2>
        ${mods.length ? html`<ul class="list-rows rf-rows">${mods.map(m => html`<li><a class="grow" href="#/reference/${m.id}"><b>M${m.num}</b> ${m.title}</a>${ui.icon("print")}</li>`)}</ul>` : html`<p class="muted">No module cheat sheets in this build yet. Every module page ends with one.</p>`}
      </section>
      <section class="section" aria-labelledby="rf-tpl-h"><h2 id="rf-tpl-h">Templates</h2>
        <p class="muted">One printable page per pattern template: the idea, the invariant, the cues and the Java 21 code.</p>
        ${tpls.length ? Object.values(byModule).map(list => html`<h3 class="rf-h3">M${list[0].module.num} ${list[0].module.title}</h3><ul class="list-rows rf-rows">${list.map(t => html`<li><a class="grow" href="#/reference/${t.lesson.id}">Template: ${t.lesson.num} ${t.lesson.title}</a>${tierBadge(t.lesson.pattern)}${ui.icon("print")}</li>`)}</ul>`) : html`<p class="muted">No lesson templates in this build yet.</p>`}
      </section>
    </div>`);
    ctx.title("Reference");
  }

  function page(root, id, ctx) {
    const r = R.resolve(id);
    const crumbs = [{ label: "Reference", href: "#/reference" }];
    if (!r || r.kind === "module-missing" || r.kind === "template-missing") {
      const what = !r ? html`There is no cheat sheet <code>${id}</code>.` : r.kind === "module-missing" ? html`The cheat sheet for M${r.module.num} ${r.module.title} is not in this build yet.` : html`The template for Lesson ${r.lesson.num} ${r.lesson.title} is not in this build yet.`;
      root.innerHTML = String(html`${ui.pageHead({ crumbs: crumbs.concat({ label: "Not found" }), title: r ? "Not written yet" : "Cheat sheet not found", lead: what })}${ui.empty({ icon: "reference", level: 2, title: "Every printable page", actions: html`<a class="btn btn-primary" href="#/reference">Reference</a>${r && r.module ? html`<a class="btn btn-secondary" href="#/learn/${r.module.id}">The module</a>` : ""}${r && r.lesson ? html`<a class="btn btn-secondary" href="${DSA.course.link(r.lesson.id)}">The lesson</a>` : ""}` })}`);
      ctx.title("Reference");
      return;
    }
    let title, eyebrow, body, back;
    if (r.kind === "sheet") {
      const m = r.sheet.module && DSA.course.module(r.sheet.module);
      title = r.sheet.title; eyebrow = "Cheat sheet";
      body = html`<div class="prose prose-wide">${raw(r.sheet.html || r.sheet.body || "")}</div>`;
      back = m ? html`<a href="#/learn/${m.id}">Taught in M${m.num} ${m.title}</a>` : "";
    } else if (r.kind === "module") {
      title = `M${r.module.num} ${r.module.title}`; eyebrow = "Module cheat sheet";
      body = html`<div class="prose prose-wide">${raw(r.html)}</div>`;
      back = html`<a href="#/learn/${r.module.id}">The module page</a>`;
    } else {
      const l = r.t.lesson, c = l.content, code = L.fileText(r.t.file);
      title = `Template: ${l.title}`; eyebrow = `Lesson ${l.num} · ${DSA.course.patternName(l.pattern)}`;
      body = html`<div class="cluster rf-tpl-meta">${tierBadge(l.pattern)}${c.label ? L.labelBadge(c.label) : ""}</div>
        ${c.idea ? html`<p class="ln-idea"><span class="ln-idea-label">The idea</span><span class="ln-idea-text">${L.rich(c.idea)}</span></p>` : ""}
        ${c.invariant ? html`<p class="ln-idea-label mb-2">The invariant</p>${ui.codeBlock(c.invariant, "java", { title: "Invariant", lines: false, copy: false })}` : ""}
        ${c.cues ? html`<h2 class="rf-h2">When to use it</h2>${L.parts.cues(c)}` : ""}
        <h2 class="rf-h2">The template</h2>
        ${code ? html`${ui.codeBlock(code, "java", { title: L.baseName(r.t.file) })}<p class="btn-row no-print"><button type="button" class="btn btn-secondary btn-sm" data-act="dl-tpl">${ui.icon("download")}<span>Download ${L.baseName(r.t.file)}</span></button></p>` : html`<p class="muted">The template file is not in this build.</p>`}
        ${c.template && c.template.varies ? html`<h2 class="rf-h2">What varies between problems</h2>${L.prose(c.template.varies)}` : ""}
        ${c.recall && c.recall.line ? html`<p class="ln-recall-line">${ui.icon("bolt")}<span>${c.recall.line}</span></p>` : ""}`;
      back = html`<a href="${DSA.course.link(l.id)}">The lesson: ${l.num} ${l.title}</a>`;
    }
    root.innerHTML = String(html`<article class="rf-sheet-page" data-testid="sheet" data-sheet="${id}">
      ${ui.pageHead({ crumbs: crumbs.concat({ label: title }), eyebrow, title, actions: html`${L.printButton("Print this page", "print-sheet")}` })}
      <div class="rf-sheet">${body}</div>
      ${back ? html`<p class="rf-back no-print">${back}</p>` : ""}
      <p class="rf-foot print-only">DSA Mastery in Java · ${title}</p>
    </article>`);
    L.bindPrint(root, ctx.signal);
    if (r.kind === "template") U.on(root, "click", "[data-act=dl-tpl]", () => { const code = L.fileText(r.t.file); if (code) L.download(L.baseName(r.t.file), code); }, { signal: ctx.signal });
    ctx.title(title);
  }

  function render(root, args, ctx) {
    if (!args[0]) return index(root, ctx);
    return page(root, args[0], ctx);
  }
  DSA.router.register("reference", render, { nav: "reference", title: args => (args[0] ? "Cheat sheet" : "Reference") });
})();
