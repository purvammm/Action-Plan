// interview-flow.mjs · browser tests for the interview layer: the question bank and practise
// aloud, a full mock with the sample formats (warm-up, round, protocol, scoring, the plan
// session finished), the mock pack in print media, the "defend your submission" and paper
// formats, a CodeSignal-style OA simulation with RESULT lines from real JDK 21 runs (one full,
// one partial), blocked paste, the clock surviving a reload and running out, the results page,
// the final OA with a judge-style package and a self-checked task, the OA watchdog on another
// screen, the company formats, a project checklist that persists, the pattern handbook from
// seeded insights, and the codebase round with its plan gate and assistant verdicts.
// Run after a build:  node tools/build.mjs --dev && node tests/e2e/interview-flow.mjs
// (COURSE_HTML=<file> tests another build; JAVA21=<path> another JDK 21.) Exits 1 on failure.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { launch, open, go, nav, rendered, reload, S, flush, visible, text, check, summary, flow, allWatchers, state, freshDir, saveDownload, runSource, runJudge, javaAvailable, SHOTS, ROOT } from "./interview-lib.mjs";

const outline = await import(pathToFileURL(path.join(ROOT, "src/content/outline.js")).href);
const browser = await launch();
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true });
const C = page => page.evaluate(() => window.DSA.C);
const dims = ["understanding", "approach", "code", "testing", "communication"];

// ------------------------------------------------------------------ the question bank
await flow("question bank", async () => {
  const { page, ctx } = await open(browser, { label: "bank", time: "2027-02-10T19:00:00" });
  await go(page, "#/interview");
  check("bank: lists the 8 sample questions", (await text(page, '[data-testid="iq-count"]')) === "8 questions", await text(page, '[data-testid="iq-count"]'));
  await page.click('[data-testid="iq-cat-internals"]');
  check("bank: the category filter keeps 2", (await page.locator('[data-testid="iq-list"] .iq-row').count()) === 2);
  check("bank: the filter is in the query string", (await page.evaluate(() => location.hash)) === "#/interview?cat=internals", await page.evaluate(() => location.hash));
  await page.click('[data-testid="iq-cat-internals"]');
  await page.click('[data-testid="iq-diff-1"]');
  check("bank: the difficulty filter (Easy) keeps 3", (await page.locator('[data-testid="iq-list"] .iq-row').count()) === 3);
  await page.click('[data-testid="iq-freq-very-common"]');
  check("bank: difficulty and frequency combine (Easy, very common: 2)", (await page.locator('[data-testid="iq-list"] .iq-row').count()) === 2);
  await page.click('[data-testid="iq-clear"]');
  await page.selectOption('[data-testid="iq-module"]', "m01");
  check("bank: the module filter keeps the two M1 questions", (await page.locator('[data-testid="iq-list"] .iq-row').count()) === 2);
  await page.selectOption('[data-testid="iq-module"]', "");
  await page.fill('[data-testid="iq-search"]', "brute force");
  await page.waitForTimeout(200);
  check("bank: search matches the answers too", (await page.locator('[data-testid="iq-list"] .iq-row').count()) === 1 && (await text(page, '[data-testid="iq-list"] .iq-row')).includes("stress test"));
  await page.click('[data-testid="iq-clear"]');
  await page.click('[data-testid="iq-cat-testing"]');
  const practiseHref = await page.getAttribute('[data-testid="iq-practise"]', "href");
  check("bank: Practise aloud starts at the first filtered question", practiseHref === "#/interview/q-edge-cases?cat=testing", practiseHref);
  // practise aloud
  await page.click('[data-testid="iq-practise"]');
  await rendered(page, "#/interview/q-edge-cases?cat=testing");
  check("question: one h1, the question as the title", (await page.locator("main h1").count()) === 1 && (await text(page, "main h1")).startsWith("Which edge cases"));
  check("question: position in the filter with a Next link", (await text(page, ".iq-nav")).includes("Question 1 of 2") && (await page.getAttribute('[data-testid="iq-next"]', "href")) === "#/interview/q-stress-test?cat=testing");
  check("question: the related lesson link", (await page.getAttribute('[data-testid="iq-lesson"]', "href")) === "#/learn/m01");
  check("question: the model answer starts hidden behind a reveal", !(await page.evaluate(() => document.querySelector('[data-testid="iq-answer"]').open)));
  await page.click('[data-testid="iq-timer-start"]');
  await page.clock.fastForward("01:00");
  const mid = await text(page, '[data-testid="iq-timer"]');
  check("question: the 2-minute timer counts down", /^(0:59|1:00|1:01)$/.test(mid), mid);
  await page.clock.fastForward("01:05");
  await page.waitForTimeout(100);
  check("question: the timer says when the two minutes are up", (await text(page, ".iv-timer-msg")).includes("Two minutes are up"), await text(page, ".iv-timer-msg"));
  await page.click('[data-testid="iq-answer"] summary');
  check("question: the model answer reveals", (await page.evaluate(() => document.querySelector('[data-testid="iq-answer"]').open)) && (await visible(page, '[data-testid="iq-answer"] .prose')));
  await page.click('[data-testid="iq-why"] summary');
  await page.click('[data-testid="iq-followup-0"] summary');
  check("question: why it works and a follow-up reveal", (await visible(page, '[data-testid="iq-why"] .prose')) && (await visible(page, '[data-testid="iq-followup-0"] .iq-follow-a')));
  await page.check('[data-testid="iq-rate-partly"]');
  await page.waitForSelector('[data-testid="iq-card"]');
  await page.click('[data-testid="iq-card"]');
  await page.waitForSelector('[data-testid="iq-card-made"]');
  await flush(page);
  let st = await S(page);
  const card = (st.userCards || []).find(c => c.front.startsWith("Which edge cases"));
  check("question: the self-rating is logged", st.widgetLog["iq/q-edge-cases"] && st.widgetLog["iq/q-edge-cases"].given === "partly" && st.widgetLog["iq/q-edge-cases"].wrong === 1, JSON.stringify(st.widgetLog["iq/q-edge-cases"]));
  check("question: the review card is made, in the deck, with the module as source", !!card && card.source === "m01" && !!st.cards[card.id], JSON.stringify(card));
  // revision mode: answers only
  await page.click('[data-action="revision"]');
  check("question: revision mode shows the answer and hides the practise steps", (await visible(page, '[data-testid="iq-revision-view"]')) && !(await visible(page, '[data-testid="iq-practise-mode"]')));
  await nav(page, "#/interview");
  check("bank: revision mode shows the answers under each question", await visible(page, ".iq-rev-answer"));
  await page.click('[data-action="revision"]');
  check("bank: answers hidden again with revision mode off", !(await visible(page, ".iq-rev-answer")));
  // STAR prompts
  await nav(page, "#/interview?view=star");
  check("STAR: prompts grouped by project", (await page.locator(".iq-star-item").count()) === 3 && (await text(page, "#st-h-p1")) === "dsa-java: his own data-structures library");
  await page.fill('[data-testid="star-story-star-p1-1"]', "Situation: my LRU cache passed its tests. Task: ... Result: the stress test found 1 bug in 100,000 operations.");
  await page.waitForTimeout(700);
  await flush(page);
  st = await S(page);
  check("STAR: the story is saved with its project", /stress test found/.test(((st.projects.p1 || {}).star || {})["star-p1-1"] || ""));
  await shot(page, "flow-star");
  await ctx.close();
});

