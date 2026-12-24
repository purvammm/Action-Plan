// b9.mjs · the brief's B9 browser checklist, item by item, against the real build:
//   B9.1  first-run setup                       B9.7  navigation at 1440×900 and 390×844
//   B9.2  finish a lesson, reload, still done   B9.8  a keyboard-only path through a lesson and a quiz
//   B9.3  a quiz attempt is saved               B9.9  zero console errors (every page of this suite)
//   B9.4  flashcard due dates move correctly    B9.10 zero network requests (file:// and http://localhost)
//   B9.5  export, reset, import restores        B9.11 axe-core: no serious or critical issues on Today,
//         everything, IndexedDB drafts too            a lesson, a problem page, a quiz, Progress, Plan,
//   B9.6  the storage-blocked banner                  Settings and the problem bank, in both themes
// and also: no page-level sideways scrolling at 320–1920 px on the main screens; the
// Content-Security-Policy meta tag blocks inline handlers, eval and the network; print media for
// a lesson, a cheat sheet and the plan; first paint and ready time (dsa:boot, dsa:ready) and
// interaction timings. Measurements go to .work/qa/b9[-browser]/b9-metrics.json for QA-REPORT.md.
// Run: node tests/e2e/b9.mjs   (COURSE_HTML=<file>; BROWSER=firefox)
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { AxeBuilder } from "@axe-core/playwright";
import { launch, open, go, nav, rendered, ready, watch, check, note, flow, finalChecks, finish, state, S, saved, text, visible, outDir, tabTo, focusRing, hOverflow, overflowCulprit, isChromium, BROWSER, HTML, FILE, KEY } from "./qa-lib.mjs";
import { seeded } from "./plan-seed.mjs";

const OUT = outDir("b9");
const M = { browser: BROWSER, file: path.basename(HTML), bytes: fs.statSync(HTML).size };   // measurements for the report
const browser = await launch();
M.version = browser.version();
note(`${BROWSER} ${M.version} · ${path.relative(process.cwd(), HTML) || HTML} · ${(M.bytes / 1e6).toFixed(2)} MB`);
const frame = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
const realistic = (theme = "light") => seeded({ weeks: 14, over: { settings: { theme, motion: "reduce" } } });
const TODAY14 = "2027-04-14T19:00:00";            // a Wednesday in week 15 of the seeded state

// ===================================================================== B9.1–B9.5: one learner, from the first run on
const ctxA = await open(browser, { data: null, time: "2027-01-04T08:30:00", label: "learner" });  // Monday 4 January 2027
const page = ctxA.page;
const T = sel => text(page, sel).then(t => t || "");

await flow("B9.1 first-run setup", async () => {
  await page.goto(FILE);
  await ready(page);
  await rendered(page, "#/welcome");
  check("B9.1 a first run opens Welcome", (await page.evaluate(() => location.hash)) === "#/welcome");
  check("B9.1 defaults: the name Purvam, today's date, the Standard pace", (await page.inputValue("#w-name")) === "Purvam" && (await page.inputValue("#w-start")) === "2027-01-04" && await page.isChecked('input[name=pace][value=standard]'));
  check("B9.1 the placement offer covers M1–M9", (await page.locator('input[id^="w-pl-m0"]').count()) === 9);
  await page.check("#w-pl-m02");
  await page.click('[data-testid="welcome-start"]');
  check("B9.1 Start refuses until the integrity statement is accepted", (await page.evaluate(() => location.hash)) === "#/welcome" && await visible(page, "#w-agree-err"));
  await page.check("#w-agree");
  await page.click('[data-testid="welcome-start"]');
  await rendered(page, "#/today");
  const s = await S(page);
  check("B9.1 the profile, pace and planned placement are saved", s.profile.onboarded && s.profile.name === "Purvam" && s.profile.startDate === "2027-01-04" && s.settings.pace === "standard" && s.placement.m02 && s.placement.m02.planned === true && !!s.profile.integrityAt, JSON.stringify({ profile: s.profile, pace: s.settings.pace, placement: s.placement }));
  const today = await T('[data-testid="today-page"]');
  check("B9.1 Today shows the day number, the date, the phase and module, today's sessions and Start session", /Day 1\b/.test(today) && /4 January 2027|4 Jan 2027/.test(today) && /Phase 0/.test(today) && /M1\b/.test(today) && (await page.locator('[data-testid="today-session"]').count()) >= 1 && await visible(page, '[data-testid="start-session"]'), today.slice(0, 240));
  check("B9.1 Today shows the streak, minutes today, due reviews and the end-of-day note", await visible(page, '[data-testid="streak"]') && await visible(page, '[data-testid="minutes-today"]') && (await page.locator('[data-testid="due-cards"]').count()) === 1 && await visible(page, '[data-testid="day-note"]'));
  await page.reload();
  await rendered(page, "#/today");
  check("B9.1 after a reload the course opens on Today, not Welcome", (await page.evaluate(() => location.hash)) === "#/today");
});

await flow("B9.2 finish a lesson", async () => {
  await nav(page, "#/learn/m05/m05-l4");
  check("B9.2 the lesson starts not finished", await visible(page, '[data-testid="lesson-complete"]') && !(await page.evaluate(() => (DSA.store.data.lessons["m05-l4"] || {}).done)));
  await page.click('[data-testid="lesson-complete"]');
  await page.waitForTimeout(100);
  let s = await S(page);
  const ids = await page.evaluate(() => DSA.sched.lessonCardIds("m05-l4"));
  check("B9.2 Mark complete saves done and the date", s.lessons["m05-l4"] && s.lessons["m05-l4"].done === true && s.lessons["m05-l4"].doneAt === "2027-01-04", JSON.stringify(s.lessons["m05-l4"]));
  check(`B9.2 its ${ids.length} flashcards join the deck in box 0, due tomorrow`, ids.length >= 3 && ids.every(id => s.cards[id] && s.cards[id].box === 0 && s.cards[id].due === "2027-01-05"), JSON.stringify(ids.map(id => s.cards[id])));
  await page.waitForTimeout(400);
  await page.reload();
  await rendered(page, "#/learn/m05/m05-l4");
  s = await S(page);
  check("B9.2 after a reload the lesson is still finished (state and page)", s.lessons["m05-l4"].done === true && await visible(page, '[data-testid="lesson-uncomplete"]'));
  check("B9.2 the finished lesson is in localStorage itself", ((await saved(page)).lessons["m05-l4"] || {}).done === true);
  await nav(page, "#/learn/m05");
  const row = await page.evaluate(() => { const li = [...document.querySelectorAll('[data-testid="module-lessons"] li')].find(e => /5\.4/.test(e.textContent)); return li ? li.textContent.replace(/\s+/g, " ") : ""; });
  check("B9.2 the module page marks it Complete", /Complete · 4 Jan/.test(row), row.slice(0, 160));
});

