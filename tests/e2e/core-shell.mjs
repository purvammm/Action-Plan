// core-shell.mjs · the app shell in the real build: first run, routing, search, the three layouts,
// keyboard and focus, themes, motion, text sizes, revision mode, reopening where you left off,
// the focus timer, content enhancement and copy buttons, the boot (theme before the first frame,
// no layout shift), the documented DSA.util helpers, the file input from the keyboard, and axe-core
// on the screens and dialogs that b9.mjs does not scan.
// Run: node tests/e2e/core-shell.mjs   (COURSE_HTML=<file> to test another build; BROWSER=firefox)
import { AxeBuilder } from "@axe-core/playwright";
import { launch, open, go, nav, rendered, ready, watch, check, note, flow, finalChecks, finish, state, S, text, visible, focusRing, tabTo, isChromium, FILE } from "./qa-lib.mjs";

const browser = await launch();

// ------------------------------------------------------------------ first run
await flow("first run", async () => {
  const { ctx, page } = await open(browser, { data: null, label: "first run" });
  await page.goto(FILE);
  await ready(page);
  check("a first run opens #/welcome", (await page.evaluate(() => location.hash)) === "#/welcome", await page.evaluate(() => location.hash));
  check("the title names the screen", /^Welcome · DSA Mastery in Java$/.test(await page.title()), await page.title());
  check("the name defaults to Purvam and the start date to today", (await page.inputValue("#w-name")) === "Purvam" && (await page.inputValue("#w-start")) === (await page.evaluate(() => DSA.util.todayISO())));
  await page.fill("#w-name", "Purvam");
  await page.check('input[name=pace][value=intensive]', { force: true });
  await page.check("#w-pl-m03");
  await page.click('[data-testid="welcome-start"]');
  check("the integrity statement must be accepted", (await page.evaluate(() => location.hash)) === "#/welcome" && await visible(page, "#w-agree-err"));
  await page.check("#w-agree");
  await page.click('[data-testid="welcome-start"]');
  await rendered(page, "#/today");
  const st = await S(page);
  check("Start saves the profile, the pace and the planned placement, then opens Today", st.profile.onboarded && st.settings.pace === "intensive" && st.placement.m03 && st.placement.m03.planned && !!st.profile.integrityAt, JSON.stringify({ p: st.profile, pace: st.settings.pace, pl: st.placement }));
  check("focus moves to the new page's heading", await page.evaluate(() => document.activeElement === document.querySelector("main h1")));
  check("the saved key is the only key written", await page.evaluate(() => Object.keys(localStorage).join()) === "dsa-mastery:v1", await page.evaluate(() => Object.keys(localStorage).join()));
  await ctx.close();
});

// ------------------------------------------------------------------ routes, titles, headings
await flow("routes", async () => {
  const { ctx, page } = await open(browser, { label: "routes" });
  await go(page, "#/today");
  const routes = ["#/today", "#/plan", "#/learn", "#/learn/m05", "#/learn/m05/m05-l4", "#/practice", "#/review", "#/quiz/m05", "#/drill", "#/problems", "#/problem/P0560", "#/log", "#/bugs", "#/atlas", "#/interview", "#/mocks", "#/companies", "#/projects", "#/reference", "#/reference/m05", "#/glossary", "#/toolbox", "#/stuck", "#/progress", "#/notes", "#/settings", "#/settings/sources", "#/settings/import"];
  const bad = [];
  for (const r of routes) {
    await nav(page, r);
    const info = await page.evaluate(() => ({ h1: document.querySelectorAll("main h1").length, title: document.title, err: !!document.querySelector("main .route-error, main [data-route-error]"), text: (document.querySelector("main h1") || {}).textContent || "" }));
    if (info.h1 !== 1 || !/ · DSA Mastery in Java$/.test(info.title) || /not found|could not/i.test(info.text)) bad.push(`${r}: ${info.h1} h1, "${info.title}", "${info.text.slice(0, 40)}"`);
  }
  check(`every main route renders one h1 and a title (${routes.length} routes)`, bad.length === 0, bad.join(" | "));
  await nav(page, "#/no-such-page");
  check("an unknown route shows Page not found with links onward", /Page not found/.test(await text(page, "main h1")) && (await page.locator("main a[href^='#/']").count()) >= 3, await text(page, "main h1"));
  await page.evaluate(() => DSA.router.go("#/"));
  await page.waitForFunction(() => location.hash === "#/today");
  check("#/ goes to Today once onboarded", true);
  await nav(page, "#/learn/m05");
  await nav(page, "#/learn/m05/m05-l4");
  await page.goBack();
  await rendered(page, "#/learn/m05");
  check("the browser's Back button returns to the previous screen", (await page.evaluate(() => location.hash)) === "#/learn/m05");
  await page.goForward();
  await rendered(page, "#/learn/m05/m05-l4");
  check("Forward works too", (await page.evaluate(() => location.hash)) === "#/learn/m05/m05-l4");
  await ctx.close();
});

