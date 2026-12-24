// Module 22 · Dynamic programming I: the method. Module-level content; the lessons live in m22-l1.js …
// m22-l7.js next to this file. Lab outputs were recorded with Java 21.0.13 on the judge-style package
// the build writes to labs/m22/ATDPE/ (the stub, the capacity-indexed Knapsack 1 program, which is the
// verified wrong version ATDPE#w1, the reference solution, and the planted early break ATDPE#w3) and
// on labs/m22/KnapsackStates.java. The third practice session (m22-p3) is unnamed, so this page never
// names its problems or their techniques.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ bash run-tests.sh
FAIL  01               35 ms
      first difference at token 1: expected 9, got (end of output)
FAIL  02               35 ms
      first difference at token 1: expected 10, got (end of output)
...
FAIL  10               35 ms
      first difference at token 1: expected 3425, got (end of output)
FAIL  11               36 ms
FAIL  12               34 ms
FAIL  13               36 ms

0 of 13 tests passed. Paste this line into the course page:
RESULT ATDPE s0swsesu 0/13 0000000000000 1cco42k`;
const K1_RUN = `$ bash run-tests.sh
PASS  01               37 ms
PASS  02               37 ms
PASS  03               38 ms
PASS  04               36 ms
PASS  05              330 ms
PASS  06               37 ms
PASS  07               39 ms
PASS  08               35 ms
PASS  09               38 ms
PASS  10             1707 ms
TLE   11             2042 ms
      stopped after 2 s (time limit)
TLE   12             2041 ms
      stopped after 2 s (time limit)
TLE   13             2041 ms
      stopped after 2 s (time limit)

10 of 13 tests passed. Paste this line into the course page:
RESULT ATDPE s0swsesu 10/13 1111111111000 1v2ddiu`;
const GOOD_RUN = `$ bash run-tests.sh
PASS  01               36 ms
PASS  02               36 ms
PASS  03               39 ms
PASS  04               38 ms
PASS  05               36 ms
PASS  06               38 ms
PASS  07               36 ms
PASS  08               34 ms
PASS  09               40 ms
PASS  10               52 ms
PASS  11               49 ms
PASS  12               49 ms
PASS  13               54 ms

13 of 13 tests passed. Paste this line into the course page:
RESULT ATDPE s0swsesu 13/13 1111111111111 1ta8kx7`;
const BREAK_RUN = `$ bash run-tests.sh
FAIL  01               36 ms
      first difference at token 1: expected 9, got 0
FAIL  02               38 ms
      first difference at token 1: expected 10, got 0
FAIL  03               38 ms
      first difference at token 1: expected 3, got 0
FAIL  04               36 ms
      first difference at token 1: expected 5, got 0
PASS  05               37 ms
FAIL  06               39 ms
      first difference at token 1: expected 9, got 0
...
FAIL  11               50 ms
FAIL  12               50 ms
FAIL  13               56 ms

1 of 13 tests passed. Paste this line into the course page:
RESULT ATDPE s0swsesu 1/13 0000100000000 1d7472n`;
const STATES_RUN = `$ java --source 21 KnapsackStates.java
Part 1: 2000 random small instances (N <= 10, W <= 60): both tables match the brute force on all of them
Part 2: N = 100 items, values 1 to 1000 (total value 52842), seed 22
  capacity W   weight cells   weight steps       ms  value cells  value steps       ms     best
        1000           1001          97123        0        52843      5231458       35    33563
       10000          10001         970307        1        52843      5231458       15    33498
      100000         100001        9702197       17        52843      5231458       14    33498
     1000000        1000001       97021028      155        52843      5231458       14    33498
    10000000       10000001      970209396     1847        52843      5231458       14    33498
   100000000      100000001    ~9702093055  skipped        52843      5231458       14    33498
  1000000000     1000000001   ~97020929601  skipped        52843      5231458       31    33498
