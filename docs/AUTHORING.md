# Authoring guide

This is the contract for everyone who writes course content: problem pages, lessons, module pages and the data banks. The app renders exactly these fields, and `tools/validate.mjs` enforces them. Read it fully before writing. The reference examples are:

- Problem page: `src/content/problems/P0560.js` with `practice/problems/P0560/` (tests.json, Brute.java, Gen.java) and `practice/solutions/P0560/Solution.java`.
- Other problem kinds (tests and Java only; their page prose is still to be written): design `P0146`, driver `P0141`, checker `P0210`, judge-style `CSES1068`.
- Pattern lesson: `src/content/modules/m05/m05-l4.js`, with `practice/examples/m05-l4/PrefixDemo.java` and `practice/templates/m05-l4.java`.

## 1. Who the course is for, and how to write

The learner is Purvam Prajapati, a software engineer at TCS in India who writes Java and SQL, is moving to a product-company role in 2027, and studies about 60 minutes on weekday evenings. The course takes him from shaky fundamentals to solving an unseen medium in about 25–30 minutes in clean Java, with understanding: for every pattern he can say when it applies, why it is correct, what it costs and what breaks it.

Style rules (the validator flags some of these):

- Plain English, short sentences, one idea per paragraph. Define every term at first use. No filler, no hype, no "obviously".
- **British/Indian spelling**: practise (verb) / practice (noun), optimise, behaviour, analyse, modelling, labelled, colour, neighbour, memoisation, serialise, centre, travelling.
- Avoid: delve, leverage, robust, landscape, pivotal, foster, seamless, "serves as", "stands as", "it's worth noting", em-dash chains.
- Use the reader's terms: "invariant", "time ladder", "hint level", "insight card", "defect log", "harness", "separating test".
- **Never copy a problem statement** or any text from LeetCode, CSES, AtCoder, books or courses. Paraphrase contracts in your own words and link the official page. Write original explanations.
- The running scenario is **Rail Saathi**, a fictional Indian railway network and booking service (stations, trains, platforms, timetables, fares, waitlists, passenger counts, ₹, Indian cities). Never describe a real railway's or real company's internal systems.
- Java: all code at the **Java 21 language level** (records, pattern-matching `switch`, sequenced collections are fine). Java 25 conveniences (compact source files, instance `main`, `IO.println`) may appear only in prose, labelled "local only". Use `ArrayDeque` (not `Stack`/`LinkedList`), `Integer.compare` or `Comparator.comparingInt` (never `a - b`), `lo + (hi - lo) / 2`, `long` where sums can overflow.
- HTML in content strings: use `<p>`, `<b>`, `<i>`, `<code>`, `<ul>/<ol>/<li>`, `<pre><code>` (Java inside is highlighted), `<table>`, `<sup>`, `<sub>`, and `<details class="disclosure"><summary>…</summary>…</details>` for a model answer behind a reveal. No inline styles, no scripts, no event handlers, no images. Escape `<` as `&lt;` inside HTML text (for example `i &lt; n`). Inside `<code>` you still must escape `<` and `&`.
- Every runnable Java snippet shown as a worked example must come from a file that the tools run (section 5.3). Short fragments inside prose (`<code>map.merge(sum, 1, Integer::sum)</code>`) are fine.

## 2. Files and commands

| What | Where |
|---|---|
| Problem page (prose) | `src/content/problems/<ID>.js` |
| Problem tests and helpers | `practice/problems/<ID>/tests.json`, `Gen.java`, `Brute.java`, `Hooks.java`, `Custom.java` |
| Reference solution | `practice/solutions/<ID>/Solution.java` (or `Main.java` for judge-style) |
| Module page | `src/content/modules/<mid>/module.js` |
| Lesson | `src/content/modules/<mid>/<lessonId>.js` |
| Worked examples, templates | `practice/examples/<lessonId>/*.java`, `practice/templates/<lessonId>.java` |
| Course structure (do not edit) | `src/content/outline.js`, `taxonomy.js`, `widgets.js` |

IDs: LeetCode `P` + four digits (`P0560`), CSES `CSES` + number, AtCoder DP Contest `ATDP` + letter (`ATDPA`), originals `RS01`…`RS36`. The outline (`src/content/outline.js`) lists the home module of every core problem, the briefs of the original problems, and every lesson's first problem.

