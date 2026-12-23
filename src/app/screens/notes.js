/* notes.js · #/notes: every note in one searchable list with links back to where it was
 * written, and the Markdown export. DSA.notes.collect() gathers notes from state.notes
 * (lessons, problems, modules, sessions), state.problems[pid].notes, state.projects[id].notes
 * and the end-of-day notes in state.daily; toMarkdown() and download() export them. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const KINDS = { lesson: "Lesson", module: "Module", session: "Session", problem: "Problem", project: "Project", day: "Day", other: "Note" };
  const ORDER = ["lesson", "module", "session", "problem", "project", "day", "other"];

  function describe(key) {
    const C = DSA.course;
    if (/^m\d\d$/.test(key)) { const m = C.module(key); return { kind: "module", title: m ? `M${m.num} ${m.title}` : key, href: C.link(key), sort: key }; }
    if (/^m\d\d-l\d+$/.test(key)) { const l = C.lesson(key); return { kind: "lesson", title: l ? `${l.num} ${l.title}` : key, href: C.link(key), sort: key }; }
    if (C.sessionKind(key)) { const s = C.session(key); return { kind: "session", title: s ? s.title : key, href: C.link(key), sort: key }; }
    const p = C.problem(key);
    if (p || C.isProblemId(key)) return { kind: "problem", title: p ? [p.source, p.title].filter(Boolean).join(" · ") : key, href: C.link(key), sort: key };
    return { kind: "other", title: key, href: null, sort: key };
  }

  /** All notes: [{ key, kind, title, href, text, sort }] in a stable order. */
  function collect() {
    const d = DSA.store.data;
    const out = [];
    const seen = new Set();
    const push = (key, text, info) => {
      if (typeof text !== "string" || !text.trim()) return;
      const sig = key + "\u0000" + text.trim();
      if (seen.has(sig)) return;
      seen.add(sig);
      out.push(Object.assign({ key, text: text.trim() }, info || describe(key)));
    };
    for (const [key, text] of Object.entries(d.notes || {})) push(key, text);
    for (const [pid, rec] of Object.entries(d.problems || {})) if (rec && rec.notes) push(pid, rec.notes);
    const projects = Array.isArray(DSA.C && DSA.C.projects) ? DSA.C.projects : [];
    for (const [id, rec] of Object.entries(d.projects || {})) {
      if (!rec || !rec.notes) continue;
      const p = projects.find(x => x && x.id === id);
      push("project:" + id, rec.notes, { kind: "project", title: p && p.title ? p.title : id, href: "#/projects/" + encodeURIComponent(id), sort: id });
    }
    for (const [day, rec] of Object.entries(d.daily || {})) {
      if (rec && rec.note) push("day:" + day, rec.note, { kind: "day", title: U.fmtDate(day, { long: true }), href: null, sort: day });
    }
    out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.kind === "day" ? b.sort.localeCompare(a.sort) : a.sort.localeCompare(b.sort)));
    return out;
  }

  /** The notes as one Markdown document, grouped by kind. */
  function toMarkdown(list) {
    const notes = list || collect();
    const name = DSA.store.data.profile.name;
    const lines = [`# Notes · DSA Mastery in Java`, "", `${name ? name + " · " : ""}exported ${U.fmtDate(U.todayISO(), { long: true })}`, ""];
    const groups = U.groupBy(notes, n => n.kind);
    const heading = { lesson: "Lessons", module: "Modules", session: "Sessions", problem: "Problems", project: "Projects", day: "End-of-day notes", other: "Other notes" };
    for (const kind of ORDER) {
      if (!groups[kind]) continue;
      lines.push(`## ${heading[kind]}`, "");
      for (const n of groups[kind]) {
        lines.push(`### ${n.title}`, "");
        lines.push(n.text.replace(/\r\n?/g, "\n"), "");
      }
    }
    if (!notes.length) lines.push("_No notes yet._", "");
    return lines.join("\n");
  }
  /** Downloads the Markdown file; returns the number of notes. */
  function download() {
    const list = collect();
    U.download(`dsa-mastery-notes-${U.todayISO()}.md`, toMarkdown(list), "text/markdown;charset=utf-8");
    return list.length;
  }
  DSA.notes = { collect, toMarkdown, download };

  // ------------------------------------------------------------ the screen
  const norm = s => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function mark(text, tokens) {
    if (!tokens.length) return esc(text);
    const re = new RegExp("(" + tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    let out = "", last = 0, m;
    while ((m = re.exec(text))) { if (!m[0]) { re.lastIndex++; continue; } out += esc(text.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>"; last = m.index + m[0].length; }
    return out + esc(text.slice(last));
  }

  function screen(root, args, ctx) {
    const all = collect();
    root.innerHTML = String(html`${ui.pageHead({ title: "Notes", lead: "Every note you have written, in one place. To change a note, open the page it belongs to.", actions: html`<button type="button" class="btn btn-secondary" data-act="md"${all.length ? "" : raw(" disabled")}>${ui.icon("download")}Export as Markdown</button>` })}
      ${all.length ? html`<div class="notes-tools"><div class="field grow"><label class="label" for="notes-q">Search notes</label><input class="input" type="search" id="notes-q" value="${ctx.params.q || ""}" placeholder="Words from a title or a note" autocomplete="off" data-testid="notes-search"></div>
        <div class="chips notes-kinds" role="group" aria-label="Show">${ORDER.filter(k => all.some(n => n.kind === k)).map(k => ui.chip(KINDS[k] + "s", { pressed: true, value: k }))}</div></div>
        <p class="muted small" id="notes-count" aria-live="polite"></p>
        <ul class="list-plain notes-list" id="notes-list" role="list"></ul>`
        : ui.empty({ icon: "notes", level: 2, title: "No notes yet", msg: "Notes you write on lessons, problems and projects, and your end-of-day notes, appear here.", actions: html`<a class="btn btn-secondary" href="#/today">Go to Today</a>` })}`);
    if (!all.length) return;
    const input = root.querySelector("#notes-q"), list = root.querySelector("#notes-list"), count = root.querySelector("#notes-count");
    const hidden = new Set();
    function paint() {
      const tokens = norm(input.value).trim().split(/\s+/).filter(Boolean);
      const shown = all.filter(n => !hidden.has(n.kind) && tokens.every(t => norm(n.title + " " + n.text).includes(t)));
      count.textContent = shown.length === all.length ? U.plural(all.length, "note") : `${shown.length} of ${U.plural(all.length, "note")}`;
      list.innerHTML = shown.length ? shown.map(n => `<li class="card note-card"><div class="note-head">${String(ui.badge(KINDS[n.kind], n.kind === "problem" ? "info" : n.kind === "lesson" ? "accent" : "neutral"))}<h2 class="note-title">${n.href ? `<a href="${esc(n.href)}">${mark(n.title, tokens)}</a>` : mark(n.title, tokens)}</h2></div><p class="note-text">${mark(n.text, tokens)}</p></li>`).join("")
        : `<li>${String(ui.empty({ icon: "search", level: 2, title: "No matching notes", msg: "Try other words or show every kind of note." }))}</li>`;
    }
    U.on(input, "input", U.debounce(paint, 80), { signal: ctx.signal });
    U.on(root, "click", ".notes-kinds [data-value]", (e, b) => {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      if (on) hidden.delete(b.dataset.value); else hidden.add(b.dataset.value);
      paint();
    }, { signal: ctx.signal });
    U.on(root, "click", '[data-act="md"]', () => { const n = download(); ui.toast(`Exported ${U.plural(n, "note")} as Markdown.`, "ok"); }, { signal: ctx.signal });
    paint();
  }

  DSA.router.register("notes", screen, { title: "Notes", nav: "notes" });
})();
