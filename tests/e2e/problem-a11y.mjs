// problem-a11y.mjs · axe-core (WCAG 2.0–2.2 A and AA, plus best practice) and page-level horizontal
// scrolling on the practice screens, in both themes at 1440×900 and 390×844, in the states that
// matter: the bank (plain and filtered), a fresh problem page, a live attempt with a hint offer, a
// stopped attempt with the debrief form and the whole solution open, the saved debrief, OA mode,
// an idea retry after the comparison, a code retry, an extra-bank problem and revision mode.
// Run: node tests/e2e/problem-a11y.mjs   (COURSE_HTML=<file>; BROWSER=firefox)
import { AxeBuilder } from "@axe-core/playwright";
import { launch, open, go, nav, check, note, flow, finalChecks, finish, state, hOverflow, overflowCulprit } from "./qa-lib.mjs";

const browser = await launch();
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const issues = [], minor = [];
let scans = 0;
async function scan(page, label) {
  await page.waitForTimeout(120);
  const res = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  scans++;
  for (const v of res.violations) (v.impact === "serious" || v.impact === "critical" ? issues : minor).push(`${label}: [${v.impact}] ${v.id} · ${v.help} · ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" ;; ")}`);
  const over = await hOverflow(page);
  if (over > 0) issues.push(`${label}: the page scrolls sideways by ${over}px (${JSON.stringify(await overflowCulprit(page))})`);
}
const retryState = theme => state({
  profile: { startDate: "2026-12-21", integrityAt: "2026-12-21" }, settings: { theme, motion: "reduce" },
  attempts: [{ id: "a1", problem: "P0560", date: "2026-12-20", minutes: 31, hint: 1, outcome: "hinted", mode: "practice", result: { source: "self" } }, { id: "a2", problem: "P0210", date: "2026-12-10", minutes: 45, hint: 4, outcome: "read", mode: "practice", result: { source: "self" } }],
  retries: [{ id: "r1", problem: "P0560", kind: "idea", due: "2026-12-23", status: "", attempt: "a1", sched: "a1", rule: "hinted", offset: 3 }, { id: "r2", problem: "P0560", kind: "code", due: "2027-01-03", status: "", attempt: "a1", sched: "a1", rule: "hinted", offset: 14, n: 1 },
    { id: "r3", problem: "P0210", kind: "code", due: "2026-12-17", status: "", attempt: "a2", sched: "a2", rule: "read", offset: 7, n: 1 }],
  problems: { P0560: { status: "solved", seen: true, gate: { ok: true, by: "match", tries: 1 } }, P0210: { status: "attempted", seen: true, codeN: 1, gate: { ok: true, by: "match", tries: 1 } } },
  insights: { P0560: { trigger: "exact sum, negatives", technique: "prefix sums + map", invariant: "map holds earlier prefixes", trap: "insert before query" } },
  cards: { "ins:P0560": { box: 1, due: "2026-12-24", reps: 1, lapses: 0, last: "2026-12-21" } }
});

for (const theme of ["light", "dark"]) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const tag = `${theme} ${w}`;
  await flow(tag, async () => {
    const { ctx, page } = await open(browser, { width: w, height: h, data: retryState(theme), time: "2026-12-23T19:00:00", label: tag });
    await go(page, "#/problems");
    await scan(page, `${tag} bank`);
    await nav(page, "#/problems?status=due&sort=due");
    await scan(page, `${tag} bank filtered`);
    await nav(page, "#/problem/P0146");
    await scan(page, `${tag} fresh page`);
    await page.fill('[data-testid="gate-input"]', String(await page.evaluate(() => DSA.C.problems.P0146.handExample.answer)));
    await page.click('[data-testid="gate-check"]');
    await page.click('[data-testid="attempt-start"]');
    await page.clock.fastForward("20:10");
    await page.waitForSelector('[data-testid="hint-offer"]');
    await scan(page, `${tag} live attempt with a hint offer`);
    await page.click('[data-testid="hint-offer"] [data-stage="search"]');
    await page.click('[data-testid="attempt-finish"]');
    await page.waitForSelector('[data-testid="debrief-form"]');
    await page.click('[data-act="sol-all"]');
    await page.evaluate(() => { for (const d of document.querySelectorAll("#solution details")) d.open = true; });
    await scan(page, `${tag} stopped: the debrief form and the whole solution`);
    await page.click('[data-testid="debrief-save"]');
    await page.waitForSelector('[data-testid="debrief-saved"]');
    await scan(page, `${tag} saved debrief`);
    await nav(page, "#/problem/CSES1068/oa/wk-33");
    await scan(page, `${tag} OA mode (judge-style)`);
    await nav(page, "#/problem/P0560/idea/m05-l4");
    await page.click('[data-testid="idea-compare-btn"]');
    await scan(page, `${tag} idea retry, compared`);
    await nav(page, "#/problem/P0210/code/rp-1");
    await page.click('[data-testid="attempt-start"]');
    await scan(page, `${tag} code retry`);
    await nav(page, "#/problem/P0493");
    await page.click('[data-testid="extra-hint-btn-1"]');
    await scan(page, `${tag} extra-bank problem`);
    await nav(page, "#/problem/P0560");
    await page.click('.topbar [data-action="revision"]');
    await scan(page, `${tag} revision mode`);
    await ctx.close();
  });
}
for (const i of issues) console.log("  " + i);
if (minor.length) { note(`${minor.length} minor or moderate axe findings (reported, not failures):`); for (const m of [...new Set(minor.map(x => x.replace(/^\S+ \d+ /, "")))].slice(0, 12)) console.log("  " + m); }
check(`axe-core: no serious or critical issues and no sideways scrolling in ${scans} scans`, issues.length === 0, `${issues.length} issues`);
check(`axe-core: no minor or moderate issues either`, minor.length === 0, `${minor.length} findings`);
finalChecks();
await finish(browser);
