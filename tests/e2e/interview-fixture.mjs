// interview-fixture.mjs · throwaway builds for the interview-layer browser tests.
// It reads the built dsa-mastery-java-course.html (node tools/build.mjs --dev, or COURSE_HTML),
// decodes the course data and writes two copies to .work/interview/: "empty" (the banks as built,
// still empty while their authors write them) and "sample" (small sample banks: questions, the
// interview bank with formats, rubric, OA formats, rules, companies and STAR prompts, projects
// with starter files, the M28 codebase with a scripted assistant, and a final OA). The sample
// content lives only here and in the generated files: nothing is written to src/content/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readCourse, writeCourse } from "./learn-fixture.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const OUT_DIR = path.join(ROOT, ".work/interview");
const SRC = process.env.COURSE_HTML || path.join(ROOT, "dsa-mastery-java-course.html");

const anchors = (a, b, c, d) => [`1 · ${a}`, `2 · ${b}`, `3 · ${c}`, `4 · ${d}`];
export const SAMPLE_FILES = {
  "labs/projects/p1/README.md": "# dsa-java\n\nSample starter README for the browser tests.\n",
  "labs/projects/p1/src/main/java/dsa/DynamicArray.java": "package dsa;\n\n/** A growable array of ints (sample starter). */\npublic class DynamicArray {\n    private int[] data = new int[4];\n    private int size;\n\n    public void add(int x) {\n        if (size == data.length) data = java.util.Arrays.copyOf(data, size * 2);\n        data[size++] = x;\n    }\n\n    public int get(int i) {\n        if (i < 0 || i >= size) throw new IndexOutOfBoundsException(i);\n        return data[i];\n    }\n\n    public int size() { return size; }\n}\n",
  "labs/m28/rail-saathi/README.md": "# Rail Saathi booking module (sample)\n\nCompile: javac -d out $(find src test -name '*.java')\nTest: java -cp out railsaathi.TestRunner\n",
  "labs/m28/rail-saathi/src/railsaathi/Booking.java": "package railsaathi;\n\n/** One seat booking on a train (sample). */\npublic record Booking(String pnr, int train, int coach, int seat) {}\n",
  "labs/m28/rail-saathi/src/railsaathi/SeatMap.java": "package railsaathi;\n\nimport java.util.*;\n\n/** Free seats per coach (sample with a planted bug). */\npublic class SeatMap {\n    private final Map<Integer, TreeSet<Integer>> free = new HashMap<>();\n\n    public SeatMap(int coaches, int seats) {\n        for (int c = 1; c <= coaches; c++) {\n            TreeSet<Integer> s = new TreeSet<>();\n            for (int k = 1; k < seats; k++) s.add(k);\n            free.put(c, s);\n        }\n    }\n\n    public OptionalInt lowestFree(int coach) {\n        TreeSet<Integer> s = free.get(coach);\n        return s == null || s.isEmpty() ? OptionalInt.empty() : OptionalInt.of(s.first());\n    }\n\n    public boolean take(int coach, int seat) {\n        TreeSet<Integer> s = free.get(coach);\n        return s != null && s.remove(seat);\n    }\n}\n",
  "labs/m28/rail-saathi/test/railsaathi/TestRunner.java": "package railsaathi;\n\n/** A tiny test runner (sample). */\npublic class TestRunner {\n    public static void main(String[] args) {\n        SeatMap m = new SeatMap(2, 3);\n        check(m.take(1, 3), \"the last seat of a coach can be booked\");\n        System.out.println(\"done\");\n    }\n\n    static void check(boolean ok, String what) {\n        System.out.println((ok ? \"PASS \" : \"FAIL \") + what);\n    }\n}\n"
};

