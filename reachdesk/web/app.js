"use strict";
// ReachDesk UI. Everything is rendered with DOM APIs and textContent; source HTML is never rendered.
// append/replaceChildren would turn null into the text "null"; drop empty values instead.
for (const name of ["append", "replaceChildren"]) {
  const orig = Element.prototype[name];
  Element.prototype[name] = function (...kids) { return orig.apply(this, kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)); };
}
const S = { csrf: null, view: "today", sel: new Set(), focus: 0, tz: "Asia/Kolkata", jobsFilter: {}, peopleFilter: {} };
const VIEWS = [["today", "Today"], ["discover", "Discover"], ["people", "People"], ["drafts", "Draft studio"],
  ["review", "Review & schedule"], ["conversations", "Conversations"], ["results", "Results"], ["settings", "Settings"]];
const TRACKS = ["software", "qa", "support", "data", "training"];
const TRACK_LABEL = { software: "Software", qa: "QA & testing", support: "Tech support", data: "Data & analytics", training: "Training" };

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "href") el.setAttribute("href", safeHref(v));
    else if (k === "value") el.value = v;
    else if (k === "checked") el.checked = !!v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
function safeHref(u) {
  try { const x = new URL(u, location.origin); return ["http:", "https:"].includes(x.protocol) ? x.href : "#"; } catch (e) { return "#"; }
}
const ext = (u, label) => u ? h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, label || u) : h("span", { class: "muted" }, "—");
const chip = (t, cls) => h("span", { class: "chip " + (cls || "") }, t);
const fmt = (iso) => { if (!iso) return "—"; try { return new Date(iso).toLocaleString("en-IN", { timeZone: S.tz, dateStyle: "medium", timeStyle: "short" }); } catch (e) { return iso; } };
const stateChip = (s) => chip(s, { published: "ok", confirmed: "ok", needs_review: "warn", no_email: "", blocked: "bad" }[s] || "");
const eligChip = (s) => chip(s, { eligible: "ok", stretch: "warn", uncertain: "warn", mismatch: "bad" }[s] || "");

async function api(path, body) {
  const opt = body === undefined ? { credentials: "same-origin" } : {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-ReachDesk-CSRF": S.csrf }, body: JSON.stringify(body)
  };
  const r = await fetch(path, opt);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ("HTTP " + r.status));
  return data;
}
function toast(msg) {
  const t = document.getElementById("toast"); t.textContent = msg; t.className = "toast show";
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.className = "toast"; }, 4200);
}
async function act(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg); return r; } catch (e) { toast("⚠ " + e.message); throw e; }
}
function openDrawer(node) {
  const d = document.getElementById("drawer"), b = document.getElementById("drawerBody");
  b.replaceChildren(node); d.classList.add("open"); d.setAttribute("aria-hidden", "false");
}
function closeDrawer() { const d = document.getElementById("drawer"); d.classList.remove("open"); d.setAttribute("aria-hidden", "true"); }
function table(cols, rows, onClick, opts) {
  const thead = h("thead", null, h("tr", null, cols.map(c => h("th", null, c[0]))));
  const tbody = h("tbody", null, rows.map((r, i) => {
    const tr = h("tr", { class: onClick ? "click" : "", tabindex: onClick ? "0" : null }, cols.map(c => h("td", { "data-label": c[0] }, c[1](r, i))));
    if (onClick) { tr.addEventListener("click", (e) => { if (e.target.closest("button,a,input,select")) return; onClick(r); });
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter") onClick(r); }); }
    if (opts && opts.rowClass) tr.className += " " + opts.rowClass(r, i);
    return tr;
  }));
  return h("table", { class: "resp" }, thead, tbody);
}
const field = (label, input) => h("label", { class: "row" }, h("span", { class: "muted small" }, label), input);
function select(options, value, onchange) {
  const s = h("select", { onchange: (e) => onchange(e.target.value) }, options.map(([v, l]) => h("option", { value: v }, l)));
  s.value = value || ""; return s;
}

// ------------------------------------------------------------------------------------------- shell
async function boot() {
  const s = await api("/api/session"); S.csrf = s.csrf; S.tz = s.user_timezone || "Asia/Kolkata";
  document.getElementById("drawerClose").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });
  document.getElementById("pauseBtn").addEventListener("click", togglePause);
  const nav = document.getElementById("nav");
  VIEWS.forEach(([id, label]) => nav.append(h("button", { type: "button", "data-v": id, onclick: () => go(id) }, label)));
  const hash = location.hash.replace("#", ""); go(VIEWS.some(v => v[0] === hash) ? hash : "today");
  window.addEventListener("hashchange", () => { const v = location.hash.replace("#", ""); if (v !== S.view && VIEWS.some(x => x[0] === v)) go(v); });
  refreshStatus(); setInterval(refreshStatus, 20000);
}
async function go(v) {
  S.view = v; location.hash = v;
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("active", b.dataset.v === v));
  const main = document.getElementById("main"); main.replaceChildren(h("p", { class: "muted" }, "Loading…"));
  try { main.replaceChildren(await RENDER[v]()); } catch (e) { main.replaceChildren(h("p", { class: "card alert" }, "Could not load: " + e.message)); }
  main.focus();
}
let STATUS = null;
async function refreshStatus() {
  try {
    const t = await api("/api/today"); STATUS = t;
    const st = document.getElementById("status");
    st.replaceChildren(
      h("span", { class: "pill " + (t.gmail.live_mode ? "live" : "") }, t.gmail.live_mode ? "LIVE mode" : "Simulation mode"),
      h("span", { class: "pill" }, "Gmail: " + (t.gmail.account || "not connected")),
      h("span", { class: "pill " + (t.scheduler.running ? "ok" : "warn") }, t.scheduler.running ? `Sender running (${t.scheduler.mode})` : "Sender stopped"),
      t.scheduler.next_due_at ? h("span", { class: "pill" }, "Next due " + fmt(t.scheduler.next_due_at)) : null,
      t.unknown ? h("span", { class: "pill warn" }, t.unknown + " unknown — check Sent") : null);
    const pb = document.getElementById("pauseBtn");
    pb.textContent = t.pause.paused ? "Paused — resume sending" : "Pause all sending";
    pb.classList.toggle("on", t.pause.paused);
  } catch (e) { /* signed out */ }
}
async function togglePause() {
  const paused = STATUS && STATUS.pause.paused;
  if (!paused || confirm("Resume sending? Items still need valid windows and every check again.")) {
    await act(() => api("/api/controls/pause", { on: !paused, reason: paused ? "resumed by you" : "paused by you" }),
      paused ? "Sending resumed" : "All sending paused. Messages already handed to Gmail cannot be recalled.");
    refreshStatus();
  }
}

// ------------------------------------------------------------------------------------------- views
const RENDER = {};

