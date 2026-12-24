/* glossary.js · the glossary (COURSE.glossary: [{ term, def, module, see }]).
 *   #/glossary           every term, grouped by first letter, with a letters index, a search box
 *                        (?q= fills it), see-also links and the module where the term is taught
 *   #/glossary/<slug>    one term (slug = DSA.util.slug(term), as search links it), with its
 *                        see-also terms and the other terms taught in the same module */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});
  const G = (DSA.glossary = DSA.glossary || {});

  let cache = null, cacheC = null;
  /** The terms sorted alphabetically: [{ term, def, module, see, slug, letter }]. */
  G.terms = function () {
    if (cache && cacheC === DSA.C) return cache;
    const list = (Array.isArray(DSA.C.glossary) ? DSA.C.glossary : []).filter(g => g && g.term && g.def);
    cache = list.map(g => {
      const first = U.slug(g.term).charAt(0).toUpperCase();
      return Object.assign({}, g, { slug: U.slug(g.term), letter: /[A-Z]/.test(first) ? first : "#" });
    }).sort((a, b) => a.term.localeCompare(b.term, "en-GB", { sensitivity: "base" }));
    cacheC = DSA.C;
    return cache;
  };
  G.find = slug => G.terms().find(t => t.slug === slug) || null;
  const bySlug = () => new Map(G.terms().map(t => [t.slug, t]));

  function seeHTML(t, index) {
    const see = (t.see || []).filter(Boolean);
    if (!see.length) return "";
    return html`<p class="gl-see"><span class="gl-see-label">See also:</span> ${see.map((s, i) => { const hit = index.get(U.slug(s)); return html`${i ? ", " : ""}${hit ? html`<a href="#/glossary/${hit.slug}">${hit.term}</a>` : s}`; })}</p>`;
  }
  function moduleHTML(t) {
    const m = t.module && DSA.course.module(t.module);
    return m ? html`<p class="gl-mod">${ui.icon("learn")}<span>Taught in <a href="#/learn/${m.id}">M${m.num} ${m.title}</a></span></p>` : "";
  }

  function index(root, ctx) {
    const terms = G.terms();
    const idx = bySlug();
    if (!terms.length) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Reference", href: "#/reference" }, { label: "Glossary" }], title: "Glossary" })}${ui.empty({ icon: "reference", level: 2, title: "No glossary terms in this build", msg: "The glossary is written with the course content." })}`);
      ctx.title("Glossary");
      return;
    }
    const groups = U.groupBy(terms, t => t.letter);
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").concat(groups["#"] ? ["#"] : []);
    root.innerHTML = String(html`<div class="gl-page" data-testid="glossary">
      ${ui.pageHead({ crumbs: [{ label: "Reference", href: "#/reference" }, { label: "Glossary" }], title: "Glossary", lead: `${U.plural(terms.length, "term")} used in the course, each with the module where it is taught.` })}
      <div class="gl-tools">
        <div class="field gl-search-field"><label class="label" for="gl-search">Search the glossary</label><input class="input" id="gl-search" type="search" autocomplete="off" spellcheck="false" placeholder="A term or a word in a definition" value="${ctx.params.q || ""}" data-testid="glossary-search" aria-describedby="gl-count"></div>
        <p class="gl-count" id="gl-count" aria-live="polite" data-testid="glossary-count">${U.plural(terms.length, "term")}</p>
      </div>
      <nav class="gl-letters" aria-label="Jump to a letter" data-testid="glossary-letters"><ul>${letters.map(l => html`<li>${groups[l] ? html`<a href="#gl-${l === "#" ? "other" : l}" data-letter="${l}">${l}</a>` : html`<span aria-disabled="true" title="No terms">${l}</span>`}</li>`)}</ul></nav>
      <p class="gl-none" data-gl-none hidden>No term matches. Try a shorter word.</p>
      <div class="gl-list" data-testid="glossary-list">${letters.filter(l => groups[l]).map(l => html`<section class="gl-group" id="gl-${l === "#" ? "other" : l}" aria-labelledby="gl-h-${l === "#" ? "other" : l}" data-group="${l}">
        <h2 class="gl-letter" id="gl-h-${l === "#" ? "other" : l}" tabindex="-1">${l === "#" ? "Other" : l}</h2>
        <dl class="gl-terms">${groups[l].map(t => html`<div class="gl-item" data-term="${t.slug}" data-text="${(t.term + " " + U.stripTags(t.def)).toLowerCase()}"><dt class="gl-term"><a href="#/glossary/${t.slug}" data-testid="glossary-term">${t.term}</a></dt><dd class="gl-def"><p class="mb-0">${L.rich(t.def)}</p>${seeHTML(t, idx)}${moduleHTML(t)}</dd></div>`)}</dl>
      </section>`)}</div>
    </div>`);
    const input = root.querySelector("#gl-search"), count = root.querySelector("#gl-count"), none = root.querySelector("[data-gl-none]");
    const items = Array.from(root.querySelectorAll(".gl-item")), groupsEl = Array.from(root.querySelectorAll(".gl-group"));
    const norm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim();
    function filter() {
      const words = norm(input.value).split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const it of items) { const ok = words.every(w => it.dataset.text.includes(w)); it.hidden = !ok; if (ok) shown++; }
      for (const g of groupsEl) g.hidden = !g.querySelector(".gl-item:not([hidden])");
      for (const a of root.querySelectorAll(".gl-letters a")) { const g = root.querySelector(`.gl-group[data-group="${a.dataset.letter}"]`); a.classList.toggle("is-off", !!(g && g.hidden)); }
      count.textContent = words.length ? `${shown} of ${U.plural(terms.length, "term")}` : U.plural(terms.length, "term");
      none.hidden = shown > 0;
    }
    U.on(input, "input", U.debounce(filter, 80), { signal: ctx.signal });
    if (input.value) filter();
    ctx.title("Glossary");
  }

  function termPage(root, slug, ctx) {
    const t = G.find(slug);
    const crumbs = [{ label: "Reference", href: "#/reference" }, { label: "Glossary", href: "#/glossary" }];
    if (!t) {
      const near = G.terms().filter(x => x.slug.includes(slug) || slug.includes(x.slug)).slice(0, 8);
      root.innerHTML = String(html`${ui.pageHead({ crumbs: crumbs.concat({ label: "Not found" }), title: "Term not found", lead: html`There is no glossary term <code>${slug}</code>.` })}
        ${near.length ? html`<p>Did you mean:</p><p class="chips">${near.map(x => ui.chip(x.term, { href: "#/glossary/" + x.slug }))}</p>` : ""}
        <p class="btn-row"><a class="btn btn-primary" href="#/glossary">The whole glossary</a></p>`);
      ctx.title("Glossary");
      return;
    }
    const idx = bySlug();
    const same = t.module ? G.terms().filter(x => x.module === t.module && x.slug !== t.slug) : [];
    const m = t.module && DSA.course.module(t.module);
    const pos = G.terms().indexOf(t);
    const prev = G.terms()[pos - 1], next = G.terms()[pos + 1];
    root.innerHTML = String(html`<article class="gl-term-page" data-testid="glossary-term-page">
      ${ui.pageHead({ crumbs: crumbs.concat({ label: t.term }), eyebrow: "Glossary", title: t.term })}
      <div class="gl-def gl-def-big prose"><p>${L.rich(t.def)}</p></div>
      ${seeHTML(t, idx)}${moduleHTML(t)}
      ${same.length ? html`<section class="section" aria-labelledby="gl-same-h"><h2 id="gl-same-h">Other terms from M${m ? m.num : ""}</h2><p class="chips">${same.map(x => ui.chip(x.term, { href: "#/glossary/" + x.slug }))}</p></section>` : ""}
      <nav class="gl-pager" aria-label="Neighbouring terms">${prev ? html`<a class="btn btn-ghost btn-sm" href="#/glossary/${prev.slug}">${ui.icon("arrow-left")}${prev.term}</a>` : html`<span></span>`}<a class="btn btn-secondary btn-sm" href="#/glossary?q=${encodeURIComponent(t.term)}">The whole glossary</a>${next ? html`<a class="btn btn-ghost btn-sm" href="#/glossary/${next.slug}">${next.term}${ui.icon("arrow-right")}</a>` : html`<span></span>`}</nav>
    </article>`);
    ctx.title(t.term + " · Glossary");
  }

  function render(root, args, ctx) {
    if (!args[0]) return index(root, ctx);
    return termPage(root, U.slug(args[0]), ctx);
  }
  DSA.router.register("glossary", render, { nav: "reference", title: args => (args[0] ? "Glossary" : "Glossary") });
})();
