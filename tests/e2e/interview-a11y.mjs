// interview-a11y.mjs · axe-core (WCAG 2.0–2.2 A/AA and best practice) on every interview and
// project screen, in both themes, at 1440×900 and 390×844, in the states that matter (a mock's
// warm-up, round, scoring and summary; the mock pack on screen; an OA's setup, live workspace
// and results; the codebase round with a judged reply; the empty banks), plus "no page-level
// horizontal scrolling" and one <h1> per screen. Run after a build:
//   node tools/build.mjs --dev && node tests/e2e/interview-a11y.mjs
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { launch, open, go, nav, check, summary, state, allWatchers, SHOTS } from "./interview-lib.mjs";

const browser = await launch();
const issues = [], overflow = [], h1s = [];
let scans = 0;
async function scan(page, label, shot) {
  // from the top: a target under the sticky top bar at some scroll position is not a defect of the screen
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  scans++;
  for (const v of res.violations) issues.push(`${label}: [${v.impact}] ${v.id} · ${v.help} · ${v.nodes.slice(0, 3).map(n => n.target.join(" ") + (n.any[0] ? " (" + n.any[0].message.slice(0, 140) + ")" : "")).join(" ;; ")}`);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (ov > 0) overflow.push(`${label}: ${ov}px`);
  const n = await page.evaluate(() => document.querySelectorAll("main h1").length);
  if (n !== 1) h1s.push(`${label}: ${n}`);
  if (shot) await page.screenshot({ path: path.join(SHOTS, `a11y-${shot}.png`), fullPage: true });
}
const seeded = theme => state({ settings: { theme },
  mocks: [{ id: "mk-a", date: "2027-04-03", format: "india-dsa", problems: ["P0003"], scores: { understanding: 2, approach: 2, code: 3, testing: 2, communication: 2 }, workingAt: 41, repair: "Name three edge cases before running.", session: "adhoc-1775200000000" },
    { id: "mk-b", date: "2027-04-17", format: "bigtech", problems: ["P0005"], scores: { understanding: 3, approach: 3, code: 3, testing: 3, communication: 2 }, workingAt: 33, repair: "Say the invariant aloud.", notes: "Better.", session: "adhoc-1776400000000" }],
  oas: [{ id: "oa-a", date: "2027-04-10", format: "hackerrank", problems: [{ pid: "CSES1068", passed: 6, total: 9, pattern: "111110100" }, { pid: "P0003", passed: 0, total: 17, pattern: null }], minutes: 88, session: "adhoc-1775800000000", reason: "time", limit: 90, spent: { CSES1068: 3000, P0003: 2000 } }],
  problems: { P0001: { seen: true, status: "solved" } }, insights: { P0001: { trigger: "a pair with a target sum", technique: "complement lookup", invariant: "the map holds the values left of i", trap: "query before inserting" } } });

