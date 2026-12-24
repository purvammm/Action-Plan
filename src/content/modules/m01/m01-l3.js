// Lesson 1.3 · Testing your own code. A method lesson: expected outputs written before running,
// the edge-case checklist, brute-force oracles, seeded random stress tests, assertions, and the
// downloadable harness with real commands and real output (P0001, recorded with Java 21.0.13).
const HARNESS_PASS = `$ java --source 21 P0001.java
DSA Mastery in Java · P0001 Two Sum · suite s0t7c44j
Java 21.0.13.1 · 11 tests

PASS  #1   visible      4.5 ms  the pair is not adjacent
PASS  #2   visible      0.1 ms  4 + 4 would also make 8, but there is only one 4
PASS  #3   visible      0.1 ms  two equal values, the smallest input
PASS  #4   hidden       0.0 ms  negative values and a negative target
PASS  #5   hidden       0.1 ms  zeros with target 0
PASS  #6   hidden       0.1 ms  values at the limits
PASS  #7   hidden       0.0 ms  the sum is close to the int limit
PASS  #8   hidden       0.0 ms  target - nums[0] is 2 * 10^9, still an int
PASS  #9   hidden       0.0 ms  50 + 50 would match, but 75 + 25 is the pair
PASS  #10  hidden       0.0 ms  the pair is at the end
PASS  #11  perf         1.7 ms  n = 10 000, the only pair at the last two positions

All tests passed.
Paste this line into the course page:
RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2`;
const STRESS_PASS = `$ java --source 21 StressP0001.java 7 400
Stress test P0001 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0001 400 seed 7`;
const HARNESS_BUG = `$ java --source 21 P0001.java
...
PASS  #1   visible      2.8 ms  the pair is not adjacent
FAIL  #2   visible      0.1 ms  4 + 4 would also make 8, but there is only one 4
      input:    nums = [4,1,7], target = 8
      expected: [1,2]
      actual:   [0,0]
FAIL  #3   visible      0.1 ms  two equal values, the smallest input
      input:    nums = [3,3], target = 6
      expected: [0,1]
      actual:   [0,0]
PASS  #4   hidden       0.1 ms  negative values and a negative target
FAIL  #5   hidden       0.1 ms  zeros with target 0
      input:    nums = [0,6,2,0], target = 0
      expected: [0,3]
      actual:   [0,0]
...
3 of 11 tests did not pass.
Paste this line into the course page:
RESULT P0001 s0t7c44j 8/11 10010111111 1wwrczb`;
const STRESS_BUG = `$ java --source 21 StressP0001.java 7 400
Stress test P0001 · seed 7 · 400 random inputs

Mismatch on trial 13:
  input:        nums = [-2,-2], target = -4
  brute force:  [0,1]
  your answer:  [0,0]
Reproduce it with:  java --source 21 StressP0001.java 7 13
STRESS FAIL P0001 trial 13 seed 7`;
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const CHECKLIST = [
  ["Empty", "<code>[]</code>, <code>\"\"</code>", "code that reads element 0, and the answer for \"nothing\""],
  ["One element", "<code>[90]</code>", "loops that start at index 1, and the initial value of the answer"],
  ["Two elements", "<code>[50, 60]</code> and <code>[60, 50]</code>", "the smallest input with a pair or a comparison in it"],
  ["Duplicates", "<code>[3, 3, 5]</code>", "ties, <code>&lt;</code> against <code>&lt;=</code>, maps that overwrite a count"],
  ["All equal", "<code>[7, 7, 7]</code>", "\"strictly rising\" or \"distinct\" logic, a run that never ends"],
  ["Negatives", "<code>[-5, -3, 0]</code>", "sums that go down, <code>%</code> of a negative number"],
  ["Zero", "<code>k = 0</code>, <code>target = 0</code>", "empty ranges and division by zero"],
  ["Maximum values and overflow", "<code>Integer.MAX_VALUE</code>, 10<sup>5</sup> values of 10<sup>9</sup>", "<code>int</code> sums above 2 147 483 647, comparing by subtraction"],
  ["Sorted", "<code>[1, 2, 3, 4, 5]</code>", "a stretch or a window that reaches the last element"],
  ["Reverse-sorted", "<code>[5, 4, 3, 2, 1]</code>", "decreasing runs, and the worst case of some algorithms"]
];