Commands (run from the repository root; JDK 21 is found automatically):

```
node tools/run-java.mjs --only P0560,P0001      # run every Java check for these problems (add --force to rerun)
node tools/validate.mjs --module m05             # validate one module's lessons and its home problems
node tools/validate.mjs --module m05 --problems-only
node tools/run-examples.mjs --module m05         # run worked examples, compile templates
```

`run-java.mjs` writes `generated/java/<ID>.json`. A problem is finished when `run-java` prints `ok` for it and `validate` shows no errors for it. Warnings about spelling or words to avoid must also be fixed.

**Working in parallel.** Several authors work at the same time. Only create or edit the files you were assigned. Never edit `tools/`, `practice/harness/`, `src/app/`, `src/content/outline.js`, `taxonomy.js`, `widgets.js`, or another author's files. If something outside your files blocks you (a tool bug, a wrong outline entry, a premium problem), work around it if you can and report it in your final message.

## 3. Problem pages

### 3.1 The page file

`src/content/problems/<ID>.js` exports one object. Every field below is required unless marked optional. HTML strings are template literals.

```js
export default {
  id: "P0560",
  source: "LeetCode 560",            // "CSES 1192", "AtCoder DP Contest A", "Rail Saathi original"
  site: "leetcode",                  // leetcode | cses | atcoder | original
  num: 560,                          // LeetCode or CSES number (omit for originals)
  letter: "A",                       // AtCoder DP Contest only
  title: "Subarray Sum Equals K",    // must equal the official title exactly (the validator checks)
  url: "https://leetcode.com/problems/subarray-sum-equals-k/",   // official page (omit for originals)
  difficulty: "Medium",              // Easy | Medium | Hard (LeetCode's own rating for LeetCode)
  tier: 1,                           // 1–4, from the tier table in section 7
  minutes: 30,                       // estimated minutes for a first attempt (10–90)
  patterns: ["prefix-sums", "hashing"],  // ids from outline.patterns; the first is the main one
  module: "m05",                     // the home module from the outline
  seenInGuide: true,                 // optional: he practised it in the 90-day guide

  statement: `...`,                  // originals only: the full statement in your words, with input and output
  examples: [ { input: "...", output: "...", explain: `...` } ],   // originals only, at least two

  contract: `<p>...</p>`,            // paraphrase: what goes in, what comes out, what counts as valid
  clarify: [ { q: "...", a: "..." } ],   // 2–5 clarifying questions an interviewer expects, with answers
  constraints: `<p>...</p>`,         // the constraint line, paraphrased
  target: `<p>...</p>`,              // what the constraints allow (use the M3 table) and why
  handExample: { input: "...", answer: "...", accept: ["..."], explain: `...` },
       // the learner types the expected output before hints and the solution unlock;
       // accept lists the accepted spellings (the app ignores spaces and case)
  six: { contract, constraints, example, brute, bottleneck, invariant },   // model answers, plain strings
  hints: { h1: `...`, h2: `...`, idea: `...` },   // h1 a direction; h2 the key invariant or state; idea the key idea
  steps: [ { label: "Set up the window", html: `...` }, ... ],   // the approach under subgoal labels (2–6 steps)
  correctness: `...`,                // an invariant (initialisation, maintenance, termination), induction,
                                     // an exchange argument or optimal substructure; no hand-waving
  complexity: `...`,                 // time and space derived step by step, including Java collection costs
  traceNote: `...`,                  // optional: what to watch in the recorded trace table
  wrong: [ ... ],                    // common wrong versions with separating tests (section 3.4)
  variations: [ `...` ],             // 2–4 variations or related problems and how the idea changes
  explain: `...`,                    // a 60–90 second explain-aloud script, first person, as spoken
  followups: [ { q, a } ],           // two likely interviewer follow-ups with short answers
  insight: { trigger, technique, invariant, trap },   // the insight card (plain strings)
  related: ["P0525", "P0974"]        // optional: related core or extra problem ids
};
```

The solution code shown on the page is the reference solution file, with the trace lines removed. The trace table, the wrong versions' outputs and the test results come from the Java run, so never type them into the page.

### 3.2 tests.json for method problems (LeetCode style)