// ------------------------------------------------------------------ a full mock (plan session wk-15)
await flow("mock", async () => {
  const data = state({ sessions: { "wk-15": { status: "partial", type: "mock", startedAt: "2027-04-17T12:00:00.000Z" } } });
  const { page, ctx } = await open(browser, { data, label: "mock", time: "2027-04-17T18:00:00" });
  await go(page, "#/mock/wk-15");
  check("mock: the setup lists the six sample formats", (await page.locator('input[name="mk-format"]').count()) === 6);
  check("mock: the integrity reminder is shown before the start", (await text(page, ".iv-integrity")).includes("Sample integrity text"));
  await page.check('input[name="mk-format"][value="bigtech"]');
  check("mock: the format's own timeline is shown", (await text(page, ".mk-timeline")).includes("Warm-up") && (await page.getAttribute('[data-testid="mk-pack-link"]', "href")) === "#/mock/wk-15/pack?format=bigtech");
  await page.click('[data-testid="mk-start"]');
  await page.waitForSelector('main [data-stage="warmup"]');
  let st = await S(page);
  const live = st.ivLive && st.ivLive.mock;
  check("mock: the running mock is stored with the format, two problems (Big Tech pick) and an easy warm-up", live && live.format === "bigtech" && live.problems.length === 2 && !!live.warmup, JSON.stringify(live));
  const Cd = await C(page);
  check("mock: the warm-up is an easy problem", live && Cd.problems[live.warmup] && Cd.problems[live.warmup].difficulty === "Easy");
  check("mock: the warm-up opens on its problem page in warm-up mode", (await page.getAttribute('[data-testid="mk-warmup-link"]', "href")) === `#/problem/${live.warmup}/warmup/wk-15`);
  await page.clock.fastForward("05:01");
  await page.waitForSelector('main [data-stage="round"]');
  check("mock: the main round starts by itself when the warm-up time is over", true);
  const links = await page.$$eval('[data-testid="mk-problem-link"]', as => as.map(a => a.getAttribute("href")));
  check("mock: the problem pages open in mock mode", links.length === 2 && links.every((h, i) => h === `#/problem/${live.problems[i]}/mock/wk-15`), links.join(" "));
  check("mock: no pause button on the mock clock", (await page.locator('[data-testid="mk-bar"] button', { hasText: /pause/i }).count()) === 0);
  for (const k of ["clarify", "examples", "brute"]) await page.check(`#mkp-${k}`);
  await page.clock.fastForward("20:00");
  await page.click('[data-testid="mk-working"]');
  await page.waitForSelector('[data-testid="mk-working-at"]');
  check("mock: a working solution is stamped at 20 minutes into the round", (await text(page, '[data-testid="mk-working-at"]')).includes("20 min"), await text(page, '[data-testid="mk-working-at"]'));
  // the clock survives a reload
  const before = await text(page, '[data-testid="mk-clock"]');
  await reload(page);
  await page.waitForTimeout(1200);
  const after = await text(page, '[data-testid="mk-clock"]');
  check("mock: after a reload the round and its clock carry on", (await page.getAttribute('[data-testid="mock-page"]', "data-stage")) === "round" && after >= before && after.startsWith("20:"), `${before} → ${after}`);
  check("mock: the protocol ticks survive the reload", (await page.isChecked("#mkp-clarify")) && (await page.isChecked("#mkp-brute")) && !(await page.isChecked("#mkp-code")));
  // the problem page in mock mode, with the running-mock banner
  await nav(page, links[0]);
  check("mock: the problem page opens in mock mode", (await page.getAttribute('[data-testid="problem-page"]', "data-mode")) === "mock");
  check("mock: a banner leads back to the running mock", (await visible(page, '#banners [data-banner="iv-mock"]')) && (await text(page, '#banners [data-banner="iv-mock"]')).includes("Back to the mock"));
  await page.click('#banners [data-banner="iv-mock"] .btn');
  await rendered(page, "#/mock/wk-15");
  check("mock: the banner is gone on the mock itself", (await page.locator('#banners [data-banner="iv-mock"]').count()) === 0);
  await page.click('[data-testid="mk-end"]');
  await page.click("dialog .dlg-foot .btn-primary");
  await page.waitForSelector('main [data-stage="score"]');
  check("mock: the rubric has five dimensions with four written anchors each", (await page.locator(".mk-dim").count()) === 5 && (await page.locator(".mk-dim .mk-opt").count()) === 20 && (await text(page, '[data-dim="understanding"]')).includes("Pinned down the contract"));
  check("mock: the time to a working solution is prefilled", (await page.inputValue('[data-testid="mk-working-min"]')) === "20");
  await page.click('[data-testid="mk-save"]');
  check("mock: saving without scores shows an error", await visible(page, '[data-dim="understanding"] .field-error'));
  const scores = { understanding: 3, approach: 2, code: 4, testing: 3, communication: 2 };
  for (const d of dims) await page.check(`[data-testid="mk-score-${d}-${scores[d]}"]`);
  await page.waitForSelector('[data-suggest] [data-repair]');
  check("mock: repair suggestions come from the lowest dimensions", (await page.locator("[data-suggest] [data-repair]").count()) === 2);
  await page.click("[data-suggest] [data-repair]");
  const repair = await page.inputValue('[data-testid="mk-repair"]');
  await page.fill('[data-testid="mk-notes"]', "Stalled on the bottleneck for five minutes.");
  check("mock: the session minutes are suggested", +(await page.inputValue('[data-testid="mk-session-min"]')) >= 25);
  await page.fill('[data-testid="mk-session-min"]', "75");
  await page.click('[data-testid="mk-save"]');
  await page.waitForSelector('[data-testid="mk-summary"]');
  await flush(page);
  st = await S(page);
  const rec = (st.mocks || []).find(m => m.session === "wk-15");
  check("mock: saved to state.mocks with format, problems, scores, time, notes and repair", rec && rec.format === "bigtech" && rec.problems.length === 2 && dims.every(d => rec.scores[d] === scores[d]) && rec.workingAt === 20 && rec.repair === repair && /bottleneck/.test(rec.notes), JSON.stringify(rec));
  check("mock: the running mock is cleared", !(st.ivLive && st.ivLive.mock));
  check("mock: the plan session is finished with the minutes", st.sessions["wk-15"].status === "done" && st.sessions["wk-15"].minutes === 75 && st.sessions["wk-15"].steps && st.sessions["wk-15"].steps.mock, JSON.stringify(st.sessions["wk-15"]));
  check("mock: the summary shows the scores", (await text(page, '[data-testid="mk-sum-code"]')) === "4" && (await text(page, '[data-testid="mk-sum-repair"]')) === repair);
  await shot(page, "flow-mock-summary");
  // trends and history on #/mocks
  await nav(page, "#/mocks");
  check("mocks: the history lists the mock", (await page.locator('main table tbody tr').count()) >= 1 && (await text(page, "main table tbody tr")).includes("Big Tech"));
  check("mocks: the rubric trend chart is drawn, one series per dimension", (await page.locator('[data-chart="mk-trend"] svg.ch-svg').count()) === 1 && (await page.locator('[data-chart="mk-trend"] .ch-legend li').count()) === 5);
  check("mocks: the formats link to ad-hoc mocks", (await page.locator('[data-testid="mk-format-card"]').count()) === 6);
  // the mock pack (print media)
  await nav(page, "#/mock/wk-15/pack");
  check("pack: the interviewer sheet is hidden on screen", !(await visible(page, '[data-testid="mock-pack-sheet"]')));
  await page.emulateMedia({ media: "print" });
  check("pack: the sheet prints", await visible(page, '[data-testid="mock-pack-sheet"]'));
  check("pack: navigation is hidden in print", !(await visible(page, "#sidebar")) && !(await visible(page, ".mk-pack-tools")));
  const sheet = await text(page, '[data-testid="mock-pack-sheet"]');
  const p0 = Cd.problems[rec.problems[0]];
  check("pack: the problem with its contract, examples and constraints", sheet.includes(p0.title) && sheet.includes("Examples") && sheet.includes("Constraints"), p0.title);
  check("pack: the hints in order and the follow-up questions", sheet.includes("Hints, in order") && sheet.includes("Hint 1") && sheet.includes("Follow-up questions"));
  check("pack: the rubric with its anchors and space for notes", sheet.includes("Pinned down the contract") && sheet.includes("Time to a working solution") && (await page.locator(".mk-pack-notes").count()) === 1);
  await shot(page, "flow-pack-print");
  await page.emulateMedia({ media: "screen" });
  await page.click('[data-testid="pack-show"]');
  check("pack: Show it on screen reveals the sheet", (await visible(page, '[data-testid="mock-pack-sheet"]')) && (await page.getAttribute('[data-testid="pack-show"]', "aria-pressed")) === "true");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="pack-download"]')]);
  const packFile = await saveDownload(dl, freshDir("pack"));
  const packText = fs.readFileSync(packFile, "utf8");
  check("pack: downloads as a standalone HTML page", dl.suggestedFilename() === "mock-pack-wk-15.html" && packText.includes("Mock interview pack") && packText.includes("Hints, in order") && !/<script/i.test(packText));
  await ctx.close();
});

