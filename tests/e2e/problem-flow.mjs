// problem-flow.mjs · the practice round trip on the real build, with a fake clock and real JDK 21 runs:
//   A. P0560 practice attempt: the hand-example gate, the time ladder (hints at 20, 28, 33 minutes),
//      stuck stages, a reload in the middle (clock, draft and answers survive), the harness download
//      → java --source 21 → the RESULT line pasted → "Passed (local run)"; a tampered line and a line
//      for another suite are refused; a wrong version gives a verified partial score; the weekday stop
//      at 40 minutes; the solution protocol; the debrief; the retries and the insight card.
//   B. every harness kind with the reference as the draft: design P0146, driver P0141, checker P0210
//      (+ stress), judge-style CSES1068 (zip → bash run-tests.sh, and run-tests.ps1 with PowerShell 7),
//      the original RS01 (+ stress).
//   C. the retries: the idea retry at +3, the code retry at +14 (blank stub → harness → mastered).
// Run: node tests/e2e/problem-flow.mjs   (COURSE_HTML=<file>; JAVA21_HOME=<jdk>)
import fs from "node:fs";
import path from "node:path";
import { launch, open, go, nav, rendered, check, note, flow, finalChecks, finish, state, S, text, visible, outDir, freshDir, download, runSource, runJudge, runJudgePs, tamper, JAVA, pwsh } from "./qa-lib.mjs";

const OUT = outDir("problem-flow");
if (!JAVA) { console.log("FAIL  JDK 21 not found (set JAVA21_HOME)"); process.exit(1); }
note(`JDK: ${JAVA}; PowerShell: ${pwsh() || "not found (run-tests.ps1 is skipped)"}`);
const browser = await launch();
const { ctx, page } = await open(browser, { data: state({ profile: { startDate: "2026-12-21", integrityAt: "2026-12-21" } }), time: "2026-12-23T19:00:00", label: "round trip" });   // Wednesday
const T = sel => text(page, sel).then(t => t || "");
const clockText = () => T('[data-testid="attempt-bar"] [data-clock]');
const mins = s => { const [m, sec] = s.split(":").map(Number); return m + sec / 60; };
const shown = async tid => ((await page.getAttribute(`[data-testid="${tid}"]`, "class")) || "").includes("is-shown");
async function fillEditor(code) {
  await page.waitForSelector('[data-testid="editor"] textarea');
  await page.locator('[data-testid="editor"] textarea').fill(code);
  await page.waitForTimeout(700);                     // drafts are saved after 400 ms
}
async function pasteResult(line) {
  await page.fill('[data-testid="result-input"]', line);
  await page.click('[data-testid="result-check"]');
  await page.waitForTimeout(80);
  return T('[data-testid="result-status"]');
}
const total = pid => page.evaluate(id => DSA.problemPage.expectedTotal(DSA.C.problems[id]), pid);