```json
{
  "kind": "method",
  "method": "subarraySum",
  "params": ["nums", "k"],
  "compare": "exact",
  "stub": "class Solution {\n    public int subarraySum(int[] nums, int k) {\n        return 0;\n    }\n}\n",
  "tests":  [ { "a": [[1, 1, 1], 2], "e": 2, "n": "two overlapping subarrays" } ],
  "hidden": [ { "a": [[0, 0, 0], 0], "e": 6, "n": "all zeros, k = 0" }, { "a": [[-1, -1, 1], 0], "n": "no e: filled from the reference" } ],
  "perf":   [ { "n": "n = 20 000 random values", "lim": 2000 } ],
  "stress": { "trials": 400, "seed": 7 },
  "trace":  { "a": [[1, 2, 3], 3] }
}
```

- `a` is the argument list as JSON. Arrays, nested arrays, strings, numbers, booleans and `null` are converted to the parameter types of your method (`int[]`, `int[][]`, `char[][]` from strings or one-letter strings, `String`, `long`, `List<Integer>`, `List<List<String>>`, `ListNode` from a JSON array, `TreeNode` from a LeetCode-style level-order array with `null`s). Add `"helpers": ["ListNode"]` or `["TreeNode"]` so the classes are included.
- Keep every number in tests.json within ±9 007 199 254 740 991 (2⁵³ − 1), because test data passes through JavaScript in the browser. Larger values belong in a generator, or in strings converted by an `adapt` hook.
- `e` is the expected return value as JSON. **Visible tests need `e` written by hand** (that checks your understanding against the reference). Hidden tests may omit `e`; it is then taken from the reference and also checked against `Brute.java` when there is one.
- At least **3 visible and 4 hidden tests**. Cover the edge-case checklist that applies: empty, one element, two elements, duplicates, all equal, negatives, zero, maximum values and overflow, sorted and reverse-sorted. Keep each test small (under 60 KB; use `perf` for large inputs).
- A method that returns a `ListNode` or `TreeNode` and returns `null` is recorded as `[]` (an empty list or tree), so write `"e": []` for that case.
- Small performance answers (up to about 4 KB of JSON) are stored in full and compared with the problem's `compare` mode (so `float` tolerance applies); larger ones are stored as hashes and must match exactly.
- `compare`: `exact` (default); `unordered` (the order of the top-level list does not matter, for example "return all triplets in any order"); `unordered-deep` (also the order inside each inner list, for example group anagrams); `float` (with `"tol": 1e-5`); `checker` (several answers are valid; see `Hooks.check`).
- `returnArg`: for in-place methods that return `void` (Move Zeroes), the index of the argument whose final value is compared, for example `"returnArg": 0`.
- `stub`: the class and method signature the learner starts from, exactly as LeetCode gives it (`class Solution { public ... }`), with imports if the signature needs them.
- `perf`: 1–3 performance tests at or near the maximum constraints. `lim` is the time limit in milliseconds for that test (about 1–2 s for O(n) or O(n log n) at n = 10⁵–10⁶; size the input so that the reference takes under about 200 ms and a too-slow approach takes several seconds). Each perf test needs a generator `perfInput<i>` in `Gen.java`. Their expected answers are stored as hashes computed from the reference.
- `stress`: optional, for problems where a simple brute force exists. Needs `Brute.java` and `Gen.stressInput`.
- `trace`: a small input for the recorded trace table (section 3.5). Strongly recommended.
- `limitMs`: optional default limit per test (3000).

`Gen.java` (no imports needed; `java.util.*` is available):

```java
class Gen {
    static Object[] perfInput0(Random rnd) {          // one per perf test, in order
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(2001) - 1000;
        return new Object[]{nums, 5};                  // the argument list; typed Java values are fine
    }
    static Object[] stressInput(Random rnd, int t) {   // small random inputs for the stress test
        ...
    }
}
```

`Brute.java`: `class Brute` with the same method signature as `Solution`, written the slow and obviously correct way. It is used as an oracle for hidden tests and stress tests.

### 3.3 Other problem kinds

**Design problems** (LRU Cache, Min Stack): `"kind": "design"`, `"target": "LRUCache"` (the class under test), and tests with LeetCode's two arrays: `"ops": ["LRUCache", "put", "get"]`, `"a": [[2], [1, 1], [1]]`, `"e": [null, null, 1]` (null for the constructor and for `void` methods). The perf generator returns `new Object[]{ops, args}` with `List<String>` and `List<List<Object>>`. See `P0146`. If an operation's arguments need conversion (for example a nested list), define `static List<?> designArgs(String op, List<?> a)` in `Hooks.java`.