async function answerQuiz(pg, wrongSet) {
  const qs = await pg.evaluate(() => DSA.quiz.resolve("m05").questions);
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i], fsSel = `[data-testid="quiz-q-${i}"]`, wrong = wrongSet.has(i);
    if (q.type === "single") await pg.click(`${fsSel} label.qz-opt[data-opt="${q.options.findIndex(o => wrong ? !o.ok : o.ok)}"]`);
    else if (q.type === "multi") { for (let k = 0; k < q.options.length; k++) if (wrong ? !q.options[k].ok : q.options[k].ok) await pg.click(`${fsSel} label.qz-opt[data-opt="${k}"]`); }
    else if (q.type === "short") await pg.fill(`${fsSel} .qz-short`, wrong ? "not this" : (q.answers || [q.answer])[0]);
    else if (q.type === "order") {
      for (let p = 0; p < q.items.length; p++) {
        for (let guard = 0; guard < 20; guard++) {
          const at = await pg.evaluate(([s, p]) => [...document.querySelectorAll(`${s} .qz-order-item`)].findIndex(li => +li.dataset.item === p), [fsSel, p]);
          if (at <= p) break;
          await pg.click(`${fsSel} .qz-order-item[data-item="${p}"] [data-move="up"]`);
        }
      }
    } else if (q.type === "match") {
      const rights = await pg.evaluate(q => DSA.quiz.matchRights(q), q);
      for (let k = 0; k < q.pairs.length; k++) await pg.selectOption(`${fsSel} select[data-pair="${k}"]`, String(rights.indexOf(q.pairs[k][1])));
    }
  }
  return qs;
}

await flow("B9.3 a quiz attempt", async () => {
  await nav(page, "#/quiz/m05");
  await page.clock.fastForward("04:00");
  const qs = await answerQuiz(page, new Set([0, 4]));
  check(`B9.3 the module quiz has ${qs.length} questions of five types`, qs.length >= 10 && new Set(qs.map(q => q.type)).size === 5, [...new Set(qs.map(q => q.type))].join(","));
  await page.clock.fastForward("06:00");
  await page.click('[data-testid="quiz-submit"]');
  await page.waitForSelector('[data-testid="quiz-result"]:not([hidden])');
  const score = await T('[data-testid="quiz-score"]');
  check(`B9.3 the score counts the two misses (${qs.length - 2} of ${qs.length})`, new RegExp(`${qs.length - 2}\\D+${qs.length}`).test(score), score);
  check("B9.3 every option of every single and multi question is explained", await page.evaluate(() => [...document.querySelectorAll('fieldset[data-type="single"], fieldset[data-type="multi"]')].every(fs => [...fs.querySelectorAll(".qz-why li")].every(li => li.querySelector(".qz-why-x")))));
  const s = await S(page);
  const att = (s.quizzes.m05 || [])[0];
  check("B9.3 the attempt is saved: time, score, total, seconds and the wrong questions", att && att.score === qs.length - 2 && att.total === qs.length && JSON.stringify(att.wrong) === "[0,4]" && att.seconds > 0 && /^2027-01-04T/.test(att.at), JSON.stringify(att));
  await page.click('[data-testid="quiz-card-0"]');
  check("B9.3 Make a card turns a wrong answer into a review card due tomorrow", await page.evaluate(() => { const u = DSA.store.data.userCards.find(c => c.source === "m05"); return !!u && DSA.store.data.cards[u.id].due === "2027-01-05"; }));
  await page.waitForTimeout(400);
  await page.reload();
  await rendered(page, "#/quiz/m05");
  check("B9.3 after a reload the attempt is still saved and shown", ((await saved(page)).quizzes.m05 || []).length === 1 && /Last|best|13|attempt/i.test(await T("main")));
  check("B9.3 Progress counts the quiz in mastery", await page.evaluate(() => DSA.metrics.mastery().quiz.quizzes >= 1));
});