A weight table for W = 10^9 would need 8000 MB of longs; the value table needs 422 KB.`;

export default {
  id: "m22",

  intro: `<p>Dynamic programming is where many interview candidates fall back on memorised tables, and where a fixed method pays off most. This module teaches DP as state design: before any code you say what a state means in words, how it is built from smaller states (the transition), which states need no work (the base cases), the order in which to fill them, and where the answer is; then you reduce the memory and walk back to the choices. It builds on memoisation from lessons 4.3 and 17.4, on DP over a DAG from lesson 20.2, on the lower bound of lesson 8.2, and on module 21, because every DP in this module starts where a greedy rule breaks: coins {1, 3, 4}, the largest square first, the most valuable job first.</p>
<p>Lesson 22.1 sets out the method on a Rail Saathi ticket line: recursion, memo, table, three variables and the walk back. Lesson 22.2 covers the one-dimensional shapes (the last move, take or skip, the last piece, the last unit) on stairs, rest rules, printed platform numbers and perfect squares. Lesson 22.3 treats Kadane's algorithm and all the stock problems as small state machines. Lesson 22.4 is knapsack: 0/1 against unbounded and why the loop direction decides whether items repeat, combinations against sequences, and the value-indexed state of Knapsack 2. Lesson 22.5 is the longest increasing subsequence in O(n²) and in O(n log n), with the proof that the tails array stays sorted. Lesson 22.6 cuts sequences into pieces: word break and weighted job scheduling with sorting and binary search. Lesson 22.7 is grid DP and why the dungeon game runs backwards. Each lesson ends with an unguided warm-up (15 minutes, one hint at 10). There are three practice sessions: AtCoder's <a href="#/problem/ATDPA">Frog 1</a> and <a href="#/problem/ATDPC">Vacation</a> as judge-style Java programs; <a href="#/problem/P0322">Coin Change</a>, then <a href="#/problem/ATDPD">Knapsack 1</a> and <a href="#/problem/ATDPE">Knapsack 2</a>, where the second needs a different state; and a final session of unnamed problems that mix DP and greedy, in which you write the state in words, or a proof sketch for a greedy rule, before any code. The lab runs Knapsack 2 end to end and measures what each choice of state costs.</p>`,

  objectives: [
    "Design a DP from scratch with the five questions (the state in words, the transition from the last decision, the base cases with the value for \"impossible\", the evaluation order, the answer's location), then reduce the space and reconstruct the choices.",
    "Turn a plain recursion into a memoised recursion and into a bottom-up table, count the calls each one makes, and say when each is the better choice in Java.",
    "Solve one-dimensional problems with the four shapes (last move, take or skip, last piece, last unit) and with the \"ends here\" states and state machines of Kadane and the stock problems.",
    "Choose 0/1 or unbounded knapsack by the direction of the capacity loop, combinations or sequences by the loop nesting, and a weight or a value index by the constraints, with a separating test for each choice.",
    "Compute the longest increasing subsequence in O(n²) and in O(n log n), prove that the tails array stays sorted, and extend the idea to counting, nesting and chains.",
    "Solve partition problems (word break, weighted job scheduling with sorting and binary search) and grid problems, and explain why the dungeon game must be filled backwards."
  ],

  quiz: [
    { type: "order", q: "Put the steps of the DP method in order.",
      items: [
        "Say what a state means in words",
        "Write the transition from the last decision",
        "Fix the base cases and the value for unreachable states",
        "Choose an evaluation order in which every state comes after the states it reads",
        "Say where the answer is",
        "Reduce the memory to what the order still needs",
        "Walk back to reconstruct the choices"
      ],
      why: "The first five decide correctness and are written before any code; space reduction and reconstruction come after, and they pull in different directions, because a reduced table can no longer be walked back." },
    { type: "single", q: "A memoised recursion and a bottom-up table implement the same DP. Which statement is true?",
      options: [
        { t: "They have the same time complexity; the table needs no call stack and allows rolling arrays, while the memo computes only the states reachable from the question", ok: true, why: "Both compute each state once; they differ in order, stack use and what can be thrown away." },
        { t: "The table is always asymptotically faster", ok: false, why: "Both do work proportional to states × transitions; the table only saves constant factors (calls)." },
        { t: "The memo uses less memory because it stores nothing", ok: false, why: "It stores every computed state plus a call stack as deep as the longest chain of states." },
        { t: "Only the memo can reconstruct the choices", ok: false, why: "Either can, by storing the winning choice or recomputing it from the stored values." }
      ] },
    { type: "short", q: "A gang may not work two neighbouring nights. Revenues are [4, 1, 1, 9]. What is the most revenue?",
      answers: ["13", "thirteen"], why: "best = 4, 4, 5, 13: nights 0 and 3 give 4 + 9. Taking every other night gives 4 + 1 or 1 + 9, both worse." },
    { type: "multi", q: "Which statements about counting DPs over prefixes are true?",
      options: [
        { t: "The empty prefix counts as one way, so dp[0] = 1", ok: true, why: "Every way for a longer prefix extends the empty one; 0 would make every count 0." },
        { t: "The cases of the last decision must not overlap, or some plans are counted twice", ok: true, why: "A sum counts each plan once only if every plan falls into exactly one case." },
        { t: "Counts of line plans grow so fast that an int overflows after about 46 positions", ok: true, why: "They grow like Fibonacci numbers: 46 stairs already have 2 971 215 073 ways." },
        { t: "Unreachable states need a sentinel such as INF", ok: false, why: "In a count an unreachable state simply has 0 ways; INF belongs to minimising DPs." }
      ] },
    { type: "single", q: "In Kadane's algorithm, what does cur hold after index i?",
      options: [
        { t: "The largest sum of a subarray that ends exactly at index i", ok: true, why: "It either starts at i or extends the best run ending at i − 1; the answer is the best cur over all i." },
        { t: "The largest sum of any subarray inside nums[0..i]", ok: false, why: "That is best; cur is restricted to runs that end at i." },
        { t: "The sum of nums[0..i]", ok: false, why: "That is a prefix sum; cur drops the start whenever it only hurts." },
        { t: "The largest single element so far", ok: false, why: "cur adds neighbouring elements whenever that helps." }
      ] },
    { type: "match", q: "Match each stock-trading rule with the change it makes to the hold/free machine.",
      pairs: [
        ["At most one trade", "A buy starts from zero cash: hold = max(hold, −price)"],
        ["A fee per trade", "The sell move pays it: free = max(free, hold + price − fee)"],
        ["A one-day cooldown", "A third state, sold; buying only from rest"],
        ["At most k trades", "One buy and one sell state per trade number"]
      ],
      why: "Every variant keeps the method (one value per situation at the end of a day, computed from yesterday's values) and changes only the situations or the moves." },
    { type: "single", q: "One knapsack row, best[c] = max(best[c], best[c − w] + v), with c running upwards from w to W. Which problem does it solve?",
      options: [
        { t: "The unbounded knapsack: each item can be taken again and again", ok: true, why: "Upwards, best[c − w] has already been updated for this item, so it may contain it." },
        { t: "The 0/1 knapsack, each item at most once", ok: false, why: "That needs c downwards, so that best[c − w] still holds the row without the item." },
        { t: "Both, because max does not care about the order", ok: false, why: "One parcel 2/15 with capacity 7 gives 15 downwards and 45 upwards." }
      ] },
    { type: "short", q: "Tokens worth 1 and 2, each usable any number of times. How many combinations (order ignored) make 4?",
      answers: ["3", "three"], why: "{1, 1, 1, 1}, {1, 1, 2} and {2, 2}. With the tokens in the outer loop each multiset is counted once; with the amounts outside, the 5 orderings would be counted." },
    { type: "single", q: "Knapsack 1: N ≤ 100, W ≤ 10⁵, values up to 10⁹, each item at most once. Which table do you build?",
      options: [
        { t: "best[c] for c = 0..W in long: O(N · W) = 10⁷ steps", ok: true, why: "The capacity is small; the values reach 10¹¹ in total, so the cells need long." },
        { t: "minWeight[s] for every total value s", ok: false, why: "The total value can be 10¹¹, far too many cells; that index suits Knapsack 2." },
        { t: "best[c] in int", ok: false, why: "100 values of 10⁹ overflow an int (ATDPD#w1)." },
        { t: "A greedy by value per unit of weight", ok: false, why: "Whole items break the ratio greedy." }
      ] },
    { type: "multi", q: "Which statements about the tails method for the longest strictly increasing subsequence are true?",
      options: [
        { t: "tails[0..len) is always strictly increasing", ok: true, why: "A subsequence of length k + 2 contains one of length k + 1 that ends lower." },
        { t: "Each new element overwrites the first tail that is at least itself", ok: true, why: "That is the lower bound; the upper bound would let equal values extend." },
        { t: "len is the length of the longest increasing subsequence", ok: true, why: "Each length up to len is achievable, and no longer one is." },
        { t: "At the end, tails[0..len) is itself an increasing subsequence of the input", ok: false, why: "Its values are written at different times; [3, 7, 8, 10, 11, 5] ends with tails [3, 5, 8, 10, 11], but 5 came last." }
      ] },
    { type: "short", q: "What is the length of the longest strictly increasing subsequence of [4, 2, 5, 3, 6]?",
      answers: ["3", "three"], why: "tails goes [4], [2], [2, 5], [2, 3], [2, 3, 6]: for example 2, 3, 6 or 4, 5, 6." },
    { type: "single", q: "Weighted job scheduling sorts the jobs by end and, for each job, binary-searches the number of earlier jobs whose end is at most its start. Why \"at most\"?",
      options: [
        { t: "A job may start exactly when another ends, so an end equal to the start is compatible", ok: true, why: "Strictly less would exclude touching jobs (P1235#w1)." },
        { t: "Because Arrays.binarySearch only finds equal values", ok: false, why: "The search is written by hand as an upper bound; equality is a property of the contract, not of the library." },
        { t: "To make the jobs overlap by one unit", ok: false, why: "Touching is not overlapping: [1, 2) and [2, 3) share no time." }
      ] },
    { type: "multi", q: "Which of these are solved by trying every possible last piece of a prefix?",
      options: [
        { t: "Word break", ok: true, why: "can[i] tries every dictionary word that ends at i." },
        { t: "Decode ways", ok: true, why: "The last piece is one or two digits, with validity rules." },
        { t: "The fewest palindromes that cut a string", ok: true, why: "The last piece must be a palindrome; the count is a minimum." },
        { t: "The longest increasing subsequence", ok: false, why: "Its state ends at an index and extends the best earlier smaller element; nothing is cut into pieces." }
      ] },
    { type: "short", q: "A van starts with some fuel; entering a section adds its value (−2, then +4, in a 1 × 2 grid) and the fuel must never drop below 1. What is the least starting fuel?",
      answers: ["3", "three"], why: "After the −2 section at least 1 must remain, so 3; the +4 later cannot help earlier. Clamping only at the end wrongly gives 1." },
    { type: "single", q: "A grid where moves go in all four directions and every cell has a non-negative toll: how do you find the cheapest route?",
      options: [
        { t: "Dijkstra over the cells, because there is no evaluation order for a table", ok: true, why: "Cells can be revisited, so states depend on each other in cycles; non-negative weights call for Dijkstra." },
        { t: "The grid DP with min(above, left)", ok: false, why: "That only covers right and down moves; routes that turn back are missed." },
        { t: "The grid DP filled backwards", ok: false, why: "Direction does not help when there are cycles." }
      ] }
  ],

  lab: {
    title: "Knapsack 2 end to end: the same question, a second state",
    problem: "ATDPE",
    files: ["labs/m22/KnapsackStates.java"],
    goal: `<p>Run the judge-style package for AtCoder DP Contest E <a href="#/problem/ATDPE">Knapsack 2</a>, the last problem of the knapsack practice session, from the empty stub to a verified RESULT line. First submit your Knapsack 1 program unchanged and watch the constraints defeat it; then write the value-indexed state and pass every test; then plant a one-line bug that breaks the answer scan. Finally, investigate the choice of state: <code>KnapsackStates.java</code> checks both tables against a brute force and counts the cells and steps of each as the capacity grows, so you can see exactly where one state becomes cheaper than the other. Do this lab in the knapsack practice session or right after it, with your own solutions.</p>`,
    setup: `<p>You need a JDK, version 21 or newer, with <code>java</code> and <code>javac</code> on the PATH, because the runner compiles <code>Main.java</code> before it runs the tests (the module 2 lab set this up). In WSL use <code>bash</code>; on Windows you can use PowerShell instead. Download <code>ATDPE.zip</code> with the button on this page and unzip it into an empty folder: it holds <code>Main.java</code> (the empty stub), <code>tests/</code> with ten input and output files and three performance tests that are generated on your machine, <code>Checker.java</code>, <code>Gen.java</code>, <code>run-tests.sh</code>, <code>run-tests.ps1</code> and a <code>README.txt</code>. The same files are in the repository under <code>labs/m22/ATDPE/</code>. Download <code>KnapsackStates.java</code> from the starter files below (it is also in <code>labs/m22/</code>). Have your Knapsack 1 solution from the practice session at hand.</p>`,
    steps: [
      `<p>Check the tools. Both commands must report version 21 or newer:</p><pre><code class="language-bash">java -version