RENDER.today = async () => {
  const t = await api("/api/today");
  const q = t.review.queue;
  return h("div", null,
    h("h1", null, "Today"),
    h("div", { class: "next" }, "Best next action: " + t.next_action),
    h("div", { class: "grid mt" },
      h("div", { class: "card" }, h("h3", null, "Sending"),
        h("div", null, t.pause.paused ? `Paused: ${t.pause.reason || ""}` : "Not paused"),
        h("div", null, t.scheduler.running ? `Sender running in ${t.scheduler.mode} mode` : "Sender stopped (nothing can send)"),
        h("div", { class: "muted small" }, "Heartbeat " + fmt(t.scheduler.heartbeat_at)),
        h("div", { class: "muted small" }, "Next due " + fmt(t.scheduler.next_due_at))),
      h("div", { class: "card" }, h("h3", null, "Connection"),
        h("div", null, "Gmail: " + (t.gmail.account || "not connected")), h("div", null, "Live mode: " + (t.gmail.live_mode ? "ON" : "off")),
        h("div", { class: "muted small" }, t.reminder)),
      h("div", { class: "card " + (t.unknown || t.missed ? "alert" : "") }, h("h3", null, "Needs attention"),
        h("div", null, `${t.unknown} unknown outcome(s) to check in Gmail Sent`), h("div", null, `${t.missed} missed window(s) back in review`),
        h("button", { onclick: () => go("conversations") }, "Open Conversations")),
      h("div", { class: "card" }, h("h3", null, "Last discovery run"),
        t.last_run ? h("pre", { class: "text small" }, t.last_run.report || t.last_run.status) : h("div", null, "No run yet."),
        h("button", { onclick: () => go("discover") }, "Open Discover"))),
    h("h2", null, `Review queue (${q.length} of ${t.review.total_in_review} in review)`),
    h("p", { class: "muted small" }, t.review.note, " ", Object.keys(t.review.gaps).length ? "Track gaps: " + Object.entries(t.review.gaps).map(([k, v]) => `${TRACK_LABEL[k]} −${v}`).join(", ") : ""),
    q.length ? table([
      ["Track", r => TRACK_LABEL[r.track] || r.track || "—"], ["Employer", r => r.employer_name], ["To", r => r.contact_name || r.contact_label],
      ["Subject", r => r.subject], ["Score", r => String(r.score ?? "—")],
      ["Why", r => (r.score_breakdown && r.score_breakdown.one_line) || ""],
      ["Checks", r => qualityChips(r.quality)]], q, r => openDraft(r.id))
      : h("p", null, "Nothing in review. Run discovery, then prepare drafts in Review & schedule."),
    h("h2", null, "Replies needing attention"),
    t.replies.length ? table([["When", r => fmt(r.at)], ["Who", r => r.name || r.label], ["Employer", r => r.employer], ["Outcome", r => r.kind]], t.replies, r => openPerson(r.contact_id)) : h("p", { class: "muted" }, "None recorded."),
    h("h2", null, "Vacancies closing within 7 days"),
    t.expiring.length ? table([["Deadline", r => fmt(r.deadline)], ["Job", r => r.title], ["Employer", r => r.employer]], t.expiring, r => openJob(r.id)) : h("p", { class: "muted" }, "None."),
    h("h2", null, "Active batches"),
    t.active_batches.length ? table([["Batch", r => r.id], ["Mode", r => r.mode], ["State", r => r.state], ["Items", r => Object.entries(r.counts).map(([k, v]) => `${k}: ${v}`).join(", ")]],
      t.active_batches, r => openBatch(r.id)) : h("p", { class: "muted" }, "None."));
};

function qualityChips(qd) {
  const issues = (qd && qd.issues) || [];
  const b = issues.filter(i => i.severity === "block").length, w = issues.filter(i => i.severity === "warn").length;
  return h("span", null, b ? chip(`${b} blocking`, "bad") : chip("ok", "ok"), w ? chip(`${w} warning${w > 1 ? "s" : ""}`, "warn") : null);
}

// ------------------------------------------------------------------ discover
RENDER.discover = async () => {
  const cov = await api("/api/coverage");
  const box = h("div", null, h("h1", null, "Discover"));
  const run = cov.runs[0];
  const kinds = ["greenhouse", "lever", "ashby", "smartrecruiters", "jobtech", "remotive", "arbeitnow"];
  const chosen = new Set();
  box.append(h("div", { class: "card" },
    h("div", { class: "row" },
      h("button", { class: "primary", onclick: async () => { await act(() => api("/api/discover/run", { kinds: [...chosen] }), "Discovery started in its own process"); setTimeout(() => go("discover"), 1500); } }, "Run now"),
      ...kinds.map(k => h("label", { class: "small" }, h("input", { type: "checkbox", onchange: (e) => e.target.checked ? chosen.add(k) : chosen.delete(k) }), " " + k)),
      run && run.status === "running" ? h("button", { onclick: () => act(() => api("/api/discover/pause", { run_id: run.id }), "Pause requested") }, "Pause run") : null,
      run && run.status === "paused" ? h("button", { onclick: () => act(() => api("/api/discover/resume", { run_id: run.id }), "Resumed") }, "Resume run") : null),
    h("div", { class: "muted small" }, cov.discovery_child.running ? "Discovery is running now." : "Discovery is idle. Leave all boxes unticked to run every source."),
    run ? h("pre", { class: "text small" }, `${run.status} · started ${fmt(run.started_at)} · finished ${fmt(run.finished_at)}\n${run.report || ""}`) : null));
  // coverage grid
  const grid = cov.grid || {};
  box.append(h("h2", null, "Coverage by market and track (latest run)"),
    h("p", { class: "muted small" }, "Each cell: open openings / eligible-or-uncertain / people / source-backed emails. Red = nothing found; every market keeps a row."),
    h("table", { class: "cov" }, h("thead", null, h("tr", null, h("th", null, "Market"), TRACKS.map(t => h("th", null, TRACK_LABEL[t])))),
      h("tbody", null, cov.markets.filter(m => m.enabled).map(m => h("tr", null, h("td", null, `${m.name} (tier ${m.tier})`),
        TRACKS.map(t => { const c = (grid[m.code] || {})[t] || {}; const n = c.jobs || 0;
          return h("td", { class: n === 0 ? "zero" : (c.emails ? "good" : "some"), title: `executed ${c.searches_executed || 0}, suggested ${c.searches_suggested || 0}` },
            `${n} / ${c.eligible_jobs || 0} / ${c.contacts || 0} / ${c.emails || 0}`); }))))));
  box.append(h("h2", null, "Sources"), table([["Kind", r => r.kind], ["Total", r => String(r.n)], ["OK", r => String(r.ok)], ["Failed", r => String(r.failed)], ["Last check", r => fmt(r.last)]], cov.sources));
  box.append(h("details", null, h("summary", null, `Failures (${cov.failures.length})`),
    table([["Kind", r => r.kind], ["Locator", r => r.locator], ["Status", r => `${r.last_status} ${r.last_http || ""}`], ["Error", r => r.last_error || ""], ["When", r => fmt(r.last_checked_at)]], cov.failures)));
  box.append(h("details", null, h("summary", null, `Suggested searches (${cov.suggested.length}) — not executed; open them yourself`),
    table([["Market", r => r.market], ["Track", r => r.track], ["Query", r => r.query], ["Open", r => ext(r.url, "search")]], cov.suggested.slice(0, 200))),
    h("details", null, h("summary", null, `Executed searches (${cov.executed.length})`),
      table([["Market", r => r.market], ["Engine", r => r.engine], ["Query", r => r.query], ["Results", r => String(r.result_count)], ["When", r => fmt(r.at)]], cov.executed)),
    h("ul", { class: "small muted" }, cov.how_to_widen.map(x => h("li", null, x))));
  // add leads
  const urls = h("textarea", { placeholder: "One URL per line: job postings, careers or team pages", class: "short" });
  const jd = h("textarea", { placeholder: "Paste a job description (stored as a lead; addresses in it are not usable until found on a permitted source)", class: "short" });
  const emp = { name: h("input", { placeholder: "Company name" }), domain: h("input", { placeholder: "official domain e.g. example.com" }),
    careers: h("input", { placeholder: "careers page URL (optional)" }), country: h("input", { placeholder: "HQ country code", size: 6 }),
    kind: select([["", "job board (optional)"], ["greenhouse", "Greenhouse"], ["lever", "Lever"], ["ashby", "Ashby"], ["smartrecruiters", "SmartRecruiters"]], "", () => {}),
    token: h("input", { placeholder: "board token" }) };
  box.append(h("h2", null, "Add"), h("div", { class: "split" },
    h("div", { class: "card" }, h("h3", null, "Paste links"), urls, h("button", { onclick: async () => { const r = await act(() => api("/api/leads", { kind: "urls", text: urls.value })); toast(`${r.urls} queued; ${r.rejected.length} rejected`); } }, "Queue for checking")),
    h("div", { class: "card" }, h("h3", null, "Paste a job description"), jd, h("button", { onclick: () => act(() => api("/api/leads", { kind: "jd", text: jd.value }), "Saved as a lead") }, "Save lead"))),
    h("div", { class: "card" }, h("h3", null, "Add a company"), h("div", { class: "row" }, emp.name, emp.domain, emp.careers, emp.country, emp.kind, emp.token,
      h("button", { onclick: () => act(() => api("/api/employers/add", { name: emp.name.value, domain: emp.domain.value || null, careers_url: emp.careers.value || null,
        country: emp.country.value || null, board_kind: emp.kind.value || null, board_token: emp.token.value || null }), "Company added; careers page queued") }, "Add"))));
  box.append(await jobsSection(), await appOnlySection());
  return box;
};