**Driver problems** (inputs that JSON cannot express, such as a linked list with a cycle, two lists that share nodes, random pointers, a graph to clone): `"kind": "driver"` and `Hooks.java` with `static Object drive(Object[] a)` that builds the input from JSON values, calls `new Solution().method(...)` and returns a JSON-friendly answer (for a node, return its index or value). See `P0141`. `params` names the JSON arguments for display.

**Checker problems** (any valid answer is accepted): `"compare": "checker"` and `Hooks.java` with `static boolean check(Object[] args, Object actual, Object expected)`. `args` are the raw JSON values; `actual` is what the solution returned (typed Java); `expected` is the reference's answer as JSON, or `null` for perf tests (then check validity only, computing anything you need inside the hook). See `P0210`.

Hook helpers available inside `Hooks.java`: `asInt`, `asLong`, `asDouble`, `asStr`, `ints`, `longs`, `ints2`, `chars2`, `strs` (each accepts JSON lists or Java arrays), `json(value)` (any Java value as JSON), `canon(value)` (canonical JSON text). Optional hooks: `static Object[] adapt(Object[] a)` (rewrite JSON arguments before conversion) and `static Object post(Object result, Object[] typedArgs)` (rewrite the result, for example return `Arrays.copyOf(nums, k)` for Remove Duplicates).

**Judge-style problems** (CSES, AtCoder, original OA problems): `"kind": "stdin"`, a reference `practice/solutions/<ID>/Main.java` (`public class Main` reading standard input with `BufferedReader`, writing with one `StringBuilder` or `PrintWriter`), and:

```json
{
  "kind": "stdin",
  "compare": "tokens",
  "limitS": 2,
  "tests":  [ { "in": "3\n", "out": "3 10 5 16 8 4 2 1\n", "n": "the sample walk" } ],
  "hidden": [ { "in": "113383\n", "n": "passes 2^31 - 1" } ],
  "perf":   [ { "args": "200000 7", "n": "n = 2*10^5" } ]
}
```

- `compare`: `tokens` (whitespace-separated tokens must match), `float` (with `tol`), or `custom` with `Custom.java`: `class Custom { static boolean custom(String input, String expected, String actual) { ... } }`.
- Visible tests need `out` written by hand; hidden tests may omit it (filled from the reference and checked against `Brute.java` if present, a `public class Brute` reading standard input).
- At least 2 visible and 6 tests in total. `Gen.java` is a program: `public class Gen { public static void main(String[] args) }` that prints one input to standard output from the given arguments (use a fixed seed from the arguments). Each perf test's `args` are passed to it.
- The page's `contract` paraphrases the input and output format.

### 3.4 Wrong versions and separating tests

Every page lists the bugs learners really make for this problem (2–4). Each wrong version is produced from the reference by an exact text replacement, or given in full:

```js
{ id: "w1", label: "Inserting before querying", defect: "update-order",
  find: "...exact text from Solution.java, occurring exactly once...",
  replace: "...the buggy text...",
  why: `<p>Why it fails, in terms of the invariant.</p>`,
  test: { a: [[1], 0], e: 0 },     // the separating test: the reference passes it, the wrong version fails
  stress: true }                    // optional: the stress test must catch this bug too
// or  code: "class Solution { ... }"  for a different approach (a sliding window where it fails)
// or  testIndex: 6                    (1-based index into tests + hidden; required for judge-style problems)
// or  perf: 1                         (1-based perf test, for "too slow" versions; the run uses the real time limit)
```

- `defect` must be a category id from `src/content/taxonomy.js` (`contract`, `constraint`, `wrong-technique`, `off-by-one`, `state-leak`, `invariant`, `update-order`, `edge-case`, `overflow`, `collection-trap`, `null-pointer`, `visited`, `recursion`, `greedy`, `modulo`, `too-slow`, `io`, `other`).
- Prefer the smallest separating test, because the learner will trace it by hand.
- `run-java` verifies every claim: the reference passes the separating test, the wrong version fails it, and the stress test catches versions marked `stress`. It also writes the buggy file to `practice/solutions/<ID>/wrong-<id>.java`.
- Include at least one "too slow" version (brute force against a perf test, `defect: "too-slow"`) when the brute force is a tempting answer.