// ------------------------------------------------------------------ search
await flow("search", async () => {
  const { ctx, page } = await open(browser, { label: "search" });
  await go(page, "#/settings");
  await page.click("main h1");
  await page.keyboard.press("/");
  await page.waitForSelector('[data-testid="search-input"]');
  await page.keyboard.type("prefix sums");
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="search-results"] [role=option]').length > 0);
  const n = await page.locator('[data-testid="search-results"] [role=option]').count();
  check("/ opens search and typing lists results", n > 0, `${n} results`);
  const kinds = await page.evaluate(() => [...document.querySelectorAll('[data-testid="search-results"] [role=option]')].map(o => o.textContent.replace(/\s+/g, " ").trim().slice(0, 60)));
  check("results include the prefix-sums lesson", kinds.some(k => /Prefix sums/i.test(k)), kinds.slice(0, 5).join(" | "));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash !== "#/settings");
  check("Arrow keys and Enter open a result and close search", !(await visible(page, '[data-testid="search-input"]')), await page.evaluate(() => location.hash));
  await page.keyboard.press("Control+K");
  check("Ctrl+K opens search", await visible(page, '[data-testid="search-input"]'));
  await page.keyboard.type("560");
  await page.waitForFunction(() => /Subarray Sum Equals K/.test(document.querySelector('[data-testid="search-results"]').textContent));
  check("searching a number finds LeetCode 560", true);
  for (const [q, want] of [["fenwick", /Fenwick/i], ["amortised", /amortis/i], ["HashMap", /HashMap/]]) {
    await page.fill('[data-testid="search-input"]', q);
    await page.waitForTimeout(120);
    const t = await text(page, '[data-testid="search-results"]');
    check(`search finds "${q}"`, want.test(t || ""), (t || "").slice(0, 100));
  }
  await page.keyboard.press("Escape");
  check("Escape closes search", !(await visible(page, '[data-testid="search-input"]')));
  const ms = await page.evaluate(() => { DSA.search.query("warm"); const t0 = performance.now(); for (let i = 0; i < 20; i++) DSA.search.query("binary search on the answer"); return (performance.now() - t0) / 20; });
  check("a search query takes under 100 ms", ms < 100, `${ms.toFixed(1)} ms per query`);
  await ctx.close();
});

