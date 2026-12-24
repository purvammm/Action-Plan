// learn-fixture.mjs · a throwaway build for the learning-layer browser tests.
// It reads the built dsa-mastery-java-course.html (node tools/build.mjs --dev), decodes the course
// data, adds sample content that the modules do not have yet (a module quiz with every question
// type, a lab, a short second lesson, a second module quiz, drill cards, tracing and find-the-bug
// drills, cheat sheets, the Java toolbox, the When stuck page and its research list) and writes
// the result to .work/learn/. The sample content lives only here and in the generated file:
// nothing is written to src/content/. The data tag is not covered by the page's CSP hash, so the
// rewritten file runs exactly like the real one.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DATA_RE = /<script type="application\/(json|octet-stream)" id="course-data"([^>]*)>([\s\S]*?)<\/script>/;

export function readCourse(file) {
  const html = fs.readFileSync(file, "utf8");
  const m = DATA_RE.exec(html);
  if (!m) throw new Error("no #course-data in " + file);
  const json = m[1] === "json" ? m[3] : zlib.gunzipSync(Buffer.from(m[3].trim(), "base64")).toString("utf8");
  return { html, match: m[0], course: JSON.parse(json) };
}
export function writeCourse(html, match, course, out) {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(course), "utf8"), { level: 9 }).toString("base64");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html.replace(match, () => `<script type="application/octet-stream" id="course-data" data-encoding="gzip-base64">${gz}</script>`));
  return out;
}

const TRACE_FILE = "practice/drills/TrOffByOneSample.java";
const TRACE_CODE = `class TrOffByOneSample {
    public static void main(String[] args) {
        int[] fares = {40, 55, 70, 85};
        int total = 0;
        for (int i = 1; i < fares.length; i++) {
            total += fares[i];
        }
        System.out.println(total);
    }
}
`;
const TRACE2_FILE = "practice/drills/TrModuloSample.java";
const TRACE2_CODE = `class TrModuloSample {
    public static void main(String[] args) {
        System.out.println(-7 % 3);
        System.out.println(Math.floorMod(-7, 3));
    }
}
`;

