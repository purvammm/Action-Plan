// learn.e2e.mjs · browser tests for the learning layer (Learn, lessons, quizzes, review, practice,
// drills, reference, glossary, toolbox, When stuck). Run after a build:
//   node tools/build.mjs --dev && node tests/e2e/learn.e2e.mjs
// It writes two throwaway copies of the built page to .work/learn/ (tests/e2e/learn-fixture.mjs):
// "empty" (the course as built, with the banks that are still empty) and "sample" (with a sample
// module quiz of every type, a lab, drills, cheat sheets, the toolbox and When stuck). Every flow
// uses the keyboard only (Tab, Shift+Tab, Enter, Space, arrows and typing); the only programmatic
// steps are reading state to know the right answers, and dispatching beforeprint for print preview.
// Checks: state written, no console errors, no network requests. Exits 1 on any failure.
import path from "node:path";
import fs from "node:fs";
import { chromium } from "playwright";
import { buildFixture, ROOT } from "./learn-fixture.mjs";

const EMPTY = buildFixture({ sample: false });
const SAMPLE = buildFixture({ sample: true });
const OUT = path.join(ROOT, ".work/learn/out");
fs.mkdirSync(OUT, { recursive: true });
const url = f => "file://" + f;

// ------------------------------------------------------------------ helpers
const results = [];
function check(name0, ok, detail = "") {
  const name = /\d{3,4}$/.test(name0) || name0.includes("no console errors") || name0.includes("no network requests") ? name0 : `${name0} [${SIZE[0]}]`;
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail && !ok ? "  · " + String(detail).slice(0, 500) : ""}`);
  return !!ok;
}
const watchers = [];
function watch(page, label) {
  const w = { label, errors: [], requests: [] };
  page.on("console", m => { if (m.type() === "error" || m.type() === "warning") w.errors.push(`${label}: console.${m.type()}: ${m.text()}`); });
  page.on("pageerror", e => w.errors.push(`${label}: pageerror: ${e.message}`));
  page.on("request", r => { const u = r.url(); if (!/^(file|blob|data):/.test(u)) w.requests.push(u); });
  watchers.push(w);
  return w;
}
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const baseState = (over = {}) => Object.assign({ schemaVersion: 1, profile: { name: "Purvam", startDate: today(), onboarded: true }, settings: { theme: "light", motion: "reduce" } }, over);
let SIZE = [1440, 900];
async function open(browser, file, hash, { width = SIZE[0], height = SIZE[1], state, label } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  const st = JSON.stringify(state || baseState());
  await ctx.addInitScript(s => { if (!localStorage.getItem("dsa-mastery:v1")) localStorage.setItem("dsa-mastery:v1", s); }, st);
  const page = await ctx.newPage();
  watch(page, `${label || hash} ${width}`);
  await page.goto(url(file) + hash);
  await rendered(page, hash);
  return { ctx, page };
}
const rendered = (page, hash) => page.waitForFunction(h => document.querySelector("main")?.getAttribute("data-rendered") === h, hash, { timeout: 15000 });
async function nav(page, hash) { await page.evaluate(h => { location.hash = h; }, hash); await rendered(page, hash); }
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(DSA.store.data)));
const flush = page => page.evaluate(() => DSA.store.flush ? DSA.store.flush() : DSA.store.save());
/** Tab (or Shift+Tab) until the focused element matches the selector. */
async function tabTo(page, selector, { max = 450, back = false } = {}) {
  for (let i = 0; i <= max; i++) {
    if (await page.evaluate(s => !!document.activeElement && document.activeElement.matches(s), selector)) return i;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
  }
  throw new Error(`Tab${back ? " backwards" : ""} never reached ${selector}`);
}
/** Forward first, then backward. */
async function tabNear(page, selector) {
  try { return await tabTo(page, selector, { max: 40 }); } catch (e) { return tabTo(page, selector, { max: 120, back: true }); }
}
/** Changes a focused <select> with the arrow keys until its value is the one wanted. */
async function arrowSelect(page, value, max = 120) {
  for (let i = 0; i < max; i++) {
    const v = await page.evaluate(() => document.activeElement.value);
    if (v === String(value)) return true;
    await page.keyboard.press("ArrowDown");
  }
  for (let i = 0; i < max; i++) {
    const v = await page.evaluate(() => document.activeElement.value);
    if (v === String(value)) return true;
    await page.keyboard.press("ArrowUp");
  }
  throw new Error("could not select " + value);
}
async function flow(name, fn) {
  try { await fn(); } catch (e) { check(`${name}: finished without an exception`, false, e && e.stack ? e.stack.split("\n").slice(0, 4).join(" | ") : e); }
}
const visible = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); if (!el) return false; const cs = getComputedStyle(el); return cs.display !== "none" && cs.visibility !== "hidden" && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }, sel);

const browser = await chromium.launch();

async function keyboardFlows() {
// ------------------------------------------------------------------ 1. the m05-l4 lesson, keyboard only
await flow("lesson", async () => {
  const LID = "m05-l4", HASH = "#/learn/m05/m05-l4";
  const { ctx, page } = await open(browser, EMPTY, HASH, { label: "lesson" });
  check("lesson: the page renders with one h1", await page.evaluate(() => document.querySelectorAll("main h1").length === 1));
  check("lesson: B4 and A6 sections in order", await page.evaluate(() => {
    const want = ["simple", "analogy", "how", "example", "try", "cues", "idea", "correct", "cost", "template", "trace", "trace-table", "completion", "ladder", "bugs", "whatif", "contrast", "mistakes", "production", "deeper", "interview", "recall", "quick", "refs", "notes"];
    const ids = Array.from(document.querySelectorAll("main section.ln-sec")).map(s => s.id).filter(id => want.includes(id));
    return JSON.stringify(ids) === JSON.stringify(want);
  }));
  check("lesson: On this page lists the sections", await page.evaluate(() => document.querySelectorAll("#toc a").length >= 20));
  check("lesson: the worked example shows real output", await page.evaluate(() => !!document.querySelector("[data-testid=example-real]") && document.querySelector("#example .term").textContent.includes("stations 2..5: 19")));

  // Try it
  await page.keyboard.press("Tab");
  await tabTo(page, "[data-testid=try-input-0]");
  await page.keyboard.type("21");
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-testid=try-reveal-0]:not([hidden])");
  check("try 1 (predict): committed and checked as right", (await page.textContent("[data-testid=try-reveal-0]")).includes("Right"));
  await tabTo(page, 'input[name="try-1-opt"]');
  await page.keyboard.press("ArrowDown");                     // the second option is the right one
  await tabTo(page, "[data-testid=try-check-1]");
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-testid=try-reveal-1]:not([hidden])");
  check("try 2 (choose): every option's why is shown", await page.evaluate(() => document.querySelectorAll("[data-testid=try-reveal-1] .qz-why > li").length === 3));
  await tabTo(page, "[data-testid=try-input-2]");
  await page.keyboard.type("int[] diff = new int[n+1];");
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-testid=try-reveal-2]:not([hidden])");
  let st = await S(page);
  const ti = (st.lessons[LID] || {}).tryIt || {};
  check("try: three answers saved, all right", ti[0] && ti[0].ok === true && ti[1] && ti[1].ok === true && ti[2] && ti[2].ok === true, JSON.stringify(ti));

  // the prediction-first trace (one prediction deliberately wrong)
  const asks = await page.evaluate(() => { const c = DSA.course.lesson("m05-l4").content.trace; return DSA.widgets.trace(c.widget + "/" + c.engine, c.input).steps.map(s => (s.ask ? { kind: s.ask.kind, answer: s.ask.answer, options: s.ask.options || null } : null)); });
  await tabTo(page, "[data-testid=widget-answer]");
  const WRONG_AT = 3;
  for (let k = 1; k < asks.length; k++) {
    const a = asks[k];
    await page.waitForFunction(() => document.activeElement && (document.activeElement.matches("[data-testid=widget-answer]") || document.activeElement.matches(".wg-ask input[type=radio]")), null, { timeout: 5000 });
    if (a.kind === "choice") {
      const want = a.options.indexOf(a.answer);
      for (let j = 0; j < want; j++) await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
    } else {
      await page.keyboard.type(String(k === WRONG_AT ? Number(a.answer) + 5 : a.answer));
      await page.keyboard.press("Enter");
    }
    await page.waitForSelector("[data-testid=widget-feedback]");
    if (k < asks.length - 1) await page.keyboard.press("Enter");     // focus is on Next question
  }
  await page.waitForSelector("[data-testid=widget-done]");
  st = await S(page);
  const tr = (st.lessons[LID] || {}).trace || {};
  const total = asks.filter(Boolean).length;
  check("trace: the pass is recorded in lessons[lid].trace", tr.done === true && tr.right === total - 1 && tr.wrong === 1, JSON.stringify(tr));
  const wl = st.widgetLog["array/prefix-count"] || {};
  check("trace: every prediction reaches widgetLog", wl.right === total - 1 && wl.wrong === 1, JSON.stringify(wl));
  const missCards = (st.userCards || []).filter(c => c.source === LID && c.front.startsWith("Trace:"));
  check("trace: the missed prediction became a review card", missCards.length === 1 && st.cards[missCards[0].id] && /Question|What|How|By how much/.test(missCards[0].front), JSON.stringify(missCards));
  check("trace: the card names the state and the answer", missCards[0] && /State before the step/.test(missCards[0].front) && missCards[0].back.length > 3);

  // the trace table: one wrong cell first, then right, then reveal
  const rows = await page.evaluate(() => { const c = DSA.course.lesson("m05-l4").content.trace; const r = DSA.learn.traceTableRows(c, c.second.input, c.second.columns); return r.rows.map(x => c.second.columns.map(k => DSA.quiz.fmtValue(x.vars[k]))); });
  await tabTo(page, "[data-testid=trace-cell-0-0]");
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
    await page.waitForFunction(([r, c]) => document.activeElement && document.activeElement.matches(`[data-testid=trace-cell-${r}-${c}]`), [r, c]);
    await page.keyboard.type(r === 1 && c === 3 ? "99" : rows[r][c]);
    await page.keyboard.press("Tab");
  }
  await tabTo(page, "[data-testid=trace-check]");
  await page.keyboard.press("Enter");
  const cells = rows.length * rows[0].length;
  check("trace table: the check names the cells that differ", (await page.textContent("[data-testid=trace-result]")).includes(`${cells - 1} of ${cells} cells are right`));
  check("trace table: focus goes to the first wrong cell", await page.evaluate(() => document.activeElement.matches("[data-testid=trace-cell-1-3]")));
  await page.keyboard.press("Control+A");
  await page.keyboard.type(rows[1][3]);
  await tabTo(page, "[data-testid=trace-check]");
  await page.keyboard.press("Enter");
  check("trace table: the corrected table is all right", (await page.textContent("[data-testid=trace-result]")).includes(`All ${cells} cells match`));
  await tabTo(page, "[data-testid=trace-reveal]");
  await page.keyboard.press("Enter");
  check("trace table: the answers are revealed", await visible(page, "[data-testid=trace-answers]"));
  st = await S(page);
  check("trace table: saved to lessons[lid].trace.table", st.lessons[LID].trace.table && st.lessons[LID].trace.table.right === cells && st.lessons[LID].trace.table.total === cells);

  // the Parsons problem: a wrong program, then the right one
  const sol = await page.evaluate(() => DSA.course.lesson("m05-l4").content.completion.lines);
  await tabTo(page, "[data-testid=parsons-pool] [role=option][tabindex='0']");
  const firstPool = await page.evaluate(() => document.activeElement.textContent.trim());
  await page.keyboard.press("Enter");                            // adds the first line of the pool
  await tabTo(page, "[data-testid=parsons-check]");
  await page.keyboard.press("Enter");
  const fb1 = await page.textContent("[data-testid=parsons-feedback]");
  check("parsons: a wrong program names the first wrong line", firstPool !== sol[0].code ? /first wrong line is line 1/.test(fb1) : /not finished/.test(fb1), fb1);
  await tabTo(page, "[data-testid=parsons-reset]");
  await page.keyboard.press("Enter");
  for (const line of sol) {
    await tabTo(page, "[data-testid=parsons-pool] [role=option][tabindex='0']", { back: true });
    await page.keyboard.press("Home");
    const idx = await page.evaluate(code => Array.from(document.querySelectorAll("[data-testid=parsons-pool] [role=option]")).findIndex(li => li.textContent.trim() === code), line.code);
    for (let j = 0; j < idx; j++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
  }
  await tabTo(page, "[data-testid=parsons-program] [role=option][tabindex='0']");
  await page.keyboard.press("Home");
  for (const line of sol) {
    for (let j = 0; j < line.indent; j++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
  }
  const prog = await page.evaluate(() => Array.from(document.querySelectorAll("[data-testid=parsons-program] [role=option]")).map(li => li.querySelector(".sr-only").textContent + li.querySelector("code").textContent));
  check("parsons: the program is announced with line numbers and indents", prog.length === sol.length && /^Line 5, indent 1: sum \+= x;$/.test(prog[4]), JSON.stringify(prog.slice(0, 5)));
  await tabTo(page, "[data-testid=parsons-check]");
  await page.keyboard.press("Enter");
  check("parsons: the right program is accepted", (await page.textContent("[data-testid=parsons-feedback]")).includes("Correct"));
  st = await S(page);
  check("parsons: lessons[lid].completion is done with its tries", st.lessons[LID].completion && st.lessons[LID].completion.done === true && st.lessons[LID].completion.tries === 2, JSON.stringify(st.lessons[LID].completion));

  // the three quick questions
  const quick = await page.evaluate(() => DSA.course.lesson("m05-l4").content.quick);
  const answerRadio = async (qi, okIndex) => {
    await tabTo(page, `[data-testid=quick] fieldset[data-qi="${qi}"] input[type=radio]`);
    const order = await page.evaluate(q => Array.from(document.querySelectorAll(`[data-testid=quick] fieldset[data-qi="${q}"] .qz-opt`)).map(l => +l.dataset.opt), qi);
    const pos = order.indexOf(okIndex);
    if (pos === 0) await page.keyboard.press("Space"); else for (let j = 0; j < pos; j++) await page.keyboard.press("ArrowDown");
  };
  await answerRadio(0, quick[0].options.findIndex(o => o.ok));
  await tabTo(page, "[data-testid=quick] [data-testid=quiz-short-1]");
  await page.keyboard.type("Sum − K");
  await answerRadio(2, quick[2].options.findIndex(o => o.ok));
  await tabTo(page, "[data-testid=quick] [data-testid=quiz-submit]");
  await page.keyboard.press("Enter");
  check("quick questions: three of three right, with explanations", (await page.textContent("[data-testid=quick] [data-testid=quiz-score]")).includes("3 of 3 right") && await page.evaluate(() => document.querySelectorAll("[data-testid=quick] .qz-fb:not([hidden])").length === 3));
  st = await S(page);
  check("quick questions: saved to lessons[lid].quick and quizzes[lid.quick]", Object.keys(st.lessons[LID].quick || {}).length === 3 && (st.quizzes["m05-l4.quick"] || []).length === 1 && st.quizzes["m05-l4.quick"][0].score === 3);

  // notes, then Mark complete
  await tabTo(page, "#ln-notes");
  await page.keyboard.type("Query before insert; seed {0: 1}.");
  await page.waitForTimeout(800);
  await tabTo(page, "[data-testid=lesson-complete-bottom]");
  await page.keyboard.press("Enter");
  st = await S(page);
  const ids = await page.evaluate(() => DSA.sched.lessonCardIds("m05-l4"));
  check("mark complete: lessons[lid].done and doneAt", st.lessons[LID].done === true && st.lessons[LID].doneAt === today());
  check("mark complete: the recall cards joined the deck, due tomorrow", ids.length === 5 && ids.every(id => st.cards[id] && st.cards[id].box === 0 && st.cards[id].due > today()), JSON.stringify(ids.map(id => st.cards[id])));
  check("notes: saved to notes[lid]", st.notes[LID] === "Query before insert; seed {0: 1}.", st.notes[LID]);
  await flush(page);
  await page.reload();
  await rendered(page, HASH);
  check("after reload: the notes are still there", (await page.inputValue("#ln-notes")) === "Query before insert; seed {0: 1}.");
  check("after reload: the lesson is still complete", await page.evaluate(() => !!document.querySelector("[data-testid=lesson-uncomplete]")));
  check("after reload: committed Try it answers and quick questions come back", await page.evaluate(() => !document.querySelector("[data-testid=try-reveal-0]").hidden && !!document.querySelector("[data-testid=quick] [data-testid=quiz-score]")));
  await page.screenshot({ path: path.join(OUT, "e2e-lesson-done-1440.png") });
  await ctx.close();
});

// ------------------------------------------------------------------ 2. a module quiz with every question type
await flow("quiz", async () => {
  const { ctx, page } = await open(browser, SAMPLE, "#/quiz/m05", { label: "quiz" });
  const qs = await page.evaluate(() => DSA.quiz.resolve("m05").questions);
  check("quiz: six questions of five types", qs.length === 6 && new Set(qs.map(q => q.type)).size === 5);
  const radio = async (qi, okIndex) => {
    await tabNear(page, `fieldset[data-qi="${qi}"] input`);
    const order = await page.evaluate(q => Array.from(document.querySelectorAll(`fieldset[data-qi="${q}"] .qz-opt`)).map(l => +l.dataset.opt), qi);
    const pos = order.indexOf(okIndex);
    if (pos === 0) await page.keyboard.press("Space"); else for (let j = 0; j < pos; j++) await page.keyboard.press("ArrowDown");
  };
  await page.keyboard.press("Tab");
  await radio(0, qs[0].options.findIndex(o => !o.ok));           // a wrong answer on purpose
  // multi: tick the right boxes
  const multiOrder = await page.evaluate(() => Array.from(document.querySelectorAll('fieldset[data-qi="1"] .qz-opt')).map(l => +l.dataset.opt));
  for (const k of multiOrder) {
    await tabNear(page, `fieldset[data-qi="1"] .qz-opt[data-opt="${k}"] input`);
    if (qs[1].options[k].ok) await page.keyboard.press("Space");
  }
  await tabNear(page, '[data-testid="quiz-short-2"]');
  await page.keyboard.type("prefix[r+1] - prefix[l]");
  // order: move items with the Up buttons until they are in order
  for (let p = 0; p < qs[3].items.length; p++) {
    for (let guard = 0; guard < 6; guard++) {
      const pos = await page.evaluate(x => Array.from(document.querySelectorAll('fieldset[data-qi="3"] .qz-order-item')).findIndex(li => +li.dataset.item === x), p);
      if (pos <= p) break;
      await tabNear(page, `fieldset[data-qi="3"] .qz-order-item[data-item="${p}"] [data-move=up]`);
      await page.keyboard.press("Enter");
    }
  }
  check("quiz: the order question is in order after the moves", await page.evaluate(() => Array.from(document.querySelectorAll('fieldset[data-qi="3"] .qz-order-item')).map(li => li.dataset.item).join() === "0,1,2"));
  // match: each select to its right text
  const rights = await page.evaluate(() => DSA.quiz.matchRights(DSA.quiz.resolve("m05").questions[4]));
  for (let k = 0; k < qs[4].pairs.length; k++) {
    await tabNear(page, `fieldset[data-qi="4"] select[data-pair="${k}"]`);
    await arrowSelect(page, rights.indexOf(qs[4].pairs[k][1]));
  }
  await tabNear(page, '[data-testid="quiz-short-5"]');
  await page.keyboard.type("Math.abs");                           // wrong on purpose
  await tabNear(page, "[data-testid=quiz-submit]");
  await page.keyboard.press("Enter");
  check("quiz: the score counts the two misses", (await page.textContent("[data-testid=quiz-score]")).includes("4 of 6 right"));
  check("quiz: every option of the single and multi questions is explained", await page.evaluate(() => document.querySelectorAll('fieldset[data-qi="0"] .qz-why > li').length === 3 && document.querySelectorAll('fieldset[data-qi="1"] .qz-why > li').length === 3));
  let st = await S(page);
  const att = (st.quizzes.m05 || [])[0] || {};
  check("quiz: score, time and wrong answers saved to quizzes[id]", att.score === 4 && att.total === 6 && JSON.stringify(att.wrong) === "[0,5]" && att.seconds >= 1 && !att.retry, JSON.stringify(att));
  // Make a card on a wrong answer
  await tabTo(page, "[data-testid=quiz-card-0]", { back: true });
  await page.keyboard.press("Enter");
  st = await S(page);
  const qc = (st.userCards || []).filter(c => c.source === "m05");
  check("quiz: Make a card adds the question and its answer to the deck", qc.length === 1 && /merge/.test(qc[0].back) && st.cards[qc[0].id], JSON.stringify(qc));
  check("quiz: the button confirms the card", (await page.textContent("[data-testid=quiz-card-0]")).includes("Card added"));
  // Retry incorrect re-asks only the misses
  await tabTo(page, "[data-testid=quiz-retry]");
  await page.keyboard.press("Enter");
  const shown = await page.evaluate(() => Array.from(document.querySelectorAll("fieldset.qz-q")).map(f => +f.dataset.qi));
  check("quiz: Retry incorrect shows only questions 1 and 6", JSON.stringify(shown) === "[0,5]", JSON.stringify(shown));
  await radio(0, qs[0].options.findIndex(o => o.ok));
  await tabNear(page, '[data-testid="quiz-short-5"]');
  await page.keyboard.type("Math.floorMod");
  await tabNear(page, "[data-testid=quiz-submit]");
  await page.keyboard.press("Enter");
  check("quiz: the retry scores two of two", (await page.textContent("[data-testid=quiz-score]")).includes("Retry: 2 of 2 right"));
  st = await S(page);
  check("quiz: the retry is saved with retry: true", st.quizzes.m05.length === 2 && st.quizzes.m05[1].retry === true && st.quizzes.m05[1].score === 2);
  await page.screenshot({ path: path.join(OUT, "e2e-quiz-1440.png"), fullPage: true });

  // a weekly mixed quiz: modules hidden until checked
  await page.evaluate(() => DSA.store.update(d => { d.lessons["m05-l4"] = { done: true, doneAt: "2026-12-01" }; d.lessons["m06-l1"] = { done: true, doneAt: "2026-12-02" }; }));
  await nav(page, "#/quiz/weekly-2");
  const wk = await page.evaluate(() => ({ n: document.querySelectorAll("fieldset.qz-q").length, src: document.querySelectorAll("fieldset.qz-q .qz-src").length, mods: [...new Set(DSA.quiz.resolve("weekly-2").questions.map(q => q.src.module))] }));
  check("weekly quiz: ten questions from the two covered modules, labels hidden", wk.n === 10 && wk.src === 0 && wk.mods.sort().join() === "m05,m06", JSON.stringify(wk));
  await ctx.close();
});

// ------------------------------------------------------------------ 3. flashcard review: ratings move due dates
await flow("review", async () => {
  const t = today();
  const add = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const cards = { "m05-l4#0": { box: 0, due: t, reps: 0, lapses: 0, last: null }, "m05-l4#1": { box: 1, due: add(t, -1), reps: 1, lapses: 0, last: add(t, -4) }, "m05-l4#2": { box: 0, due: t, reps: 0, lapses: 0, last: null }, "m05-l4#3": { box: 2, due: t, reps: 2, lapses: 0, last: add(t, -3) }, "m05-l4#4": { box: 0, due: add(t, 5), reps: 0, lapses: 0, last: null } };
  const { ctx, page } = await open(browser, EMPTY, "#/review", { label: "review", state: baseState({ cards }) });
  check("review: four cards due, the count shown", (await page.textContent("[data-testid=review-left]")).includes("4 cards left"));
  const BOX = [1, 3, 7, 16, 35];
  const expect = (c, r) => { const b = c.box; const days = r === "again" ? 1 : r === "hard" ? Math.max(1, Math.round(BOX[b] / 2)) : r === "good" ? BOX[Math.min(4, b + 1)] : BOX[Math.min(4, b + 2)]; return { box: r === "again" ? 0 : r === "good" ? Math.min(4, b + 1) : r === "easy" ? Math.min(4, b + 2) : b, due: add(t, days), lapses: (c.lapses || 0) + (r === "again" ? 1 : 0) }; };
  const KEYS = { again: "1", hard: "2", good: "3", easy: "4" };
  const order = [];
  for (const r of ["good", "again", "easy", "hard"]) {
    const id = await page.getAttribute("[data-testid=review-card]", "data-card");
    order.push(id);
    await page.keyboard.press(KEYS[r]);                     // before flipping: nothing happens
    const same = await page.getAttribute("[data-testid=review-card]", "data-card");
    if (r === "good") check("review: rating before flipping does nothing", same === id);
    await page.keyboard.press("Space");
    await page.waitForSelector("[data-testid=review-back]:not([hidden])");
    const lbl = await page.textContent(`[data-testid=review-rate-${r}]`);
    const want = expect(cards[id], r);
    const days = Math.round((new Date(want.due) - new Date(t)) / 864e5);
    check(`review: the ${r} button shows the next interval (${days} day${days === 1 ? "" : "s"})`, lbl.includes(days === 1 ? "1 day" : `${days} days`), lbl);
    await page.keyboard.press(KEYS[r]);
    const st = await S(page);
    const c = st.cards[id];
    check(`review: ${r} on ${id} moves it to box ${want.box}, due ${want.due}`, c.box === want.box && c.due === want.due && c.lapses === want.lapses && c.last === t, JSON.stringify(c));
  }
  check("review: the most overdue card came first", order[0] === "m05-l4#1", order.join());
  check("review: the end of the review shows a summary", await page.evaluate(() => /You reviewed 4 cards/.test(document.querySelector("[data-testid=review-done]").textContent)));
  // add your own card, keyboard only
  await tabTo(page, "[data-testid=review-add-front]");
  await page.keyboard.type("What does Math.floorMod(-7, 3) return?");
  await page.keyboard.press("Tab");
  await page.keyboard.type("2");
  await tabTo(page, "[data-testid=review-add-save]");
  await page.keyboard.press("Enter");
  const st = await S(page);
  const mine = (st.userCards || []).find(c => c.front.startsWith("What does Math.floorMod"));
  check("review: your own card is saved and due tomorrow", mine && st.cards[mine.id] && st.cards[mine.id].due === add(t, 1));
  await ctx.close();
});

// ------------------------------------------------------------------ 4. the statement-to-pattern drill
await flow("drill", async () => {
  const { ctx, page } = await open(browser, SAMPLE, "#/drill/mixed", { label: "drill" });
  const n = await page.evaluate(() => DSA.drill.resolve("mixed").cards.length);
  check("drill: the mixed set has eight cards", n === 8);
  let missed = null;
  await page.keyboard.press("Tab");
  for (let i = 0; i < n; i++) {
    const id = await page.getAttribute("[data-testid=drill-card]", "data-card");
    const card = await page.evaluate(x => DSA.C.drills.patternCards.find(c => c.id === x), id);
    await tabTo(page, "#dr-pattern");
    const pick = i === 0 ? (card.pattern === "heap" ? "trie" : "heap") : card.pattern;
    if (i === 0) missed = id;
    await arrowSelect(page, pick);
    await page.keyboard.press("Tab");
    await page.keyboard.type(card.complexity.replace("O(", "O( ").toLowerCase());   // a tolerant spelling
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-testid=drill-verdict]:not([hidden])");
    if (i === 0) check("drill: the verdict shows the cue that should have triggered it", (await page.textContent("[data-testid=drill-verdict]")).includes(card.cue.slice(0, 20)));
    await tabTo(page, "[data-testid=drill-next]");
    await page.keyboard.press("Enter");
  }
  await page.waitForSelector("[data-testid=drill-summary]");
  check("drill: the summary scores seven of eight patterns and every complexity", (await page.textContent("[data-testid=drill-summary] h2")).includes(`${n - 1} of ${n} patterns right · ${n} of ${n} complexities`));
  const st = await S(page);
  const att = (st.quizzes["drill:mixed"] || [])[0] || {};
  check("drill: the set is saved with its miss", att.score === n - 1 && att.total === n && JSON.stringify(att.miss) === JSON.stringify([missed]), JSON.stringify(att));
  check("drill: the miss is logged per card", st.widgetLog["pattern-drill/" + missed] && st.widgetLog["pattern-drill/" + missed].ok === false);
  await nav(page, "#/drill/misses");
  check("drill: the missed card is in the misses set", await page.evaluate(x => document.querySelector("[data-testid=drill-card]").dataset.card === x, missed));
  // weekly set: only covered patterns
  await page.evaluate(() => DSA.store.update(d => { d.lessons["m05-l4"] = { done: true, doneAt: "2026-12-01" }; }));
  await nav(page, "#/drill/weekly-1");
  const wk = await page.evaluate(() => ({ cards: DSA.drill.resolve("weekly-1").cards.map(c => c.pattern), options: Array.from(document.querySelectorAll("#dr-pattern option")).map(o => o.value).filter(Boolean) }));
  check("drill: the weekly set uses covered patterns only, in cards and choices", wk.cards.length === 2 && wk.cards.every(p => p === "prefix-sums") && JSON.stringify(wk.options) === '["prefix-sums"]', JSON.stringify(wk));
  await ctx.close();
});

}


// ------------------------------------------------------------------ 10. the Parsons player adapts; the fill-the-blank variant
async function completionFlows() {
  await flow("parsons adaptive", async () => {
    const { ctx, page } = await open(browser, SAMPLE, "#/learn/m05/m05-l4#completion", { label: "parsons adaptive" });
    check("anchor: #/learn/<mid>/<lid>#completion focuses that section", await page.waitForFunction(() => document.activeElement && ["completion", "completion-h"].includes(document.activeElement.id), null, { timeout: 4000 }).then(() => true, () => false));
    const task = await page.evaluate(() => DSA.course.lesson("m05-l4").content.completion);
    const d0 = task.distractors[0];
    await page.keyboard.press("Tab");
    await tabTo(page, "[data-testid=parsons-pool] [role=option][tabindex='0']");
    await page.keyboard.press("Home");
    const idx = await page.evaluate(code => Array.from(document.querySelectorAll("[data-testid=parsons-pool] [role=option]")).findIndex(li => li.textContent.trim() === code), d0.code);
    for (let j = 0; j < idx; j++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    const before = await page.evaluate(() => document.querySelectorAll("[data-testid=parsons-pool] [role=option]").length);
    await tabTo(page, "[data-testid=parsons-check]");
    await page.keyboard.press("Enter");
    const fb = await page.textContent("[data-testid=parsons-feedback]");
    check("parsons: a chosen distractor is named with its why", fb.includes("first wrong line is line 1") && fb.includes(d0.why.slice(0, 30)), fb);
    check("parsons: the first wrong line is marked in the program", await page.evaluate(() => /first wrong line/.test(document.querySelector("[data-testid=parsons-program] .is-first-wrong").textContent)));
    await page.keyboard.press("Enter");                                   // a second failed try
    const after = await page.evaluate(() => ({ pool: document.querySelectorAll("[data-testid=parsons-pool] [role=option]").length, prog: document.querySelectorAll("[data-testid=parsons-program] [role=option]").length, removed: /taken away/.test(document.querySelector("[data-testid=parsons-feedback]").textContent), sol: !document.querySelector("[data-testid=parsons-solution-btn]").hidden }));
    check("parsons: after two failed tries one distractor is removed", after.removed && after.pool + after.prog === before + 1 - 1 && after.pool + after.prog === task.lines.length + task.distractors.length - 1, JSON.stringify({ before, after }));
    check("parsons: the solution can be shown after two tries", after.sol);
    await tabTo(page, "[data-testid=parsons-solution-btn]");
    await page.keyboard.press("Enter");
    check("parsons: Show the solution reveals the program and the distractors' reasons", await page.evaluate(() => !document.querySelector("[data-testid=parsons-solution]").hidden && document.querySelectorAll("[data-testid=parsons-solution] .pz-dis li").length === 3));
    const st = await S(page);
    check("parsons: the revealed solution is recorded, not as done", st.lessons["m05-l4"].completion.revealed === true && !st.lessons["m05-l4"].completion.done && st.lessons["m05-l4"].completion.tries === 2, JSON.stringify(st.lessons["m05-l4"].completion));
    await ctx.close();
  });
  await flow("blanks", async () => {
    const { ctx, page } = await open(browser, SAMPLE, "#/learn/m05/m05-l1?at=completion", { label: "blanks" });
    check("anchor: ?at=completion focuses that section", await page.waitForFunction(() => document.activeElement && ["completion", "completion-h"].includes(document.activeElement.id), null, { timeout: 4000 }).then(() => true, () => false));
    await page.keyboard.press("Tab");
    await tabTo(page, "[data-testid=blank-1]");
    await arrowSelect(page, "==");
    await page.keyboard.press("Tab");
    await page.keyboard.type("w ++");
    await page.keyboard.press("Enter");                                   // Enter in a typed blank checks
    check("blanks: the first wrong blank is named", (await page.textContent("[data-testid=blanks-feedback]")).includes("Blank 1 is the first one that is not right yet"));
    check("blanks: focus returns to the wrong blank", await page.evaluate(() => document.activeElement.matches("[data-testid=blank-1]")));
    await arrowSelect(page, "!=");
    await tabTo(page, "[data-testid=blanks-check]");
    await page.keyboard.press("Enter");
    check("blanks: right after the fix (typed blank matched tolerantly)", (await page.textContent("[data-testid=blanks-feedback]")).includes("Correct"));
    const st = await S(page);
    check("blanks: completion recorded", st.lessons["m05-l1"].completion && st.lessons["m05-l1"].completion.done === true && st.lessons["m05-l1"].completion.tries === 2);
    // the other Try it types: order, fill and the self-checked write task
    await nav(page, "#/learn/m05/m05-l1");
    await page.keyboard.press("Tab");
    await tabTo(page, "#try-0 [data-move]");
    const items = await page.evaluate(() => DSA.course.lesson("m05-l1").content.tryIt[0].items.length);
    for (let p = 0; p < items; p++) for (let guard = 0; guard < 6; guard++) {
      const pos = await page.evaluate(x => Array.from(document.querySelectorAll("#try-0 .qz-order-item")).findIndex(li => +li.dataset.item === x), p);
      if (pos <= p) break;
      await tabNear(page, `#try-0 .qz-order-item[data-item="${p}"] [data-move=up]`);
      await page.keyboard.press("Enter");
    }
    await tabTo(page, "[data-testid=try-check-0]");
    await page.keyboard.press("Enter");
    check("try (order): the right order is accepted", (await page.textContent("[data-testid=try-reveal-0]")).includes("Right"));
    await tabTo(page, "[data-testid=try-input-1]");
    await page.keyboard.type("!=");
    await page.keyboard.press("Enter");
    check("try (fill): the blank is checked as code and the completed code shown", (await page.textContent("[data-testid=try-reveal-1]")).includes("Right") && await page.evaluate(() => /x != 0/.test(document.querySelector("[data-testid=try-reveal-1] .code").textContent)));
    await tabTo(page, "[data-testid=try-input-2]");
    await page.keyboard.type("How many values are kept.");
    await tabTo(page, "[data-testid=try-check-2]");
    await page.keyboard.press("Enter");
    check("try (write): the model answer is shown and labelled Self-checked", (await page.textContent("[data-testid=try-reveal-2]")).includes("Self-checked"));
    await tabTo(page, "[data-testid=try-self-2-yes]");
    await page.keyboard.press("Space");
    const st2 = await S(page);
    const w = st2.lessons["m05-l1"].tryIt[2];
    check("try (write): the self-check is saved", w && w.self === "yes" && w.ok === true && w.a === "How many values are kept.", JSON.stringify(w));
    await ctx.close();
  });
  await flow("anchors", async () => {
    const { ctx, page } = await open(browser, SAMPLE, "#/learn/m05?at=lab", { label: "anchors" });
    check("anchor: the module page's ?at=lab focuses the lab", await page.waitForFunction(() => document.activeElement && ["lab", "lab-h"].includes(document.activeElement.id), null, { timeout: 4000 }).then(() => true, () => false));
    await nav(page, "#/learn/m05/m05-l4#trace");
    check("anchor: #trace focuses the trace", await page.waitForFunction(() => document.activeElement && ["trace", "trace-h"].includes(document.activeElement.id), null, { timeout: 4000 }).then(() => true, () => false));
    await ctx.close();
  });
}