// ------------------------------------------------------------------ the three layouts
await flow("layouts", async () => {
  {
    const { ctx, page } = await open(browser, { width: 1440, height: 900, label: "desktop" });
    await go(page, "#/learn/m05/m05-l4");
    const v = await page.evaluate(() => ({ side: getComputedStyle(document.getElementById("sidebar")).display, w: Math.round(document.getElementById("sidebar").getBoundingClientRect().width), tab: getComputedStyle(document.getElementById("tabbar")).display, toc: !document.getElementById("toc").hidden }));
    check("desktop (1440 px): a full sidebar and no tab bar", v.side !== "none" && v.w > 200 && v.tab === "none", JSON.stringify(v));
    check("desktop: the lesson shows an On this page list", v.toc);
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, { width: 800, height: 1000, label: "tablet" });
    await go(page, "#/settings");
    const rail = await page.evaluate(() => ({ w: Math.round(document.getElementById("sidebar").getBoundingClientRect().width), menu: getComputedStyle(document.getElementById("sidebar-toggle")).display }));
    check("tablet (800 px): an icon rail and a menu button", rail.w < 100 && rail.menu !== "none", JSON.stringify(rail));
    await page.focus("#sidebar-toggle");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    const opened = await page.evaluate(() => ({ open: document.getElementById("sidebar").classList.contains("is-open"), exp: document.getElementById("sidebar-toggle").getAttribute("aria-expanded"), focusIn: document.getElementById("sidebar").contains(document.activeElement) }));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);
    const closed = await page.evaluate(() => ({ open: document.getElementById("sidebar").classList.contains("is-open"), focus: document.activeElement.id }));
    check("the drawer opens with focus inside and closes with Escape, focus back on the button", opened.open && opened.exp === "true" && opened.focusIn && !closed.open && closed.focus === "sidebar-toggle", JSON.stringify([opened, closed]));
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, { width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2, label: "phone" });
    await go(page, "#/settings");
    const vis = await page.evaluate(() => ({ tab: getComputedStyle(document.getElementById("tabbar")).display, side: getComputedStyle(document.getElementById("sidebar")).display, items: [...document.querySelectorAll("#tabbar .tab-item")].map(e => e.textContent.trim()), more: document.querySelector('#tabbar [data-action="more"]').getAttribute("aria-current") }));
    check("phone (390 px): a bottom tab bar (Today, Learn, Practice, Progress, More) and no sidebar", vis.tab !== "none" && vis.side === "none" && vis.items.join() === "Today,Learn,Practice,Progress,More" && vis.more === "page", JSON.stringify(vis));
    await page.tap('#tabbar [data-action="more"]');
    await page.waitForSelector("dialog[open]");
    await page.tap('dialog[open] a[href="#/notes"]');
    await rendered(page, "#/notes");
    check("the More sheet navigates and closes", !(await page.$("dialog[open]")));
    const sizes = await page.evaluate(() => [...document.querySelectorAll("#tabbar .tab-item, .topbar .icon-btn, .topbar .search-trigger")].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); }));
    check("touch targets in the bars are at least 44 px", sizes.length >= 6 && sizes.every(s => s >= 44), sizes.join(","));
    await ctx.close();
  }
});

// ------------------------------------------------------------------ keyboard, focus rings, components
await flow("keyboard", async () => {
  const { ctx, page } = await open(browser, { label: "keyboard" });
  await go(page, "#/settings");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(150);                     // the reduced-motion rule turns the slide-in into a 0.01 ms transition
  const first = await page.evaluate(() => ({ id: document.activeElement.id, top: Math.round(document.activeElement.getBoundingClientRect().top) }));
  check("the skip link is the first tab stop and becomes visible", first.id === "skip-link" && first.top >= 0, JSON.stringify(first));
  await page.keyboard.press("Enter");
  check("the skip link moves focus to the content", await page.evaluate(() => document.activeElement.id === "main" && location.hash === "#/settings"));
  const noRing = [];
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Tab");
    if (!(await focusRing(page))) noRing.push(await page.evaluate(() => { const e = document.activeElement; return e.tagName + (e.id ? "#" + e.id : "") + (e.name ? "[" + e.name + "]" : ""); }));
  }
  check("every focused control shows a focus ring (24 tab stops)", noRing.length === 0, noRing.join(", "));
  await page.focus('input[name="settings.textSize"]:checked');
  const before = await page.evaluate(() => DSA.store.data.settings.textSize || "m");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(50);
  check("segmented controls move with the arrow keys", (await page.evaluate(() => DSA.store.data.settings.textSize)) !== before);
  await go(page, "#/dev/ui");
  await page.focus("#g-tabs-idea-tab");
  await page.keyboard.press("ArrowRight");
  const tabs = await page.evaluate(() => ({ sel: document.activeElement.id, selected: document.activeElement.getAttribute("aria-selected"), panel: !document.getElementById("g-tabs-code-panel").hidden }));
  check("tabs: the arrow keys move and select", tabs.sel === "g-tabs-code-tab" && tabs.selected === "true" && tabs.panel, JSON.stringify(tabs));
  await page.focus('[data-g="dialog"]');
  await page.keyboard.press("Enter");
  await page.waitForSelector("dialog[open]");
  const inDlg = await page.evaluate(() => document.querySelector("dialog[open]").contains(document.activeElement));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  const back = await page.evaluate(() => document.activeElement.getAttribute("data-g"));
  check("dialogs: focus inside, Escape closes, focus returns to the opener", inDlg && back === "dialog" && !(await page.$("dialog[open]")), JSON.stringify({ inDlg, back }));
  await page.click('.topbar [data-action="revision"]');
  const rev = await page.evaluate(() => ({ on: document.body.classList.contains("revision"), hide: getComputedStyle(document.querySelector(".rev-hide")).display, only: getComputedStyle(document.querySelector(".rev-only")).display, pressed: document.querySelector('.topbar [data-action="revision"]').getAttribute("aria-pressed") }));
  check("revision mode (⚡) hides long parts and shows revision-only parts", rev.on && rev.hide === "none" && rev.only !== "none" && rev.pressed === "true", JSON.stringify(rev));
  await page.click('.topbar [data-action="revision"]');
  await page.click('.topbar [data-action="theme"]');
  check("the moon button switches to the dark theme and saves it", await page.evaluate(() => document.documentElement.dataset.theme === "dark" && DSA.store.data.settings.theme === "dark"));
  await ctx.close();
});

