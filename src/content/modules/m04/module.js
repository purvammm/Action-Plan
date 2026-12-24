// Module 4 · Recursion, the call stack and induction: module-level content. The lessons live in
// m04-l1.js … m04-l4.js next to this file; the Phase 0 checkpoint (m04-cp) is defined in the
// outline and run by the Session screen. Lab outputs were recorded with Java 21.0.13 on the
// harness files the build writes to labs/m04/P0062/ and on labs/m04/CallCount.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0062.java
DSA Mastery in Java · P0062 Unique Paths · suite s0hibs3l
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      2.9 ms  a single cell: the empty path
      input:    m = 1, n = 1
      expected: 1
      actual:   0
...
FAIL  #15  perf         0.0 ms  8 x 69 (1 984 829 850 paths)

15 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0062 s0hibs3l 0/15 000000000000000 1id6khh`;
const GOOD_RUN = `$ java --source 21 P0062.java
DSA Mastery in Java · P0062 Unique Paths · suite s0hibs3l
Java 21.0.13.1 · 15 tests

PASS  #1   visible      2.9 ms  a single cell: the empty path
PASS  #2   visible      0.1 ms  three rows, two columns
PASS  #3   visible      0.1 ms  the hand-traced square
PASS  #4   visible      0.1 ms  two downs among eight moves
PASS  #5   hidden       0.1 ms  a single row
PASS  #6   hidden       0.0 ms  a single column
PASS  #7   hidden       0.0 ms  right-down or down-right
PASS  #8   hidden       0.1 ms  the same count with rows and columns swapped
PASS  #9   hidden       0.1 ms  16 x 16: a multiply-then-divide formula overflows an int
PASS  #10  hidden       0.1 ms  the largest answer allowed
PASS  #11  hidden       0.0 ms  10 x 10
PASS  #12  hidden       0.0 ms  the tallest grid
PASS  #13  hidden       0.0 ms  23 x 12
PASS  #14  perf         0.1 ms  17 x 18 (1 166 803 110 paths)
PASS  #15  perf         0.0 ms  8 x 69 (1 984 829 850 paths)

All tests passed.
Paste this line into the course page:
RESULT P0062 s0hibs3l 15/15 111111111111111 02bp7xg

$ java --source 21 StressP0062.java 23 400
Stress test P0062 · seed 23 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0062 400 seed 23`;
const BUG_RUN = `$ java --source 21 P0062.java
DSA Mastery in Java · P0062 Unique Paths · suite s0hibs3l
Java 21.0.13.1 · 15 tests

PASS  #1   visible      2.7 ms  a single cell: the empty path
PASS  #2   visible      0.1 ms  three rows, two columns
PASS  #3   visible      0.1 ms  the hand-traced square
PASS  #4   visible      0.0 ms  two downs among eight moves
PASS  #5   hidden       0.0 ms  a single row
PASS  #6   hidden       0.0 ms  a single column
PASS  #7   hidden       0.1 ms  right-down or down-right
PASS  #8   hidden       0.1 ms  the same count with rows and columns swapped
PASS  #9   hidden     487.4 ms  16 x 16: a multiply-then-divide formula overflows an int
TLE   #10  hidden    3000.3 ms  the largest answer allowed
      input:    m = 8, n = 69
      expected: 1984829850
      stopped after 3000 ms (time limit)
PASS  #11  hidden       0.2 ms  10 x 10
PASS  #12  hidden       0.1 ms  the tallest grid
PASS  #13  hidden     614.9 ms  23 x 12
TLE   #14  perf      1000.2 ms  17 x 18 (1 166 803 110 paths)
      stopped after 1000 ms (time limit)
SKIP  #15  not run: two earlier tests hit the time limit