for (const sz of [[1440, 900], [390, 844]]) {
  SIZE = sz;
  await keyboardFlows();
  await completionFlows();
}
SIZE = [1440, 900];

// ------------------------------------------------------------------ 5. reference, glossary, toolbox, When stuck: empty and sample data
await flow("reference empty", async () => {
  const { ctx, page } = await open(browser, EMPTY, "#/reference", { label: "reference empty" });
  check("reference (empty): empty states for the cheat sheets", (await page.textContent("main")).includes("No cheat sheets in this build yet"));
  check("reference (empty): the m05-l4 template page is listed", await page.evaluate(() => !!document.querySelector('a[href="#/reference/m05-l4"]')));
  await nav(page, "#/reference/m05-l4");
  check("reference: the template page shows the template code", (await page.textContent("[data-testid=sheet]")).includes("class PrefixSumTemplates"));
  await nav(page, "#/reference/m05");
  check("reference (empty): a module cheat sheet that is not written says so", (await page.textContent("main h1")).includes("Not written yet"));
  await nav(page, "#/glossary");
  const g = await page.evaluate(() => ({ n: document.querySelectorAll("[data-testid=glossary-term]").length, count: document.querySelector("[data-testid=glossary-count]").textContent, letters: document.querySelectorAll("[data-testid=glossary-letters] a").length }));
  check("glossary: all 197 terms with a letters index", g.n === 197 && g.count === "197 terms" && g.letters >= 15, JSON.stringify(g));
  await tabTo(page, "[data-testid=glossary-search]");
  await page.keyboard.type("invariant");
  await page.waitForFunction(() => /of 197 terms/.test(document.querySelector("[data-testid=glossary-count]").textContent));
  const shown = await page.evaluate(() => document.querySelectorAll(".gl-item:not([hidden])").length);
  check("glossary: search filters the list", shown > 0 && shown < 197, String(shown));
  await nav(page, "#/glossary/loop-invariant");
  check("glossary: a term page with its see-also links and module", (await page.textContent("main h1")) === "Loop invariant" && await page.evaluate(() => !!document.querySelector(".gl-see a[href^='#/glossary/']") && !!document.querySelector(".gl-mod a[href^='#/learn/']")));
  await nav(page, "#/toolbox");
  check("toolbox (empty): the harness commands are listed", (await page.textContent("main")).includes("java --source 21 P0560.java") && await page.evaluate(() => document.querySelectorAll(".tb-cmd [data-copy]").length >= 5));
  await nav(page, "#/stuck");
  check("stuck (empty): the method from the course data", await page.evaluate(() => !!document.querySelector("#st-six") && !!document.querySelector("#st-ladder") && !!document.querySelector("#st-defects")));
  await ctx.close();
});
await flow("reference sample", async () => {
  const { ctx, page } = await open(browser, SAMPLE, "#/reference", { label: "reference sample" });
  check("reference (sample): the cheat sheets are listed", await page.evaluate(() => !!document.querySelector('a[href="#/reference/constraints"]') && !!document.querySelector('a[href="#/reference/edge-cases"]') && !!document.querySelector('a[href="#/reference/m05"]')));
  await nav(page, "#/reference/constraints");
  check("reference (sample): a cheat sheet renders as a printable page", await page.evaluate(() => !!document.querySelector("[data-testid=sheet] table") && !!document.querySelector("[data-testid=print-sheet]")));
  await nav(page, "#/reference/m05");
  check("reference (sample): the module cheat sheet renders", await page.evaluate(() => /Difference array/.test(document.querySelector("[data-testid=sheet]").textContent)));
  const hits = await page.evaluate(() => DSA.search.query("edge-case checklist").map(r => r.href));
  check("search: reference cheat sheets resolve to #/reference/<id>", hits.includes("#/reference/edge-cases"), JSON.stringify(hits));
  await nav(page, "#/toolbox");
  check("toolbox (sample): sections and commands", await page.evaluate(() => !!document.querySelector("#tb-collections table") && !!document.querySelector("#tb-pitfalls") && /Running harnesses/.test(document.querySelector("#tb-cmd-0").textContent)));
  await nav(page, "#/stuck");
  check("stuck (sample): the sections and the research with sources", await page.evaluate(() => !!document.querySelector("#st-rules") && document.querySelectorAll("[data-testid=stuck-research] li").length === 2 && !!document.querySelector('[data-testid=stuck-research] a[href^="https://doi.org/"]')));
  await ctx.close();
});

