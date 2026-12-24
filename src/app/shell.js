/* shell.js · the app frame and the hash router.
 *   DSA.router  register(name, render, { title, nav }), go(hash), current(), refresh(), on("route")
 *   DSA.shell   applyPrefs(), banner(id, …), clearBanner(id), setToc(items), toggleRevision(),
 *               toggleTheme(), openMore(), refreshNav(), NAV
 * Layout: sidebar from 1024 px; icon rail with a drawer at 641–1023 px; top bar plus a bottom
 * tab bar and a "More" sheet up to 640 px. The template (src/template.html) holds the static
 * frame; this file fills it in. Reference: docs/APP-API.md. */
(function () {
  "use strict";
  const DSA = window.DSA;
  const U = DSA.util, ui = DSA.ui;
  const { html, raw, esc, $, $$, on } = U;
  const APP_TITLE = "DSA Mastery in Java";

  // ------------------------------------------------------------ navigation model
  const NAV = [
    { id: "today", label: "Today", icon: "today", href: "#/today", tab: true },
    { id: "plan", label: "Plan", icon: "calendar", href: "#/plan" },
    { id: "learn", label: "Learn", icon: "learn", href: "#/learn", tab: true },
    { id: "practice", label: "Practice", icon: "practice", href: "#/practice", tab: true },
    { id: "problems", label: "Problems", icon: "problems", href: "#/problems", sep: true },
    { id: "log", label: "Attempt log", short: "Log", icon: "log", href: "#/log" },
    { id: "atlas", label: "Pattern atlas", short: "Atlas", icon: "atlas", href: "#/atlas" },
    { id: "interview", label: "Interview", icon: "interview", href: "#/interview" },
    { id: "projects", label: "Projects", icon: "projects", href: "#/projects" },
    { id: "reference", label: "Reference", icon: "reference", href: "#/reference" },
    { id: "progress", label: "Progress", icon: "progress", href: "#/progress", tab: true, sep: true },
    { id: "notes", label: "Notes", icon: "notes", href: "#/notes" },
    { id: "settings", label: "Settings", icon: "settings", href: "#/settings" }
  ];
  // routes whose screen belongs to another nav item
  const ROUTE_NAV = {
    session: "today", welcome: null, review: "practice", drill: "practice", problem: "problems", bugs: "log",
    mocks: "interview", mock: "interview", oa: "interview", companies: "interview",
    glossary: "reference", toolbox: "reference", stuck: "reference", dev: null
  };

  // ------------------------------------------------------------ router
  const routes = Object.create(null);
  const routeBus = U.emitter();
  let current = null, cleanup = null, controller = null, seq = 0, started = false, firstRender = true, titleSet = false;

  /**
   * "#/learn/m05/m05-l4?tab=x" → { name: "learn", args: ["m05", "m05-l4"], params: { tab: "x" } }.
   * A second "#" names a part of the page: "#/learn/m05/m05-l4#trace" → anchor "trace" (after the
   * render, the element with that id is scrolled to and focused).
   */
  function parse(hash) {
    let h = String(hash || "").replace(/^#/, "");
    if (h && !h.startsWith("/")) return null;                 // an in-page anchor such as #main
    const full = "#/" + h.replace(/^\//, "");
    const at = h.indexOf("#");
    const anchor = at >= 0 ? h.slice(at + 1) : "";
    if (at >= 0) h = h.slice(0, at);
    const [path, query = ""] = h.replace(/^\//, "").split("?");
    const segs = path.split("/").filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
    const params = Object.fromEntries(new URLSearchParams(query));
    for (let k = segs.length; k > 0; k--) {                  // the longest registered prefix wins
      const name = segs.slice(0, k).join("/");
      if (routes[name]) return { name, args: segs.slice(k), params, hash: full, path: segs, anchor };
    }
    return { name: segs[0] || "", args: segs.slice(1), params, hash: full, path: segs, anchor, unknown: true };
  }

  /**
   * register("problem", (root, [pid], ctx) => { …; return cleanup }, { title, nav })
   * title: a string or (args, ctx) => string; nav: the id of the NAV item to highlight.
   */
  function register(name, render, opts = {}) {
    routes[name] = { name, render, title: opts.title, nav: opts.nav };
    if (started && current && current.unknown && (current.path.join("/") + "/").startsWith(name + "/")) render0();
  }
  function setTitle(t) { titleSet = true; document.title = t ? `${t} · ${APP_TITLE}` : APP_TITLE; }
  function teardown() {
    if (controller) controller.abort();
    if (typeof cleanup === "function") { try { cleanup(); } catch (e) { console.error("DSA: cleanup failed", e); } }
    cleanup = null;
  }

  function defaultHash() {
    const d = DSA.store.data;
    return d && d.profile.onboarded ? "#/today" : "#/welcome";
  }

  /** Renders the route in location.hash into <main>. */
  async function render0(opts = {}) {
    const r = parse(location.hash);
    if (!r) return;
    if (!r.name) { history.replaceState(history.state, "", defaultHash()); return render0(opts); }
    const mySeq = ++seq;
    teardown();
    current = r;
    controller = new AbortController();
    titleSet = false;
    const main = document.getElementById("main");
    main.innerHTML = "";
    main.className = "main";
    main.dataset.route = r.name;
    main.removeAttribute("data-rendered");
    setToc(null);
    closeDrawer();
    markNav();
    const route = r.unknown ? null : routes[r.name];
    const ctx = {
      name: r.name, args: r.args, params: r.params, hash: r.hash, signal: controller.signal,
      title: setTitle, refresh: () => render0({ keepScroll: true })
    };
    let ret = null;
    try {
      ret = route ? route.render(main, r.args, ctx) : placeholder(main, r);
      if (ret && typeof ret.then === "function") ret = await ret;
    } catch (e) {
      console.error("DSA: the screen \"" + r.name + "\" failed to render", e);
      errorView(main, r, e);
      ret = null;
    }
    if (mySeq !== seq) { if (typeof ret === "function") ret(); return; }  // a newer navigation won
    cleanup = typeof ret === "function" ? ret : null;
    if (!titleSet) {
      const t = route && route.title;
      const h1 = main.querySelector("h1");
      setTitle(typeof t === "function" ? t(r.args, ctx) : t || (h1 ? h1.textContent.trim() : ""));
    }
    ui.enhance(main);
    afterRender(r, opts);
  }

  function afterRender(r, opts) {
    const main = document.getElementById("main");
    let y = 0;
    if (opts.restoreScroll != null) y = opts.restoreScroll;
    else if (opts.keepScroll) y = window.scrollY;
    else if (history.state && typeof history.state.scroll === "number") y = history.state.scroll;
    window.scrollTo(0, y);
    if (y) requestAnimationFrame(() => window.scrollTo(0, y));
    const part = r.anchor && !opts.keepScroll ? document.getElementById(r.anchor) : null;
    if (part && main.contains(part)) {
      // a link to a part of the page (#/learn/m05/m05-l4#trace): show it and move focus there
      if (!part.matches("a[href], button, input, select, textarea, [tabindex]")) part.setAttribute("tabindex", "-1");
      part.scrollIntoView({ block: "start" });
      part.focus({ preventScroll: true });
      if (!firstRender) refreshNav();
    } else if (!firstRender && !opts.keepScroll) {
      // move focus to the page heading so screen readers announce the new page
      const h = main.querySelector("h1") || main;
      if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
      refreshNav();                                  // focus has left the sidebar: bring it up to date
    }
    firstRender = false;
    main.setAttribute("data-rendered", r.hash);           // tests wait for main[data-rendered]
    DSA.store.update(d => { d.last.route = r.hash; d.last.scroll = y; }, { silent: true });
    routeBus.emit("route", { name: r.name, args: r.args, params: r.params, hash: r.hash });
  }

  function go(hash, opts = {}) {
    hash = String(hash || "");
    if (!hash.startsWith("#")) hash = "#" + (hash.startsWith("/") ? "" : "/") + hash;
    rememberScroll();
    if (opts.replace) { history.replaceState(null, "", hash); render0(); }
    else if (location.hash === hash) render0({ keepScroll: !!opts.keepScroll });
    else location.hash = hash;
  }
  /** Saves the scroll position in the current history entry (restored on back/forward). */
  function rememberScroll() {
    try { history.replaceState(Object.assign({}, history.state, { scroll: Math.round(window.scrollY) }), ""); } catch (e) { /* Safari rate limit */ }
  }

  function startRouter() {
    started = true;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.addEventListener("hashchange", () => render0());
    window.addEventListener("scroll", U.debounce(rememberScroll, 200), { passive: true });
    // links to routes: remember where we were before leaving
    document.addEventListener("click", e => { const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (a) rememberScroll(); }, true);
    // reopening the file: no hash means "where I left off"
    const d = DSA.store.data, last = d.last || {};
    let restore = null;
    const r = parse(location.hash);
    if (!r || !r.name) {
      const target = !d.profile.onboarded ? "#/welcome" : last.route && parse(last.route) && parse(last.route).name ? last.route : "#/today";
      if (target === last.route) restore = last.scroll || 0;
      history.replaceState(null, "", target);
    } else if (location.hash === last.route) restore = last.scroll || 0;
    render0({ restoreScroll: restore });
  }

  function placeholder(main, r) {
    const dev = !!(DSA.C && DSA.C.meta && DSA.C.meta.dev);
    const path = "#/" + r.path.join("/");
    const links = html`<a class="btn btn-secondary" href="#/today">${ui.icon("today")}Today</a><a class="btn btn-secondary" href="#/learn">${ui.icon("learn")}Learn</a><a class="btn btn-secondary" href="#/settings">${ui.icon("settings")}Settings</a>${dev ? html`<a class="btn btn-ghost" href="#/dev/ui">${ui.icon("grid")}Component gallery</a>` : ""}`;
    if (dev) {
      main.innerHTML = String(html`${ui.pageHead({ eyebrow: "Development build", title: "This screen is part of a later build step", lead: html`Nothing is registered for <code>${path}</code> yet. A later build step adds it with <code>DSA.router.register("${r.path[0] || ""}", …)</code>.` })}
        ${ui.empty({ icon: "code", level: 2, title: "Not built yet", msg: "These screens already work:", actions: links })}`);
      setTitle("Later build step");
    } else {
      main.innerHTML = String(html`${ui.pageHead({ title: "Page not found", lead: html`There is no page at <code>${path}</code>. It may have moved, or the link may be mistyped.` })}
        ${ui.empty({ icon: "search", level: 2, title: "Try one of these", msg: "Or press / to search the course.", actions: links })}`);
      setTitle("Page not found");
    }
  }
  function errorView(main, r, e) {
    const dev = !!(DSA.C && DSA.C.meta && DSA.C.meta.dev);
    main.innerHTML = String(html`${ui.pageHead({ title: "Something went wrong on this page", lead: "The page could not be shown. Your saved progress is not affected." })}
      ${ui.callout("bad", html`<p><b>${(e && e.name) || "Error"}:</b> ${(e && e.message) || String(e)}</p>${dev && e && e.stack ? html`<pre data-no-enhance class="small" style="white-space:pre-wrap;overflow-wrap:anywhere">${e.stack}</pre>` : ""}`, { title: "Details" })}
      <p class="btn-row"><a class="btn btn-primary" href="#/today">Go to Today</a><button type="button" class="btn btn-secondary" data-action="reload-route">Try again</button></p>`);
    setTitle("Error");
  }

  // ------------------------------------------------------------ navigation rendering
  const navOf = r => {
    if (!r) return null;
    const route = routes[r.name];
    if (route && route.nav !== undefined) return route.nav;
    const top = r.path[0] || r.name;
    if (top in ROUTE_NAV) return ROUTE_NAV[top];
    return NAV.some(n => n.id === top) ? top : null;
  };
  const sessionsDone = () => {
    const s = DSA.store.data.sessions;
    return DSA.course.sessions().filter(x => s[x.id] && s[x.id].status === "done").length;
  };
  const openPhases = new Set();
  let phasesTouched = false;

  function currentModuleId() {
    const r = current;
    if (r && r.name === "learn" && /^m\d\d$/.test(r.args[0] || "")) return r.args[0];
    const next = DSA.course.sessions().find(x => !(DSA.store.data.sessions[x.id] && DSA.store.data.sessions[x.id].status === "done"));
    return next ? next.module : null;
  }

  function sidebarHTML() {
    const d = DSA.store.data;
    const all = DSA.course.sessions();
    const done = sessionsDone(), total = all.length;
    const next = all.find(x => !(d.sessions[x.id] && d.sessions[x.id].status === "done"));
    const active = navOf(current);
    const curMod = currentModuleId();
    const mods = DSA.course.modules();
    if (!phasesTouched && curMod) { const m = DSA.course.module(curMod); if (m) openPhases.add(m.phase); }
    const navLinks = NAV.map(n => html`${n.sep ? raw('<li class="sb-sep" role="presentation"></li>') : ""}<li><a class="sb-link" href="${n.href}" data-nav="${n.id}"${n.id === active ? raw(' aria-current="page"') : ""}>${ui.icon(n.icon)}<span class="sb-full">${n.label}</span><span class="sb-short">${n.short || n.label}</span></a></li>`);
    const phases = DSA.course.phases().map(ph => {
      const pm = mods.filter(m => m.phase === ph.id);
      const pSessions = pm.reduce((a, m) => a + (m.sessions || []).length, 0);
      const pDone = pm.reduce((a, m) => a + (m.sessions || []).filter(id => d.sessions[id] && d.sessions[id].status === "done").length, 0);
      const items = pm.map(m => {
        const n = (m.sessions || []).length;
        const k = (m.sessions || []).filter(id => d.sessions[id] && d.sessions[id].status === "done").length;
        const p = U.pct(k, n);
        return html`<li><a class="sb-mod${k === n && n ? " is-done" : ""}" href="#/learn/${m.id}" title="M${m.num} ${m.title}"${m.id === curMod && active === "learn" ? raw(' aria-current="page"') : ""}><span class="sb-mod-num" aria-hidden="true">${m.num}</span><span class="sb-mod-title">${m.title}</span><span class="sb-mod-bar" aria-hidden="true"><span style="width:${p}%"></span></span><span class="sr-only">Module ${m.num}, ${k} of ${n} sessions done</span></a></li>`;
      });
      return html`<details class="sb-phase" data-phase="${ph.id}"${openPhases.has(ph.id) ? raw(" open") : ""}><summary>${ui.icon("chevron")}<span class="sb-phase-name">Phase ${ph.id} · ${ph.title}</span><span class="sb-count" aria-label="${pDone} of ${pSessions} sessions done">${pDone}/${pSessions}</span></summary><ul class="sb-mods" role="list">${items}</ul></details>`;
    });
    return html`<div class="sb-progress">
        <div class="sb-progress-head"><b>Course progress</b><span class="num muted">${done} / ${total}</span></div>
        ${ui.progressBar(U.pct(done, total), { label: "Course progress", valueText: `${done} of ${total} module sessions done` })}
        <p class="sb-progress-sub">${next ? html`Next: <a href="${DSA.course.link(next.id) || "#/today"}">${next.kind === "lesson" ? `Lesson ${next.num} ` : ""}${next.title}</a>` : total ? "All module sessions done: maintenance mode" : "The course outline is not loaded"}</p>
      </div>
      <ul class="sb-nav" role="list">${navLinks}</ul>
      ${mods.length ? html`<p class="sb-group-title" id="sb-modules-title">Modules</p><div class="sb-modules" role="group" aria-labelledby="sb-modules-title">${phases}</div>` : ""}`;
  }
  function tabbarHTML() {
    const active = navOf(current);
    const tabs = NAV.filter(n => n.tab);
    const inMore = active && !tabs.some(t => t.id === active);
    return html`${tabs.map(n => html`<a class="tab-item" href="${n.href}"${n.id === active ? raw(' aria-current="page"') : ""}>${ui.icon(n.icon)}<span class="tab-label">${n.label}</span></a>`)}<button type="button" class="tab-item" data-action="more" aria-haspopup="dialog"${inMore ? raw(' aria-current="page"') : ""}>${ui.icon("more")}<span class="tab-label">More</span></button>`;
  }

  let navTimer = 0;
  /** Re-renders the sidebar and tab bar (batched; skipped while focus is inside the sidebar). */
  function refreshNav() {
    if (navTimer) return;
    navTimer = requestAnimationFrame(() => {
      navTimer = 0;
      const sb = document.getElementById("sidebar");
      if (sb && !sb.contains(document.activeElement)) { sb.innerHTML = String(sidebarHTML()); }
      else if (sb) markNav();
      const tb = document.getElementById("tabbar");
      if (tb && !tb.contains(document.activeElement)) tb.innerHTML = String(tabbarHTML());
    });
  }
  /** Updates aria-current in place (cheap, keeps focus). */
  function markNav() {
    const active = navOf(current);
    for (const a of $$("#sidebar [data-nav]")) { if (a.dataset.nav === active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
    refreshNav();
  }

  // ------------------------------------------------------------ the drawer (641–1023 px)
  const rail = window.matchMedia("(min-width: 641px) and (max-width: 1023px)");
  function openDrawer() {
    const sb = $("#sidebar");
    if (!rail.matches || sb.classList.contains("is-open")) return;
    sb.classList.add("is-open");
    $("#scrim").hidden = false;
    $("#sidebar-toggle").setAttribute("aria-expanded", "true");
    $("#sidebar-toggle").setAttribute("aria-label", "Hide navigation");
    const first = sb.querySelector("a, button, summary");
    if (first) first.focus();
  }
  function closeDrawer(returnFocus) {
    const sb = $("#sidebar");
    if (!sb || !sb.classList.contains("is-open")) return;
    sb.classList.remove("is-open");
    $("#scrim").hidden = true;
    $("#sidebar-toggle").setAttribute("aria-expanded", "false");
    $("#sidebar-toggle").setAttribute("aria-label", "Show navigation");
    if (returnFocus) $("#sidebar-toggle").focus();
  }

  // ------------------------------------------------------------ preferences
  const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
  const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const resolvedTheme = s => (s.theme === "dark" || (s.theme === "system" && mqDark.matches) ? "dark" : "light");
  /** Applies theme, text size, motion and revision mode from the settings (cheap; call freely). */
  function applyPrefs() {
    const d = DSA.store.data;
    if (!d) return;
    const s = d.settings, root = document.documentElement, body = document.body;
    const theme = resolvedTheme(s);
    root.dataset.theme = theme;
    root.dataset.themePref = s.theme;
    for (const k of ["s", "m", "l"]) root.classList.toggle("text-" + k, s.textSize === k);
    body.classList.toggle("reduce-motion", s.motion === "reduce" || (s.motion !== "full" && mqReduce.matches));
    body.classList.toggle("revision", !!s.revision);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0f1016" : "#ffffff");
    for (const b of $$('[data-action="revision"]')) b.setAttribute("aria-pressed", String(!!s.revision));
    for (const b of $$('[data-action="theme"]')) b.setAttribute("aria-pressed", String(theme === "dark"));
  }
  mqDark.addEventListener("change", applyPrefs);
  mqReduce.addEventListener("change", applyPrefs);

  function toggleRevision() {
    const on = !DSA.store.data.settings.revision;
    DSA.store.set("settings.revision", on);
    ui.announce(on ? "Revision mode on: only the essentials are shown." : "Revision mode off.");
    ui.toast(on ? "Revision mode on: only the essentials are shown." : "Revision mode off.", "info", { timeout: 3000 });
  }
  function toggleTheme() {
    const dark = resolvedTheme(DSA.store.data.settings) === "dark";
    DSA.store.set("settings.theme", dark ? "light" : "dark");
    ui.announce(dark ? "Light theme" : "Dark theme");
  }

  // ------------------------------------------------------------ banners
  /**
   * banner(id, { tone: "warn" | "info" | "bad", icon, title, text, actions: [{ label, primary, onClick }], dismissible })
   * Shows (or replaces) a notice above the page. clearBanner(id) removes it.
   */
  function banner(id, o = {}) {
    clearBanner(id);
    const box = document.getElementById("banners");
    if (!box) return null;
    const el = document.createElement("div");
    const tone = ["warn", "info", "bad"].includes(o.tone) ? o.tone : "warn";
    el.className = "banner" + (tone === "warn" ? "" : " banner-" + tone);
    el.dataset.banner = id;
    el.setAttribute("role", tone === "info" ? "status" : "alert");
    el.innerHTML = String(html`${ui.icon(o.icon || (tone === "info" ? "info" : "alert"))}<div class="banner-text">${o.title ? html`<b>${o.title}.</b> ` : ""}${ui.asText(o.text)}</div><div class="banner-actions">${(o.actions || []).map((a, i) => html`<button type="button" class="btn btn-sm ${a.primary ? "btn-primary" : "btn-secondary"}" data-banner-action="${i}">${a.label}</button>`)}${o.dismissible ? html`<button type="button" class="icon-btn" data-banner-close aria-label="Dismiss">${ui.icon("x")}</button>` : ""}</div>`);
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-banner-action]");
      if (b) { const a = o.actions[+b.dataset.bannerAction]; if (a && a.onClick) a.onClick(el); return; }
      if (e.target.closest("[data-banner-close]")) clearBanner(id);
    });
    box.appendChild(el);
    return el;
  }
  function clearBanner(id) { const el = document.querySelector(`#banners [data-banner="${CSS.escape(id)}"]`); if (el) el.remove(); }

  const exportNow = async () => {
    try { const name = await DSA.store.exportFile(); ui.toast(`Backup saved as ${name}.`, "ok"); }
    catch (e) { ui.toast("The backup could not be created: " + e.message, "bad"); }
  };
  function storageBanners() {
    const S = DSA.store;
    if (S.blocked) banner("storage", {
      tone: "warn", icon: "storage", title: "Progress is not being saved",
      text: "This browser blocks storage for this file, so your progress lives only in this tab. Export a backup before you close it and import it next time. Allowing site data for local files fixes this.",
      actions: [{ label: "Export backup", primary: true, onClick: exportNow }]
    }); else clearBanner("storage");
    if (S.quotaFull) banner("quota", {
      tone: "bad", icon: "storage", title: "Storage is full",
      text: `Your latest changes are kept in this tab but could not be saved (your progress uses ${Math.round(S.bytes() / 1024)} KB). Export a backup now, then free space, for example by shortening long notes, and try again.`,
      actions: [{ label: "Export backup", primary: true, onClick: exportNow }, { label: "Try again", onClick: () => { if (DSA.store.save()) ui.toast("Saved.", "ok"); else ui.toast("Still full. Export a backup to keep your changes.", "warn"); } }]
    }); else clearBanner("quota");
    if (S.paused === "recovery") banner("recovery", {
      tone: "bad", title: "Your saved progress could not be read",
      text: "The saved data is damaged, so the course started fresh. Download the damaged data to keep a copy, then choose Start fresh, or import a backup. Nothing is saved until you choose.",
      actions: [
        { label: "Download saved data", primary: true, onClick: () => { DSA.store.downloadRaw(); } },
        { label: "Import a backup", onClick: () => go("#/settings?section=backup") },
        { label: "Start fresh", onClick: () => { DSA.store.startFresh(); ui.toast("Starting fresh. New progress is saved from now on.", "ok"); } }
      ]
    }); else clearBanner("recovery");
    if (S.paused === "newer") banner("newer", {
      tone: "warn", title: "This copy of the course is older than your saved progress",
      text: "Your progress was saved by a newer version of the course file. This copy shows it but does not save changes, so nothing is overwritten. Open the newer file to continue.",
      actions: [{ label: "Export backup", onClick: exportNow }]
    }); else clearBanner("newer");
    if (S.paused === "external") banner("external", {
      tone: "info", icon: "refresh", title: "Progress changed in another tab",
      text: "This tab has stopped saving so that it does not overwrite those changes. Reload to continue with the latest progress, or keep this tab's version (it replaces the other tab's changes).",
      actions: [{ label: "Reload", primary: true, onClick: () => DSA.store.resolveExternal("reload") }, { label: "Keep this tab's version", onClick: () => { DSA.store.resolveExternal("keep"); ui.toast("This tab's version is saved.", "ok"); } }]
    }); else clearBanner("external");
    renderFooter();
  }

  // ------------------------------------------------------------ "On this page"
  let tocObserver = null;
  /**
   * setToc([{ id, label }], { title }) shows an "On this page" list beside the page from
   * 1280 px (the router clears it on every navigation). setToc(null) removes it.
   */
  function setToc(items, opts = {}) {
    const el = document.getElementById("toc"), content = document.getElementById("content");
    if (!el) return;
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    if (!items || !items.length) { el.hidden = true; el.innerHTML = ""; content.classList.remove("has-toc"); return; }
    el.innerHTML = String(html`<p class="toc-title">${opts.title || "On this page"}</p><ul>${items.map(it => html`<li><a href="#${it.id}" data-toc="${it.id}">${it.label}</a></li>`)}</ul>`);
    el.hidden = false;
    content.classList.add("has-toc");
    if ("IntersectionObserver" in window) {
      tocObserver = new IntersectionObserver(entries => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          for (const a of el.querySelectorAll("a")) a.removeAttribute("aria-current");
          const cur = el.querySelector(`a[data-toc="${CSS.escape(en.target.id)}"]`);
          if (cur) cur.setAttribute("aria-current", "true");
        }
      }, { rootMargin: "-72px 0px -70% 0px" });
      for (const it of items) { const t = document.getElementById(it.id); if (t) tocObserver.observe(t); }
    }
  }

  // ------------------------------------------------------------ the "More" sheet (phones)
  function openMore(opener) {
    const active = navOf(current);
    const items = NAV.filter(n => !n.tab);
    const s = DSA.store.data.settings;
    const h = ui.dialog({
      title: "More", sheet: true, actions: [],
      body: html`<nav aria-label="More pages"><ul class="more-grid" role="list">${items.map(n => html`<li><a class="more-link" href="${n.href}"${n.id === active ? raw(' aria-current="page"') : ""}>${ui.icon(n.icon)}<span>${n.short || n.label}</span></a></li>`)}</ul></nav>
        <div class="more-row"><button type="button" class="btn btn-secondary" data-more="search">${ui.icon("search")}Search</button><button type="button" class="btn btn-secondary" data-more="theme" aria-pressed="${resolvedTheme(s) === "dark"}">${ui.icon("moon")}Dark theme</button><button type="button" class="btn btn-secondary" data-more="revision" aria-pressed="${!!s.revision}">${ui.icon("bolt")}Revision mode</button></div>`
    });
    if (opener) opener.setAttribute("aria-expanded", "true");
    h.closed.then(() => { if (opener && opener.isConnected) opener.setAttribute("aria-expanded", "false"); });
    h.el.addEventListener("click", e => {
      if (e.target.closest("a.more-link")) { h.close("nav"); return; }
      const b = e.target.closest("[data-more]");
      if (!b) return;
      if (b.dataset.more === "search") { h.close("search"); setTimeout(() => DSA.search && DSA.search.open(), 0); }
      if (b.dataset.more === "theme") { toggleTheme(); b.setAttribute("aria-pressed", String(resolvedTheme(DSA.store.data.settings) === "dark")); }
      if (b.dataset.more === "revision") { toggleRevision(); b.setAttribute("aria-pressed", String(!!DSA.store.data.settings.revision)); }
    });
    return h;
  }

  // ------------------------------------------------------------ footer
  function renderFooter() {
    const f = document.getElementById("footer");
    if (!f || !DSA.C) return;
    const meta = DSA.C.meta || {};
    const S = DSA.store;
    const status = S.ok ? "Progress saved on this device" : S.blocked ? "Progress kept in this tab only" : S.quotaFull ? "Storage full: not saved" : S.paused ? "Saving paused" : "";
    f.innerHTML = String(html`<div class="footer-row"><span>${APP_TITLE} · offline course</span>${meta.builtAt ? html`<span>Built ${U.fmtDate(U.iso(new Date(meta.builtAt)), { noWeekday: true })}</span>` : ""}${meta.dev ? ui.badge("Development build", "warn") : ""}<span><span class="status-dot ${S.ok ? "ok" : "warn"}" aria-hidden="true"></span> ${status}</span><a href="#/settings/sources">Versions &amp; sources</a></div>`);
  }

  // ------------------------------------------------------------ init
  function bindGlobal() {
    on(document, "click", '[data-action="search"]', () => DSA.search && DSA.search.open());
    on(document, "click", '[data-action="revision"]', toggleRevision);
    on(document, "click", '[data-action="theme"]', toggleTheme);
    on(document, "click", '[data-action="more"]', (e, b) => openMore(b));
    on(document, "click", '[data-action="reload-route"]', () => render0());
    on(document, "click", "#sidebar-toggle", () => ($("#sidebar").classList.contains("is-open") ? closeDrawer(true) : openDrawer()));
    on(document, "click", "#scrim", () => closeDrawer(true));
    document.addEventListener("toggle", e => {
      const dEl = e.target;
      if (!(dEl instanceof HTMLDetailsElement) || !dEl.matches("#sidebar .sb-phase")) return;
      phasesTouched = true;
      const id = +dEl.dataset.phase;
      if (dEl.open) openPhases.add(id); else openPhases.delete(id);
    }, true);
    // the sidebar drawer closes when focus leaves it
    document.getElementById("sidebar").addEventListener("focusout", e => {
      const sb = $("#sidebar");
      if (sb.classList.contains("is-open") && e.relatedTarget && !sb.contains(e.relatedTarget) && e.relatedTarget.id !== "sidebar-toggle") closeDrawer(false);
    });
    rail.addEventListener("change", () => closeDrawer(false));
    // skip link and in-page anchors (#id) must not change the route
    on(document, "click", 'a[href^="#"]:not([href^="#/"])', (e, a) => {
      const id = decodeURIComponent(a.getAttribute("href").slice(1));
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      if (!target.hasAttribute("tabindex") && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(target.tagName)) target.setAttribute("tabindex", "-1");
      target.scrollIntoView({ behavior: U.reducedMotion() || id === "main" ? "auto" : "smooth", block: "start" });
      target.focus({ preventScroll: true });
    });
    document.addEventListener("keydown", e => {
      if (e.defaultPrevented) return;
      const t = e.target;
      // an editor that wants these keys can call preventDefault() in its own handler
      const typing = t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === "INPUT" && !/^(checkbox|radio|button|submit|reset|range|color|file)$/.test(t.type)));
      const k = e.key;
      if ((k === "k" || k === "K") && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); if (DSA.search) DSA.search.open(); return; }
      if (k === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector("dialog[open]")) { e.preventDefault(); if (DSA.search) DSA.search.open(); return; }
      if (k === "Escape" && $("#sidebar").classList.contains("is-open")) closeDrawer(true);
    });
    // printing: expand collapsed sections, then restore them
    // (exclusive accordions, <details name>, would close each other: drop the name meanwhile)
    let opened = [];
    window.addEventListener("beforeprint", () => {
      // add to the list: a second beforeprint before afterprint (seen when a PDF is made while the
      // page is already in print mode) must not forget the sections opened by the first
      opened = opened.concat($$("details:not([open])"));
      for (const d of $$("details[name]")) { d.dataset.printName = d.getAttribute("name"); d.removeAttribute("name"); }
      for (const d of opened) d.open = true;
    });
    window.addEventListener("afterprint", () => {
      for (const d of opened) d.open = false;
      for (const d of $$("details[data-print-name]")) { d.setAttribute("name", d.dataset.printName); delete d.dataset.printName; }
      opened = [];
    });
  }

  function bindStore() {
    const S = DSA.store;
    S.on("change", info => {
      applyPrefs();
      refreshNav();
      if (info && info.reason === "replace") render0({ keepScroll: false });
    });
    S.on("error", storageBanners);
    S.on("resolved", storageBanners);
    S.on("external", storageBanners);
    S.on("saved", () => { if (!document.querySelector('#footer .status-dot.ok')) renderFooter(); });
    S.on("flush", () => {
      if (!current) return;
      S.update(d => { d.last.route = current.hash; d.last.scroll = Math.round(window.scrollY); }, { silent: true });
    });
  }

  /** Renders the frame (called once by boot.js after the course data is read). */
  function init() {
    ui.svgDefs();
    ui.hydrateIcons(document.getElementById("topbar"));
    applyPrefs();
    const sb = document.getElementById("sidebar");
    sb.innerHTML = String(sidebarHTML());
    document.getElementById("tabbar").innerHTML = String(tabbarHTML());
    bindGlobal();
    bindStore();
    storageBanners();
    renderFooter();
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("motion-ready")));
  }

  DSA.router = {
    register, go, start: startRouter, parse,
    current: () => (current ? { name: current.name, args: current.args.slice(), params: Object.assign({}, current.params), hash: current.hash } : null),
    refresh: () => render0({ keepScroll: true }),
    routes: () => Object.keys(routes),
    on: routeBus.on
  };
  DSA.shell = { NAV, init, applyPrefs, resolvedTheme, banner, clearBanner, setToc, toggleRevision, toggleTheme, openMore, refreshNav, storageBanners, exportNow };
})();