// ------------------------------------------------------------------ motion, system theme, text size
await flow("preferences", async () => {
  const { ctx, page } = await open(browser, { reducedMotion: "reduce", colorScheme: "dark", data: state({ settings: { theme: "system", motion: "system" } }), label: "system prefs" });
  await go(page, "#/settings");
  const m = await page.evaluate(() => ({ reduce: document.body.classList.contains("reduce-motion"), theme: document.documentElement.dataset.theme, dur: getComputedStyle(document.querySelector(".btn")).transitionDuration }));
  check("the system's reduced motion and dark scheme are followed", m.reduce && m.theme === "dark" && parseFloat(m.dur) < 0.01, JSON.stringify(m));
  await page.check('input[name="settings.motion"][value=full]', { force: true });
  check("the motion setting Full overrides the system", await page.evaluate(() => !document.body.classList.contains("reduce-motion")));
  const sizes = [];
  for (const z of ["s", "m", "l"]) { await page.evaluate(z => DSA.store.set("settings.textSize", z), z); sizes.push(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)); }
  check("text sizes S, M and L set the root size to 15, 16.5 and 18.5 px", sizes.join(",") === "15px,16.5px,18.5px", sizes.join(","));
  await ctx.close();
});

// ------------------------------------------------------------------ reopening where you left off
await flow("reopen", async () => {
  const { ctx, page } = await open(browser, { width: 1440, height: 700, label: "reopen" });
  await go(page, "#/learn/m05/m05-l4");
  await page.evaluate(() => window.scrollTo(0, 2400));
  await page.waitForTimeout(350);
  await page.close({ runBeforeUnload: true });
  const page2 = await ctx.newPage();
  watch(page2, "reopen 2");
  await page2.goto(FILE);
  await rendered(page2, "#/learn/m05/m05-l4");
  await page2.waitForTimeout(300);
  const r = await page2.evaluate(() => ({ hash: location.hash, y: Math.round(scrollY) }));
  check("reopening the file returns to the last screen and scroll position", r.hash === "#/learn/m05/m05-l4" && Math.abs(r.y - 2400) < 30, JSON.stringify(r));
  await nav(page2, "#/settings/sources");
  await page2.goBack();
  await rendered(page2, "#/learn/m05/m05-l4");
  await page2.waitForTimeout(300);
  const y = await page2.evaluate(() => Math.round(scrollY));
  check("Back restores the scroll position", Math.abs(y - 2400) < 60, String(y));
  await ctx.close();
});