3 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0062 s0hibs3l 12/15 111111111011100 1yifjtb`;
const COUNT_RUN = `$ java --source 21 CallCount.java
grid            paths   plain calls  memo calls
3 x 3               6            11           9
10 x 10         48620         97239         163
14 x 14      10400600      20801199         339
16 x 16     155117520     310235039         451`;
const PLANTED = `class Solution {
    private int[][] memo;

    public int uniquePaths(int m, int n) {
        memo = new int[m][n];
        return paths(m - 1, n - 1);
    }

    private int paths(int r, int c) {
        if (r == 0 || c == 0) return 1;
        // planted bug: the memo lookup is gone, so the answer is stored but never read
        memo[r][c] = paths(r - 1, c) + paths(r, c - 1);
        return memo[r][c];
    }
}`;

export default {
  id: "m04",

  intro: `<p>Recursion is the tool behind trees, backtracking, divide and conquer and dynamic programming, so it gets its own module before any of them. It builds on three things you have already met: the stack frames of lesson 1.2, the <code>StackOverflowError</code> of lesson 2.6, and the recurrences of lesson 3.3. You first watch the call stack at work and learn to choose base cases with one question: which inputs can the recursive case reach? (4.1). Then you learn why a recursion is correct without tracing it, by induction: an exact contract, checked base cases, a step that trusts the smaller calls, and a measure that drops (4.2). Recursion trees show what a recursion costs and where it repeats itself, and memoisation removes the repeats; you will see why a memoised recursion and a bottom-up table take the same time but not the same space (4.3). Finally, divide and conquer: merge sort with its invariant and proof, counting inversions while merging, fast exponentiation and the shape of quickselect (4.4).</p>