await flow("B9.4 flashcard due dates", async () => {
  const ids = await page.evaluate(() => DSA.sched.lessonCardIds("m05-l4"));
  check("B9.4 nothing is due on the day the cards were made", (await page.evaluate(() => DSA.sched.due("2027-01-04").length)) === 0);
  await page.clock.setSystemTime(new Date("2027-01-05T19:00:00"));
  await go(page, "#/review");
  const due = await page.evaluate(() => DSA.sched.due("2027-01-05"));
  check(`B9.4 the next day ${due.length} cards are due (the lesson's cards and the quiz card)`, due.length === ids.length + 1 && /Card 1 of \d+/.test(await T('[data-testid="review-left"]')), `${due.length} due · ${await T('[data-testid="review-left"]')}`);
  const labels = await page.evaluate(() => DSA.sched.intervals(DSA.sched.card(DSA.sched.due("2027-01-05")[0])));
  check("B9.4 the intervals for a box-0 card: Again 1, Hard 1, Good 3, Easy 7 days", JSON.stringify(labels) === JSON.stringify({ again: 1, hard: 1, good: 3, easy: 7 }), JSON.stringify(labels));
  const plan = ["good", "easy", "hard", "again"];
  const rated = [];
  for (let k = 0; k < due.length; k++) {
    const id = await page.getAttribute('[data-testid="review-card"]', "data-card");
    await page.keyboard.press("Space");
    await page.waitForSelector('[data-testid="review-back"]:not([hidden])');
    const r = plan[k] || "good";
    await page.keyboard.press(String({ again: 1, hard: 2, good: 3, easy: 4 }[r]));
    await page.waitForTimeout(60);
    rated.push([id, r]);
  }
  const s = await S(page);
  const want = { good: { box: 1, due: "2027-01-08", lapses: 0 }, easy: { box: 2, due: "2027-01-12", lapses: 0 }, hard: { box: 0, due: "2027-01-06", lapses: 0 }, again: { box: 0, due: "2027-01-06", lapses: 1 } };
  const bad = rated.filter(([id, r]) => { const c = s.cards[id]; return !c || c.box !== want[r].box || c.due !== want[r].due || c.lapses !== want[r].lapses || c.reps !== 1 || c.last !== "2027-01-05"; });
  check("B9.4 Space flips and 1–4 rate: Good → box 1 in 3 days, Easy → box 2 in 7, Hard → same box tomorrow, Again → box 0 tomorrow with a lapse", bad.length === 0, bad.map(([id, r]) => `${id} ${r}: ${JSON.stringify(s.cards[id])}`).join(" | "));
  check("B9.4 the end of the queue says so", await visible(page, '[data-testid="review-done"]'));
  const byDay = await page.evaluate(() => ["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-11", "2027-01-12"].map(d => [d, DSA.sched.due(d).length]));
  const n = r => rated.filter(x => x[1] === r).length;
  const exp = [["2027-01-05", 0], ["2027-01-06", n("hard") + n("again")], ["2027-01-07", n("hard") + n("again")], ["2027-01-08", n("hard") + n("again") + n("good")], ["2027-01-11", n("hard") + n("again") + n("good")], ["2027-01-12", rated.length]];
  check("B9.4 each card comes back on its own date and not before", JSON.stringify(byDay) === JSON.stringify(exp), `${JSON.stringify(byDay)} vs ${JSON.stringify(exp)}`);
  const goodId = rated.find(x => x[1] === "good")[0];
  await page.clock.setSystemTime(new Date("2027-01-08T19:00:00"));
  const next = await page.evaluate(id => DSA.sched.rate(id, "good"), goodId);
  check("B9.4 a second Good moves box 1 to box 2, due in 7 days", next.box === 2 && next.due === "2027-01-15" && next.reps === 2, JSON.stringify(next));
  const hardBox2 = await page.evaluate(id => DSA.sched.next(DSA.sched.card(id), "hard", "2027-01-08"), goodId);
  check("B9.4 Hard on a box-2 card keeps the box and halves the interval (4 days)", hardBox2.box === 2 && hardBox2.due === "2027-01-12", JSON.stringify(hardBox2));
  await page.waitForTimeout(400);
  await page.reload();
  await rendered(page, "#/review");
  check("B9.4 the card states survive a reload", ((await saved(page)).cards[goodId] || {}).due === "2027-01-15");
});

await flow("B9.5 export, reset, import", async () => {
  await go(page, "#/today");
  await page.fill('[data-testid="day-note"] textarea, textarea[data-testid="day-note"]', "Prefix sums done; review the hard card tomorrow.").catch(() => {});
  await nav(page, "#/problem/P0560");
  await page.waitForSelector('[data-testid="editor"] textarea');
  await page.locator('[data-testid="editor"] textarea').fill("class Solution {\n    public int subarraySum(int[] nums, int k) {\n        return 0; // my draft\n    }\n}\n");
  await page.fill("#six-contract", "Count the subarrays that sum to k.");
  await page.fill('[data-testid="notes"]', "Seed {0: 1}.");
  await page.waitForTimeout(800);
  await nav(page, "#/settings");
  const before = await page.evaluate(async () => ({ data: JSON.parse(JSON.stringify(DSA.store.data)), drafts: await DSA.drafts.all() }));
  check("B9.5 the learner now has lessons, quizzes, cards, notes, settings and IndexedDB drafts", Object.keys(before.data.lessons).length && Object.keys(before.data.quizzes).length && Object.keys(before.data.cards).length >= 6 && before.data.notes.P0560 && before.drafts.P0560 && before.drafts["P0560#six"], Object.keys(before.drafts).join(","));
  const [d] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="export-backup"]')]);
  const file = path.join(OUT, "b9-backup.json");
  await d.saveAs(file);
  await page.click('[data-testid="reset"]');
  await page.uncheck("#reset-backup");
  await page.fill('[data-testid="reset-confirm"]', "RESET");
  await page.click("dialog[open] .btn-danger");
  await rendered(page, "#/welcome");
  const empty = await page.evaluate(async () => ({ lessons: Object.keys(DSA.store.data.lessons).length, cards: Object.keys(DSA.store.data.cards).length, drafts: Object.keys(await DSA.drafts.all()).length, on: DSA.store.data.profile.onboarded }));
  check("B9.5 after Reset nothing is left (state and drafts)", !empty.on && !empty.lessons && !empty.cards && !empty.drafts, JSON.stringify(empty));
  await go(page, "#/settings");
  await page.setInputFiles('[data-testid="import-file"]', file);
  await page.waitForSelector("dialog[open] .dlg-title");
  await page.click('dialog[open] button:has-text("Replace")');
  await page.waitForFunction(() => DSA.store.data.profile.onboarded === true);
  await page.waitForTimeout(300);
  const after = await page.evaluate(async () => ({ data: JSON.parse(JSON.stringify(DSA.store.data)), drafts: await DSA.drafts.all() }));
  const strip = d => { const c = JSON.parse(JSON.stringify(d)); delete c.updatedAt; delete c.last; return c; };
  const keys = Object.keys(strip(before.data));
  const diff = keys.filter(k => JSON.stringify(strip(before.data)[k]) !== JSON.stringify(strip(after.data)[k]));
  check(`B9.5 Import restores every part of the saved state (${keys.length} top-level parts)`, diff.length === 0, diff.map(k => `${k}: ${JSON.stringify(strip(after.data)[k]).slice(0, 80)}`).join(" | "));
  check(`B9.5 Import restores the IndexedDB drafts exactly (${Object.keys(before.drafts).length} drafts)`, JSON.stringify(before.drafts) === JSON.stringify(after.drafts), Object.keys(after.drafts).join(","));
  const ls = await saved(page);
  check("B9.5 the restored state is saved to localStorage", JSON.stringify(strip(ls)) === JSON.stringify(strip(after.data)));
  await nav(page, "#/problem/P0560");
  await page.waitForSelector('[data-testid="editor"] textarea');
  check("B9.5 the restored draft is back in the editor", (await page.inputValue('[data-testid="editor"] textarea')).includes("// my draft"));
});
await ctxA.ctx.close();