async function jobsSection() {
  const f = S.jobsFilter;
  const qs = new URLSearchParams(Object.entries(f).filter(([k, v]) => v)).toString();
  const data = await api("/api/jobs?" + qs);
  const wrap = h("div", null, h("h2", null, `Openings (${data.total})`));
  const set = (k) => (v) => { S.jobsFilter[k] = v; go("discover"); };
  const search = h("input", { placeholder: "Search title or employer", value: f.q || "", onkeydown: (e) => { if (e.key === "Enter") set("q")(e.target.value); } });
  wrap.append(h("div", { class: "row" }, search,
    select([["", "any market"], ["IN", "India"], ["AE", "UAE"], ["SG", "Singapore"], ["SE", "Sweden"], ["RU", "Russia"], ["WW", "Worldwide remote"], ["DE", "Germany"], ["GB", "UK"], ["IE", "Ireland"], ["NL", "Netherlands"], ["US", "US"]], f.market, set("market")),
    select([["", "any track"], ...TRACKS.map(t => [t, TRACK_LABEL[t]])], f.track, set("track")),
    select([["", "any eligibility"], ["eligible", "eligible"], ["stretch", "stretch"], ["uncertain", "uncertain"], ["mismatch", "mismatch"]], f.eligibility, set("eligibility")),
    select([["", "any sponsorship"], ["explicit_sponsored", "sponsored"], ["unclear", "unclear"], ["explicit_no", "no sponsorship"], ["local_rights_only", "local rights only"], ["not_applicable", "n/a"]], f.sponsorship, set("sponsorship")),
    select([["", "any age"], ["7", "≤7 days"], ["14", "≤14 days"], ["30", "≤30 days"]], f.fresh, set("fresh")),
    select([["", "all"], ["1", "exploratory only"]], f.exploratory, set("exploratory"))));
  wrap.append(table([["Posted", r => fmt(r.posted_at)], ["Title", r => r.title], ["Employer", r => r.employer],
    ["Where", r => [r.primary_city, r.primary_country, r.remote_scope].filter(Boolean).join(" · ")], ["Track", r => TRACK_LABEL[r.track] || r.track || "—"],
    ["Eligibility", r => h("span", null, eligChip(r.eligibility), r.sponsorship !== "not_applicable" ? chip(r.sponsorship) : null, r.exploratory ? chip("exploratory", "warn") : null, r.portal_only ? chip("portal only", "bad") : null)],
    ["People", r => String(r.contacts)]], data.rows, r => openJob(r.id)));
  return wrap;
}

async function appOnlySection() {
  const d = await api("/api/application_only?limit=30");
  return h("div", null, h("h2", null, "Best opportunities with no usable email (apply officially)"),
    table([["Job", r => r.title], ["Employer", r => r.employer_name], ["Track", r => TRACK_LABEL[r.track] || r.track], ["Score", r => String(r.score.total)],
      ["Next step", r => ext(r.apply_url || r.canonical_url, "Official application")]], d.rows, r => openJob(r.id)));
}

async function openJob(id) {
  const j = await api("/api/jobs/" + id);
  openDrawer(h("div", null, h("h2", null, j.title), h("div", { class: "muted" }, j.employer),
    h("div", { class: "kv" },
      h("div", null, "Status"), h("div", null, `${j.status} (${j.record_state})`),
      h("div", null, "Locations"), h("div", null, (j.locations || []).map(l => l.raw).join("; ") || "—"),
      h("div", null, "Track"), h("div", null, TRACK_LABEL[j.track] || j.track || "—"),
      h("div", null, "Seniority"), h("div", null, `${j.seniority || "—"}${j.years_required != null ? ` · asks ${j.years_required}+ years` : ""}`),
      h("div", null, "Eligibility"), h("div", null, eligChip(j.eligibility), " ", (j.eligibility_reasons || []).join("; ")),
      h("div", null, "Sponsorship"), h("div", null, j.sponsorship, j.sponsorship_evidence ? ` — “${j.sponsorship_evidence}”` : ""),
      h("div", null, "Relocation"), h("div", null, j.relocation || "not stated", j.relocation_evidence ? ` — “${j.relocation_evidence}”` : ""),
      h("div", null, "Flags"), h("div", null, (j.flags || []).map(f => chip(f.flag, f.flag === "contains_instructions" ? "bad" : "warn"))),
      h("div", null, "Requisition"), h("div", null, j.requisition_id || "—"),
      h("div", null, "Posted"), h("div", null, fmt(j.posted_at)),
      h("div", null, "Source"), h("div", null, ext(j.canonical_url, "posting"), " · ", ext(j.apply_url, "apply")),
      j.portal_only ? h("div", null, "Portal only") : null, j.portal_only ? h("div", null, j.portal_only_evidence) : null),
    j.summary_en ? h("p", { class: "card small" }, "English summary: " + j.summary_en) : null,
    h("div", { class: "row" },
      h("button", { onclick: () => act(() => api(`/api/jobs/${id}/flag`, { action: "save" }), "Saved") }, "Save for later"),
      h("button", { onclick: () => act(() => api(`/api/jobs/${id}/flag`, { action: "applied" }), "Marked as applied (you submitted it)") }, "I applied"),
      h("button", { onclick: async () => { const r = await act(() => api(`/api/jobs/${id}/flag`, { action: "more_like_this" })); S.jobsFilter = { track: r.filter.track, market: r.filter.market }; closeDrawer(); go("discover"); } }, "More like this"),
      h("button", { class: "danger", onclick: () => act(() => api(`/api/jobs/${id}/flag`, { action: "exclude" }), "Job excluded") }, "Exclude job"),
      h("button", { onclick: () => act(() => api(`/api/employers/${j.employer_id}/flag`, { action: "pause", reason: "paused by you" }), "Outreach to this company paused") }, "Pause company"),
      h("button", { onclick: () => act(() => api(`/api/employers/${j.employer_id}/flag`, { action: "unpause" }), "Company resumed") }, "Resume company"),
      h("button", { class: "danger", onclick: () => act(() => api(`/api/employers/${j.employer_id}/flag`, { action: "exclude", reason: "excluded by you" }), "Company excluded and added to do-not-contact") }, "Exclude company")),
    h("h3", null, "People connected to this job"),
    j.contacts.length ? table([["Who", r => r.name || r.label], ["Title", r => r.title || r.function || "—"], ["Route", r => stateChip(r.route_state)], ["Relation", r => r.relation]], j.contacts, r => openPerson(r.id)) : h("p", { class: "muted" }, "No contact route found. Use the official application link."),
    j.duplicates.length ? h("p", { class: "small muted" }, `${j.duplicates.length} duplicate posting(s) merged into this one.`) : null,
    h("h3", null, "Posting text (shown as plain text)"), h("pre", { class: "text" }, j.description || "")));
}

// ------------------------------------------------------------------ people
RENDER.people = async () => {
  const f = S.peopleFilter;
  const d = await api("/api/people?" + new URLSearchParams(Object.entries(f).filter(([k, v]) => v)).toString());
  const set = (k) => (v) => { S.peopleFilter[k] = v; go("people"); };
  return h("div", null, h("h1", null, "People and contact routes"),
    h("p", { class: "muted small" }, Object.entries(d.counts).map(([k, v]) => `${k}: ${v}`).join(" · "),
      " — published = listed by the employer for candidate questions; confirmed = work address with evidence (you decide the purpose); needs review = evidence missing; no email = manual route only; blocked = never sent."),
    h("div", { class: "row" },
      h("input", { placeholder: "Search name, title, employer", value: f.q || "", onkeydown: (e) => { if (e.key === "Enter") set("q")(e.target.value); } }),
      select([["", "any route"], ["published", "published"], ["confirmed", "confirmed"], ["needs_review", "needs review"], ["no_email", "no email"], ["blocked", "blocked"]], f.state, set("state")),
      select([["", "any function"], ["recruiting", "recruiting"], ["manager", "manager"], ["peer", "peer"], ["training_lead", "training lead"], ["unknown", "unknown"]], f.function, set("function")),
      select([["", "people & inboxes"], ["person", "people"], ["inbox", "team inboxes"]], f.kind, set("kind")),
      select([["", "any track"], ...TRACKS.map(t => [t, TRACK_LABEL[t]])], f.track, set("track")),
      h("input", { placeholder: "country code", size: 6, value: f.country || "", onkeydown: (e) => { if (e.key === "Enter") set("country")(e.target.value.toUpperCase()); } })),
    h("p", { class: "small" }, `${d.total} shown (max 200 per page)`),
    table([["Who", r => r.name || r.label], ["Employer", r => r.employer], ["Title / function", r => r.title || r.function || "—"],
      ["Route", r => h("span", null, stateChip(r.route_state), r.route_state === "confirmed" && !r.purpose_approved ? chip("purpose not approved", "warn") : null)],
      ["Address", r => r.email || (r.manual_route_url ? ext(r.manual_route_url, "manual route") : "—")], ["Jobs", r => String(r.jobs)],
      ["Status", r => r.status + (r.last_contacted_at ? " · contacted" : "")], ["Duplicate?", r => r.possible_duplicate_of ? chip("possible duplicate", "warn") : ""]],
      d.rows, r => openPerson(r.id)));
};