export default {
  id: "m01-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l2"],

  simple: `<p>Testing your own code means deciding, before you run anything, which inputs could break it and what the right answers are. A short checklist of edge cases catches most bugs. A slow but plainly correct version of the solution, run on a few hundred small random inputs, catches most of the rest. The course gives you a harness for every problem that does all of this with one command.</p>`,

  analogy: {
    text: `<p>Before a Rail Saathi train leaves the yard, the crew works through a fixed checklist: brakes, doors, couplings, lights. The list exists because the same faults turn up again and again, and nobody remembers every check under time pressure. Then a trial run shows whether the whole train behaves as it should. Your edge-case checklist is the yard list; the stress test is the trial run.</p>`,
    limit: `<p>A yard checklist inspects one train that already exists. A stress test invents hundreds of small inputs that nobody wrote down, so it can find a fault that nobody thought to check for.</p>`
  },

  how: `<p><b>Write the expected output before you run.</b> If you run the code first and then look at the output, you will usually believe it: it is the recognition trap from lesson 1.1 in another form. Work the answer out by hand, write it down, then run. The visible tests of every problem in this course have expected values written by hand for the same reason, and the problem pages ask you to type the output of an example before the hints unlock.</p>
<p><b>The edge-case checklist.</b> Go through it after the example from the statement, and keep the items that the contract allows (if the input is never empty, skip "empty").</p>
<table>
<thead><tr><th>Item</th><th>Example</th><th>What it catches</th></tr></thead>
<tbody>
${CHECKLIST.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join("\n")}
</tbody>
</table>
<p><b>A brute-force oracle.</b> An <i>oracle</i> is a second way to get the right answer. The brute force (question 4 of the six) is ideal: slow, short, and plainly correct. Write it independently of your fast solution, the simplest way you can, because an oracle copied from the fast code shares its bugs. It fills in expected outputs for inputs too fiddly to work by hand.</p>
<p><b>Random stress testing.</b> A <i>stress test</i> generates many small random inputs, runs your solution and the oracle on each, and stops at the first input where they disagree. Two details make it useful. A <i>fixed seed</i> (the number that starts the random generator) means the same inputs come out every time, so a failure can be reproduced: <code>java.util.Random</code> uses an algorithm fixed by its specification, so a seed gives the same inputs on Windows and in WSL. And <i>small inputs</i> (in the worked example, lengths 0 to 8 with values 0 to 4) make ties and edge cases common and leave a failing input short enough to trace by hand.</p>
<p>In the worked example, the first attempt at the longest-rising-stretch function from lesson 1.1 passes the hand example from that lesson. The checklist finds four failures, all with a stretch that reaches the last element ("two elements, rising", "negatives and zero", "sorted", and the minimum and maximum <code>int</code>). With seed 7, the stress test finds the input <code>[1, 2, 4]</code> on trial 11. The repair is one line: update <code>best</code> after every step, not only when a stretch ends.</p>
<p><b>Assertions.</b> <code>assert condition : message;</code> checks an invariant while the code runs and throws <code>AssertionError</code> with the message when it is false. Java skips assert statements unless the JVM runs with <code>-ea</code> (enable assertions): <code>java -ea --source 21 File.java</code>. The second tab of the worked example shows the difference: without <code>-ea</code> the condition is evaluated 0 times; run with <code>-ea</code>, the same file reports 1. In practice, put the loop invariant in an assert, run with <code>-ea</code>, and the first iteration that breaks it stops the program at that line.</p>
<p><b>The harness: running a course problem on your machine.</b> Every problem page has a "Run it locally" section. For a LeetCode-style problem it gives you one file named after the problem, for example <code>P0001.java</code>: the tests and a small runner at the top, your <code>Solution</code> class at the bottom. One command runs the visible, hidden and performance tests. This is the real output for a correct Two Sum (lesson 1.1's first problem), recorded with Java 21.0.13; your times will differ:</p>
${term(HARNESS_PASS)}
<p>The last line is what you paste back into the problem page: the problem, the test-suite version, the number passed, a pass pattern with one digit per test, and a short check code computed from the other parts. If the line checks out, the attempt is recorded as "Passed (local run)"; otherwise it stays "Self-checked". The stress harness, <code>StressP0001.java</code>, holds your solution, the brute force and a seeded generator in one file (the Java 21 launcher runs single files only). The arguments are the seed and the number of trials:</p>
${term(STRESS_PASS)}
<p>Now plant a real bug: in Two Sum, insert the current value into the map before looking up its partner. The harness catches it on three of its eleven tests (the lines shown as ... are cut):</p>
${term(HARNESS_BUG)}
<p>The stress test catches it too, and prints the command that reproduces the failure: the same seed, and the trial number as the trial count, so the run stops on the failing input.</p>
${term(STRESS_BUG)}
<p>Judge-style problems (CSES, AtCoder and the OA simulations) read standard input instead. For those the page gives you a <code>Main.java</code>, a <code>tests/</code> folder and two runner scripts: <code>bash run-tests.sh</code> in WSL, or <code>powershell -ExecutionPolicy Bypass -File run-tests.ps1</code> on Windows. Lesson 2.6 covers them.</p>
<p><b>Testing in an interview, without a harness.</b> You will rarely get to run code. Before you say "done", walk your code through the example aloud, line by line, then through the two checklist items most likely to break it: usually the smallest input and the one where a run or a window touches the end of the array. Lesson 1.4 turns this into a script.</p>`,

  diagrams: [
    {
      id: "stress-loop", title: "One stress test: the same seed, many small inputs, stop at the first disagreement",
      alt: "A flow chart. A seed and a trial number feed a generator that makes one small random input. The input goes to your solution and to the brute-force oracle. Their answers meet at the question: the same answer? If yes, the trial number goes up by one and the generator makes the next input. If no, the test prints the input, both answers, the seed and the trial number, then stops, so that the same command reproduces the failure.",
      svg: `<svg viewBox="0 0 640 210" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="8" y="74" width="104" height="50" rx="8"/><text class="t" x="60" y="95" text-anchor="middle">seed 7</text><text class="t-s" x="60" y="113" text-anchor="middle">trial t = 1, 2, …</text>
<rect class="c-box" x="140" y="74" width="140" height="50" rx="8"/><text class="t" x="210" y="95" text-anchor="middle">generate one</text><text class="t" x="210" y="113" text-anchor="middle">small input</text>
<rect class="c-hl" x="310" y="34" width="140" height="42" rx="8"/><text class="t" x="380" y="60" text-anchor="middle">your solution</text>
<rect class="c-box" x="310" y="122" width="140" height="42" rx="8"/><text class="t" x="380" y="148" text-anchor="middle">brute force</text>
<rect class="c-alt" x="480" y="74" width="150" height="50" rx="8"/><text class="t" x="555" y="104" text-anchor="middle">same answer?</text>
<rect class="c-bad" x="470" y="2" width="166" height="44" rx="8"/><text class="t-s" x="553" y="20" text-anchor="middle">no: print the input, both</text><text class="t-s" x="553" y="37" text-anchor="middle">answers, seed, trial; stop</text>
<path class="ar" d="M 112 99 L 138 99"/>
<path class="ar" d="M 280 90 L 308 58"/><path class="ar" d="M 280 108 L 308 140"/>
<path class="ar" d="M 450 55 L 478 90"/><path class="ar" d="M 450 143 L 478 108"/>
<path class="ar" d="M 555 74 L 555 48"/>
<path class="ar" d="M 555 124 L 555 192 L 210 192 L 210 126"/>
<text class="t-s" x="382" y="186" text-anchor="middle">yes: t + 1, next input</text>
</svg>`
    }
  ],

  example: {
    title: "Testing the longest rising stretch: checklist, oracle, stress test and assertions",
    tabs: [
      { label: "TestRising.java", file: "practice/examples/m01-l3/TestRising.java",
        output: "  FAIL two elements, rising: [50, 60] expected 2, got 1\n  FAIL negatives and zero: [-5, -3, 0, 2] expected 4, got 1\n  FAIL sorted: [1, 2, 3, 4, 5] expected 5, got 1\n  FAIL maximum and minimum int: [2147483647, -2147483648, 0] expected 2, got 1\nfirstAttempt: 6/10 hand tests pass\nfirstAttempt: mismatch on trial 11 (seed 7): [1, 2, 4] brute 3, got 1\nfixed: 10/10 hand tests pass\nfixed: no difference in 400 random inputs (seed 7)\n" },
      { label: "Assertions.java", file: "practice/examples/m01-l3/Assertions.java",
        output: "assert evaluated its condition 0 time(s)\n0 - Integer.MIN_VALUE = -2147483648\na > b: true, a - b > 0: false\nMath.subtractExact(a, b) throws: integer overflow\n" }
    ],
    note: `<p>Run them with <code>java --source 21 TestRising.java</code> and <code>java --source 21 Assertions.java</code>. In <b>TestRising.java</b> every expected value was worked out by hand and written into <code>EXPECTED</code> before the first run, and each test names the checklist item it covers. The oracle <code>brute</code> was written the slow way, from scratch, not adapted from <code>firstAttempt</code>.</p>
<p>In <b>Assertions.java</b>, the first line shows that a plain run skips the assert. Running it as <code>java -ea --source 21 Assertions.java</code> prints "1 time(s)" instead. With <code>-ea</code>, a false assertion such as <code>assert best &gt;= run : "best " + best + " &lt; run " + run;</code> stops the program with <code>Exception in thread "main" java.lang.AssertionError: best 1 &lt; run 3</code>. The other lines explain why the checklist has a maximum-value item: <code>0 &gt; Integer.MIN_VALUE</code> is true, but <code>0 - Integer.MIN_VALUE</code> overflows to −2 147 483 648, so a comparison written as a subtraction gets it wrong. <code>Math.subtractExact</code> throws instead of wrapping around, which makes it a good check in tests.</p>`
  },

  tryIt: [
    { type: "choose",
      q: `<p>A function returns the length of the longest run of equal neighbours in a list of platform numbers. You suspect it updates <code>best</code> only when a run ends. Which single test from the checklist is most likely to expose that?</p>`,
      options: [
        { t: "[] (empty)", ok: false, why: "An empty list usually returns 0 before the loop starts, so it never reaches the code that updates best." },
        { t: "[4, 4, 4] (all equal)", ok: true, why: "The only run never ends before the array does, so a version that records best only at the end of a run returns 1 instead of 3." },
        { t: "[3, 1, 2] (no two neighbours equal)", ok: false, why: "Every run has length 1, so the bug changes nothing and the test passes." }
      ] },
    { type: "predict",
      q: `<p>How many times does the assert statement in <code>Assertions.java</code> evaluate its condition when you run <code>java --source 21 Assertions.java</code>, with no other options?</p>`,
      answer: "0", accept: ["0", "zero", "0 times", "none", "never"],
      explain: `<p>Assertions are disabled by default, so the JVM skips the statement and never calls <code>counted()</code>. Run with <code>java -ea --source 21 Assertions.java</code> and the count is 1.</p>` },
    { type: "order",
      q: `<p>Your stress test prints <code>Mismatch on trial 13</code> with a two-element input and ends with "Reproduce it with: java --source 21 StressP0001.java 7 13". Put the next steps in order.</p>`,
      items: [
        "Copy the failing input into a hand test, with its expected output worked out by hand",
        "Trace your code on that input until the first wrong state",
        "Fix the line that produced the first wrong state",
        "Rerun the hand tests, then the stress test with seed 7",
        "Run the stress test once more with a new seed"
      ],
      explain: `<p>The failing input becomes a permanent test, so the bug cannot come back unnoticed. Tracing it (lesson 1.2) finds the first wrong state and so the line to fix. After the fix, rerun everything with the same seed to confirm, then try a fresh seed, because one seed covers only 400 inputs.</p>` }
  ],

  mistakes: [
    { mistake: `<p>Running the code, reading the output and deciding that it "looks right".</p>`,
      fix: `<p>Write the expected output first, by hand or from the oracle. Then a wrong answer is a visible mismatch instead of something you talk yourself into.</p>` },
    { mistake: `<p>Testing only the examples from the statement.</p>`,
      fix: `<p>Statement examples are chosen to explain the problem, not to break your code. Add checklist items: in the worked example, the hand example passes while four checklist tests fail.</p>` },
    { mistake: `<p>An oracle written by copying the fast solution and "simplifying" it.</p>`,
      fix: `<p>It inherits the same bug and agrees with it. Write the brute force from the contract alone, the slowest obvious way.</p>` },
    { mistake: `<p>Stress testing with large random inputs, or without printing the seed.</p>`,
      fix: `<p>A failure on 10 000 elements cannot be traced, and a failure without its seed cannot be reproduced. Use many small inputs, a fixed seed, and print the seed and the trial with every mismatch.</p>` },
    { mistake: `<p>Treating "STRESS PASS" as proof, or adding asserts and running without <code>-ea</code>.</p>`,
      fix: `<p>A pass only covers what the generator produces: if it never makes empty inputs or large values, those stay untested. And without <code>-ea</code> the asserts check nothing.</p>` }
  ],

  production: `<p>Every habit here has a name at work. Hand-written expected values are unit tests (JUnit in Java), run on every commit by continuous integration. Comparing a fast implementation with a slow reference one is <i>differential testing</i>, common when a team rewrites a fare calculator or a pricing engine and must prove the new code agrees with the old. Generating random inputs from a seed and checking a property is <i>property-based testing</i>: QuickCheck introduced it for Haskell, and <a href="https://jqwik.net/">jqwik</a> brings it to JUnit, including <i>shrinking</i>, which cuts a failing input down to a minimal one. <i>Fuzzing</i> goes further and generates inputs guided by code coverage; <a href="https://github.com/CodeIntelligenceTesting/jazzer">Jazzer</a> does this for the JVM. In every case the same two rules apply as in your stress test: a known-good oracle or property, and a seed that reproduces the failure.</p>`,

  deeper: `<p><b>Why the generator starts small.</b> The P0001 generator makes two-element inputs first and lets the length grow with the trial number, so the first failure it finds is usually short. Property-based tools shrink a failing input after the fact; a generator that grows slowly gets a similar effect for free.</p>
<p><b>What the RESULT line proves.</b> The check code is a short hash of the problem id, the suite version and the pass pattern, so editing the numbers by hand produces a line that does not check out. The pass pattern also lets the online-assessment simulations give partial credit, one digit per test.</p>
<p><b>Slow machines.</b> The performance tests have time limits. If your laptop is busy and a correct O(n) solution times out, run <code>java -DlimitFactor=2 --source 21 P0001.java</code> to double every limit (the option is listed in the harness file). A solution that is truly too slow will still time out.</p>
<p><b>Assertions beyond practice.</b> Assertions are off by default in production JVMs, so they cost nothing there, and they are the wrong tool for checking user input: use exceptions for that. Use them for things that can only be false if your own code is wrong, such as a loop invariant.</p>`,

  interview: {
    answer: `<p>"Before I run anything, I write the expected answer for a few inputs from a checklist: empty and single-element input, two elements, duplicates or all-equal values, negatives and zero if they're allowed, the largest values for overflow, and sorted or reverse-sorted input. I pick first the ones that hit my code's edges: the first and last iteration, and the places where I chose less-than or less-or-equal. If there's a simple brute force, I'd also compare the two on many small random inputs."</p>`,
    followups: [
      { q: "What is a stress test, and when would you write one?", a: "A loop that compares my solution with a brute-force oracle on many small random inputs from a fixed seed and stops at the first disagreement. I write one when my code passes the given tests but I'm not sure of an invariant, or when the edge cases are too many to enumerate by hand." },
      { q: "Where do your expected outputs come from?", a: "From working the example by hand before running, or from the brute force on small inputs. Never from the output of the code under test, because that only checks that the code agrees with itself." }
    ]
  },

  recall: {
    line: "Expected outputs before running; the checklist (empty, one, two, duplicates, all equal, negatives, zero, maximum values, sorted, reverse-sorted); an independent brute-force oracle; small random inputs from a fixed seed; asserts need -ea.",
    cards: [
      { front: "Name the ten items of the edge-case checklist.", back: "Empty; one element; two elements; duplicates; all equal; negatives; zero; maximum values and overflow; sorted; reverse-sorted." },
      { front: "What makes a good brute-force oracle?", back: "Slow, short and plainly correct, written from the contract alone, not adapted from the fast solution (which would share its bugs)." },
      { front: "Why does a stress test use a fixed seed and small inputs?", back: "The seed reproduces the failing input exactly (java.util.Random's algorithm is fixed by its specification); small inputs make ties and edge cases common and leave a failure short enough to trace by hand." },
      { front: "What does java --source 21 File.java do with assert statements, and how do you turn them on?", back: "It skips them: assertions are disabled by default. Run java -ea --source 21 File.java." }
    ]
  },

  references: [
    { title: "Java SE 21 API: java.util.Random (same seed, same sequence)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Random.html" },
    { title: "The java command, Java SE 21: source-file mode and -enableassertions (-ea)", url: "https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html" },
    { title: "Java Language Specification, Java SE 21: §14.10 The assert Statement", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-14.html#jls-14.10" }
  ],

  quick: [
    { type: "multi", q: "A first attempt at the longest rising stretch updates best only when a stretch ends. Which of these tests fail on it?",
      options: [
        { t: "[1, 2, 3, 4, 5] (sorted)", ok: true, why: "The one stretch reaches the end of the array, so it is never recorded: the attempt returns 1 instead of 5." },
        { t: "[50, 60] (two elements, rising)", ok: true, why: "Same reason: the stretch of length 2 is still running when the loop stops, so the attempt returns 1." },
        { t: "[120, 135, 150, 150, 160, 180, 195, 175] (the hand example)", ok: false, why: "It passes, which is the point: the longest stretch ends with the drop to 175, so it is recorded. The hand example alone would not have found this bug." },
        { t: "[5, 4, 3, 2, 1] (reverse-sorted)", ok: false, why: "Every stretch has length 1 and best starts at 1, so the bug changes nothing." }
      ] },
    { type: "short", q: "Which option makes the JVM evaluate assert statements? (Write the short form.)",
      answers: ["-ea", "ea", "-enableassertions", "java -ea"], why: "Assertions are disabled by default; -ea (or -enableassertions) turns them on, as in java -ea --source 21 File.java." },
    { type: "single", q: "Your stress test reports a mismatch on trial 13 with seed 7. What does java --source 21 StressP0001.java 7 13 do?",
      options: [
        { t: "Runs 13 trials from seed 7, so it stops on the same failing input", ok: true, why: "The same seed produces the same sequence of inputs, and 13 trials end exactly at the one that failed." },
        { t: "Runs only trial 13 with a new random seed", ok: false, why: "The first argument is the seed and the second the number of trials; nothing is random beyond the seed." },
        { t: "Runs 7 trials from seed 13", ok: false, why: "The order is seed first, then the number of trials." }
      ] }
  ]
};
