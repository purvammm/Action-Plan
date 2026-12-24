/* companies.js · #/companies, the company formats table (brief A10, B2): the dated table from
 * COURSE.interview.companies (rounds, OA platform, typical difficulty, the signature round, the
 * AI policy and the sources of each row), labelled "reported by candidates, checked on [date]",
 * with a filter by region (?region=India). Rows describe published or reported formats only;
 * the bank never holds leaked or confidential questions. DSA.interview loads after this file,
 * so it is read at render time. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html } = U;
  const IVk = () => DSA.interview;

  function render(root, args, ctx) {
    const IV = IVk();
    const T = IV.companies();
    const head = ui.pageHead({ eyebrow: "Interview preparation", title: "Company formats", lead: "How the interview loops of companies you may apply to are reported to run: the rounds, the OA platform, the typical difficulty, the round that decides and the AI policy." });
    if (!T.rows.length) {
      root.innerHTML = String(html`${head}${IV.subnav("companies")}<div class="co" data-testid="companies-page">${ui.empty({ icon: "interview", level: 2, title: "The company formats are not in this build yet", msg: "The dated table of reported loops arrives with the interview bank. The mock formats already follow the common rounds.", actions: html`<a class="btn btn-secondary" href="#/mocks">${ui.icon("interview")}Mock formats</a>` })}</div>`);
      return;
    }
    const regions = U.uniq(T.rows.map(r => String(r.region || "").trim()).filter(Boolean)).sort((a, b) => a.localeCompare(b));
    let region = regions.includes(ctx.params.region) ? ctx.params.region : "";
    const checked = T.checkedOn ? U.fmtDate(T.checkedOn, { noWeekday: true }) : null;
    root.innerHTML = String(html`${head}${IV.subnav("companies")}
      <div class="co" data-testid="companies-page">
        <p class="co-dated" data-testid="companies-dated">${ui.badge(checked ? `Reported by candidates, checked on ${checked}` : "Reported by candidates", "info", { icon: "calendar" })}</p>
        ${T.note ? html`<div class="prose small co-note">${IV.rich(T.note)}</div>` : ""}
        <div class="co-filter" role="group" aria-labelledby="co-region-label"><p class="label mb-2" id="co-region-label">Region</p><div class="chips" data-regions>${[["", "All regions"]].concat(regions.map(r => [r, r])).map(([v, l]) => ui.chip(html`${l} <span class="co-n">${v ? T.rows.filter(x => String(x.region || "").trim() === v).length : T.rows.length}</span><span class="sr-only"> companies</span>`, { pressed: v === region, value: v, attrs: { "data-region": v, "data-testid": "co-region-" + (U.slug(v) || "all") } }))}</div></div>
        <p class="small muted" data-count aria-live="polite" data-testid="companies-count"></p>
        <div data-table></div>
        <p class="small muted mt-3">Formats change often and differ by team and level. Treat every row as a report to check against the recruiter's own description, and never as a promise. ${checked ? `Last checked on ${checked}.` : ""}</p>
      </div>`);
    const paint = () => {
      const rows = T.rows.filter(r => !region || String(r.region || "").trim() === region);
      root.querySelector("[data-count]").textContent = region ? `${U.plural(rows.length, "company", "companies")} in ${region}` : U.plural(rows.length, "company", "companies");
      root.querySelector("[data-table]").innerHTML = String(ui.table({ caption: `Company interview formats${region ? ", " + region : ""}${checked ? ", checked on " + checked : ""}`, compact: true, maxHeight: "none",
        columns: [
          { key: "company", label: "Company", rowHeader: true, render: r => html`<b>${r.company}</b>${r.region ? html`<span class="co-region small muted">${r.region}</span>` : ""}` },
          { key: "rounds", label: "Rounds", render: r => IV.rich(r.rounds || "–") },
          { key: "oa", label: "OA platform", render: r => IV.rich(r.oa || "–") },
          { key: "difficulty", label: "Typical difficulty", render: r => IV.rich(r.difficulty || "–") },
          { key: "signature", label: "Signature round", render: r => IV.rich(r.signature || "–") },
          { key: "ai", label: "AI policy", render: r => IV.rich(r.ai || "–") },
          { key: "sources", label: "Sources", render: r => (IV.arr(r.sources).length ? html`<ul class="co-sources">${r.sources.filter(s => s && /^https?:\/\//i.test(String(s.url || ""))).map(s => { const on = s.date || s.checked; return html`<li><a href="${s.url}">${s.title || s.url}</a>${on && on !== T.checkedOn ? html` <span class="muted">(${U.isISODate(on) ? U.fmtDate(on, { noWeekday: true }) : on})</span>` : ""}</li>`; })}</ul>` : html`<span class="muted">–</span>`) }
        ], rows }));
      ui.enhance(root.querySelector("[data-table]"));
      const hash = "#/companies" + (region ? "?region=" + encodeURIComponent(region) : "");
      if (location.hash !== hash) { try { history.replaceState(history.state, "", hash); } catch (e) { /* ignore */ } }
    };
    U.on(root, "click", "[data-region]", (e, b) => {
      region = b.dataset.region;
      for (const c of root.querySelectorAll("[data-region]")) c.setAttribute("aria-pressed", String(c.dataset.region === region));
      paint();
      ui.announce(region ? `Showing ${region}.` : "Showing every region.");
    }, { signal: ctx.signal });
    paint();
  }
  DSA.router.register("companies", render, { title: "Company formats", nav: "interview" });
})();