async function openPerson(id) {
  const c = await api("/api/people/" + id);
  const outcome = select([["", "Record outcome…"], ["replied", "Replied"], ["interested", "Interested"], ["referral", "Referral offered"], ["interview", "Interview"],
    ["declined", "Declined"], ["out_of_office", "Out of office"], ["bounced", "Bounced"], ["wrong_person", "Wrong person"], ["stop_contacting", "Stop contacting"], ["still_waiting", "Still waiting"]], "", async (v) => {
    if (!v) return; let rd = null; if (v === "out_of_office") rd = prompt("Return date (YYYY-MM-DD), optional") || null;
    const r = await act(() => api(`/api/people/${id}/action`, { action: "outcome", kind: v, return_date: rd }));
    toast(r.effects.join("; ") || "Recorded"); openPerson(id); });
  openDrawer(h("div", null, h("h2", null, c.name || c.label), h("div", { class: "muted" }, `${c.title || c.function || ""} · ${c.employer}`),
    h("div", { class: "kv" },
      h("div", null, "Route"), h("div", null, stateChip(c.route_state), " ", c.permitted_purpose || ""),
      h("div", null, "Address"), h("div", null, c.email || "none published", c.suppressed ? chip("suppressed", "bad") : null),
      h("div", null, "Why"), h("div", null, (c.route_reasons || []).join("; ") || "—"),
      h("div", null, "Missing"), h("div", null, (c.missing_evidence || []).join("; ") || "nothing"),
      h("div", null, "Location / zone"), h("div", null, `${c.location || c.country || "unknown"} · ${c.timezone || "—"} (${c.tz_basis || "no basis"})`),
      h("div", null, "Status"), h("div", null, c.status + (c.last_contacted_at ? ` · last contacted ${fmt(c.last_contacted_at)}` : "")),
      h("div", null, "Manual route"), h("div", null, c.manual_route_url ? ext(c.manual_route_url, "search their professional profile (manual; no automatic messages)") : "—")),
    h("div", { class: "row" },
      ["published", "confirmed"].includes(c.route_state) && c.status === "active" ? h("button", { class: "primary", onclick: async () => { const d = await act(() => api(`/api/people/${id}/action`, { action: "draft" }), "Draft created"); openDraft(d.id); } }, "Draft email") : null,
      c.route_state === "confirmed" && !c.purpose_approved ? h("button", { onclick: () => act(() => api(`/api/people/${id}/action`, { action: "approve_purpose" }), "Purpose approved for this person").then(() => openPerson(id)) }, "This approach suits their role") : null,
      h("button", { onclick: () => act(() => api(`/api/people/${id}/action`, { action: "mark_contacted" }), "Marked as already contacted") }, "Already contacted"),
      c.email ? h("button", { class: "danger", onclick: () => confirm("Suppress this address across all campaigns?") && act(() => api(`/api/people/${id}/action`, { action: "suppress", note: "suppressed by you" }), "Suppressed").then(() => openPerson(id)) }, "Suppress address") : null,
      outcome),
    h("h3", null, "Where the address came from (sealed by the discovery service)"),
    c.evidence.length ? c.evidence.map(ev => h("div", { class: "card small" },
      h("div", null, ext(ev.source_url, ev.source_url), ev.is_current ? chip("bound to this contact", "ok") : null, ev.postings > 1 ? chip(`found in ${ev.postings} postings`) : null),
      h("div", { class: "muted" }, `${ev.method} · retrieved ${fmt(ev.retrieved_at)} · purpose ${ev.context_purpose} · ${ev.sealed_by}`),
      h("pre", { class: "text" }, ev.excerpt), h("div", null, "Recent source checks: ", ev.checks.map(k => chip(`${k.present ? "present" : "REMOVED"} ${fmt(k.checked_at)}`, k.present ? "ok" : "bad"))))) : h("p", { class: "muted" }, "No sealed retrieval. This contact cannot be emailed."),
    h("h3", null, "Jobs"), table([["Job", r => r.title], ["Status", r => r.status], ["Relation", r => r.relation], ["Eligibility", r => eligChip(r.eligibility)]], c.jobs, r => openJob(r.id)),
    h("h3", null, "Timeline"), timeline(c.timeline)));
}

function timeline(t) {
  const rows = [...t.events.map(e => ({ at: e.at, what: `${e.kind}${e.detail ? ": " + e.detail.slice(0, 140) : ""}` })),
    ...t.items.map(i => ({ at: i.scheduled_utc, what: `${i.mode} email “${i.subject}” — ${i.state}${i.state_reason ? " (" + i.state_reason + ")" : ""}` })),
    ...t.applications.map(a => ({ at: a.submitted_on, what: `application ${a.status || ""} (${a.channel || "official"})` })),
    ...t.reminders.map(r => ({ at: r.due_on, what: `reminder: ${r.note}` }))].sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return h("div", null, rows.length ? h("ul", null, rows.map(r => h("li", null, `${fmt(r.at)} — ${r.what}`))) : h("p", { class: "muted" }, "Nothing yet."), h("p", { class: "muted small" }, t.note));
}

// ------------------------------------------------------------------ drafts
RENDER.drafts = async () => {
  const st = S.draftState || "review";
  const d = await api("/api/drafts?state=" + st);
  return h("div", null, h("h1", null, "Draft studio"),
    h("div", { class: "row" }, select([["review", "In review"], ["frozen", "Frozen"], ["scheduled", "Scheduled"], ["sent", "Sent"], ["rejected", "Rejected"]], st, v => { S.draftState = v; go("drafts"); }),
      h("button", { onclick: async () => { const r = await act(() => api("/api/drafts/prepare", { max: 60 })); toast(`${r.created} new draft(s)`); go("drafts"); } }, "Prepare drafts (best route per employer)")),
    table([["Score", r => String(r.score ?? "—")], ["Employer", r => r.employer], ["To", r => r.name || r.contact], ["Job", r => r.job_title || "—"], ["Track", r => TRACK_LABEL[r.track] || "—"],
      ["Subject", r => r.subject], ["Checks", r => h("span", null, r.blocks ? chip(`${r.blocks} blocking`, "bad") : chip("ok", "ok"), r.warns ? chip(`${r.warns} warn`, "warn") : null)]], d.rows, r => openDraft(r.id)));
};