### 3.5 Recorded trace tables

Add `Trace.row(...)` calls to the reference solution on lines ending with `// @trace`. They are removed from the code the learner sees, and run only for the `trace` input. Each call takes name/value pairs (any Java values; up to 60 rows are kept):

```java
Trace.row("i", i, "sum", sum, "count", count, "map", new TreeMap<>(countByPrefix)); // @trace
```

Use a `TreeMap` copy for maps and `.clone()` or `Arrays.copyOf` for arrays so each row shows the state at that moment. Choose 4–6 columns that show the invariant.

### 3.6 Originals (Rail Saathi problems)

`site: "original"`, `source: "Rail Saathi original"`, and a full `statement` (story, input, output, constraints) plus at least two `examples`. Follow the brief in `outline.originals`, keep the story short (two or three sentences), and make the constraints precise. Use `kind` from the brief. Originals need especially thorough tests (at least 4 visible, 6 hidden, perf), because no judge exists for them.

### 3.7 Quality bar for a problem page

- The contract is a faithful paraphrase. The clarifying questions are the ones an interviewer would expect (empty input, duplicates, negatives, ties, exactly one answer, overflow).
- `target` connects the constraint numbers to a complexity class.
- `steps` labels are subgoals ("Set up the window", "Expand", "Shrink until valid", "Record the answer").
- `correctness` is a real argument a sceptical interviewer would accept.
- `complexity` derives the cost and names the Java collection costs.
- `explain` reads like speech: what you checked first, the idea, the invariant, the complexity, the tests you would run.
- The hints climb: h1 does not give away the idea; h2 names the state or invariant; idea is enough to code from.

## 4. Lessons

### 4.1 The lesson file

`src/content/modules/<mid>/<lessonId>.js` exports one object (see `m05-l4.js`). Parts in the order the page shows them:

| Field | Content |
|---|---|
| `id`, `minutes: 60`, `label` (`Core`, `High priority`, `Good to know`), `prereqs` (lesson ids) | header |
| `simple` | In simple words: 2–4 sentences, no jargon |
| `analogy: { text, limit }` | one short paragraph, and one sentence on where it stops being accurate |
| `how` | the precise explanation |
| `diagrams` (optional, recommended) | `[{ id, title, alt, svg }]`: inline SVG with `viewBox`, using the classes `c-box`, `c-hl` (highlight), `c-alt` (second highlight), `c-mute`, `t` (text), `t-s` (small text), `t-b` (bold), `ar` (arrow line), `ln` (plain line). No fixed colours. `alt` is the full text description for screen readers. Keep text at least 12 px at the viewBox scale and make sure it reads at 320 px wide (viewBox width ≤ 640) |
| `example: { title, tabs: [{ label, file, output, stdin? }], note }` | worked example: a runnable file under `practice/examples/<lessonId>/` and its exact output (the runner compares). Several tabs for variants |
| `tryIt` | 1–3 active tasks (section 4.3); the learner commits before the reveal |
| `mistakes: [{ mistake, fix }]` | 3–5 real misconceptions and bugs |
| `production` | how teams use it at work: trade-offs, performance, real systems |
| `deeper` | Go deeper (collapsed): detail for follow-up questions, Tier 4 ideas |
| `interview: { answer, followups: [{q, a}, {q, a}] }` | for pattern lessons a 60–90 second spoken answer (approach, invariant, complexity); otherwise 30–45 seconds; exactly two follow-ups |
| `recall: { line, cards: [{ front, back }] }` | one-line summary; cards: 3–5 for pattern lessons (a cue to the pattern, the invariant, the complexity, a Java pitfall), 2–4 otherwise. Fronts are retrieval questions |
| `references: [{ title, url }]` | 1–3 primary references (Java SE 21 API docs, CP-Algorithms, USACO Guide, CSES book, papers) |
| `quick` | exactly three quick questions (section 4.4) |

### 4.2 Pattern lessons (every lesson in M4–M27, and 2.2)

Set `isPattern: true` and add:

