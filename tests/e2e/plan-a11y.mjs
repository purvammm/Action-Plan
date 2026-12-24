// axe-core (WCAG 2.0–2.2 A/AA and best practice) on every plan screen, in both themes, at
// 1440×900 and 390×844, in the states that matter; plus "no page-level horizontal scrolling".
// Run after a build: node tests/e2e/plan-a11y.mjs
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { launch, open, go, nav, watch, check, summary, state, OUT } from "./plan-lib.mjs";
import { seeded } from "./plan-seed.mjs";

const browser = await launch();
const issues = [], overflow = [];
let scans = 0;
async function scan(page, label, shot) {
  await page.waitForTimeout(120);
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  scans++;
  for (const v of res.violations) issues.push(`${label}: [${v.impact}] ${v.id} · ${v.help} · ${v.nodes.slice(0, 3).map(n => n.target.join(" ") + (n.any[0] ? " (" + n.any[0].message.slice(0, 140) + ")" : "")).join(" ;; ")}`);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (ov > 0) overflow.push(`${label}: ${ov}px`);
  if (shot) await page.screenshot({ path: path.join(OUT, `a11y-${shot}.png`), fullPage: true });
}
const watched = [];
for (const theme of ["light", "dark"]) {
  for (const [wd, ht] of [[1440, 900], [390, 844]]) {
    const tag = `${theme} ${wd}`;
    const { page } = await open(browser, { width: wd, height: ht, data: seeded({ over: { settings: { theme } } }), time: "2027-04-14T19:00:00" });
    const w = watch(page, tag); watched.push(w);
    await go(page, "#/today");
    await scan(page, `${tag} today`, `${theme}-${wd}-today`);
    for (const r of ["#/session/m09-cp", "#/session/wk-15", "#/session/rp-15", "#/session/iv-15-1", "#/session/m05-l4", "#/session/m28-oa", "#/plan", "#/log", "#/atlas", "#/atlas/sliding-window", "#/bugs", "#/bugs/new", "#/progress/report"]) {
      await nav(page, r);
      await scan(page, `${tag} ${r}`);
    }
    // the placement check with the trace widget and the editor
    await nav(page, "#/session/pl-m05");
    await scan(page, `${tag} placement`, `${theme}-${wd}-placement`);
    // progress with a data table open
    await nav(page, "#/progress");
    await page.click('[data-chart="tts"] [data-testid="table-toggle"]');
    await scan(page, `${tag} progress (table open)`, `${theme}-${wd}-progress`);
    // the bug lesson with a step revealed and the replay open
    await nav(page, "#/bugs/lc34-midpoint");
    await page.fill("#bl-p-0", "mid = 1, left = 1, then (2, 3)");
    await page.click('[data-testid="bug-reveal"]');
    await page.click('[data-testid="bug-replay"] summary');
    await page.waitForSelector("#bl-widget .wg");
    await scan(page, `${tag} bug lesson revealed`, `${theme}-${wd}-bug`);
    // dialogs: finish a session
    await nav(page, "#/session/m13-cp");
    await page.click('[data-testid="start-session"]');
    await page.waitForSelector('[data-testid="finish-session"]');
    await page.click('[data-testid="finish-session"]');
    await page.waitForSelector("dialog[open]");
    await scan(page, `${tag} finish dialog`);
    await page.keyboard.press("Escape");
    await page.close();
    // the Welcome-back card, and maintenance mode
    const gap = state({ settings: { theme, motion: "reduce" } });
    gap.sessions = { "m01-l1": { status: "done", minutes: 60, date: "2027-01-04" } };
    gap.daily = { "2027-01-04": { minutes: 60, note: "" } };
    const g = await open(browser, { width: wd, height: ht, data: gap, time: "2027-01-08T19:00:00" });
    watched.push(watch(g.page, tag + " gap"));
    await go(g.page, "#/today");
    check(`${tag}: the Welcome-back card shows`, (await g.page.locator('[data-testid="welcome-back"]').count()) === 1);
    await scan(g.page, `${tag} welcome back`, `${theme}-${wd}-welcome-back`);
    await g.page.evaluate(() => window.DSA.store.update(d => { for (const s of window.DSA.course.sessions()) d.sessions[s.id] = { status: "done", minutes: 60, date: "2027-01-07" }; }, { now: true }));
    await g.page.evaluate(() => { document.querySelector("main").removeAttribute("data-rendered"); window.DSA.router.go("#/today"); });
    await g.page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
    await scan(g.page, `${tag} maintenance`, `${theme}-${wd}-maintenance`);
    await g.page.close();
  }
}
console.log(`${scans} axe scans`);
check("axe-core: no violations on the plan screens", issues.length === 0, issues.length + " issues");
for (const i of issues.slice(0, 40)) console.log("  " + i);
check("no page-level horizontal scrolling", overflow.length === 0, overflow.join(" | "));
const errors = watched.flatMap(w => w.errors), requests = watched.flatMap(w => w.requests);
check("no console errors or warnings", errors.length === 0, errors.slice(0, 5).join(" | "));
check("no network requests", requests.length === 0, requests.slice(0, 5).join(" | "));
await browser.close();
process.exit(summary() ? 1 : 0);