// ------------------------------------------------------------------ the defend, paper and codebase formats
await flow("mock formats", async () => {
  const code = "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        Map<Integer, Integer> seen = new HashMap<>();\n        for (int i = 0; i < nums.length; i++) {\n            Integer j = seen.get(target - nums[i]);\n            if (j != null) return new int[]{j, i};\n            seen.put(nums[i], i);\n        }\n        return new int[0];\n    }\n}\n";
  const data = state({ problems: { P0001: { seen: true, status: "solved", hints: 0 } }, attempts: [{ id: "a-old", problem: "P0001", date: "2027-03-01", minutes: 18, hint: 0, outcome: "clean", mode: "practice", stages: [], result: { source: "self" } }] });
  const { page, ctx } = await open(browser, { data, label: "formats", time: "2027-04-20T18:00:00", drafts: { P0001: { code, at: Date.now() } } });
  await go(page, "#/mock/adhoc-1776700000000?format=defend");
  await page.waitForSelector('[data-testid="mk-defend-select"]');
  check("defend: the solution is one of the learner's solved problems with a draft", (await page.inputValue('[data-testid="mk-defend-select"]')) === "P0001");
  await page.click('[data-testid="mk-start"]');
  await page.clock.fastForward("05:01");
  await page.waitForSelector('[data-testid="mk-why"] li');
  const why = await page.$$eval('[data-testid="mk-why"] li', ls => ls.map(l => l.textContent));
  check("defend: the saved draft is shown with “why this line?” prompts", (await text(page, '[data-testid="mk-defend"]')).includes("Your saved draft") && why.length >= 4 && why.some(t => /HashMap/.test(t)) && why.some(t => /loop bounds/.test(t)), why.join(" | "));
  await page.click('[data-testid="mk-end"]');
  await page.click("dialog .dlg-foot .btn-primary");
  for (const d of dims) await page.check(`[data-testid="mk-score-${d}-3"]`);
  await page.check("#mk-no-working");
  await page.fill('[data-testid="mk-repair"]', "Say the invariant before each loop.");
  await page.click('[data-testid="mk-save"]');
  await page.waitForSelector('[data-testid="mk-summary"]');
  await flush(page);
  let st = await S(page);
  const rec = st.mocks.find(m => m.session === "adhoc-1776700000000");
  check("defend: saved with the defended problem and no working-solution time; minutes added to today", rec && rec.format === "defend" && rec.problems[0] === "P0001" && rec.workingAt === null && st.daily["2027-04-20"] && st.daily["2027-04-20"].minutes >= 5, JSON.stringify(rec));
  // paper
  await nav(page, "#/mock/adhoc-1776700000001?format=paper");
  await page.click('[data-testid="mk-start"]');
  await page.click('[data-testid="mk-round"]');
  await page.waitForSelector('[data-testid="mk-paper"]');
  check("paper: print the problem, solve on paper, type it in", (await text(page, '[data-testid="mk-paper"]')).includes("Solve it on paper") && (await text(page, '[data-testid="mk-problem-link"]')).includes("Type it in"));
  check("paper: the sheet is hidden on screen", !(await visible(page, ".mk-paper-sheet")));
  await page.evaluate(() => document.body.classList.add("mk-printing-sheet"));
  await page.emulateMedia({ media: "print" });
  check("paper: printing shows only the problem sheet", (await visible(page, ".mk-paper-sheet")) && !(await visible(page, ".mk-protocol")) && !(await visible(page, '[data-testid="mk-bar"]')) && !(await text(page, ".mk-paper-sheet")).includes("Hint 1"));
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => document.body.classList.remove("mk-printing-sheet"));
  // only one mock at a time
  await nav(page, "#/mock/adhoc-1776700000002?format=ai-codebase");
  check("one mock at a time: another mock offers to go to the running one", (await visible(page, '[data-testid="mk-other-link"]')) && (await page.getAttribute('[data-testid="mk-other-link"]', "href")) === "#/mock/adhoc-1776700000001");
  await page.click('[data-testid="mk-discard-other"]');
  await page.click("dialog .dlg-foot .btn-danger");
  await page.waitForSelector('[data-testid="mk-start"]');
  await page.click('[data-testid="mk-start"]');
  await page.click('[data-testid="mk-round"]');
  check("codebase format: the round links to the codebase screen and lists its tasks", (await page.getAttribute('[data-testid="mk-codebase-link"]', "href")) === "#/codebase" && (await text(page, '[data-testid="mk-codebase"]')).includes("Find and fix the bug"));
  await page.click('[data-testid="mk-discard"]');
  await page.click("dialog .dlg-foot .btn-danger");
  await page.waitForSelector('main [data-stage="setup"]');
  st = await S(page);
  check("a mistaken start can be discarded: nothing is scored", !(st.ivLive && st.ivLive.mock) && !st.mocks.some(m => m.session === "adhoc-1776700000002"));
  await ctx.close();
});

