// A deterministic, realistic saved state for the plan-screen tests: about 14 weeks of work at
// the Standard pace from Monday 4 January 2027, with attempts, defects, retries (done and due),
// cards, mocks, OA simulations, contests, minutes and a few missed days.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, state } from "./plan-lib.mjs";

const outline = await import(pathToFileURL(path.join(ROOT, "src/content/outline.js")).href);
const DEFECTS = ["off-by-one", "edge-case", "invariant", "overflow", "update-order", "off-by-one", "wrong-technique", "state-leak", "off-by-one", "edge-case"];
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const add = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * seeded({ weeks = 14, start = "2027-01-04", skip = [dates] }) → a state with the first module
 * sessions done one slot at a time (Mon–Fri and Sun, weekly and repair on Saturdays).
 */
export function seeded(o = {}) {
  const start = o.start || "2027-01-04", weeks = o.weeks || 14, skip = new Set(o.skip || []);
  const r = rng(o.seed || 7);
  const ids = outline.modules.flatMap(m => m.sessions);
  const find = id => { for (const m of outline.modules) { const l = m.lessons.find(x => x.id === id); if (l) return { m, l }; const p = m.practice.find(x => x.id === id); if (p) return { m, p }; for (const k of ["diagnostic", "checkpoint"]) if (m[k] && m[k].id === id) return { m, c: m[k] }; } return null; };
  const d = state(o.over || {});
  Object.assign(d, { sessions: {}, lessons: {}, attempts: [], retries: [], cards: {}, problems: {}, daily: {}, mocks: [], oas: [], contests: [], insights: {}, bugLessons: [], quizzes: {} });
  let qi = 0, aid = 0, rid = 0;
  const offsets = { clean: [["idea", 14]], hinted: [["idea", 3], ["code", 14]], read: [["idea", 1], ["idea", 3], ["code", 7], ["code", 30]], failed: [["idea", 1], ["idea", 3], ["code", 7], ["code", 30]] };
  const today = o.today || add(start, 7 * weeks + 2);
  function attempt(pid, date, mode, sid) {
    const x = r();
    const outcome = x < 0.38 ? "clean" : x < 0.7 ? "hinted" : x < 0.88 ? "read" : "failed";
    const minutes = Math.round(outcome === "clean" ? 18 + r() * 16 : 26 + r() * 22 - Math.min(10, aid / 6));
    const a = { id: "sa" + aid++, problem: pid, date, minutes, hint: outcome === "clean" ? 0 : outcome === "hinted" ? 1 + Math.floor(r() * 3) : 4, outcome, defect: outcome === "clean" ? null : DEFECTS[Math.floor(r() * DEFECTS.length)], stages: [], mode, sessionId: sid, result: { source: "self" }, seenBefore: false };
    d.attempts.push(a);
    d.problems[pid] = { seen: true, status: outcome === "clean" || outcome === "hinted" ? "solved" : "attempted", hints: a.hint };
    if (mode === "guided" || mode === "warmup") {
      const due = add(date, 3), done = due < today && r() < 0.9;
      d.retries.push(Object.assign({ id: "sr" + rid++, problem: pid, kind: "idea", due, status: done ? (r() < 0.8 ? "pass" : "fail") : "", attempt: a.id, sched: a.id, rule: "lesson", offset: 3, created: date }, done ? { doneAt: due, hint: 0 } : {}));
      return;
    }
    for (const [kind, off] of offsets[outcome]) {
      const due = add(date, off);
      const done = due < today && r() < 0.85;
      d.retries.push(Object.assign({ id: "sr" + rid++, problem: pid, kind, due, status: done ? (r() < 0.72 ? "pass" : "fail") : "", attempt: a.id, sched: a.id, rule: outcome, offset: off, created: date }, done ? { doneAt: due, hint: 0 } : {}, kind === "code" ? { n: 1 } : {}));
    }
  }
  for (let w = 0; w < weeks; w++) {
    for (let k = 0; k < 7; k++) {
      const date = add(start, 7 * w + k);
      if (date >= today || skip.has(date)) continue;
      if (k === 5) {
        d.sessions["wk-" + (w + 1)] = { status: "done", minutes: 58, date, finishedAt: date + "T18:00:00.000Z", type: "mixed" };
        d.sessions["rp-" + (w + 1)] = { status: "done", minutes: 50, date, finishedAt: date + "T19:30:00.000Z" };
        d.daily[date] = { minutes: 108, note: "" };
        continue;
      }
      const id = ids[qi++];
      if (!id) continue;
      d.sessions[id] = { status: "done", minutes: 55 + Math.round(r() * 10), date, finishedAt: date + "T19:00:00.000Z" };
      d.daily[date] = { minutes: d.sessions[id].minutes, note: w === 0 && k === 0 ? "Read the method lesson; start the trace table earlier." : "" };
      const f = find(id);
      if (f && f.l) {
        d.lessons[id] = { done: true, doneAt: date, trace: { done: true, right: 6, wrong: 1 }, completion: { done: true, tries: 1 } };
        if (f.l.first) attempt(f.l.first, date, f.m.phase <= 2 ? "guided" : "warmup", id);
        for (let c = 0; c < 2; c++) d.cards[`${id}#${c}`] = { box: Math.floor(r() * 4), due: add(today, Math.floor(r() * 9) - 3), reps: 2 + Math.floor(r() * 4), lapses: Math.floor(r() * 2), last: date };
      } else if (f && f.p) for (const pid of f.p.problems) attempt(pid, date, "practice", id);
      else if (f && f.c) { for (const pid of f.c.problems) attempt(pid, date, "checkpoint", id); d.sessions[id].passed = true; }
    }
  }
  d.mocks.push({ id: "mk1", date: add(start, 60), format: "india-dsa", problems: ["P0560"], scores: { understanding: 2, approach: 2, code: 3, testing: 2, communication: 2 }, workingAt: 52 },
    { id: "mk2", date: add(start, 81), format: "india-dsa", problems: ["P0438"], scores: { understanding: 3, approach: 3, code: 3, testing: 2, communication: 3 }, workingAt: 41 });
  d.oas.push({ id: "oa1", date: add(start, 74), format: "hackerrank", problems: [{ pid: "RS31", passed: 18, total: 20 }, { pid: "RS33", passed: 9, total: 20 }], minutes: 88 });
  d.contests.push({ date: add(start, 69), site: "LeetCode", name: "Weekly Contest 431", rank: 4210, rating: 1588 }, { date: add(start, 83), site: "Codeforces", name: "Div. 3 Round 1000", rank: 3105, rating: 1210 });
  d.insights = {};
  // a missed day just before today: move any activity off it
  for (const day of o.missed || [add(today, -2)]) {
    for (const x of d.retries) if (x.doneAt === day) x.doneAt = add(day, -1);
    for (const c of Object.values(d.cards)) if (c.last === day) c.last = add(day, -1);
    for (const a of d.attempts) if (a.date === day) a.date = add(day, -1);
    for (const [id, s] of Object.entries(d.sessions)) if (s.date === day) delete d.sessions[id];
    delete d.daily[day];
  }
  return d;
}
