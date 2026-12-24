// problem-modes.mjs · the problem page's modes and the bank, on the real build with a fake clock:
//   OA (integrity reminder, no pausing, no hints, paste blocked, hidden inputs in the harness, the
//   60-minute limit, patterns hidden until submitted), mock, practice sessions that hide the pattern,
//   guided first problems, warm-ups (one hint at 10, stop at 15), the weekend 60-minute cap, a failed
//   retry restarting the schedule, extra-bank light pages, unknown ids, the bank's search, filters,
//   sorting and paging, revision mode and notes; then pause and resume, one attempt per problem,
//   reading the solution without an attempt, a manual log, the explain-aloud timer, retries opened
//   by id, and the light page's retries.
// Run: node tests/e2e/problem-modes.mjs   (COURSE_HTML=<file>; JAVA21_HOME=<jdk>)
import fs from "node:fs";
import { launch, open, go, nav, rendered, check, note, flow, finalChecks, finish, state, S, text, visible, outDir, freshDir, download, runSource, JAVA, isChromium } from "./qa-lib.mjs";

const OUT = outDir("problem-modes");
const browser = await launch();
const learner = () => state({ profile: { startDate: "2026-12-21", integrityAt: "2026-12-21" } });

// ===================================================================== modes (Thursday 24 December 2026)
{
  const { ctx, page } = await open(browser, { data: learner(), time: "2026-12-24T19:00:00", permissions: ["clipboard-read", "clipboard-write"], label: "modes" });
  const T = sel => text(page, sel).then(t => t || "");
  const has = sel => page.locator(sel).count().then(n => n > 0);
  const gate = async pid => { await page.fill('[data-testid="gate-input"]', String(await page.evaluate(id => DSA.C.problems[id].handExample.answer, pid))); await page.click('[data-testid="gate-check"]'); };

  await flow("OA mode", async () => {
    await go(page, "#/problem/P0560/oa/wk-30");
    check("OA1 the integrity reminder is shown", /AI assistant/i.test(await T("main")));
    check("OA2 the pattern labels are hidden", await visible(page, '[data-testid="patterns-hidden"]') && !(await has('[data-testid="patterns"]')));
    check("OA3 the target complexity is behind a reveal", !(await visible(page, "#constraints details .prose")));
    await gate("P0560");
    await page.click('[data-testid="attempt-start"]');
    check("OA4 no pause button in OA mode", !(await has('[data-testid="attempt-pause"]')) && /No pausing/.test(await T("#ladder")));
    check("OA5 no hints in OA mode", /No hints in an OA simulation/.test(await T("#ladder")) && !(await has('[data-testid^="ask-"]')));
    await page.waitForSelector('[data-testid="editor"] textarea');
    const ta = page.locator('[data-testid="editor"] textarea');
    check("OA6 the editor says paste is blocked", await visible(page, ".ed-paste"));
    const before = await ta.inputValue();
    const blocked = await page.evaluate(() => {
      const t = document.querySelector('[data-testid="editor"] textarea');
      const dt = new DataTransfer(); dt.setData("text/plain", "class Solution { /* pasted */ }");
      const ev = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    if (isChromium()) {
      await page.evaluate(() => navigator.clipboard.writeText("class Solution { /* pasted with keys */ }"));
      await ta.focus();
      await page.keyboard.press("Control+End");
      await page.keyboard.press("Control+V");
      await page.waitForTimeout(60);
    }
    check("OA7 paste is blocked (a paste event and Ctrl+V), with an announcement", blocked && (await ta.inputValue()) === before && /Paste is blocked/.test(await T("#announcer")), (await ta.inputValue()).slice(-60));
    await ta.focus();
    await page.keyboard.press("Control+End");
    await page.keyboard.type("// typed by hand");
    check("OA8 typing still works", (await ta.inputValue()).includes("// typed by hand"));
    const f = await download(page, '[data-testid="download-harness"]', freshDir(OUT, "P0560-oa"));
    check("OA9 the OA harness is built with SHOW_HIDDEN = false", /SHOW_HIDDEN = false/.test(fs.readFileSync(f, "utf8")));
    if (JAVA) {
      const r = runSource(f);
      check("OA10 the OA harness (stub code) runs, prints a RESULT line and hides the hidden inputs", /^RESULT P0560 \S+ \d+\/14 /.test(r.result) && /\(hidden test\)/.test(r.out), r.result || r.out.slice(-300));
      await page.fill('[data-testid="result-input"]', r.result);
      await page.click('[data-testid="result-check"]');
      check("OA11 a partial OA score is accepted with its pattern", /Partial score/.test(await T('[data-testid="result-status"]')));
    } else note("no JDK 21: OA10 and OA11 skipped");
    await page.clock.fastForward("01:00:05");
    await page.waitForTimeout(120);
    const lv = (await S(page)).problems.P0560.live;
    check("OA12 the OA clock stops at the 60-minute limit", lv.stopped && Math.round((lv.stopped - lv.started) / 60000) === 60);
    await page.click('[data-testid="attempt-stopped"] [data-stage="search"]');
    check("OA13 a partial OA result suggests the outcome 'failed'", (await page.locator("input[name=outcome]:checked").getAttribute("value")) === "failed");
    await page.click('[data-testid="debrief-save"]');
    await page.waitForSelector('[data-testid="debrief-saved"]');
    check("OA14 after submitting, the patterns are shown", await visible(page, '[data-testid="patterns"]'));
    const s = await S(page);
    const a = s.attempts.find(x => x.mode === "oa");
    check("OA15 the OA attempt keeps its partial score and its session", a && a.sessionId === "wk-30" && a.outcome === "failed" && (!JAVA || (a.result.source === "local" && a.result.passed < 14)), JSON.stringify(a && a.result));
    check("OA16 a failed OA attempt schedules idea +1, +3 and code +7, +30", s.retries.filter(r => r.problem === "P0560").map(r => `${r.kind}+${r.offset}`).join() === "idea+1,idea+3,code+7,code+30");
  });

  await flow("mock mode", async () => {
    await nav(page, "#/problem/P0001/mock/wk-31");
    check("M1 mock mode shows the integrity reminder", /AI assistant/i.test(await T("main")));
    await gate("P0001");
    await page.click('[data-testid="attempt-start"]');
    await page.waitForSelector('[data-testid="editor"] textarea');
    check("M2 mock mode has no pause and blocks paste", !(await has('[data-testid="attempt-pause"]')) && await visible(page, ".ed-paste"));
    await page.click('[data-testid="attempt-finish"]');
    await page.click('[data-testid="debrief-save"]');
    await page.waitForSelector('[data-testid="debrief-saved"]');
    check("M3 the mock attempt is saved in mode mock", (await S(page)).attempts.some(x => x.problem === "P0001" && x.mode === "mock"));
  });

  await flow("practice sessions", async () => {
    await nav(page, "#/problem/P0042/practice/m06-p3");
    check("U1 a 'choose the technique' practice session hides the pattern", await visible(page, '[data-testid="patterns-hidden"]'));
    await nav(page, "#/problem/P0042/practice/m06-p1");
    check("U2 a named practice session shows it", await visible(page, '[data-testid="patterns"]'));
  });

  await flow("guided", async () => {
    await nav(page, "#/problem/P0027/guided/m01-l2");
    check("G1 guided mode shows hint 1 and step 1 as a worked start", await visible(page, '[data-testid="worked-start"]') && /Step 1/.test(await T('[data-testid="worked-start"]')));
    for (let i = 0; i < 3; i++) { await page.fill('[data-testid="gate-input"]', "wrong"); await page.click('[data-testid="gate-check"]'); }
    const s = await S(page);
    check("G2 three wrong hand answers show the worked answer, unlock and log it", s.problems.P0027.gate.ok && s.problems.P0027.gate.by === "tries" && /worked answer/i.test(await T("#gate")));
    await page.click('[data-testid="attempt-start"]');
    check("G3 a guided attempt starts at hint level 1", (await S(page)).problems.P0027.live.level === 1);
    await page.clock.fastForward("12:00");
    await page.click('[data-testid="ask-2"]');
    check("G4 asking early opens the stuck-stage question", await visible(page, '[data-testid="hint-offer"]') && /You asked for/.test(await T('[data-testid="hint-offer"]')));
    await page.click('[data-testid="hint-offer"] [data-stage="implement"]');
    const g = (await S(page)).problems.P0027.live.ladder.find(e => e.level === 2);
    check("G5 the early hint is logged as asked, with its minute and stage", g && g.asked === true && g.min === 12 && g.stage === "implement", JSON.stringify(g));
    await page.click('[data-testid="attempt-finish"]');
    await page.click('[data-testid="debrief-save"]');
    await page.waitForSelector('[data-testid="debrief-saved"]');
    const s2 = await S(page);
    const ga = s2.attempts.find(a => a.problem === "P0027");
    check("G6 a guided attempt gets one idea retry at +3, and the gate result is kept", ga.mode === "guided" && ga.handOk === false && ga.gateTries === 3 && s2.retries.filter(r => r.problem === "P0027").map(r => `${r.kind}@${r.due}`).join() === "idea@2026-12-27", JSON.stringify(s2.retries.filter(r => r.problem === "P0027")));
  });

  await flow("warm-up", async () => {
    await nav(page, "#/problem/P0003/warmup/m06-l3");
    await gate("P0003");
    await page.click('[data-testid="attempt-start"]');
    await page.clock.fastForward("09:50");
    await page.waitForTimeout(60);
    check("W1 no hint before 10 minutes in a warm-up", !(await visible(page, '[data-testid="hint-offer"]')));
    await page.clock.fastForward("00:20");
    await page.waitForTimeout(60);
    check("W2 the warm-up hint arrives at 10:00", await visible(page, '[data-testid="hint-offer"]') && (await page.getAttribute('[data-testid="hint-offer"]', "data-level")) === "1");
    check("W3 a warm-up has only one hint", !(await has('[data-testid="ask-2"]')) && !(await has('[data-testid="ask-3"]')));
    await page.clock.fastForward("05:00");
    await page.waitForTimeout(120);
    const lv = (await S(page)).problems.P0003.live;
    check("W4 the warm-up stops at 15:00", lv.stopped && Math.round((lv.stopped - lv.started) / 60000) === 15);
    await page.click('[data-act="discard"]');
    await page.click("dialog[open] .btn-danger");
    await page.waitForTimeout(80);
    check("W5 discarding an attempt clears it", !(await S(page)).problems.P0003.live);
  });

  await flow("weekend cap", async () => {
    await page.clock.fastForward(2 * 24 * 3600 * 1000);   // Saturday 26 December
    await nav(page, "#/problem/P0003");
    await page.click('[data-testid="attempt-start"]');
    await page.clock.fastForward("40:30");
    await page.waitForTimeout(120);
    let lv = (await S(page)).problems.P0003.live;
    check("E1 at the weekend an attempt does not stop at 40", !lv.stopped && lv.weekday === false);
    check("E2 at 40 the full solution is offered", await visible(page, '[data-testid="hint-offer"]') && (await page.getAttribute('[data-testid="hint-offer"]', "data-level")) === "4");
    await page.click('[data-testid="hint-offer"] [data-stage="search"]');
    await page.waitForTimeout(60);
    check("E3 taking it opens the solution and logs level 4", (await S(page)).problems.P0003.live.level === 4 && await visible(page, '[data-testid="solution-parts"]'));
    await page.clock.fastForward("20:00");
    await page.waitForTimeout(120);
    lv = (await S(page)).problems.P0003.live;
    check("E4 the hard cap stops the attempt at 60:00", lv.stopped && Math.round((lv.stopped - lv.started) / 60000) === 60);
    check("E5 reading the solution suggests the outcome 'read'", (await page.locator("input[name=outcome]:checked").getAttribute("value")) === "read");
    await page.click('[data-testid="debrief-save"]');
    await page.waitForSelector('[data-testid="debrief-saved"]');
    check("E6 'read' schedules idea +1, +3 and code +7, +30 from the attempt day", (await S(page)).retries.filter(r => r.problem === "P0003").map(r => `${r.kind}@${r.due}`).join() === "idea@2026-12-27,idea@2026-12-29,code@2027-01-02,code@2027-01-25");
  });

  await flow("failed retry", async () => {
    await page.clock.fastForward(24 * 3600 * 1000);       // Sunday 27 December
    await nav(page, "#/problem/P0003/idea/m06-l4");
    await page.click('[data-testid="idea-compare-btn"]');
    await page.click('[data-testid="idea-fail"]');
    await page.waitForTimeout(80);
    const r3 = (await S(page)).retries.filter(r => r.problem === "P0003");
    check("F1 a failed retry cancels the pending ones and restarts the failed schedule from today", r3.filter(r => r.status === "fail").length === 1 && r3.filter(r => !r.status).map(r => `${r.kind}@${r.due}`).join() === "idea@2026-12-28,idea@2026-12-30,code@2027-01-03,code@2027-01-26", r3.map(r => `${r.kind}@${r.due}:${r.status}`).join(" "));
    check("F2 the page shows the restarted dates", /The schedule restarts/.test(await T("#idea")) && /28 Dec 2026/.test(await T("#idea")));
  });

  await flow("light pages", async () => {
    await nav(page, "#/problem/P0493");
    check("X1 an extra-bank problem opens the light page with the official link", await visible(page, '[data-testid="problem-light"]') && (await page.getAttribute('[data-testid="official-link"]', "href")) === "https://leetcode.com/problems/reverse-pairs/");
    check("X2 its hints are behind buttons, in order", !(await has('[data-testid="extra-hint-1"]')) && await visible(page, '[data-testid="extra-hint-btn-1"]') && await page.isDisabled('[data-testid="extra-hint-btn-2"]'));
    await page.click('[data-testid="extra-hint-btn-1"]');
    check("X3 hint 1 shows and hint 2 becomes available", await visible(page, '[data-testid="extra-hint-1"]') && !(await page.isDisabled('[data-testid="extra-hint-btn-2"]')));
    await page.fill('[data-testid="extra-minutes"]', "35");
    check("X4 the hint level is suggested from the hints opened", (await page.inputValue("#xl-hint")) === "1");
    await page.click('[data-testid="extra-save"]');
    await page.waitForTimeout(80);
    const s = await S(page);
    const xa = s.attempts.find(a => a.problem === "P0493");
    check("X5 the self-checked attempt is logged and schedules retries", xa && xa.result.source === "self" && xa.outcome === "hinted" && xa.extra === true && s.retries.filter(r => r.problem === "P0493").length === 2 && /Attempt logged/.test(await T("#log")));
    await nav(page, "#/problem/RS36");
    check("X6 every Rail Saathi original has a full page (RS36)", await visible(page, '[data-testid="problem-page"]') && !(await has('[data-testid="problem-light"]')) && /Rail Saathi/.test(await T("main")));
    await nav(page, "#/problem/P9999");
    check("X7 an unknown id shows Problem not found", /Problem not found/.test(await T("main h1")));
  });

  await flow("bank", async () => {
    await nav(page, "#/problems");
    const total = await page.evaluate(() => Object.keys(DSA.C.problems).length + DSA.C.extras.filter(x => !DSA.C.problems[x.id]).length);
    check("K1 the bank lists every core and extra problem", (await T('[data-testid="bank-count"]')) === `${total} problems`, await T('[data-testid="bank-count"]'));
    await page.fill('[data-testid="bank-search"]', "560");
    await page.waitForTimeout(300);
    check("K2 search by number", /Subarray Sum Equals K/.test(await T('[data-testid="bank-list"]')) && (await page.locator(".pb-row").count()) <= 3, await T('[data-testid="bank-count"]'));
    await page.fill('[data-testid="bank-search"]', "");
    await page.waitForTimeout(300);
    await page.selectOption('[data-testid="bank-pattern"]', "prefix-sums");
    await page.waitForTimeout(80);
    const pc = await page.evaluate(() => Object.values(DSA.C.problems).filter(p => (p.patterns || []).includes("prefix-sums")).length + DSA.C.extras.filter(x => !DSA.C.problems[x.id] && (x.patterns || []).includes("prefix-sums")).length);
    check("K3 the pattern filter and its count", new RegExp(`^Showing ${pc} of`).test(await T('[data-testid="bank-count"]')), await T('[data-testid="bank-count"]'));
    check("K4 the filters are kept in the URL", /pattern=prefix-sums/.test(await page.evaluate(() => location.hash)));
    await page.click('[data-facet="status"][data-value="due"]');
    await page.waitForTimeout(80);
    const due = await page.locator(".pb-row").evaluateAll(rows => rows.map(r => r.dataset.id));
    const expectDue = await page.evaluate(() => Object.keys(DSA.C.problems).concat(DSA.C.extras.map(x => x.id)).filter(id => (DSA.C.problems[id] || DSA.C.extras.find(x => x.id === id)).patterns.includes("prefix-sums") && DSA.sched.problemStatus(id).due));
    check("K5 'Due now' shows exactly the problems with a retry due", due.slice().sort().join() === [...new Set(expectDue)].sort().join(), `${due.join(",")} vs ${expectDue.join(",")}`);
    await page.click('[data-testid="bank-clear"]');
    await page.click('[data-facet="status"][data-value="mastered"]');
    await page.waitForTimeout(80);
    check("K6 the status filter: nothing mastered yet in this run", /No problems match/.test(await T('[data-testid="bank-list"]')));
    await page.click('[data-testid="bank-clear"]');
    await page.click('[data-facet="bank"][data-value="extra"]');
    await page.click('[data-facet="diff"][data-value="Hard"]');
    await page.click('[data-facet="site"][data-value="cses"]');
    await page.waitForTimeout(80);
    const exp = await page.evaluate(() => DSA.C.extras.filter(x => !DSA.C.problems[x.id] && x.difficulty === "Hard" && x.site === "cses").length);
    check("K7 combined filters (extra, hard, CSES)", (await page.locator(".pb-row").count()) === exp, `${await page.locator(".pb-row").count()} vs ${exp}`);
    await page.click('[data-testid="bank-clear"]');
    await page.selectOption('[data-testid="bank-due"]', "week");
    await page.selectOption('[data-testid="bank-sort"]', "due");
    await page.waitForTimeout(80);
    const ids = await page.locator(".pb-row").evaluateAll(rows => rows.map(r => r.dataset.id));
    const dueDates = await page.evaluate(list => list.map(id => (DSA.sched.problemStatus(id).next || {}).due || ""), ids);
    check("K8 the due-this-week filter, sorted by the next retry", ids.length >= 3 && dueDates.every((d, i) => i === 0 || dueDates[i - 1] <= d), ids.map((id, i) => `${id}@${dueDates[i]}`).join(","));
    check("K9 rows show the status badge and the next retry", /Attempted|Solved/.test(await T(".pb-row")) && /retry/i.test(await T(".pb-row")));
    await go(page, "#/problems?tier=1,2&diff=Medium");
    check("K10 a link with filters opens the filtered view", /^Showing \d+ of/.test(await T('[data-testid="bank-count"]')) && (await page.getAttribute('[data-facet="tier"][data-value="1"]', "aria-pressed")) === "true");
    await page.click('[data-testid="bank-clear"]');
    const first = await page.locator(".pb-row").count();
    await page.click('[data-testid="bank-more"]');
    check("K11 Show more pages through the list", (await page.locator(".pb-row").count()) === Math.min(total, first * 2), `${first} → ${await page.locator(".pb-row").count()}`);
  });

  await flow("revision and notes", async () => {
    await nav(page, "#/problem/P0560");
    await page.click('.topbar [data-action="revision"]');
    await page.waitForTimeout(80);
    check("R1 revision mode shows only the insight card, invariant, traps and complexity", await visible(page, '[data-testid="revision-view"]') && !(await visible(page, "#gate")) && !(await visible(page, "#six")) && /Traps/.test(await T('[data-testid="revision-view"]')) && /Complexity/.test(await T('[data-testid="revision-view"]')));
    await page.click('.topbar [data-action="revision"]');
    await page.waitForTimeout(80);
    check("R2 turning it off restores the page", await visible(page, "#gate") && !(await visible(page, '[data-testid="revision-view"]')));
    await nav(page, "#/problem/P0560/oa/wk-40");
    await page.click('.topbar [data-action="revision"]');
    check("R3 revision mode does not hide a timed attempt", await visible(page, "#ladder") && await visible(page, ".pp-rev-note"));
    await page.click('.topbar [data-action="revision"]');
    await nav(page, "#/problem/P0560");
    await page.fill('[data-testid="notes"]', "Seed the map with {0: 1}. Query before insert.");
    await page.waitForTimeout(700);
    await nav(page, "#/notes");
    check("N1 the problem note appears in Notes", /Seed the map with \{0: 1\}/.test(await T("main")) && /Subarray Sum Equals K/.test(await T("main")));
  });
  await ctx.close();
}

// ===================================================================== more behaviours (Monday 21 December 2026)
{
  const { ctx, page } = await open(browser, { data: learner(), time: "2026-12-21T19:00:00", label: "more" });
  const T = sel => text(page, sel).then(t => t || "");
  const gate = async pid => { await page.fill('[data-testid="gate-input"]', String(await page.evaluate(id => DSA.C.problems[id].handExample.answer, pid))); await page.click('[data-testid="gate-check"]'); };

  await flow("pause and one attempt", async () => {
    await go(page, "#/problem/P0704/practice/m08-l1");
    check("S1 an attempt in a session shows the way back", /Today/.test(await T(".crumbs")) && /Back to/.test(await T(".pp-mode")));
    await gate("P0704");
    await page.click('[data-testid="attempt-start"]');
    await page.clock.fastForward("05:00");
    await page.click('[data-testid="attempt-pause"]');
    await page.clock.fastForward("30:00");
    await page.waitForTimeout(80);
    check("P1 a paused clock does not move and no hint arrives", (await T('[data-testid="attempt-bar"] [data-clock]')) === "5:00" && !(await visible(page, '[data-testid="hint-offer"]')), await T('[data-testid="attempt-bar"] [data-clock]'));
    await page.reload();
    await page.waitForFunction(() => document.querySelector("main") && document.querySelector("main").hasAttribute("data-rendered"));
    check("P2 the pause survives a reload", (await T('[data-testid="attempt-bar"]')).includes("Paused") && (await T('[data-testid="attempt-bar"] [data-clock]')) === "5:00");
    await page.click('[data-testid="attempt-pause"]');
    await page.clock.fastForward("15:10");
    await page.waitForTimeout(80);
    check("P3 after resuming, hint 1 arrives at 20 minutes of attempt time", await visible(page, '[data-testid="hint-offer"]') && /20:1\d/.test(await T('[data-testid="attempt-bar"] [data-clock]')), await T('[data-testid="attempt-bar"] [data-clock]'));
    await nav(page, "#/problem/P0704/oa/wk-12");
    check("O1 another mode sees the running attempt and links to it", /Another attempt is running/.test(await T("main")) && (await page.getAttribute('.callout a[href^="#/problem/P0704"]', "href")) === "#/problem/P0704/practice/m08-l1");
    check("O2 no second clock can start meanwhile", !(await visible(page, '[data-testid="attempt-start"]')));
    await page.click('[data-act="discard-foreign"]');
    await page.click("dialog[open] .btn-danger");
    await page.waitForSelector('[data-testid="attempt-start"]');
    check("O3 discarding it frees the problem for this mode", !(await S(page)).problems.P0704.live);
  });

  await flow("peek, manual log, explain timer", async () => {
    await nav(page, "#/problem/P0217");
    await gate("P0217");
    check("Q1 a fresh problem offers to read the solution without an attempt", await visible(page, '[data-testid="peek-solution"]'));
    await page.click('[data-testid="peek-solution"]');
    check("Q2 reading it opens the solution and marks the problem as seen", await visible(page, '[data-testid="solution-parts"]') && (await S(page)).problems.P0217.seen === true && await page.isChecked("#pp-seen"));
    await page.click('[data-testid="debrief-manual"]');
    await page.fill('[data-testid="debrief-minutes"]', "18");
    await page.check('[data-testid="outcome-clean"]');
    await page.click('[data-testid="debrief-save"]');
    await page.waitForSelector('[data-testid="debrief-saved"]');
    const s = await S(page);
    check("Q3 a manual log is untimed, self-checked, and schedules its retry", s.attempts.some(a => a.problem === "P0217" && a.timed === false && a.result.source === "self" && a.minutes === 18) && s.retries.filter(r => r.problem === "P0217").map(r => `${r.kind}@${r.due}`).join() === "idea@2027-01-04", JSON.stringify(s.retries.filter(r => r.problem === "P0217")));
    await page.click('[data-act="sol-all"]');
    await page.click('[data-testid="say-aloud"]');
    await page.clock.fastForward("01:00");
    await page.waitForTimeout(400);
    const mid = await T("[data-say-clock]");
    await page.clock.fastForward("01:01");
    await page.waitForTimeout(400);
    check("Q4 the two-minute explain timer counts down and says when time is up", mid === "1:00" && (await T("[data-say-clock]")) === "0:00" && /Two minutes are up/.test(await T("#announcer")), `${mid} → ${await T("[data-say-clock]")}`);
  });

  await flow("retries by id", async () => {
    const rid = (await S(page)).retries.find(r => r.problem === "P0217").id;
    await nav(page, `#/problem/P0217/idea/${rid}?session=m05-l2`);
    check("R1 an idea retry opened by its id says that it is early", /early: due/.test(await T("#idea")));
    await page.click('[data-testid="idea-compare-btn"]');
    await page.click('[data-testid="idea-pass"]');
    await page.waitForTimeout(80);
    check("R2 passing the only retry of a clean schedule masters the problem", (await S(page)).problems.P0217.status === "mastered" && /Mastered/.test(await T("#idea")));
    await nav(page, "#/problem/P0217/code/rp-1");
    check("R3 a code retry with nothing pending says it is practice only", /No code retry is pending/.test(await T("#debrief")));
  });

  await flow("light page retries", async () => {
    await nav(page, "#/problem/P0974");
    await page.fill('[data-testid="extra-minutes"]', "25");
    await page.check("input[name=outcome][value=failed]");
    await page.click('[data-testid="extra-save"]');
    await page.waitForTimeout(80);
    check("L1 a failed extra attempt schedules four retries", (await S(page)).retries.filter(r => r.problem === "P0974").length === 4);
    await page.clock.fastForward(24 * 3600 * 1000);
    await nav(page, "#/problem/P0974/idea/m05-l3");
    check("L2 the light page in idea mode hides the pattern and offers the retry", /hidden until/.test(await T("main")) && await visible(page, '[data-testid="extra-retry"]'));
    await page.click('[data-testid="extra-retry-pass"]');
    await page.waitForTimeout(80);
    check("L3 the extra idea retry is recorded (self-checked)", (await S(page)).retries.some(r => r.problem === "P0974" && r.status === "pass" && r.result && r.result.source === "self"));
    await nav(page, "#/problem/P0974/code/rp-2");
    check("L4 a code retry not due yet still opens (the earliest pending)", /Due/.test(await T("#log")));
  });
  await ctx.close();
}

finalChecks();
await finish(browser);