/** The sample banks, merged into a copy of COURSE. */
export function addSample(C, o = {}) {
  C.questions = [
    { id: "q-hashmap-get", category: "internals", module: "m05", difficulty: 2, frequency: "very common", q: "Why is <code>HashMap.get</code> O(1) on average, when is it O(n), and what do treeified bins change?",
      answer: "<p>The key's hash picks a bucket in one step, and with a good hash and a load factor of 0.75 each bucket holds a constant number of entries on average. If many keys collide, one bucket becomes a long list and a lookup walks it: O(n). Since Java 8 a bucket with more than eight entries in a table of at least 64 becomes a red-black tree, so the worst case drops to O(log n) when the keys are comparable.</p>",
      why: "<p>It separates the average case (spread hashes) from the worst case (collisions) and names the mechanism that bounds it.</p>",
      followups: [{ q: "What happens when the map resizes?", a: "The table doubles and every entry moves to its new bucket, an O(n) step that is amortised over the inserts." }, { q: "Why must hashCode agree with equals?", a: "Equal keys must land in the same bucket, or get cannot find a key that equals one stored." }] },
    { id: "q-arraylist-grow", category: "internals", module: "m03", difficulty: 1, frequency: "very common", q: "How does ArrayList grow, and why is add amortised O(1)?",
      answer: "<p>When the backing array is full, ArrayList allocates one about 1.5 times larger and copies the elements. A copy costs O(n), but it happens after Θ(n) cheap adds, so the total cost of n adds is O(n) and each add is amortised O(1).</p>",
      why: "<p>The doubling (or 1.5×) argument is the standard amortised analysis.</p>",
      followups: [{ q: "What if it grew by a constant 10 slots?", a: "Then n adds cost O(n²) in total: the copies no longer amortise." }, { q: "When is ensureCapacity worth calling?", a: "When you know the final size, to skip the intermediate copies." }] },
    { id: "q-deque-stack", category: "java", module: "m11", difficulty: 1, frequency: "common", q: "ArrayDeque, LinkedList or Stack for a stack or a queue: which, and why?",
      answer: "<p>ArrayDeque: a circular array with amortised O(1) push and pop at both ends, no per-node objects and good cache behaviour. Stack is synchronised and extends Vector; LinkedList allocates a node per element.</p>",
      why: "<p>It compares the three on cost and memory, which is what the question probes.</p>",
      followups: [{ q: "Can ArrayDeque hold null?", a: "No: null is used internally as the empty marker, so add(null) throws." }, { q: "Which methods make it a stack?", a: "push, pop and peek, which work at the head." }] },
    { id: "q-dijkstra-negative", category: "choosing", module: "m20", difficulty: 2, frequency: "common", q: "Why does Dijkstra fail with negative edges, and what do you use instead?",
      answer: "<p>Dijkstra finalises the closest unsettled vertex, assuming no later path can be shorter. A negative edge breaks that: a vertex settled early can be improved through it. Use Bellman–Ford (or SPFA with care), which relaxes every edge V − 1 times and also detects negative cycles.</p>",
      why: "<p>It names the greedy invariant and the input that breaks it.</p>",
      followups: [{ q: "What if only a few edges are negative?", a: "Bellman–Ford is still the safe choice; Johnson's reweighting helps for all pairs." }, { q: "How do you find a negative cycle?", a: "Relax once more after V − 1 rounds: any improvement means a negative cycle." }] },
    { id: "q-loop-invariant", category: "proofs", module: "m08", difficulty: 3, frequency: "occasional", q: "What is a loop invariant? State the invariant of binary search.",
      answer: "<p>A statement that is true before the loop, stays true after every iteration, and together with the exit condition gives the result. For a lower-bound binary search: every index below lo holds a value below the target and every index at or above hi holds a value at least the target.</p>",
      why: "<p>Initialisation, maintenance and termination are the three parts an interviewer listens for.</p>",
      followups: [{ q: "When does a binary search loop forever?", a: "When mid can equal lo and the update is lo = mid, so the interval stops shrinking." }, { q: "Why lo + (hi - lo) / 2?", a: "lo + hi can overflow an int; the difference cannot." }] },
    { id: "q-edge-cases", category: "testing", module: "m01", difficulty: 1, frequency: "very common", q: "Which edge cases do you test first, and why those?",
      answer: "<p>Empty input, one element, two elements, all equal, duplicates, negatives and zero, and the maximum sizes and values. They break loop bounds, initial values and overflow, the commonest bugs.</p>",
      why: "<p>Each case targets one class of bug, chosen before running anything.</p>",
      followups: [{ q: "How do you test a large input by hand?", a: "You do not: a stress test compares the solution with a brute force on random inputs." }, { q: "What is a separating test?", a: "An input on which the correct and the buggy version give different answers." }] },
    { id: "q-stress-test", category: "testing", module: "m01", difficulty: 2, frequency: "common", q: "What is a stress test, and when would you write one?",
      answer: "<p>A program that runs your solution and a slow, obviously correct brute force on many small random inputs and stops at the first difference. Write one when the visible tests pass but you are not sure, or a hidden test fails and you cannot see it.</p>",
      why: "<p>It turns an unknown failing input into a small one you can trace.</p>",
      followups: [{ q: "Why small inputs?", a: "The brute force must be fast, and a small failing input is easy to trace." }, { q: "Why a fixed seed?", a: "So the failing input can be reproduced." }] },
    { id: "q-boxed-equality", category: "java", module: "m02", difficulty: 2, frequency: "common", q: "Why can Integer a = 1000, b = 1000; a == b be false?",
      answer: "<p>== compares references for objects. Integer caches only −128 to 127, so 1000 is boxed twice into two objects. Compare with equals or unbox with intValue.</p>",
      why: "<p>It names the cache range, the reason the bug hides in small tests.</p>",
      followups: [{ q: "Where does this bite in DSA code?", a: "Comparing values taken from a Map<Integer, Integer> or a List<Integer> with ==." }, { q: "Does it affect int?", a: "No: primitives compare by value." }] }
  ];
  C.interview = {
    integrity: "<p>Sample integrity text: unapproved tools, including AI assistants, can disqualify a candidate. Practise without them so you know what you can really do.</p>",
    rubric: { dimensions: [
      { id: "understanding", label: "Understanding and clarifying questions", anchors: anchors("Started coding without restating the problem", "Restated it but missed a constraint", "Asked the questions that matter and confirmed with an example", "Pinned down the contract, constraints and target complexity first") },
      { id: "approach", label: "Approach, complexity and trade-offs", anchors: anchors("No working idea", "A brute force with its cost", "The bottleneck and a near-optimal idea with its complexity", "Compared approaches with trade-offs and stated the invariant") },
      { id: "code", label: "Correct, idiomatic Java", anchors: anchors("Did not compile", "Ran with bugs", "Correct and readable", "Clean Java 21, correct on edge cases first time") },
      { id: "testing", label: "Testing and debugging", anchors: anchors("Did not test", "Ran the example only", "Chose edge cases before running", "Found and fixed a bug by tracing") },
      { id: "communication", label: "Communication while coding", anchors: anchors("Long silences", "Described typing, not reasons", "Explained the plan and each step", "A clear running commentary with summaries") }
    ], time: "<p>Sample: record the minutes from the start of the round to the first run that passes the examples.</p>" },
    formats: [
      { id: "india-dsa", title: "Indian product-company DSA round", minutes: 45, warmup: 5, structure: "<p>One medium with a follow-up, or two easy-mediums.</p>", steps: [{ minutes: 5, label: "Clarify" }, { minutes: 10, label: "Approach" }, { minutes: 20, label: "Code" }, { minutes: 10, label: "Test and follow-up" }], pick: { count: 1, difficulty: ["Medium"], kinds: ["method", "design", "driver"], followup: true } },
      { id: "bigtech", title: "Big Tech coding round", minutes: 45, warmup: 5, structure: "<p>One medium-hard, or two mediums with optimisation follow-ups.</p>", pick: { count: 2, difficulty: ["Medium"], kinds: ["method"] } },
      { id: "eu-pair", title: "European pair-programming round", minutes: 60, warmup: 5, structure: "<p>A medium problem in a domain, tests first.</p>" },
      { id: "defend", title: "“Defend your submission” review", minutes: 30, warmup: 5, structure: "<p>Explain a past solution line by line.</p>" },
      { id: "paper", title: "Paper round (for in-person interviews)", minutes: 45, warmup: 5, structure: "<p>Print the problem, solve on paper, type it in.</p>" },
      { id: "ai-codebase", title: "AI-enabled codebase round (M28)", minutes: 60, warmup: 5, structure: "<p>Read, fix, extend and speed up a project with a scripted assistant.</p>" }
    ],
    oaFormats: [
      { id: "codesignal", title: "OA simulation, CodeSignal style", minutes: 70, tasks: 4, difficulty: ["Easy", "Medium", "Medium", "Hard"], partialCredit: true, html: "<p>Sample: four tasks of rising difficulty, any order, partial credit per passed test.</p>" },
      { id: "hackerrank", title: "OA simulation, Amazon or HackerRank style", minutes: 90, tasks: 2, difficulty: ["Medium", "Hard"], stdin: true, partialCredit: true, html: "<p>Sample: two problems with standard input and hidden tests.</p>" }
    ],
    oaRules: ["A fixed clock that cannot be paused", "Input from standard input where the task is judge-style", "Hidden edge-case and performance tests; partial credit per passed test", "Plain mode: no autocomplete, no paste", "Honour system: no other tabs, no AI"],
    companies: { checkedOn: "2026-12-23", note: "<p>Sample rows for the browser tests, reported by candidates.</p>", rows: [
      { company: "Flipkart", region: "India", rounds: "OA, two DSA rounds, machine coding, hiring manager", oa: "HackerRank", difficulty: "Medium to hard", signature: "Machine coding", ai: "Not allowed", sources: [{ title: "Sample source", url: "https://example.org/flipkart" }] },
      { company: "Razorpay", region: "India", rounds: "DSA round, machine coding, system design", oa: "Own platform", difficulty: "Medium", signature: "Machine coding with a payments domain", ai: "Not allowed", sources: [{ title: "Sample source", url: "https://example.org/razorpay" }] },
      { company: "Booking.com", region: "Europe", rounds: "OA, pair programming, design", oa: "HackerRank", difficulty: "Medium", signature: "Pair programming on a travel problem", ai: "Ask the recruiter", sources: [{ title: "Sample source", url: "https://example.org/booking" }] },
      { company: "Adyen", region: "Europe", rounds: "Coding, system design, behavioural", oa: "None", difficulty: "Medium", signature: "Payments-domain coding", ai: "Not allowed", sources: [] },
      { company: "Meta", region: "Global", rounds: "Two coding rounds, design, behavioural", oa: "None", difficulty: "Medium to hard", signature: "AI-enabled coding round (reported from late 2025)", ai: "Allowed in one round", sources: [{ title: "Sample source", url: "https://example.org/meta" }] }
    ] },
    star: [
      { id: "star-p1-1", project: "p1", prompt: "Tell me about a time you found a bug that your tests had missed.", hints: ["The stress test against the JDK collection", "The separating test you added"] },
      { id: "star-p1-2", project: "p1", prompt: "Describe a trade-off you made for speed.", hints: ["Benchmark numbers"] },
      { id: "star-p2-1", project: "p2", prompt: "Tell me about a design decision you would change now.", hints: ["The data structure for the timetable"] }
    ],
    protocol: "<p>Sample protocol: clarify, examples, brute force, improve, code, test aloud, complexity.</p>"
  };
  C.projects = [
    { id: "p1", title: "dsa-java: his own data-structures library", hours: 6, problem: "<p>Show, in public code, that he understands the structures he uses (sample).</p>",
      features: ["A dynamic array", "A hash map with resizing", "An LRU cache"], stack: ["Java 21", "Maven", "JUnit"],
      milestones: [{ id: "m03", module: "m03", text: "Dynamic array" }, { id: "m05", module: "m05", text: "Hash map" }, { id: "m10", module: "m10", text: "LRU cache" }],
      acceptance: [{ id: "a1", text: "Every structure passes 100,000 random operations compared with a reference" }, { id: "a2", text: "At least 90% line coverage on core classes" }, { id: "a3", text: "A benchmark table against the JDK equivalents" }, { id: "a4", text: "A README that explains each invariant" }],
      stretch: ["A red-black tree", "A skip list"], publish: "<p>The README with complexity tables, CI status and benchmarks.</p>",
      rubric: [{ criterion: "Correctness", levels: ["Fails random tests", "Passes most", "Passes all", "Passes all with stress tests in CI"] }, { criterion: "Documentation", levels: ["None", "Some", "Each invariant", "Invariants and costs with proofs"] }],
      readme: "# dsa-java\n\nImplemented [N] data structures in Java 21.\n\n| Structure | Operation | Cost |\n|---|---|---|\n| [name] | [op] | [cost] |\n",
      resume: ["Implemented and stress-tested [N] core data structures in Java 21 ([X]% coverage, CI on GitHub Actions).", "Benchmarked custom structures against the JDK, for example [result]."],
      files: ["labs/projects/p1/README.md", "labs/projects/p1/src/main/java/dsa/DynamicArray.java"] },
    { id: "p2", title: "Rail Saathi route planner (capstone)", hours: 12, problem: "<p>A small Java command-line application over the fictional Rail Saathi network (sample).</p>", features: ["Cheapest routes"], milestones: [{ id: "m13", module: "m13", text: "Platform allocation" }], acceptance: [{ id: "b1", text: "Each query is backed by tests" }] },
    { id: "p3", title: "His pattern handbook", generated: "handbook", problem: "<p>Turn insight cards, templates and bugs into a handbook (sample).</p>", acceptance: [{ id: "c1", text: "Every Tier 1 and Tier 2 pattern has an entry in his own words" }] },
    { id: "p4", title: "Interview performance record (private)", generated: "record", problem: "<p>Evidence of readiness rather than a feeling (sample).</p>" }
  ];
  C.codebase = {
    title: "Rail Saathi booking module (sample)", folder: "labs/m28/rail-saathi",
    files: ["labs/m28/rail-saathi/README.md", "labs/m28/rail-saathi/src/railsaathi/Booking.java", "labs/m28/rail-saathi/src/railsaathi/SeatMap.java", "labs/m28/rail-saathi/test/railsaathi/TestRunner.java"],
    run: { compile: "javac -d out $(find src test -name '*.java')", test: "java -cp out railsaathi.TestRunner" },
    tasks: [
      { id: "bug", title: "Find and fix the bug", html: "<p>A passenger cannot book the last seat of a coach. Find why and fix it.</p>", check: "<p>The test “the last seat of a coach can be booked” passes.</p>" },
      { id: "feature", title: "Add a feature", html: "<p>Add <code>release(coach, seat)</code> that frees a booked seat.</p>", check: "<p>A released seat is the lowest free one again.</p>" },
      { id: "faster", title: "Make it faster", html: "<p>Building a train with 10⁵ seats is slow. Make it faster.</p>", check: "<p>Construction takes under 200 ms.</p>" }
    ],
    assistant: [
      { id: "a1", task: "bug", ask: "Why can the last seat not be booked?", reply: "<p>The constructor loop runs <code>k &lt; seats</code>, so seat number <code>seats</code> is never added. Use <code>k &lt;= seats</code>.</p>", correct: true, flaw: "" },
      { id: "a2", task: "bug", ask: "Is the bug in take()?", reply: "<p>Yes: <code>s.remove(seat)</code> removes by index, so it removes the wrong seat.</p>", correct: false, flaw: "<p>TreeSet has no index-based remove: <code>remove(Object)</code> removes the value. The real bug is the loop bound in the constructor.</p>" },
      { id: "a3", task: "feature", ask: "How should release work?", reply: "<p>Add the seat back to the coach's TreeSet; <code>lowestFree</code> then returns it when it is the smallest.</p>", correct: true, flaw: "" },
      { id: "a4", task: "faster", ask: "How do I make construction faster?", reply: "<p>Replace the TreeSet with a HashSet: adds become O(1).</p>", correct: false, flaw: "<p>A HashSet has no first(), so lowestFree would need a scan of every seat. Keep the ordered structure, or track free seats lazily (a counter of the next untouched seat plus a TreeSet of released ones).</p>" }
    ]
  };
  // the final OA: a judge-style core problem, and a link-only extra (no runnable page, so it is self-checked)
  const extra = (Array.isArray(C.extras) ? C.extras : []).find(x => x && x.id && !(C.problems && C.problems[x.id]));
  if (o.finalOA !== false) C.assessments = Object.assign({}, C.assessments, { finalOA: { id: "m28-oa", format: "hackerrank", problems: ["CSES1068", extra ? extra.id : "RS99"], minutes: 90 }, heldBack: [] });
  C.files = Object.assign({}, C.files, SAMPLE_FILES);
  return C;
}

/** Writes .work/interview/<name>.html from the built page (with the sample banks when sample is true). */
export function buildFixture({ src = SRC, sample = true, name } = {}) {
  const { html, match, course } = readCourse(src);
  const out = path.join(OUT_DIR, (name || (sample ? "sample" : "empty")) + ".html");
  return writeCourse(html, match, sample ? addSample(course) : emptyBanks(course), out);
}

/** The "empty" variant: every bank these screens render is removed (the real banks are written). */
export function emptyBanks(C) {
  C.questions = []; C.interview = {}; C.projects = []; C.codebase = null; C.reference = {}; C.method = {};
  if (C.modules && C.modules.m05) C.modules.m05 = Object.assign({}, C.modules.m05, { cheatsheet: "" });
  return C;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log(buildFixture({ sample: true }));
  console.log(buildFixture({ sample: false }));
}