// ------------------------------------------------------------------ a CodeSignal-style OA with real JDK 21 runs
const TASKS = ["P0001", "P0003", "P0005", "P0042"];
await flow("OA simulation", async () => {
  if (!javaAvailable()) { check("OA: JDK 21 is available for the harness runs", false, "set JAVA21"); return; }
  const data = state({ sessions: { "wk-20": { status: "partial", type: "oa", format: "codesignal", problems: TASKS, startedAt: "2027-05-22T08:00:00.000Z" } },
    oas: [{ id: "oa-old", date: "2027-04-10", format: "hackerrank", problems: [{ pid: "RS31", passed: 10, total: 20 }], minutes: 85, session: "wk-14" }] });
  const { page, ctx } = await open(browser, { data, label: "oa", time: "2027-05-22T10:00:00" });
  await go(page, "#/oa/wk-20");
  check("OA: the plan's format is fixed (CodeSignal style, 70 minutes, 4 tasks)", (await page.locator('input[name="oa-format"]').count()) === 0 && (await text(page, '[data-testid="oa-format"]')).includes("70 minutes") && (await text(page, '[data-testid="oa-task-count"]')).startsWith("4 tasks"));
  check("OA: the rules and the integrity statement come first", (await page.locator(".oa-rules li").count()) === 5 && (await text(page, ".iv-integrity")).includes("Sample integrity text"));
  check("OA: the task titles stay hidden until the start", !(await text(page, "main")).includes("Two Sum"));
  await page.click('[data-testid="oa-start"]');
  check("OA: it does not start before the honour checklist is ticked", (await visible(page, "#oa-honour-err")) && (await page.getAttribute('[data-testid="oa-page"]', "data-stage")) === "setup");
  for (const h of ["tabs", "ai", "plain", "time"]) await page.check(`#oa-ck-${h}`);
  await page.click('[data-testid="oa-start"]');
  await page.waitForSelector('main [data-stage="live"]');
  check("OA: the clock starts at 70:00", (await text(page, '[data-testid="oa-clock"]')) === "70:00");
  check("OA: a task switcher with the four tasks", (await page.locator('[role="tab"]').count()) === 4 && (await page.getAttribute('[role="tab"][data-tab="P0001"]', "aria-selected")) === "true");
  check("OA: no pause control", (await page.locator('[data-testid="oa-bar"] button', { hasText: /pause/i }).count()) === 0);
  check("OA: no hints, solution or pattern labels on a task", !(await text(page, '[data-testid="oa-task-0"]')).match(/Hint 1|Solution, one part|Hashing/));
  await page.waitForSelector('[data-testid="oa-editor-0"] textarea');
  // paste is blocked in the editor
  const paste = await page.evaluate(() => {
    const ta = document.querySelector('[data-testid="oa-editor-0"] textarea');
    const before = ta.value;
    const dt = new DataTransfer(); dt.setData("text/plain", "class Solution { /* pasted */ }");
    const ok = ta.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    const bi = ta.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertFromPaste", data: "x", bubbles: true, cancelable: true }));
    return { blocked: !ok && !bi, note: !ta.closest(".ed").querySelector(".ed-paste").hidden, same: ta.value === before };
  });
  check("OA: paste is blocked in the editor, with a visible note", paste.blocked && paste.note && paste.same, JSON.stringify(paste));
  const Cd = await C(page);
  // task 1: the reference solution → a full RESULT line
  await page.fill('[data-testid="oa-editor-0"] textarea', Cd.problems.P0001.code);
  const [d1] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="oa-download-0"]')]);
  const f1 = await saveDownload(d1, freshDir("oa-P0001"));
  const src1 = fs.readFileSync(f1, "utf8");
  check("OA: the harness is built in OA mode (hidden inputs not printed)", d1.suggestedFilename() === "P0001.java" && /SHOW_HIDDEN\s*=\s*false/.test(src1) && src1.includes("seen.containsKey") === Cd.problems.P0001.code.includes("seen.containsKey"));
  const r1 = runSource(f1);
  check("OA: JDK 21 runs task 1 and prints a full RESULT line", /^RESULT P0001 \S+ 11\/11 1{11} [0-9a-z]{7}$/.test(r1.result), r1.result || r1.out.slice(-400));
  await page.fill('[data-testid="oa-result-input-0"]', "noise before\n" + r1.out.slice(-300));
  await page.click('[data-testid="oa-result-check-0"]');
  await page.waitForSelector('[data-testid="oa-result-status-0"] .callout-ok');
  check("OA: the full line gives full credit", (await text(page, '[data-testid="oa-result-status-0"]')).includes("Full credit: 11/11"));
  // task 2: a wrong version → a partial RESULT line
  await page.click('[role="tab"][data-tab="P0003"]');
  await page.waitForSelector('[data-testid="oa-editor-1"] textarea');
  const w1 = Cd.problems.P0003.wrong.find(w => w.id === "w1");
  await page.fill('[data-testid="oa-editor-1"] textarea', w1.code);
  const [d2] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="oa-download-1"]')]);
  const r2 = runSource(await saveDownload(d2, freshDir("oa-P0003")));
  const m2 = /^RESULT P0003 \S+ (\d+)\/17 ([01]{17}) [0-9a-z]{7}$/.exec(r2.result);
  check("OA: JDK 21 runs task 2 (a buggy version) and prints a partial RESULT line", !!m2 && +m2[1] > 0 && +m2[1] < 17 && w1.fullSuite === `${m2[1]}/17`, r2.result || r2.out.slice(-400));
  const tampered = r2.result.replace(/ ([01]+) ([0-9a-z]{7})$/, (all, pat, c) => ` ${pat.slice(0, -1)}${pat.endsWith("1") ? "0" : "1"} ${c}`);
  await page.fill('[data-testid="oa-result-input-1"]', tampered);
  await page.click('[data-testid="oa-result-check-1"]');
  await page.waitForSelector('[data-testid="oa-result-status-1"] .callout-bad');
  check("OA: a tampered line is not accepted", (await text(page, '[data-testid="oa-result-status-1"]')).includes("Not accepted"));
  await page.fill('[data-testid="oa-result-input-1"]', r2.result);
  await page.click('[data-testid="oa-result-check-1"]');
  await page.waitForSelector('[data-testid="oa-result-status-1"] .callout-warn');
  check("OA: the partial line gives partial credit from its pass pattern", (await text(page, '[data-testid="oa-result-status-1"]')).includes(`Partial credit: ${m2 && m2[1]}/17`) && (await page.locator('[data-testid="oa-result-status-1"] .iv-pattern li.is-pass').count()) === +(m2 && m2[1]));
  check("OA: the tab shows the task's score", (await text(page, '[role="tab"][data-tab="P0003"] .badge')) === `${m2 && m2[1]}/17`);
  await shot(page, "flow-oa-live");
  // the clock survives a reload
  await page.clock.fastForward("10:00");
  const left0 = await text(page, '[data-testid="oa-clock"]');
  await page.reload();
  await rendered(page, "#/oa/wk-20");
  await page.waitForTimeout(1200);
  const left1 = await text(page, '[data-testid="oa-clock"]');
  const mins = s => +String(s).split(":")[0];
  check("OA: after a reload the clock carries on from the stored end time", (await page.getAttribute('[data-testid="oa-page"]', "data-stage")) === "live" && mins(left1) <= mins(left0) && mins(left1) >= 58 && mins(left1) <= 60, `${left0} → ${left1}`);
  check("OA: the open task and the results survive the reload", (await page.getAttribute('[role="tab"][data-tab="P0003"]', "aria-selected")) === "true" && (await text(page, '[role="tab"][data-tab="P0001"] .badge')) === "11/11");
  await page.waitForSelector('[data-testid="oa-editor-1"] textarea');
  check("OA: the task's code survives the reload (IndexedDB draft)", (await page.inputValue('[data-testid="oa-editor-1"] textarea')) === w1.code.replace(/\r\n?/g, "\n"));
  // the time runs out
  await page.clock.fastForward(61 * 60000);
  await page.waitForSelector('main [data-stage="results"]', { timeout: 15000 });
  await flush(page);
  const st = await S(page);
  const rec = (st.oas || []).find(o => o.session === "wk-20");
  const totals = TASKS.map(id => { const h = Cd.problems[id].harness; return h.tests.length + h.hidden.length + h.perf.length; });
  check("OA: submitted automatically when the time ran out", rec && rec.reason === "time" && rec.minutes === 70 && !(st.ivLive && st.ivLive.oa), JSON.stringify(rec && { reason: rec.reason, minutes: rec.minutes }));
  check("OA: saved to state.oas with per-task partial credit", rec && rec.problems.length === 4 && rec.problems[0].passed === 11 && rec.problems[0].total === 11 && rec.problems[1].passed === +(m2 && m2[1]) && rec.problems[1].total === 17 && rec.problems[1].pattern === (m2 && m2[2]) && rec.problems[2].passed === 0 && rec.problems[2].total === totals[2] && rec.problems[3].total === totals[3], JSON.stringify(rec && rec.problems));
  const atts = st.attempts.filter(a => a.sessionId === "wk-20" && a.mode === "oa");
  check("OA: the opened tasks are recorded as attempts with their verified results", atts.length === 2 && atts.find(a => a.problem === "P0001").outcome === "clean" && atts.find(a => a.problem === "P0001").result.source === "local" && atts.find(a => a.problem === "P0003").outcome === "failed" && atts.find(a => a.problem === "P0003").result.passed === +(m2 && m2[1]), JSON.stringify(atts.map(a => [a.problem, a.outcome, a.result])));
  check("OA: retries follow the usual rules (a failed task gets idea and code retries)", st.retries.filter(r => r.problem === "P0003").length === 4 && st.retries.filter(r => r.problem === "P0001").length === 1);
  check("OA: the plan session is finished", st.sessions["wk-20"].status === "done" && st.sessions["wk-20"].minutes >= 70, JSON.stringify(st.sessions["wk-20"]));
  const pass = 11 + +(m2 && m2[1]), all = totals.reduce((a, b) => a + b, 0);
  check("OA: the results page shows the total, the time used and how it ended", (await text(page, '[data-testid="oa-total"]')) === `${pass}/${all}` && (await text(page, '[data-testid="oa-results"]')).includes("time ran out") && (await text(page, '[data-testid="oa-results"]')).includes("70"));
  check("OA: a score per task with full, partial and not submitted", (await text(page, '[data-testid="oa-row-0"]')).includes("Full credit") && (await text(page, '[data-testid="oa-row-1"]')).includes("Partial credit") && (await text(page, '[data-testid="oa-row-2"]')).includes("Not submitted") && (await text(page, '[data-testid="oa-row-score-1"]')) === `${m2 && m2[1]}/17`);
  check("OA: compared with the earlier OA simulation", /(Up|Down) \d+ points on your last OA simulation \(50%/.test(await text(page, '[data-testid="oa-compare"]')) && (await page.locator('[data-chart="oa-scores"] svg.ch-svg').count()) === 1, `${await text(page, '[data-testid="oa-compare"]')} · charts: ${await page.locator('[data-chart="oa-scores"]').count()}`);
  check("OA: the patterns are shown after submission", (await text(page, '[data-testid="oa-row-0"]')).includes("Hashing"));
  check("OA: only tasks without full credit get a defect choice", (await page.locator('[data-testid="oa-defect-0"]').count()) === 0 && (await page.locator('[data-testid="oa-defect-1"]').count()) === 1);
  await page.selectOption('[data-testid="oa-defect-1"]', "off-by-one");
  await flush(page);
  check("OA: a missed task gets a defect category", (await S(page)).attempts.find(a => a.sessionId === "wk-20" && a.problem === "P0003").defect === "off-by-one");
  await shot(page, "flow-oa-results");
  await nav(page, "#/oa");
  check("OA index: the history lists both simulations", (await page.locator('[aria-label="OA simulations, newest first"] tbody tr').count()) === 2);
  await ctx.close();
});