// ===================================================================== A. P0560 practice
let run560;
await flow("A P0560 practice", async () => {
  await go(page, "#/problem/P0560");
  const ref = await page.evaluate(() => DSA.C.problems.P0560.code);
  const n = await total("P0560");
  const answer = await page.evaluate(() => DSA.C.problems.P0560.handExample.answer);
  check("A1 hints and the solution stay locked until the hand example", await visible(page, '[data-testid="solution-locked"]') && /hand example/i.test(await T('[data-testid="solution-locked"]')));
  await page.fill('[data-testid="gate-input"]', "999");
  await page.click('[data-testid="gate-check"]');
  check("A2 a wrong hand answer is refused, with the tries left", /2 tries left/.test(await T("[data-gate-msg]")), await T("[data-gate-msg]"));
  await page.fill('[data-testid="gate-input"]', `  ${String(answer).toUpperCase()} `);
  await page.click('[data-testid="gate-check"]');
  check("A3 the hand answer matches ignoring case and spaces", /Correct/.test(await T("#gate")) && (await S(page)).problems.P0560.gate.by === "match", `answer "${answer}"`);
  await page.click('[data-testid="attempt-start"]');
  check("A4 Start shows the sticky clock at 0:00", await visible(page, '[data-testid="attempt-bar"]') && (await clockText()) === "0:00");
  await page.fill("#six-contract", "Count contiguous subarrays with sum k; negatives allowed.");
  await page.fill("#six-invariant", "The map holds the prefix sums before i; query before insert.");
  await page.waitForTimeout(700);
  await page.clock.fastForward("19:50");
  await page.waitForTimeout(80);
  check("A5 no hint before 20 minutes", !(await visible(page, '[data-testid="hint-offer"]')) && !(await shown("rung-1")), await clockText());
  await page.clock.fastForward("00:20");
  await page.waitForTimeout(80);
  check("A6 at 20:00 hint 1 arrives with the stuck-stage question", await visible(page, '[data-testid="hint-offer"]') && /Which stage am I stuck in/.test(await T('[data-testid="hint-offer"]')), await clockText());
  check("A7 the milestone is announced to screen readers", /hint 1 is ready/i.test(await T("#announcer")), await T("#announcer"));
  check("A8 hint 1 stays hidden until a stage is chosen", !(await shown("rung-1")));
  await page.click('[data-testid="hint-offer"] [data-stage="search"]');
  await page.waitForTimeout(60);
  check("A9 choosing a stage shows hint 1 and logs the stage", (await shown("rung-1")) && JSON.stringify((await S(page)).problems.P0560.live.ladder[0]).includes('"stage":"search"'));
  await page.clock.fastForward("08:00");               // 28:10
  await page.waitForTimeout(80);
  check("A10 at 28:00 the next hint is offered", await visible(page, '[data-testid="hint-offer"]') && (await page.getAttribute('[data-testid="hint-offer"]', "data-level")) === "2", await clockText());
  await page.click('[data-testid="hint-decline"]');
  check("A11 'not stuck' hides it and is logged", !(await visible(page, '[data-testid="hint-offer"]')) && (await S(page)).problems.P0560.live.ladder.some(e => e.declined && e.level === 2));
  await fillEditor(ref);
  const before = mins(await clockText());
  const diag = () => page.evaluate(k => { const raw = localStorage.getItem(k); let ls = null; try { ls = !!((JSON.parse(raw).problems || {}).P0560 || {}).live; } catch (e) { ls = "unreadable"; } return { stored: ls, inMemory: !!((DSA.store.data.problems || {}).P0560 || {}).live, ok: DSA.store.ok, paused: DSA.store.paused, blocked: DSA.store.blocked, banners: [...document.querySelectorAll("#banners [data-banner]")].map(b => b.dataset.banner) }; }, "dsa-mastery:v1");
  const d0 = await diag();
  await page.reload();
  await rendered(page, "#/problem/P0560");
  await page.waitForSelector('[data-testid="editor"] textarea');
  const after = mins(await clockText());
  check("A12 the clock survives a reload", after >= before && after < before + 1, `${before.toFixed(2)} → ${after.toFixed(2)} min · before the reload ${JSON.stringify(d0)} · after ${JSON.stringify(await diag())}`);
  check("A13 the code draft survives a reload (IndexedDB)", (await page.inputValue('[data-testid="editor"] textarea')) === ref);
  check("A14 the six answers survive a reload", (await page.inputValue("#six-contract")).startsWith("Count contiguous"));
  check("A15 hint 1 is still shown and hint 2 still hidden", (await shown("rung-1")) && !(await shown("rung-2")));
  await page.clock.fastForward("05:00");               // 33:10
  await page.waitForTimeout(80);
  check("A16 at 33:00 the ladder offers hint 2 again", await visible(page, '[data-testid="hint-offer"]') && (await page.getAttribute('[data-testid="hint-offer"]', "data-level")) === "2", await clockText());
  await page.click('[data-testid="hint-offer"] [data-stage="evaluate"]');
  check("A17 hint 2 shown, level 2 logged with its stage", (await S(page)).problems.P0560.live.level === 2);
  // the harness, run for real
  const dir = freshDir(OUT, "P0560");
  const f = await download(page, '[data-testid="download-harness"]', dir);
  run560 = runSource(f);
  check(`A18 the downloaded ${path.basename(f)} runs with java --source 21 and passes ${n}/${n}`, new RegExp(`^RESULT P0560 \\S+ ${n}/${n} 1{${n}} `).test(run560.result), run560.result || run560.out.slice(-600));
  const st = runSource(await download(page, '[data-testid="download-stress"]', dir), ["7", "300"]);
  check("A19 the downloaded StressP0560.java agrees with the brute force", /STRESS PASS P0560/.test(st.out), st.out.slice(-300));
  check("A20 a tampered RESULT line is refused", /Not accepted/.test(await pasteResult(tamper(run560.result))) && !(await S(page)).problems.P0560.live.result);
  check("A21 a line from another test suite is refused", /suite/i.test(await pasteResult(run560.result.replace(/ s[0-9a-z]{7} /, " s0000000 "))));
  const w1 = await page.evaluate(() => DSA.C.problems.P0560.wrong[0].code);
  const dirW = freshDir(OUT, "P0560-w1");
  fs.writeFileSync(path.join(dirW, "P0560.java"), fs.readFileSync(f, "utf8").replace(/class Solution \{[\s\S]*$/, w1.replace(/^import[^\n]*\n/gm, "")));
  const runW = runSource(path.join(dirW, "P0560.java"));
  const m = /^RESULT P0560 \S+ (\d+)\/(\d+) /.exec(runW.result);
  check("A22 a wrong version run locally gives a partial RESULT line", m && +m[1] < +m[2] && +m[2] === n, runW.result || runW.out.slice(-300));
  check("A23 the partial line is accepted with its score", m && new RegExp(`Partial score: ${m[1]}/${n}`).test(await pasteResult(runW.result)), await T('[data-testid="result-status"]'));
  check("A24 the full line, pasted with surrounding output, reads Passed (local run)", /Passed \(local run\)/.test(await pasteResult("lots of output\n" + run560.out.split("\n").slice(-4).join("\n"))), JSON.stringify((await S(page)).problems.P0560.live.result));
  await page.clock.fastForward("06:55");               // 40:05 on a Wednesday
  await page.waitForTimeout(150);
  const lv = (await S(page)).problems.P0560.live;
  check("A25 a weekday attempt stops at 40:00", lv.stopped && lv.stopReason === "cap" && Math.round((lv.stopped - lv.started - lv.paused) / 1000) === 2400, JSON.stringify({ stopped: lv.stopped - lv.started, reason: lv.stopReason }));
  check("A26 the solution protocol takes over (stop card, solution open)", await visible(page, '[data-testid="attempt-stopped"]') && await visible(page, '[data-testid="solution-parts"]'));
  await page.click('[data-testid="attempt-stopped"] [data-stage="implement"]');
  check("A27 the model answers open after the attempt", await visible(page, '[data-model="contract"] details'));
  const parts0 = await page.locator('[data-testid="solution-parts"] > li').count();
  await page.click('[data-testid="solution-next"]');
  check("A28 the solution reveals one part at a time", (await page.locator('[data-testid="solution-parts"] > li').count()) === parts0 + 1, `${parts0} → ${await page.locator('[data-testid="solution-parts"] > li').count()}`);
  await page.click('[data-act="sol-all"]');
  const sol = await T("#solution");
  const labels = await page.evaluate(() => DSA.C.problems.P0560.wrong.map(w => w.label));
  check("A29 the trace is labelled as recorded from a real Java 21 run", /Recorded from a real Java 21 run/.test(sol), sol.slice(0, 160));
  check("A30 every wrong version shows its verified separating test", labels.every(l => sol.includes(l)) && /Verified: the reference passes this test and this version fails it/.test(sol), labels.join(" | "));
  check("A31 the changed lines are shown against the reference", (await page.locator(".pp-diff .pp-del").count()) >= 1 && (await page.locator(".pp-diff .pp-add").count()) >= 1);
  const minutesVal = await page.inputValue('[data-testid="debrief-minutes"]');
  const hintVal = await page.inputValue('[data-testid="debrief-hint"]');
  const outcomeVal = await page.locator("input[name=outcome]:checked").getAttribute("value");
  check("A32 the debrief is prefilled: 40 minutes, hint level 2, outcome hinted", minutesVal === "40" && hintVal === "2" && outcomeVal === "hinted", `${minutesVal} ${hintVal} ${outcomeVal}`);
  await page.selectOption("#db-defect", "update-order");
  await page.fill("#db-trap", "Inserting before querying counts empty subarrays when k = 0.");
  await page.click('[data-testid="debrief-save"]');
  await page.waitForSelector('[data-testid="debrief-saved"]');
  const s = await S(page);
  const att = s.attempts.find(a => a.problem === "P0560");
  check("A33 the attempt is saved with the verified result, the six answers and the stages", att && att.outcome === "hinted" && att.hint === 2 && att.minutes === 40 && att.result.source === "local" && att.result.passed === n && att.six && att.six.contract && att.handOk === true && att.stages.join() === "search,evaluate,implement" && att.stuck === "implement", JSON.stringify(att).slice(0, 300));
  const r = s.retries.filter(x => x.problem === "P0560").map(x => `${x.kind}@${x.due}`);
  check("A34 a hinted solve schedules an idea retry at +3 and a code retry at +14", r.join() === "idea@2026-12-26,code@2027-01-06", r.join());
  check("A35 the insight is saved and its card joins the deck, due tomorrow", s.insights.P0560 && /k = 0/.test(s.insights.P0560.trap) && s.cards["ins:P0560"] && s.cards["ins:P0560"].due === "2026-12-24");
  const savedText = await T('[data-testid="debrief-saved"]');
  check("A36 the dates are shown after saving", new RegExp(`Passed \\(local run\\) · ${n}/${n}`).test(savedText) && /Idea retry on Sat, 26 Dec 2026/.test(savedText) && /Code retry on Wed, 6 Jan 2027/.test(savedText), savedText.slice(0, 200));
  check("A37 the live attempt is cleared and the problem is solved", !s.problems.P0560.live && s.problems.P0560.status === "solved");
  const card = await page.evaluate(() => DSA.sched.cardText("ins:P0560"));
  check("A38 the insight card uses the learner's own words", /k = 0/.test(card.back) && /Subarray Sum Equals K/.test(card.front));
});

// ===================================================================== B. every harness kind
async function kindRoundTrip(pid, opts = {}) {
  await nav(page, "#/problem/" + pid);
  const ref = await page.evaluate(id => DSA.C.problems[id].code, pid);
  await fillEditor(ref);
  const dir = freshDir(OUT, pid);
  const n = await total(pid);
  let res;
  if (opts.judge) {
    const zip = await download(page, '[data-testid="download-judge"]', dir);
    res = runJudge(zip);
    check(`B ${pid}: the judge zip runs with bash run-tests.sh and passes ${n}/${n}`, new RegExp(`^RESULT ${pid} \\S+ ${n}/${n} 1{${n}} `).test(res.result), res.result || res.out.slice(-800));
    const ps = res.dir ? runJudgePs(res.dir) : null;
    if (ps) check(`B ${pid}: run-tests.ps1 (PowerShell 7) prints the same RESULT line`, ps.result === res.result, ps.result || ps.out.slice(-600));
    else note("PowerShell 7 not found: run-tests.ps1 not run");
  } else {
    const f = await download(page, '[data-testid="download-harness"]', dir);
    res = runSource(f);
    check(`B ${pid}: ${path.basename(f)} runs with java --source 21 and passes ${n}/${n}`, new RegExp(`^RESULT ${pid} \\S+ ${n}/${n} 1{${n}} `).test(res.result), res.result || res.out.slice(-800));
    if (opts.stress) {
      const s = runSource(await download(page, '[data-testid="download-stress"]', dir), ["7", "300"]);
      check(`B ${pid}: the stress harness passes against the brute force`, new RegExp(`STRESS PASS ${pid}`).test(s.out), s.out.slice(-300));
    }
  }
  const status = await pasteResult(res.result);
  check(`B ${pid}: the pasted RESULT line reads Passed (local run)`, /Passed \(local run\)/.test(status), status.slice(0, 160));
  check(`B ${pid}: a tampered line is refused`, /Not accepted/.test(await pasteResult(tamper(res.result))));
}
await flow("B P0146 design", () => kindRoundTrip("P0146"));
await flow("B P0141 driver", () => kindRoundTrip("P0141"));
await flow("B P0210 checker", () => kindRoundTrip("P0210", { stress: true }));
await flow("B CSES1068 judge", () => kindRoundTrip("CSES1068", { judge: true }));
await flow("B RS01 original", () => kindRoundTrip("RS01", { stress: true }));

// ===================================================================== C. retries
await flow("C retries", async () => {
  const ref = await page.evaluate(() => DSA.C.problems.P0560.code);
  const n = await total("P0560");
  await page.clock.fastForward(3 * 24 * 3600 * 1000);   // Saturday 26 December
  await nav(page, "#/problem/P0560/idea/m05-l4");
  check("C1 the idea retry hides the pattern and shows the due date", await visible(page, '[data-testid="patterns-hidden"]') && /Due Sat, 26 Dec 2026/.test(await T("#idea")));
  await page.click('[data-testid="idea-timer"]');
  await page.fill("#idea-pattern", "Prefix sums with a hash map of counts");
  await page.fill("#idea-invariant", "Map holds prefix sums before i; query sum - k before inserting");
  await page.fill("#idea-complexity", "O(n) time, O(n) space");
  await page.clock.fastForward("03:01");
  await page.waitForTimeout(120);
  check("C2 the 3-minute timer runs out and says so", /Three minutes are up/.test(await T("#announcer")) || (await T("[data-idea-clock]")) === "0:00", await T("[data-idea-clock]"));
  await page.click('[data-testid="idea-compare-btn"]');
  check("C3 the comparison shows the insight card", /Your insight card/.test(await T('[data-testid="idea-compare"]')));
  await page.click('[data-testid="idea-pass"]');
  let s = await S(page);
  const idea = s.retries.find(r => r.problem === "P0560" && r.kind === "idea");
  check("C4 the idea retry is recorded as a pass with the answers", idea.status === "pass" && idea.doneAt === "2026-12-26" && idea.answer && /hash map/.test(idea.answer.pattern));
  check("C5 the code retry is still pending, so the problem is not mastered yet", s.retries.some(r => r.problem === "P0560" && r.kind === "code" && !r.status) && s.problems.P0560.status === "solved");
  await page.clock.fastForward(11 * 24 * 3600 * 1000);  // Wednesday 6 January 2027
  await nav(page, "#/problem/P0560/code/rp-3");
  await page.waitForSelector('[data-testid="editor"] textarea');
  const stub = await page.evaluate(() => DSA.C.problems.P0560.harness.stub);
  check("C6 the code retry starts from the stub, not the practice draft", (await page.inputValue('[data-testid="editor"] textarea')) === stub);
  check("C7 the code retry has its own draft key", (await page.evaluate(() => DSA.sched.codeDraftKey(DSA.sched.nextRetry("P0560", "code")))) === "P0560#code-1");
  await page.click('[data-testid="attempt-start"]');
  await fillEditor(ref);
  await page.clock.fastForward("13:00");
  const rc = runSource(await download(page, '[data-testid="download-harness"]', freshDir(OUT, "P0560-code")));
  check("C8 the code-retry harness passes with JDK 21", new RegExp(`^RESULT P0560 \\S+ ${n}/${n} `).test(rc.result), rc.result);
  await pasteResult(rc.result);
  await page.click('[data-testid="attempt-finish"]');
  await page.waitForSelector('[data-testid="code-finish"]');
  check("C9 the finish form suggests a pass from the verified line", await page.isChecked('[data-testid="retry-pass"]'));
  await page.click('[data-testid="retry-record"]');
  await page.waitForTimeout(100);
  s = await S(page);
  check("C10 the last retry of the schedule passed without hints: mastered", s.problems.P0560.status === "mastered" && s.problems.P0560.masteredAt === "2027-01-06", JSON.stringify(s.problems.P0560).slice(0, 200));
  check("C11 the code retry keeps its minutes and the verified result", (() => { const r = s.retries.find(x => x.problem === "P0560" && x.kind === "code"); return r.status === "pass" && r.minutes === 13 && r.result.passed === n; })());
  check("C12 the page says Mastered", /Mastered/.test(await T("#debrief")));
  await nav(page, "#/problem/P0560");
  check("C13 the practice draft is untouched by the code retry", (await page.evaluate(() => DSA.drafts.get("P0560").then(v => v.code))) === ref);
  fs.writeFileSync(path.join(OUT, "state-after.json"), JSON.stringify(s, null, 1));
});

await ctx.close();
finalChecks();
await finish(browser);
