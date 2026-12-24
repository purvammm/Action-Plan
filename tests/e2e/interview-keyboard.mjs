// interview-keyboard.mjs · keyboard-only paths through the interview layer: the question bank
// (filter chips, a question, the timer, a reveal, the self-rating radios, a review card), a mock
// (format radios, warm-up, round, the end dialog, the rubric radios, the repair action, Enter to
// save), an OA simulation (the honour checklist, the start, the task tabs with the arrow keys,
// the editor and leaving it with Esc then Tab, a RESULT line typed in, Submit and its dialog),
// the codebase round (plan, ask, verdict) and a project checklist. Only Tab, Shift+Tab, Enter,
// Space, the arrow keys, Esc and typing are used; the page is read to check the outcome.
// Run after a build:  node tools/build.mjs --dev && node tests/e2e/interview-keyboard.mjs
import { launch, open, go, check, summary, flow, tabTo, S, flush, text, allWatchers, state } from "./interview-lib.mjs";

const browser = await launch();
const is = (page, sel) => page.evaluate(s => !!document.activeElement && document.activeElement.matches(s), sel);
const key = (page, k, n = 1) => (async () => { for (let i = 0; i < n; i++) await page.keyboard.press(k); })();

await flow("keyboard: question bank", async () => {
  const { page, ctx } = await open(browser, { label: "kb-bank", time: "2027-02-10T19:00:00" });
  await go(page, "#/interview");
  await tabTo(page, '[data-testid="iq-cat-java"]');
  await key(page, "Space");
  check("keyboard bank: Space on a chip filters", (await text(page, '[data-testid="iq-count"]')) === "Showing 2 of 8 questions" && (await is(page, '[data-testid="iq-cat-java"]')));
  await tabTo(page, ".iq-title");
  await key(page, "Enter");
  await page.waitForFunction(() => /^#\/interview\/q-/.test(document.querySelector("main").getAttribute("data-rendered") || ""));
  check("keyboard bank: Enter opens the question, focus on its heading", await is(page, "main h1"));
  await tabTo(page, '[data-testid="iq-timer-start"]');
  await key(page, "Enter");
  check("keyboard bank: Enter starts the timer", (await text(page, ".iv-timer-msg")).includes("Speak now"));
  await tabTo(page, '[data-testid="iq-answer"] summary');
  await key(page, "Enter");
  check("keyboard bank: Enter opens a reveal", await page.evaluate(() => document.querySelector('[data-testid="iq-answer"]').open));
  await tabTo(page, 'input[name="iq-rate"]');
  await key(page, "Space");
  await key(page, "ArrowRight");
  await page.waitForSelector('[data-testid="iq-card"]');
  await flush(page);
  const st = await S(page);
  const log = Object.entries(st.widgetLog || {}).find(([k]) => k.startsWith("iq/"));
  check("keyboard bank: the rating radios work with Space and the arrows", log && log[1].given === "partly", JSON.stringify(log));
  await tabTo(page, '[data-testid="iq-card"]');
  await key(page, "Enter");
  await page.waitForSelector('[data-testid="iq-card-made"]');
  check("keyboard bank: Enter makes the review card", (await S(page)).userCards.length === 1);
  await ctx.close();
});

await flow("keyboard: mock", async () => {
  const { page, ctx } = await open(browser, { label: "kb-mock", time: "2027-04-24T18:00:00" });
  await go(page, "#/mock/adhoc-1777100000000");
  await tabTo(page, 'input[name="mk-format"]:checked');
  await key(page, "ArrowRight");
  check("keyboard mock: the arrow keys pick another format", (await page.evaluate(() => document.querySelector('input[name="mk-format"]:checked').value)) === "bigtech");
  await tabTo(page, '[data-testid="mk-start"]');
  await key(page, "Enter");
  await page.waitForSelector('main [data-stage="warmup"]');
  check("keyboard mock: focus moves to the warm-up heading", await is(page, "#mk-h-warm"));
  await tabTo(page, '[data-testid="mk-round"]', { back: true });
  await key(page, "Enter");
  await page.waitForSelector('main [data-stage="round"]');
  check("keyboard mock: focus moves to the round heading", await is(page, "#mk-h-round"));
  await tabTo(page, "#mkp-clarify");
  await key(page, "Space");
  check("keyboard mock: Space ticks a protocol step", await page.isChecked("#mkp-clarify"));
  await tabTo(page, '[data-testid="mk-working"]', { back: true });
  await key(page, "Enter");
  check("keyboard mock: Enter marks the working solution and focus goes to End the round", await is(page, '[data-testid="mk-end"]'));
  await key(page, "Enter");
  await page.waitForSelector("dialog[open]");
  check("keyboard mock: the dialog opens with focus on Cancel", await is(page, "dialog .dlg-foot .btn-secondary"));
  await key(page, "Tab");
  await key(page, "Enter");
  await page.waitForSelector('main [data-stage="score"]');
  for (const [d, n] of [["understanding", 3], ["approach", 2], ["code", 3], ["testing", 4], ["communication", 3]]) {
    await tabTo(page, `input[name="dim-${d}"]`);
    await key(page, "Space");
    await key(page, "ArrowRight", n - 1);
  }
  const picked = await page.evaluate(() => Array.from(document.querySelectorAll('.mk-dim input:checked')).map(r => r.name.slice(4) + "=" + r.value).join(","));
  check("keyboard mock: every rubric dimension scored with Space and the arrows", picked === "understanding=3,approach=2,code=3,testing=4,communication=3", picked);
  await tabTo(page, '[data-testid="mk-repair"]');
  await page.keyboard.type("Say the brute force and its cost first.");
  await key(page, "Enter");
  await page.waitForSelector('[data-testid="mk-summary"]');
  await flush(page);
  const m = (await S(page)).mocks[0];
  check("keyboard mock: Enter in the form saves the mock", m && m.scores.testing === 4 && m.repair === "Say the brute force and its cost first." && m.workingAt === 0, JSON.stringify(m));
  await ctx.close();
});

await flow("keyboard: OA simulation", async () => {
  const { page, ctx } = await open(browser, { label: "kb-oa", time: "2027-04-24T18:00:00" });
  await go(page, "#/oa/adhoc-1777100000001?format=codesignal");
  await tabTo(page, '[data-testid="oa-start"]');
  await key(page, "Enter");
  check("keyboard OA: Start without the checklist moves focus to the first unticked item", await is(page, "#oa-ck-tabs"));
  for (const h of ["tabs", "ai", "plain", "time"]) { await tabTo(page, `#oa-ck-${h}`); await key(page, "Space"); }
  await tabTo(page, '[data-testid="oa-start"]');
  await key(page, "Enter");
  await page.waitForSelector('main [data-stage="live"]');
  check("keyboard OA: after the start, focus is on the first task's heading", await is(page, "#oa-task-h-0"));
  await tabTo(page, '[role="tab"][aria-selected="true"]', { back: true });
  await key(page, "ArrowRight");
  const second = await page.evaluate(() => document.activeElement.dataset.tab);
  check("keyboard OA: the arrow keys switch tasks", (await page.getAttribute(`[role="tab"][data-tab="${second}"]`, "aria-selected")) === "true" && (await S(page)).ivLive.oa.active === second);
  await page.waitForSelector('[data-testid="oa-editor-1"] textarea');
  await tabTo(page, '[data-testid="oa-editor-1"] textarea');
  await page.keyboard.type("// first idea");
  await key(page, "Escape");
  await key(page, "Tab");
  check("keyboard OA: Esc then Tab leaves the editor", !(await is(page, '[data-testid="oa-editor-1"] textarea')));
  const line = await page.evaluate(pid => { const p = window.DSA.C.problems[pid]; const h = p.harness; const n = h.kind === "stdin" ? h.stdin.tests.length + h.stdin.hidden.length + h.stdin.perf.length : h.tests.length + h.hidden.length + h.perf.length; const pat = "1".repeat(n - 2) + "00"; return `RESULT ${pid} ${h.suite} ${n - 2}/${n} ${pat} ${window.HarnessCore.checkCode(pid, h.suite, pat)}`; }, second);
  await tabTo(page, '[data-testid="oa-result-input-1"]');
  await page.keyboard.type(line);
  await tabTo(page, '[data-testid="oa-result-check-1"]');
  await key(page, "Enter");
  await page.waitForSelector('[data-testid="oa-result-status-1"] .callout-warn');
  check("keyboard OA: a typed RESULT line gives partial credit", (await text(page, '[data-testid="oa-result-status-1"]')).includes("Partial credit"));
  await tabTo(page, '[data-testid="oa-submit"]', { back: true });
  await key(page, "Enter");
  await page.waitForSelector("dialog[open]");
  await key(page, "Tab");
  await key(page, "Enter");
  await page.waitForSelector('main [data-stage="results"]');
  check("keyboard OA: Submit and its dialog work from the keyboard; focus on the results heading", await is(page, "#oa-h-res"));
  await ctx.close();
});

await flow("keyboard: codebase and projects", async () => {
  const { page, ctx } = await open(browser, { label: "kb-cb" });
  await go(page, "#/codebase");
  await tabTo(page, '[data-testid="cb-plan-feature"]');
  await page.keyboard.type("Add release() to SeatMap, then check lowestFree returns the released seat.");
  await key(page, "Tab");
  await key(page, "Enter");
  await page.waitForSelector('[data-ask="a3"]');
  await tabTo(page, '[data-ask="a3"]');
  await key(page, "Enter");
  await page.waitForSelector('[data-thread="a3"] input[type=radio]');
  check("keyboard codebase: after asking, focus is on the verdict choice", await is(page, 'input[name="v-a3"]'));
  await key(page, "Space");
  await tabTo(page, '[data-testid="ai-why-a3"]');
  await page.keyboard.type("A TreeSet keeps the seats ordered, so first() finds it.");
  await key(page, "Tab");
  await key(page, "Enter");
  await page.waitForSelector('[data-testid="ai-verdict-a3"]');
  check("keyboard codebase: the verdict appears and takes focus", (await is(page, '[data-testid="ai-verdict-a3"]')) && (await page.getAttribute('[data-testid="ai-verdict-a3"]', "data-ok")) === "true");
  await go(page, "#/projects/p1");
  await tabTo(page, "#acc-p1-a2");
  await key(page, "Space");
  await flush(page);
  check("keyboard project: Space ticks an acceptance item", (await S(page)).projects.p1.done["acc:a2"] === true);
  await go(page, "#/companies");
  await tabTo(page, '[data-testid="co-region-india"]');
  await key(page, "Enter");
  check("keyboard companies: Enter on a region filters the table", (await page.locator("main table tbody tr").count()) === 2);
  await ctx.close();
});

const errors = allWatchers().flatMap(w => w.errors), requests = allWatchers().flatMap(w => w.requests);
check("no console errors or warnings", errors.length === 0, errors.slice(0, 5).join(" | "));
check("no network requests", requests.length === 0, requests.slice(0, 5).join(" | "));
await browser.close();
process.exit(summary() ? 1 : 0);