// ------------------------------------------------------------------ the final OA: a judge-style package and a self-checked task
await flow("final OA", async () => {
  if (!javaAvailable()) return;
  const { page, ctx } = await open(browser, { label: "final-oa", time: "2027-07-10T10:00:00" });
  await go(page, "#/oa/m28-oa");
  check("final OA: the fixed problems and the HackerRank format", (await text(page, '[data-testid="oa-format"]')).includes("90 minutes") && (await text(page, "main")).includes("self-checked"));
  for (const h of ["tabs", "ai", "plain", "time"]) await page.check(`#oa-ck-${h}`);
  await page.click('[data-testid="oa-start"]');
  await page.waitForSelector('[data-testid="oa-editor-0"] textarea');
  const Cd = await C(page);
  await page.fill('[data-testid="oa-editor-0"] textarea', Cd.problems.CSES1068.code);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="oa-download-0"]')]);
  const zip = await saveDownload(dl, freshDir("oa-CSES1068"));
  const r = runJudge(zip);
  check("final OA: the judge package runs with bash run-tests.sh and prints the RESULT line", dl.suggestedFilename() === "CSES1068.zip" && /^RESULT CSES1068 \S+ 9\/9 1{9} [0-9a-z]{7}$/.test(r.result), r.result || r.out.slice(-500));
  await page.fill('[data-testid="oa-result-input-0"]', r.result);
  await page.click('[data-testid="oa-result-check-0"]');
  await page.waitForSelector('[data-testid="oa-result-status-0"] .callout-ok');
  await page.click('[role="tab"]:nth-child(2)');
  await page.waitForSelector('[data-testid="oa-self-1-1"]');
  await page.check('[data-testid="oa-self-1-1"]');
  check("final OA: the summary counts the self-checked task", (await text(page, '[data-testid="oa-summary"]')).startsWith("2 of 2 tasks submitted · 10 of 10 tests"), await text(page, '[data-testid="oa-summary"]'));
  await page.click('[data-testid="oa-submit"]');
  await page.click("dialog .dlg-foot .btn-primary");
  await page.waitForSelector('main [data-stage="results"]');
  await flush(page);
  const st = await S(page);
  const rec = st.oas.find(o => o.session === "m28-oa");
  check("final OA: submitted early, with the self-checked task worth one test", rec && rec.reason === "submit" && rec.problems[0].passed === 9 && rec.problems[1].self === true && rec.problems[1].passed === 1);
  check("final OA: the session step is ticked but the session is left for its pass decision", st.sessions["m28-oa"] && st.sessions["m28-oa"].steps && st.sessions["m28-oa"].steps.oa && st.sessions["m28-oa"].status !== "done", JSON.stringify(st.sessions["m28-oa"]));
  await ctx.close();
});

