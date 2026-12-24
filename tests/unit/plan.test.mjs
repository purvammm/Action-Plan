// Unit tests for DSA.plan (src/app/plan/plan.js) and DSA.metrics (src/app/plan/metrics.js).
// Run: node tests/unit/plan.test.mjs   (no dependencies; exits 1 on failure)
// The browser files are plain scripts, so they run here in a vm context with a stub window, the
// real core.js and schedulers, and the real course outline, taxonomy, problem pages and extras.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const imp = rel => import(pathToFileURL(path.join(ROOT, rel)).href);

// ------------------------------------------------------------------ the course
const outline = await imp("src/content/outline.js");
const taxonomy = await imp("src/content/taxonomy.js");
const extras = (await imp("src/content/extras.js")).default;
const problems = {};
for (const f of fs.readdirSync(path.join(ROOT, "src/content/problems")).filter(f => f.endsWith(".js")).sort()) {
  const p = (await imp("src/content/problems/" + f)).default;
  if (p && p.id) problems[p.id] = { id: p.id, source: p.source, title: p.title, difficulty: p.difficulty, tier: p.tier, minutes: p.minutes, patterns: p.patterns, module: p.module };
}
problems.CSES1068 = Object.assign({}, problems.CSES1068, { harness: { kind: "stdin" } });
const COURSE = {
  meta: { dev: true },
  outline: { phases: outline.phases, modules: outline.modules, patterns: outline.patterns, originals: outline.originals, paces: outline.paces, weeklyRotation: outline.weeklyRotation },
  taxonomy: Object.assign({}, taxonomy), problems, extras, modules: {}, drills: {}, interview: {},
  assessments: { finalOA: { id: "m28-oa", problems: ["RS35", "RS36", "CSES1619"] }, heldBack: ["RS31", "RS32", "RS33", "RS34", "CSES1084", "CSES1633", "CSES1666"] }
};

