// Browser tests of the plan engine and the daily screens, with a fake clock (Playwright, Chromium).
// Run: node .work/app-plan/build.mjs (or node tools/build.mjs --dev), then node tests/e2e/plan-flow.mjs
// Covers: first run → Today; starting and finishing sessions across simulated weeks; the Saturday
// sessions; projected dates; pace changes; a quiet week; an interview date; the Welcome-back card;
// a placement check; a checkpoint that completes a phase; maintenance mode; the calendar and the
// agenda; Progress with seeded state; the log; the atlas; a bug-lesson round trip. Every page is
// watched for console errors and network requests.
import { launch, open, go, nav, show, setTime, watch, check, summary, state, FILE } from "./plan-lib.mjs";
import { seeded } from "./plan-seed.mjs";

const browser = await launch();
const watched = [];
const data = page => page.evaluate(() => JSON.parse(JSON.stringify(window.DSA.store.data)));
const evalPlan = (page, fn, arg) => page.evaluate(fn, arg);
/** Chooses a radio or checkbox styled as a segmented control by clicking its label. */
const pick = (page, sel) => page.locator(sel).locator("xpath=ancestor::label[1]").click();
async function finishVia(page, minutes) {
  await page.click('[data-testid="finish-session"]');
  await page.waitForSelector("dialog[open] #fin-min");
  if (minutes != null) await page.fill("dialog[open] #fin-min", String(minutes));
  await page.click("dialog[open] .dlg-foot .btn-primary");
}

