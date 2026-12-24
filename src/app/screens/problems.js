/* problems.js · #/problems: the problem bank. Every core problem (full page) and every extra
 * problem (DSA.C.extras, link only), filterable by pattern, tier, difficulty, source site,
 * status (new, attempted, solved, mastered, due) and due date, with search, counts per
 * filter value and sorting. Rows show the status badge and the next retry. The filters live in
 * the query string (#/problems?pattern=hashing&status=due), so other screens can link to a
 * filtered view; changing a filter rewrites the hash without re-rendering the page. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const PAGE = 80;
  const SITES = [["leetcode", "LeetCode"], ["cses", "CSES"], ["atcoder", "AtCoder"], ["original", "Rail Saathi"]];
  const STATUSES = [["new", "New"], ["attempted", "Attempted"], ["solved", "Solved"], ["mastered", "Mastered"], ["due", "Due now"]];
  const DIFFS = [["Easy", "Easy"], ["Medium", "Medium"], ["Hard", "Hard"]];
  const TIERS = [["1", "Tier 1"], ["2", "Tier 2"], ["3", "Tier 3"], ["4", "Tier 4"]];
  const BANKS = [["core", "Full pages"], ["extra", "Extra (link only)"]];
  const DUE = [["", "Any"], ["now", "Due today or overdue"], ["week", "Due within 7 days"], ["month", "Due within 30 days"], ["any", "Any pending retry"], ["none", "No pending retry"]];
  const SORTS = [["course", "Course order"], ["due", "Next retry"], ["recent", "Recently attempted"], ["number", "Site and number"], ["title", "Title"], ["difficulty", "Difficulty"], ["tier", "Tier"]];
  const DIFF_RANK = { Easy: 1, Medium: 2, Hard: 3 };
  const SITE_RANK = { leetcode: 1, cses: 2, atcoder: 3, original: 4 };
  const norm = s => String(s == null ? "" : s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // ------------------------------------------------------------ the item list (built once per DSA.C)
  let cache = null, cacheC = null;
  function allItems() {
    if (cache && cacheC === DSA.C) return cache;
    const C = DSA.C || {}, out = [], seen = new Set();
    const modNum = id => { const m = DSA.course.module(id); return m ? m.num : 99; };
    const order = new Map();
    DSA.course.sessions().forEach((s, i) => { for (const pid of [].concat(s.first || [], s.problems || [])) if (!order.has(pid)) order.set(pid, i); });
    for (const m of DSA.course.modules()) for (const l of m.lessons || []) if (l.first && !order.has(l.first)) order.set(l.first, 9000 + m.num);
    const push = (p, kind) => {
      if (!p || !p.id || seen.has(p.id)) return;
      seen.add(p.id);
      const site = p.site || (/^RS/.test(p.id) ? "original" : /^CSES/.test(p.id) ? "cses" : /^ATDP/.test(p.id) ? "atcoder" : "leetcode");
      const pats = (p.patterns || []).map(id => DSA.course.patternName(id));
      out.push({
        id: p.id, kind, title: p.title || p.id, source: p.source || (site === "original" ? "Rail Saathi original" : p.id), site, num: +p.num || 0,
        difficulty: p.difficulty || "", tier: +p.tier || 0, patterns: p.patterns || [], patternNames: pats, module: p.module || "", moduleNum: modNum(p.module),
        minutes: +p.minutes || 0, ready: kind === "extra" || !!p.ready, ord: order.has(p.id) ? order.get(p.id) : 5000 + modNum(p.module) * 10 + (kind === "extra" ? 5 : 0),
        hay: norm([p.id, p.source, p.title, p.num, site === "leetcode" && p.num ? `lc${p.num} leetcode ${p.num}` : "", pats.join(" "), (p.patterns || []).join(" ")].join(" "))
      });
    };
    for (const p of Object.values(C.problems || {})) push(p, "core");
    for (const x of Array.isArray(C.extras) ? C.extras : []) push(x, "extra");
    cache = out; cacheC = DSA.C;
    return out;
  }

  // ------------------------------------------------------------ filters
  const csv = v => String(v || "").split(",").map(s => s.trim()).filter(Boolean);
  function readFilters(params) {
    return {
      q: params.q || "", pattern: params.pattern || "", due: DUE.some(d => d[0] === params.due) ? params.due : "",
      sort: SORTS.some(s => s[0] === params.sort) ? params.sort : "course",
      status: new Set(csv(params.status)), diff: new Set(csv(params.diff)), tier: new Set(csv(params.tier)), site: new Set(csv(params.site)), bank: new Set(csv(params.bank))
    };
  }
  function toQuery(f) {
    const q = new URLSearchParams();
    if (f.q.trim()) q.set("q", f.q.trim());
    if (f.pattern) q.set("pattern", f.pattern);
    for (const k of ["status", "diff", "tier", "site", "bank"]) if (f[k].size) q.set(k, Array.from(f[k]).join(","));
    if (f.due) q.set("due", f.due);
    if (f.sort !== "course") q.set("sort", f.sort);
    const s = q.toString();
    return "#/problems" + (s ? "?" + s : "");
  }
  const activeCount = f => (f.q.trim() ? 1 : 0) + (f.pattern ? 1 : 0) + (f.due ? 1 : 0) + f.status.size + f.diff.size + f.tier.size + f.site.size + f.bank.size;

  function annotate(items) {
    const d = DSA.store.data, today = U.todayISO();
    const idx = DSA.sched.pure.statusIndex(d);
    for (const it of items) {
      const st = DSA.sched.pure.problemStatus(d, it.id, today, idx);
      it.st = st;
      it.lastDate = st.last ? st.last.date || "" : "";
    }
  }
  function matcher(f, skip) {
    const today = U.todayISO();
    const tokens = norm(f.q).trim().split(/\s+/).filter(Boolean);
    return it => {
      if (skip !== "q" && tokens.length && !tokens.every(t => it.hay.includes(t))) return false;
      if (skip !== "pattern" && f.pattern && !it.patterns.includes(f.pattern)) return false;
      if (skip !== "diff" && f.diff.size && !f.diff.has(it.difficulty)) return false;
      if (skip !== "tier" && f.tier.size && !f.tier.has(String(it.tier))) return false;
      if (skip !== "site" && f.site.size && !f.site.has(it.site)) return false;
      if (skip !== "bank" && f.bank.size && !f.bank.has(it.kind)) return false;
      if (skip !== "status" && f.status.size && !(f.status.has(it.st.status) || (f.status.has("due") && it.st.due))) return false;
      if (skip !== "due" && f.due) {
        const n = it.st.next;
        if (f.due === "none") return !n;
        if (!n) return false;
        const days = U.diffDays(today, n.due);
        if (f.due === "now" && days > 0) return false;
        if (f.due === "week" && days > 7) return false;
        if (f.due === "month" && days > 30) return false;
      }
      return true;
    };
  }
  function sorter(sort) {
    const tie = (a, b) => a.ord - b.ord || (a.kind === b.kind ? 0 : a.kind === "core" ? -1 : 1) || a.moduleNum - b.moduleNum || (a.id < b.id ? -1 : 1);
    return {
      course: tie,
      number: (a, b) => SITE_RANK[a.site] - SITE_RANK[b.site] || a.num - b.num || (a.id < b.id ? -1 : 1),
      title: (a, b) => a.title.localeCompare(b.title, "en-GB") || tie(a, b),
      difficulty: (a, b) => (DIFF_RANK[a.difficulty] || 9) - (DIFF_RANK[b.difficulty] || 9) || tie(a, b),
      tier: (a, b) => (a.tier || 9) - (b.tier || 9) || tie(a, b),
      due: (a, b) => { const x = a.st.next ? a.st.next.due : "9999", y = b.st.next ? b.st.next.due : "9999"; return x < y ? -1 : x > y ? 1 : tie(a, b); },
      recent: (a, b) => (a.lastDate > b.lastDate ? -1 : a.lastDate < b.lastDate ? 1 : tie(a, b))
    }[sort];
  }

  // ------------------------------------------------------------ markup
  function row(it) {
    const st = it.st;
    const status = DSA.problemPage && DSA.problemPage.statusBadge ? DSA.problemPage.statusBadge(st.status) : ui.badge(st.status);
    const next = st.next ? ui.badge(DSA.problemPage.retryText(st.next), st.due ? "info" : "neutral", { icon: "calendar" }) : "";
    return html`<li class="pb-row" data-id="${it.id}"><div class="pb-main"><a class="pb-title" href="#/problem/${it.id}">${it.title}</a>
        <p class="pb-sub"><span>${it.source}</span>${it.moduleNum < 99 ? html`<span>M${it.moduleNum}</span>` : ""}${it.patternNames.length ? html`<span>${it.patternNames.join(", ")}</span>` : ""}</p></div>
      <div class="pb-tags">${it.difficulty ? ui.badge(it.difficulty, it.difficulty === "Hard" ? "bad" : it.difficulty === "Medium" ? "warn" : "ok") : ""}${it.tier ? ui.badge("Tier " + it.tier, "accent") : ""}${it.kind === "extra" ? ui.badge("Extra", "neutral", { icon: "link", title: "Link only: solve it on the official site" }) : it.minutes ? html`<span class="pb-min">${it.minutes} min</span>` : ""}${status}${next}</div></li>`;
  }
  const chips = (key, list, f, counts) => html`<div class="pb-group" role="group" aria-labelledby="pb-g-${key}"><p class="pb-group-label" id="pb-g-${key}">${{ status: "Status", diff: "Difficulty", tier: "Tier", site: "Source", bank: "Bank" }[key]}</p><div class="chips">${list.map(([v, label]) => ui.chip(html`${label} <span class="pb-n">${counts[v] || 0}</span><span class="sr-only"> problems</span>`, { pressed: f[key].has(v), value: v, attrs: { "data-facet": key } }))}</div></div>`;

  function render(root, args, ctx) {
    const t0 = performance.now();
    const f = readFilters(ctx.params);
    const items = allItems();
    annotate(items);
    const core = items.filter(i => i.kind === "core").length, extra = items.length - core;
    const patterns = DSA.course.patterns().filter(pt => items.some(i => i.patterns.includes(pt.id)));
    const fams = U.groupBy(patterns, "family");
    const wide = window.matchMedia("(min-width: 641px)").matches;
    let shown = PAGE;
    const dueNow = items.filter(i => i.st.due).length;
    root.innerHTML = String(html`${ui.pageHead({ title: "Problems", lead: `${core} core problems with full pages and ${extra} extra problems with a link, two hints and a log. Filter by pattern, tier, difficulty, source, status and due date.` })}
      <div class="pb" data-testid="problem-bank"><div class="pb-layout">
        <form class="pb-filters card" role="search" aria-label="Filter the problem bank" data-form="pb" novalidate>
          <div class="pb-top">
            ${ui.field({ id: "pb-q", type: "search", label: "Search", value: f.q, placeholder: "Number, title or pattern", attrs: { autocomplete: "off", "data-testid": "bank-search", enterkeyhint: "search" }, cls: "pb-search" })}
            ${ui.field({ id: "pb-sort", type: "select", label: "Sort by", value: f.sort, options: SORTS.map(([value, label]) => ({ value, label })), attrs: { "data-testid": "bank-sort" } })}
          </div>
          <details class="pb-more"${wide || activeCount(f) ? raw(" open") : ""}><summary>${ui.icon("filter")}<span>Filters</span> <span class="pb-active" data-active></span></summary>
            <div class="pb-selects">
              <div class="field"><label class="label" for="pb-pattern">Pattern</label><div class="select-wrap"><select class="select" id="pb-pattern" data-testid="bank-pattern"><option value="">Every pattern</option>${Object.entries(fams).map(([fam, list]) => html`<optgroup label="${fam[0].toUpperCase() + fam.slice(1)}">${list.map(pt => html`<option value="${pt.id}"${pt.id === f.pattern ? raw(" selected") : ""}>${pt.name}${pt.tier ? ` (tier ${pt.tier})` : ""}</option>`)}</optgroup>`)}</select>${ui.icon("chevron")}</div></div>
              ${ui.field({ id: "pb-due", type: "select", label: "Next retry", value: f.due, options: DUE.map(([value, label]) => ({ value, label })), attrs: { "data-testid": "bank-due" } })}
            </div>
            <div data-facets></div>
            <p class="btn-row mb-0"><button type="button" class="btn btn-ghost btn-sm" data-act="clear" data-testid="bank-clear">${ui.icon("x")}Clear all filters</button></p>
          </details>
        </form>
        <div class="pb-results">
        <div class="stats pb-stats">${ui.stat({ label: "Due now", icon: "calendar", value: dueNow, sub: dueNow ? html`<a href="#/problems?status=due&sort=due">Show them</a>` : "Nothing due today" })}${ui.stat({ label: "Solved", icon: "check", value: items.filter(i => i.st.status === "solved" || i.st.status === "mastered").length })}${ui.stat({ label: "Mastered", icon: "star", value: items.filter(i => i.st.status === "mastered").length })}</div>
        <p class="pb-count" data-count aria-live="polite" data-testid="bank-count"></p>
        <ul class="pb-list" data-list role="list" data-testid="bank-list"></ul>
        <p class="btn-row pb-more-row"><button type="button" class="btn btn-secondary" data-act="more" data-testid="bank-more" hidden>Show more</button></p>
        </div>
      </div></div>`);
    const $ = s => root.querySelector(s);
    function paint(keepShown) {
      if (!keepShown) shown = PAGE;
      const match = matcher(f);
      const list = items.filter(match).sort(sorter(f.sort));
      const counts = {};
      for (const key of ["status", "diff", "tier", "site", "bank"]) {
        const m = matcher(f, key), c = {};
        for (const it of items) {
          if (!m(it)) continue;
          if (key === "status") { c[it.st.status] = (c[it.st.status] || 0) + 1; if (it.st.due) c.due = (c.due || 0) + 1; }
          else { const v = key === "diff" ? it.difficulty : key === "tier" ? String(it.tier) : key === "site" ? it.site : it.kind; c[v] = (c[v] || 0) + 1; }
        }
        counts[key] = c;
      }
      $("[data-facets]").innerHTML = String(html`${chips("status", STATUSES, f, counts.status)}${chips("diff", DIFFS, f, counts.diff)}${chips("tier", TIERS, f, counts.tier)}${chips("site", SITES, f, counts.site)}${chips("bank", BANKS, f, counts.bank)}`);
      const n = activeCount(f);
      $("[data-active]").textContent = n ? `(${n} on)` : "";
      $("[data-count]").textContent = list.length === items.length ? `${U.plural(items.length, "problem")}` : `Showing ${list.length} of ${U.plural(items.length, "problem")}`;
      const listEl = $("[data-list]");
      listEl.innerHTML = list.length ? String(html`${list.slice(0, shown).map(row)}`) : String(html`<li>${ui.empty({ icon: "search", level: 2, title: "No problems match", msg: "Remove a filter or search for something else.", actions: html`<button type="button" class="btn btn-secondary" data-act="clear">Clear all filters</button>` })}</li>`);
      const more = $("[data-act=more]");
      more.hidden = list.length <= shown;
      more.textContent = `Show ${Math.min(PAGE, list.length - shown)} more (${list.length - shown} left)`;
      const hash = toQuery(f);
      if (location.hash !== hash) { try { history.replaceState(history.state, "", hash); } catch (e) { /* ignore */ } }
    }
    const search = U.debounce(() => { f.q = $("#pb-q").value; paint(); }, 120);
    U.on(root, "input", "#pb-q", search, { signal: ctx.signal });
    U.on(root, "submit", "[data-form=pb]", e => { e.preventDefault(); search.flush(); }, { signal: ctx.signal });
    U.on(root, "change", "#pb-sort, #pb-pattern, #pb-due", (e, el) => { if (el.id === "pb-sort") f.sort = el.value; else if (el.id === "pb-pattern") f.pattern = el.value; else f.due = el.value; paint(); }, { signal: ctx.signal });
    U.on(root, "click", "[data-facet]", (e, b) => {
      const set = f[b.dataset.facet], v = b.dataset.value;
      if (set.has(v)) set.delete(v); else set.add(v);
      paint();
      const again = root.querySelector(`[data-facet="${b.dataset.facet}"][data-value="${CSS.escape(v)}"]`); if (again) again.focus();
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act=clear]", () => {
      f.q = ""; f.pattern = ""; f.due = ""; for (const k of ["status", "diff", "tier", "site", "bank"]) f[k].clear();
      $("#pb-q").value = ""; $("#pb-pattern").value = ""; $("#pb-due").value = "";
      paint(); $("#pb-q").focus();
      ui.announce("All filters cleared.");
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act=more]", () => {
      const before = shown; shown += PAGE; paint(true);
      const next = root.querySelectorAll("[data-list] .pb-title")[before]; if (next) next.focus();
    }, { signal: ctx.signal });
    paint();
    root.dataset.renderMs = String(Math.round(performance.now() - t0));
  }

  DSA.router.register("problems", render, { title: "Problems", nav: "problems" });
})();
