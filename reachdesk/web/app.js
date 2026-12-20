"use strict";
// ReachDesk UI. Everything is rendered with DOM APIs and textContent; source HTML is never rendered.
// append/replaceChildren would turn null into the text "null"; drop empty values instead.
for (const name of ["append", "replaceChildren"]) {
  const orig = Element.prototype[name];
  Element.prototype[name] = function (...kids) { return orig.apply(this, kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)); };
}
const S = { csrf: null, view: "find", sel: new Set(), focus: 0, tz: "Asia/Kolkata", jobsFilter: {}, peopleFilter: {},
  findFilter: { view: "", page: 1 }, findSel: new Set(), remoteFilter: { page: 1 }, findForm: null };
const VIEWS = [["find", "Find people"], ["remote", "Remote from India"], ["today", "Today"], ["people", "People"],
  ["drafts", "Draft studio"], ["review", "Review & schedule"], ["conversations", "Conversations"], ["results", "Results"],
  ["jobs", "Job search (optional)"], ["settings", "Settings"]];
const TRACKS = ["software", "qa", "support", "data", "training"];
const TRACK_LABEL = { software: "Software", qa: "QA & testing", support: "Tech support", data: "Data & analytics", training: "Training" };
const LABELS = { india_supported: "India explicitly supported", worldwide: "Worldwide stated", india_unclear: "India eligibility unclear", india_excluded: "India excluded" };
const labelChip = (l) => l ? chip(LABELS[l] || l, { india_supported: "ok", worldwide: "ok", india_unclear: "warn", india_excluded: "bad" }[l]) : chip("not a remote lead");
const classChip = (c) => chip({ published: "published", provider_reported: "provider-reported", inferred: "inferred (not used)", unavailable: "unavailable", blocked: "blocked" }[c || "unavailable"] || c,
  { published: "ok", provider_reported: "warn", inferred: "bad", unavailable: "", blocked: "bad" }[c || "unavailable"]);
const VIEW_LABEL = { india: "India", overseas: "Overseas (relocation)", remote: "Remote from India" };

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
  const raw = location.hash.replace("#", ""); const hash = raw === "discover" ? "jobs" : raw; go(VIEWS.some(v => v[0] === hash) ? hash : "find");
  window.addEventListener("hashchange", () => { const v = location.hash.replace("#", ""); if (v !== S.view && VIEWS.some(x => x[0] === v)) go(v); });
  refreshStatus(); setInterval(refreshStatus, 20000);
}
async function go(v) {
  S.view = v; location.hash = v;
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("active", b.dataset.v === v));
  const main = document.getElementById("main"); main.replaceChildren(h("p", { class: "muted" }, "Loading…"));
  try { main.replaceChildren(await RENDER[v]()); } catch (e) { main.replaceChildren(h("p", { class: "card alert" }, "Could not load: " + e.message)); }
  // Move focus for keyboard and screen-reader users without letting the browser scroll the heading
  // under the sticky navigation bar.
  main.focus({ preventScroll: true }); window.scrollTo(0, 0);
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
        h("button", { onclick: () => go("find") }, "Open Find people"))),
    h("h2", null, `Review queue (${q.length} of ${t.review.total_in_review} in review)`),
    h("p", { class: "muted small" }, t.review.note, " ", Object.keys(t.review.gaps).length ? "Field gaps: " + Object.entries(t.review.gaps).map(([k, v]) => `${TRACK_LABEL[k]} −${v}`).join(", ") : ""),
    q.length ? table([
      ["Field", r => TRACK_LABEL[r.track] || r.track || "—"], ["Employer", r => r.employer_name], ["To", r => r.contact_name || r.contact_label],
      ["Subject", r => r.subject], ["Score", r => String(r.score ?? "—")],
      ["Why", r => (r.score_breakdown && r.score_breakdown.one_line) || ""],
      ["Checks", r => qualityChips(r.quality)]], q, r => openDraft(r.id))
      : h("p", null, "Nothing in review. Find people, select the ones to write to, then Draft enquiries."),
    h("h2", null, "Replies needing attention"),
    t.replies.length ? table([["When", r => fmt(r.at)], ["Who", r => r.name || r.label], ["Employer", r => r.employer], ["Outcome", r => r.kind]], t.replies, r => openPerson(r.contact_id)) : h("p", { class: "muted" }, "None recorded."),
    t.expiring.length ? h("div", null, h("h2", null, "Vacancies closing within 7 days (job search)"),
      table([["Deadline", r => fmt(r.deadline)], ["Job", r => r.title], ["Employer", r => r.employer]], t.expiring, r => openJob(r.id))) : null,
    h("h2", null, "Active batches"),
    t.active_batches.length ? table([["Batch", r => r.id], ["Mode", r => r.mode], ["State", r => r.state], ["Items", r => Object.entries(r.counts).map(([k, v]) => `${k}: ${v}`).join(", ")]],
      t.active_batches, r => openBatch(r.id)) : h("p", { class: "muted" }, "None."));
};

function qualityChips(qd) {
  const issues = (qd && qd.issues) || [];
  const b = issues.filter(i => i.severity === "block").length, w = issues.filter(i => i.severity === "warn").length;
  return h("span", null, b ? chip(`${b} blocking`, "bad") : chip("ok", "ok"), w ? chip(`${w} warning${w > 1 ? "s" : ""}`, "warn") : null);
}

// ------------------------------------------------------------------ find people (default)
function checks(title, items, set, opts) {
  const all = h("label", { class: "small chk" }, h("input", { type: "checkbox", checked: set.size === 0, onchange: (e) => { if (e.target.checked) { set.clear(); go(S.view); } } }), " " + ((opts && opts.allLabel) || "All"));
  return h("fieldset", { class: "card" }, h("legend", null, title), all,
    items.map(([id, label, extra]) => h("label", { class: "small chk", title: extra || "" },
      h("input", { type: "checkbox", checked: set.has(id), disabled: opts && opts.disabled && opts.disabled(id), onchange: (e) => { e.target.checked ? set.add(id) : set.delete(id); all.querySelector("input").checked = set.size === 0; } }), " " + label)),
    opts && opts.note ? h("div", { class: "muted small" }, opts.note) : null);
}
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([k, v]) => v !== "" && v !== null && v !== undefined)).toString();