function load() {
  const window = {};
  const context = vm.createContext({ window, console, Intl, Date, Math, JSON, Map, Set, WeakMap, Array, Object, String, Number, Error, structuredClone, isFinite, Infinity });
  for (const f of ["src/app/core.js", "src/app/plan/cards.js", "src/app/plan/retries.js", "src/app/plan/metrics.js", "src/app/plan/plan.js"]) vm.runInContext(read(f), context, { filename: f });
  const DSA = window.DSA;
  DSA.C = COURSE;
  return DSA;
}
const DSA = load();
const PP = DSA.plan.pure, MP = DSA.metrics.pure, U = DSA.util, SP = DSA.sched.pure;
const plain = v => JSON.parse(JSON.stringify(v));
const MON = "2027-01-04";                                   // a Monday
const state = (over = {}) => {
  const s = Object.assign({ pace: "standard", custom: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 1 }, weeklyDay: "sat", quietWeeks: [], interviewDate: null, interviewWeeks: 4, maintenancePerWeek: 3 }, over.settings);
  return Object.assign({ profile: { name: "Purvam", startDate: MON, onboarded: true }, sessions: {}, lessons: {}, placement: {}, quizzes: {}, cards: {}, userCards: [], problems: {}, attempts: [], retries: [], insights: {}, bugLessons: [], mocks: [], oas: [], contests: [], daily: {} }, over, { settings: s });
};
const build = (data, today = MON, opts) => PP.build(data, COURSE, today, opts);
const moduleIds = () => outline.modules.flatMap(m => m.sessions);
/** Marks the first n module sessions done, one per day from `from`. */
function doneFirst(data, n, from = MON, perDay = 1) {
  const ids = moduleIds().slice(0, n);
  ids.forEach((id, i) => { const date = U.addDays(from, Math.floor(i / perDay)); data.sessions[id] = { status: "done", minutes: 60, date, finishedAt: date + "T19:00:00.000Z" }; });
  return data;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ------------------------------------------------------------------ the queue and the paces
test("the queue holds the 175 module sessions in outline order", () => {
  const p = build(state());
  assert.equal(p.total, 175);
  assert.equal(p.mid, 88);
  assert.deepEqual(plain(p.queue.map(q => q.id)), moduleIds());
  assert.equal(PP.next(p).id, "m01-l1");
  assert.equal(p.mode, "course");
});

test("paces give about 29, 44 and 18 weeks (6, 4 and 10 module slots a week)", () => {
  const want = { standard: [29, 6], light: [44, 4], intensive: [18, 10] };
  for (const [pace, [weeks, slots]] of Object.entries(want)) {
    const p = build(state({ settings: { pace } }));
    assert.equal(p.shape.moduleSlots, slots, pace + " module slots");
    assert.ok(Math.abs(p.weeksExact - weeks) <= 0.75, `${pace}: ${p.weeksExact.toFixed(2)} weeks, expected about ${weeks}`);
    assert.ok(Math.abs(p.weeks - weeks) <= 1, `${pace}: rounded ${p.weeks}`);
  }
  assert.equal(build(state()).finish, "2027-07-26");      // Standard: 29 weeks of 6, then the Monday of week 30
});

test("every week has one weekly and one retry-and-repair session on the weekly day, at all three paces", () => {
  for (const pace of ["light", "standard", "intensive"]) {
    const p = build(state({ settings: { pace } }));
    for (let n = 1; n <= p.finishWeek; n++) {
      const w = PP.week(p, n);
      const wk = w.items.filter(it => it.type === "weekly"), rp = w.items.filter(it => it.type === "repair");
      assert.equal(wk.length, 1, `${pace} week ${n}: weekly sessions`);
      assert.equal(rp.length, 1, `${pace} week ${n}: repair sessions`);
      assert.equal(wk[0].id, "wk-" + n);
      assert.equal(rp[0].id, "rp-" + n);
      assert.equal(U.dayKey(wk[0].date), "sat");
      assert.equal(wk[0].date, rp[0].date);
      const modules = w.items.filter(it => it.type === "module");
      if (n < p.finishWeek) assert.equal(modules.length, p.shape.moduleSlots, `${pace} week ${n}: module sessions`);
      assert.ok(modules.every(it => U.dayKey(it.date) !== "sat" || pace === "custom"), "no module session on the weekly day at a named pace");
    }
  }
});

test("the weekly day can move: the weekly and repair sessions follow it", () => {
  const p = build(state({ settings: { weeklyDay: "sun" } }));
  const w = PP.week(p, 3);
  assert.equal(U.dayKey(w.items.find(it => it.type === "weekly").date), "sun");
  assert.equal(w.items.filter(it => it.type === "module").length, 6);
  assert.equal(w.items.filter(it => it.type === "module" && U.dayKey(it.date) === "sat").length, 1);
});

test("weekly type: a mixed set until 88 module sessions are done, then mock, OA simulation, mock, mixed", () => {
  const p = build(state());
  const types = [];
  for (let n = 1; n <= p.finishWeek; n++) { const f = p.byWeek.get(n); types.push([n, f.count, f.weeklyType]); }
  const firstSecond = types.find(([, c]) => c >= 88);
  assert.ok(types.filter(([, c]) => c < 88).every(([, , t]) => t === "mixed"));
  const second = types.filter(([n, c]) => c >= 88 && n < p.finishWeek || (n === p.finishWeek && c < 175 && c >= 88));
  assert.deepEqual(plain(second.slice(0, 5).map(x => x[2])), ["mock", "oa", "mock", "mixed", "mock"]);
  assert.equal(firstSecond[0], 15);
});

test("Standard: the second half holds at least 6 mocks and 4 OA simulations, topping up when it is short", () => {
  const p = build(state());
  assert.ok(p.second.mock >= 6, "mocks " + p.second.mock);
  assert.ok(p.second.oa >= 4, "OAs " + p.second.oa);
  assert.deepEqual(plain(p.shortfall), { mock: 0, oa: 0 });
  // ahead of schedule: 150 sessions done in the first 10 weeks leaves a short second half
  const data = doneFirst(state(), 150, MON, 2);
  const q = build(data, "2027-03-29");
  assert.ok(q.second.oa >= 4 || q.shortfall.oa > 0, "OAs are topped up or carried");
  assert.ok(q.second.mock + q.shortfall.mock >= 6 && q.second.oa + q.shortfall.oa >= 4);
  assert.ok(q.frames.some(f => f.toppedUp), "a mixed set became a mock or an OA simulation");
});

test("Intensive: the second half is short of mocks and OA simulations, and the shortfall opens maintenance mode", () => {
  const p = build(state({ settings: { pace: "intensive" } }));
  const total = p.shortfall.mock + p.shortfall.oa;
  assert.ok(total > 0, "a shortfall exists at the Intensive pace");
  assert.ok(p.second.mock < 6 || p.second.oa < 4);
  assert.equal(p.second.mock + p.shortfall.mock, 6);
  assert.equal(p.second.oa + p.shortfall.oa, 4);
  const maint = p.frames.filter(f => f.maintenance).slice(0, total);
  assert.equal(maint.length, total);
  assert.ok(maint.every(f => f.carry && (f.weeklyType === "mock" || f.weeklyType === "oa")));
  assert.equal(maint.filter(f => f.weeklyType === "oa").length, p.shortfall.oa);
  assert.equal(maint[0].n, p.finishWeek + 1);
});

test("a quiet week uses the Light pace and keeps its weekly and repair sessions", () => {
  const normal = build(state());
  const quietMonday = U.addDays(MON, 14);                     // week 3
  const p = build(state({ settings: { quietWeeks: [U.addDays(quietMonday, 3)].map(U.weekStart) } }));
  const w = PP.week(p, 3);
  assert.ok(w.quiet);
  assert.equal(w.items.filter(it => it.type === "module").length, 4);
  assert.deepEqual(plain(w.items.filter(it => it.type === "module").map(it => U.dayKey(it.date))), ["mon", "wed", "fri", "sun"]);
  assert.equal(w.items.filter(it => it.type === "weekly" || it.type === "repair").length, 2);
  assert.ok(p.finish > normal.finish, "the finish date moves later");
  assert.equal(PP.week(p, 2).items.filter(it => it.type === "module").length, 6);
});

test("custom pace: sessions per day and rest days", () => {
  const custom = { mon: 2, tue: 0, wed: 2, thu: 0, fri: 1, sat: 3, sun: 0 };
  const p = build(state({ settings: { pace: "custom", custom } }));
  assert.equal(p.shape.moduleSlots, 6);
  const w = PP.week(p, 2);
  const days = w.days.map(d => [d.key, d.items.map(it => it.type)]);
  assert.deepEqual(plain(days), [["mon", ["module", "module"]], ["tue", []], ["wed", ["module", "module"]], ["thu", []], ["fri", ["module"]], ["sat", ["weekly", "repair", "module"]], ["sun", []]]);
  assert.equal(PP.plannedOn(p, U.addDays(w.start, 1)), 0, "Tuesday is a rest day");
  // a custom week with no module slots never finishes: the plan says so instead of looping
  const z = build(state({ settings: { pace: "custom", custom: { mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 2, sun: 0 } } }));
  assert.ok(z.stalled);
  assert.equal(z.finish, null);
});

test("projected dates: done sessions keep their dates, unfinished ones are laid out from today, and move when the pace changes", () => {
  const data = doneFirst(state(), 10, MON);                  // ten done, one a day in the first 10 days
  const today = "2027-01-20";                                // a Wednesday in week 3, with a gap
  const p = build(data, today);
  assert.equal(p.byId.get("m01-l1").date, MON);
  assert.equal(p.byId.get("m02-l5").date, U.addDays(MON, 9));
  const next = PP.next(p);
  assert.equal(next.id, moduleIds()[10]);
  assert.equal(next.date, today, "the next session is due today, not in the past");
  const ints = build(Object.assign({}, data, { settings: Object.assign({}, data.settings, { pace: "intensive" }) }), today);
  assert.ok(ints.finish < p.finish, "Intensive finishes earlier");
  const light = build(Object.assign({}, data, { settings: Object.assign({}, data.settings, { pace: "light" }) }), today);
  assert.ok(light.finish > p.finish, "Light finishes later");
  assert.equal(ints.byId.get("m01-l1").date, MON, "done dates do not move");
  const twelfth = moduleIds()[12];
  assert.notEqual(ints.byId.get(twelfth).date, p.byId.get(twelfth).date, "a later session's projected date moves");
});

test("a session done today uses today's slot, so the next one moves to tomorrow", () => {
  const today = "2027-01-05";                                // Tuesday of week 1
  const data = doneFirst(state(), 1, MON);
  let p = build(data, today);
  assert.equal(PP.next(p).date, today);
  data.sessions[moduleIds()[1]] = { status: "done", minutes: 55, date: today };
  p = build(data, today);
  assert.equal(PP.next(p).id, moduleIds()[2]);
  assert.equal(PP.next(p).date, "2027-01-06");
  const t = PP.today(p);
  assert.deepEqual(plain(t.items.map(it => [it.id, it.status])), [[moduleIds()[1], "done"]]);
  assert.equal(t.day, 2);
  assert.equal(t.week, 1);
});

test("today() on Saturday lists the weekly session and retry and repair; projected() follows the calendar contract", () => {
  const p = build(state(), "2027-01-09");
  const t = PP.today(p);
  assert.deepEqual(plain(t.items.map(it => it.id)), ["wk-1", "rp-1"]);
  assert.equal(t.items[0].sub, "mixed");
  assert.equal(t.items[0].minutes + t.items[1].minutes, 120, "the Saturday pair fills two hours");
  assert.equal(t.items[1].minutes, 50);
  const ev = PP.projected(p, { from: "2027-01-09" });
  assert.ok(ev.length > 200);
  for (const k of ["id", "type", "kind", "title", "date", "minutes", "done"]) assert.ok(k in ev[0], "event has " + k);
  assert.ok(ev.every(e => e.date >= "2027-01-09"));
  assert.ok(ev.some(e => e.type === "maintenance"), "maintenance sessions are projected after the last module session");
});

test("interview mode: the last weeks before the interview date halve the module slots and add mocks, OAs, mixed sets and revision", () => {
  const iv = "2027-04-14";                                   // a Wednesday in week 15
  const p = build(state({ settings: { interviewDate: iv, interviewWeeks: 4 } }));
  const ivWeeks = p.frames.filter(f => f.interview).map(f => f.n);
  assert.deepEqual(plain(ivWeeks), [12, 13, 14, 15]);
  for (const n of ivWeeks.slice(0, 3)) {
    const w = PP.week(p, n);
    assert.equal(w.items.filter(it => it.type === "module").length, 3, "week " + n);
    assert.equal(w.items.filter(it => it.type === "interview").length, 3, "week " + n);
    assert.equal(w.items.filter(it => it.type === "weekly").length, 1);
  }
  // the interview week itself: interview sessions only up to the interview day (Wednesday)
  const last = PP.week(p, 15);
  assert.deepEqual(plain(last.items.filter(it => it.type === "interview").map(it => it.date)), ["2027-04-13"]);
  assert.ok(last.items.filter(it => it.type === "interview").every(it => it.date <= iv));
  assert.equal(last.items.filter(it => it.type === "module").length, 5);
  const subs = p.items.filter(it => it.type === "interview").map(it => it.sub);
  assert.deepEqual(plain(subs.slice(0, 4)), ["mock", "oa", "mixed", "revision"]);
  assert.ok(p.items.find(it => it.type === "interview").id.startsWith("iv-12-"));
  assert.equal(PP.week(p, 11).items.filter(it => it.type === "module").length, 6);
  assert.ok(p.finish > build(state()).finish, "fewer new topics before the interview: the course ends later");
  assert.ok(PP.today(build(state({ settings: { interviewDate: iv } }), "2027-04-12")).interview.active);
});

test("maintenance mode after the last module session: retries and cards, a weekly mixed set or mock, fresh problems", () => {
  const data = doneFirst(state(), 175, MON, 5);              // all done within 35 days
  const today = "2027-02-17";
  const p = build(data, today);
  assert.equal(p.mode, "maintenance");
  assert.equal(PP.next(p), null);
  const mw = p.frames.filter(f => f.maintenance);
  assert.ok(mw.length >= 12);
  assert.equal(mw[0].n, p.finishWeek + 1);
  const w = PP.week(p, mw[0].n);
  assert.deepEqual(plain(w.items.map(it => [U.dayKey(it.date), it.type])), [["wed", "maintenance"], ["sat", "weekly"], ["sat", "repair"]]);
  const kinds = mw.slice(0, 6).map(f => f.weeklyType);
  assert.ok(kinds.every(k => k === "mixed" || k === "mock" || k === "oa"));
  // all 175 done in five weeks: the second half was short, so mocks and OAs open maintenance
  assert.ok(mw.slice(0, p.shortfall.mock + p.shortfall.oa).every(f => f.carry));
  const rest = mw.slice(p.shortfall.mock + p.shortfall.oa, p.shortfall.mock + p.shortfall.oa + 4).map(f => f.weeklyType);
  assert.deepEqual(plain(rest), ["mixed", "mock", "mixed", "mock"]);
  // per week setting
  const five = build(Object.assign({}, data, { settings: Object.assign({}, data.settings, { maintenancePerWeek: 5 }) }), today);
  assert.equal(PP.week(five, mw[0].n).items.length, 5);
  const one = build(Object.assign({}, data, { settings: Object.assign({}, data.settings, { maintenancePerWeek: 1 }) }), today);
  const late = one.frames.filter(f => f.maintenance && !f.carry).slice(-1)[0];
  assert.deepEqual(plain(PP.week(one, late.n).items.map(it => it.type)), ["repair"]);
});

test("placement: a check before a chosen module; passing tests out the lessons, which then count as done", () => {
  const data = state({ placement: { m05: { planned: true, passed: false } } });
  let p = build(data);
  const ids = p.queue.map(q => q.id);
  assert.equal(ids.indexOf("pl-m05"), ids.indexOf("m05-l1") - 1);
  assert.equal(p.byId.get("pl-m05").type, "placement");
  const lessons = outline.modules.find(m => m.id === "m05").lessons.map(l => l.id);
  data.placement.m05 = { planned: true, passed: true, at: "2027-01-05", parts: { trace: true, template: true, problem: true } };
  for (const lid of lessons) data.lessons[lid] = { testedOut: true };
  p = build(data, "2027-01-06");
  assert.equal(p.byId.get("pl-m05").status, "done");
  assert.ok(lessons.every(lid => p.byId.get(lid).done && p.byId.get(lid).status === "tested-out"));
  assert.equal(p.done, lessons.length);
  assert.equal(p.byId.get("m05-p1").done, false, "practice sessions stay in the plan");
  assert.equal(PP.sessionInfo(p, "m05-placement").id, "pl-m05", "aliases resolve to the canonical id");
});

test("missed days: the trailing run before today, skipping rest days of the pace; marking them as rest clears it", () => {
  const data = doneFirst(state({ settings: { pace: "light" } }), 3, MON, 1);   // Mon 4, Tue 5, Wed 6 active
  const today = "2027-01-13";                                // Wednesday of week 2
  const p = build(data, today);
  const missed = PP.missedDays(p);
  assert.deepEqual(plain(missed), ["2027-01-08", "2027-01-09", "2027-01-10", "2027-01-11"]);   // Thu 7 is a Light rest day
  for (const d of missed) data.daily[d] = { minutes: 0, note: "", rest: true };
  assert.deepEqual(plain(PP.missedDays(build(data, today))), []);
  assert.equal(PP.dayStatus(build(data, today), "2027-01-09"), "rest");
  assert.equal(PP.dayStatus(build(data, today), "2027-01-05"), "done");
});

test("day status: done, partial, missed, rest, today and planned", () => {
  const data = doneFirst(state(), 1, MON);
  data.daily["2027-01-05"] = { minutes: 20, note: "" };       // active but nothing finished
  const p = build(data, "2027-01-08");
  assert.equal(PP.dayStatus(p, "2027-01-04"), "done");
  assert.equal(PP.dayStatus(p, "2027-01-05"), "partial");
  assert.equal(PP.dayStatus(p, "2027-01-06"), "missed");
  assert.equal(PP.dayStatus(p, "2027-01-08"), "today");
  assert.equal(PP.dayStatus(p, "2027-01-09"), "planned");
  assert.equal(PP.dayStatus(p, "2027-01-03"), "none");
});

test("a weekly session keeps the type it started with, and past weeks are never converted", () => {
  const data = state();
  data.sessions["wk-2"] = { status: "done", minutes: 60, date: "2027-01-16", type: "mixed", problems: ["P0001", "P0027"] };
  const p = build(data, "2027-01-20");
  assert.equal(p.byId.get("wk-2").sub, "mixed");
  assert.equal(p.byId.get("wk-2").status, "done");
  assert.equal(p.byId.get("rp-2").status, "missed");
  assert.equal(p.byId.get("wk-1").status, "missed");
  assert.equal(PP.today(build(data, "2027-01-17")).open.map(it => it.id).join(), "rp-2", "an open session of this week is offered on Sunday");
});

// ------------------------------------------------------------------ problem choice
test("mixed sets: 2–3 unseen problems with covered patterns, deterministic per week, never reserved or held back", () => {
  const data = doneFirst(state(), 59, MON);                  // Phases 0 and 1 done
  const covered = PP.coveredPatterns(data, COURSE);
  assert.ok(covered.has("sliding-window") && covered.has("binary-search"));
  const a = PP.chooseMixed(data, COURSE, "wk-9"), b = PP.chooseMixed(data, COURSE, "wk-9"), c = PP.chooseMixed(data, COURSE, "wk-10");
  assert.deepEqual(plain(a.problems), plain(b.problems), "same seed, same set");
  assert.ok(a.problems.length >= 2 && a.problems.length <= 3, a.problems.join());
  assert.notDeepEqual(plain(a.problems), plain(c.problems), "another week, another set");
  const X = PP.index(COURSE);
  for (const pid of a.problems.concat(c.problems)) {
    const p = PP.problemOf(COURSE, pid);
    assert.ok(PP.isCovered(COURSE, covered, p), pid + " is covered");
    assert.ok(!X.reserved.has(pid) && !X.heldBack.has(pid), pid + " is not reserved");
  }
  assert.ok(X.reserved.has("RS06") && X.reserved.has("RS35") && X.heldBack.has("RS31"));
  assert.ok(a.minutes <= 75);
  // seen problems are not chosen while unseen ones exist
  data.attempts.push({ id: "x1", problem: a.problems[0], date: "2027-03-01", outcome: "clean", minutes: 20, hint: 0, mode: "practice" });
  assert.ok(!PP.chooseMixed(data, COURSE, "wk-9").problems.includes(a.problems[0]));
  // mixing: the picks do not all share one family when others are available
  const fam = pid => X.patterns.get(PP.problemOf(COURSE, pid).patterns[0]).family;
  const sets = ["wk-11", "wk-12", "wk-13", "wk-14"].map(s => PP.chooseMixed(data, COURSE, s).problems);
  assert.ok(sets.some(set => new Set(set.map(fam)).size > 1));
  // week 1: only M1 (the method) is covered, so the set falls back to the finished module's problems
  const early = PP.chooseMixed(doneFirst(state(), 5, MON), COURSE, "wk-1");
  assert.ok(early.problems.length >= 2 && early.problems.length <= 3, early.problems.join());
  assert.ok(early.problems.every(pid => problems[pid].module === "m01"), early.problems.join());
  assert.ok(early.note && /repeats problems/.test(early.note));
});

test("OA simulations prefer the held-back pool and judge-style problems; mocks pick an unseen medium and an easy warm-up", () => {
  const data = doneFirst(state(), 120, MON, 2);
  const oa = PP.chooseOA(data, COURSE, "wk-20", { format: "hackerrank" });
  assert.equal(oa.problems.length, 2);
  const X = PP.index(COURSE);
  assert.ok(oa.problems.some(pid => X.heldBack.has(pid) || (COURSE.problems[pid] && COURSE.problems[pid].harness)), oa.problems.join());
  assert.ok(oa.problems.every(pid => !X.reserved.has(pid)));
  const mock = PP.chooseMock(data, COURSE, "wk-19");
  assert.equal(mock.problems.length, 1);
  assert.equal(PP.problemOf(COURSE, mock.problems[0]).difficulty, "Medium");
  assert.equal(PP.problemOf(COURSE, mock.warmup).difficulty, "Easy");
});

test("maintenance: fresh extra-bank problems for the weakest pattern and the top defect category", () => {
  const data = doneFirst(state(), 175, MON, 5);
  // single-pattern problems, so that a miss counts against exactly one pattern
  const of = pat => Object.values(problems).filter(p => p.patterns.length === 1 && p.patterns[0] === pat).map(p => p.id);
  const tp = of("dp-1d"), sw = of("greedy"), hs = of("hashing");
  assert.ok(tp.length >= 3 && sw.length >= 4 && hs.length >= 4, "enough single-pattern problems for the fixture");
  let n = 0;
  const att = (pid, outcome, defect) => data.attempts.push({ id: "w" + n++, problem: pid, date: "2027-02-01", minutes: 40, hint: outcome === "failed" ? 4 : 0, outcome, defect, mode: "practice" });
  tp.slice(0, 3).forEach(pid => att(pid, "failed", "edge-case"));                 // weakest: 1-D DP
  sw.slice(0, 4).forEach((pid, i) => att(pid, i < 2 ? "failed" : "clean", "off-by-one"));
  hs.slice(0, 3).forEach(pid => att(pid, "clean", null));
  data.attempts.push({ id: "w-x", problem: hs[3], date: "2027-02-02", minutes: 40, hint: 2, outcome: "hinted", mode: "practice", defect: "off-by-one" });
  const top = MP.pareto(data, COURSE).rows[0].id;
  assert.equal(top, "off-by-one");
  const ch = PP.chooseFresh(data, COURSE, "mx-40-1");
  assert.equal(ch.problems.length, 2);
  const extra = id => extras.find(x => x.id === id);
  assert.ok(ch.problems.every(id => extra(id)), "both come from the extra bank");
  assert.ok(extra(ch.problems[0]).patterns.includes("dp-1d"), "the weakest pattern first");
  assert.ok(extra(ch.problems[1]).patterns.includes("greedy"), "then the weak pattern where the top defect happens");
  assert.equal(ch.reasons[ch.problems[1]].defect, "off-by-one");
  assert.deepEqual(plain(PP.chooseFresh(data, COURSE, "mx-40-1").problems), plain(ch.problems), "deterministic per session");
});

test("retry and repair: code retries due, Tier 1–2 first and oldest first, as many as fit; the rest is the backlog", () => {
  const data = state();
  const mk = (id, pid, due) => ({ id, problem: pid, kind: "code", due, status: "", attempt: null, sched: id, rule: "read", offset: 7, created: "2027-01-01" });
  data.retries.push(mk("r1", "P0167", "2027-02-01"), mk("r2", "P0001", "2027-02-05"), mk("r3", "P0560", "2027-01-20"), mk("r4", "P0027", "2027-02-03"), mk("r5", "P0001", "2027-03-01"));
  const tierOf = pid => COURSE.problems[pid].tier;
  const rp = PP.repair(data, COURSE, "2027-02-06", 60);
  assert.equal(rp.capacity, 3);
  assert.equal(rp.due.length, 4, "r5 is not due yet");
  const order = rp.due.map(r => r.id);
  const t12 = rp.due.filter(r => tierOf(r.problem) <= 2);
  assert.deepEqual(plain(order.slice(0, t12.length)), plain(t12.map(r => r.id)), "Tier 1–2 first");
  assert.ok(t12.every((r, i) => i === 0 || t12[i - 1].due <= r.due), "oldest first within the group");
  assert.equal(rp.fit.length, 3);
  assert.equal(rp.backlog.length, 1);
  assert.equal(PP.repair(data, COURSE, "2027-02-06", 30).capacity, 1);
});

test("the review block: due cards first, then idea retries, within 10 minutes; leftovers wait", () => {
  const data = state();
  COURSE.modules.m05 = { lessons: { "m05-l4": { recall: { cards: Array.from({ length: 30 }, (_, i) => ({ front: "F" + i, back: "B" + i })) } } } };
  for (let i = 0; i < 30; i++) data.cards["m05-l4#" + i] = { box: 0, due: "2027-01-05", reps: 0, lapses: 0, last: null };
  for (let i = 0; i < 4; i++) data.retries.push({ id: "i" + i, problem: "P0001", kind: "idea", due: "2027-01-0" + (i + 1), status: "", offset: 3 });
  const rb = PP.reviewBlock(data, "2027-01-06", 10);
  assert.equal(rb.cards.length, 8);
  assert.equal(rb.idea.length, 2);
  assert.equal(rb.cardsLeft, 22);
  assert.equal(rb.ideaLeft, 2);
  assert.ok(rb.minutes <= 10);
  delete COURSE.modules.m05;
});

// ------------------------------------------------------------------ metrics
test("delayed retention: idea retries at +14 days and code retries at +30 days", () => {
  const data = state();
  const r = (id, kind, offset, status) => ({ id, problem: "P0001", kind, offset, status, due: "2027-02-01", doneAt: "2027-02-01" });
  data.retries.push(r("a", "idea", 14, "pass"), r("b", "idea", 14, "fail"), r("c", "idea", 14, "pass"), r("d", "idea", 3, "fail"), r("e", "code", 30, "pass"), r("f", "code", 7, "fail"), r("g", "code", 30, ""));
  const ret = MP.retention(data);
  assert.deepEqual(plain(ret.idea), { pass: 2, fail: 1, total: 3, rate: 2 / 3 });
  assert.deepEqual(plain(ret.code), { pass: 1, fail: 0, total: 1, rate: 1 });
  assert.equal(ret.byOffset.find(b => b.kind === "idea" && b.offset === 3).fail, 1);
  // imported retries without an offset use the attempt date
  data.attempts.push({ id: "imp", problem: "P0034", date: "2027-01-01", mode: "imported", outcome: "failed" });
  data.retries.push({ id: "h", problem: "P0034", kind: "idea", due: "2027-01-15", status: "pass", attempt: "imp" });
  assert.equal(MP.retention(data).idea.total, 4);
});

test("pattern status: learned → practised → retained → mastered", () => {
  const data = state();
  const st = () => MP.patternStatus(data, COURSE, "2027-03-01").find(p => p.id === "two-pointers").status;
  assert.equal(st(), "new");
  const tpLesson = outline.modules.flatMap(m => m.lessons).find(l => l.pattern === "two-pointers");
  data.lessons[tpLesson.id] = { done: true, doneAt: "2027-01-10" };
  assert.equal(st(), "learned");
  const tp = Object.values(problems).filter(p => p.patterns.includes("two-pointers")).map(p => p.id);
  data.attempts.push({ id: "t1", problem: tp[0], date: "2027-01-11", minutes: 20, hint: 0, outcome: "hinted", mode: "practice" });
  assert.equal(st(), "practised");
  data.retries.push({ id: "q1", problem: tp[0], kind: "idea", due: "2027-01-14", status: "pass", offset: 3, sched: "t1", doneAt: "2027-01-14" });
  assert.equal(st(), "retained");
  for (const pid of tp.slice(0, 3)) data.problems[pid] = { status: "mastered", seen: true };
  assert.equal(st(), "retained", "three mastered problems are not enough without an unseen clean solve");
  const target = problems[tp[3]].minutes;
  data.attempts.push({ id: "t2", problem: tp[3], date: "2027-02-01", minutes: target + 5, hint: 0, outcome: "clean", mode: "weekly", seenBefore: false });
  assert.equal(st(), "retained", "an unseen solve slower than the target time does not count");
  data.attempts.push({ id: "t3", problem: tp[4], date: "2027-02-02", minutes: problems[tp[4]].minutes - 2, hint: 0, outcome: "clean", mode: "weekly", seenBefore: false });
  assert.equal(st(), "mastered");
});

test("readiness: the weighted formula with every part between 0 and 1", () => {
  const data = state();
  let r = MP.readiness(data, COURSE, "2027-03-01");
  assert.equal(r.value, 0);
  assert.deepEqual(plain(r.parts.map(p => p.weight)), [0.3, 0.25, 0.2, 0.15, 0.1]);
  data.retries.push({ id: "c1", problem: "P0001", kind: "code", offset: 30, status: "pass" }, { id: "c2", problem: "P0001", kind: "code", offset: 30, status: "fail" });
  const meds = Object.values(problems).filter(p => p.difficulty === "Medium").slice(0, 5);
  meds.forEach((p, i) => data.attempts.push({ id: "m" + i, problem: p.id, date: "2027-02-0" + (i + 1), minutes: i < 3 ? 25 : 45, hint: 0, outcome: i < 3 ? "clean" : "hinted", mode: "practice" }));
  data.mocks.push({ id: "k1", date: "2027-02-10", scores: { understanding: 3, approach: 3, code: 3, testing: 3, communication: 3 } });
  data.oas.push({ id: "o1", date: "2027-02-12", problems: [{ pid: "RS31", passed: 8, total: 10 }, { pid: "RS33", passed: 2, total: 10 }] });
  r = MP.readiness(data, COURSE, "2027-03-01");
  const part = id => r.parts.find(p => p.id === id).value;
  assert.equal(part("code30"), 0.5);
  assert.equal(part("mediums"), 3 / 5);
  assert.equal(part("mocks"), 0.75);
  assert.equal(part("oas"), 0.5);
  assert.equal(r.value, Math.round(100 * (0.25 * 0.5 + 0.2 * 0.6 + 0.15 * 0.75 + 0.1 * 0.5)));
});

test("streak: one missed planned day is forgiven, two in a row end it; rest days are neutral", () => {
  const data = state();
  const on = d => { data.daily[d] = { minutes: 30, note: "" }; };
  ["2027-01-04", "2027-01-05", "2027-01-07", "2027-01-08", "2027-01-11"].forEach(on);   // missed Wed 6, Sat 9 and Sun 10
  let s = MP.streak(data, COURSE, "2027-01-11");
  assert.equal(s.days, 1, "Sat and Sun were both missed: the streak restarts on Monday");
  data.daily["2027-01-10"] = { minutes: 0, note: "", rest: true };
  s = MP.streak(data, COURSE, "2027-01-11");
  assert.equal(s.days, 5, "with Sunday as rest only Saturday is missed, which is forgiven");
  assert.equal(s.best, 5);
  const t = MP.streak(data, COURSE, "2027-01-13");           // Tue 12 missed, today not yet active
  assert.ok(t.missedYesterday && t.atRisk);
  assert.equal(t.days, 5);
});

test("defect Pareto, time to solve for mediums and hint dependence", () => {
  const data = state();
  const meds = Object.values(problems).filter(p => p.difficulty === "Medium").slice(0, 10);
  meds.forEach((p, i) => data.attempts.push({ id: "a" + i, problem: p.id, date: U.addDays("2027-01-04", i * 3), minutes: 50 - i * 3, hint: i < 5 ? 2 : 0, outcome: i < 5 ? "hinted" : "clean", mode: "practice", defect: i % 3 === 0 ? "off-by-one" : i % 3 === 1 ? "edge-case" : null }));
  data.attempts.push({ id: "b1", problem: "P0001", date: "2027-01-05", minutes: 10, hint: 0, outcome: "failed", mode: "practice", defect: "off-by-one" });
  const par = MP.pareto(data, COURSE);
  assert.equal(par.rows[0].id, "off-by-one");
  assert.equal(par.rows[0].count, 5);
  assert.equal(par.rows[par.rows.length - 1].cumulative, 1);
  const tts = MP.timeToSolve(data, COURSE);
  assert.equal(tts.points.length, 10);
  assert.equal(tts.trend, "down");
  assert.ok(tts.change < 0);
  const hd = MP.hintDependence(data, "2027-02-01", 12);
  assert.equal(hd.rows.length, 12);
  assert.ok(hd.rows.filter(r => r.attempts).length >= 3);
  assert.equal(hd.attempts, 11);
});

test("the P4 record: 6 mocks, 4 OA simulations and three consecutive mocks within 45 minutes", () => {
  const data = state();
  for (let i = 0; i < 6; i++) data.mocks.push({ id: "k" + i, date: U.addDays("2027-03-01", 7 * i), scores: { understanding: 3, approach: 3, code: 2, testing: 3, communication: 3 }, workingAt: [50, 40, 38, 44, 60, 30][i] });
  for (let i = 0; i < 3; i++) data.oas.push({ id: "o" + i, date: U.addDays("2027-03-03", 7 * i), problems: [{ pid: "RS31", passed: 5, total: 10 }] });
  const rec = MP.record(data, COURSE, "2027-05-01");
  const ok = id => rec.checks.find(c => c.id === id).ok;
  assert.ok(ok("mocks"));
  assert.ok(!ok("oas"));
  assert.ok(ok("consecutive"));
  assert.equal(rec.mocks.dims.length, 5);
  assert.equal(rec.mocks.dims[2].series.length, 6);
});

test("heatmap and minutes: 12 columns of 7 days with levels", () => {
  const data = state();
  data.daily["2027-03-01"] = { minutes: 95, note: "" };
  data.daily["2027-03-02"] = { minutes: 45, note: "" };
  const hm = MP.heatmap(data, "2027-03-03", 12);
  assert.equal(hm.length, 12);
  assert.ok(hm.every(c => c.days.length === 7));
  const last = hm[11].days;
  assert.equal(last[0].level, 4);
  assert.equal(last[1].level, 2);
  assert.ok(last[3].future);
  const mins = MP.minutes(data, "2027-03-03");
  assert.equal(mins.total, 140);
  assert.equal(mins.week, 140);
});

// ------------------------------------------------------------------ store-bound actions (with a stub store and a fixed day)
function withStore(data, today, fn) {
  const ctx = DSA;
  const realToday = U.todayISO, realNow = Date.now;
  const listeners = [];
  ctx.store = { data, update(f) { const out = f(this.data); for (const l of listeners) l({ reason: "update" }); return out; }, on(t, l) { listeners.push(l); return () => {}; } };
  U.todayISO = () => today;
  try { return fn(); } finally { U.todayISO = realToday; Date.now = realNow; delete ctx.store; }
}
test("startSession freezes a weekly set, and the set survives an attempt in that session", () => {
  const data = doneFirst(state(), 59, MON);
  withStore(data, "2027-03-06", () => {
    const before = PP.chooseMixed(data, COURSE, "wk-9").problems;
    DSA.plan.startSession("wk-9");
    const r = data.sessions["wk-9"];
    assert.equal(r.status, "partial");
    assert.equal(r.type, "mixed");
    assert.deepEqual(plain(r.problems), plain(before));
    // without freezing, the session's own attempts do not change its choice either
    const own = PP.chooseMixed(data, COURSE, "wk-11").problems;
    data.attempts.push({ id: "y", problem: own[0], date: "2027-03-06", outcome: "failed", minutes: 40, hint: 4, mode: "weekly", sessionId: "wk-11" });
    assert.deepEqual(plain(PP.chooseMixed(data, COURSE, "wk-11").problems), plain(own), "an attempt in wk-11 keeps wk-11's set");
    assert.ok(!PP.chooseMixed(data, COURSE, "wk-12").problems.includes(own[0]), "other sessions treat it as seen");
    // ticking a step or the focus timer also freezes the set
    DSA.plan.setStep("wk-13", "review", true);
    assert.ok(Array.isArray(data.sessions["wk-13"].problems) && data.sessions["wk-13"].problems.length >= 2);
  });
});
test("minutes: the focus timer and Finish session never count twice; Update the log keeps the date", () => {
  const data = state();
  withStore(data, "2027-01-04", () => {
    DSA.plan.startSession("m01-l1");
    DSA.plan.logMinutes("m01-l1", 25);
    DSA.plan.logMinutes("m01-l1", 25);
    assert.equal(data.daily["2027-01-04"].minutes, 50);
    const res = DSA.plan.finishSession("m01-l1", { minutes: 60 });
    assert.equal(data.sessions["m01-l1"].minutes, 60);
    assert.equal(data.daily["2027-01-04"].minutes, 60);
    assert.equal(data.sessions["m01-l1"].date, "2027-01-04");
    assert.equal(res.next.id, "m01-l2");
  });
  withStore(data, "2027-01-09", () => {
    DSA.plan.finishSession("m01-l1", { minutes: 45 });          // corrected later
    assert.equal(data.sessions["m01-l1"].date, "2027-01-04", "the done date stays");
    assert.equal(data.daily["2027-01-04"].minutes, 45);
    assert.ok(!data.daily["2027-01-09"] || !data.daily["2027-01-09"].minutes, "nothing moves to today");
  });
});
test("finishing a checkpoint reports the phase; markRest and acknowledge write the day records", () => {
  const data = state();
  for (const s of outline.modules.flatMap(m => m.sessions).slice(0, 20)) data.sessions[s] = { status: "done", minutes: 60, date: "2027-01-10" };
  withStore(data, "2027-01-12", () => {
    const res = DSA.plan.finishSession("m04-cp", { minutes: 70, passed: true });
    assert.equal(data.sessions["m04-cp"].passed, true);
    assert.equal(res.phaseDone && res.phaseDone.id, 0);
    assert.equal(res.moduleDone && res.moduleDone.id, "m04");
    DSA.plan.markRest(["2027-01-09"]);
    assert.equal(data.daily["2027-01-09"].rest, true);
    assert.equal(data.sessions["wk-1"].status, "rest", "the weekly session of a rest day is rest, not missed");
    DSA.plan.acknowledge();
    assert.equal(data.daily["2027-01-12"].back, true);
  });
});

// ------------------------------------------------------------------ run
let failed = 0;
for (const t of tests) {
  try { await t.fn(); console.log("ok   " + t.name); }
  catch (e) { failed++; console.log("FAIL " + t.name + "\n     " + (e && e.stack ? e.stack.split("\n").slice(0, 4).join("\n     ") : e)); }
}
console.log(`\n${tests.length - failed} of ${tests.length} tests passed.`);
process.exit(failed ? 1 : 0);