// ------------------------------------------------------------------ 6. revision mode, 7. print preview
await flow("revision", async () => {
  const { ctx, page } = await open(browser, SAMPLE, "#/learn/m05/m05-l4", { label: "revision" });
  await tabTo(page, '#topbar [data-action="revision"]');
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.body.classList.contains("revision"));
  const vis = await page.evaluate(() => Object.fromEntries(["simple", "how", "example", "try", "trace", "completion", "ladder", "production", "deeper", "refs", "notes", "cues", "bugs", "mistakes", "interview", "recall", "cheatsheet"].map(id => { const el = document.getElementById(id); return [id, !!el && getComputedStyle(el).display !== "none"]; })));
  check("revision: long parts are hidden", ["simple", "how", "example", "try", "trace", "completion", "ladder", "production", "deeper", "refs", "notes"].every(k => !vis[k]), JSON.stringify(vis));
  check("revision: the interview answer, traps, key tables, recall and cheat sheet stay", ["cues", "bugs", "mistakes", "interview", "recall", "cheatsheet"].every(k => vis[k]), JSON.stringify(vis));
  check("revision: On this page follows the mode", await page.evaluate(() => Array.from(document.querySelectorAll("#toc a")).map(a => a.dataset.toc).join() === "cues,bugs,mistakes,interview,recall,cheatsheet"));
  await page.screenshot({ path: path.join(OUT, "e2e-revision-1440.png"), fullPage: true });
  await page.keyboard.press("Enter");                                   // the ⚡ button still has focus
  await page.waitForFunction(() => !document.body.classList.contains("revision"));
  // print preview: everything expanded, the widget as its snapshot table
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await page.emulateMedia({ media: "print" });
  const pr = await page.evaluate(() => ({
    snap: document.querySelectorAll(".wg-print-table tbody tr").length,
    snapVisible: getComputedStyle(document.querySelector(".wg-print")).display !== "none",
    live: getComputedStyle(document.querySelector(".wg-live")).display,
    closed: document.querySelectorAll("main details:not([open])").length,
    forms: getComputedStyle(document.querySelector(".ln-try-form")).display,
    answers: Array.from(document.querySelectorAll(".ln-reveal-print")).filter(e => getComputedStyle(e).display !== "none").length,
    nav: getComputedStyle(document.querySelector("#sidebar")).display
  }));
  check("print: the visualiser prints as its snapshot table", pr.snapVisible && pr.snap >= 10 && pr.live === "none", JSON.stringify(pr));
  check("print: every collapsed section is expanded", pr.closed === 0, JSON.stringify(pr));
  check("print: controls are hidden and the answers are printed", pr.forms === "none" && pr.answers === 3 && pr.nav === "none", JSON.stringify(pr));
  await page.pdf({ path: path.join(OUT, "e2e-lesson-print.pdf") }).catch(() => {});
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await ctx.close();
});