RENDER.find = async () => {
  const [o, sum] = await Promise.all([api("/api/find/options"), api("/api/find/summary")]);
  const F = S.findForm || (S.findForm = { fields: new Set(), roles: new Set(), countries: new Set(), views: new Set(), types: new Set(),
    sources: new Set(["remoteintech", "himalayas", "directory_pages", "websites", "registry"]), include_jobs: false, force: false });
  const conn = Object.fromEntries(o.connectors.map(c => [c.id, c]));
  const usable = (id) => ["remoteintech", "himalayas", "directory_pages", "websites", "registry"].includes(id) || ["ready", "ok", "partial", "failed"].includes((conn[id] || {}).status);
  const srcItems = [["remoteintech", "Remote In Tech directory"], ["himalayas", "Himalayas companies (public API)"], ["directory_pages", "Directory pages you added"],
    ["websites", "Company websites"], ["registry", "Companies already in ReachDesk"],
    ...["hunter", "apollo_search", "apollo_enrich", "snov", "search_api"].map(id => [id, `${(conn[id] || {}).label || id} — ${(conn[id] || {}).detail || ""}`, (conn[id] || {}).terms])];
  const domains = h("textarea", { class: "short", placeholder: "Optional: company domains or URLs, one per line (bulk input). Leave empty to search directories and the registry." });
  const run = sum.run;
  const runBox = h("div", { class: "card" },
    h("div", { class: "row" },
      h("button", { class: "primary", onclick: async () => {
        const body = { fields: [...F.fields], roles: [...F.roles], countries: [...F.countries], views: [...F.views], contact_types: [...F.types],
          sources: [...F.sources].filter(usable), include_jobs: F.include_jobs, force: F.force,
          domains: domains.value.split("\n").map(x => x.trim()).filter(Boolean) };
        const r = await act(() => api("/api/find/run", body), "People search started in its own process. Nothing is drafted or sent.");
        setTimeout(() => go("find"), 1500); } }, "Run search"),
      run && run.status === "running" ? h("button", { onclick: () => act(() => api("/api/find/pause", { run_id: run.id }), "Pause requested").then(() => setTimeout(() => go("find"), 1200)) }, "Pause") : null,
      run && ["paused", "partial"].includes(run.status) ? h("button", { onclick: () => act(() => api("/api/find/resume", { run_id: run.id }), "Resumed").then(() => setTimeout(() => go("find"), 1200)) }, "Resume") : null,
      h("label", { class: "small" }, h("input", { type: "checkbox", checked: F.force, onchange: (e) => { F.force = e.target.checked; } }), " re-check companies checked recently"),
      h("label", { class: "small", title: o.job_search_enabled ? "" : "Turn on job search first (Job search page)" }, h("input", { type: "checkbox", disabled: !o.job_search_enabled, checked: F.include_jobs, onchange: (e) => { F.include_jobs = e.target.checked; } }), " also search job listings (optional, off by default)")),
    run ? h("div", { class: "small" }, `Last search: ${run.status} · started ${fmt(run.started_at)}${run.finished_at ? " · finished " + fmt(run.finished_at) : ""}. ${run.report || ""}`) : h("div", { class: "muted small" }, "No search yet."),
    sum.child && sum.child.running ? h("div", { class: "small" }, "The search is running now. This page does not refresh by itself: reopen Find people to see progress.") : null,
    sum.tasks.length ? h("details", null, h("summary", null, "Task progress"), table([["Task", x => x.kind], ["State", x => x.state], ["Count", x => String(x.n)]], sum.tasks)) : null);
  const c = sum.counts;
  const counts = h("div", { class: "grid counts" }, [["companies_found", "Companies found"], ["people_found", "People found"], ["team_inboxes", "Team inboxes"], ["work_emails_located", "Work emails located"],
    ["eligible_recipients", "Eligible recipients"], ["needs_your_decision", "Need your decision"], ["drafts", "Drafts"], ["approvals", "Approvals"], ["replies", "Replies"],
    ["useful_replies", "Useful replies"], ["jobs_in_database", "Vacancies stored (job search)"]].map(([k, label]) => h("div", { class: "card" }, h("div", { class: "muted small" }, label), h("div", { class: "big" }, String(c[k] ?? 0)))));
  const mini = (title, rows, cols) => h("div", { class: "card" }, h("h3", null, title), rows.length ? table(cols, rows.slice(0, 12)) : h("p", { class: "muted small" }, "Nothing yet."));
  const breakdowns = h("div", { class: "grid" },
    mini("By country", sum.by_country, [["Country", x => x.country === "?" ? "not stated" : x.country], ["Companies", x => String(x.companies)], ["People", x => String(x.people)], ["Emails", x => String(x.emails || 0)]]),
    mini("By remote eligibility", sum.by_remote_label, [["Label", x => LABELS[x.label] || x.label], ["Companies", x => String(x.companies)], ["People", x => String(x.people)], ["Emails", x => String(x.emails || 0)]]),
    mini("By role", sum.by_role, [["Role", x => x.role.replace(/_/g, " ")], ["People", x => String(x.people)], ["Emails", x => String(x.emails || 0)]]),
    mini("By source", sum.by_source, [["Source", x => x.source], ["People", x => String(x.people)], ["With address", x => String(x.with_address)]]),
    mini("Address classes", Object.entries(sum.address_classes).map(([k, v]) => ({ k, v })), [["Class", x => x.k], ["People", x => String(x.v)]]));
  const form = h("div", { class: "split3" },
    checks("Fields", o.fields.map(f => [f.id, f.label]), F.fields),
    checks("Contact types", o.contact_types.map(t => [t.id, t.label]), F.types),
    checks("Views", o.views.map(v => [v.id, v.label]), F.views, { note: "All three can run together." }),
    checks("Countries", o.countries.map(m => [m.code, `${m.name}`]), F.countries, { allLabel: "All countries (worldwide)" }),
    checks("Target roles (the role each enquiry names)", o.roles.map(r => [r.id, r.title + (r.custom ? " (custom)" : "")]), F.roles, { allLabel: "One default role per selected field", note: "Add custom roles in Settings." }),
    checks("Sources", srcItems, F.sources, { allLabel: "Free sources", disabled: (id) => !usable(id), note: "Paid or account-based sources stay disabled until you enable them with a budget in Settings." }));
  const box = h("div", null, h("h1", null, "Find people"),
    h("p", { class: "muted small" }, "Pick fields, countries and the kinds of people to look for, or leave a group on All. No company or vacancy is needed: ReachDesk starts from companies and teams, finds the people, looks for their published work addresses and keeps the evidence. A search never drafts, approves or sends anything."),
    form, h("div", { class: "card" }, h("h3", null, "Companies (optional)"), domains,
      h("div", { class: "row small" }, h("button", { onclick: async () => { const r = await act(() => api("/api/companies/bulk", { text: domains.value, list_name: "Added " + new Date().toISOString().slice(0, 10) })); toast(`${r.added} added, ${r.matched} already known, ${r.rejected.length} rejected (list saved)`); } }, "Save as a company list"),
        o.lists.length ? `Saved lists: ${o.lists.map(l => `${l.name} (${l.members})`).join(", ")}` : null)),
    runBox, h("h2", null, "Results"), counts, breakdowns, await peopleTable(o));
  return box;
};

