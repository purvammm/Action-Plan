// Unit tests for DSA.sched (src/app/plan/cards.js and retries.js).
// Run: node tests/unit/sched.test.mjs   (no dependencies; exits 1 on failure)
// The browser files are plain scripts, so they run here in a vm context with a stub window,
// the real core.js (DSA.util, DSA.course), a small course fixture and a stub DSA.store.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");

function load() {
  const window = {};
  const context = vm.createContext({ window, console, Intl, Date, Math, JSON, Map, Set, Array, Object, String, Number, Error, structuredClone });
  for (const f of ["src/app/core.js", "src/app/plan/cards.js", "src/app/plan/retries.js"]) vm.runInContext(read(f), context, { filename: f });
  const DSA = window.DSA;
  DSA.C = {
    outline: {
      phases: [{ id: 1, title: "Arrays" }],
      patterns: [{ id: "hashing", name: "Hashing", tier: 1 }, { id: "trie", name: "Tries", tier: 2 }, { id: "segment-tree", name: "Segment trees", tier: 3 }],
      modules: [{ id: "m05", num: 5, phase: 1, title: "Arrays", lessons: [{ id: "m05-l4", num: "5.4", title: "Prefix sums", pattern: "hashing" }], practice: [], sessions: ["m05-l4"], home: ["P0001"] }],
      originals: []
    },
    modules: { m05: { lessons: { "m05-l4": { recall: { line: "x", cards: [{ front: "Front 0", back: "Back 0" }, { front: "Front 1", back: "Back 1" }] } } } } },
    problems: {
      P0001: { id: "P0001", source: "LeetCode 1", title: "Two Sum", tier: 1, patterns: ["hashing"], insight: { trigger: "pair with a sum", technique: "hash map", invariant: "map holds earlier values", trap: "using the same index twice" } },
      P0208: { id: "P0208", source: "LeetCode 208", title: "Implement Trie", tier: 2, patterns: ["trie"] },
      P0307: { id: "P0307", source: "LeetCode 307", title: "Range Sum Query", tier: 3, patterns: ["segment-tree"] }
    },
    extras: [{ id: "P0974", source: "LeetCode 974", title: "Subarray Sums Divisible by K", tier: 1, patterns: ["hashing"] }]
  };
  const data = { cards: {}, userCards: [], problems: {}, attempts: [], retries: [], insights: {} };
  DSA.store = { data, update(fn) { return fn(this.data); } };
  return DSA;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const fresh = () => { const DSA = load(); return { DSA, S: DSA.sched, P: DSA.sched.pure, d: DSA.store.data, U: DSA.util }; };
const plain = v => JSON.parse(JSON.stringify(v));   // values from the vm context have their own prototypes

// ------------------------------------------------------------------ flashcards
test("a new card enters box 0, due the next day; adding twice does nothing", () => {
  const { S, d } = fresh();
  assert.deepEqual(plain(S.addCards(["m05-l4#0", "m05-l4#1"], { date: "2026-12-31" })), ["m05-l4#0", "m05-l4#1"]);
  assert.deepEqual(plain(d.cards["m05-l4#0"]), { box: 0, due: "2027-01-01", reps: 0, lapses: 0, last: null });
  assert.deepEqual(plain(S.addCards(["m05-l4#0"], { date: "2027-01-05" })), []);
  assert.equal(d.cards["m05-l4#0"].due, "2027-01-01");
});

test("Leitner intervals 1, 3, 7, 16, 35: Good moves one box, Easy two, box 4 repeats every 35 days", () => {
  const { S } = fresh();
  let c = S.fresh("2026-01-01");
  const seen = [];
  for (let i = 0; i < 6; i++) { c = S.next(c, "good", "2026-01-01"); seen.push([c.box, c.due]); }
  assert.deepEqual(plain(seen), [[1, "2026-01-04"], [2, "2026-01-08"], [3, "2026-01-17"], [4, "2026-02-05"], [4, "2026-02-05"], [4, "2026-02-05"]]);
  assert.deepEqual(plain(S.next({ box: 0, due: "x", reps: 0, lapses: 0 }, "easy", "2026-01-01")).box, 2);
  assert.equal(S.next({ box: 0 }, "easy", "2026-01-01").due, "2026-01-08");
  assert.equal(S.next({ box: 3 }, "easy", "2026-01-01").box, 4);
  assert.equal(S.next({ box: 3 }, "easy", "2026-01-01").due, "2026-02-05");
});

test("Hard keeps the box and waits half the interval (at least 1 day); Again resets with a lapse", () => {
  const { S } = fresh();
  const hard = [0, 1, 2, 3, 4].map(box => { const n = S.next({ box, reps: 2, lapses: 1 }, "hard", "2026-03-01"); return [n.box, n.due]; });
  assert.deepEqual(plain(hard), [[0, "2026-03-02"], [1, "2026-03-03"], [2, "2026-03-05"], [3, "2026-03-09"], [4, "2026-03-19"]]);
  const again = S.next({ box: 4, reps: 7, lapses: 1, due: "2026-03-01" }, "again", "2026-03-01");
  assert.deepEqual(plain(again), { box: 0, due: "2026-03-02", reps: 8, lapses: 2, last: "2026-03-01" });
  assert.deepEqual(plain(S.intervals({ box: 2 })), { again: 1, hard: 4, good: 16, easy: 35 });
  assert.throws(() => S.next({ box: 0 }, "medium", "2026-03-01"));
});

test("rate() saves the new state; rating a card that is not in the deck adds it first", () => {
  const { S, d } = fresh();
  S.addCards(["m05-l4#1"], { date: "2026-05-01" });
  assert.equal(S.rate("m05-l4#1", "good", { date: "2026-05-02" }).due, "2026-05-05");
  assert.equal(d.cards["m05-l4#1"].reps, 1);
  assert.equal(S.rate("ins:P0001", "again", { date: "2026-05-02" }).lapses, 1);
  assert.equal(d.cards["ins:P0001"].box, 0);
});

test("due() lists cards due on or before a date, most overdue first, skipping cards without text", () => {
  const { S, d } = fresh();
  d.cards = { "m05-l4#0": { box: 2, due: "2026-02-03" }, "m05-l4#1": { box: 0, due: "2026-02-01" }, "ins:P0001": { box: 1, due: "2026-02-03" }, "m99-l1#0": { box: 0, due: "2026-01-01" }, "u:zz": { box: 0, due: "2026-02-09" } };
  assert.deepEqual(plain(S.due("2026-02-03")), ["m05-l4#1", "ins:P0001", "m05-l4#0"]);
  assert.deepEqual(plain(S.due("2026-02-03", { all: true })), ["m99-l1#0", "m05-l4#1", "ins:P0001", "m05-l4#0"]);
  assert.deepEqual(plain(S.due("2026-01-31")), []);
});

test("card text for lesson, insight and user cards", () => {
  const { S, d } = fresh();
  assert.deepEqual(plain(S.lessonCardIds("m05-l4")), ["m05-l4#0", "m05-l4#1"]);
  const l = S.cardText("m05-l4#1");
  assert.equal(l.kind, "lesson"); assert.equal(l.front, "Front 1"); assert.equal(l.back, "Back 1"); assert.equal(l.href, "#/learn/m05/m05-l4");
  assert.equal(S.cardText("m05-l4#7"), null);
  let ins = S.cardText("ins:P0001");
  assert.match(ins.front, /LeetCode 1 · Two Sum/); assert.match(ins.front, /Cue: pair with a sum/); assert.match(ins.back, /Technique: hash map/);
  d.insights.P0001 = { trigger: "my cue", technique: "my technique", invariant: "my invariant", trap: "my trap" };
  ins = S.cardText("ins:P0001");
  assert.match(ins.front, /Cue: my cue/); assert.match(ins.back, /Trap: my trap/);
  assert.equal(S.cardText("ins:P0208"), null, "no insight anywhere → no card text");
  const id = S.makeCard({ front: " What does floorMod fix? ", back: "Negative remainders", source: "m05-l4" }, { date: "2026-04-01" });
  assert.match(id, /^u:[0-9a-z]+$/);
  const u = S.cardText(id);
  assert.equal(u.front, "What does floorMod fix?"); assert.equal(u.kind, "user"); assert.equal(u.href, "#/learn/m05/m05-l4");
  assert.equal(d.cards[id].due, "2026-04-02");
  assert.equal(d.userCards.length, 1);
  assert.throws(() => S.makeCard({ front: "", back: "x" }));
  assert.equal(S.removeCard(id), true);
  assert.equal(d.userCards.length, 0); assert.equal(d.cards[id], undefined);
});

// ------------------------------------------------------------------ retries
const att = (over) => Object.assign({ id: "a1", problem: "P0001", date: "2026-01-05", minutes: 30, hint: 0, outcome: "clean", mode: "practice" }, over);

test("the retry rules by outcome (independent attempts)", () => {
  const { S } = fresh();
  const show = a => plain(S.planFor(a).items.map(i => `${i.kind}+${i.offset}@${i.due}`));
  assert.deepEqual(show(att({ outcome: "clean" })), ["idea+14@2026-01-19"]);
  assert.deepEqual(show(att({ outcome: "hinted" })), ["idea+3@2026-01-08", "code+14@2026-01-19"]);
  assert.deepEqual(show(att({ outcome: "read" })), ["idea+1@2026-01-06", "idea+3@2026-01-08", "code+7@2026-01-12", "code+30@2026-02-04"]);
  assert.deepEqual(show(att({ outcome: "failed" })), show(att({ outcome: "read" })));
  for (const mode of ["weekly", "oa", "mock", "checkpoint"]) assert.equal(S.planFor(att({ mode, outcome: "hinted" })).rule, "hinted", mode);
  assert.equal(S.planFor(att({ mode: undefined })).rule, "clean", "no mode counts as practice");
});

test("lesson first problems get one idea retry at +3; retries and imports schedule nothing", () => {
  const { S } = fresh();
  for (const mode of ["guided", "warmup"]) {
    const p = S.planFor(att({ mode, outcome: "failed" }));
    assert.equal(p.rule, "lesson"); assert.deepEqual(plain(p.items.map(i => [i.kind, i.due])), [["idea", "2026-01-08"]]);
  }
  for (const mode of ["idea", "code", "imported", "revision"]) assert.equal(S.planFor(att({ mode })).items.length, 0, mode);
  assert.equal(S.planFor(att({ outcome: "solved?" })).rule, null);
});

test("scheduleFor stores the retries; code retries are numbered for their draft keys", () => {
  const { S, d } = fresh();
  const made = S.scheduleFor(att({ outcome: "read" }));
  assert.equal(made.length, 4); assert.equal(d.retries.length, 4);
  assert.deepEqual(plain(d.retries.map(r => [r.kind, r.due, r.status, r.attempt, r.rule, r.offset, r.n || 0])), [
    ["idea", "2026-01-06", "", "a1", "read", 1, 0], ["idea", "2026-01-08", "", "a1", "read", 3, 0],
    ["code", "2026-01-12", "", "a1", "read", 7, 1], ["code", "2026-02-04", "", "a1", "read", 30, 2]]);
  assert.equal(S.codeDraftKey(d.retries[3]), "P0001#code-2");
});

test("a new independent attempt replaces the pending schedule; a lesson attempt does not", () => {
  const { S, d } = fresh();
  S.scheduleFor(att({ outcome: "failed" }));
  S.scheduleFor(att({ id: "a2", date: "2026-01-10", outcome: "clean" }));
  assert.deepEqual(plain(d.retries.map(r => [r.kind, r.due, r.attempt])), [["idea", "2026-01-24", "a2"]]);
  assert.equal(S.scheduleFor(att({ id: "a3", mode: "guided" })).length, 0, "a schedule is pending already");
  assert.equal(S.scheduleFor(att({ id: "a4", problem: "P0208", mode: "guided" })).length, 1);
  const n = S.scheduleFor(att({ id: "a5", outcome: "hinted", date: "2026-01-20" }));
  assert.equal(n.find(r => r.kind === "code").n, 3, "the code counter never reuses a number (1 and 2 were cancelled)");
});

test("the last retry of a schedule passing without hints masters the problem", () => {
  const { S, d } = fresh();
  S.recordAttempt(att({ outcome: "hinted" }));
  assert.equal(S.problemStatus("P0001", "2026-01-05").status, "solved");
  const [idea, code] = d.retries;
  let res = S.complete(idea.id, { pass: true, hint: 0, date: "2026-01-08" });
  assert.equal(res.ok, true); assert.equal(res.mastered, false);
  res = S.complete(code.id, { pass: true, hint: 0, date: "2026-01-19", minutes: 14, result: { passed: 9, total: 9, source: "local" } });
  assert.equal(res.mastered, true);
  assert.equal(d.problems.P0001.status, "mastered"); assert.equal(d.problems.P0001.masteredAt, "2026-01-19");
  assert.equal(d.retries[1].minutes, 14);
  assert.equal(S.complete(code.id, { pass: true }).reason, "done");
  assert.equal(S.complete("nope", { pass: true }).reason, "not-found");
});

test("a hinted pass of the last retry adds one more retry 14 days later instead of mastery", () => {
  const { S, d } = fresh();
  S.scheduleFor(att({ outcome: "clean" }));
  const res = S.complete(d.retries[0].id, { pass: true, hint: 2, date: "2026-01-19" });
  assert.equal(res.mastered, false);
  assert.equal(res.extended.kind, "idea"); assert.equal(res.extended.due, "2026-02-02");
  assert.equal(S.complete(res.extended.id, { pass: true, hint: 0, date: "2026-02-02" }).mastered, true);
});

test("a failed retry cancels the pending retries and restarts the failed schedule from that day", () => {
  const { S, d } = fresh();
  S.recordAttempt(att({ outcome: "read" }));          // idea +1, +3, code +7 (n1), +30 (n2)
  const first = d.retries[0];
  const res = S.complete(first.id, { pass: false, date: "2026-01-07" });
  assert.equal(res.ok, true);
  assert.deepEqual(plain(res.restarted.map(r => [r.kind, r.due, r.rule, r.n || 0])), [["idea", "2026-01-08", "failed", 0], ["idea", "2026-01-10", "failed", 0], ["code", "2026-01-14", "failed", 3], ["code", "2026-02-06", "failed", 4]]);
  assert.equal(d.retries.length, 5, "the failed one stays, three pending ones were cancelled, four are new");
  assert.equal(d.retries.filter(r => r.status === "fail").length, 1);
  assert.equal(S.pending("P0001").length, 4);
  assert.ok(res.restarted.every(r => r.from === first.id && r.attempt === "a1"));
});

test("failing a retry after mastery takes the mastery away", () => {
  const { S, d } = fresh();
  S.recordAttempt(att({ outcome: "clean" }));
  S.complete(d.retries[0].id, { pass: true, date: "2026-01-19" });
  assert.equal(S.problemStatus("P0001").status, "mastered");
  S.recordAttempt(att({ id: "a2", date: "2026-03-01", outcome: "hinted" }));
  assert.equal(S.problemStatus("P0001").status, "mastered", "a later hinted solve keeps the status");
  S.complete(S.pending("P0001")[0].id, { pass: false, date: "2026-03-04" });
  assert.equal(S.problemStatus("P0001").status, "solved");
});

test("imported 90-day retries (no schedule id) are grouped by their attempt", () => {
  const { S, d } = fresh();
  d.retries.push({ id: "r1", problem: "P0001", kind: "idea", due: "2026-01-02", status: "", attempt: "dsa90-1", source: "dsa90" },
    { id: "r2", problem: "P0001", kind: "idea", due: "2026-01-09", status: "", attempt: "dsa90-1", source: "dsa90" });
  assert.equal(S.complete("r1", { pass: true, date: "2026-01-02" }).mastered, false);
  assert.equal(S.complete("r2", { pass: true, date: "2026-01-09" }).mastered, true);
});

test("due lists: idea retries oldest first; code retries and the backlog by tier, then age", () => {
  const { S, d } = fresh();
  const r = (id, problem, kind, due) => ({ id, problem, kind, due, status: "" });
  d.retries.push(r("c3", "P0307", "code", "2026-01-01"), r("c1new", "P0001", "code", "2026-01-09"), r("c1old", "P0001", "code", "2026-01-03"),
    r("c2", "P0208", "code", "2026-01-02"), r("i2", "P0208", "idea", "2026-01-04"), r("i1", "P0001", "idea", "2026-01-06"),
    r("later", "P0001", "code", "2026-02-01"), Object.assign(r("done", "P0001", "idea", "2026-01-01"), { status: "pass" }), r("x", "P0974", "idea", "2026-01-05"));
  assert.deepEqual(plain(S.dueCode("2026-01-10").map(x => x.id)), ["c1old", "c1new", "c2", "c3"]);
  assert.deepEqual(plain(S.dueIdea("2026-01-10").map(x => x.id)), ["i2", "x", "i1"]);
  const b = S.backlog("2026-01-10");
  assert.deepEqual(plain(b.map(x => x.id)), ["c1old", "x", "i1", "c1new", "c2", "i2", "c3"]);
  assert.equal(b[0].tier, 1); assert.equal(b[0].overdue, 7); assert.equal(b[6].tier, 3);
  assert.equal(S.nextRetry("P0001", "code").id, "c1old");
});

test("problemStatus: new, attempted, solved, due and the next retry", () => {
  const { S, d } = fresh();
  assert.deepEqual(plain(S.problemStatus("P0208", "2026-01-05")), { status: "new", due: false, next: null, pending: 0, attempts: 0, last: null, seen: false });
  S.recordAttempt(att({ problem: "P0208", outcome: "failed" }));
  let st = S.problemStatus("P0208", "2026-01-05");
  assert.equal(st.status, "attempted"); assert.equal(st.due, false); assert.equal(st.next.due, "2026-01-06"); assert.equal(st.pending, 4); assert.equal(st.seen, true);
  st = S.problemStatus("P0208", "2026-01-06");
  assert.equal(st.due, true);
  d.attempts.push({ id: "z", problem: "P0307", outcome: "hinted" });
  assert.equal(S.problemStatus("P0307").status, "solved", "derived from attempts when the record has no status");
  const idx = S.pure.statusIndex(d);
  assert.deepEqual(plain(S.pure.problemStatus(d, "P0208", "2026-01-06", idx)), plain(S.problemStatus("P0208", "2026-01-06")));
});

test("recordAttempt fills id and date, updates the problem record and returns the retries", () => {
  const { S, d } = fresh();
  const { attempt, retries } = S.recordAttempt({ problem: "P0001", outcome: "hinted", hint: 2, mode: "weekly", minutes: 31 }, { date: "2026-06-30" });
  assert.match(attempt.id, /^att-/); assert.equal(attempt.date, "2026-06-30");
  assert.deepEqual(plain(retries.map(x => [x.kind, x.due])), [["idea", "2026-07-03"], ["code", "2026-07-14"]]);
  assert.deepEqual(plain(d.problems.P0001), { status: "solved", seen: true, hints: 2, codeN: 1 });
  assert.equal(S.statusAfter("attempted", "read"), "attempted");
  assert.equal(S.statusAfter("solved", "failed"), "solved");
  assert.equal(S.statusAfter("mastered", "failed"), "solved");
  assert.equal(S.statusAfter(undefined, "clean"), "solved");
});

let failed = 0;
for (const t of tests) {
  try { t.fn(); console.log("PASS ", t.name); }
  catch (e) { failed++; console.log("FAIL ", t.name, "\n      ", e && e.message ? e.message.split("\n").join("\n       ") : e); }
}
console.log(`\n${tests.length - failed} of ${tests.length} scheduler tests passed.`);
process.exit(failed ? 1 : 0);