// ------------------------------------------------------------------ the watchdog: the time runs out on another screen
await flow("OA watchdog", async () => {
  const { page, ctx } = await open(browser, { label: "watchdog", time: "2027-05-01T10:00:00" });
  await go(page, "#/oa/adhoc-1777600000000?format=hackerrank");
  for (const h of ["tabs", "ai", "plain", "time"]) await page.check(`#oa-ck-${h}`);
  await page.click('[data-testid="oa-start"]');
  await page.waitForSelector('main [data-stage="live"]');
  await nav(page, "#/today");
  check("watchdog: a banner shows the running OA on other screens", (await text(page, '#banners [data-banner="iv-oa"]')).includes("ends at 11:30"), await text(page, '#banners [data-banner="iv-oa"]'));
  await page.clock.fastForward(91 * 60000);
  await page.clock.fastForward("00:06");
  await page.waitForSelector('#banners [data-banner="iv-oa-done"]', { timeout: 10000 });
  const st = await S(page);
  check("watchdog: the OA is submitted at the end of its time while Today is open", (st.oas || []).some(o => o.session === "adhoc-1777600000000" && o.reason === "time") && !(st.ivLive && st.ivLive.oa));
  await page.click('#banners [data-banner="iv-oa-done"] .btn-primary');
  await rendered(page, "#/oa/adhoc-1777600000000");
  check("watchdog: See the results opens the results page", (await page.getAttribute('[data-testid="oa-page"]', "data-stage")) === "results");
  await ctx.close();
});

// ------------------------------------------------------------------ company formats
await flow("companies", async () => {
  const { page, ctx } = await open(browser, { label: "companies" });
  await go(page, "#/companies");
  check("companies: dated and labelled as candidate reports", (await text(page, '[data-testid="companies-dated"]')) === "Reported by candidates, checked on 23 Dec 2026");
  check("companies: the table has every column and row", (await page.locator("main table tbody tr").count()) === 5 && (await page.$$eval("main table thead th", ths => ths.map(t => t.textContent).join("|"))) === "Company|Rounds|OA platform|Typical difficulty|Signature round|AI policy|Sources");
  await page.click('[data-testid="co-region-europe"]');
  check("companies: the region filter", (await page.locator("main table tbody tr").count()) === 2 && (await page.evaluate(() => location.hash)) === "#/companies?region=Europe" && (await page.getAttribute('[data-testid="co-region-europe"]', "aria-pressed")) === "true");
  check("companies: sources open as external links", (await page.getAttribute("main table tbody a", "target")) === "_blank");
  await go(page, "#/companies?region=India");
  check("companies: the region comes from the link", (await page.locator("main table tbody tr").count()) === 2);
  await ctx.close();
});