async function peopleTable(o) {
  const f = S.findFilter;
  const d = await api("/api/find/people?" + qs(f));
  const set = (k) => (v) => { S.findFilter[k] = v; S.findFilter.page = 1; go(S.view); };
  const roleSel = select([["", "Role: best match per person"], ...o.roles.map(r => [r.id, r.title])], "", () => {});
  const viewSel = select([["", "View: best per company"], ["india", "India"], ["overseas", "Overseas (relocation)"], ["remote", "Remote from India"]], f.view || "", () => {});
  const counter = h("span", { class: "small" }, `${S.findSel.size} selected`);
  const upd = () => { counter.textContent = `${S.findSel.size} selected`; };
  const wrap = h("div", null,
    h("div", { class: "row" },
      h("input", { placeholder: "Search name, title, company, team", value: f.q || "", onkeydown: (e) => { if (e.key === "Enter") set("q")(e.target.value); } }),
      select([["", "all views"], ["india", "India"], ["overseas", "Overseas (relocation)"], ["remote", "Remote from India"]], f.view, set("view")),
      select([["", "any contact type"], ...o.contact_types.map(t => [t.id, t.label])], f.type, set("type")),
      select([["", "any address"], ["published", "published"], ["provider_reported", "provider-reported"], ["inferred", "inferred"], ["unavailable", "unavailable"], ["blocked", "blocked"]], f.class, set("class")),
      select([["", "any remote label"], ...Object.entries(LABELS)], f.label, set("label")),
      h("input", { placeholder: "country code(s)", size: 9, value: f.country || "", onkeydown: (e) => { if (e.key === "Enter") set("country")(e.target.value.toUpperCase()); } }),
      select([["relevance", "sort: relevance"], ["recent", "sort: recently seen"], ["company", "sort: company"]], f.sort || "relevance", set("sort"))),
    h("div", { class: "row" }, counter, roleSel, viewSel,
      h("button", { class: "primary", onclick: async () => { if (!S.findSel.size) return toast("Select people with a usable address first");
        const r = await act(() => api("/api/find/draft", { contact_ids: [...S.findSel], view: viewSel.value || null, role_id: roleSel.value || null }));
        toast(`${r.created} draft(s) created. ${r.note}`); S.findSel.clear(); go("review"); } }, "Draft enquiries for selected"),
      h("button", { onclick: () => { S.findSel.clear(); go(S.view); } }, "Clear selection"),
      h("span", { class: "muted small" }, `${d.total} people · page ${d.page} of ${d.pages || 1}`),
      d.page > 1 ? h("button", { onclick: () => { S.findFilter.page = d.page - 1; go(S.view); } }, "‹ Prev") : null,
      d.page < d.pages ? h("button", { onclick: () => { S.findFilter.page = d.page + 1; go(S.view); } }, "Next ›") : null),
    table([
      ["", r => r.email && r.status === "active" ? h("input", { type: "checkbox", checked: S.findSel.has(r.id), "aria-label": "select", onchange: (e) => { e.target.checked ? S.findSel.add(r.id) : S.findSel.delete(r.id); upd(); } }) : ""],
      ["Name", r => r.name || r.label], ["Title", r => r.title || "—"], ["Company", r => r.company], ["Country", r => r.country || r.hq_country || "—"],
      ["Team", r => r.team || "—"],
      ["Work email", r => r.email ? h("span", null, r.email, " ", classChip(r.email_class)) : h("span", null, classChip(r.email_class), r.candidate_address ? h("div", { class: "muted small" }, `${r.candidate_class}: ${r.candidate_address} (not used)`) : null,
        r.best_route ? h("div", { class: "small" }, r.best_route.url ? ext(r.best_route.url, r.best_route.label) : r.best_route.label) : null)],
      ["Source", r => r.source_ref ? (String(r.source_ref).startsWith("http") ? ext(r.source_ref, r.source_kind === "page" ? "employer page" : r.source_kind) : `${r.source_kind}: ${r.source_ref}`) : "—"],
      ["Checked", r => fmt(r.checked_at)], ["Confidence", r => r.confidence != null ? String(r.confidence) : (r.relevance != null ? `relevance ${r.relevance}` : "—")],
      ["Restrictions", r => (r.restrictions || []).map(x => chip(x, "warn"))], ["Last contact", r => r.last_contacted_at ? fmt(r.last_contacted_at) : "never"]],
      d.rows, r => openPerson(r.id)));
  return wrap;
}

// ------------------------------------------------------------------ remote from India
RENDER.remote = async () => {
  const f = S.remoteFilter;
  const d = await api("/api/remote?" + qs(f));
  const set = (k) => (v) => { S.remoteFilter[k] = v; S.remoteFilter.page = 1; go("remote"); };
  return h("div", null, h("h1", null, "Remote from India"),
    h("p", { class: "muted small" }, "Remote employers worldwide, including ones with no Indian office. Labels come from evidence: the employer's own pages count most, a directory profile next, a single listing never decides. “Remote”, “APAC” or one past listing is never treated as proof that India is accepted. Uncertain companies stay visible; a confirmed mismatch is kept out of this campaign."),
    h("div", { class: "row" }, Object.entries(LABELS).map(([k, v]) => h("button", { class: f.label === k ? "active" : "", onclick: () => set("label")(f.label === k ? "" : k) }, `${v} (${d.counts[k] || 0})`)),
      h("input", { placeholder: "Search company", value: f.q || "", onkeydown: (e) => { if (e.key === "Enter") set("q")(e.target.value); } }),
      h("label", { class: "small" }, h("input", { type: "checkbox", checked: f.hide_excluded === "1", onchange: (e) => set("hide_excluded")(e.target.checked ? "1" : "") }), " hide India excluded")),
    h("p", { class: "small" }, `${d.total} companies · page ${d.page}`,
      d.page > 1 ? h("button", { onclick: () => { S.remoteFilter.page = d.page - 1; go("remote"); } }, "‹ Prev") : null,
      d.rows.length === 100 ? h("button", { onclick: () => { S.remoteFilter.page = d.page + 1; go("remote"); } }, "Next ›") : null),
    table([["Company", r => h("span", null, r.name, h("div", { class: "muted small" }, r.official_domain || (r.candidate_domain ? `${r.candidate_domain} (not confirmed yet)` : "no website yet")))],
      ["Label", r => h("span", null, labelChip(r.remote_label), r.remote_label_override ? chip("your decision", "warn") : null)],
      ["Why", r => h("span", { class: "small" }, (r.remote_label_basis || "").slice(0, 220))],
      ["HQ", r => r.hq_country || "unknown"], ["Team locations", r => (r.team_locations || []).join(", ") || "—"],
      ["Permitted work locations", r => (r.permitted_locations || []).join(", ") || (r.remote_label === "worldwide" ? "worldwide (stated)" : "not stated")],
      ["Time-zone overlap", r => r.timezone_rules ? r.timezone_rules.note : "not stated"],
      ["Employment", r => (r.employment_rules || []).join(", ") || "not stated"],
      ["People / emails", r => `${r.people} / ${r.emails}`],
      ["Directory", r => r.directory_url ? ext(r.directory_url, (r.directories || "").replace("page:", "")) : "—"],
      ["", r => h("span", null, h("button", { onclick: () => { S.findFilter = { employer_id: r.id, page: 1 }; go("find"); } }, "People"),
        h("button", { onclick: () => remoteOverride(r) }, "Set label"))]], d.rows, r => openRemote(r)));
};

