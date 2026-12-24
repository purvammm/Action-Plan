// Unit tests for DSA.quiz (src/app/screens/quiz.js): answer checking for every question type,
// tolerant matching of typed answers, code, complexities, trace-table cells and program output,
// seeded orders and the weekly interleaving.
// Run: node tests/unit/quiz.test.mjs   (no dependencies; exits 1 on failure)
// The browser file is a plain script, so it runs here in a vm context with a stub window and the
// real core.js (DSA.util, DSA.course) plus a small course fixture. It registers no route without
// DSA.router and touches no DOM at load time.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");

function load() {
  const window = {};
  const context = vm.createContext({ window, console, Intl, Date, Math, JSON, Map, Set, Array, Object, String, Number, Error, RegExp, structuredClone });
  for (const f of ["src/app/core.js", "src/app/screens/quiz.js"]) vm.runInContext(read(f), context, { filename: f });
  const DSA = window.DSA;
  const q = (type, extra) => Object.assign({ type, q: `A ${type} question` }, extra);
  DSA.C = {
    outline: {
      phases: [{ id: 1, title: "Arrays" }],
      patterns: [{ id: "prefix-sums", name: "Prefix sums", tier: 1 }],
      modules: [
        { id: "m05", num: 5, phase: 1, title: "Arrays", lessons: [{ id: "m05-l4", num: "5.4", title: "Prefix sums", pattern: "prefix-sums" }], practice: [], sessions: ["m05-l4"], home: [] },
        { id: "m06", num: 6, phase: 1, title: "Windows", lessons: [{ id: "m06-l1", num: "6.1", title: "Two pointers", pattern: "two-pointers" }], practice: [], sessions: ["m06-l1"], home: [] },
        { id: "m07", num: 7, phase: 1, title: "Sorting", lessons: [], practice: [], sessions: [], home: [] }
      ],
      originals: []
    },
    modules: {
      m05: { quiz: Array.from({ length: 8 }, (_, i) => q("short", { q: "m05 q" + i, answers: ["a"] })), lessons: { "m05-l4": { quick: [q("short", { answers: ["x"] }), q("single", { options: [{ t: "a", ok: true, why: "" }, { t: "b", ok: false, why: "" }] })] } } },
      m06: { quiz: Array.from({ length: 5 }, (_, i) => q("short", { q: "m06 q" + i, answers: ["b"] })), lessons: {} },
      m07: { quiz: [], lessons: {} }
    },
    problems: {}, extras: []
  };
  // DSA.learn is not loaded here: the weekly pools fall back to it when it exists, so give it a stub.
  DSA.learn = { covered: () => ({ modules: new Set(["m05", "m06"]), patterns: new Set(), lessons: new Set() }), currentModule: () => "m06" };
  return DSA;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const DSA = load();
const Q = DSA.quiz;
const plain = v => JSON.parse(JSON.stringify(v));

// ------------------------------------------------------------------ typed answers
test("matchText ignores case, spaces, quotes, a leading article and trailing punctuation", () => {
  assert.equal(Q.matchText("  Sum - K. ", ["sum - k"]), true);
  assert.equal(Q.matchText("sum−k", ["sum - k"]), true);           // Unicode minus
  assert.equal(Q.matchText("'sum - k'", ["sum - k"]), true);
  assert.equal(Q.matchText("The hash map!", ["hash map"]), true);
  assert.equal(Q.matchText("a Deque", ["deque"]), true);
  assert.equal(Q.matchText("HashMap", ["hash map"]), true);          // spaces never matter
  assert.equal(Q.matchText("sum + k", ["sum - k"]), false);
});
test("matchText returns null for an empty answer, so callers can ask for one", () => {
  assert.equal(Q.matchText("", ["x"]), null);
  assert.equal(Q.matchText("   ", ["x"]), null);
  assert.equal(Q.matchText(" . ", ["x"]), null);
});
test("matchText compares numbers by value", () => {
  assert.equal(Q.matchText("1,000", ["1000"]), true);
  assert.equal(Q.matchText("100_000", ["100000"]), true);
  assert.equal(Q.matchText("21.0", ["21"]), true);
  assert.equal(Q.matchText("−3", ["-3"]), true);
  assert.equal(Q.matchText("2.5e3", ["2500"]), true);
  assert.equal(Q.matchText("1,2", ["12"]), false);                  // a list is not a number
  assert.equal(Q.matchText("22", ["21"]), false);
});
test("matchText forgives one slip in long words, two in very long ones, none in short ones", () => {
  assert.equal(Q.matchText("invarient", ["invariant"]), true);
  assert.equal(Q.matchText("invairant", ["invariant"]), true);       // an adjacent swap counts as one
  assert.equal(Q.matchText("memoisaton", ["memoisation"]), true);
  assert.equal(Q.matchText("amortized analysys", ["amortised analysis"]), true);   // 17 letters: two slips
  assert.equal(Q.matchText("amortized analisys", ["amortised analysis"]), false);  // three slips
  assert.equal(Q.matchText("hepa", ["heap"]), false);                  // short words must be exact
  assert.equal(Q.matchText("invxxiant", ["invariant"]), false);
  assert.equal(Q.matchText("invarient", ["invariant"], { typos: false }), false);
  assert.equal(Q.matchText("sum-j", ["sum-k"]), false);                // symbols are never fuzzy
});
test("matchText accepts any of several spellings", () => {
  const acc = ["sum - k", "sum-k", "sum − k", "prefix - k", "currentSum - k"];
  for (const g of ["SUM-K", "prefix-k", "currentsum - k"]) assert.equal(Q.matchText(g, acc), true, g);
  assert.equal(Q.matchText("k - sum", acc), false);
});
test("editDistance is the optimal-string-alignment distance, capped", () => {
  assert.equal(Q.editDistance("kitten", "sitting", 5), 3);
  assert.equal(Q.editDistance("ab", "ba", 3), 1);
  assert.equal(Q.editDistance("abcdef", "a", 2), 3);                   // over the cap: max + 1
});

// ------------------------------------------------------------------ code answers
test("matchCode ignores whitespace and a final semicolon but not case", () => {
  assert.equal(Q.matchCode("int[] diff = new int[n + 1];", ["int[] diff = new int[n + 1];"]), true);
  assert.equal(Q.matchCode("int[]diff=new int[n+1]", ["int[] diff = new int[n + 1];"]), true);
  assert.equal(Q.matchCode("Int[] diff = new int[n + 1];", ["int[] diff = new int[n + 1];"]), false);
  assert.equal(Q.matchCode("", ["x"]), null);
});
test("matchCode accepts a whole line that contains an accepted fragment of six or more characters", () => {
  assert.equal(Q.matchCode("diff = new int[n+1]; // one extra slot", ["new int[n + 1]"]), true);
  assert.equal(Q.matchCode("new int[n + 1 + 1]", ["new int[n + 1]"]), false);
  assert.equal(Q.matchCode("<=", ["<"]), false);                       // short answers must be exact
  assert.equal(Q.matchCode(" < ", ["<"]), true);
});

// ------------------------------------------------------------------ complexities
test("normComplexity reads the usual ways of writing a complexity", () => {
  const same = (a, b) => assert.equal(Q.normComplexity(a), Q.normComplexity(b), `${a} vs ${b}`);
  same("O(n log n)", "n log n");
  same("O(nlogn)", "O(n · log n)");
  same("O(n log(n))", "O(n lg n)");
  same("O(n²)", "O(n^2)");
  same("quadratic", "O(n^2)");
  same("linear", "O(n)");
  same("O(q + n)", "O(n + q)");
  same("O(n) time", "O(n)");
  same("O((n + m) log n)", "O((m + n) log n)");
  assert.notEqual(Q.normComplexity("O(n)"), Q.normComplexity("O(log n)"));
  assert.notEqual(Q.normComplexity("O(n log n)"), Q.normComplexity("O(n)"));
});
test("matchComplexity compares against the first O(…) of the expected text", () => {
  assert.equal(Q.matchComplexity("O(n)", "O(n) time, O(1) space"), true);
  assert.equal(Q.matchComplexity("n", ["O(n)"]), true);
  assert.equal(Q.matchComplexity("O(1)", "O(n) time, O(1) space"), false);
  assert.equal(Q.matchComplexity("", "O(n)"), null);
});

// ------------------------------------------------------------------ trace-table cells and output
test("matchCell compares numbers, booleans, strings, arrays and maps the tolerant way", () => {
  assert.equal(Q.matchCell("−2", -2), true);
  assert.equal(Q.matchCell(" 3 ", 3), true);
  assert.equal(Q.matchCell("4", 3), false);
  assert.equal(Q.matchCell("", 3), null);
  assert.equal(Q.matchCell("True", true), true);
  assert.equal(Q.matchCell("null", null), true);
  assert.equal(Q.matchCell("'a'", "a"), true);
  assert.equal(Q.matchCell("abc", "abc"), true);
  assert.equal(Q.matchCell("ABC", "abc"), true);
  assert.equal(Q.matchCell("abc", "ABC"), false);                    // upper case in the value matters
  assert.equal(Q.matchCell("[1, -1, 2]", [1, -1, 2]), true);
  assert.equal(Q.matchCell("1 -1 2", [1, -1, 2]), true);
  assert.equal(Q.matchCell("1, 2, -1", [1, -1, 2]), false);
  assert.equal(Q.matchCell("{0=1, 2=2}", { $map: [[0, 1], [2, 2]] }), true);
  assert.equal(Q.matchCell("0:1, 2:2", { $map: [[0, 1], [2, 2]] }), true);
  assert.equal(Q.matchCell("0 → 1  2 → 2", { $map: [[0, 1], [2, 2]] }), true);
  assert.equal(Q.matchCell("{0=1}", { $map: [[0, 1], [2, 2]] }), false);
  assert.equal(Q.matchCell("[3, 5]", { $set: [3, 5] }), true);
});
test("matchOutput ignores spacing inside lines and blank lines at the end", () => {
  assert.equal(Q.matchOutput("prefix = [0, 12]\n19\n\n", "prefix = [0,  12]\n19"), true);
  assert.equal(Q.matchOutput("19\n20", "19\n21"), false);
  assert.equal(Q.matchOutput("  \n", "x"), null);
});

// ------------------------------------------------------------------ checking questions
const single = { type: "single", q: "?", options: [{ t: "a", ok: false, why: "" }, { t: "b", ok: true, why: "" }, { t: "c", ok: false, why: "" }] };
const multi = { type: "multi", q: "?", options: [{ t: "a", ok: true, why: "" }, { t: "b", ok: false, why: "" }, { t: "c", ok: true, why: "" }] };
const short = { type: "short", q: "?", answers: ["sum - k", "sum-k"], why: "" };
const order = { type: "order", q: "?", items: ["first", "second", "third"], why: "" };
const match = { type: "match", q: "?", pairs: [["HashMap get", "O(1) expected"], ["TreeMap get", "O(log n)"], ["ArrayList get", "O(1) expected"]], why: "" };
test("single: the chosen option must be the right one", () => {
  assert.deepEqual(plain(Q.check(single, 1)), { answered: true, ok: true });
  assert.deepEqual(plain(Q.check(single, 0)), { answered: true, ok: false });
  assert.deepEqual(plain(Q.check(single, null)), { answered: false, ok: false });
});
test("multi: exactly the right set, in any order", () => {
  assert.equal(Q.check(multi, [2, 0]).ok, true);
  assert.equal(Q.check(multi, [0]).ok, false);                       // one missing
  assert.equal(Q.check(multi, [0, 1, 2]).ok, false);                 // one extra
  assert.equal(Q.check(multi, []).answered, false);
});
test("short: tolerant matching against every accepted answer", () => {
  assert.equal(Q.check(short, "Sum − K").ok, true);
  assert.equal(Q.check(short, "k - sum").ok, false);
  assert.equal(Q.check(short, "").answered, false);
  assert.equal(Q.check({ type: "short", q: "?", answer: "21" }, "21.").ok, true);   // a single answer field works too
});
test("order: every item in its place", () => {
  assert.equal(Q.check(order, [0, 1, 2]).ok, true);
  const r = Q.check(order, [1, 0, 2]);
  assert.equal(r.ok, false);
  assert.deepEqual(plain(r.per), [false, false, true]);
  assert.equal(Q.check({ type: "order", q: "?", items: ["x", "y", "x"] }, [2, 1, 0]).ok, true);   // equal texts are interchangeable
});
test("match: each left item paired with its right text (duplicate right texts are one option)", () => {
  const rights = plain(Q.matchRights(match));
  assert.deepEqual(rights, ["O(1) expected", "O(log n)"]);
  assert.equal(Q.check(match, [0, 1, 0]).ok, true);
  const r = Q.check(match, [0, 0, 0]);
  assert.equal(r.ok, false);
  assert.deepEqual(plain(r.per), [true, false, true]);
  assert.equal(Q.check(match, [null, null, null]).answered, false);
  assert.equal(Q.check(match, [0, null, null]).complete, false);
});
test("cardFor writes the question on the front and the right answer with its reason on the back", () => {
  const c = Q.cardFor({ type: "single", q: "Which <code>Map</code>?", options: [{ t: "TreeMap", ok: true, why: "sorted keys" }, { t: "HashMap", ok: false, why: "" }] });
  assert.equal(c.front, "Which Map?");
  assert.equal(c.back, "TreeMap: sorted keys");
  assert.match(Q.cardFor(order).back, /^1\. first\n2\. second\n3\. third/);
  assert.match(Q.cardFor(match).back, /HashMap get → O\(1\) expected/);
});

// ------------------------------------------------------------------ seeded orders and the weekly mix
test("orderFor is deterministic per seed and never the solved order", () => {
  for (let s = 0; s < 50; s++) {
    const a = plain(Q.orderFor("seed-" + s, 4));
    assert.deepEqual(a, plain(Q.orderFor("seed-" + s, 4)));
    assert.notDeepEqual(a, [0, 1, 2, 3]);
    assert.deepEqual(a.slice().sort(), [0, 1, 2, 3]);
  }
  assert.deepEqual(plain(Q.orderFor("x", 1)), [0]);
});
test("pickInterleaved takes items round-robin across pools", () => {
  const pools = [{ key: "a", items: ["a1", "a2", "a3"] }, { key: "b", items: ["b1"] }, { key: "c", items: ["c1", "c2"] }];
  const out = plain(Q.pickInterleaved(pools, 5, "s"));
  assert.equal(out.length, 5);
  assert.deepEqual(out.slice(0, 3).map(x => x[0]).sort(), ["a", "b", "c"]);   // the first round has one of each
  assert.deepEqual(plain(Q.pickInterleaved(pools, 5, "s")), out);
  assert.equal(plain(Q.pickInterleaved(pools, 99, "s")).length, 6);            // never more than there are
});
test("weekly-<n>: ten questions from the covered modules, interleaved, seeded by n", () => {
  const a = Q.resolve("weekly-3"), b = Q.resolve("weekly-3"), c = Q.resolve("weekly-4");
  assert.equal(a.kind, "weekly");
  assert.equal(a.questions.length, 10);
  assert.deepEqual(plain(a.questions.map(x => x.q)), plain(b.questions.map(x => x.q)));
  assert.notDeepEqual(plain(a.questions.map(x => x.q)), plain(c.questions.map(x => x.q)));
  const mods = a.questions.map(x => x.src.module);
  assert.deepEqual([...new Set(mods)].sort(), ["m05", "m06"]);
  for (let i = 1; i < 10; i++) if (i < 10) assert.ok(mods[i] !== mods[i - 1] || mods.slice(0, i).filter(m => m === "m06").length >= 5, "neighbours differ while both pools last");
  assert.equal(a.hideSource, true);
});
test("resolve knows module quizzes and quick questions, and rejects unknown ids", () => {
  const m = Q.resolve("m05");
  assert.equal(m.kind, "module");
  assert.equal(m.questions.length, 8);
  assert.equal(m.questions[3].src.index, 3);
  const qk = Q.resolve("m05-l4.quick");
  assert.equal(qk.kind, "quick");
  assert.equal(qk.source, "m05-l4");
  assert.equal(qk.questions.length, 2);
  assert.equal(Q.resolve("m07").questions.length, 0);
  assert.equal(Q.resolve("m99"), null);
  assert.equal(Q.resolve("weekly-0"), null);
  assert.equal(Q.resolve("nonsense"), null);
});
test("rich keeps authored HTML and escapes plain text; plain strips both", () => {
  assert.equal(Q.rich("i < n and `k`"), "i &lt; n and <code>k</code>");
  assert.equal(Q.rich("<code>i &lt; n</code>"), "<code>i &lt; n</code>");
  assert.equal(Q.plain("<p>The <b>sum</b></p>"), "The sum");
  assert.equal(Q.plain("use `merge`"), "use merge");
});

let failed = 0;
for (const t of tests) {
  try { await t.fn(); console.log("ok   " + t.name); }
  catch (e) { failed++; console.log("FAIL " + t.name + "\n     " + String(e && e.message).split("\n").join("\n     ")); }
}
console.log(`\n${tests.length - failed} of ${tests.length} tests passed.`);
process.exit(failed ? 1 : 0);