// ------------------------------------------------------------------ projects and the pattern handbook
await flow("projects", async () => {
  const m03 = outline.modules.find(m => m.id === "m03").sessions;
  const sessions = Object.fromEntries(m03.map(id => [id, { status: "done", minutes: 60, date: "2027-01-20" }]));
  const hashing = ["P0001", "P0049", "P0128", "P0217", "P0242", "P0383", "P0387"];
  const data = state({ sessions,
    problems: { P0001: { seen: true, status: "mastered" }, P0128: { seen: true, status: "solved" }, P0003: { seen: true, status: "solved" } },
    insights: { P0001: { trigger: "a pair that adds up to a target", technique: "complement lookup in a HashMap", invariant: "the map holds every value left of i", trap: "query before inserting" }, P0003: { trigger: "longest stretch with no repeat", technique: "variable window with a last-seen map", invariant: "the window has no repeated character", trap: "move left only forwards" } },
    attempts: [
      { id: "h1", problem: "P0001", date: "2027-02-01", minutes: 25, hint: 1, outcome: "hinted", defect: "off-by-one", mode: "practice", stages: [], result: { source: "self" } },
      { id: "h2", problem: "P0128", date: "2027-02-08", minutes: 35, hint: 2, outcome: "hinted", defect: "off-by-one", mode: "practice", stages: [], result: { source: "self" } },
      { id: "h3", problem: "P0128", date: "2027-02-10", minutes: 30, hint: 0, outcome: "failed", defect: "edge-case", mode: "practice", stages: [], result: { source: "self" } }],
    bugLessons: [{ id: "bl1", title: "My Two Sum bug", problem: "P0001", defect: "update-order", steps: [] }] });
  const { page, ctx } = await open(browser, { data, label: "projects", time: "2027-03-01T19:00:00" });
  await go(page, "#/projects");
  check("projects: one card per project", (await page.locator('[data-testid="project-card"]').count()) === 4);
  await nav(page, "#/projects/p1");
  check("project: milestone status from module completion", (await page.getAttribute('[data-ms="m03"]', "data-status")) === "ready" && (await page.getAttribute('[data-ms="m10"]', "data-status")) === "later");
  await page.check("#acc-p1-a1");
  await page.check("#acc-p1-a3");
  await page.check("#ms-p1-m03");
  await rendered(page, "#/projects/p1");
  await flush(page);
  await page.reload();
  await rendered(page, "#/projects/p1");
  check("project: the acceptance checklist persists across a reload", (await page.isChecked("#acc-p1-a1")) && (await page.isChecked("#acc-p1-a3")) && !(await page.isChecked("#acc-p1-a2")) && (await text(page, '[data-testid="acceptance-count"]')) === "2 of 4 done");
  check("project: a built milestone is ticked and labelled", (await page.isChecked("#ms-p1-m03")) && (await page.getAttribute('[data-ms="m03"]', "data-status")) === "built");
  const st = await S(page);
  check("project: saved in state.projects[id].done", st.projects.p1.done["acc:a1"] && st.projects.p1.done["acc:a3"] && st.projects.p1.done["ms:m03"]);
  check("project: resume bullets mark their placeholders", (await page.locator(".pj-ph").count()) === 3 && (await text(page, ".pj-resume li")).includes("Fill in: N, X"));
  const [rd] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="readme-download"]')]);
  check("project: the README template downloads", rd.suggestedFilename() === "README.md");
  const [zd] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="project-zip"]')]);
  const zipBytes = fs.readFileSync(await saveDownload(zd, freshDir("p1zip")));
  check("project: the starter files download as one zip", zd.suggestedFilename() === "p1.zip" && zipBytes.slice(0, 2).toString() === "PK" && zipBytes.includes("p1/src/main/java/dsa/DynamicArray.java") && zipBytes.includes("p1/README.md"));
  await page.fill('[data-testid="project-notes"]', "Start with the dynamic array.");
  await page.waitForTimeout(700);
  await nav(page, "#/notes");
  check("project: notes appear in Notes", (await text(page, "main")).includes("Start with the dynamic array."));
  // the pattern handbook
  await nav(page, "#/projects/p3");
  check("P3: the project page offers the handbook export", (await page.getAttribute('[data-testid="handbook-open"]', "href")) === "#/projects/p3/handbook");
  await page.click('[data-testid="handbook-open"]');
  await rendered(page, "#/projects/p3/handbook");
  const Cd = await C(page);
  const tier12 = Cd.outline.patterns.filter(p => p.tier === 1 || p.tier === 2).length;
  check("handbook: one entry per Tier 1–2 pattern", (await page.locator('[data-testid="handbook-entry"]').count()) === tier12, tier12);
  const hash = await text(page, '[data-pattern="hashing"]');
  check("handbook: his own insight card on the pattern", hash.includes("complement lookup in a HashMap") && hash.includes("In your own words"));
  check("handbook: two of his solved problems, mastered first", (await page.$$eval('[data-pattern="hashing"] .hb-solved li', ls => ls.map(l => l.textContent))).length === 2 && (await text(page, '[data-pattern="hashing"] .hb-solved li')).includes("Two Sum"));
  check("handbook: his most common bug on the pattern", hash.includes("Off-by-one") && hash.includes("(2 times)"), hash.slice(hash.indexOf("most common bug"), hash.indexOf("most common bug") + 80));
  const pre = await text(page, '[data-pattern="prefix-sums"]');
  check("handbook: the lesson template, invariant and cues", pre.includes("prefix[i] == nums[0]") && (await page.locator('[data-pattern="prefix-sums"] .code').count()) === 1 && pre.includes("Sum (or count"));
  await page.emulateMedia({ media: "print" });
  check("handbook: prints a page per pattern", (await page.locator(".hb-entry.print-break").count()) === tier12 - 1 && !(await visible(page, ".hb-tools")) && (await page.evaluate(() => getComputedStyle(document.querySelectorAll(".hb-entry")[1]).breakBefore)) === "page");
  await page.emulateMedia({ media: "screen" });
  const [md] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="handbook-markdown"]')]);
  const mdText = fs.readFileSync(await saveDownload(md, freshDir("handbook")), "utf8");
  check("handbook: the Markdown download", /^pattern-handbook-2027-03-01\.md$/.test(md.suggestedFilename()) && mdText.includes("## Hashing and counting (Tier 1)") && mdText.includes("Technique: complement lookup in a HashMap") && mdText.includes("```java"), md.suggestedFilename());
  await shot(page, "flow-handbook");
  await ctx.close();
});