// ------------------------------------------------------------------ focus timer (fake clock)
await flow("focus timer", async () => {
  const { ctx, page } = await open(browser, { time: "2027-01-05T19:00:00", label: "timer" });
  await go(page, "#/dev/ui");
  await page.evaluate(() => { window.__done = []; const t = DSA.ui.focusTimer({ minutes: 25, onDone: i => window.__done.push(i) }); t.el.id = "t-test"; document.querySelector("main").prepend(t.el); window.__t = t; t.start(); });
  await page.clock.runFor(10 * 60 * 1000);
  const mid = await page.evaluate(() => document.querySelector("#t-test .timer-time").textContent);
  await page.clock.runFor(15 * 60 * 1000 + 2000);
  const end = await page.evaluate(() => ({ done: window.__done, phase: window.__t.state().phase }));
  check("the focus timer counts down 25 minutes and reports them", mid === "15:00" && end.done.length === 1 && end.done[0].minutes === 25 && end.done[0].completed && end.phase === "break", JSON.stringify([mid, end]));
  await page.clock.runFor(5 * 60 * 1000 + 2000);
  check("then a 5-minute break", await page.evaluate(() => window.__t.state().phase === "focus" && !window.__t.state().running));
  await page.evaluate(() => { window.__done = []; window.__t.destroy(); const t = DSA.ui.focusTimer({ minutes: 50, onDone: i => window.__done.push(i) }); document.querySelector("main").prepend(t.el); window.__t = t; t.start(); });
  await page.clock.runFor(8 * 60 * 1000);
  await page.evaluate(() => window.__t.pause());
  await page.clock.runFor(10 * 60 * 1000);              // paused time is not focus time
  await page.evaluate(() => window.__t.start());
  await page.clock.runFor(4 * 60 * 1000 + 30000);
  await page.evaluate(() => window.__t.stop());
  const stopped = await page.evaluate(() => window.__done);
  check("Stop and log reports the minutes focused so far, without the paused time", stopped.length === 1 && stopped[0].minutes === 12 && stopped[0].completed === false, JSON.stringify(stopped));
  await ctx.close();
});

// ------------------------------------------------------------------ content enhancement and copy buttons
await flow("enhance", async () => {
  const { ctx, page } = await open(browser, { width: 1280, height: 900, permissions: ["clipboard-read", "clipboard-write"], label: "enhance" });
  await go(page, "#/dev/ui");
  const enh = await page.evaluate(() => { const box = document.querySelector("[data-prose-sample]"); return { code: !!box.querySelector(".code .tok-kw"), copy: !!box.querySelector("[data-copy-code]"), table: !!box.querySelector(".table-wrap > table.table"), ext: (box.querySelector("a[data-ext]") || {}).target, rel: (box.querySelector("a[data-ext]") || { getAttribute() { return ""; } }).getAttribute("rel"), extText: ((box.querySelector("a[data-ext] .sr-only") || {}).textContent) || "" }; });
  check("authored code is highlighted with a copy button, tables are wrapped, external links open in a new tab", enh.code && enh.copy && enh.table && enh.ext === "_blank" && /noopener/.test(enh.rel || "") && /new tab/.test(enh.extText), JSON.stringify(enh));
  if (isChromium()) {
    await page.click("[data-prose-sample] [data-copy-code]");
    await page.waitForTimeout(120);
    const copied = await page.evaluate(async () => ({ label: document.querySelector("[data-prose-sample] .code-copy-label").textContent, clip: await navigator.clipboard.readText().catch(e => "ERR " + e.message) }));
    check("Copy copies the code without line numbers", copied.label === "Copied" && copied.clip.startsWith("int lo = 0, hi = nums.length;"), JSON.stringify(copied).slice(0, 120));
    await page.click(".term [data-copy-code]");
    await page.waitForTimeout(120);
    const term = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
    check("terminal Copy copies only the commands", term === "java --source 21 P0560.java\nbash run-tests.sh", JSON.stringify(term));
  } else note("clipboard checks run in Chromium only (clipboard permissions)");
  // every external link in a lesson and a problem page opens safely in a new tab
  for (const r of ["#/learn/m05/m05-l4", "#/problem/P0560", "#/settings/sources"]) {
    await nav(page, r);
    const bad = await page.evaluate(() => [...document.querySelectorAll('main a[href^="http"]')].filter(a => a.target !== "_blank" || !/noopener/.test(a.rel) || !/noreferrer/.test(a.rel)).map(a => a.href).slice(0, 3));
    const n = await page.locator('main a[href^="http"]').count();
    check(`${r}: all ${n} external links open in a new tab with rel="noopener noreferrer"`, n > 0 && bad.length === 0, bad.join(" "));
  }
  await ctx.close();
});

