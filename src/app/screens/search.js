/* search.js · DSA.search: global search over modules, lessons, problems (core and originals),
 * extra problems, interview questions, glossary terms and cheat sheets. The index is built
 * from DSA.C the first time it is needed. Opens with / or Ctrl/⌘ + K (shell.js) and the
 * search buttons; ↑/↓ move through results, Enter opens one, Esc closes (ARIA combobox). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;

  const TYPES = {
    module: { label: "Module", icon: "learn", bonus: 2 },
    lesson: { label: "Lesson", icon: "learn", bonus: 3 },
    problem: { label: "Problem", icon: "problems", bonus: 3 },
    extra: { label: "Extra problem", icon: "practice", bonus: 1 },
    question: { label: "Interview question", icon: "interview", bonus: 0 },
    term: { label: "Glossary term", icon: "reference", bonus: 2 },
    sheet: { label: "Cheat sheet", icon: "reference", bonus: 1 }
  };
  const norm = s => String(s == null ? "" : s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\u2212\u2013\u2014]/g, "-");
  let index = null, indexC = null;

  function build() {
    const C = DSA.C || {};
    const items = [];
    const add = (type, id, title, sub, href, body) => items.push({ type, id, title, sub, href, t: norm(title), k: norm(id), s: norm(sub), b: norm(body || "") });
    const pname = list => (list || []).map(DSA.course.patternName).join(", ");
    for (const m of DSA.course.modules()) {
      add("module", m.id, `M${m.num} ${m.title}`, `Module ${m.num} · Phase ${m.phase}`, "#/learn/" + m.id, m.brief);
      for (const l of m.lessons || []) add("lesson", l.id, `${l.num} ${l.title}`, `Lesson · M${m.num} ${m.title}`, DSA.course.link(l.id), `${l.brief} ${DSA.course.patternName(l.pattern)}`);
      const mc = DSA.course.moduleContent(m.id);
      if (mc && mc.cheatsheet) add("sheet", m.id, `M${m.num} ${m.title}`, "Module cheat sheet", "#/reference/" + m.id, U.stripTags(mc.cheatsheet));
    }
    const pages = C.problems || {};
    for (const [pid, p] of Object.entries(pages)) {
      const alias = p.site === "leetcode" && p.num ? `lc${p.num} lc ${p.num} leetcode ${p.num}` : "";
      add("problem", pid, p.title || pid, [p.source, p.difficulty, pname(p.patterns)].filter(Boolean).join(" · "), "#/problem/" + pid, `${alias} ${U.stripTags(p.contract)}`);
    }
    for (const o of (C.outline && C.outline.originals) || []) {
      if (!pages[o.id]) add("problem", o.id, o.title, ["Rail Saathi original", o.difficulty, pname(o.patterns)].filter(Boolean).join(" · "), "#/problem/" + o.id, o.brief);
    }
    for (const x of Array.isArray(C.extras) ? C.extras : []) {
      const alias = x.site === "leetcode" && x.num ? `lc${x.num} lc ${x.num}` : "";
      add("extra", x.id, x.title || x.id, ["Extra", x.source, x.difficulty].filter(Boolean).join(" · "), "#/problem/" + x.id, `${alias} ${pname(x.patterns)}`);
    }
    for (const q of Array.isArray(C.questions) ? C.questions : []) {
      if (!q || !q.q) continue;
      add("question", q.id || "", U.stripTags(q.q).slice(0, 160), ["Interview question", q.category, q.difficulty].filter(Boolean).join(" · "), "#/interview/" + encodeURIComponent(q.id || ""), U.stripTags(q.answer));
    }
    for (const g of Array.isArray(C.glossary) ? C.glossary : []) {
      if (!g || !g.term) continue;
      add("term", g.term, g.term, "Glossary · " + U.stripTags(g.def).slice(0, 100), "#/glossary/" + U.slug(g.term), U.stripTags(g.def));
    }
    // reference cheat sheets: a list, { sheets: [...] } or { id: { title, html } }
    const ref = C.reference;
    const sheets = Array.isArray(ref) ? ref : ref && Array.isArray(ref.cheatsheets) ? ref.cheatsheets : ref && Array.isArray(ref.sheets) ? ref.sheets
      : ref && typeof ref === "object" ? Object.entries(ref).map(([id, v]) => (v && typeof v === "object" && !Array.isArray(v) ? Object.assign({ id }, v) : null)) : [];
    for (const s of sheets) {
      if (!s || !s.title) continue;
      const id = s.id || U.slug(s.title);
      add("sheet", id, s.title, "Cheat sheet", "#/reference/" + encodeURIComponent(id), U.stripTags(s.html || s.body || s.text || ""));
    }
    return items;
  }
  function getIndex() {
    if (!index || indexC !== DSA.C) { index = build(); indexC = DSA.C; }
    return index;
  }

  /** query("prefix sums", 40) → ranked [{ type, id, title, sub, href }]. */
  function query(q, limit = 40) {
    const nq = norm(q).trim().replace(/\s+/g, " ");
    if (!nq) return [];
    const tokens = nq.split(" ");
    const num = /^\d{1,4}$/.test(nq) ? nq.padStart(4, "0") : null;
    const out = [];
    for (const it of getIndex()) {
      let score = 0, all = true;
      for (const tk of tokens) {
        const at = it.t.indexOf(tk);
        if (at >= 0) score += at === 0 || /[\s(.:,-]/.test(it.t[at - 1]) ? 6 : 3;
        else if (it.k.includes(tk)) score += 5;
        else if (it.s.includes(tk)) score += 2;
        else if (it.b.includes(tk)) score += 1;
        else { all = false; break; }
      }
      if (!all) continue;
      if (it.k === nq || it.t === nq) score += 20;
      if (num && (it.k === "p" + num || it.k === "cses" + nq)) score += 14;
      score += TYPES[it.type].bonus;
      out.push([score, it]);
    }
    out.sort((a, b) => b[0] - a[0] || a[1].t.localeCompare(b[1].t));
    return out.slice(0, limit).map(([, it]) => ({ type: it.type, id: it.id, title: it.title, sub: it.sub, href: it.href }));
  }

  /** Escapes text and wraps the query tokens in <mark>. */
  function mark(text, q) {
    const tokens = norm(q).trim().split(/\s+/).filter(t => t.length > 0).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!tokens.length) return esc(text);
    const re = new RegExp("(" + tokens.join("|") + ")", "gi");
    let out = "", last = 0, m;
    const s = String(text);
    while ((m = re.exec(s))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(s.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>";
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }

  // ------------------------------------------------------------ the dialog
  let dlg = null;
  const EXAMPLES = ["prefix sums", "560", "binary search", "invariant", "sliding window", "Dijkstra"];

  function open(initial) {
    if (dlg) { dlg.querySelector("input").focus(); return; }
    const opener = document.activeElement;
    const d = document.createElement("dialog");
    d.className = "dlg search-dlg";
    d.setAttribute("aria-label", "Search the course");
    d.innerHTML = String(html`<div class="search-box">${ui.icon("search")}
        <input class="search-input" type="text" inputmode="search" enterkeyhint="go" role="combobox" aria-expanded="false" aria-controls="search-results" aria-autocomplete="list" aria-label="Search the course" placeholder="Search lessons, problems, terms…" autocomplete="off" autocapitalize="off" spellcheck="false" data-testid="search-input">
        <button type="button" class="icon-btn" data-search-close aria-label="Close search">${ui.icon("x")}</button></div>
      <p class="sr-only" id="search-status" aria-live="polite"></p>
      <ul class="search-results" id="search-results" role="listbox" aria-label="Search results" data-testid="search-results"></ul>
      <div class="search-tips"></div>
      <div class="search-foot" aria-hidden="true"><span><kbd>${ui.icon("arrow-up", { cls: "icon-sm" })}</kbd> <kbd>${ui.icon("arrow-down", { cls: "icon-sm" })}</kbd> move</span><span>${ui.kbd("Enter")} open</span><span>${ui.kbd("Esc")} close</span></div>`);
    document.body.appendChild(d);
    dlg = d;
    const input = d.querySelector("input"), list = d.querySelector("#search-results"), status = d.querySelector("#search-status"), tips = d.querySelector(".search-tips");
    let results = [], active = -1;

    function paint() {
      const q = input.value;
      results = query(q, 50);
      active = results.length ? 0 : -1;
      tips.hidden = !!q.trim();
      if (!q.trim()) {
        list.innerHTML = "";
        tips.innerHTML = String(html`<p>Search lessons, modules, problems, extra problems, interview questions, glossary terms and cheat sheets. Try:</p><div class="chips">${EXAMPLES.map(x => ui.chip(x, { value: x }))}</div>`);
        status.textContent = "";
      } else if (!results.length) {
        list.innerHTML = `<li class="search-empty" role="presentation">No results for “${esc(q.trim())}”. Try fewer or different words.</li>`;
        status.textContent = "No results";
      } else {
        list.innerHTML = results.map((r, i) => `<li class="search-opt" role="option" id="sr-${i}" aria-selected="${i === active}" data-i="${i}"><span class="search-opt-icon">${ui.icon(TYPES[r.type].icon)}</span><span class="search-opt-title">${mark(r.title, q)}</span><span class="search-opt-sub"><span class="sr-only">${esc(TYPES[r.type].label)}: </span>${esc(r.sub)}</span></li>`).join("");
        status.textContent = U.plural(results.length, "result") + (results.length === 50 ? " (the first 50)" : "");
      }
      input.setAttribute("aria-expanded", String(results.length > 0));
      setActive(active);
    }
    function setActive(i) {
      active = i;
      for (const li of list.querySelectorAll(".search-opt")) li.setAttribute("aria-selected", String(+li.dataset.i === i));
      if (i >= 0) { input.setAttribute("aria-activedescendant", "sr-" + i); const li = list.querySelector("#sr-" + i); if (li) li.scrollIntoView({ block: "nearest" }); }
      else input.removeAttribute("aria-activedescendant");
    }
    function choose(i) {
      const r = results[i];
      if (!r || !r.href) return;
      close();
      DSA.router.go(r.href);
    }
    function close() {
      if (!dlg) return;
      dlg = null;
      if (d.open) d.close();
      d.remove();
      document.documentElement.classList.remove("dlg-open");
      if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
    }
    input.addEventListener("input", paint);
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!results.length) return;
        const n = results.length;
        setActive(((active < 0 ? (e.key === "ArrowDown" ? -1 : 0) : active) + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
      } else if (e.key === "Enter") { e.preventDefault(); choose(active >= 0 ? active : 0); }
      else if (e.key === "Home" && e.ctrlKey) { e.preventDefault(); setActive(results.length ? 0 : -1); }
      else if (e.key === "End" && e.ctrlKey) { e.preventDefault(); setActive(results.length - 1); }
    });
    list.addEventListener("mousemove", e => { const li = e.target.closest(".search-opt"); if (li && +li.dataset.i !== active) setActive(+li.dataset.i); });
    list.addEventListener("click", e => { const li = e.target.closest(".search-opt"); if (li) choose(+li.dataset.i); });
    tips.addEventListener("click", e => { const c = e.target.closest("[data-value]"); if (c) { input.value = c.dataset.value; paint(); input.focus(); } });
    let downOnBackdrop = false;
    d.addEventListener("pointerdown", e => { downOnBackdrop = e.target === d; });
    d.addEventListener("click", e => { if ((e.target === d && downOnBackdrop) || e.target.closest("[data-search-close]")) close(); });
    d.addEventListener("cancel", e => { e.preventDefault(); close(); });
    document.documentElement.classList.add("dlg-open");
    d.showModal();
    if (initial) input.value = initial;
    paint();
    input.focus();
  }

  DSA.search = { open, query, rebuild: () => { index = null; }, close: () => { if (dlg) dlg.querySelector("[data-search-close]").click(); } };
})();