| Field | Content |
|---|---|
| `cues: { when: [...], not: [...] }` | recognition cues in statements and constraints; anti-cues ("Not when …") that point elsewhere |
| `idea` | the idea in one sentence |
| `invariant` | the invariant written as the code comment you would put above the loop (`// ...`) |
| `correctness` | why it is correct (loop invariant with initialisation, maintenance and termination; induction; exchange argument; cut property; optimal substructure) |
| `cost` | time and space derived step by step, amortised cost and recursion stack space where relevant, the cost of each Java collection call used |
| `template: { file, varies }` | `practice/templates/<lessonId>.java`: the Java 21 template (one or more static methods in a non-public class), commented with the invariant; `varies` says what changes between problems. It must compile |
| `trace: { widget, engine, input, intro, second: { input, columns, intro } }` | a prediction-first trace on a known visualiser engine from `src/content/widgets.js`, with an input in the documented format; `second` is a second input the learner traces into a table with the given column names, without the visualiser |
| `completion` | a Parsons problem or a fill-the-blank version of the template (section 4.5) |
| `ladder: { warmup, core, stretch, disguised, deeper }` | problem ids (core or extra bank) for each rung; `disguised` hides the pattern in its statement; `deeper` is a list of `{ title, url }` on CSES, AtCoder or Codeforces. Never list a problem held back for OA simulations, or one that a later checkpoint, diagnostic or unnamed practice session uses (the validator checks) |
| `bugs: [{ ref: "P0560#w1" }]` | 2–4 common bugs, each a verified wrong version of a core problem (its separating test is shown) |
| `whatIf: [{ q, a }]` | 2–4: change one constraint (negatives, duplicates, a stream, k very large) and say what breaks and what replaces the pattern |
| `contrast: { pattern, text }` | the look-alike pattern and the cue that separates them |

`production` must name where the structure or algorithm runs in real systems, and `interview.answer` is the 60–90 second version.

### 4.3 Try-it tasks

```js
{ type: "predict", q: `...`, answer: "21", accept: ["21"], explain: `...` }            // typed answer, tolerant match
{ type: "choose", q: `...`, options: [{ t, ok, why }] }                                 // exactly one ok
{ type: "fixbug", q: `...`, code: "...", answer: "the fixed line", accept: [...], explain: `...` }
{ type: "fill", q: `...`, code: "... ___ ...", answer: "...", accept: [...], explain: `...` }
{ type: "order", q: `...`, items: ["first", "second", "third"], explain: `...` }      // items in the correct order
{ type: "write", q: `...`, answer: `model answer`, explain: `...` }                    // free text, self-checked
```

Accepted answers are compared ignoring case, spaces and trailing punctuation. Every answer you claim about Java output must be checked by running code (put the snippet in `practice/examples/<lessonId>/` as an extra file: `extraFiles: [{ file, run: true, output }]` on the lesson).

### 4.4 Quiz questions (quick questions and module quizzes)

```js
{ type: "single", q: "...", options: [{ t: "...", ok: true, why: "..." }, { t: "...", ok: false, why: "..." }] }
{ type: "multi",  q: "...", options: [...] }                      // one or more ok
{ type: "short",  q: "...", answers: ["accepted", "spellings"], why: "..." }
{ type: "order",  q: "...", items: ["in", "correct", "order"], why: "..." }
{ type: "match",  q: "...", pairs: [["left", "right"], ...], why: "..." }
```

Every option needs `why`, explaining why it is right or wrong. Distractors are realistic mistakes, not jokes.

### 4.5 Completion tasks

Parsons (two-dimensional: order and indentation):

```js
completion: { type: "parsons", title: "...",
  lines: [ { code: "for (int x : nums) {", indent: 0 }, { code: "sum += x;", indent: 1 }, ... ],   // the correct program in order
  distractors: [ { code: "...", indent: 1, defect: "off-by-one", why: "..." } ] }                  // realistic bugs
```

Fill the blanks:

```js
completion: { type: "blanks", title: "...", code: "while (lo [[1]] hi) {\n    int mid = [[2]];\n ...",
  blanks: [ { answer: "<", options: ["<", "<=", "!="], why: "..." }, { answer: "lo + (hi - lo) / 2", options: [...], why: "..." } ] }
```

Distractors come from the defect taxonomy: `<=` for `<`, a missing `left++`, `int` where `long` is needed, marking visited too late.