// ------------------------------------------------------------------ boot: theme before the first frame, layout shift
await flow("boot", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(s => {
    if (!localStorage.getItem("dsa-mastery:v1")) localStorage.setItem("dsa-mastery:v1", s);
    window.__cls = 0; window.__themeAtFrame = null;
    try { new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch (e) { window.__cls = -1; }
    const mo = new MutationObserver(() => { if (document.getElementById("app") && window.__themeAtFrame === null) { window.__themeAtFrame = document.documentElement.dataset.theme + "/" + document.documentElement.className; mo.disconnect(); } });
    mo.observe(document, { childList: true, subtree: true });
  }, JSON.stringify(state({ settings: { theme: "dark", textSize: "l" } })));
  const page = await ctx.newPage();
  watch(page, "boot");
  await page.goto(FILE + "#/today");
  await rendered(page, "#/today");
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => ({ theme: window.__themeAtFrame, cls: window.__cls }));
  check("the saved theme and text size apply before the page frame is parsed", !!r.theme && r.theme.startsWith("dark/") && r.theme.includes("text-l"), r.theme);
  if (r.cls >= 0) check("no layout shift while booting (CLS under 0.01)", r.cls < 0.01, `CLS ${r.cls.toFixed(4)}`);
  else note("layout-shift entries are not supported in this browser");
  await ctx.close();
});