// ================================================================ 1. first run → Today, then two weeks of sessions
{
  const { page } = await open(browser, { seed: false, time: "2027-01-04T18:30:00" });
  const w = watch(page, "first-run"); watched.push(w);
  await page.goto(FILE);
  await page.waitForFunction(() => document.querySelector("main") && document.querySelector("main").getAttribute("data-rendered") === "#/welcome");
  check("first run opens Welcome", true);
  await page.check("#w-agree");
  await page.click('[data-testid="welcome-start"]');
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
  check("Welcome → Today", true);
  check("Today shows day 1 of week 1", /Day 1 · Week 1/.test(await page.locator(".page-head .eyebrow").textContent()));
  const first = page.locator('[data-testid="today-session"]').first();
  check("today's session is the first lesson", (await first.getAttribute("data-id")) === "m01-l1", await first.getAttribute("data-id"));
  check("Today shows the routine reminder and the note box", (await page.locator('[data-testid="routine"]').count()) === 1 && (await page.locator('[data-testid="day-note"]').count()) === 1);

  // start → session page with a clock
  await page.click('[data-testid="start-session"]');
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/session/m01-l1");
  const steps = await page.locator('[data-testid="session-step"]').evaluateAll(els => els.map(e => e.dataset.step));
  check("a lesson session: review, lesson with the trace, completion, first problem, mark complete", steps.join() === "review,lesson,completion,first,complete", steps.join());
  check("the lesson links reach the trace and completion anchors", (await page.locator('[data-testid="lesson-link-trace"]').getAttribute("href")) === "#/learn/m01/m01-l1#trace" && (await page.locator('[data-testid="lesson-link-completion"]').getAttribute("href")) === "#/learn/m01/m01-l1#completion");
  check("the first problem opens in guided mode for Phase 0", /#\/problem\/P0001\/guided\/m01-l1$/.test(await page.locator('[data-testid="session-problem-link"]').first().getAttribute("href")));
  await page.clock.fastForward("12:00");
  const clock = await page.locator('[data-testid="session-clock"]').innerText();
  check("the session clock runs", /^1[12]:\d\d$/.test(clock), clock);
  await page.check("#ck-lesson");
  check("ticking a step saves it", (await data(page)).sessions["m01-l1"].steps.lesson === true);
  // the focus timer logs its minutes to the session and to today's log
  await page.click('#ss-timer [data-t="toggle"]');
  await page.clock.fastForward("25:05");
  await page.waitForTimeout(100);
  let d = await data(page);
  check("a finished 25-minute focus block logs 25 minutes", d.sessions["m01-l1"].minutes === 25 && d.daily["2027-01-04"].minutes === 25, JSON.stringify([d.sessions["m01-l1"].minutes, d.daily["2027-01-04"]]));
  await finishVia(page, 55);
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
  d = await data(page);
  check("Finish session logs the minutes once", d.sessions["m01-l1"].status === "done" && d.sessions["m01-l1"].minutes === 55 && d.daily["2027-01-04"].minutes === 55, JSON.stringify(d.daily));
  check("Today shows it done and minutes today", (await page.locator('[data-testid="today-session"][data-id="m01-l1"]').getAttribute("data-status")) === "done" && /55/.test(await page.locator('[data-testid="minutes-today"]').innerText()));
  check("the plan moved forward: the next session is tomorrow", (await evalPlan(page, () => { const n = window.DSA.plan.next(); return [n.id, n.date]; })).join() === "m01-l2,2027-01-05");

  // a week and a half, one session a day at the Standard pace; Saturdays have the weekly pair
  const finishBefore = await evalPlan(page, () => window.DSA.plan.build().finish);
  let sat = null;
  for (let i = 1; i <= 12; i++) {
    const day = new Date(Date.UTC(2027, 0, 4 + i, 19, 0, 0));
    const iso = day.toISOString().slice(0, 10);
    await setTime(page, iso + "T19:00:00", "#/today");
    const ids = await page.locator('[data-testid="today-session"]').evaluateAll(els => els.map(e => e.dataset.id));
    if (day.getUTCDay() === 6) {
      sat = { iso, ids };
      check(`Saturday ${iso}: the weekly session and retry and repair`, /^wk-\d+,rp-\d+$/.test(ids.join()), ids.join());
      await page.click('[data-testid="start-session"]');
      await page.waitForFunction(() => /#\/session\/wk-/.test(document.querySelector("main").getAttribute("data-rendered")));
      const kinds = await page.locator('[data-testid="session-step"]').evaluateAll(els => els.map(e => e.dataset.step));
      check(`${iso}: a weekly mixed set has the drill, the set and the debrief`, kinds.join() === "review,drill,set,debrief", kinds.join());
      const probs = await page.locator('[data-testid="session-problem"]').evaluateAll(els => els.map(e => [e.dataset.pid, e.dataset.mode]));
      check(`${iso}: 2–3 problems in weekly mode`, probs.length >= 2 && probs.length <= 3 && probs.every(p => p[1] === "weekly"), JSON.stringify(probs));
      const frozen = (await data(page)).sessions[ids[0]];
      check(`${iso}: starting freezes the type and the problems`, frozen.type === "mixed" && frozen.problems.join() === probs.map(p => p[0]).join());
      check(`${iso}: no pattern label before submission`, (await page.locator('[data-testid="revealed-pattern"]').count()) === 0);
      // two attempts in the set (one miss), then the debrief sorts the miss
      await page.evaluate(([a, b, sid]) => { window.DSA.sched.recordAttempt({ problem: a, minutes: 24, hint: 0, outcome: "clean", mode: "weekly", sessionId: sid }); window.DSA.sched.recordAttempt({ problem: b, minutes: 30, hint: 2, outcome: "hinted", mode: "weekly", sessionId: sid }); }, [probs[0][0], probs[1][0], ids[0]]);
      await show(page, "#/session/" + ids[0]);
      check(`${iso}: patterns are shown after submission`, (await page.locator('[data-testid="revealed-pattern"]').count()) >= 2);
      await page.selectOption('[data-testid="debrief-defect"]', "off-by-one");
      await page.waitForTimeout(50);
      const att = (await data(page)).attempts.find(a => a.problem === probs[1][0] && a.sessionId === ids[0]);
      check(`${iso}: the debrief saves the defect category on the attempt`, att.defect === "off-by-one", att.defect);
      await finishVia(page, 58);
      await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
      await page.click('[data-testid="start-session"]');                      // retry and repair
      await page.waitForFunction(() => /#\/session\/rp-/.test(document.querySelector("main").getAttribute("data-rendered")));
      const rk = await page.locator('[data-testid="session-step"]').evaluateAll(els => els.map(e => e.dataset.step));
      check(`${iso}: retry and repair: review, code retries, variant`, rk.join() === "review,code,variant", rk.join());
      await finishVia(page, 45);
      await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
      continue;
    }
    if (i === 9) continue;                                     // one missed day: the plan moves on
    check(`${iso}: one module session at the Standard pace`, ids.length === 1 && !/^(wk|rp)-/.test(ids[0]), ids.join());
    await page.click('[data-testid="start-session"]');
    await page.waitForFunction(() => /#\/session\//.test(document.querySelector("main").getAttribute("data-rendered")));
    await finishVia(page, 60);
    await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
  }
  d = await data(page);
  const doneMods = Object.entries(d.sessions).filter(([k, v]) => !/^(wk|rp)-/.test(k) && v.status === "done").length;
  check("ten module sessions and two weekly pairs were finished", doneMods === 10 && d.sessions["wk-1"].status === "done" && d.sessions["rp-2"].status === "done", `${doneMods} module sessions`);
  const finishAfter = await evalPlan(page, () => window.DSA.plan.build().finish);
  check("the missed day moved the projected finish one session later", finishAfter > finishBefore, `${finishBefore} → ${finishAfter}`);
  check("done sessions keep their dates", d.sessions["m01-l1"].date === "2027-01-04" && (await evalPlan(page, () => window.DSA.plan.build().byId.get("m01-l1").date)) === "2027-01-04");

  // ---------------------------------------------------------------- the pace switcher recalculates at once
  await nav(page, "#/plan");
  const f0 = await page.locator('[data-testid="plan-finish"]').innerText();
  await pick(page, 'input[name="plan-pace"][value="intensive"]');
  await page.waitForFunction(f => document.querySelector('[data-testid="plan-finish"]') && document.querySelector('[data-testid="plan-finish"]').innerText !== f, f0);
  const f1 = await page.locator('[data-testid="plan-finish"]').innerText();
  check("Intensive: the finish date moves earlier immediately", (await data(page)).settings.pace === "intensive" && f1 !== f0, `${f0} → ${f1}`);
  const ev = await evalPlan(page, () => window.DSA.plan.projected().filter(e => !e.done && e.date >= window.DSA.util.todayISO()));
  check("projected() is ready for the .ics export", ev.length > 50 && ["id", "type", "kind", "title", "date", "minutes", "done"].every(k => k in ev[0]));
  check("Settings enables the calendar export", await evalPlan(page, () => window.DSA.calendar.available()));
  await pick(page, 'input[name="plan-pace"][value="standard"]');
  await page.waitForFunction(f => document.querySelector('[data-testid="plan-finish"]').innerText === f, f0);
  check("back to Standard restores the finish date", true);
  const ev2 = await evalPlan(page, () => window.DSA.plan.projected().filter(e => !e.done && e.date >= window.DSA.util.todayISO()));
  await nav(page, "#/settings");
  const [ics] = await Promise.all([page.waitForEvent("download"), page.click('[data-act="ics"]')]);
  const icsText = await (async () => { const s = await ics.createReadStream(); const parts = []; for await (const c of s) parts.push(c); return Buffer.concat(parts).toString("utf8"); })();
  const events = (icsText.match(/BEGIN:VEVENT/g) || []).length;
  check("the .ics export lists the projected sessions from today", events === ev2.length && /SUMMARY:Retry and repair\\, week 3/.test(icsText) && /DTSTART:2027011[5-9]T1930/.test(icsText), `${events} events`);
  await nav(page, "#/plan");

  // ---------------------------------------------------------------- a quiet week
  await setTime(page, "2027-01-18T19:00:00", "#/plan");                // Monday of week 3
  await page.click('[data-testid="quiet-toggle"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="quiet-toggle"]').getAttribute("aria-pressed") === "true");
  const wk3 = await evalPlan(page, () => { const w = window.DSA.plan.week(3); return { quiet: w.quiet, mods: w.items.filter(it => it.type === "module").map(it => window.DSA.util.dayKey(it.date)), pair: w.items.filter(it => it.type === "weekly" || it.type === "repair").length }; });
  check("a quiet week: the Light pace (Mon, Wed, Fri, Sun) and the Saturday pair", wk3.quiet && wk3.mods.join() === "mon,wed,fri,sun" && wk3.pair === 2, JSON.stringify(wk3));
  await setTime(page, "2027-01-19T19:00:00", "#/today");
  check("Tuesday of the quiet week has no session", (await page.locator('[data-testid="today-session"]').count()) === 0 && /quiet week/i.test(await page.locator("main").innerText()));
  await setTime(page, "2027-01-18T19:00:00", "#/plan");
  await page.click('[data-testid="quiet-toggle"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="quiet-toggle"]').getAttribute("aria-pressed") === "false");

  // ---------------------------------------------------------------- an interview date (set in Settings)
  await nav(page, "#/settings");
  await page.fill("#set-iv", "2027-03-17");
  await page.dispatchEvent("#set-iv", "change");
  await page.waitForFunction(() => window.DSA.store.data.settings.interviewDate === "2027-03-17");
  const iv = await evalPlan(page, () => { const p = window.DSA.plan.build(); return { weeks: p.frames.filter(f => f.interview).map(f => f.n), subs: p.items.filter(it => it.type === "interview").map(it => it.sub) }; });
  check("interview mode: the four weeks up to the interview", iv.weeks.join() === "8,9,10,11", iv.weeks.join());
  check("interview sessions rotate mock, OA, mixed set, revision", iv.subs.slice(0, 4).join() === "mock,oa,mixed,revision", iv.subs.join());
  await setTime(page, "2027-02-23T19:00:00", "#/today");               // Tuesday of week 8
  check("Today shows interview mode", (await page.locator(".today-iv").count()) === 1);
  const tue = await page.locator('[data-testid="today-session"]').evaluateAll(els => els.map(e => e.dataset.id));
  check("Tuesday of an interview week is an interview session", /^iv-8-1$/.test(tue.join()), tue.join());
  await page.click('[data-testid="start-session"]');
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/session/iv-8-1");
  if (await page.evaluate(() => window.DSA.router.routes().includes("mock"))) {
    // builds with the interview screens (screens/mock.js): the session links to the mock screen instead
    check("an interview mock links to the mock screen", (await page.getAttribute('[data-testid="mock-link"]', "href")) === "#/mock/iv-8-1");
  } else {
    check("an interview mock without a mock screen: the chosen problems in mock mode and the rubric", (await page.locator('[data-testid="session-problem"][data-mode="mock"]').count()) === 1 && (await page.locator('[data-testid="mock-rubric"]').count()) === 1);
    for (const dm of ["understanding", "approach", "code", "testing", "communication"]) await page.selectOption(`#rb-${dm}`, "3");
    await page.fill("#rb-working", "38");
    await page.click('[data-testid="mock-save"]');
    await page.waitForSelector('[data-testid="mock-saved"]');
    const mk = (await data(page)).mocks;
    check("the rubric saves a mock record", mk.length === 1 && mk[0].scores.code === 3 && mk[0].workingAt === 38 && mk[0].session === "iv-8-1");
  }
  await finishVia(page, 70);
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
  await nav(page, "#/settings");
  await page.click('[data-act="iv-clear"]');
  await page.waitForFunction(() => window.DSA.store.data.settings.interviewDate === null);

  // ---------------------------------------------------------------- the Welcome-back card after missed days
  await setTime(page, "2027-03-02T19:00:00", "#/today");               // a long gap since 23 Feb
  check("the Welcome-back card appears after missed days", (await page.locator('[data-testid="welcome-back"]').count()) === 1);
  const missed = await evalPlan(page, () => window.DSA.plan.missedDays());
  check("missed days are the planned days since the last activity", missed[0] === "2027-02-24" && missed[missed.length - 1] === "2027-03-01", missed.join());
  await page.click('[data-testid="wb-rest"]');
  await page.waitForFunction(() => !document.querySelector('[data-testid="welcome-back"]'));
  d = await data(page);
  check("Mark as rest writes rest days and hides the card", missed.every(x => d.daily[x] && d.daily[x].rest));
  check("the rest days show as rest on the calendar", (await evalPlan(page, x => window.DSA.plan.dayStatus(x), missed[1])) === "rest");
  await setTime(page, "2027-03-06T19:00:00", "#/today");               // missed Wed–Fri again
  await page.click('[data-testid="wb-catchup"]');
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/session/cu-20270306");
  check("the catch-up review is a 15-minute session with the review block", (await page.locator('[data-testid="session-step"]').first().getAttribute("data-step")) === "review" && /15 min/.test(await page.locator(".ss-clock-plan").innerText()));
  await finishVia(page, 15);
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
  check("after the catch-up the card is gone", (await page.locator('[data-testid="welcome-back"]').count()) === 0);
  await page.close();
}

// ================================================================ 2. placement, a checkpoint that completes Phase 0, maintenance
{
  const st = state({ placement: { m02: { planned: true, passed: false } } });
  st.sessions = {};
  const ids = ["m01-l1", "m01-l2", "m01-l3", "m01-l4", "m01-diag"];
  ids.forEach((id, i) => { st.sessions[id] = { status: "done", minutes: 60, date: `2027-01-0${4 + i}` }; });
  const { page } = await open(browser, { data: st, time: "2027-01-09T19:00:00" });
  const w = watch(page, "placement"); watched.push(w);
  await go(page, "#/plan");
  const q = await evalPlan(page, () => window.DSA.plan.build().queue.slice(4, 8).map(x => x.id));
  check("a planned placement check sits before its module", q.join() === "m01-diag,pl-m02,m02-l1,m02-l2", q.join());
  await nav(page, "#/session/pl-m02");
  const steps = await page.locator('[data-testid="session-step"]').evaluateAll(els => els.map(e => e.dataset.step));
  check("placement: one trace, one template, one timed problem, the result", steps.join() === "trace,template,problem,result", steps.join());
  check("the template part has a blank editor", (await page.locator('[data-testid="session-editor"] textarea').count()) === 1);
  const pid = await page.locator('[data-testid="session-problem"]').first().getAttribute("data-pid");
  await page.click('[data-testid="start-session"]');
  await page.waitForFunction(() => window.DSA.store.data.sessions["pl-m02"] && window.DSA.store.data.sessions["pl-m02"].status === "partial");
  await pick(page, '[data-testid="self-trace-pass"]');
  await page.waitForFunction(() => window.DSA.store.data.sessions["pl-m02"].steps["trace:pass"] === true);
  await pick(page, '[data-testid="self-template-pass"]');
  await page.waitForFunction(() => window.DSA.store.data.sessions["pl-m02"].steps["template:pass"] === true);
  await page.evaluate(([p]) => window.DSA.sched.recordAttempt({ problem: p, minutes: 9, hint: 0, outcome: "clean", mode: "checkpoint", sessionId: "pl-m02" }), [pid]);
  await show(page, "#/session/pl-m02");
  await page.click('[data-testid="finish-session"]');
  await page.waitForSelector("dialog[open] .ss-pl-sum");
  check("the finish dialog shows the placement passed", /Passed/.test(await page.locator("dialog[open]").innerText()));
  await page.click("dialog[open] .dlg-foot .btn-primary");
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
  let d = await data(page);
  const m02 = ["m02-l1", "m02-l2", "m02-l3", "m02-l4", "m02-l5"].filter(l => d.lessons[l]);
  check("passing marks the module's lessons as tested out and records the placement", d.placement.m02.passed === true && d.placement.m02.at === "2027-01-09" && m02.length >= 4 && m02.every(l => d.lessons[l].testedOut), JSON.stringify(d.placement.m02));
  const nx = await evalPlan(page, () => { const p = window.DSA.plan.build(); return [p.queue.filter(q => q.module === "m02" && q.type === "module").every(q => q.status === "tested-out"), window.DSA.plan.next().id]; });
  check("the plan counts the tested-out lessons as done and moves to M3 (M2 has no practice sessions)", nx[0] && nx[1] === "m03-l1", nx.join());

  // the Phase 0 checkpoint: passing completes the phase with a small celebration
  await page.evaluate(() => window.DSA.store.update(dd => { for (const s of window.DSA.course.sessions()) { if (s.index >= 21) break; if (!dd.sessions[s.id] && s.id !== "m04-cp") dd.sessions[s.id] = { status: "done", minutes: 60, date: "2027-01-09" }; } }, { now: true }));
  await nav(page, "#/session/m04-cp");
  await page.evaluate(() => window.DSA.sched.recordAttempt({ problem: "RS02", minutes: 28, hint: 0, outcome: "clean", mode: "checkpoint", sessionId: "m04-cp" }));
  await show(page, "#/session/m04-cp");
  const cps = await page.locator('[data-testid="session-step"]').evaluateAll(els => els.map(e => e.dataset.step));
  check("the Phase 0 checkpoint: test, timed problem, write-up, recorded explanation, result", cps.join() === "review,test,problems,writeup,explain,result", cps.join());
  await page.fill('[data-testid="session-writeup"]', "Six questions, the invariant, O(n), tests chosen before running.");
  await page.click('[data-testid="finish-session"]');
  await page.waitForSelector("dialog[open] #fin-pass");
  check("every timed problem solved: the pass box is ticked", await page.isChecked("dialog[open] #fin-pass"));
  await page.click("dialog[open] .dlg-foot .btn-primary");
  await page.waitForSelector("dialog[open] .ss-celebrate");
  check("the phase celebration appears", /Phase 0 complete/.test(await page.locator("dialog[open]").innerText()));
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector(".ss-celebrate span[style]")).animationName);
  check("the celebration respects reduced motion (no animation)", anim === "none", anim);
  await page.click("dialog[open] .dlg-foot .btn-primary");
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
  d = await data(page);
  check("the checkpoint is passed and the write-up is in Notes", d.sessions["m04-cp"].passed === true && /invariant/.test(d.notes["m04-cp"] || ""));
  check("Phase 0 is complete", await evalPlan(page, () => window.DSA.plan.phaseComplete(0)));

  // maintenance mode after marking every module session done
  await page.evaluate(() => window.DSA.store.update(dd => { for (const s of window.DSA.course.sessions()) if (!dd.sessions[s.id] || dd.sessions[s.id].status !== "done") dd.sessions[s.id] = { status: "done", minutes: 60, date: "2027-01-12" }; }, { now: true }));
  await setTime(page, "2027-01-13T19:00:00", "#/today");               // Wednesday
  check("Today shows the maintenance plan", (await page.locator('[data-testid="maintenance-plan"]').count()) === 1);
  const mt = await evalPlan(page, () => { const p = window.DSA.plan.build(); const w = window.DSA.plan.week(p.todayWeek + 1); return { mode: p.mode, items: w.items.map(it => it.type + ":" + window.DSA.util.dayKey(it.date)) }; });
  check("next week: 3 maintenance sessions (fresh problems, the weekly session, retry and repair)", mt.mode === "maintenance" && mt.items.join() === "maintenance:wed,weekly:sat,repair:sat", JSON.stringify(mt));
  await setTime(page, "2027-01-20T19:00:00", "#/today");
  const mx = await page.locator('[data-testid="today-session"]').first().getAttribute("data-id");
  check("Wednesday in maintenance mode: a fresh-problems session", /^mx-\d+-1$/.test(mx), mx);
  await page.click('[data-testid="start-session"]');
  await page.waitForFunction(() => /#\/session\/mx-/.test(document.querySelector("main").getAttribute("data-rendered")));
  const fr = await page.locator('[data-testid="session-problem"]').count();
  check("it offers two fresh problems", fr === 2, fr);
  await page.close();
}

// ================================================================ 3. calendar and agenda, Progress, log, atlas (seeded state)
{
  const { page } = await open(browser, { data: seeded(), time: "2027-04-14T19:00:00" });
  const w = watch(page, "seeded"); watched.push(w);
  await go(page, "#/plan");
  check("the month calendar is shown on wide screens", await page.locator('[data-testid="plan-calendar"]').isVisible() && !(await page.locator('[data-testid="plan-agenda"]').isVisible()));
  const sts = await page.locator('[data-testid="cal-day"]').evaluateAll(els => Array.from(new Set(els.map(e => e.dataset.status))).sort());
  check("the calendar shows done, partial, missed, today and planned days", ["done", "missed", "planned", "today"].every(s => sts.includes(s)), sts.join());
  await page.click('[data-testid="cal-day"][data-date="2027-04-10"]');
  check("choosing a day shows its sessions", /Saturday, 10 April 2027/.test(await page.locator('[data-testid="cal-details"]').innerText()) && (await page.locator('[data-testid="cal-details"] [data-testid="plan-item"]').count()) === 2);
  await page.keyboard.press("ArrowRight");
  check("arrow keys move between days", (await page.evaluate(() => document.activeElement.dataset.date)) === "2027-04-11");
  await page.click('[data-testid="cal-next"]');
  check("next month", /May 2027/.test(await page.locator("#pc-month").innerText()));
  const sec = await evalPlan(page, () => window.DSA.plan.build().second);
  check("milestones list the checkpoints and the mock count", (await page.locator('[data-testid="plan-milestones"] tbody tr').count()) === 8 && new RegExp(`${sec.mock} mocks.*${sec.oa} OA simulations`).test(await page.locator('[data-testid="mock-count"]').innerText()) && sec.mock >= 6 && sec.oa >= 4, JSON.stringify(sec));
  await page.setViewportSize({ width: 390, height: 844 });
  check("phones get the agenda instead of the calendar", await page.locator('[data-testid="plan-agenda"]').isVisible() && !(await page.locator('[data-testid="plan-calendar"]').isVisible()));
  const before = await page.locator(".pa-day").count();
  await page.click('[data-testid="agenda-more"]');
  check("the agenda shows two more weeks", (await page.locator(".pa-day").count()) > before);
  await page.setViewportSize({ width: 1440, height: 900 });

  await nav(page, "#/progress");
  const M = await page.evaluate(() => ({ r: window.DSA.metrics.retention(), t: window.DSA.metrics.timeToSolve(), m: window.DSA.metrics.patternsMastered(), ready: window.DSA.metrics.readiness().value }));
  const pctTxt = v => Math.round(100 * v) + "%";
  check("the headline: delayed retention", (await page.locator('[data-testid="ret-idea"]').innerText()) === pctTxt(M.r.idea.rate) && (await page.locator('[data-testid="ret-code"]').innerText()) === pctTxt(M.r.code.rate), `${M.r.idea.rate} ${M.r.code.rate}`);
  check("the headline: patterns mastered and time to solve", (await page.locator('[data-testid="patterns-mastered"]').innerText()) === String(M.m) && (await page.locator('[data-testid="tts-median"]').innerText()) === String(Math.round(M.t.median)));
  const charts = await page.locator('[data-testid="chart"]').evaluateAll(els => els.map(e => e.dataset.chart));
  check("charts: time to solve, retention, hints, Pareto, mocks, OA, minutes", ["tts", "ret", "hints", "pareto", "mocks", "oas", "minutes"].every(c => charts.includes(c)), charts.join());
  check("every chart is an image with a text label", await page.locator('[data-testid="chart"] svg.ch-svg').evaluateAll(els => els.every(s => s.getAttribute("role") === "img" && s.getAttribute("aria-label").length > 20)));
  await page.click('[data-chart="tts"] [data-testid="table-toggle"]');
  check("the data table toggle shows the table", await page.locator("#tbl-tts").isVisible() && (await page.locator('[data-chart="tts"] [data-testid="table-toggle"]').getAttribute("aria-expanded")) === "true");
  check("readiness shows the formula and its parts", /readiness = 30% × share of Tier 1–2 patterns mastered/.test(await page.locator('[data-testid="readiness"]').innerText()) && new RegExp(M.ready + "%").test(await page.locator('[data-testid="readiness"]').innerText()));
  check("the 12-week heatmap has 84 labelled cells", (await page.locator('[data-testid="heatmap"] .heat[aria-label]').count()) === 84);
  await page.click('[data-testid="open-report"]');
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/progress/report");
  check("the P4 report lists mocks, OAs and contests", /Mock interviews \(2\)/.test(await page.locator("main").innerText()) && /OA simulations \(1\)/.test(await page.locator("main").innerText()) && /Contests \(2\)/.test(await page.locator("main").innerText()));
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-testid="report-download"]')]);
  check("the report downloads as one HTML page", /^interview-record-2027-04-14\.html$/.test(dl.suggestedFilename()));
  await page.emulateMedia({ media: "print" });
  check("printing hides the buttons", !(await page.locator('[data-testid="report-print"]').isVisible()));
  await page.emulateMedia({ media: "screen" });

  await nav(page, "#/log");
  const n0 = (await data(page)).attempts.length;
  check("the attempt log shows the count", new RegExp(`${n0} attempts`).test(await page.locator('[data-testid="log-count"]').innerText()));
  await page.selectOption("#lf-outcome", "failed");
  const failed = (await data(page)).attempts.filter(a => a.outcome === "failed").length;
  check("filtering by outcome", new RegExp(`^${failed} of ${n0}`).test(await page.locator('[data-testid="log-count"]').innerText()), await page.locator('[data-testid="log-count"]').innerText());
  await page.click('.lg-clear');
  const firstId = await page.locator('[data-testid="log-edit"]').first().getAttribute("data-id");
  await page.locator('[data-testid="log-edit"]').first().click();
  await page.fill("dialog[open] #ed-min", "21");
  await page.selectOption("dialog[open] #ed-def", "overflow");
  await page.click("dialog[open] .dlg-foot .btn-primary");
  await page.waitForFunction(id => { const a = window.DSA.store.data.attempts.find(x => x.id === id); return a && a.minutes === 21 && a.defect === "overflow"; }, firstId);
  check("editing an attempt saves it", true);
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/log");
  const delId = await page.locator('[data-testid="log-delete"]').first().getAttribute("data-id");
  await page.locator('[data-testid="log-delete"]').first().click();
  await page.waitForSelector("dialog[open]");
  check("deleting asks for confirmation", /Delete this attempt\?/.test(await page.locator("dialog[open]").innerText()));
  await page.click("dialog[open] .dlg-foot .btn-danger");
  await page.waitForFunction(id => !window.DSA.store.data.attempts.some(x => x.id === id), delId);
  check("the attempt and its pending retries are deleted", !(await data(page)).retries.some(r => r.attempt === delId && !r.status));
  let parts = 0;
  for (const t of ["due-list", "retry-calendar", "backlog"]) parts += await page.locator(`[data-testid="${t}"]`).count();
  check("the log has the due list, retry calendar, backlog and Pareto", parts === 3 && (await page.locator('[data-chart="log-pareto"]').count()) === 1, parts);
  await page.fill("#ct-name", "Weekly Contest 440");
  await page.fill("#ct-rating", "1620");
  await page.click('[data-testid="contest-add"]');
  check("a contest is added", (await data(page)).contests.some(c => c.name === "Weekly Contest 440" && c.rating === 1620));

  await nav(page, "#/atlas");
  const tiles = await page.locator('[data-testid="atlas-tile"]').count();
  const pats = await page.evaluate(() => window.DSA.C.outline.patterns.length);
  check("the atlas has a tile for every pattern", tiles === pats, `${tiles} of ${pats}`);
  await page.click('[data-testid="atlas-filter-status-retained"]');
  const ret = await page.locator('[data-testid="atlas-tile"]').evaluateAll(els => els.map(e => e.dataset.status));
  check("filtering by status", ret.length > 0 && ret.every(s => s === "retained"), ret.length);
  await nav(page, "#/atlas/binary-search");
  check("a pattern page: status, lessons, problems and bugs", (await page.locator('[data-testid="atlas-pattern"]').count()) === 1 && (await page.locator("main table").count()) >= 1 && /The binary search that could run forever/.test(await page.locator('[data-testid="atlas-bugs"]').innerText()));
  await page.close();
}