// ------------------------------------------------------------------ 8. Learn, the module page and its lab
await flow("learn", async () => {
  const { ctx, page } = await open(browser, SAMPLE, "#/learn", { label: "learn" });
  const L = await page.evaluate(() => ({ phases: document.querySelectorAll(".ln-phase").length, mods: document.querySelectorAll("[data-testid^=learn-module-]").length, place: document.querySelectorAll("[data-testid=learn-placement] a[href^='#/session/pl-']").length, next: !!document.querySelector("[data-testid=learn-next] a") }));
  check("learn: seven phases, 28 modules, the next lesson and the M1–M9 placement offer", L.phases === 7 && L.mods === 28 && L.place === 9 && L.next, JSON.stringify(L));
  await nav(page, "#/learn/m05");
  const M = await page.evaluate(() => ({ obj: document.querySelectorAll(".ln-objectives li").length, lessons: document.querySelectorAll("[data-testid=module-lessons] li").length, lab: Array.from(document.querySelectorAll("#lab h3")).map(h => h.textContent.trim()), fixes: document.querySelectorAll(".ln-lab-fix").length, quiz: !!document.querySelector("[data-testid=module-quiz-link]"), cheat: !!document.querySelector("[data-testid=module-cheatsheet] table") }));
  check("module: objectives, lessons, quiz and cheat sheet", M.obj === 4 && M.lessons === 5 && M.quiz && M.cheat, JSON.stringify(M));
  check("module: the lab in the B5 anatomy", JSON.stringify(M.lab) === JSON.stringify(["Goal", "Setup", "Steps", "Expected output", "Check that it worked", "If something goes wrong", "Clean up", "Reflect"]) && M.fixes === 3, JSON.stringify(M.lab));
  await tabTo(page, "[data-testid=lab-download-harness]");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
  const p = await dl.path();
  const text = fs.readFileSync(p, "utf8");
  check("module: the lab downloads the problem's harness (built like the problem page's)", dl.suggestedFilename() === "P0128.java" && /RESULT/.test(text) && /class Solution/.test(text), dl.suggestedFilename());
  await ctx.close();
});