for (const theme of ["light", "dark"]) {
  for (const [wd, ht] of [[1440, 900], [390, 844]]) {
    const tag = `${theme} ${wd}`;
    const { page, ctx } = await open(browser, { width: wd, height: ht, data: seeded(theme), time: "2027-04-24T18:00:00", label: tag });
    await go(page, "#/interview");
    await scan(page, `${tag} bank`, `${theme}-${wd}-bank`);
    await page.click('[data-testid="iq-cat-internals"]');
    await scan(page, `${tag} bank filtered`);
    await nav(page, "#/interview/q-hashmap-get");
    await page.click('[data-testid="iq-answer"] summary');
    await page.check('[data-testid="iq-rate-no"]');
    await scan(page, `${tag} question`, `${theme}-${wd}-question`);
    await page.click('[data-action="revision"]');
    await scan(page, `${tag} question (revision mode)`);
    await nav(page, "#/interview");
    await scan(page, `${tag} bank (revision mode)`);
    await page.click('[data-action="revision"]');
    await nav(page, "#/interview?view=star");
    await scan(page, `${tag} STAR`);
    for (const r of ["#/mocks", "#/oa", "#/companies", "#/projects", "#/projects/p1", "#/projects/handbook", "#/mock/adhoc-1776400000000", "#/oa/adhoc-1775800000000"]) {
      await nav(page, r);
      await scan(page, `${tag} ${r}`, r === "#/mocks" || r === "#/oa/adhoc-1775800000000" ? `${theme}-${wd}-${r.replace(/[#/]+/g, "-").slice(1)}` : null);
    }
    // a mock: setup, warm-up, round, score
    await nav(page, "#/mock/adhoc-1777000000000?format=india-dsa");
    await scan(page, `${tag} mock setup`, `${theme}-${wd}-mock-setup`);
    await page.click('[data-testid="mk-start"]');
    await page.waitForSelector('main [data-stage="warmup"]');
    await scan(page, `${tag} mock warm-up`);
    await page.click('[data-testid="mk-round"]');
    await page.waitForSelector('main [data-stage="round"]');
    await page.click('[data-testid="mk-working"]');
    await scan(page, `${tag} mock round`, `${theme}-${wd}-mock-round`);
    await page.click('[data-testid="mk-end"]');
    await page.waitForSelector("dialog[open]");
    await scan(page, `${tag} end-the-round dialog`);
    await page.click("dialog .dlg-foot .btn-primary");
    await page.waitForSelector('main [data-stage="score"]');
    await page.check('[data-testid="mk-score-approach-2"]');
    await page.click('[data-testid="mk-save"]');
    await scan(page, `${tag} mock score (with errors)`, `${theme}-${wd}-mock-score`);
    await nav(page, "#/mock/adhoc-1777000000000/pack");
    await page.click('[data-testid="pack-show"]');
    await scan(page, `${tag} mock pack shown`, `${theme}-${wd}-pack`);
    // the other formats' rounds
    await nav(page, "#/mock/adhoc-1777000000000");
    await page.click('[data-testid="mk-discard-other"]').catch(() => {});
    // an OA: setup, live, results
    await nav(page, "#/oa/adhoc-1777000000001?format=codesignal");
    await page.click('[data-testid="oa-start"]');
    await scan(page, `${tag} OA setup (checklist error)`, `${theme}-${wd}-oa-setup`);
    for (const h of ["tabs", "ai", "plain", "time"]) await page.check(`#oa-ck-${h}`);
    await page.click('[data-testid="oa-start"]');
    await page.waitForSelector('[data-testid="oa-editor-0"] textarea');
    await page.fill('[data-testid="oa-result-input-0"]', "RESULT nonsense");
    await page.click('[data-testid="oa-result-check-0"]');
    await scan(page, `${tag} OA live`, `${theme}-${wd}-oa-live`);
    await page.click('[data-testid="oa-submit"]');
    await page.click("dialog .dlg-foot .btn-primary");
    await page.waitForSelector('main [data-stage="results"]');
    await scan(page, `${tag} OA results`, `${theme}-${wd}-oa-results`);
    // the codebase round with a judged reply
    await nav(page, "#/codebase");
    await page.fill('[data-testid="cb-plan-bug"]', "Run the tests, then read the SeatMap constructor and take().");
    await page.click('[data-testid="cb-plan-save-bug"]');
    await page.click('[data-ask="a2"]');
    await scan(page, `${tag} codebase reply`);
    await page.check('input[name="v-a2"][value="unsure"]');
    await page.fill('[data-testid="ai-why-a2"]', "I would run the test to see which seat is missing.");
    await page.click('[data-testid="ai-check-a2"]');
    await page.waitForSelector('[data-testid="ai-verdict-a2"]');
    await scan(page, `${tag} codebase verdict`, `${theme}-${wd}-codebase`);
    await ctx.close();
    // empty banks
    const e = await open(browser, { width: wd, height: ht, data: state({ settings: { theme } }), file: "empty", label: tag + " empty" });
    for (const r of ["#/interview", "#/interview?view=star", "#/mocks", "#/oa", "#/companies", "#/projects", "#/codebase", "#/projects/handbook"]) {
      if (r === "#/interview") await go(e.page, r); else await nav(e.page, r);
      await scan(e.page, `${tag} empty ${r}`);
    }
    await e.ctx.close();
  }
}
console.log(`${scans} axe scans`);
check("axe-core: no violations on the interview and project screens", issues.length === 0, issues.length + " issues");
for (const i of issues.slice(0, 60)) console.log("  " + i);
check("no page-level horizontal scrolling", overflow.length === 0, overflow.join(" | "));
check("exactly one h1 per screen", h1s.length === 0, h1s.join(" | "));
const errors = allWatchers().flatMap(w => w.errors), requests = allWatchers().flatMap(w => w.requests);
check("no console errors or warnings", errors.length === 0, errors.slice(0, 5).join(" | "));
check("no network requests", requests.length === 0, requests.slice(0, 5).join(" | "));
await browser.close();
process.exit(summary() ? 1 : 0);