// ================================================================ 4. a bug lesson round trip
{
  const { page } = await open(browser, { data: state(), time: "2027-01-06T19:00:00" });
  const w = watch(page, "bugs"); watched.push(w);
  await go(page, "#/bugs/lc34-midpoint");
  for (let i = 0; i < 4; i++) {
    const ta = page.locator(`#bl-p-${i}`);
    check(`step ${i + 1}: Reveal waits for a prediction`, await page.locator(`.bg-step[data-step="${i}"] [data-testid="bug-reveal"]`).isDisabled());
    await ta.fill(i === 1 ? "mid = 0, outside [2, 3]; left becomes 0" : "my prediction");
    await page.click(`.bg-step[data-step="${i}"] [data-testid="bug-reveal"]`);
    await page.click(`.bg-step[data-step="${i}"] [data-testid="${i === 2 ? "bug-match-no" : "bug-match-yes"}"]`);
    if (i === 1) check("step 2 is marked as the first wrong state", /First wrong state/.test(await page.locator('.bg-step[data-step="1"]').innerText()) && /mid = 0: outside \[2, 3\]/.test(await page.locator('.bg-step[data-step="1"]').innerText()));
    await page.click('[data-testid="bug-next"]');
  }
  check("the summary shows the first wrong state, the fix and the score", await page.locator('[data-testid="bug-summary"]').isVisible() && /3 of 4/.test(await page.locator("#bl-score").innerText()) && /left \+ \(right - left\) \/ 2/.test(await page.locator('[data-testid="bug-summary"]').innerText()));
  await page.click('[data-testid="bug-add-card"]');
  await page.waitForSelector('[data-testid="bug-in-deck"]');
  let d = await data(page);
  const uc = d.userCards.find(c => c.source === "P0034");
  check("the lesson joins the review deck", !!uc && !!d.cards[uc.id] && d.cards[uc.id].due === "2027-01-07" && /first wrong state/i.test(uc.front));
  check("the review deck can read the card", await page.evaluate(id => !!window.DSA.sched.cardText(id), uc.id));
  check("the replay mounts the binary search lab", await page.locator('[data-testid="bug-replay"]').count() === 1);
  await page.click('[data-testid="bug-replay"] summary');
  await page.waitForSelector("#bl-widget .wg");
  check("the bug replay widget is shown", true);

  // the builder: a new lesson from his own bug, then edit and delete it
  await nav(page, "#/bugs/new");
  await page.click('[data-testid="bf-save"]');
  check("the builder checks the required fields", (await page.locator("#bug-form .has-error").count()) >= 4);
  await page.fill("#bf-title", "The window that never shrank");
  await page.fill("#bf-problem", "3");
  await page.selectOption("#bf-defect", "update-order");
  await page.fill("#bf-line", "while (seen.contains(c)) right++;");
  await page.fill("#bf-input", "s = \"abba\"");
  await page.fill("#bf-expected", "2");
  await page.fill("#bf-observed", "StringIndexOutOfBoundsException");
  await page.fill("#bf-first", "At right = 2 the loop moves right instead of left, so the window grows past the repeat.");
  await page.fill("#bf-cause", "The shrink step moved the wrong pointer.");
  await page.fill("#bf-fix", "while (seen.contains(c)) seen.remove(s.charAt(left++));");
  await page.fill("#bf-test", "\"abba\" separates them: 2 against an exception.");
  await page.fill("#bs-state-0", "left = 0, right = 1, seen = {a, b}");
  await page.fill("#bs-q-0", "c = 'b' is in seen. Which pointer should move?");
  await page.fill("#bs-a-0", "left: shrink from the left until 'b' leaves the window.");
  await page.fill("#bs-state-1", "left = 0, right = 2, seen = {a, b}");
  await page.fill("#bs-q-1", "What does the buggy loop do now?");
  await page.fill("#bs-a-1", "It moves right past the end: the first wrong state.");
  await page.check("#bs-w-1");
  await page.click('[data-testid="bf-add-step"]');
  check("adding a step", (await page.locator("[data-step-index]").count()) === 3);
  await page.click('[data-act="remove"][data-i="2"]');
  await page.click('[data-testid="bf-save"]');
  await page.waitForFunction(() => /^#\/bugs\/bug-/.test(document.querySelector("main").getAttribute("data-rendered") || ""));
  d = await data(page);
  const b = d.bugLessons[0];
  check("saving makes the lesson with its card", d.bugLessons.length === 1 && b.problem === "P0003" && b.steps.length === 2 && b.steps[1].wrong === true && !!d.cards[b.card] && d.userCards.some(c => c.id === b.card));
  await page.fill("#bl-p-0", "left moves");
  await page.click('.bg-step[data-step="0"] [data-testid="bug-reveal"]');
  check("the new lesson steps through", /shrink from the left/.test(await page.locator('.bg-step[data-step="0"]').innerText()));
  await page.click('[data-testid="bug-edit"]');
  await page.waitForFunction(() => /\/edit$/.test(document.querySelector("main").getAttribute("data-rendered")));
  await page.fill("#bf-title", "The window that never shrank (LC 3)");
  await page.click('[data-testid="bf-save"]');
  await page.waitForFunction(() => /^#\/bugs\/bug-[^/]+$/.test(document.querySelector("main").getAttribute("data-rendered") || ""));
  d = await data(page);
  check("editing updates the lesson and its card", d.bugLessons[0].title === "The window that never shrank (LC 3)" && /\(LC 3\)/.test(d.userCards.find(c => c.id === d.bugLessons[0].card).front));
  await nav(page, "#/atlas/sliding-window");
  check("the atlas shows the learner's bug lesson on its pattern", /The window that never shrank/.test(await page.locator('[data-testid="atlas-bugs"]').innerText()));
  await nav(page, "#/bugs/" + d.bugLessons[0].id);
  await page.click('[data-testid="bug-delete"]');
  await page.click("dialog[open] .dlg-foot .btn-danger");
  await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/bugs");
  d = await data(page);
  check("deleting removes the lesson and its card", d.bugLessons.length === 0 && !d.userCards.some(c => /never shrank/.test(c.front)));
  await page.close();
}

// ================================================================ 5. the inline drill, and "continue" on the Welcome-back card
{
  const st = state();
  st.sessions = {};
  const ids = ["m01-l1", "m01-l2", "m01-l3", "m01-l4", "m01-diag", "m02-l1"];
  ids.forEach((id, i) => { st.sessions[id] = { status: "done", minutes: 60, date: `2027-01-0${4 + i}` }; });
  const { page } = await open(browser, { data: st, time: "2027-01-09T10:00:00" });
  const w = watch(page, "drill"); watched.push(w);
  await go(page, "#/today");
  const hasDrillRoute = await page.evaluate(() => window.DSA.router.routes().includes("drill"));
  if (!hasDrillRoute) {
    // sample statement-to-pattern cards for this page only (COURSE.drills is empty in this build)
    await page.evaluate(() => {
      const pats = ["method", "java", "bits", "complexity"];
      window.DSA.C.drills = { patternCards: Array.from({ length: 10 }, (_, i) => ({ id: "t" + i, module: "m01", statement: `Sample statement ${i + 1}: count the ways to choose.`, constraints: "n ≤ 10^5", pattern: pats[i % 4], alternatives: [], complexity: i % 2 ? "O(n)" : "O(n log n)", cue: "The cue that should have triggered it." })) };
    });
    await nav(page, "#/session/wk-1");
    check("without #/drill, 8 cards run inline in the weekly session", (await page.locator('[data-testid="inline-drill"]').count()) === 1);
    let right = 0, total = 0;
    for (let i = 0; i < 8 && !(await page.locator('[data-testid="drill-score"]').count()); i++) {
      total++;
      const card = await page.evaluate(() => { const q = document.querySelector(".ss-drill-q"); return q && q.textContent; });
      const c = await page.evaluate(t => window.DSA.C.drills.patternCards.find(x => t.startsWith(x.statement)), card);
      const good = i % 2 === 0;
      await page.selectOption("#dr-pat", good ? c.pattern : (c.pattern === "java" ? "bits" : "java"));
      await page.fill("#dr-cx", c.complexity.replace(/^O\((.*)\)$/, "$1"));
      await page.click('[data-testid="drill-check"]');
      if (good) right++;
      await page.click('[data-testid="drill-check"]');          // Next card / See the score
    }
    await page.waitForSelector('[data-testid="drill-score"]');
    const rec = (await data(page)).sessions["wk-1"];
    check("the inline drill uses the covered patterns' cards (8 at most), scores pattern and complexity, and saves the result", rec && rec.drill && rec.drill.total === total && total === 6 && rec.drill.right === right, JSON.stringify([rec && rec.drill, total]));
    await show(page, "#/session/wk-1");
    check("the drill step ticks itself", (await page.locator('[data-testid="session-step"][data-step="drill"]').getAttribute("data-done")) === "true");
  } else {
    await nav(page, "#/session/wk-1");
    check("a registered #/drill screen gets the link to the week's set instead of the inline cards", (await page.locator('[data-testid="drill-link"]').getAttribute("href")) === "#/drill/weekly-1" && (await page.locator('[data-testid="inline-drill"]').count()) === 0);
  }
  // Welcome back: continue starts the next session and the card stays away today
  await page.clock.setSystemTime(new Date("2027-01-14T19:00:00"));
  await show(page, "#/today");
  check("a gap shows the Welcome-back card", (await page.locator('[data-testid="welcome-back"]').count()) === 1);
  await page.click('[data-testid="wb-continue"]');
  await page.waitForFunction(() => /^#\/session\/m02-l2$/.test(document.querySelector("main").getAttribute("data-rendered") || ""));
  check("Continue opens the next session, started", (await data(page)).sessions["m02-l2"].status === "partial");
  await nav(page, "#/today");
  check("after Continue the card does not come back today", (await page.locator('[data-testid="welcome-back"]').count()) === 0 && (await data(page)).daily["2027-01-14"].back === true);
  await page.close();
}

// ================================================================ 6. choices stay fixed without Start session; the log's search debounce
{
  const { page } = await open(browser, { data: seeded(), time: "2027-04-17T10:00:00" });     // Saturday of week 15
  const w = watch(page, "stable"); watched.push(w);
  await go(page, "#/plan");
  await nav(page, "#/session/wk-15");                      // opened from the plan: not started
  const first = await page.locator('[data-testid="session-problem"]').evaluateAll(els => els.map(e => e.dataset.pid));
  await page.evaluate(p => window.DSA.sched.recordAttempt({ problem: p, minutes: 30, hint: 0, outcome: "clean", mode: "weekly", sessionId: "wk-15" }), first[0]);
  await show(page, "#/session/wk-15");
  const again = await page.locator('[data-testid="session-problem"]').evaluateAll(els => els.map(e => e.dataset.pid));
  check("a weekly set opened without Start session keeps its problems after an attempt", again.join() === first.join(), `${first.join()} → ${again.join()}`);
  await page.check("#ck-review");
  check("ticking a step freezes the set", (await data(page)).sessions["wk-15"].problems.join() === first.join());
  await nav(page, "#/session/rp-15");
  const v1 = await page.locator('[data-step="variant"] [data-testid="session-problem"]').getAttribute("data-pid").catch(() => null);
  if (v1) {
    await page.evaluate(p => window.DSA.sched.recordAttempt({ problem: p, minutes: 20, hint: 0, outcome: "clean", mode: "practice", sessionId: "rp-15" }), v1);
    await show(page, "#/session/rp-15");
    const v2 = await page.locator('[data-step="variant"] [data-testid="session-problem"]').getAttribute("data-pid");
    check("the repair variant stays the same after its attempt, and its step ticks", v2 === v1 && (await page.locator('[data-step="variant"]').getAttribute("data-done")) === "true", `${v1} → ${v2}`);
  } else check("the repair session offers a variant or a drill", (await page.locator('[data-step="variant"]').count()) === 1);
  await nav(page, "#/log");
  await page.fill("#lf-q", "two");
  await nav(page, "#/today");                              // leave within the 150 ms debounce
  await page.waitForTimeout(300);
  check("leaving the log while typing raises no error", !w.errors.length, w.errors.join(" | "));
  await page.close();
}

const errors = watched.flatMap(w => w.errors), requests = watched.flatMap(w => w.requests);
check("no console errors or warnings", errors.length === 0, errors.slice(0, 5).join(" | "));
check("no network requests", requests.length === 0, requests.slice(0, 5).join(" | "));
await browser.close();
process.exit(summary() ? 1 : 0);