// ------------------------------------------------------------------ documented helpers (APP-API §5–6)
await flow("helpers", async () => {
  const { ctx, page } = await open(browser, { label: "helpers" });
  await go(page, "#/today");
  const got = await page.evaluate(() => {
    const U = DSA.util;
    return {
      fmtDate: U.fmtDate("2026-01-05"), long: U.fmtDate("2026-01-05", { long: true }), noWd: U.fmtDate("2026-01-05", { noWeekday: true }),
      short: U.fmtShort("2026-01-05"), month: U.fmtMonth("2026-01-05"), dt: U.fmtDateTime(new Date(2026, 0, 5, 19, 5)),
      add: U.addDays("2026-12-28", 7), wk: U.weekStart("2026-01-04"), day: U.dayKey("2026-01-04"), bad: U.parseISO("2026-02-30"),
      plural: [U.plural(3, "session"), U.plural(1, "box", "boxes")].join("/"), num: U.fmtNum(1234), mins: U.formatMinutes(95), clock: U.formatClock(75),
      slug: U.slug("Binary search"), norm: U.normAnswer(" Sum − K. "), esc: (() => { const s = `<a href="x">'&'</a>`, e = U.esc(s), t = document.createElement("textarea"); t.innerHTML = e; return !/[<>"']/.test(e) && t.value === s; })(),
      html: String(U.html`<b>${"<x>"}</b>${U.raw("<i>ok</i>")}${[1, 2]}${null}${false}`),
      sessions: DSA.course.totalSessions(), label: DSA.course.label("P0560"), link: DSA.course.link("m05-l4")
    };
  });
  const want = { fmtDate: "Mon, 5 Jan 2026", long: "Monday, 5 January 2026", noWd: "5 Jan 2026", short: "5 Jan", month: "January 2026", dt: "5 Jan 2026, 19:05", add: "2027-01-04", wk: "2025-12-29", day: "sun", bad: null, plural: "3 sessions/1 box", num: "1,234", mins: "1 h 35 min", clock: "1:15", slug: "binary-search", norm: "sum-k", esc: true, html: "<b>&lt;x&gt;</b><i>ok</i>12", sessions: 175, label: "LeetCode 560 · Subarray Sum Equals K", link: "#/learn/m05/m05-l4" };
  const diff = Object.keys(want).filter(k => JSON.stringify(got[k]) !== JSON.stringify(want[k])).map(k => `${k}: ${JSON.stringify(got[k])} (doc: ${JSON.stringify(want[k])})`);
  check("DSA.util and DSA.course give the outputs documented in APP-API.md", diff.length === 0, diff.join(" | "));
  await ctx.close();
});

// ------------------------------------------------------------------ the file input, from the keyboard
await flow("file input", async () => {
  const { ctx, page } = await open(browser, { label: "file input" });
  await go(page, "#/settings");
  await page.focus('[data-testid="export-backup"]');
  await tabTo(page, '[data-testid="import-file"]');
  check("Tab reaches the visually hidden Import input, and its label shows the focus ring", await focusRing(page));
  // Enter and Space both activate a file input; the focus check takes a moment (focus-ring styles),
  // so make sure the input still has focus, then try the platform's usual key and the other one.
  const openChooser = async key => {
    await page.focus('[data-testid="import-file"]');
    const [c] = await Promise.all([page.waitForEvent("filechooser", { timeout: 4000 }).catch(() => null), page.keyboard.press(key)]);
    return c;
  };
  const first = isChromium() ? "Enter" : "Space";
  const chooser = (await openChooser(first)) || (await openChooser(first === "Enter" ? "Space" : "Enter"));
  check("the keyboard opens the file chooser", !!chooser);
  await ctx.close();
});

// ------------------------------------------------------------------ axe-core on the screens and dialogs b9 does not scan
await flow("axe", async () => {
  const found = [], minor = [];
  let scans = 0;
  const scan = async (page, label, include) => {
    await page.waitForTimeout(120);
    let b = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
    if (include) b = b.include(include);
    const res = await b.analyze();
    scans++;
    for (const v of res.violations) (v.impact === "serious" || v.impact === "critical" ? found : minor).push(`${label}: [${v.impact}] ${v.id} · ${v.nodes.slice(0, 2).map(n => n.target.join(" ")).join(" | ")}`);
  };
  for (const theme of ["light", "dark"]) for (const [w, h] of [[1440, 900], [390, 844]]) {
    const tag = `${theme} ${w}`;
    {
      const { ctx, page } = await open(browser, { width: w, height: h, data: null, colorScheme: theme, label: `axe welcome ${tag}` });
      await page.goto(FILE);
      await rendered(page, "#/welcome");
      await scan(page, `${tag} Welcome (first run)`);
      await ctx.close();
    }
    const { ctx, page } = await open(browser, { width: w, height: h, data: state({ settings: { theme }, notes: { "m05-l4": "Inclusive range: prefix[r + 1] - prefix[l]", P0560: "Seed {0: 1}" }, daily: { "2027-01-05": { minutes: 60, note: "Two problems" } } }), label: `axe ${tag}` });
    for (const r of ["#/notes", "#/settings/sources", "#/settings/import", "#/learn", "#/practice", "#/reference", "#/glossary", "#/no-such-page"]) { await go(page, r); await scan(page, `${tag} ${r}`); }
    await go(page, "#/settings");
    await page.keyboard.press("Control+K");
    await page.keyboard.type("prefix");
    await page.waitForTimeout(150);
    await scan(page, `${tag} the search dialog`, "dialog[open]");
    await page.keyboard.press("Escape");
    await page.click('[data-testid="reset"]');
    await page.waitForSelector("dialog[open]");
    await scan(page, `${tag} the reset dialog`, "dialog[open]");
    await page.keyboard.press("Escape");
    if (w < 641) {
      await page.click('#tabbar [data-action="more"]');
      await page.waitForSelector("dialog[open]");
      await scan(page, `${tag} the More sheet`, "dialog[open]");
      await page.keyboard.press("Escape");
    }
    await ctx.close();
  }
  for (const f of found) console.log("  " + f);
  for (const f of minor) console.log("  (minor) " + f);
  check(`axe-core: no serious or critical issues on Welcome, Notes, the Settings pages, Learn, Practice, Reference, Glossary, Page not found and the dialogs (${scans} scans)`, found.length === 0, `${found.length} issues`);
  check("axe-core: no moderate or minor findings either", minor.length === 0, `${minor.length} findings`);
});

finalChecks();
await finish(browser);