// ------------------------------------------------------------------ 9. practice: find the bug and a tracing drill
await flow("practice", async () => {
  const { ctx, page } = await open(browser, SAMPLE, "#/practice", { label: "practice" });
  check("practice: the hub groups the drills by defect category", await page.evaluate(() => document.querySelectorAll("[data-testid=hub-defects] li").length === 18 && !!document.querySelector('a[href="#/practice/defect/off-by-one"]')));
  await nav(page, "#/practice/bug/P0560-w1");
  const lines = await page.evaluate(() => { const p = DSA.C.problems.P0560, w = p.wrong.find(x => x.id === "w1"); return Array.from(DSA.learn.bugLines(p.code, w.code)); });
  await tabTo(page, "[data-testid=bug-line]");
  await arrowSelect(page, String(lines[0]));
  await page.keyboard.press("Tab");
  await page.keyboard.type("It records the sum before looking up sum - k, so k = 0 counts an empty subarray.");
  await tabTo(page, "[data-testid=bug-check]");
  await page.keyboard.press("Enter");
  check("find the bug: the right line is accepted and the changed lines shown", (await page.textContent("[data-testid=bug-reveal]")).includes("Right line") && await page.evaluate(() => !!document.querySelector("[data-testid=bug-reveal] .ln-diff .ln-add")));
  check("find the bug: verified by running both versions", (await page.textContent("[data-testid=bug-reveal]")).includes("Verified by running both versions"));
  let st = await S(page);
  check("find the bug: logged in widgetLog", st.widgetLog["find-bug/P0560-w1"] && st.widgetLog["find-bug/P0560-w1"].ok === true);
  await nav(page, "#/practice/trace/tr-off-by-one-sample");
  await tabTo(page, "[data-testid=trace-drill-answer]");
  await page.keyboard.type("210");
  await tabTo(page, "[data-testid=trace-drill-check]");
  await page.keyboard.press("Enter");
  const rev = await page.textContent("[data-testid=trace-drill-reveal]");
  check("tracing drill: checked against the real output", rev.includes("Right") && rev.includes("Output from a real run (Java 21)"));
  await nav(page, "#/practice/trace/tr-modulo-sample");
  await tabTo(page, "[data-testid=trace-drill-answer]");
  await page.keyboard.type("1");
  await page.keyboard.press("Enter");
  await page.keyboard.type("2");
  await tabTo(page, "[data-testid=trace-drill-check]");
  await page.keyboard.press("Enter");
  const rev2 = await page.textContent("[data-testid=trace-drill-reveal]");
  check("tracing drill: a wrong prediction, and an unrecorded output is labelled illustrative", rev2.includes("Not quite") && rev2.includes("Illustrative (not run)"));
  await ctx.close();
});

// ------------------------------------------------------------------ the phone layout of the lesson
await flow("phone", async () => {
  const { ctx, page } = await open(browser, SAMPLE, "#/learn/m05/m05-l4", { width: 390, height: 844, label: "phone" });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("phone: the lesson does not scroll sideways at 390 px", over <= 0, String(over));
  await page.screenshot({ path: path.join(OUT, "e2e-lesson-390.png") });
  await ctx.close();
});

// ------------------------------------------------------------------ summary
for (const w of watchers) {
  check(`${w.label}: no console errors`, w.errors.length === 0, w.errors.join("\n"));
  check(`${w.label}: no network requests`, w.requests.length === 0, w.requests.join(" "));
}
await browser.close();
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`);
if (failed.length) { console.log("Failed:"); for (const f of failed) console.log(" -", f.name, f.detail ? "· " + String(f.detail).slice(0, 300) : ""); }
process.exit(failed.length ? 1 : 0);