javac -version</code></pre>`,
      `<p>Run the stub before writing any code. In WSL, from the unzipped folder:</p><pre><code class="language-bash">bash run-tests.sh</code></pre><p>On Windows, in PowerShell:</p><pre><code class="language-bash">powershell -ExecutionPolicy Bypass -File run-tests.ps1</code></pre><p>All 13 tests fail, because the stub prints nothing, and the last line is a RESULT line with <code>0/13</code>.</p>`,
      `<p>Before writing code, read the constraints and do the arithmetic: W ≤ 10⁹, so a table indexed by capacity needs W + 1 <code>long</code>s, 8 GB; the total value is at most 100 × 1000 = 10⁵. Then write the expected outputs of the four visible tests by hand. Test 01 is <code>4 10</code> with items <code>5 3</code>, <code>4 4</code>, <code>6 3</code>, <code>3 5</code>: the answer is 9, from the items of weight 4 and 3. Test 02 (<code>1 5</code>, item <code>3 10</code>) gives 10; test 03 (<code>1 5</code>, item <code>1 3</code>) gives 3; test 04 (<code>2 3</code>, two items <code>2 5</code>) gives 5.</p>`,
      `<p>Paste your Knapsack 1 program, indexed by capacity, into <code>Main.java</code> unchanged (keep <code>public class Main</code>). Predict which tests pass and which do not, and why, from the constraints alone. Then run the tests. Tests 10 to 13 use W = 10⁸; with 100 light items the capacity loop needs about 10¹⁰ steps and an 800 MB array.</p>`,
      `<p>Now write the value-indexed version from lesson 22.4: <code>minWeight[s]</code> = the least total weight worth exactly s, <code>minWeight[0] = 0</code>, every other cell <code>Long.MAX_VALUE / 2</code>, each item applied with s running downwards, and the answer the largest s with <code>minWeight[s] ≤ W</code>. Run the tests again and paste the RESULT line into the "Run it locally" box on the Knapsack 2 page.</p>`,
      `<p>Plant a bug: replace your final scan with one that stops at the first value that does not fit, for example</p><pre><code class="language-java">for (int s = 0; s &lt;= totalValue; s++) {
    if (minWeight[s] &gt; capacity) break;
    best = s;
}</code></pre><p>Before running, predict how many of the 13 tests still pass, and trace test 03 (one item of weight 1 and value 3) by hand. Then run the tests, and undo the change.</p>`,
      `<p>Investigation, prediction first. <code>KnapsackStates.java</code> builds 100 items with values from 1 to 1000 and weights proportional to W, for W = 10³, 10⁴, …, 10⁹. Before running it, write down for which W you expect the weight table to need more steps than the value table, and why the value table's numbers do not change with W. Then run it:</p><pre><code class="language-bash">java --source 21 KnapsackStates.java</code></pre><p>Optionally run it with another seed, <code>java --source 21 KnapsackStates.java 7</code>: the totals change, the pattern does not.</p>`,
      `<p>Write an insight card for Knapsack 2: the trigger is "0/1 knapsack with a huge capacity but small values", the technique is "index by value: the least weight for each exact value, then the largest value that fits", the invariant is "after item i, minWeight[s] is the least weight of a subset of items 0..i worth exactly s", and the trap is "the Knapsack 1 table, an int table, or stopping the final scan early".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, the capacity-indexed Knapsack 1 program: every small test passes, test 10 (twenty items, W = 10⁸) only just finishes, and the three performance tests hit the 2-second limit:</p>
${term(K1_RUN)}
<p>Step 5, the value-indexed solution:</p>
${term(GOOD_RUN)}
<p>Step 6, the early break, applied to the reference solution: value 1 is impossible in almost every test, so the scan stops at once and prints 0; only test 05, whose answer is 1, survives:</p>
${term(BREAK_RUN)}
<p>Step 7, on the course build machine:</p>
${term(STATES_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT ATDPE s0swsesu 13/13 1111111111111 1ta8kx7</code>; pasting it on the Knapsack 2 page records the attempt as "Passed (local run)". The Knapsack 1 program should give <code>RESULT ATDPE s0swsesu 10/13 1111111111000 1v2ddiu</code>; on a slower machine test 10 also times out and the line reads <code>9/13 1111111110000 0aa0mnb</code> (the course machine produces exactly that with a 1-second limit, <code>LIMIT=1 bash run-tests.sh</code>). The early break gives <code>1/13 0000100000000 1d7472n</code>: in test 03, <code>minWeight[1]</code> and <code>minWeight[2]</code> are "none", so the scan stops at s = 1 and prints 0 although the item fits and is worth 3. In step 7, Part 1 must report that both tables match the brute force on all 2000 instances; the value table's cells (52 843) and steps (5 231 458) must be the same on every line; and the weight table must need fewer steps than the value table at W = 10⁴ (970 307) but more at W = 10⁵ (9 702 197), the crossover your prediction should have found.</p>`,
    fixes: [
      { problem: "bash says \"javac: command not found\", or PowerShell says that the term 'javac' is not recognised, although java -version works.", fix: "Only a Java runtime is on the PATH, or another Java comes first. Install a full JDK 21 or newer (Temurin or Corretto), put its bin folder on the PATH, open a new terminal and check javac -version again." },
      { problem: "Tests 11 to 13 (and perhaps 10) show TLE, or fail with no detail after an OutOfMemoryError: Java heap space in out/11.err, while tests 01 to 09 pass.", fix: "Your table is indexed by capacity. W = 10⁸ needs an 800 MB array and about 10¹⁰ steps; on a machine with a small default heap the allocation fails before the time limit is reached. No faster loop fixes this: index by value (at most 10⁵ cells) as in step 5." },
      { problem: "Test 05 prints 22 instead of 1, and tests 12 and 13 fail.", fix: "Your minWeight table is int[]. Twenty-two weights of 10⁸ add up to 2.2 · 10⁹, which wraps to a negative number and looks like it fits (ATDPE#w2). Use long[] with the sentinel Long.MAX_VALUE / 2, so that adding a weight to it cannot overflow either." },
      { problem: "Compilation failed: Main.java:3: error: class Knapsack2 is public, should be declared in a file named Knapsack2.java", fix: "The runner compiles Main.java and runs the class Main. Keep the file name Main.java and the declaration public class Main." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The runner leaves <code>build/</code> with the compiled classes, <code>out/</code> with each test's output, and the generated <code>tests/11.in</code> to <code>tests/13.in</code>; delete them if you like, because they are recreated on the next run. <code>KnapsackStates.java</code> leaves nothing behind. Keep it: its brute force and its two tables are a ready check for any knapsack variant you are unsure about.</p>`,
    reflection: "Your Knapsack 1 program was correct and still failed. Which line of the constraints should have told you so before you ran it, what is the general rule for choosing which quantity to index a DP table by, and where else in this module did a new constraint call for a new state rather than a faster loop?"
  },

  summary: `<p><b>The method (22.1).</b> State in words (a full sentence with "the least", "the most", "the number of ways" or "whether" and an exact range); transition from the last decision (min/max to optimise, + over disjoint cases to count, OR for feasibility); base cases and the value for "impossible" (INF = <code>Integer.MAX_VALUE / 2</code>, never <code>MAX_VALUE</code>); an order in which inputs come first; the answer's cell. Recursion → memo → table: same O(states × transitions), the table has no stack and can roll; reconstruction needs the stored choices or the full table. Prefix and suffix states mirror each other with reversed orders.</p>
<p><b>One dimension (22.2).</b> Last move (stairs), take or skip with a gap k, <code>best[i] = max(best[i − 1], v + best[i − 1 − k])</code>, a circle as two lines, last piece (<code>ways[0] = 1</code>, validity rules), last unit (squares, coins). Counts grow like Fibonacci: <code>long</code> or a modulus.</p>
<p><b>Ends here and machines (22.3).</b> Kadane: <code>cur = max(x, cur + x)</code>, answer = the best over all i, start at <code>nums[0]</code>. Products keep hi and lo; circles use total − worst. Stocks: one value per situation at the end of a day (hold, free, sold, buy[j], sell[j]), new values from yesterday's, then assign.</p>
<p><b>Knapsack (22.4).</b> 0/1 = capacity downwards; unbounded = upwards. Items outside count combinations, amounts outside count sequences. Feasibility, counting, optimising and two budgets share the loop. Huge W and small values: <code>minWeight[s]</code> by value, scan every s.</p>
<p><b>LIS (22.5).</b> <code>dp[i]</code> ends at i, O(n²), answer max, parents for the subsequence, counts beside it. Tails: lower bound and overwrite, strictly increasing by the "drop the last element" argument, O(n log n); upper bound for non-decreasing; envelopes sort heights descending on equal widths.</p>
<p><b>Partitions (22.6).</b> <code>can[i]</code> = some j with <code>can[j]</code> and a valid piece <code>s[j..i)</code>, j from i − maxLen. Weighted jobs: sort by end, <code>best[k] = max(best[k − 1], p + best[upper bound of the start])</code>.</p>
<p><b>Grids (22.7).</b> Above + left (or min), row by row, one row left to right. Triangle bottom-up, falling paths from three cells, squares 1 + min of three. "Least needed at the start" runs backwards and clamps at every cell.</p>
<p><b>Traps.</b> Greedy instead of the table; a state that forgets something the future needs; <code>MAX_VALUE + x</code>; a memo marker that is a real answer; reading cells before they are final; the wrong loop direction or nesting; <code>dp[n − 1]</code> for an "ends here" state; the upper bound for a strict LIS; touching jobs excluded; zeros outside the grid; a forward dungeon.</p>`,

  cheatsheet: `<p><b>The DP method card</b></p>
<ol>
<li>State in words: parameters, exact range, and what the value means (least, most, number of ways, whether).</li>
<li>Transition: the last decision; min/max, + (disjoint cases) or OR.</li>
<li>Base cases, and the value for unreachable states (INF = MAX_VALUE / 2; 0 for counts; false).</li>
<li>Order: every state after the states it reads (a topological order of the state DAG).</li>
<li>Answer: one cell, or the best over all cells for "ends here" states.</li>
<li>Then: roll the table to what the order still needs; keep choices if you must reconstruct.</li>
<li>Check: does the state hold everything the future depends on? Is the cost (states × transitions) within the constraints?</li>
</ol>
<p><b>Choosing the state</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>State</th><th>Transition</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Steps of 1 or 2, cheapest climb</td><td>position i</td><td>last move</td><td>O(n), O(1)</td></tr>
<tr><td>No two neighbours, rest k</td><td>first i items</td><td>take or skip</td><td>O(n), O(k)</td></tr>
<tr><td>Cut a string into valid pieces</td><td>first i characters</td><td>last piece</td><td>O(n · L)</td></tr>
<tr><td>Fewest units summing to n</td><td>amount v</td><td>last unit</td><td>O(n · units)</td></tr>
<tr><td>Best contiguous sum or product</td><td>ends at i</td><td>extend or restart</td><td>O(n), O(1)</td></tr>
<tr><td>Buy and sell with rules</td><td>situation at the end of day i</td><td>machine moves</td><td>O(n · states)</td></tr>
<tr><td>Items, capacity, values (small W)</td><td>capacity c</td><td>take or skip, c downwards</td><td>O(N · W)</td></tr>
<tr><td>Items may repeat</td><td>amount a</td><td>a upwards</td><td>O(N · A)</td></tr>
<tr><td>Huge W, small values</td><td>exact value s</td><td>least weight, s downwards</td><td>O(N · Σv)</td></tr>
<tr><td>Longest chain, each beats the previous</td><td>ends at i / tails</td><td>best smaller earlier / lower bound</td><td>O(n²) / O(n log n)</td></tr>
<tr><td>Non-overlapping jobs with profits</td><td>first k jobs by end</td><td>take or skip, binary search</td><td>O(n log n)</td></tr>
<tr><td>Grid, right and down</td><td>cell (r, c)</td><td>above and left</td><td>O(m · n), O(n)</td></tr>
<tr><td>Least needed at the start</td><td>cell, need from here</td><td>below and right, backwards</td><td>O(m · n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// take or skip, no two neighbours
long prev = 0, cur = 0;  for (int x : a) { long nx = Math.max(cur, prev + x); prev = cur; cur = nx; }

// Kadane
long c = a[0], best = a[0];  for (int i = 1; i &lt; n; i++) { c = Math.max(a[i], c + a[i]); best = Math.max(best, c); }

// 0/1 knapsack (unbounded: c from w[i] up to W)
for (int i = 0; i &lt; n; i++) for (int c = W; c &gt;= w[i]; c--) best[c] = Math.max(best[c], best[c - w[i]] + v[i]);

// LIS length
int pos = Arrays.binarySearch(tails, 0, len, x); if (pos &lt; 0) pos = -(pos + 1); tails[pos] = x; if (pos == len) len++;

// word break
for (int i = 1; i &lt;= n; i++) for (int j = Math.max(0, i - L); j &lt; i; j++) if (can[j] &amp;&amp; dict.contains(s.substring(j, i))) can[i] = true;

// grid, one row (min path sum): row 0 is a running sum, then for every later row r
best[0] += g[r][0];  for (int c = 1; c &lt; n; c++) best[c] = Math.min(best[c], best[c - 1]) + g[r][c];

// dungeon, backwards: need = new int[n + 1] filled with MAX_VALUE, need[n - 1] = 1, r and c downwards
need[c] = Math.max(1, Math.min(need[c], need[c + 1]) - d[r][c]);</code></pre>`,

  references: [
    { title: "CP-Algorithms: Introduction to Dynamic Programming", url: "https://cp-algorithms.com/dynamic_programming/intro-to-dp.html" },
    { title: "Jeff Erickson, Algorithms, chapter 3: Dynamic Programming (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/03-dynprog.pdf" },
    { title: "USACO Guide: Introduction to DP", url: "https://usaco.guide/gold/intro-dp" },
    { title: "AtCoder Educational DP Contest (26 problems)", url: "https://atcoder.jp/contests/dp" },
    { title: "CSES Problem Set: Dynamic Programming", url: "https://cses.fi/problemset/" }
  ]
};