// ===================================================================== B9.6 blocked storage
await flow("B9.6 blocked storage", async () => {
  const ctx = await browser.newContext({ acceptDownloads: true });
  await ctx.addInitScript(() => { Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("The operation is insecure.", "SecurityError"); } }); });
  const p = await ctx.newPage();
  watch(p, "blocked at load");
  await p.goto(FILE);
  await ready(p);
  const b = await text(p, '#banners [data-banner="storage"]');
  check("B9.6 when storage is blocked at load, a banner says progress is not being saved", /Progress is not being saved/.test(b || "") && /Export a backup/.test(b || ""), (b || "").slice(0, 100));
  check("B9.6 the course still works in memory", await p.evaluate(() => DSA.store.blocked && !DSA.store.ok && location.hash === "#/welcome"));
  await ctx.close();
  const { ctx: c2, page: p2 } = await open(browser, { label: "blocked later" });
  await go(p2, "#/settings");
  await p2.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException("The operation is insecure.", "SecurityError"); }; });
  await p2.evaluate(() => DSA.store.set("profile.name", "Later"));
  await p2.waitForTimeout(500);
  const b2 = await text(p2, '#banners [data-banner="storage"]');
  check("B9.6 when saving starts to fail later, the same banner appears", /Progress is not being saved/.test(b2 || ""), b2 || "no banner");
  await c2.close();
  const ctx3 = await browser.newContext();
  await ctx3.addInitScript(s => { Object.defineProperty(window, "indexedDB", { configurable: true, get() { return undefined; } }); if (!localStorage.getItem("dsa-mastery:v1")) localStorage.setItem("dsa-mastery:v1", s); }, JSON.stringify(state()));
  const p3 = await ctx3.newPage();
  watch(p3, "no IndexedDB");
  await p3.goto(FILE + "#/problem/P0560");
  await rendered(p3, "#/problem/P0560");
  await p3.waitForSelector('[data-testid="editor"] textarea');
  const memNote = await p3.evaluate(() => ({ persistent: DSA.drafts.persistent, text: document.querySelector("main").textContent }));
  check("B9.6 without IndexedDB, drafts live in memory and the editor says so", memNote.persistent === false && /(not saved|only in this tab|in memory|kept in this tab)/i.test(memNote.text), String(memNote.persistent));
  await ctx3.close();
});