async function openDraft(id) {
  const d = await api("/api/drafts/" + id);
  const settings = S.settingsCache || (S.settingsCache = await api("/api/settings"));
  const subj = h("input", { value: d.subject, class: "wide" });
  const body = h("textarea", null); body.value = d.body;
  const wc = h("span", { class: "muted small" });
  const count = () => { const parts = body.value.split("\n\n"); const core = parts.length > 2 ? parts.slice(1, -1).join(" ") : body.value; wc.textContent = `${(core.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length} words (aim 55–110)`; };
  body.addEventListener("input", count); count();
  const resumeSel = select([["", "No attachment (default)"], ...settings.resumes.map(r => [r.id, `${r.label} — ${r.filename}${r.previewed_at ? "" : " (preview first)"}`])], d.attachment_resume_id || "", () => {});
  const editable = d.state === "review" || d.state === "frozen" || d.state === "scheduled";
  const regen = (variant, purpose) => act(() => api(`/api/drafts/${id}/regenerate`, { variant: variant || null, purpose: purpose || null }), "New version").then(r => openDraft(r.id));
  openDrawer(h("div", null, h("h2", null, "Draft"), h("div", { class: "muted" }, `${d.employer.name} · ${d.contact.name || d.contact.label} · ${d.contact.route_state} · purpose ${d.purpose} · v${d.version}`),
    d.state !== "review" ? h("p", { class: "card alert" }, `This draft is ${d.state}. Saving an edit cancels its pending batch item and returns it to review.`) : null,
    field("Subject", subj), body, wc,
    h("div", { class: "row" }, field("Attachment", resumeSel)),
    h("div", { class: "row" },
      editable ? h("button", { class: "primary", onclick: async () => { const r = await act(() => api(`/api/drafts/${id}/edit`, { subject: subj.value, body: body.value, attachment_resume_id: resumeSel.value || null }), "Saved; checks re-run"); if (r.cancelled_items) toast(`${r.cancelled_items} pending item(s) cancelled; review again`); openDraft(id); } }, "Save edits") : null,
      h("button", { onclick: () => regen("shorter") }, "Shorter"), h("button", { onclick: () => regen("warmer") }, "Warmer"),
      h("button", { onclick: () => regen("direct") }, "More direct"), h("button", { onclick: () => regen("concise") }, "Concise alternative"),
      select([["", "Change the question…"], ["fit", "Fit question (manager)"], ["recruiter_question", "Open requirement (recruiter)"], ["eligibility", "Work-permit question"], ["practical", "Practical question (peer)"], ["training", "Training lead"], ["application_route", "Application route"], ["exploratory", "Exploratory (no vacancy)"]], "", v => v && regen(null, v)),
      h("button", { class: "danger", onclick: () => act(() => api(`/api/drafts/${id}/reject`, {}), "Rejected").then(closeDrawer) }, "Reject")),
    h("h3", null, "Checks"), h("ul", { class: "issues" }, (d.quality.issues || []).map(i => h("li", { class: i.severity }, `${i.severity === "block" ? "Blocking" : "Warning"}: ${i.message}`)),
      !(d.quality.issues || []).length ? h("li", null, "No issues found.") : null),
    (d.quality.missing || []).length ? h("div", { class: "card" }, h("b", null, "Missing to make this stronger: "), d.quality.missing.join("; ")) : null,
    h("h3", null, "Evidence for each claim (internal; not in the email)"),
    table([["Claim", r => r.claim], ["Kind", r => r.kind], ["Source", r => r.source && String(r.source).startsWith("http") ? ext(r.source, "source") : (r.source || "")], ["Excerpt", r => r.excerpt || ""]], d.evidence_panel),
    d.score_breakdown ? h("div", { class: "card small" }, h("b", null, `Score ${d.score_breakdown.total}/100 `), Object.entries(d.score_breakdown.parts).map(([k, v]) => `${k} ${v}/${d.score_breakdown.weights[k]}`).join(" · "),
      h("div", null, "Strongest: " + d.score_breakdown.strongest), h("div", null, "Biggest uncertainty: " + d.score_breakdown.uncertainty)) : null,
    d.history.length ? h("details", null, h("summary", null, `Edit history (${d.history.length})`), d.history.map(x => h("div", { class: "card small" }, `v${x.version} · ${x.edited_by} · ${fmt(x.created_at)}`, h("pre", { class: "text" }, x.subject + "\n\n" + x.body)))) : null));
}