function remoteOverride(r) {
  const sel = select([["", "Use the evidence (no override)"], ...Object.entries(LABELS)], (r.remote_label_override || {}).label || "", () => {});
  const why = h("input", { class: "wide", placeholder: "What you checked, e.g. 'their hiring page lists India'" });
  openDrawer(h("div", null, h("h2", null, `Remote label for ${r.name}`), h("p", { class: "small" }, "Your decision replaces the evidence-based label and is shown as yours. Give the reason."),
    field("Label", sel), field("Reason", why),
    h("button", { class: "primary", onclick: () => act(() => api(`/api/employers/${r.id}/remote_label`, { label: sel.value || null, reason: why.value }), "Saved").then(() => { closeDrawer(); go("remote"); }) }, "Save")));
}

function openRemote(r) {
  openDrawer(h("div", null, h("h2", null, r.name), labelChip(r.remote_label), h("p", { class: "small" }, r.remote_label_basis || ""),
    h("div", { class: "kv" }, h("div", null, "Website"), h("div", null, r.official_domain || r.candidate_domain || "—"), h("div", null, "Domain status"), h("div", null, r.domain_status),
      h("div", null, "Headquarters"), h("div", null, r.hq_country || "unknown"), h("div", null, "Team locations"), h("div", null, (r.team_locations || []).join(", ") || "—"),
      h("div", null, "Permitted work locations"), h("div", null, (r.permitted_locations || []).join(", ") || "not stated"),
      h("div", null, "Time zones"), h("div", null, r.timezone_rules ? r.timezone_rules.note : "not stated"),
      h("div", null, "Employment / contractor"), h("div", null, (r.employment_rules || []).join(", ") || "not stated"),
      h("div", null, "Sponsorship"), h("div", null, r.sponsorship || "unknown"), h("div", null, "People checked"), h("div", null, fmt(r.people_checked_at))),
    h("h3", null, "Evidence (strongest first)"),
    r.evidence.length ? r.evidence.map(e => h("div", { class: "card small" }, h("div", null, chip(e.scope), chip(e.kind), " ", ext(e.source_url, e.source_kind), " · checked ", fmt(e.checked_at)), h("div", null, e.excerpt))) : h("p", { class: "muted" }, "No statements recorded yet.")));
}