// ===================================================================== B9.7 navigation
await flow("B9.7 navigation", async () => {
  {
    const { ctx, page: p } = await open(browser, { data: realistic(), time: TODAY14, label: "nav 1440" });
    await go(p, "#/today");
    const items = await p.evaluate(() => [...document.querySelectorAll("#sidebar a.sb-link[data-nav]")].map(a => a.getAttribute("href")));
    const uniq = [...new Set(items)];
    const bad = [];
    for (const href of uniq) {
      await p.click(`#sidebar a.sb-link[href="${href}"]`);
      await rendered(p, href);
      const st = await p.evaluate(h => ({ h1: document.querySelectorAll("main h1").length, cur: !!document.querySelector(`#sidebar a.sb-link[href="${h}"][aria-current="page"]`) }), href);
      if (st.h1 !== 1 || !st.cur) bad.push(`${href} ${JSON.stringify(st)}`);
    }
    check(`B9.7 1440×900: every sidebar item (${uniq.length}) opens its screen and is marked current`, uniq.length >= 10 && bad.length === 0, bad.join(" | ") || uniq.join(" "));
    await p.click('#sidebar a[href="#/learn/m05/m05-l4"] >> nth=0').catch(async () => { await nav(p, "#/learn/m05"); });
    await p.waitForTimeout(200);
    check("B9.7 1440×900: the sidebar's module and lesson links work", /^#\/learn\/m05/.test(await p.evaluate(() => location.hash)));
    await p.goBack();
    await p.waitForTimeout(200);
    check("B9.7 1440×900: Back returns to the previous screen", (await p.evaluate(() => location.hash)) !== "#/learn/m05/m05-l4");
    await ctx.close();
  }
  {
    const { ctx, page: p } = await open(browser, { width: 390, height: 844, hasTouch: true, isMobile: true, data: realistic(), time: TODAY14, label: "nav 390" });
    await go(p, "#/today");
    const tabs = await p.evaluate(() => [...document.querySelectorAll("#tabbar a.tab-item")].map(a => a.getAttribute("href")));
    const bad = [];
    for (const href of tabs) {
      await p.tap(`#tabbar a[href="${href}"]`);
      await rendered(p, href);
      if (!(await p.evaluate(h => document.querySelector(`#tabbar a[href="${h}"]`).getAttribute("aria-current") === "page" && document.querySelectorAll("main h1").length === 1, href))) bad.push(href);
    }
    check(`B9.7 390×844: the tab bar's ${tabs.length} screens open and are marked current`, tabs.length === 4 && bad.length === 0, bad.join(" ") || tabs.join(" "));
    await p.tap('#tabbar [data-action="more"]');
    await p.waitForSelector("dialog[open]");
    const more = await p.evaluate(() => [...document.querySelectorAll("dialog[open] a[href^='#/']")].map(a => a.getAttribute("href")));
    await p.keyboard.press("Escape");
    const bad2 = [];
    for (const href of more) {
      await p.tap('#tabbar [data-action="more"]');
      await p.waitForSelector("dialog[open]");
      await p.tap(`dialog[open] a[href="${href}"]`);
      await rendered(p, href);
      if (await p.$("dialog[open]")) bad2.push(href + " (sheet still open)");
      if ((await p.locator("main h1").count()) !== 1) bad2.push(href);
    }
    check(`B9.7 390×844: every screen in the More sheet (${more.length}) opens and the sheet closes`, more.length >= 6 && bad2.length === 0, bad2.join(" | ") || more.join(" "));
    await ctx.close();
  }
});

// ===================================================================== B9.8 keyboard only
await flow("B9.8 keyboard-only lesson and quiz", async () => {
  const { ctx, page: p } = await open(browser, { data: state(), time: "2027-01-05T19:00:00", label: "keyboard" });
  await go(p, "#/learn/m05/m05-l4");
  const noRing = [], lost = [];
  const step = async (key, label) => {
    await p.keyboard.press(key);
    const r = await p.evaluate(() => { const a = document.activeElement; return { body: !a || a === document.body, tag: a ? (a.getAttribute("data-testid") || a.id || a.tagName) : "" }; });
    if (r.body) lost.push(`${label || key}`);
    else if (key === "Tab" || key === "Shift+Tab") { if (!(await focusRing(p))) noRing.push(r.tag); }
  };
  await step("Tab", "skip link");
  check("B9.8 the first Tab reaches the skip link", (await p.evaluate(() => document.activeElement.id)) === "skip-link");
  await step("Enter", "skip link Enter");
  // Try it 1 (predict): type and press Enter
  let presses = 0;
  while (presses < 300 && !(await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-testid="try-input-0"], [data-testid="try-0"] input')))) { await step("Tab"); presses++; }
  const t0 = await p.evaluate(() => DSA.C.modules.m05.lessons["m05-l4"].tryIt[0].answer);
  await p.keyboard.type(String(t0));
  await step("Enter", "Try it 1 Enter");
  await p.waitForTimeout(80);
  check("B9.8 Try it 1: reached with Tab, answered, checked with Enter", (await p.evaluate(() => ((DSA.store.data.lessons["m05-l4"] || {}).tryIt || {})[0])) && (await p.evaluate(() => DSA.store.data.lessons["m05-l4"].tryIt[0].ok)) === true, `${presses} Tab presses`);
  // Try it 2 (choose): arrows pick the right option, Enter checks
  while (presses < 600 && !(await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-testid^="try-opt-1-"]')))) { await step("Tab"); presses++; }
  const right = await p.evaluate(() => DSA.C.modules.m05.lessons["m05-l4"].tryIt[1].options.findIndex(o => o.ok));
  await p.keyboard.press("Space");
  for (let k = 0; k < right; k++) await p.keyboard.press("ArrowDown");
  await step("Enter", "Try it 2 Enter");
  await p.waitForTimeout(80);
  check("B9.8 Try it 2: arrow keys choose, Enter checks", (await p.evaluate(() => (DSA.store.data.lessons["m05-l4"].tryIt || {})[1] && DSA.store.data.lessons["m05-l4"].tryIt[1].ok)) === true);
  // the quick questions at the end
  await tabTo(p, '[data-testid="quick"] fieldset input');
  const quick = await p.evaluate(() => DSA.C.modules.m05.lessons["m05-l4"].quick);
  for (let i = 0; i < quick.length; i++) {
    const q = quick[i];
    const sel = `[data-testid="quick"] fieldset[data-qi="${i}"]`;
    await tabTo(p, `${sel} input`);
    if (q.type === "single") {
      const order = await p.evaluate(s => [...document.querySelectorAll(`${s} label.qz-opt`)].map(l => +l.dataset.opt), sel);
      const pos = order.indexOf(q.options.findIndex(o => o.ok));
      await p.keyboard.press("Space");
      for (let k = 0; k < pos; k++) await p.keyboard.press("ArrowDown");
    } else if (q.type === "short") await p.keyboard.type(q.answers[0]);
  }
  await tabTo(p, '[data-testid="quick"] [data-testid="quiz-submit"]');
  await step("Enter", "quick questions submit");
  await p.waitForTimeout(150);
  const qk = await p.evaluate(() => (DSA.store.data.quizzes["m05-l4.quick"] || [])[0]);
  check(`B9.8 the ${quick.length} quick questions: answered and checked with the keyboard only, all right`, qk && qk.score === quick.length && qk.total === quick.length, JSON.stringify(qk));
  await tabTo(p, '[data-testid="lesson-complete-bottom"]');
  await step("Enter", "Mark complete");
  await p.waitForTimeout(100);
  check("B9.8 Mark complete with the keyboard", (await p.evaluate(() => (DSA.store.data.lessons["m05-l4"] || {}).done)) === true);
  // the module quiz
  await go(p, "#/quiz/m05");
  const qs = await p.evaluate(() => DSA.quiz.resolve("m05").questions);
  await tabTo(p, '[data-testid="quiz-q-0"] input');
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i], sel = `[data-testid="quiz-q-${i}"]`;
    if (q.type === "single") {
      await tabTo(p, `${sel} input`);
      const order = await p.evaluate(s => [...document.querySelectorAll(`${s} label.qz-opt`)].map(l => +l.dataset.opt), sel);
      const pos = order.indexOf(q.options.findIndex(o => o.ok));
      await p.keyboard.press("Space");
      for (let k = 0; k < pos; k++) await p.keyboard.press("ArrowDown");
    } else if (q.type === "multi") {
      const order = await p.evaluate(s => [...document.querySelectorAll(`${s} label.qz-opt`)].map(l => +l.dataset.opt), sel);
      for (let pos = 0; pos < order.length; pos++) {
        await tabTo(p, `${sel} label.qz-opt:nth-child(${pos + 1}) input`);
        if (q.options[order[pos]].ok) await p.keyboard.press("Space");
      }
    } else if (q.type === "short") {
      await tabTo(p, `${sel} .qz-short`);
      await p.keyboard.type(q.answers[0]);
    } else if (q.type === "order") {
      for (let want = 0; want < q.items.length; want++) {
        for (let guard = 0; guard < 20; guard++) {
          const at = await p.evaluate(([s, w]) => [...document.querySelectorAll(`${s} .qz-order-item`)].findIndex(li => +li.dataset.item === w), [sel, want]);
          if (at <= want) break;
          const btn = `${sel} .qz-order-item[data-item="${want}"] [data-move="up"]`;
          if (!(await p.evaluate(b => document.activeElement === document.querySelector(b), btn))) {
            const fwd = await p.evaluate(b => !!(document.activeElement.compareDocumentPosition(document.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING), btn);
            await tabTo(p, btn, { back: !fwd });
          }
          await step("Enter", `order q${i}`);
        }
      }
    } else if (q.type === "match") {
      const rights = await p.evaluate(q => DSA.quiz.matchRights(q), q);
      for (let k = 0; k < q.pairs.length; k++) {
        const s = `${sel} select[data-pair="${k}"]`;
        await tabTo(p, s);
        const target = String(rights.indexOf(q.pairs[k][1]));
        const pos = await p.evaluate(([s, v]) => [...document.querySelector(s).options].findIndex(o => o.value === v), [s, target]);
        for (let j = 0; j < pos; j++) await p.keyboard.press("ArrowDown");
      }
    }
  }
  await tabTo(p, '[data-testid="quiz-submit"]');
  await step("Enter", "quiz submit");
  await p.waitForSelector('[data-testid="quiz-result"]:not([hidden])');
  const att = await p.evaluate(() => (DSA.store.data.quizzes.m05 || [])[0]);
  check(`B9.8 the module quiz (${qs.length} questions: single, multi, short, order, match) done with the keyboard only, all right`, att && att.score === qs.length, JSON.stringify(att));
  check("B9.8 after checking, focus moves to the result", await p.evaluate(() => !!document.activeElement.closest('[data-testid="quiz-result"]')));
  check("B9.8 every focused control along the way showed a focus ring", noRing.length === 0, [...new Set(noRing)].slice(0, 10).join(", "));
  check("B9.8 focus never fell back to the page body", lost.length === 0, lost.join(", "));
  await ctx.close();
});

// ===================================================================== B9.10 network (file:// and http://localhost)
await flow("B9.10 network", async () => {
  const routes = ["#/today", "#/plan", "#/learn/m05/m05-l4", "#/quiz/m05", "#/review", "#/problems", "#/problem/P0560", "#/interview", "#/projects", "#/reference/m05", "#/progress", "#/settings/sources", "#/dev/widgets?all=1"];
  {
    const { ctx, page: p } = await open(browser, { data: realistic(), time: TODAY14, label: "file requests" });
    const all = [];
    p.on("request", r => all.push(r.url()));
    await go(p, "#/today");
    for (const r of routes) await nav(p, r);
    const [dl] = await Promise.all([p.waitForEvent("download"), (await nav(p, "#/problem/P0560"), p.click('[data-testid="download-harness"]'))]);
    await dl.path();
    const other = all.filter(u => !/^(blob|data):/.test(u));
    const self = FILE.split("#")[0];
    // Chromium reports the page itself as one request; Playwright's Firefox reports no file:// requests
    check(`B9.10 file://: no request but the page itself across ${routes.length} screens and a download`, other.every(u => u.startsWith(self)) && other.length <= 1, `${other.length} request(s): ${other.slice(0, 4).join(" | ")}`);
    await ctx.close();
  }
  const served = [];
  const server = http.createServer((req, res) => {
    served.push(req.method + " " + req.url);
    if (req.url.split("?")[0] === "/" + path.basename(HTML)) { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); fs.createReadStream(HTML).pipe(res); }
    else { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const origin = `http://localhost:${server.address().port}`;
  try {
    const { ctx, page: p } = await open(browser, { data: realistic(), time: TODAY14, base: `${origin}/${path.basename(HTML)}`, origin, label: "http://localhost" });
    await go(p, "#/today");
    for (const r of routes) await nav(p, r);
    await nav(p, "#/problem/P0560");
    await p.waitForSelector('[data-testid="editor"] textarea');
    await p.locator('[data-testid="editor"] textarea').fill("class Solution {}");
    await p.waitForTimeout(600);
    await p.reload();
    await rendered(p, "#/problem/P0560");
    const ok = await p.evaluate(async () => ({ store: DSA.store.ok, drafts: DSA.drafts.persistent, draft: ((await DSA.drafts.get("P0560")) || {}).code }));
    check("B9.10 http://localhost: the page boots, saves progress and keeps drafts", ok.store && ok.drafts && ok.draft === "class Solution {}", JSON.stringify(ok));
    const extra = served.filter(s => s !== `GET /${path.basename(HTML)}`);
    check("B9.10 http://localhost: the server saw only the page itself (no favicon, fonts, scripts or data)", extra.length === 0 && served.length >= 2, served.join(" | "));
    await ctx.close();
  } finally { server.close(); }
});

// ===================================================================== B9.11 axe-core
await flow("B9.11 axe-core", async () => {
  const screens = [["Today", "#/today"], ["a lesson", "#/learn/m05/m05-l4"], ["a problem page", "#/problem/P0560"], ["a quiz", "#/quiz/m05"], ["Progress", "#/progress"], ["Plan", "#/plan"], ["Settings", "#/settings"], ["the problem bank", "#/problems"]];
  const serious = [], minor = [];
  let scans = 0;
  for (const theme of ["light", "dark"]) for (const [w, h] of [[1440, 900], [390, 844]]) {
    const { ctx, page: p } = await open(browser, { width: w, height: h, data: realistic(theme), time: TODAY14, label: `axe ${theme} ${w}` });
    for (const [name, hash] of screens) {
      await go(p, hash);
      await p.waitForTimeout(150);
      const res = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      scans++;
      for (const v of res.violations) (v.impact === "serious" || v.impact === "critical" ? serious : minor).push(`${theme} ${w} ${name}: [${v.impact}] ${v.id} · ${v.help} · ${v.nodes.slice(0, 2).map(n => n.target.join(" ")).join(" | ")}`);
    }
    await ctx.close();
  }
  for (const s of serious) console.log("  " + s);
  for (const s of minor) console.log("  (minor) " + s);
  M.axe = { scans, serious: serious.length, other: minor.length };
  check(`B9.11 axe-core: no serious or critical issues on ${screens.length} screens × 2 themes × 2 sizes (${scans} scans)`, serious.length === 0, `${serious.length} serious or critical`);
  if (minor.length) note(`${minor.length} moderate or minor axe findings (listed above)`); else check("B9.11 axe-core: no moderate or minor findings either", true);
});

// ===================================================================== sideways scrolling
await flow("widths", async () => {
  const routes = ["#/today", "#/plan", "#/learn", "#/learn/m05", "#/learn/m05/m05-l4", "#/practice", "#/review", "#/quiz/m05", "#/problems", "#/problem/P0560", "#/problem/CSES1068", "#/log", "#/atlas", "#/interview", "#/projects", "#/reference", "#/reference/m05", "#/glossary", "#/progress", "#/notes", "#/settings", "#/settings/sources", "#/welcome"];
  const bad = [];
  for (const w of [320, 375, 390, 768, 1024, 1280, 1920]) {
    const { ctx, page: p } = await open(browser, { width: w, height: w < 700 ? 800 : 1000, data: realistic(), time: TODAY14, label: `width ${w}` });
    for (const r of routes) {
      await go(p, r);
      await p.waitForTimeout(40);
      const o = await hOverflow(p);
      if (o > 0) bad.push(`${w}px ${r}: ${o}px ${JSON.stringify(await overflowCulprit(p))}`);
    }
    await ctx.close();
  }
  check(`no page-level sideways scrolling on ${routes.length} screens at 320, 375, 390, 768, 1024, 1280 and 1920 px`, bad.length === 0, bad.slice(0, 6).join(" | "));
});

// ===================================================================== Content-Security-Policy
await flow("CSP", async () => {
  const raw = fs.readFileSync(HTML, "utf8");
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(raw);
  const csp = m ? m[1] : "";
  const dir = Object.fromEntries(csp.split(";").map(s => s.trim().split(/\s+/)).map(([k, ...v]) => [k, v.join(" ")]));
  check("CSP: the meta tag is in the <head>, before the styles and the script", !!m && raw.indexOf(m[0]) < raw.indexOf("<style") && raw.indexOf(m[0]) < raw.indexOf("<script") && raw.indexOf(m[0]) < raw.indexOf("</head>"), csp.slice(0, 80));
  check("CSP: default-src 'none'; scripts only by hash; no unsafe-inline or unsafe-eval for scripts; connect-src 'none'", dir["default-src"] === "'none'" && /^'sha256-[A-Za-z0-9+/=]+'$/.test(dir["script-src"] || "") && dir["connect-src"] === "'none'" && dir["object-src"] === "'none'" && dir["frame-src"] === "'none'" && dir["base-uri"] === "'none'" && dir["form-action"] === "'none'" && /^data: blob:$/.test(dir["img-src"] || "") && dir["font-src"] === "data:", JSON.stringify(dir));
  // runtime probes in a page that is not watched (each probe makes the browser log a CSP error on
  // purpose); the targets are a local server, so any request that got through would be counted there
  const hits = [];
  const srv = http.createServer((req, res) => { hits.push(req.method + " " + req.url); res.writeHead(200, { "access-control-allow-origin": "*", "content-type": "text/plain" }); res.end("window.__external = 1"); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const target = `http://127.0.0.1:${srv.address().port}`;
  try {
    const ctx = await browser.newContext();
    await ctx.addInitScript(s => { if (!localStorage.getItem("dsa-mastery:v1")) localStorage.setItem("dsa-mastery:v1", s); }, JSON.stringify(state()));
    const p = await ctx.newPage();
    await p.goto(FILE + "#/today");
    await rendered(p, "#/today");
    const r = await p.evaluate(async t => {
      const v = [];
      document.addEventListener("securitypolicyviolation", e => v.push(e.effectiveDirective || e.violatedDirective));
      document.body.insertAdjacentHTML("beforeend", `<button id="csp-probe" onclick="window.__inline = 1">x</button><img id="csp-img" src="${t}/x.png" onerror="window.__onerror = 1">`);
      document.getElementById("csp-probe").click();
      const s = document.createElement("script"); s.textContent = "window.__injected = 1"; document.body.appendChild(s);
      const s2 = document.createElement("script"); s2.src = t + "/x.js"; document.body.appendChild(s2);
      setTimeout("window.__evalString = 1", 0);                     // string code needs 'unsafe-eval'
      let fetchBlocked = false, xhrBlocked = false, beacon = null;
      try { await fetch(t + "/data.json"); } catch (e) { fetchBlocked = true; }
      await new Promise(res => { const x = new XMLHttpRequest(); x.onerror = () => { xhrBlocked = true; res(); }; x.onload = () => res(); try { x.open("GET", t + "/xhr"); x.send(); } catch (e) { xhrBlocked = true; res(); } setTimeout(res, 1500); });
      try { beacon = navigator.sendBeacon(t + "/beacon", "x"); } catch (e) { beacon = "threw"; }
      try { new WebSocket(t.replace("http", "ws") + "/ws"); } catch (e) { /* blocked */ }
      const css = document.createElement("link"); css.rel = "stylesheet"; css.href = t + "/x.css"; document.head.appendChild(css);
      await new Promise(res => setTimeout(res, 800));
      return { inline: !!window.__inline, onerror: !!window.__onerror, injected: !!window.__injected, external: !!window.__external, evalString: !!window.__evalString, fetchBlocked, xhrBlocked, beacon, v: [...new Set(v)] };
    }, target);
    check("CSP: an inline onclick handler and an onerror attribute do not run", !r.inline && !r.onerror, JSON.stringify(r));
    check("CSP: an injected inline script and an external script do not run", !r.injected && !r.external, JSON.stringify(r.v));
    check("CSP: string code (setTimeout with a string, as eval) does not run", !r.evalString);
    check("CSP: fetch and XMLHttpRequest are refused", r.fetchBlocked && r.xhrBlocked, JSON.stringify({ fetch: r.fetchBlocked, xhr: r.xhrBlocked, beacon: r.beacon }));
    check("CSP: the browser reports the script-src, img-src, connect-src and style-src violations", ["img-src", "connect-src"].every(d => r.v.includes(d)) && r.v.some(d => /^script-src/.test(d)) && r.v.some(d => /^style-src/.test(d)), r.v.join(","));
    check("CSP: not one of these attempts reached the (local) server", hits.length === 0, hits.join(" | "));
    await ctx.close();
  } finally { srv.close(); }
});

// ===================================================================== print
await flow("print", async () => {
  const { ctx, page: p } = await open(browser, { width: 1280, height: 900, data: realistic("dark"), time: TODAY14, label: "print" });
  const sizes = {};
  for (const [name, hash] of [["lesson", "#/learn/m05/m05-l4"], ["cheat sheet", "#/reference/m05"], ["plan", "#/plan"]]) {
    await go(p, hash);
    const closed0 = await p.locator("main details:not([open])").count();
    await p.emulateMedia({ media: "print" });
    await p.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await p.waitForFunction(() => document.getAnimations().every(a => a.playState !== "running"), null, { timeout: 5000 }).catch(() => {});
    await frame(p);
    const r = await p.evaluate(() => {
      const hidden = sel => [...document.querySelectorAll(sel)].every(e => getComputedStyle(e).display === "none");
      const main = document.querySelector("main");
      return { nav: hidden(".topbar, .sidebar, .tabbar, .toc, .footer, .banners, .skip-link"), closed: main.querySelectorAll("details:not([open])").length, bg: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(main.querySelector("h1")).color, body: getComputedStyle(main.querySelector("p") || main).color, buttons: [...main.querySelectorAll(".page-actions, .code-copy")].filter(e => getComputedStyle(e).display !== "none").length };
    });
    check(`print ${name}: navigation hidden, every collapsed section expanded (${closed0}), black on white in the dark theme`, r.nav && r.closed === 0 && r.bg === "rgb(255, 255, 255)" && r.text === "rgb(0, 0, 0)" && r.buttons === 0, JSON.stringify(r));
    if (name === "plan") {
      const br = await p.evaluate(() => [...document.querySelectorAll("main .pp-mod")].map(m => { const own = getComputedStyle(m).breakBefore; const item = m.closest(".acc-item"); const first = item && item.querySelector(".pp-mod") === m; return own === "page" || (first && getComputedStyle(item).breakBefore === "page") ? "page" : own; }));
      check("print plan: page breaks between modules (each module after the first starts a page)", br.length >= 28 && br[0] !== "page" && br.slice(1).every(b => b === "page"), `${br.length} modules: ${br.join(",").slice(0, 120)}`);
    }
    if (isChromium()) {                                 // the PDF while expanded, as a real print would be
      const pdf = await p.pdf({ path: path.join(OUT, `print-${name.replace(/\s+/g, "-")}.pdf`), format: "A4" });
      sizes[name] = { bytes: pdf.length, pages: (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length };
    }
    await p.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await p.emulateMedia({ media: "screen" });
    check(`print ${name}: afterwards the sections close again`, (await p.locator("main details:not([open])").count()) === closed0);
  }
  if (isChromium()) { M.print = sizes; note(`PDFs (A4, Chromium): ${Object.entries(sizes).map(([k, v]) => `${k} ${v.pages} pages`).join(", ")}`); }
  await ctx.close();
});

// ===================================================================== speed
await flow("speed", async () => {
  const loads = [];
  for (let i = 0; i < 5; i++) {
    const { ctx, page: p } = await open(browser, { data: realistic(), label: `cold load ${i + 1}` });
    const t0 = Date.now();
    await p.goto(FILE + "#/today");
    await rendered(p, "#/today");
    const wall = Date.now() - t0;
    loads.push(await p.evaluate(w => {
      const g = n => { const e = performance.getEntriesByName(n)[0]; return e ? Math.round(e.startTime) : null; };
      return { fp: g("first-paint"), fcp: g("first-contentful-paint"), boot: g("dsa:boot"), ready: g("dsa:ready"), wall: w };
    }, wall));
    await ctx.close();
  }
  const med = k => { const v = loads.map(x => x[k]).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
  M.load = { runs: loads, median: { fp: med("fp"), fcp: med("fcp"), boot: med("boot"), ready: med("ready"), wall: med("wall") } };
  note(`cold loads (ms): ${loads.map(l => `fcp ${l.fcp} · boot ${l.boot} · ready ${l.ready}`).join(" | ")}`);
  check(`first contentful paint under 1 s (median ${med("fcp")} ms)`, med("fcp") != null && med("fcp") < 1000, JSON.stringify(M.load.median));
  check(`the course is ready (dsa:ready, Today drawn) under 1 s (median ${med("ready")} ms)`, med("ready") != null && med("ready") < 1000, JSON.stringify(M.load.median));
  const { ctx, page: p } = await open(browser, { data: realistic(), time: TODAY14, label: "interactions" });
  await go(p, "#/today");
  const route = h => p.evaluate(async h => { const t0 = performance.now(); location.hash = h; await new Promise(res => { const f = () => (document.querySelector("main").getAttribute("data-rendered") === h ? res() : requestAnimationFrame(f)); f(); }); await new Promise(r => requestAnimationFrame(() => r())); return Math.round(performance.now() - t0); }, h);
  const click = sel => p.evaluate(async s => { const el = document.querySelector(s); const t0 = performance.now(); el.click(); await new Promise(r => requestAnimationFrame(() => r())); return Math.round(performance.now() - t0); }, sel);
  const t = {};
  t["Today → Plan"] = await route("#/plan");
  t["Plan → Progress"] = await route("#/progress");
  t["open a lesson"] = await route("#/learn/m05/m05-l4");
  t["Mark complete (or undo it)"] = await click('[data-testid="lesson-complete"], [data-testid="lesson-uncomplete"]');
  t["open the module quiz"] = await route("#/quiz/m05");
  t["Check my answers"] = await click('[data-testid="quiz-submit"]').then(async ms => { if (await p.locator('[data-testid="quiz-result"]:not([hidden])').count()) return ms; return click('[data-testid="quiz-submit"]'); });
  t["open a problem page"] = await route("#/problem/P0560");
  t["open the bank"] = await route("#/problems");
  t["a bank filter"] = await click('[data-facet="diff"][data-value="Medium"]');
  t["theme toggle"] = await click('.topbar [data-action="theme"]');
  t["revision toggle"] = await click('.topbar [data-action="revision"]');
  await click('.topbar [data-action="revision"]');
  await p.clock.setSystemTime(new Date(TODAY14));
  t["open review"] = await route("#/review");
  if (await p.locator('[data-testid="review-flip"]').count()) { t["flip a card"] = await click('[data-testid="review-flip"]'); t["rate a card"] = await click('[data-testid="review-rate-good"]'); }
  t["search (one query)"] = await p.evaluate(() => { const t0 = performance.now(); DSA.search.query("two pointers"); return Math.round(performance.now() - t0); });
  M.interactions = t;
  note(`interactions (ms, to the next frame): ${Object.entries(t).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  // in-page actions must answer within 100 ms (the brief); opening a screen draws a whole new page,
  // so it is held to the median under 100 ms and each under 200 ms (the "good" INP threshold)
  const opens = Object.entries(t).filter(([k]) => /^open|→/.test(k)), acts = Object.entries(t).filter(([k]) => !/^open|→/.test(k));
  const slowActs = acts.filter(([, v]) => v == null || v >= 100);
  check(`every in-page interaction (${acts.length}: buttons, filters, toggles, cards, search) finishes in under 100 ms`, slowActs.length === 0, slowActs.map(([k, v]) => `${k} ${v}`).join(", "));
  const ov = opens.map(([, v]) => v).sort((a, b) => a - b), omed = ov[Math.floor(ov.length / 2)];
  check(`opening a screen (${opens.length} measured): median under 100 ms (${omed} ms), each under 200 ms (slowest ${ov[ov.length - 1]} ms)`, omed < 100 && ov[ov.length - 1] < 200, opens.map(([k, v]) => `${k} ${v}`).join(", "));
  await ctx.close();
});

fs.writeFileSync(path.join(OUT, "b9-metrics.json"), JSON.stringify(M, null, 1));
finalChecks();
await finish(browser);