/** The sample content, merged into a copy of COURSE. */
export function addSample(C) {
  const m05 = (C.modules.m05 = C.modules.m05 || { id: "m05", lessons: {} });
  Object.assign(m05, {
    intro: "<p>Sample introduction for the browser tests. Arrays are where most interview problems start, and a hash map or a prefix array turns many O(n²) scans into one pass.</p>",
    objectives: ["Build a prefix array and read any range sum in O(1)", "Count subarrays with an exact sum using a prefix-count map", "Apply many range updates with a difference array", "Say what a map holds after every step"],
    quiz: [
      { type: "single", q: "Which call adds one to the count of a key in a <code>HashMap&lt;Integer, Integer&gt;</code>?", options: [
        { t: "map.put(key, 1)", ok: false, why: "put overwrites the old count with 1." },
        { t: "map.merge(key, 1, Integer::sum)", ok: true, why: "merge stores 1 for a new key and adds 1 to an existing count." },
        { t: "map.get(key) + 1", ok: false, why: "This stores nothing, and it throws when the key is missing." }] },
      { type: "multi", q: "Which inputs can make a shrinking window miss subarrays with sum exactly k?", options: [
        { t: "Negative numbers", ok: true, why: "The window sum can fall again after it shrinks, so a start that would have worked is lost." },
        { t: "Zeros", ok: true, why: "Several windows end at the same index; a window counts at most one of them." },
        { t: "Only positive numbers", ok: false, why: "With positive numbers the window sum is monotonic and a window is correct." }] },
      { type: "short", q: "With prefix of length n + 1, what is the sum of nums[l..r]? Write it as an expression.", answers: ["prefix[r + 1] - prefix[l]", "prefix[r+1]-prefix[l]"], why: "prefix[r + 1] covers nums[0..r] and prefix[l] covers nums[0..l − 1]." },
      { type: "order", q: "Put the steps of one iteration of the prefix-count scan in order.", items: ["Add nums[i] to sum", "Add the count of sum − k to the answer", "Record sum in the map"], why: "Query before inserting, or k = 0 counts an empty subarray." },
      { type: "match", q: "Match each operation with its cost.", pairs: [["Build the prefix array", "O(n)"], ["One range sum from the prefix array", "O(1)"], ["One HashMap lookup", "O(1) expected"]], why: "The build touches each element once; afterwards every query is two reads." },
      { type: "short", q: "Which Java method gives a non-negative remainder for a negative sum?", answers: ["Math.floorMod", "floorMod", "Math.floorMod(sum, k)"], why: "% keeps the sign of the dividend; Math.floorMod does not." }
    ],
    lab: {
      title: "Run the Longest Consecutive Sequence harness", problem: "P0128",
      goal: "<p>Run a practice problem end to end on your machine: download the harness, run it, and paste the RESULT line back.</p>",
      setup: "<p>JDK 21 or newer in WSL or Windows. Check it with <code>java -version</code>.</p>",
      steps: ["<p>Download the harness below and open a terminal in your Downloads folder.</p>", "<p>Run it:</p><pre><code class=\"language-bash\">java --source 21 P0128.java</code></pre>", "<p>Paste the RESULT line into the problem page.</p>"],
      expected: "<p>The stub fails every test, so the last line looks like <code>RESULT P0128 … 0/… 000…</code>.</p>",
      verify: "<p>The problem page accepts the line and shows the pass pattern.</p>",
      fixes: [{ problem: "java: command not found", fix: "Install JDK 21 and open a new terminal." }, { problem: "error: class found on application class path", fix: "Run the file with --source 21 from its own folder." }, { problem: "The line is rejected", fix: "Paste the whole last line, including the 7-character check code." }],
      cleanup: "<p>Delete the downloaded file when you are done.</p>",
      reflection: "Which hidden test would you expect a sorted-array solution to fail, and why?"
    },
    summary: "<p>Sample summary: prefix sums answer range totals in O(1); a map of prefix counts counts exact sums; a difference array applies range updates.</p>",
    cheatsheet: "<table><thead><tr><th>Cue</th><th>Tool</th><th>Cost</th></tr></thead><tbody><tr><td>Many range sums, static data</td><td>Prefix array</td><td>O(n) build, O(1) query</td></tr><tr><td>Count subarrays with sum k</td><td>Prefix-count map</td><td>O(n) expected</td></tr><tr><td>Many range updates, one read</td><td>Difference array</td><td>O(1) per update</td></tr></tbody></table>",
    references: [{ title: "USACO Guide: Introduction to Prefix Sums", url: "https://usaco.guide/silver/prefix-sums" }]
  });
  m05.lessons = m05.lessons || {};
  m05.lessons["m05-l1"] = {
    id: "m05-l1", minutes: 45, label: "Good to know", prereqs: ["m02-l1"],
    simple: "<p>Sample second lesson: in-place work keeps a read index and a write index.</p>",
    analogy: { text: "<p>A ticket checker moves along the queue; the passengers with tickets step forward.</p>", limit: "<p>Real queues do not overwrite people.</p>" },
    how: "<p>Keep a write index w; every element worth keeping is copied to nums[w] and w grows.</p>",
    example: { title: "Moving zeroes", tabs: [{ label: "Sketch", code: "int w = 0;\nfor (int x : nums) if (x != 0) nums[w++] = x;", output: "[1, 3, 12, 0, 0]\n", illustrative: true }] },
    tryIt: [
      { type: "order", q: "<p>Put the steps of a read-write pass in order.</p>", items: ["Set w = 0", "Read each element", "Copy kept elements to nums[w] and grow w", "Fill the rest"], explain: "<p>The write index only moves for kept elements.</p>" },
      { type: "fill", q: "<p>Fill the blank so only non-zero values are kept.</p>", code: "for (int x : nums) if (x ___ 0) nums[w++] = x;", answer: "!=", accept: ["!="], explain: "<p>Keep the values that are not zero.</p>" },
      { type: "write", q: "<p>In one sentence: what does w mean after the loop?</p>", answer: "<p>w is the number of kept elements, and nums[0..w) holds them in their original order.</p>", explain: "<p>Say what the index means, not what it does.</p>" }
    ],
    completion: { type: "blanks", title: "Complete the read-write pass", code: "int w = 0;\nfor (int x : nums) {\n    if (x [[1]] 0) {\n        nums[[[2]]] = x;\n    }\n}", blanks: [{ answer: "!=", options: ["!=", "==", ">", "<"], why: "Keep the values that are not zero." }, { answer: "w++", why: "Write at w, then move it one slot on." }] },
    mistakes: [{ mistake: "<p>Moving w for every element.</p>", fix: "<p>Move it only when you keep an element.</p>" }],
    production: "<p>Compaction in place appears in buffer handling.</p>",
    deeper: "<p>Stable partitions keep order; unstable ones may not.</p>",
    interview: { answer: "<p>I keep a write index for the next free slot and copy each kept value there.</p>", followups: [{ q: "Is it stable?", a: "Yes: kept values keep their order." }, { q: "What is the cost?", a: "O(n) time and O(1) extra space." }] },
    recall: { line: "A write index marks the end of the kept part.", cards: [{ front: "What does w hold after a read-write pass?", back: "The number of kept elements." }, { front: "When does w move?", back: "Only when an element is kept." }] },
    references: [{ title: "Java SE 21 API: Arrays", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html" }],
    quick: [
      { type: "multi", q: "Which statements about a read-write pass are true?", options: [{ t: "It runs in O(n) time", ok: true, why: "One pass." }, { t: "It needs O(n) extra space", ok: false, why: "It works in place." }, { t: "It keeps the order of kept values", ok: true, why: "Kept values are copied left to right." }] },
      { type: "order", q: "Order the parts of the loop.", items: ["Read x", "Test x", "Write x at w"], why: "Read, decide, write." },
      { type: "match", q: "Match the index with its role.", pairs: [["r", "reads every element"], ["w", "marks the next free slot"]], why: "Two indices, two jobs." }
    ]
  };
  const m06 = (C.modules.m06 = C.modules.m06 || { id: "m06", lessons: {} });
  m06.quiz = [
    { type: "single", q: "Which cue points to a variable sliding window?", options: [{ t: "The longest stretch with a rule that breaks as it grows", ok: true, why: "Grow until invalid, shrink until valid." }, { t: "An exact count of subarrays with negatives", ok: false, why: "That is prefix sums with a map." }] },
    { type: "short", q: "In a fixed window of size k, which element leaves when nums[i] enters?", answers: ["nums[i - k]", "nums[i-k]"], why: "The window covers i − k + 1 .. i." },
    { type: "single", q: "Two pointers on a sorted array: the pair sum is too small. Which pointer moves?", options: [{ t: "left++", ok: true, why: "Only a larger left value can raise the sum." }, { t: "right--", ok: false, why: "That lowers the sum further." }] },
    { type: "short", q: "What is the time of a two-pointer pass over n elements? (Big-O)", answers: ["O(n)", "n"], why: "Each pointer moves at most n times." }
  ];
  C.drills = {
    patternCards: [
      { id: "pc-s1", module: "m05", statement: "Count the stretches of daily fares whose total is exactly k; fares can be negative after refunds.", constraints: "n ≤ 2·10^5", pattern: "prefix-sums", alternatives: ["hashing"], complexity: "O(n)", cue: "An exact sum over contiguous stretches with negatives: prefix sums with a count map." },
      { id: "pc-s2", module: "m05", statement: "Answer 10^5 queries for the number of passengers between stations l and r on a fixed day.", constraints: "n, q ≤ 10^5", pattern: "prefix-sums", complexity: "O(n + q)", cue: "Many range totals on data that does not change: a prefix array." },
      { id: "pc-s3", module: "m05", statement: "Is there a pair of tickets whose prices add up to the voucher value?", constraints: "n ≤ 10^5, unsorted", pattern: "hashing", complexity: "O(n)", cue: "A pair with a target sum in an unsorted array: complement lookup in a set." },
      { id: "pc-s4", module: "m06", statement: "The longest stretch of a route with no station visited twice.", constraints: "n ≤ 10^5", pattern: "sliding-window", alternatives: ["two-pointers"], complexity: "O(n)", cue: "Longest contiguous stretch with a rule that breaks as it grows: a variable window." },
      { id: "pc-s5", module: "m06", statement: "In a sorted list of fares, find two that add up to exactly the budget.", constraints: "n ≤ 10^5, sorted", pattern: "two-pointers", complexity: "O(n)", cue: "Sorted input and a pair: opposite-end pointers." },
      { id: "pc-s6", module: "m08", statement: "The smallest train capacity that moves every group within d days.", constraints: "n ≤ 5·10^4, weights ≤ 500", pattern: "binary-search-answer", complexity: "O(n log S)", cue: "Minimise a value whose feasibility is monotonic: binary search on the answer." },
      { id: "pc-s7", module: "m11", statement: "For each day, how many days until a warmer one?", constraints: "n ≤ 10^5", pattern: "monotonic-stack", complexity: "O(n)", cue: "The next greater element for every index: a monotonic stack." },
      { id: "pc-s8", module: "m12", statement: "The k busiest stations out of a million records.", constraints: "n ≤ 10^6, k ≤ 100", pattern: "heap", complexity: "O(n log k)", cue: "Top k of many: a heap of size k." },
      { id: "pc-s9", module: "m13", statement: "Merge every overlapping platform booking into blocks.", constraints: "n ≤ 10^4", pattern: "intervals", complexity: "O(n log n)", cue: "Overlapping ranges: sort by start, then merge." },
      { id: "pc-s10", module: "m18", statement: "The fewest train changes between two stations.", constraints: "V, E ≤ 10^5", pattern: "graph-traversal", complexity: "O(V + E)", cue: "Fewest steps in an unweighted graph: BFS." }
    ],
    tracing: [
      { id: "tr-off-by-one-sample", defect: "off-by-one", module: "m01", title: "A loop that starts at 1", file: TRACE_FILE, question: "<p>What does this program print?</p>", output: "210\n", explain: "<p>The loop starts at index 1, so the first fare (40) is never added: 55 + 70 + 85 = 210.</p>" },
      { id: "tr-modulo-sample", defect: "modulo", module: "m02", title: "Remainders of a negative number", file: TRACE2_FILE, question: "<p>What does this program print?</p>", output: "-1\n2\n", explain: "<p><code>%</code> keeps the sign of the dividend; <code>Math.floorMod</code> does not.</p>" }
    ],
    findBug: [
      { id: "fb-overflow-sample", defect: "overflow", module: "m02", title: "Total revenue of a long day", code: "static int total(int[] fares) {\n    int sum = 0;\n    for (int f : fares) sum += f;\n    return sum;\n}", bugLine: 2, input: "200000 fares of ₹20000", expected: "4000000000", observed: "-294967296", fix: "long sum = 0;", explain: "<p>The total exceeds 2³¹ − 1, so an <code>int</code> wraps around. Use <code>long</code> and return it.</p>" }
    ]
  };
  C.files = Object.assign({}, C.files, { [TRACE_FILE]: TRACE_CODE, [TRACE2_FILE]: TRACE2_CODE });
  C.exampleRuns = Object.assign({}, C.exampleRuns, { [TRACE_FILE]: { ok: true, kind: "example", output: "210\n", ms: 640 } });
  C.reference = {
    cheatsheets: [
      { id: "constraints", title: "Constraints to complexity", module: "m03", html: "<table><thead><tr><th>n up to</th><th>Target</th></tr></thead><tbody><tr><td>10</td><td>O(n!)</td></tr><tr><td>20</td><td>O(2^n)</td></tr><tr><td>10^5</td><td>O(n log n)</td></tr><tr><td>10^7</td><td>O(n)</td></tr></tbody></table>" },
      { id: "edge-cases", title: "The edge-case checklist", html: "<ul><li>Empty input</li><li>One element</li><li>Duplicates</li><li>Negatives and zero</li><li>Maximum values and overflow</li></ul>" }
    ],
    toolbox: [
      { id: "collections", title: "Java collections and their costs", html: "<table><thead><tr><th>Call</th><th>Cost</th></tr></thead><tbody><tr><td>HashMap.get</td><td>O(1) expected</td></tr><tr><td>TreeMap.get</td><td>O(log n)</td></tr><tr><td>ArrayDeque.push</td><td>O(1) amortised</td></tr></tbody></table>" },
      { id: "pitfalls", title: "Pitfalls", html: "<ul><li><code>Integer</code> compared with <code>==</code></li><li><code>list.remove(int)</code> versus <code>remove(Object)</code></li></ul>" }
    ],
    commands: [{ title: "Running harnesses", items: [{ cmd: "java --source 21 P0560.java", what: "Run the single-file harness." }, { cmd: "bash run-tests.sh", what: "Run a judge-style package." }] }]
  };
  C.method = {
    stuck: [
      { id: "rules", title: "The rules", html: "<ol><li>Work the example by hand first.</li><li>Take hints only on the ladder.</li><li>Retry from a blank editor.</li></ol>" },
      { id: "ladder", title: "The time ladder and hint levels", html: "<p>Hint 1 at 20 minutes, hint 2 at 28, the key idea at 33, the solution at 40.</p>" },
      { id: "six", title: "The six questions", html: "<p>Contract, constraints, an example by hand, the brute force, its bottleneck, the invariant.</p>" }
    ],
    research: [
      { id: "retrieval", claim: "Testing yourself beats rereading.", finding: "Students who practised recall remembered more a week later than students who reread.", source: "Roediger & Karpicke (2006)", url: "https://doi.org/10.1111/j.1467-9280.2006.01693.x" },
      { id: "spacing", claim: "Spaced practice beats massed practice.", finding: "The best gap grows with how long you need to remember.", source: "Cepeda et al. (2008)", url: "https://doi.org/10.1111/j.1467-9280.2008.02209.x" }
    ]
  };
  return C;
}

/** Writes .work/learn/<name>.html from the built page, with the sample content when sample is true. */
export function buildFixture({ src = path.join(ROOT, "dsa-mastery-java-course.html"), sample = true, name } = {}) {
  const { html, match, course } = readCourse(src);
  const out = path.join(ROOT, ".work/learn", (name || (sample ? "sample" : "empty")) + ".html");
  return writeCourse(html, match, sample ? addSample(course) : emptyBanks(course), out);
}

/** The "empty" variant: the banks these screens render are removed, and one module loses its
 *  cheat sheet, so the empty states can be tested now that the real banks are written. */
export function emptyBanks(C) {
  C.reference = {}; C.method = {}; C.drills = {};
  if (C.modules && C.modules.m05) C.modules.m05 = Object.assign({}, C.modules.m05, { cheatsheet: "" });
  return C;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(buildFixture({ sample: true }));
  console.log(buildFixture({ sample: false }));
}