// ------------------------------------------------------------------ job search (optional)
RENDER.jobs = async () => {
  const [cov, opts] = await Promise.all([api("/api/coverage"), api("/api/find/options")]);
  const box = h("div", null, h("h1", null, "Job search (optional)"),
    h("p", { class: "card small" }, "Find people does not need vacancies. Job search reads vacancy feeds and the contacts named in them, as a separate feature. ",
      "Job search is ", h("b", null, opts.job_search_enabled ? "on" : "off"), ". ",
      h("button", { onclick: () => act(() => api("/api/settings", { key: "job_search", value: { enabled: !opts.job_search_enabled } }), opts.job_search_enabled ? "Job search off" : "Job search on").then(() => go("jobs")) },
        opts.job_search_enabled ? "Turn job search off" : "Turn job search on")));
  const run = cov.runs[0];
  const kinds = ["greenhouse", "lever", "ashby", "smartrecruiters", "jobtech", "remotive", "arbeitnow"];
  const chosen = new Set();
  box.append(h("div", { class: "card" },
    h("div", { class: "row" },
      h("button", { class: "primary", disabled: !opts.job_search_enabled, onclick: async () => { await act(() => api("/api/discover/run", { kinds: [...chosen] }), "Job search started in its own process"); setTimeout(() => go("jobs"), 1500); } }, "Run job search"),
      ...kinds.map(k => h("label", { class: "small" }, h("input", { type: "checkbox", onchange: (e) => e.target.checked ? chosen.add(k) : chosen.delete(k) }), " " + k)),
      run && run.status === "running" ? h("button", { onclick: () => act(() => api("/api/discover/pause", { run_id: run.id }), "Pause requested") }, "Pause run") : null,
      run && run.status === "paused" ? h("button", { onclick: () => act(() => api("/api/discover/resume", { run_id: run.id }), "Resumed") }, "Resume run") : null),
    h("div", { class: "muted small" }, cov.discovery_child.running ? "Discovery is running now." : "Discovery is idle. Leave all boxes unticked to run every source."),
    run ? h("pre", { class: "text small" }, `${run.status} · started ${fmt(run.started_at)} · finished ${fmt(run.finished_at)}\n${run.report || ""}`) : null));
  // coverage grid
  const grid = cov.grid || {};
  box.append(h("h2", null, "Coverage by market and track (latest run)"),
    h("p", { class: "muted small" }, "Each cell: open openings / eligible-or-uncertain / people / source-backed emails. Red = nothing found; every market keeps a row."),
    h("div", { class: "scrollx" }, h("table", { class: "cov" }, h("thead", null, h("tr", null, h("th", null, "Market"), TRACKS.map(t => h("th", null, TRACK_LABEL[t])))),
      h("tbody", null, cov.markets.filter(m => m.enabled).map(m => h("tr", null, h("td", null, `${m.name} (tier ${m.tier})`),
        TRACKS.map(t => { const c = (grid[m.code] || {})[t] || {}; const n = c.jobs || 0;
          return h("td", { class: n === 0 ? "zero" : (c.emails ? "good" : "some"), title: `executed ${c.searches_executed || 0}, suggested ${c.searches_suggested || 0}` },
            `${n} / ${c.eligible_jobs || 0} / ${c.contacts || 0} / ${c.emails || 0}`); })))))));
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
  const set = (k) => (v) => { S.jobsFilter[k] = v; go("jobs"); };
  const search = h("input", { placeholder: "Search title or employer", value: f.q || "", onkeydown: (e) => { if (e.key === "Enter") set("q")(e.target.value); } });
  wrap.append(h("div", { class: "row" }, search,
    select([["", "any market"], ["IN", "India"], ["AE", "UAE"], ["SG", "Singapore"], ["SE", "Sweden"], ["RU", "Russia"], ["WW", "Worldwide remote"], ["DE", "Germany"], ["GB", "UK"], ["IE", "Ireland"], ["NL", "Netherlands"], ["US", "US"]], f.market, set("market")),
    select([["", "any track"], ...TRACKS.map(t => [t, TRACK_LABEL[t]])], f.track, set("track")),
    select([["", "any eligibility"], ["eligible", "eligible"], ["stretch", "stretch"], ["uncertain", "uncertain"], ["mismatch", "mismatch"]], f.eligibility, set("eligibility")),
    select([["", "any sponsorship"], ["explicit_sponsored", "sponsored"], ["unclear", "unclear"], ["explicit_no", "no sponsorship"], ["local_rights_only", "local rights only"], ["not_applicable", "n/a"]], f.sponsorship, set("sponsorship")),
    select([["", "any age"], ["7", "≤7 days"], ["14", "≤14 days"], ["30", "≤30 days"]], f.fresh, set("fresh")),
    h("span")));
  wrap.append(table([["Posted", r => fmt(r.posted_at)], ["Title", r => r.title], ["Employer", r => r.employer],
    ["Where", r => [r.primary_city, r.primary_country, r.remote_scope].filter(Boolean).join(" · ")], ["Track", r => TRACK_LABEL[r.track] || r.track || "—"],
    ["Eligibility", r => h("span", null, eligChip(r.eligibility), r.sponsorship !== "not_applicable" ? chip(r.sponsorship) : null, r.portal_only ? chip("portal only", "bad") : null)],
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
      h("button", { onclick: async () => { const r = await act(() => api(`/api/jobs/${id}/flag`, { action: "more_like_this" })); S.jobsFilter = { track: r.filter.track, market: r.filter.market }; closeDrawer(); go("jobs"); } }, "More like this"),
      h("button", { class: "danger", onclick: () => act(() => api(`/api/jobs/${id}/flag`, { action: "exclude" }), "Job excluded") }, "Exclude job"),
      h("button", { onclick: () => act(() => api(`/api/employers/${j.employer_id}/flag`, { action: "pause", reason: "paused by you" }), "Outreach to this company paused") }, "Pause company"),
      h("button", { onclick: () => act(() => api(`/api/employers/${j.employer_id}/flag`, { action: "unpause" }), "Company resumed") }, "Resume company"),
      h("button", { class: "danger", onclick: () => act(() => api(`/api/employers/${j.employer_id}/flag`, { action: "exclude", reason: "excluded by you" }), "Company excluded and added to do-not-contact") }, "Exclude company")),
    h("h3", null, "People connected to this job"),
    j.contacts.length ? table([["Who", r => r.name || r.label], ["Title", r => r.title || r.function || "—"], ["Route", r => stateChip(r.route_state)], ["Relation", r => r.relation]], j.contacts, r => openPerson(r.id)) : h("p", { class: "muted" }, "No contact named in this posting. Find people at this company does not depend on it."),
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
  const outcome = select([["", "Record outcome…"], ["replied", "Replied"], ["useful_reply", "Useful reply"], ["resume_requested", "Asked for résumé"],
    ["introduction", "Introduced me"], ["interview", "Interview"], ["interested", "Interested"], ["referral", "Referral offered"],
    ["declined", "Declined"], ["out_of_office", "Out of office"], ["bounced", "Bounced"], ["wrong_person", "Wrong person"], ["stop_contacting", "Stop contacting"], ["still_waiting", "Still waiting"]], "", async (v) => {
    if (!v) return; let rd = null; if (v === "out_of_office") rd = prompt("Return date (YYYY-MM-DD), optional") || null;
    const r = await act(() => api(`/api/people/${id}/action`, { action: "outcome", kind: v, return_date: rd }));
    toast(r.effects.join("; ") || "Recorded"); openPerson(id); });
  const route = c.best_route;
  openDrawer(h("div", null, h("h2", null, c.name || c.label), h("div", { class: "muted" }, `${c.title || "title not stated"} · ${c.employer}`),
    h("div", { class: "kv" },
      h("div", null, "Role"), h("div", null, (c.contact_type || "other").replace(/_/g, " "), c.team ? ` · team: ${c.team}` : "",
        c.seniority_label ? h("span", { class: "muted small" }, ` · seniority shown only: ${c.seniority_label}`) : null),
      h("div", null, "Hiring authority"), h("div", null, c.hiring_authority === "stated" ? "stated by the source (“hiring manager”)" : "not stated (never inferred from seniority)"),
      h("div", null, "Work email"), h("div", null, c.email && !["inferred", "unavailable"].includes(c.email_class) ? c.email : "none usable", " ", classChip(c.email_class), c.suppressed ? chip("suppressed", "bad") : null),
      h("div", null, "Use of the address"), h("div", null, stateChip(c.route_state), " ", c.permitted_purpose || "", c.route_state === "confirmed" && !c.purpose_approved ? chip("needs your decision", "warn") : null,
        c.route_state === "confirmed" && c.purpose_approved ? chip("you decided this approach suits their role", "ok") : null),
      h("div", null, "Deliverability"), h("div", null, c.deliverability || "unknown", h("span", { class: "muted small" }, " (checked separately from whether contact is appropriate)")),
      h("div", null, "Why"), h("div", null, (c.route_reasons || []).join("; ") || "—"),
      h("div", null, "Missing"), h("div", null, (c.missing_evidence || []).filter(x => !(c.purpose_approved && /approach suits/.test(x))).join("; ") || "nothing"),
      h("div", null, "Best official route"), h("div", null, route ? (route.url ? ext(route.url, route.label) : route.label) : "—"),
      h("div", null, "Recipient location"), h("div", null, `${c.location || c.country || "unknown"} · ${c.timezone || "—"}`),
      h("div", null, "Company HQ / teams"), h("div", null, `${c.hq_country || "unknown"} / ${(JSON.parse(c.team_locations || "[]") || []).join(", ") || "—"}`),
      h("div", null, "Remote label"), h("div", null, labelChip(c.remote_label), " ", h("span", { class: "small" }, (c.remote_label_basis || "").slice(0, 200))),
      h("div", null, "Status"), h("div", null, c.status + (c.last_contacted_at ? ` · last contacted ${fmt(c.last_contacted_at)}` : "")),
      h("div", null, "Manual search"), h("div", null, c.manual_route_url ? ext(c.manual_route_url, "search their professional profile yourself (manual; not an integration)") : "—")),
    h("div", { class: "row" },
      c.email && ["published", "confirmed"].includes(c.route_state) && c.status === "active" && !c.last_contacted_at && !["inferred", "unavailable", "blocked"].includes(c.email_class) ? h("button", { class: "primary", onclick: async () => { const d = await act(() => api(`/api/people/${id}/action`, { action: "draft" }), "Draft created"); openDraft(d.id); } }, "Draft enquiry") : null,
      c.route_state === "confirmed" && !c.purpose_approved ? h("button", { onclick: () => act(() => api(`/api/people/${id}/action`, { action: "approve_purpose" }), "Purpose approved for this person").then(() => openPerson(id)) }, "This approach suits their role") : null,
      c.route_state === "confirmed" && c.purpose_approved ? h("button", { onclick: () => act(() => api(`/api/people/${id}/action`, { action: "revoke_purpose" }), "Decision undone; drafts and pending emails to this person are held back").then(() => openPerson(id)) }, "Undo my decision") : null,
      h("button", { onclick: () => act(() => api(`/api/people/${id}/action`, { action: "mark_contacted" }), "Marked as already contacted") }, "Already contacted"),
      c.email ? h("button", { class: "danger", onclick: () => confirm("Suppress this address across all campaigns?") && act(() => api(`/api/people/${id}/action`, { action: "suppress", note: "suppressed by you" }), "Suppressed").then(() => openPerson(id)) }, "Suppress address") : null,
      outcome),
    // Company controls need no vacancy: pause or exclude outreach to the whole company from any person.
    h("div", { class: "row small" }, h("span", { class: "muted" }, `Company (${c.employer}):`),
      h("button", { onclick: () => act(() => api(`/api/employers/${c.employer_id}/flag`, { action: "pause", reason: "paused by you" }), "Outreach to this company paused") }, "Pause company"),
      h("button", { onclick: () => act(() => api(`/api/employers/${c.employer_id}/flag`, { action: "unpause" }), "Company resumed") }, "Resume company"),
      h("button", { class: "danger", onclick: () => confirm(`Exclude ${c.employer} and add it to the do-not-contact list?`) && act(() => api(`/api/employers/${c.employer_id}/flag`, { action: "exclude", reason: "excluded by you" }), "Company excluded and added to do-not-contact") }, "Exclude company")),
    h("h3", null, `Sources (${(c.sources || []).length})`),
    table([["Source", r => r.source_kind], ["Where", r => String(r.source_ref || "").startsWith("http") ? ext(r.source_ref, r.source_ref) : (r.source_ref || "")], ["Title", r => r.title || ""],
      ["Address", r => r.email ? `${r.email} (${r.email_class || ""})` : ""], ["Checked", r => fmt(r.last_seen_at)]], c.sources || []),
    (c.candidates || []).length ? h("div", { class: "card" }, h("h3", null, "Other addresses (never used)"),
      table([["Address", r => r.address], ["Class", r => r.class], ["From", r => r.provider], ["Note", r => r.note || ""]], c.candidates)) : null,
    h("h3", null, "Where the bound address came from (sealed by the discovery service)"),
    c.evidence.length ? c.evidence.map(ev => h("div", { class: "card small" },
      h("div", null, ext(ev.source_url, ev.source_url), ev.is_current ? chip("bound to this contact", "ok") : null, String(ev.method || "").startsWith("provider:") ? chip("provider record", "warn") : null),
      h("div", { class: "muted" }, `${ev.method} · retrieved ${fmt(ev.retrieved_at)} · purpose ${ev.context_purpose} · ${ev.sealed_by}`),
      h("pre", { class: "text" }, ev.excerpt), h("div", null, "Recent source checks: ", ev.checks.map(k => chip(`${k.present ? "present" : "REMOVED"} ${fmt(k.checked_at)}`, k.present ? "ok" : "bad"))))) : h("p", { class: "muted" }, "No sealed retrieval. This person cannot be emailed; use the best official route."),
    c.jobs.length ? h("div", null, h("h3", null, "Vacancies that named this person (job search)"), table([["Job", r => r.title], ["Status", r => r.status], ["Relation", r => r.relation]], c.jobs, r => openJob(r.id)),
      h("p", { class: "muted small" }, "A vacancy closing never removes this person or the conversation.")) : null,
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
      h("button", { onclick: async () => { const r = await act(() => api("/api/drafts/prepare", { max: 60 })); toast(`${r.created} new draft(s)`); go("drafts"); } }, "Prepare drafts (best person per company)")),
    table([["Relevance", r => String(r.score ?? "—")], ["Employer", r => r.employer], ["To", r => r.name || r.contact], ["Role", r => r.role || "—"], ["View", r => VIEW_LABEL[r.view] || "—"], ["Style", r => r.style || "—"],
      ["Subject", r => r.subject], ["Checks", r => h("span", null, r.blocks ? chip(`${r.blocks} blocking`, "bad") : chip("ok", "ok"), r.warns ? chip(`${r.warns} warn`, "warn") : null)]], d.rows, r => openDraft(r.id)));
};

async function openDraft(id) {
  const d = await api("/api/drafts/" + id);
  const settings = S.settingsCache || (S.settingsCache = await api("/api/settings"));
  const subj = h("input", { value: d.subject, class: "wide" });
  const body = h("textarea", { class: "medium" }); body.value = d.body;
  const wc = h("span", { class: "muted small" });
  // Same core as the server checks: without greeting, sign-off and the "I found your address on …" line.
  const count = () => { const parts = body.value.trim().split(/\n\n+/).filter(x => !/^I found your address (on|through|in)\b/i.test(x.trim())); const core = parts.length > 2 ? parts.slice(1, -1).join(" ") : body.value;
    const sents = core.split(/(?<=[.!?])\s+/).filter(x => x.trim()).length; wc.textContent = `${(core.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length} words · ${sents} sentences (usually two or three are enough)`; };
  body.addEventListener("input", count); count();
  const resumeSel = select([["", "No attachment (default)"], ...settings.resumes.map(r => [r.id, `${r.label} — ${r.filename}${r.previewed_at ? "" : " (preview first)"}`])], d.attachment_resume_id || "", () => {});
  const editable = ["review", "frozen", "scheduled"].includes(d.state);
  const regen = (opts) => act(() => api(`/api/drafts/${id}/regenerate`, opts), "New version").then(r => openDraft(r.id));
  const role = d.target_role_obj || {};
  const roleSel = select(d.roles.map(r => [r.id, r.title]), role.id || "", v => v && regen({ role_id: v }));
  const viewSel = select([["india", "India"], ["overseas", "Overseas (relocation)"], ["remote", "Remote from India"]], d.view || "india", v => regen({ view: v }));
  const styleSel = select([["", "Style: match their role"], ["recruiter", "Recruiter"], ["manager", "Manager or team lead"], ["remote", "Remote team"], ["peer", "Developer or other employee"], ["inbox", "Recruitment inbox"]], "", v => v && regen({ style: v }));
  const subjOpts = (d.subject_options || []).map((o, i) => h("label", { class: "row small" }, h("input", { type: "radio", name: "subjopt", checked: o.text === d.subject,
    onchange: () => act(() => api(`/api/drafts/${id}/subject`, { index: i }), "Subject chosen").then(() => openDraft(id)) }), " " + o.text, o.recommended ? chip("recommended", "ok") : null, chip(o.style)));
  // Regenerating needs a draft in review; a sent or rejected draft is read-only.
  if (d.state !== "review") [roleSel, viewSel, styleSel].forEach(s => { s.disabled = true; });
  if (!editable) { subjOpts.forEach(l => { l.querySelector("input").disabled = true; }); subj.readOnly = true; body.readOnly = true; }
  openDrawer(h("div", null, h("h2", null, "Draft enquiry"),
    h("div", { class: "muted" }, `${d.employer.name} · ${d.contact.name || d.contact.label} (${(d.contact.contact_type || "").replace(/_/g, " ")}) · ${VIEW_LABEL[d.view] || d.view || ""} · ${d.style || ""} · v${d.version}`),
    d.mode === "job" && d.job ? h("p", { class: "card small" }, `About the vacancy “${d.job.title}” (job search). If it closes, this draft is withheld; the person and conversation stay.`) : h("p", { class: "muted small" }, "No vacancy involved."),
    !editable ? h("p", { class: "card" }, `This draft is ${d.state}. It can no longer be changed; it stays in the record.`)
      : d.state !== "review" ? h("p", { class: "card alert" }, `This draft is ${d.state}. Saving an edit cancels its pending batch item and returns it to review.`) : null,
    h("div", { class: "row" }, field("Role", roleSel), field("View", viewSel), field("Style", styleSel)),
    h("div", { class: "card" }, h("b", null, "Subject options"), subjOpts),
    field("Subject", subj), body, wc,
    h("div", { class: "row" }, field("Attachment", resumeSel)),
    h("div", { class: "row" },
      editable ? h("button", { class: "primary", onclick: async () => { const r = await act(() => api(`/api/drafts/${id}/edit`, { subject: subj.value, body: body.value, attachment_resume_id: resumeSel.value || null }), "Saved; checks re-run"); if (r.cancelled_items) toast(`${r.cancelled_items} pending item(s) cancelled; review again`); openDraft(id); } }, "Save edits") : null,
      d.state === "review" ? h("button", { onclick: () => regen({ variant: "alternative" }) }, "Alternative wording") : null,
      d.state === "review" ? h("button", { onclick: () => regen({ variant: "standard" }) }, "Standard wording") : null,
      d.state === "review" ? h("button", { onclick: () => regen({ variant: "no_resume" }) }, "Without résumé line") : null,
      editable ? h("button", { class: "danger", onclick: () => act(() => api(`/api/drafts/${id}/reject`, {}), "Rejected").then(closeDrawer) }, "Reject") : null),
    h("h3", null, "Checks"), h("ul", { class: "issues" }, (d.quality.issues || []).map(i => h("li", { class: i.severity }, `${i.severity === "block" ? "Blocking" : "Warning"}: ${i.message}`)),
      !(d.quality.issues || []).length ? h("li", null, "No issues found.") : null),
    h("h3", null, "What the email is based on (internal; not in the email)"),
    table([["Claim", r => r.claim], ["Kind", r => r.kind], ["Source", r => r.source && String(r.source).startsWith("http") ? ext(r.source, "source") : (r.source || "")]], d.evidence_panel),
    d.score_breakdown ? h("div", { class: "card small" }, h("b", null, `Relevance ${d.score_breakdown.total}/100 `), Object.entries(d.score_breakdown.parts).map(([k, v]) => `${k} ${v}/${d.score_breakdown.weights[k]}`).join(" · "),
      h("div", null, "Strongest: " + d.score_breakdown.strongest), h("div", null, "Weakest: " + d.score_breakdown.uncertainty), h("div", { class: "muted" }, "No points are ever given for advertising a vacancy.")) : null,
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
    ["Employer", r => r.employer], ["To", r => r.name || r.contact], ["Role", r => r.role || "—"], ["View", r => VIEW_LABEL[r.view] || "—"], ["Subject", r => r.subject], ["Relevance", r => String(r.score ?? "—")],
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
      `Queue target: two per field (${Object.entries(q.track_counts).map(([k, v]) => `${TRACK_LABEL[k]} ${v}`).join(", ")}). Broad discovery never sends anything: only the exact items you freeze and approve are scheduled.`),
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
        h("div", null, "Employer · view"), h("div", null, `${it.employer_name} · ${VIEW_LABEL[it.view] || "—"}${it.job_title ? " · vacancy: " + it.job_title : ""}`), h("div", null, "Address source"), h("div", null, ext(it.source_url, "sealed source")),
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
  const kinds = [["replied", "Replied"], ["useful_reply", "Useful reply"], ["resume_requested", "Asked for résumé"], ["introduction", "Introduced me"], ["interview", "Interview"], ["interested", "Interested"], ["referral", "Referral"], ["declined", "Declined"], ["out_of_office", "Out of office"], ["bounced", "Bounced"], ["wrong_person", "Wrong person"], ["stop_contacting", "Stop"], ["still_waiting", "Still waiting"]];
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
  const metrics = [["companies_found", "Companies found"], ["companies_checked", "Companies checked for people"], ["people_found", "People found"],
    ["work_emails_located", "Work emails located"], ["eligible_recipients", "Eligible recipients"], ["needs_your_decision", "Need your decision"],
    ["inferred_addresses_not_used", "Inferred addresses (never used)"], ["drafts", "Drafts"], ["approvals", "Approvals"], ["pending", "Pending"],
    ["accepted_by_gmail", "Accepted by Gmail"], ["accepted_simulated", "Simulated sends"], ["blocked_or_withheld", "Withheld or cancelled"], ["unknown", "Unknown — check Sent"],
    ["bounces", "Bounces"], ["replies", "Replies"], ["useful_replies", "Useful replies"], ["resume_requests", "Résumé requests"], ["introductions", "Introductions"],
    ["interviews", "Interviews"], ["missing_outcome_data", "No outcome recorded"], ["jobs_in_database", "Vacancies stored (job search)"]];
  return h("div", null, h("h1", null, "Results"), h("p", { class: "muted small" }, `Observation period ${fmt(r.observation_period.from)} – ${fmt(r.observation_period.to)}.`),
    h("div", { class: "grid" }, metrics.map(([m, label]) => h("div", { class: "card" }, h("div", { class: "muted small" }, label), h("div", { class: "big" }, String(r[m] ?? 0))))),
    h("div", { class: "card" }, `Known replies per unique person contacted: ${r.reply_rate.numerator} / ${r.reply_rate.denominator}` + (r.reply_rate.rate != null ? ` = ${(r.reply_rate.rate * 100).toFixed(1)}%` : " (no denominator yet)")),
    h("ul", { class: "small" }, r.notes.map(n => h("li", null, n))),
    h("h2", null, "Outcomes by subject style"), h("p", { class: "muted small" }, "Which subject lines lead to useful replies, résumé requests, introductions and interviews. Opens are never tracked."),
    table([["Subject style", x => x.style], ["Contacted", x => String(x.contacted)], ["Replies", x => String(x.replies)], ["Useful", x => String(x.useful)], ["Résumé requests", x => String(x.resume_requests)], ["Introductions", x => String(x.introductions)], ["Interviews", x => String(x.interviews)]], r.by_subject_style),
    h("h2", null, "By view"), table([["View", x => VIEW_LABEL[x.view] || x.view], ["Contacted", x => String(x.contacted)], ["Replies", x => String(x.replies)]], r.by_view),
    h("h2", null, "By country"), table([["Country", x => x.country], ["Companies", x => String(x.companies)], ["People", x => String(x.people)], ["Emails", x => String(x.emails || 0)]], r.by_country),
    h("h2", null, "By remote eligibility"), table([["Label", x => LABELS[x.label] || x.label], ["Companies", x => String(x.companies)], ["People", x => String(x.people)], ["Emails", x => String(x.emails || 0)]], r.by_remote_label),
    h("h2", null, "By role"), table([["Role", x => (x.role || "").replace(/_/g, " ")], ["People", x => String(x.people)], ["Emails", x => String(x.emails || 0)]], r.by_role),
    h("h2", null, "By source"), table([["Source", x => x.source], ["People", x => String(x.people)], ["With address", x => String(x.with_address)]], r.by_source),
    h("h2", null, "Suggestions this week"), h("ul", null, r.suggestions.map(x => h("li", null, x))),
    h("p", { class: "muted small" }, "Suggestions never change live rules."),
    h("div", { class: "row" }, ["contacts", "employers", "results", "jobs"].map(t => ext(`/api/export/${t}.csv`, `Export ${t} CSV`))));
};

// ------------------------------------------------------------------ settings
RENDER.settings = async () => {
  const s = S.settingsCache = await api("/api/settings");
  const st = s.settings;
  const save = (k, v) => act(() => api("/api/settings", { key: k, value: v }), "Saved").then(() => { S.settingsCache = null; });
  const num = (k, label) => { const i = h("input", { type: "number", min: 0, value: st[k], class: "num" }); return field(label, h("span", null, i, h("button", { onclick: () => save(k, parseInt(i.value, 10)) }, "Save"))); };
  const box = h("div", null, h("h1", null, "Settings"));
  const [opts, conns] = await Promise.all([api("/api/find/options"), api("/api/connectors")]);
  // target roles
  const rt = h("input", { placeholder: "role title, e.g. Spring Boot developer" }), rs = h("input", { placeholder: "skills, comma separated (optional)" });
  const rf = select(TRACKS.map(t => [t, TRACK_LABEL[t]]), "software", () => {});
  box.append(h("h2", null, "Target roles"), h("p", { class: "muted small" }, "The one role each enquiry names. Fields stay as before; add custom roles and skills here."),
    table([["Role", r => r.title], ["Field", r => TRACK_LABEL[r.field] || r.field], ["Subject word", r => r.short], ["Team word", r => r.team], ["Custom", r => r.custom ? "yes" : ""]], opts.roles),
    h("div", { class: "row" }, rt, rf, rs, h("button", { onclick: () => act(() => api("/api/roles", { title: rt.value, field: rf.value, skills: rs.value.split(",").map(x => x.trim()).filter(Boolean) }), "Role added").then(() => go("settings")) }, "Add role")));
  // connectors
  const budgetInput = (cid, cur) => { const i = h("input", { type: "number", min: 0, value: cur ?? 0, class: "num" }); return i; };
  const connRow = (c) => {
    let ctl = null;
    if (c.id === "hunter") { const i = budgetInput(c.id, c.budget); ctl = h("span", null, h("label", { class: "small" }, h("input", { type: "checkbox", checked: c.enabled, onchange: (e) => save("enrichment", { hunter: { enabled: e.target.checked, budget_credits: parseFloat(i.value) || 0 } }).then(() => go("settings")) }), " on"), " budget ", i, " credits"); }
    else if (c.id === "search_api") { const i = budgetInput(c.id, c.budget); ctl = h("span", null, h("label", { class: "small" }, h("input", { type: "checkbox", checked: c.enabled, onchange: (e) => save("search_api", { enabled: e.target.checked, provider: "brave", budget_queries: parseFloat(i.value) || 0 }).then(() => go("settings")) }), " on"), " budget ", i, " queries"); }
    else if (["apollo_search", "apollo_enrich", "snov"].includes(c.id)) { const i = budgetInput(c.id, c.budget); const key = c.id === "apollo_search" ? "budget_requests" : "budget_credits";
      ctl = h("span", null, h("label", { class: "small" }, h("input", { type: "checkbox", checked: c.enabled, onchange: (e) => save("connectors", { [c.id]: { enabled: e.target.checked, [key]: parseFloat(i.value) || 0 } }).then(() => go("settings")) }), " on"), " budget ", i, c.id === "apollo_search" ? " requests" : " credits"); }
    else if (["remoteintech", "himalayas", "websites", "directory_pages"].includes(c.id)) { ctl = h("label", { class: "small" }, h("input", { type: "checkbox", checked: c.enabled, onchange: (e) => save("connectors", { [c.id]: { enabled: e.target.checked } }).then(() => go("settings")) }), " on"); }
    else if (c.id === "job_feeds") { ctl = h("label", { class: "small" }, h("input", { type: "checkbox", checked: c.enabled, onchange: (e) => save("job_search", { enabled: e.target.checked }).then(() => go("settings")) }), " job search on"); }
    return { ...c, ctl };
  };
  box.append(h("h2", null, "Connectors"), h("p", { class: "muted small" }, `Free sources work without keys. Paid or account sources are off with a zero budget; the spending limit is $${conns.spending_limit_usd} and ReachDesk never buys credits or starts trials. A missing key or an exhausted quota leaves the free sources running. Keys come only from environment variables.`),
    table([["Connector", c => h("span", null, c.label, h("div", { class: "muted small" }, c.finds))], ["Kind", c => c.kind], ["Status", c => chip(c.status.replace(/_/g, " "), { ready: "ok", ok: "ok", off: "", needs_key: "warn", budget_zero: "warn", quota_exhausted: "bad", manual_only: "" }[c.status] || "")],
      ["Detail", c => h("span", { class: "small" }, c.detail, c.last_checked_at ? ` · last ${fmt(c.last_checked_at)}` : "")], ["Terms and cost", c => h("span", { class: "small" }, c.terms)],
      ["Control", c => c.ctl], ["Docs", c => String(c.docs || "").startsWith("http") ? ext(c.docs, "docs") : (c.docs || "")]], conns.rows.map(connRow)),
    h("div", { class: "card" }, h("label", null, h("input", { type: "checkbox", checked: !!st.allow_provider_reported, onchange: (e) => save("allow_provider_reported", e.target.checked) }),
      " Allow provider-reported addresses in the send queue after I approve each person (off by default). Inferred addresses are never allowed.")),
    h("div", { class: "card small" }, "Directory pages (association members, accelerator portfolios, technology parks, business directories): ",
      (() => { const u = h("input", { class: "wide", placeholder: "https://… one page URL" }); return h("span", null, u, h("button", { onclick: () => act(() => api("/api/leads", { kind: "directory", text: u.value }), "Directory page saved; it is read on the next search") }, "Add directory page")); })()));
  // profile
  box.append(h("h2", null, "Profile fact bank"),
    h("p", { class: "muted small" }, `Kept for your records. v2 enquiries never use these facts: they do not mention your current role, employer, history or experience. Profile confirmed for live use: ${st.profile_confirmed_at ? fmt(st.profile_confirmed_at) : "not yet"}.`),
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
    (() => { const pf = h("input", { type: "file", accept: ".csv" }); const src = select([["snov", "Snov.io export"], ["hunter", "Hunter export"], ["apollo", "Apollo export"], ["csv", "Other CSV"]], "snov", () => {});
      return h("div", { class: "row" }, h("span", { class: "small" }, "People export (leads only; an imported row can never authorise a send):"), pf, src,
        h("button", { onclick: async () => { const f = pf.files[0]; if (!f) return; const b64 = await fileB64(f); const r = await act(() => api("/api/people/import", { filename: f.name, data_b64: b64, source: src.value })); impOut.textContent = JSON.stringify(r, null, 1); } }, "Import people")); })(),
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