// ------------------------------------------------------------------ the codebase round
await flow("codebase", async () => {
  const { page, ctx } = await open(browser, { label: "codebase" });
  await go(page, "#/codebase");
  check("codebase: a simulation, and the AI rules for real rounds", (await text(page, ".cb-sim")).includes("simulation") && (await text(page, ".cb-sim")).includes("disqualify"));
  check("codebase: the file viewer lists the project files", (await page.locator('[data-testid="cb-file"]').count()) === 4);
  await page.click('[data-file="labs/m28/rail-saathi/src/railsaathi/SeatMap.java"]');
  check("codebase: a file opens read-only in the viewer", (await text(page, '[data-testid="cb-viewer"]')).includes("lowestFree") && (await page.locator('[data-testid="cb-viewer"] textarea').count()) === 0 && (await page.getAttribute('[data-file="labs/m28/rail-saathi/src/railsaathi/SeatMap.java"]', "aria-current")) === "true");
  const [zd] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="cb-zip"]')]);
  const zb = fs.readFileSync(await saveDownload(zd, freshDir("codebase")));
  check("codebase: the project downloads as a zip", zd.suggestedFilename() === "rail-saathi.zip" && zb.includes("rail-saathi/src/railsaathi/SeatMap.java"));
  check("codebase: three tasks, the assistant locked before a plan", (await page.locator(".cb-task").count()) === 3 && (await visible(page, '[data-testid="cb-locked-bug"]')) && (await page.locator('[data-ask="a1"]').count()) === 0);
  await page.fill('[data-testid="cb-plan-bug"]', "Read SeatMap.");
  await page.click('[data-testid="cb-plan-save-bug"]');
  check("codebase: a too-short plan is refused", (await visible(page, '#cb-task-bug .field-error')) && (await page.locator('[data-ask="a1"]').count()) === 0);
  await page.fill('[data-testid="cb-plan-bug"]', "Run TestRunner, read SeatMap's constructor and take(), and check the seat numbers that are added.");
  await page.click('[data-testid="cb-plan-save-bug"]');
  await page.waitForSelector('[data-ask="a2"]');
  check("codebase: the plan unlocks the assistant for that task only", (await page.locator('[data-ask="a1"]').count()) === 1 && (await visible(page, '[data-testid="cb-locked-feature"]')));
  await page.click('[data-ask="a2"]');
  await page.waitForSelector('[data-thread="a2"] .cb-ai');
  check("codebase: the scripted reply is shown, the verdict is not", (await text(page, '[data-thread="a2"] .cb-ai')).includes("removes by index") && (await page.locator('[data-testid="ai-verdict-a2"]').count()) === 0);
  await page.click('[data-testid="ai-check-a2"]');
  check("codebase: a verdict needs a choice and a reason first", (await visible(page, '[data-thread="a2"] [data-judge-err]')) && (await page.locator('[data-testid="ai-verdict-a2"]').count()) === 0);
  await page.check('input[name="v-a2"][value="wrong"]');
  await page.fill('[data-testid="ai-why-a2"]', "TreeSet.remove takes the value, not an index; the loop bound is the bug.");
  await page.click('[data-testid="ai-check-a2"]');
  await page.waitForSelector('[data-testid="ai-verdict-a2"]');
  check("codebase: the verdict and the flaw after the learner's judgement", (await page.getAttribute('[data-testid="ai-verdict-a2"]', "data-correct")) === "false" && (await page.getAttribute('[data-testid="ai-verdict-a2"]', "data-ok")) === "true" && (await text(page, '[data-testid="ai-verdict-a2"]')).includes("TreeSet has no index-based remove"));
  await page.click('[data-ask="a1"]');
  await page.check('input[name="v-a1"][value="wrong"]');
  await page.fill('[data-testid="ai-why-a1"]', "I am not sure the loop is the only problem here.");
  await page.click('[data-testid="ai-check-a1"]');
  await page.waitForSelector('[data-testid="ai-verdict-a1"]');
  check("codebase: doubting a correct reply is shown as a misjudgement", (await page.getAttribute('[data-testid="ai-verdict-a1"]', "data-ok")) === "false" && (await text(page, '[data-testid="ai-verdict-a1"]')).includes("The reply was correct"));
  check("codebase: the log of what the assistant got wrong", (await text(page, '[data-testid="cb-log-summary"]')).includes("wrong in 1 of 2") && (await page.locator('[data-testid="cb-log"] .is-wrong').count()) === 1);
  await page.check("#cb-done-bug");
  await flush(page);
  await reload(page);
  const st = await S(page);
  check("codebase: plans, verdicts and done tasks persist", st.codebase && st.codebase.plans.bug && st.codebase.judged.a2.verdict === "wrong" && st.codebase.judged.a2.ok === true && st.codebase.done.bug && (await page.locator('[data-testid="ai-verdict-a2"]').count()) === 1 && (await page.isChecked("#cb-done-bug")));
  const [ld] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="cb-log-download"]')]);
  const log = fs.readFileSync(await saveDownload(ld, freshDir("cblog")), "utf8");
  check("codebase: the log downloads as Markdown", ld.suggestedFilename() === "assistant-log.md" && log.includes("The flaw: TreeSet has no index-based remove"));
  await shot(page, "flow-codebase");
  await ctx.close();
});

// ------------------------------------------------------------------ empty banks degrade gracefully
await flow("empty banks", async () => {
  const { page, ctx } = await open(browser, { file: "empty", label: "empty" });
  await go(page, "#/interview");
  check("empty: the question bank explains it is not in this build", (await text(page, "main .empty-title")) === "The question bank is not in this build yet");
  await nav(page, "#/mocks");
  check("empty: mocks still offer the six built-in formats from the brief", (await page.locator('[data-testid="mk-format-card"]').count()) === 6);
  await nav(page, "#/mock/adhoc-1777000000000");
  check("empty: a mock runs with the built-in rubric anchors", (await page.locator('input[name="mk-format"]').count()) === 6);
  await page.click('[data-testid="mk-start"]');
  await page.click('[data-testid="mk-round"]');
  await page.click('[data-testid="mk-end"]');
  await page.click("dialog .dlg-foot .btn-primary");
  await page.waitForSelector('main [data-stage="score"]');
  check("empty: the built-in rubric has written anchors", (await page.locator(".mk-dim .mk-opt").count()) === 20 && (await text(page, '[data-dim="testing"]')).includes("Chose edge cases"));
  await nav(page, "#/oa");
  check("empty: OA simulations offer the CodeSignal and HackerRank styles", (await page.locator('[data-testid="oa-format-card"]').count()) === 2);
  await nav(page, "#/oa/adhoc-1777000000001?format=codesignal");
  check("empty: an ad-hoc OA still finds four tasks early in the course", (await text(page, '[data-testid="oa-task-count"]')).startsWith("4 tasks"));
  await nav(page, "#/companies");
  check("empty: the company table is explained", (await text(page, "main .empty-title")) === "The company formats are not in this build yet");
  await nav(page, "#/projects");
  check("empty: projects still offer the generated handbook and record", (await page.locator('[data-testid="project-card"]').count()) === 2);
  await nav(page, "#/projects/handbook");
  check("empty: the handbook renders from the outline", (await page.locator('[data-testid="handbook-entry"]').count()) > 30);
  await nav(page, "#/codebase");
  check("empty: the codebase round is explained", (await text(page, "main .empty-title")) === "The Rail Saathi codebase is not in this build yet");
  await nav(page, "#/interview?view=star");
  check("empty: STAR prompts are explained", (await text(page, "main .empty-title")) === "The STAR prompts are not in this build yet");
  await ctx.close();
});

const errors = allWatchers().flatMap(w => w.errors), requests = allWatchers().flatMap(w => w.requests);
check("no console errors or warnings", errors.length === 0, errors.slice(0, 6).join(" | "));
check("no network requests", requests.length === 0, requests.slice(0, 6).join(" | "));
await browser.close();
process.exit(summary() ? 1 : 0);