<p>The module, and Phase 0, ends with the checkpoint, a session of about 60 minutes. It starts with a 20-minute test that mixes tracing, complexity derivation and Java pitfalls from modules 1 to 4. Then comes one timed easy-medium problem on a 30-minute clock: an original Rail Saathi problem about the day's booking records that you have not seen before. It is a Phase 0 problem, not a recursion problem, and like an interview question it does not say which part of the phase it tests, so read the whole statement, constraints included, before you choose an approach. A 10-minute write-up closes it: the six questions, the invariant, the complexity, and the tests you chose before running.</p>`,

  objectives: [
    "Trace a recursive method frame by frame, writing the call stack and every return value, and say how deep the stack gets compared with how many calls are made.",
    "Choose base cases by asking which inputs the recursive case can reach, and name the measure that proves a recursion stops.",
    "Write a one-sentence contract for a recursive helper and prove it correct by induction: base cases, the step with the smaller calls trusted, and the measure.",
    "Decide between a returned value, an accumulator and a shared output object, and design helper signatures that pass indices instead of copies.",
    "Count the calls of a recursion from its recursion tree, memoise overlapping subproblems, and explain why a memoised recursion and a bottom-up table take the same time but different space.",
    "Implement merge sort with its invariant, count inversions during the merge, compute large powers in O(log n), and describe the shape and cost of quickselect.",
    "Avoid the Java traps of recursion: the default stack of roughly 10⁴ frames, int parameters passed by value, a recursive computeIfAbsent, and counts that overflow an int."
  ],

  quiz: [
    { type: "single", q: "Plain fib(50) makes two calls in every frame that is not a base case. What stops it from finishing in reasonable time in Java?",
      options: [
        { t: "Time: about 4·10¹⁰ calls, although the stack is only about 50 frames deep", ok: true, why: "C(n) = 2·F(n + 1) − 1 calls, about 4·10¹⁰ for n = 50, while only one path of the tree, n frames, is on the stack at once." },
        { t: "The stack: 2⁵⁰ frames overflow it", ok: false, why: "The number of calls is huge, but the depth is only n; the stack holds one root-to-leaf path at a time." },
        { t: "Heap memory: every call stores its result", ok: false, why: "Without a memo nothing is stored; each frame keeps a few local variables and is destroyed when it returns." },
        { t: "Nothing: it is O(n) because each call does O(1) work", ok: false, why: "O(1) work per call times an exponential number of calls is exponential time." }
      ] },
    { type: "short", q: "What does this print?  static void p(int n) { if (n == 0) return; p(n - 1); System.out.print(n); }  …  p(3);",
      answers: ["123", "1 2 3"], why: "The print comes after the recursive call, so it runs on the way back up: p(1) prints first, then p(2), then p(3)." },
    { type: "single", q: "A method computes f(n) = f(n − 2) + 1, and callers may pass any n ≥ 0. Which base cases does it need?",
      options: [
        { t: "Both n = 0 and n = 1 (for example, a guard n <= 1)", ok: true, why: "From an even n the recursion reaches 0, and from an odd n it reaches 1; both must stop it." },
        { t: "Only n = 0", ok: false, why: "An odd n goes 1, −1, −3, … and never meets 0: the stack overflows." },
        { t: "Only n = 1", ok: false, why: "An even n goes 2, 0, −2, … and never meets 1." },
        { t: "None, because n − 2 is always smaller", ok: false, why: "Smaller is not enough: it must reach an input that is answered directly, and negative inputs are not valid." }
      ] },
    { type: "multi", q: "In Java, which of these carry information from a deeper recursive call back to its caller?",
      options: [
        { t: "The value the call returns", ok: true, why: "The returned value replaces the call expression in the caller's frame." },
        { t: "An element written into an array that both frames refer to", ok: true, why: "Both frames hold a reference to the same array on the heap, so the write is visible to the caller." },
        { t: "list.add(x) on a List that the caller passed down", ok: true, why: "The list is one object shared by every frame that received its reference." },
        { t: "An int parameter that the callee increments", ok: false, why: "The int is a copy in the callee's frame; the caller's variable never changes." },
        { t: "A String parameter that the callee reassigns with s = s + \"x\"", ok: false, why: "Reassigning a parameter changes only the callee's copy of the reference, and the String itself is immutable." }
      ] },
    { type: "single", q: "count(s, lo, hi) is documented as \"returns the number of vowels in s[lo..hi)\", a half-open range. Which call counts the vowels of the whole string?",
      options: [
        { t: "count(s, 0, s.length())", ok: true, why: "hi is exclusive, so the range [0, s.length()) is every character." },
        { t: "count(s, 0, s.length() - 1)", ok: false, why: "That is the habit from closed ranges: it leaves out the last character." },
        { t: "count(s, 1, s.length())", ok: false, why: "It skips the first character." },
        { t: "count(s, -1, s.length())", ok: false, why: "−1 is not a valid index; the call would read before the start of the string." }
      ] },
    { type: "match", q: "Match each problem in a recursive design with its fix.",
      pairs: [
        ["A counter incremented in deeper calls never reaches the caller", "Return the count, or keep it in an object every frame shares"],
        ["The longest run cannot be built from the best run of the smaller input alone", "Strengthen the contract: also return the run that ends at the last element"],
        ["Each call copies the rest of the string with substring", "Pass lo and hi into the original string"],
        ["The step needs container n to still be on top of wagon A", "Say in the contract what the call leaves untouched"]
      ],
      why: "Each fix makes the contract exact: which channel carries the answer, which facts the call returns, what its parameters mean, and what it promises not to change. Induction then has everything it needs." },
    { type: "short", q: "The plain grid-paths recursion returns 1 for every cell in row 0 or column 0 and otherwise adds its two calls. A 3 × 3 grid has 6 paths. How many calls does uniquePaths(3, 3) make without a memo?",
      answers: ["11", "eleven"], why: "Every leaf of the call tree returns 1, so there are 6 leaves, and a tree whose inner calls all have two children has 2 · 6 − 1 = 11 calls. With the memo it makes 9." },
    { type: "order", q: "Put the parts of a memoised recursive method in the order they appear in its body.",
      items: [
        "Return the base-case answer if the input is a smallest input",
        "Return the stored answer if the memo already has one",
        "Compute the answer from the recursive calls",
        "Store the answer in the memo",
        "Return the answer"
      ],
      why: "Base cases first, so the smallest inputs never touch the memo; then the lookup, so a repeated state costs O(1); the store must happen before the return, or the next call with the same state recomputes it." },
    { type: "single", q: "For grid paths on an m × n grid, how do the memoised recursion and the bottom-up table compare?",
      options: [
        { t: "Both take O(m·n) time; the recursion adds up to m + n − 1 stack frames, and the table can be cut to one row of n values", ok: true, why: "Both compute each cell once from two neighbours. Only the recursion keeps a chain of waiting calls, and only the table's fixed order lets it forget old rows." },
        { t: "The table is O(m·n) but the memoised recursion is O(2^(m + n))", ok: false, why: "With the memo every cell is computed once; exponential time belongs to the version without one." },
        { t: "The recursion needs less memory because it stores nothing", ok: false, why: "It stores the same memo as the table, plus its stack frames." },
        { t: "They are the same in time and space", ok: false, why: "The time is the same; the space differs by the stack and by what the table can forget." }
      ] },
    { type: "single", q: "You memoise with return memo.computeIfAbsent(n, k -> f(k - 1) + f(k - 2)); on a HashMap. What happened when this ran on Java 21?",
      options: [
        { t: "It threw ConcurrentModificationException, because the mapping function adds entries to the same map", ok: true, why: "HashMap detects that the map changed while the mapping function ran. ConcurrentHashMap threw IllegalStateException: Recursive update. Use get, compute, then put." },
        { t: "It worked and was faster than an array", ok: false, why: "It did not work, and even when a map works it is slower than an array memo because of hashing and boxing." },
        { t: "It returned wrong answers silently", ok: false, why: "It failed loudly with an exception, which at least shows that something is wrong." },
        { t: "It overflowed the stack", ok: false, why: "fib(30) is only 30 frames deep; the problem is the change to the map during the computation." }
      ] },
    { type: "short", q: "How many inversions (pairs i < j with a[i] > a[j]) does [2, 4, 1, 3, 5] have?",
      answers: ["3", "three"], why: "(2, 1), (4, 1) and (4, 3). The counting merge sort finds the same 3: a run of it confirms the number." },
    { type: "match", q: "Match each recurrence with its cost.",
      pairs: [
        ["T(n) = 2T(n/2) + O(n), as in merge sort", "O(n log n)"],
        ["T(n) = T(n/2) + O(n), as in quickselect with good pivots", "O(n)"],
        ["T(n) = T(n/2) + O(1), as in fast exponentiation", "O(log n)"],
        ["T(n) = T(n − 1) + O(n), as in quickselect with the worst pivot every time", "O(n²)"]
      ],
      why: "Merge sort does O(n) work on each of log n levels; quickselect's work halves each time, n + n/2 + … < 2n; fast power does O(1) per halving; and peeling off one value per round costs n + (n − 1) + … ≈ n²/2." },
    { type: "multi", q: "Which versions of power(x, e) still run in O(log e)?",
      options: [
        { t: "Compute half = power(x, e / 2) once and return half * half, times x when e is odd", ok: true, why: "One call per halving: T(e) = T(e/2) + O(1)." },
        { t: "When e is odd, return x * power(x, e − 1); when it is even, square power(x, e / 2)", ok: true, why: "After an odd step the exponent is even, so at least every second call halves it: at most about 2 log₂ e calls." },
        { t: "Return power(x, e / 2) * power(x, e / 2), times x when e is odd", ok: false, why: "The same half is computed twice per level: T(e) = 2T(e/2) + O(1) = O(e)." },
        { t: "Return x * power(x, e − 1) for every e ≥ 1", ok: false, why: "That is e calls, O(e), and about e frames deep." }
      ] },
    { type: "single", q: "Quickselect always picks the last value of the range as its pivot. What happens on input that is already sorted, and what is the usual fix?",
      options: [
        { t: "Each round removes only one value, O(n²) in all; pick the pivot at random (and partition three ways when values repeat)", ok: true, why: "The last value is the maximum of every range, so the partition peels off one value per round. A random pivot makes a long run of bad pivots very unlikely on any input." },
        { t: "It returns a wrong answer", ok: false, why: "The answer is still correct; only the time suffers." },
        { t: "Nothing changes: quickselect is always O(n)", ok: false, why: "O(n) is the expected cost with good pivots; consistently bad pivots give T(n) = T(n − 1) + O(n)." },
        { t: "It needs O(n²) extra memory", ok: false, why: "The partition works in place; the problem is time (and recursion depth if written recursively)." }
      ] }
  ],

  lab: {
    title: "Unique Paths end to end, then measure what the memo saves",
    problem: "P0062",
    goal: `<p>Run the course harness for <a href="#/problem/P0062">Unique Paths</a> (LeetCode 62, the first problem of lesson 4.3) from the empty stub to a verified RESULT line. Then plant the bug that wrecks most memoised solutions, a memo that is written but never read, and watch the performance tests hit their time limits while every small test still passes. Finally, predict and then count the calls with and without the memo, to connect the times you see to the recursion trees of lesson 4.3.</p>`,
    setup: `<p>You need JDK 21 or newer, in WSL 2 or on Windows, as in the module 1 lab (<code>java -version</code> must show 21 or more). Download <code>P0062.java</code> and <code>StressP0062.java</code> with the buttons on this page, and <code>CallCount.java</code> from the starter files, into one empty folder. The harness downloads contain your saved draft of Unique Paths if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m04/P0062/</code>.</p>`,
    steps: [
      `<p>Run the harness on the stub first, to check the toolchain on its own. From the folder with the files:</p><pre><code class="language-bash">java --source 21 P0062.java</code></pre><p>Every test fails, because the stub returns 0 and every grid has at least one path, and the last line is a RESULT line with <code>0/15</code>. If your download already contained your draft, use the stub from <code>labs/m04/P0062/</code> for this step.</p>`,
      `<p>Write down three expected answers before running your code: a 1 × 1 grid has 1 path (the empty one), m = 3 and n = 2 give 3, and a 3 × 3 grid gives 6. These are tests 1 to 3 of the harness.</p>`,
      `<p>Replace the class at the bottom of both files with your memoised Unique Paths from lesson 4.3 (keep <code>class Solution</code> and <code>public int uniquePaths(int m, int n)</code>). Run both commands:</p><pre><code class="language-bash">java --source 21 P0062.java
java --source 21 StressP0062.java 23 400</code></pre><p>Paste the RESULT line into the "Run it locally" box on the Unique Paths page.</p>`,
      `<p>Predict before you plant the bug: performance test 14 is a 17 × 18 grid with 1 166 803 110 paths. How many calls does the recursion make if the memo is never read? Write the number down. Then replace your class in <code>P0062.java</code> with this version, whose memo lookup line is gone, and run the harness again:</p><pre><code>${esc(PLANTED)}</code></pre><pre><code class="language-bash">java --source 21 P0062.java</code></pre>`,
      `<p>Count the calls. <code>CallCount.java</code> runs the plain and the memoised recursion on four grids and counts every call. Predict the counts for the 16 × 16 grid first (it has 155 117 520 paths), using 2P − 1 for the plain recursion and 1 + 2·(m − 1)·(n − 1) for the memoised one, then run it:</p><pre><code class="language-bash">java --source 21 CallCount.java</code></pre>`,
      `<p>Put your own memoised class back into <code>P0062.java</code>, run it once more, and log an insight card for Unique Paths with the trap "a memo that is written but never read is still exponential".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines must not). Step 1, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 3, a correct memoised solution, then the stress test:</p>
${term(GOOD_RUN)}
<p>Step 4, the planted bug. Every small test still passes, and two of them take about half a second each because they make hundreds of millions of calls:</p>
${term(BUG_RUN)}
<p>Step 5, the call counts:</p>
${term(COUNT_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0062 s0hibs3l 15/15 111111111111111 02bp7xg</code>, and the stress test with <code>STRESS PASS P0062 400 seed 23</code>; paste the RESULT line on the Unique Paths page to record the attempt as "Passed (local run)". The planted version must still pass the small tests but stop at the time limit on hidden test 10 (8 × 69, about 4·10⁹ calls) and on performance test 14 (17 × 18, 2 · 1 166 803 110 − 1 = 2 333 606 219 calls, the number you predicted in step 4), skip test 15, and print <code>12/15</code> with the pattern <code>111111111011100</code>. On a much slower machine tests 9 and 13 may hit the limit as well. <code>CallCount.java</code> must print exactly the four rows above: 2P − 1 plain calls and 1 + 2·(m − 1)·(n − 1) memoised calls, 310 235 039 against 451 for the 16 × 16 grid.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21, or java: command not found", fix: "Your java is older than 21 (JDK 17 prints exactly the first message) or not on the PATH. Install JDK 21 or newer as in the module 1 lab, open a new terminal, and check java -version." },
      { problem: "Every test says threw NoSuchMethodException: No method uniquePaths taking 2 arguments in class Solution, or the file fails to compile with an error on a line far below your code's first line", fix: "Keep the class name Solution and the method public int uniquePaths(int m, int n); a helper such as paths(r, c) can be private. Compiler line numbers count from the top of the whole file, so scroll to your class at the bottom." },
      { problem: "Tests fail with ArrayIndexOutOfBoundsException: Index -1 out of bounds, or a 1 × 1 grid returns 2", fix: "The base case or the first call is off. Cells are numbered from 0, so start with paths(m - 1, n - 1), and return 1 for every cell with r == 0 || c == 0, not only for (0, 0); see the bugs of lesson 4.3's first problem." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder if you want to rerun the planted bug later; otherwise delete it.</p>`,
    reflection: "The planted version passed 12 of the 15 tests, two of them with hundreds of millions of calls. What in the Unique Paths constraints should have warned you before running anything, and how many calls would you have estimated for a 100 × 100 grid?",
    files: ["labs/m04/CallCount.java"]
  },

  summary: `<p><b>The call stack (4.1).</b> Every call gets a frame with its own parameters and locals; the top frame runs and the others wait at the line that made their call. Work before the recursive call happens on the way down; work after it happens on the way back up, in reverse. Choose base cases with the smallest-input question (which inputs can the recursive case reach?) and name a whole-number measure that drops in every call. Time is calls × work per call; stack space is depth × frame size, and depth is not the number of calls: plain fib(n) makes about 1.6ⁿ calls but is n deep. Java's default 1 MB stack held roughly 8 500 to 22 000 small frames in our runs, so depths near 10⁵ need a loop, an explicit <code>ArrayDeque</code> or a larger thread stack.</p>
<p><b>Trusting the recursion (4.2).</b> Four checks make a recursion correct by induction: an exact contract, correct base cases, a step that is right when the smaller calls keep the contract, and a measure. A contract may need to say what a call leaves alone (the containers) or to return more facts in a record (the longest run). Information flows up through return values or down through an accumulator; an <code>int</code> parameter is a copy in each frame, so increments never return by themselves. Helpers take indices into the original input, preferably half-open ranges, never copies.</p>
<p><b>Recursion trees and memoisation (4.3).</b> The tree's size is the time: fib makes 2·F(n + 1) − 1 calls, grid paths 2P − 1. When labels repeat, memoise: base cases, lookup, compute, store, return. The cost becomes states × transitions: O(n) for fib, O(m·n) for a grid. A bottom-up table has the same time; it needs no stack and can keep only a row or two values, while the recursion only computes reachable states. The marker must never be a real answer, the key must hold the whole state, and <code>computeIfAbsent</code> must not recurse into its own map.</p>
<p><b>Divide and conquer (4.4).</b> Merge sort: sort [lo, mid) and [mid, hi), then merge with the invariant "buf[lo..k) holds the k − lo smallest values in order"; O(n log n) time, O(n) buffer, stable with <code>&lt;=</code>. Inversions are counted in the merge: taking a right value adds mid − i; use a <code>long</code>; 493 needs a separate two-pointer pass. Fast power computes the half once: O(log e); computing it twice is O(e). Quickselect partitions and recurses into one side: O(n) expected with a random pivot, O(n²) with a bad fixed pivot.</p>
<p><b>Next:</b> the Phase 0 checkpoint: a 20-minute mixed test, one unseen timed problem and a write-up.</p>`,

  cheatsheet: `<p><b>Before writing any recursion</b></p>
<table>
<thead><tr><th>Check</th><th>Question to answer</th></tr></thead>
<tbody>
<tr><td>Contract</td><td>What exactly does a call return? From 0 or 1? Inclusive or exclusive bounds? What does it leave untouched?</td></tr>
<tr><td>Base cases</td><td>Which inputs can the recursive case reach? Is each a base case or smaller and still valid?</td></tr>
<tr><td>Step</td><td>If every smaller call keeps the contract, does this call?</td></tr>
<tr><td>Measure</td><td>Which whole number drops in every call (n, hi − lo, r + c)?</td></tr>
<tr><td>Depth</td><td>How long is the longest chain of calls? Above about 10⁴ in Java: loop, explicit stack or bigger thread stack.</td></tr>
<tr><td>Repeats</td><td>Do arguments repeat in the recursion tree? Then memoise or tabulate.</td></tr>
</tbody>
</table>
<p><b>Information flow</b>: return values (up) · accumulator parameter (down, returned from the base case) · one shared object (a list, an array) · a record for several facts. Never expect a changed <code>int</code> parameter to reach the caller.</p>
<p><b>Costs</b></p>
<table>
<thead><tr><th>Recursion</th><th>Calls or time</th><th>Stack depth</th></tr></thead>
<tbody>
<tr><td>Linear, one call per element</td><td>O(n)</td><td>n</td></tr>
<tr><td>Plain fib(n)</td><td>2·F(n + 1) − 1 ≈ 1.6ⁿ</td><td>n</td></tr>
<tr><td>Plain grid paths, answer P</td><td>2P − 1</td><td>m + n − 1</td></tr>
<tr><td>Memoised recursion</td><td>states × transitions</td><td>longest dependency chain</td></tr>
<tr><td>Bottom-up table</td><td>states × transitions</td><td>none; keep one row or two values</td></tr>
<tr><td>Containers (Tower of Hanoi), n</td><td>2ⁿ − 1 lifts</td><td>n + 1</td></tr>
</tbody>
</table>
<table>
<thead><tr><th>Divide-and-conquer recurrence</th><th>Example</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>2T(n/2) + O(n)</td><td>merge sort, inversions</td><td>O(n log n)</td></tr>
<tr><td>T(n/2) + O(n)</td><td>quickselect (expected)</td><td>O(n)</td></tr>
<tr><td>T(n/2) + O(1)</td><td>fast power, binary search</td><td>O(log n)</td></tr>
<tr><td>2T(n/2) + O(1)</td><td>the half computed twice</td><td>O(n)</td></tr>
<tr><td>T(n − 1) + O(n)</td><td>quickselect with the worst pivot</td><td>O(n²)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// memo filled with -1: memo[i] is -1 or exactly f(i)
long f(int i, long[] memo) {
    if (i &lt;= 1) return BASE(i);
    if (memo[i] != -1) return memo[i];
    long r = f(i - 1, memo) + f(i - 2, memo);
    memo[i] = r;
    return r;
}

// merge with counting: buf[lo..k) = the k - lo smallest, in order
while (i &lt; mid &amp;&amp; j &lt; hi) {
    if (nums[i] &lt;= nums[j]) buf[k++] = nums[i++];
    else { count += mid - i; buf[k++] = nums[j++]; }   // long count
}
while (i &lt; mid) buf[k++] = nums[i++];
while (j &lt; hi) buf[k++] = nums[j++];
System.arraycopy(buf, lo, nums, lo, hi - lo);

// fast power modulo p: the half once
long powMod(long b, long e, long p) {
    if (e == 0) return 1 % p;
    long h = powMod(b, e / 2, p);
    long r = h * h % p;
    return e % 2 == 0 ? r : r * Math.floorMod(b, p) % p;
}</code></pre>
<p><b>Java traps</b>: <code>StackOverflowError</code> near 10⁴ frames with the default stack; no tail-call elimination; <code>int</code> parameters are copies; <code>substring</code> or <code>copyOfRange</code> per call makes O(n²); a memo marker that can be a real answer; <code>computeIfAbsent</code> recursing into its own map throws; <code>mid = lo + (hi - lo) / 2</code>; <code>long</code> for inversion counts and modular products.</p>`,

  references: [
    { title: "Jeff Erickson, Algorithms, chapter 1: Recursion (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/01-recursion.pdf" },
    { title: "Jeff Erickson, Algorithms, chapter 3: Dynamic Programming (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/03-dynprog.pdf" },
    { title: "Antti Laaksonen, Competitive Programmer's Handbook (free PDF): complete search, sorting and dynamic programming", url: "https://cses.fi/book/book.pdf" },
    { title: "Java Virtual Machine Specification (Java SE 21), §2.6 Frames", url: "https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-2.html#jvms-2.6" }
  ]
};