## 5. Module pages

### 5.1 module.js

```js
export default {
  id: "m05",
  intro: `<p>...</p>`,                     // why this module matters, what it builds on, 1–2 paragraphs
  objectives: ["...", "..."],               // "By the end of this module you can …": 4–7 concrete, testable items
  quiz: [ ... ],                            // 10–15 questions (section 4.4), mixing types, covering every lesson
  lab: { ... },                             // section 5.2
  summary: `...`,                           // a one-screen summary: patterns, invariants, costs, traps
  cheatsheet: `...`,                        // printable: templates in short, the cue table, the costs
  references: [ { title, url } ]            // 2–5 authoritative references for the module
};
```

### 5.2 The module lab

In this course practice sessions take the place of labs, so a module's lab is usually one practice problem run end to end on the learner's machine with the downloadable harness, plus one extra investigation (a stress test, a timing comparison, a planted bug to find).

```js
lab: {
  title: "...", goal: `...`, problem: "P0128",     // optional: the problem whose harness the lab uses
  setup: `...`,                                     // what to install or download (JDK 21+, the harness file)
  steps: [ `...`, `...`, `...` ],                   // numbered steps with exact commands in <pre><code>
  expected: `...`,                                   // the expected output (from a real run)
  verify: `...`,                                     // how to confirm it worked (the RESULT line accepted, a number to check)
  fixes: [ { problem: "...", fix: "..." } ],        // the three most likely failures and their fixes
  cleanup: `...`,                                    // what to delete afterwards (nothing in the cloud costs money here)
  reflection: "...",                                 // one reflection question
  files: ["labs/m05/..."]                            // optional starter files committed under labs/<mid>/
}
```

Commands: `java --source 21 P0128.java` (the single-file harness), `java --source 21 StressP0128.java 7 400` (the stress test), `bash run-tests.sh` or `powershell -ExecutionPolicy Bypass -File run-tests.ps1` (judge-style). The learner uses WSL 2 or Windows with JDK 21 or newer.

## 6. Data banks

- **Extra problems** `src/content/extras.js`: `export default [{ id: "P0974", source: "LeetCode 974", site, num, title, url, difficulty, tier, patterns: [...], module, hint1: "a direction", hint2: "the key idea" }]`. Free problems only (check `research/data/leetcode-catalogue.json`: `paid` must be false), titles exactly as published, not already core problems.
- **Interview questions** `src/content/questions/*.js`: `export default [{ id, category, module, difficulty: 1–3, frequency: "very common" | "common" | "occasional", q, answer: `...`, why: `...`, followups: [{ q, a }, { q, a }] }]`. Categories: `internals` (data-structure internals and costs), `java`, `choosing` (algorithms and trade-offs), `proofs` (correctness), `testing` (testing and debugging).
- **Glossary** `src/content/glossary.js`: `[{ term, def, module, see: [...] }]`.
- **Drills** `src/content/drills.js`: statement-to-pattern cards `{ id, statement, constraints, pattern, complexity, cue }`, tracing drills and find-the-bug items per defect category.

## 7. Pattern tiers (from the course brief)

| Tier | Patterns |
|---|---|
| 1 | hashing and counting; two pointers; sliding windows; prefix sums and difference arrays; sorting with comparators; binary search on an index and on the answer; stacks and monotonic stacks; linked-list surgery; tree DFS and BFS; BST invariants; heaps and top-k; intervals; grid and graph BFS/DFS; backtracking for subsets and permutations; 1-D DP; small designs such as an LRU cache |
| 2 | topological sort; union-find; Dijkstra and BFS over expanded states; grid DP; string DP; knapsack; LIS in O(n log n); tries; greedy with exchange arguments; monotonic deque; bit-manipulation basics; matrix manipulation; quickselect; multi-source BFS |
| 3 | interval DP; tree DP; bitmask DP; Fenwick and segment trees; KMP, Z-function and rolling hashes; minimum spanning trees; 0-1 BFS; Bellman–Ford; sweep lines; randomisation; number theory; meet in the middle |
| 4 | strongly connected components; bridges and articulation points; digit DP; DP optimisations; suffix structures; flows and matching; Manacher; square-root decomposition |

A problem's tier is the tier of the pattern it mainly exercises.