// ------------------------------------------------------------------ review & schedule
RENDER.review = async () => {
  const [q, all, bl] = await Promise.all([api("/api/review"), api("/api/drafts?state=review"), api("/api/batches")]);
  const live = STATUS && STATUS.gmail.live_mode;
  const rows = all.rows.sort((a, b) => (a.employer || "").localeCompare(b.employer || "") || (b.score || 0) - (a.score || 0));
  S.sel = new Set([...S.sel].filter(id => rows.some(r => r.id === id)));   // a filter change never selects hidden rows
  let mode = "simulation";
  const out = h("div");
  const counter = h("span", { class: "small" });
  const updCount = () => { counter.textContent = `${S.sel.size} selected (nothing is preselected)`; };
  const tbl = table([["", r => h("input", { type: "checkbox", checked: S.sel.has(r.id), "aria-label": "select", onchange: (e) => { e.target.checked ? S.sel.add(r.id) : S.sel.delete(r.id); updCount(); e.target.closest("tr").classList.toggle("sel", e.target.checked); } })],
    ["Employer", r => r.employer], ["To", r => r.name || r.contact], ["Track", r => TRACK_LABEL[r.track] || "—"], ["Subject", r => r.subject], ["Score", r => String(r.score ?? "—")],
    ["Checks", r => h("span", null, r.blocks ? chip(`${r.blocks} blocking`, "bad") : chip("ok", "ok"), r.warns ? chip(`${r.warns} warn`, "warn") : null)],
    ["Preview", r => h("button", { onclick: () => openDraft(r.id) }, "Open")]], rows, null, { rowClass: (r, i) => (S.sel.has(r.id) ? "sel" : "") + (i === S.focus ? " focus" : "") });
  tbl.addEventListener("keydown", () => {});
  document.onkeydown = (e) => {
    if (S.view !== "review" || ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
    const trs = tbl.querySelectorAll("tbody tr"); if (!trs.length) return;
    if (e.key === "j" || e.key === "k") { trs[S.focus] && trs[S.focus].classList.remove("focus"); S.focus = Math.max(0, Math.min(trs.length - 1, S.focus + (e.key === "j" ? 1 : -1))); trs[S.focus].classList.add("focus"); trs[S.focus].scrollIntoView({ block: "nearest" }); }
    if (e.key === "x") { const cb = trs[S.focus].querySelector("input[type=checkbox]"); cb.checked = !cb.checked; cb.dispatchEvent(new Event("change")); }
    if (e.key === "o") { openDraft(rows[S.focus].id); }
  };
  updCount();
  const planBox = h("div");
  out.append(h("h1", null, "Review & schedule"),
    h("p", { class: "muted small" }, "Keyboard: ", h("span", { class: "kbd" }, "j"), "/", h("span", { class: "kbd" }, "k"), " move · ", h("span", { class: "kbd" }, "x"), " select · ", h("span", { class: "kbd" }, "o"), " open. ",
      `Queue target: two per track (${Object.entries(q.track_counts).map(([k, v]) => `${TRACK_LABEL[k]} ${v}`).join(", ")}).`),
    h("div", { class: "row" },
      h("button", { onclick: async () => { const r = await act(() => api("/api/drafts/prepare", { max: 60 })); toast(`${r.created} new draft(s)`); go("review"); } }, "Prepare drafts"),
      h("button", { onclick: () => { q.queue.forEach(x => S.sel.add(x.id)); go("review"); } }, "Select the 10-item review queue"),
      h("button", { onclick: () => { S.sel.clear(); go("review"); } }, "Clear selection"),
      select([["simulation", "Simulation (fake transport)"], ...(live ? [["live", "LIVE (Gmail)"]] : [])], mode, v => { mode = v; }),
      counter,
      h("button", { onclick: async () => {
        const p = await act(() => api("/api/schedule/preview", { draft_ids: [...S.sel], mode }));
        planBox.replaceChildren(h("h2", null, "Schedule preview (not binding)"),
          h("p", { class: "small" }, `Sender: ${p.sender_account}. Limits: ${p.limits.daily_cap}/day, ${p.limits.hourly_cap}/hour, ${p.limits.min_spacing_minutes} min spacing, ${p.limits.employer_cooldown_days}-day employer cooldown. Per day: ${Object.entries(p.per_day).map(([d, n]) => `${d}: ${n}`).join(", ") || "—"}`),
          table([["To", r => r.to], ["Who", r => r.contact], ["Employer", r => r.employer], ["Your time (IST)", r => r.user_local], ["Their time", r => r.recipient_local], ["Window (theirs)", r => r.window_recipient_local], ["Zone basis", r => r.tz_basis + (r.tz_certain ? "" : " ⚠")]], p.included),
          p.excluded.length ? h("div", { class: "card" }, h("h3", null, `Excluded (${p.excluded.length})`), h("ul", null, p.excluded.map(e => h("li", null, `${e.contact || e.draft_id} · ${e.employer || ""}: ${e.reasons.map(r => r.message).join("; ")}`)))) : null);
      } }, "Preview schedule"),
      h("button", { class: "primary", onclick: async () => { const v = await act(() => api("/api/batches/freeze", { draft_ids: [...S.sel], mode })); S.sel.clear(); showFreeze(v); } }, "Freeze selected for approval")),
    planBox, tbl,
    h("h2", null, "Batches"), table([["Batch", r => r.id], ["Mode", r => r.mode], ["State", r => r.state], ["Created", r => fmt(r.created_at)], ["Items", r => Object.entries(r.counts).map(([k, v]) => `${k}: ${v}`).join(", ")]], bl.rows, r => openBatch(r.id)));
  return out;
};

async function openBatch(id) { showFreeze(await api("/api/batches/" + id)); }

function showFreeze(v) {
  const b = v.batch;
  const ack = h("input", { type: "checkbox", id: "ack" });
  const approveBtn = h("button", { class: "primary", disabled: true, onclick: async () => {
    await act(() => api(`/api/batches/${b.id}/approve`, { freeze_digest: b.freeze_digest, confirm_count: b.item_count }), "Approved. The sender will dispatch each item only inside its window.");
    openBatch(b.id); refreshStatus(); } }, v.action_label || "Approved");
  ack.addEventListener("change", () => { approveBtn.disabled = !ack.checked; });
  openDrawer(h("div", null, h("h2", null, b.state === "frozen" ? "Frozen batch — awaiting your approval" : `Batch ${b.state}`),
    h("div", { class: "kv" }, h("div", null, "Batch"), h("div", null, b.id), h("div", null, "Mode"), h("div", null, b.mode === "live" ? "LIVE — real Gmail" : "Simulation — fake transport, nothing is delivered"),
      h("div", null, "Sender account"), h("div", null, b.sender_account), h("div", null, "Items"), h("div", null, String(b.item_count)),
      h("div", null, "Approve before"), h("div", null, fmt(b.approve_by)), h("div", null, "Digest"), h("div", { class: "small" }, b.freeze_digest)),
    h("ul", { class: "small muted" }, v.notes.map(n => h("li", null, n))),
    b.exclusions.length ? h("div", { class: "card" }, h("h3", null, `Not included (${b.exclusions.length})`), h("ul", null, b.exclusions.map(e => h("li", null, `${e.contact || e.draft_id}: ${e.reasons.map(r => r.message).join("; ")}`)))) : null,
    v.items.map(it => h("div", { class: "freeze-item" },
      h("div", { class: "kv" }, h("div", null, `#${it.seq} To`), h("div", null, h("b", null, it.to_addr)), h("div", null, "Contact"), h("div", null, it.contact_name),
        h("div", null, "Employer · job"), h("div", null, `${it.employer_name} · ${it.job_title || "—"}`), h("div", null, "Address source"), h("div", null, ext(it.source_url, "sealed source")),
        h("div", null, "Scheduled (you)"), h("div", null, it.scheduled_user_local), h("div", null, "Scheduled (them)"), h("div", null, `${it.scheduled_recipient_local} · window ${it.window_recipient_local}`),
        h("div", null, "Zone basis"), h("div", null, it.tz_basis), h("div", null, "Links"), h("div", null, it.links.length ? it.links.join(", ") : "none"),
        h("div", null, "Attachment"), h("div", null, it.attachment), h("div", null, "State"), h("div", null, `${it.state}${it.state_reason ? " — " + it.state_reason : ""}`)),
      h("div", { class: "mail" }, `Subject: ${it.subject}\n\n${it.body}`),
      ["scheduled", "pending_approval"].includes(it.state) ? h("button", { class: "danger", onclick: () => act(() => api(`/api/items/${it.id}/cancel`, { reason: "cancelled by you" }), "Item cancelled").then(() => openBatch(b.id)) }, "Cancel this item") : null)),
    b.state === "frozen" ? h("div", { class: "card" }, h("label", null, ack, " I have read every message above, including the exact To address, subject, body, attachment and times."), h("div", { class: "row mt" }, approveBtn)) : null,
    ["frozen", "approved"].includes(b.state) ? h("button", { class: "danger", onclick: () => confirm("Cancel every pending item in this batch?") && act(() => api(`/api/batches/${b.id}/cancel`, { reason: "cancelled by you" }), "Batch cancelled").then(() => openBatch(b.id)) }, "Cancel batch") : null));
}

// ------------------------------------------------------------------ conversations
RENDER.conversations = async () => {
  const d = await api("/api/inbox_check");
  const kinds = [["replied", "Replied"], ["interested", "Interested"], ["referral", "Referral"], ["interview", "Interview"], ["declined", "Declined"], ["out_of_office", "Out of office"], ["bounced", "Bounced"], ["wrong_person", "Wrong person"], ["stop_contacting", "Stop"], ["still_waiting", "Still waiting"]];
  return h("div", null, h("h1", null, "Conversations & inbox check"), h("p", { class: "card" }, d.note),
    d.unknown.length ? h("div", { class: "card alert" }, h("h2", null, `Unknown — check Sent (${d.unknown.length})`), h("p", { class: "small" }, "These may or may not have reached Gmail. ReachDesk will never retry them automatically."),
      table([["To", r => r.to_addr], ["Who", r => r.contact_name], ["Subject", r => r.subject], ["Gmail", r => ext("https://mail.google.com/mail/u/0/#search/" + encodeURIComponent(`in:sent to:${r.to_addr}`), "search Sent")],
        ["Result", r => h("span", null, h("button", { onclick: () => act(() => api(`/api/items/${r.id}/reconcile`, { found_in_sent: true }), "Marked as sent").then(() => go("conversations")) }, "Found in Sent"),
          h("button", { onclick: () => act(() => api(`/api/items/${r.id}/reconcile`, { found_in_sent: false }), "Marked as not sent; needs a new approval").then(() => go("conversations")) }, "Not in Sent"))]], d.unknown)) : null,
    d.missed.length ? h("div", { class: "card" }, h("h2", null, `Missed windows (${d.missed.length})`), h("p", { class: "small muted" }, "Back in review. A new time needs a fresh approval; there is no catch-up burst."),
      table([["To", r => r.to_addr], ["Who", r => r.contact_name], ["Employer", r => r.employer_name], ["Window ended", r => fmt(r.window_end_utc)]], d.missed)) : null,
    h("h2", null, `People you have emailed (${d.rows.length})`),
    table([["Who", r => r.name || r.label], ["Employer", r => r.employer], ["Last sent", r => `${fmt(r.last_sent)} (${r.mode})`], ["Business days", r => String(r.business_days_since ?? "—")],
      ["Gmail search", r => h("span", null, ext(r.gmail_link, "open"), " ", h("code", { class: "small" }, r.gmail_search))],
      ["Last recorded", r => r.last_outcome ? `${r.last_outcome.kind} ${fmt(r.last_outcome.at)}` : "unknown"],
      ["Record", r => select([["", "Record…"], ...kinds], "", async (v) => { if (!v) return; const res = await act(() => api(`/api/people/${r.id}/action`, { action: "outcome", kind: v })); toast(res.effects.join("; ") || "Recorded"); go("conversations"); })],
      ["Follow-up", r => r.follow_up_suggested ? h("button", { onclick: async () => { const dd = await act(() => api(`/api/people/${r.id}/action`, { action: "follow_up" }), "Follow-up draft created (needs a new approval)"); openDraft(dd.id); } }, "Draft one follow-up") : h("span", { class: "muted small" }, "—")]],
      d.rows, r => openPerson(r.id)),
    h("p", { class: "muted small" }, "Follow-ups are off by default. When on, at most one brief follow-up is suggested after 5–7 business days, and only after you check your inbox and approve it in a new batch."));
};

// ------------------------------------------------------------------ results
RENDER.results = async () => {
  const r = await api("/api/results");
  const metrics = ["companies_checked", "employers_in_registry", "distinct_openings", "open_openings", "people_identified", "team_inboxes", "exact_emails_retrieved",
    "eligible_contacts", "needs_review_contacts", "no_email_routes", "drafts", "approved_items", "pending", "accepted_by_gmail", "accepted_simulated", "blocked_or_withheld",
    "unknown", "bounces", "known_human_replies", "positive_replies", "referrals", "interviews", "applications_recorded", "missing_outcome_data"];
  return h("div", null, h("h1", null, "Results"), h("p", { class: "muted small" }, `Observation period ${fmt(r.observation_period.from)} – ${fmt(r.observation_period.to)}.`),
    h("div", { class: "grid" }, metrics.map(m => h("div", { class: "card" }, h("div", { class: "muted small" }, m.replace(/_/g, " ")), h("div", { class: "big" }, String(r[m]))))),
    h("div", { class: "card" }, `Known replies per unique person contacted: ${r.reply_rate.numerator} / ${r.reply_rate.denominator}` + (r.reply_rate.rate != null ? ` = ${(r.reply_rate.rate * 100).toFixed(1)}%` : " (no denominator yet)")),
    h("ul", { class: "small" }, r.notes.map(n => h("li", null, n))),
    h("h2", null, "By track and country"), table([["Track", x => x.track || "—"], ["Country", x => x.country], ["Contacted", x => String(x.contacted)], ["Replied", x => String(x.replied)]], r.by_track_country),
    h("h2", null, "By source (yield per hour of fetching)"), table([["Source", x => x.kind], ["Sources", x => String(x.sources)], ["Jobs", x => String(x.jobs || 0)], ["Emails", x => String(x.emails || 0)], ["Fetch seconds", x => String(x.seconds || 0)], ["Emails/hour", x => String(x.emails_per_hour_of_fetching ?? "—")]], r.by_source),
    h("h2", null, "By recipient type"), table([["Function", x => x.function || "—"], ["Kind", x => x.kind], ["Contacted", x => String(x.contacted)]], r.by_recipient_type),
    h("h2", null, "Suggestions this week"), h("ul", null, r.suggestions.map(s => h("li", null, s))),
    h("p", { class: "muted small" }, "Suggestions never change live rules."),
    h("div", { class: "row" }, ["jobs", "contacts", "employers", "results"].map(t => ext(`/api/export/${t}.csv`, `Export ${t} CSV`))));
};

// ------------------------------------------------------------------ settings
RENDER.settings = async () => {
  const s = S.settingsCache = await api("/api/settings");
  const st = s.settings;
  const save = (k, v) => act(() => api("/api/settings", { key: k, value: v }), "Saved").then(() => { S.settingsCache = null; });
  const num = (k, label) => { const i = h("input", { type: "number", min: 0, value: st[k], class: "num" }); return field(label, h("span", null, i, h("button", { onclick: () => save(k, parseInt(i.value, 10)) }, "Save"))); };
  const box = h("div", null, h("h1", null, "Settings"));
  // profile
  box.append(h("h2", null, "Profile fact bank"),
    h("p", { class: "muted small" }, `Seeded from your brief (19 Dec 2026). Only facts with “May appear in emails” on are used. Profile confirmed for live use: ${st.profile_confirmed_at ? fmt(st.profile_confirmed_at) : "not yet"}.`),
    table([["Fact", f => { const i = h("input", { value: f.claim, class: "wide" }); return h("div", null, h("div", { class: "small muted" }, `${f.label} · ${f.category} · ${f.status}`), i,
        h("button", { onclick: () => act(() => api(`/api/facts/${f.id}`, { claim: i.value }), "Fact updated (date refreshed)") }, "Save")); }],
      ["Evidence", f => h("span", { class: "small" }, f.evidence || "")], ["Last confirmed", f => f.last_confirmed || "—"],
      ["May appear in emails", f => h("input", { type: "checkbox", checked: !!f.may_appear, onchange: (e) => act(() => api(`/api/facts/${f.id}`, { may_appear: e.target.checked }), "Updated") })]], s.facts),
    h("div", { class: "row" }, h("button", { class: "primary", onclick: () => act(() => api("/api/profile/confirm", {}), "Profile confirmed for live use") }, "I have reviewed these facts (required before the first live batch)")));
  const resFile = h("input", { type: "file", accept: ".pdf,.docx,.txt,.md" });
  box.append(h("h3", null, "Import a résumé (proposes facts; never adds them silently)"), h("div", { class: "row" }, resFile,
    h("button", { onclick: async () => { const f = resFile.files[0]; if (!f) return; const b64 = await fileB64(f); const r = await act(() => api("/api/resume_import", { filename: f.name, data_b64: b64 })); toast(`${r.candidates.length} candidate(s) to review`); go("settings"); } }, "Read résumé")),
    s.candidates.length ? table([["Candidate", c => c.claim], ["Matches", c => c.matched_fact_id || "—"], ["Conflict", c => c.conflict ? chip(c.conflict, "bad") : ""],
      ["", c => h("span", null, h("button", { onclick: () => act(() => api(`/api/candidates/${c.id}`, { action: "accept" }), "Added with email use OFF").then(() => go("settings")) }, "Accept"), h("button", { onclick: () => act(() => api(`/api/candidates/${c.id}`, { action: "reject" })).then(() => go("settings")) }, "Reject"))]], s.candidates) : null);
  const pdf = h("input", { type: "file", accept: ".pdf" }), pdfLabel = h("input", { placeholder: "label e.g. Backend CV" });
  box.append(h("h3", null, "Résumé versions for optional attachments"), h("p", { class: "muted small" }, "No attachment is ever added by default. Preview the text before a version can be included."),
    h("div", { class: "row" }, pdf, pdfLabel, h("button", { onclick: async () => { const f = pdf.files[0]; if (!f) return; const b64 = await fileB64(f); await act(() => api("/api/resumes", { filename: f.name, data_b64: b64, label: pdfLabel.value || f.name }), "Stored locally"); go("settings"); } }, "Add PDF")),
    table([["Label", r => r.label], ["File", r => r.filename], ["SHA-256", r => r.sha256.slice(0, 16) + "…"], ["Previewed", r => r.previewed_at ? fmt(r.previewed_at) : "no"],
      ["", r => h("button", { onclick: async () => { const t = await api(`/api/resumes/${r.id}/text`); openDrawer(h("div", null, h("h2", null, r.filename), h("pre", { class: "text" }, t.text),
        h("button", { class: "primary", onclick: () => act(() => api(`/api/resumes/${r.id}/previewed`, {}), "Marked as previewed").then(closeDrawer) }, "I have checked this file"))); } }, "Preview")]], s.resumes));
  // voice
  const v = s.voice;
  const samples = h("textarea", { placeholder: "Paste two or three emails you wrote, separated by a line with ---. Remove private details first.", class: "medium" });
  const vf = {}; ["greeting_named", "greeting_inbox", "sign_off", "signature_full", "signature_short"].forEach(k => vf[k] = h("input", { value: v[k] || "" }));
  const contr = h("input", { type: "checkbox", checked: !!v.contractions }), decl = h("input", { type: "checkbox", checked: v.decline_line !== false });
  box.append(h("h2", null, "Voice"), h("p", { class: "small" }, `Current style: ${v.style_name}. ${v.notes || ""}`),
    h("div", { class: "row" }, select([["", "Choose a sample style…"], ["warm_direct", "Warm and direct"], ["brief", "Brief"], ["formal", "More formal"]], "", p => p && act(() => api("/api/voice", { preset: p }), "Style applied").then(() => go("settings")))),
    samples, h("button", { onclick: () => act(() => api("/api/voice", { samples: samples.value.split(/\n---+\n/) }), "Style inferred (only settings are stored, not your text)").then(() => go("settings")) }, "Infer my style"),
    h("div", { class: "grid" }, Object.entries(vf).map(([k, i]) => field(k.replace(/_/g, " "), i)), field("contractions (I'm)", contr), field("easy way to decline", decl)),
    h("button", { onclick: () => act(() => api("/api/voice", { profile: { ...Object.fromEntries(Object.entries(vf).map(([k, i]) => [k, i.value])), contractions: contr.checked, decline_line: decl.checked } }), "Voice saved") }, "Save voice"),
    field("Learn from my approved edits", h("input", { type: "checkbox", checked: !!st.learn_from_edits, onchange: (e) => save("learn_from_edits", e.target.checked) })));
  // sending
  const ws = h("input", { value: st.work_hours_local.start, size: 5 }), we = h("input", { value: st.work_hours_local.end, size: 5 });
  box.append(h("h2", null, "Sending limits and hours"),
    h("p", { class: "muted small" }, "Ceilings are maximums, never targets. Gmail's own quota is not a reason to send more. Confirm these before the first live batch."),
    h("div", { class: "grid" }, num("daily_cap", "Daily ceiling"), num("hourly_cap", "Hourly ceiling"), num("min_spacing_minutes", "Minutes between sends"), num("employer_cooldown_days", "Employer cooldown (days)"),
      num("evidence_max_age_days", "Re-check sources older than (days)"), num("approval_max_days", "Approval lifetime (days)"),
      field("Recipient working hours", h("span", null, ws, "–", we, h("button", { onclick: () => save("work_hours_local", { start: ws.value, end: we.value }) }, "Save"))),
      field("Ceilings confirmed", h("input", { type: "checkbox", checked: !!st.caps_confirmed, onchange: (e) => save("caps_confirmed", e.target.checked) })),
      field("Follow-ups enabled", h("input", { type: "checkbox", checked: !!st.follow_ups_enabled, onchange: (e) => save("follow_ups_enabled", e.target.checked) }))));
  // markets
  box.append(h("h2", null, "Countries and markets"), table([["Market", m => `${m.name} (${m.code})`], ["Tier", m => String(m.tier)],
    ["Enabled", m => h("input", { type: "checkbox", checked: !!m.enabled, onchange: (e) => act(() => api(`/api/markets/${m.code}`, { enabled: e.target.checked }), "Saved") })],
    ["Cities", m => JSON.parse(m.cities || "[]").join(", ")], ["Local terms", m => JSON.parse(m.local_terms || "[]").join(", ")]], s.markets.filter(m => m.code !== "WW").concat(s.markets.filter(m => m.code === "WW"))));
  const addCc = h("input", { placeholder: "country code e.g. NO", size: 6 });
  box.append(h("div", { class: "row" }, addCc, h("button", { onclick: () => act(() => api(`/api/markets/${addCc.value.toUpperCase()}`, { enabled: true }), "Market added").then(() => go("settings")) }, "Add country")));
  // suppression
  const sk = select([["company", "company"], ["domain", "domain"], ["address", "address"]], "company", () => {}), sv = h("input", { placeholder: "value" }), sr = h("input", { placeholder: "reason" });
  box.append(h("h2", null, "Do-not-contact list"), h("p", { class: "muted small" }, "Starts with your current employer. Survives imports, merges and restores. Deleting data never re-enables contact."),
    h("div", { class: "row" }, sk, sv, sr, h("button", { onclick: () => act(() => api("/api/suppressions", { kind: sk.value, value: sv.value, reason: sr.value || "added by you" }), "Added").then(() => go("settings")) }, "Add")),
    table([["Kind", x => x.kind], ["Value", x => x.display], ["Reason", x => x.reason], ["Source", x => x.source], ["Added", x => fmt(x.created_at)]], s.suppressions));
  // rules
  box.append(h("h2", null, "Outreach rules by region (research notes, not legal advice)"),
    h("p", { class: "muted small" }, "Live sending to a region stays off until you read and confirm its note. Re-check the official links; rules change."),
    s.policies.map(p => h("div", { class: "card" }, h("div", { class: "row" }, h("b", null, p.region), chip(p.user_confirmed_at ? "confirmed by you" : "needs your confirmation", p.user_confirmed_at ? "ok" : "warn"),
      h("span", { class: "muted small" }, `last checked ${p.last_checked || "not yet"}`)), h("p", { class: "small" }, p.rationale),
      p.restrictions ? h("p", { class: "small" }, "Restrictions: " + p.restrictions) : null, p.notices ? h("p", { class: "small" }, "Notices: " + p.notices) : null,
      h("div", { class: "small" }, p.sources.map(u => h("div", null, ext(u)))),
      h("label", { class: "small" }, h("input", { type: "checkbox", checked: !!p.user_confirmed_at, onchange: (e) => act(() => api(`/api/policies/${p.region}/confirm`, { confirmed: e.target.checked }), "Saved") }), " I have read this note and the linked sources"))));
  // connection
  const gs = await api("/api/gmail/status");
  box.append(h("h2", null, "Gmail connection and live mode"),
    h("div", { class: "card" }, h("div", null, "Account: " + (gs.account || "not connected")), h("div", { class: "small" }, "Scopes: " + (gs.scopes.join(", ") || "none")),
      h("div", { class: "small" }, "OS credential store available: " + (gs.secure_store ? "yes" : "NO — persistent sending stays disabled")),
      h("ul", { class: "small" }, gs.explain.map(x => h("li", null, x))),
      h("div", { class: "row" }, h("button", { onclick: () => act(() => api("/api/gmail/connect", {}), "Your browser will open Google sign-in (sender process)") }, "Connect Gmail"),
        h("button", { onclick: () => confirm("Disconnect Gmail? Pending live items will be invalidated.") && act(() => api("/api/gmail/disconnect", {}), "Disconnecting") }, "Disconnect"),
        h("button", { class: "danger", onclick: () => confirm("Revoke ReachDesk's Google access?") && act(() => api("/api/gmail/revoke", {}), "Revoking") }, "Revoke access")),
      h("div", { class: "row mt" }, h("label", null, h("input", { type: "checkbox", checked: gs.live_mode, onchange: (e) => act(() => api("/api/controls/live_mode", { on: e.target.checked }), e.target.checked ? "Live mode ON. Existing simulation approvals stay simulations." : "Live mode off").catch(() => go("settings")) }), " Live mode (needs Gmail, confirmed ceilings, confirmed profile and confirmed Gmail rules)")),
      h("div", { class: "row" }, h("button", { onclick: () => act(() => api("/api/sender/start", {}), "Simulation sender started") }, "Start simulation sender"),
        h("button", { onclick: () => act(() => api("/api/sender/start_live", {}), "Live sender started") }, "Start live sender"),
        h("button", { class: "danger", onclick: () => act(() => api("/api/sender/stop", {}), "Sender stopped") }, "Stop sender"))));
  // optional services
  box.append(h("h2", null, "Optional services (off by default, zero budget)"),
    h("p", { class: "small" }, "Model adapter: ", st.model_adapter.enabled ? "ON" : "off", ". Contact enrichment (Hunter): ", st.enrichment.hunter.enabled ? "ON" : "off", `, budget ${st.enrichment.hunter.budget_credits} credits. Search API: `, st.search_api.enabled ? "ON" : "off",
      ". Nothing is bought, no trial is started, and there is no silent fallback to a paid service. See docs/SOURCES.md before enabling anything."));
  // data
  const restoreFile = h("input", { type: "file", accept: ".json" }), impFile = h("input", { type: "file", accept: ".json,.csv" }), impOut = h("pre", { class: "text small" });
  box.append(h("h2", null, "Backups, import and privacy"), h("p", { class: "muted small" }, `Your data folder: ${s.home}`),
    h("div", { class: "row" }, h("button", { onclick: async () => { const r = await act(() => api("/api/backup", {})); toast("Backup written: " + r.path); } }, "Write backup"),
      h("button", { onclick: async () => { const r = await act(() => api("/api/backup", { redacted: true })); toast("Redacted export: " + r.path); } }, "Redacted export (for another AI account)"),
      restoreFile, h("button", { onclick: async () => { const f = restoreFile.files[0]; if (!f) return; const b64 = await fileB64(f); const p = await act(() => api("/api/restore/preview", { data_b64: b64 }));
        if (confirm(`Restore preview:\n${JSON.stringify(p.tables, null, 1).slice(0, 1500)}\nIgnored: ${p.ignored.join("; ")}\nApply? (a snapshot is taken first)`)) { const r = await act(() => api("/api/restore/apply", { token: p.token })); toast(r.note); } } }, "Restore…")),
    h("div", { class: "row" }, impFile, h("button", { onclick: async () => { const f = impFile.files[0]; if (!f) return; const b64 = await fileB64(f); const r = await act(() => api("/api/import/inspect", { filename: f.name, data_b64: b64 })); impOut.textContent = JSON.stringify(r, null, 1).slice(0, 4000); } }, "Inspect ApplyDesk/CSV file"),
      h("button", { onclick: async () => { const f = impFile.files[0]; if (!f) return; const b64 = await fileB64(f); const r = await act(() => api("/api/import/apply", { filename: f.name, data_b64: b64 }), "Imported (original file untouched)"); impOut.textContent = JSON.stringify(r, null, 1); go("settings"); } }, "Import")),
    impOut,
    s.imports.length ? table([["Import", x => `${x.kind} ${x.filename || ""}`], ["When", x => fmt(x.created_at)], ["Summary", x => x.summary], ["", x => x.undone_at ? "undone" : h("button", { onclick: () => confirm("Undo this import? (suppressions added since are kept)") && act(() => api(`/api/import/${x.id}/undo`, {}), "Undone").then(() => go("settings")) }, "Undo")]], s.imports) : null,
    h("div", { class: "row" }, h("button", { onclick: () => act(() => api("/api/privacy/purge", { what: "closed_jobs" })).then(r => toast(`${r.deleted} removed. ${r.note}`)) }, `Delete closed jobs older than ${st.retention_days.closed_jobs} days`),
      h("button", { onclick: () => act(() => api("/api/privacy/purge", { what: "inactive_contacts" })).then(r => toast(`${r.deleted} removed. ${r.note}`)) }, `Delete uncontacted people older than ${st.retention_days.inactive_contacts} days`),
      h("button", { onclick: async () => { const a = await api("/api/audit?limit=300"); openDrawer(h("div", null, h("h2", null, "Audit history"), table([["When", x => fmt(x.at)], ["Actor", x => x.actor], ["Action", x => x.action], ["Entity", x => `${x.entity || ""} ${x.entity_id || ""}`], ["Detail", x => (x.detail || "").slice(0, 160)]], a.rows))); } }, "View audit history")));
  return box;
};

function fileB64(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = rej; r.readAsDataURL(file); });
}

boot().catch(e => { document.getElementById("main").replaceChildren(h("p", { class: "card alert" }, "Not signed in. Open ReachDesk with the sign-in link printed by the launcher. (" + e.message + ")")); });
