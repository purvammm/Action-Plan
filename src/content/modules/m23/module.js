// Module 23 · Dynamic programming II: strings, intervals, trees and bitmasks: module-level content.
// The lessons live in m23-l1.js … m23-l7.js next to this file; the unnamed practice session (m23-p1)
// and the Phase 5 checkpoint (m23-cp) are defined in the outline and run by the Session screen. The
// page never names the problems of those two sessions or the techniques they need. Lab outputs
// were recorded with Java 21.0.13 on the harness the build writes to labs/m23/P0312/ (the stub, the
// reference solution and a planted fill-order bug) and on labs/m23/BalloonStates.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0312.java
DSA Mastery in Java · P0312 Burst Balloons · suite s1vajd10
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      1.5 ms  after the first burst the other balloon has new neighbours
      input:    nums = [2,3]
      expected: 9
      actual:   0
...
PASS  #6   hidden       0.0 ms  a single zero
PASS  #7   hidden       0.1 ms  all zeros
...
FAIL  #14  perf         0.0 ms  300 random values
FAIL  #15  perf         0.0 ms  300 balloons of 100

13 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0312 s1vajd10 2/15 000001100000000 1tqsxn3`;
const GOOD_RUN = `$ java --source 21 P0312.java
DSA Mastery in Java · P0312 Burst Balloons · suite s1vajd10
Java 21.0.13.1 · 15 tests

PASS  #1   visible      1.3 ms  after the first burst the other balloon has new neighbours
PASS  #2   visible      0.1 ms  one balloon between the two walls
PASS  #3   visible      0.0 ms  burst the 1 first
PASS  #4   visible      0.0 ms  the 1 first, between the 3 and the 5
PASS  #5   visible      0.0 ms  bursting the smallest first is not best
PASS  #6   hidden       0.0 ms  a single zero
PASS  #7   hidden       0.0 ms  all zeros
PASS  #8   hidden       0.0 ms  two of the largest
PASS  #9   hidden       0.1 ms  all ones
PASS  #10  hidden       0.1 ms  the zero first joins the two 4s
PASS  #11  hidden       0.0 ms  four balloons
PASS  #12  hidden       0.0 ms  eight balloons with a zero
PASS  #13  hidden       0.1 ms  large values
PASS  #14  perf        14.4 ms  300 random values
PASS  #15  perf        11.0 ms  300 balloons of 100

All tests passed.
Paste this line into the course page:
RESULT P0312 s1vajd10 15/15 111111111111111 0ii7sdw
$ java --source 21 StressP0312.java 312 400
Stress test P0312 · seed 312 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0312 400 seed 312`;
const ORDER_RUN = `$ java --source 21 P0312.java
DSA Mastery in Java · P0312 Burst Balloons · suite s1vajd10
Java 21.0.13.1 · 15 tests

PASS  #1   visible      1.3 ms  after the first burst the other balloon has new neighbours
PASS  #2   visible      0.1 ms  one balloon between the two walls
PASS  #3   visible      0.1 ms  burst the 1 first
FAIL  #4   visible      0.0 ms  the 1 first, between the 3 and the 5
      input:    nums = [3,1,5]
      expected: 35
      actual:   20
FAIL  #5   visible      0.0 ms  bursting the smallest first is not best
      input:    nums = [3,2,1]
      expected: 12
      actual:   9
PASS  #6   hidden       0.0 ms  a single zero
...
PASS  #10  hidden       0.1 ms  the zero first joins the two 4s
FAIL  #11  hidden       0.1 ms  four balloons
...
FAIL  #15  perf         4.4 ms  300 balloons of 100

7 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0312 s1vajd10 8/15 111001111100000 039w4b9
$ java --source 21 StressP0312.java 312 400
Stress test P0312 · seed 312 · 400 random inputs

Mismatch on trial 46:
  input:        nums = [8,2]
  brute force:  24
  your answer:  18
Reproduce it with:  java --source 21 StressP0312.java 312 46
STRESS FAIL P0312 trial 46 seed 312`;
const STATES_RUN = `$ java --source 21 BalloonStates.java
rows of 1 to 5 balloons with numbers 0 to 3: 1364
last-burst table wrong on 0 rows
first-burst table wrong on 1283 rows; first: [1, 0]: first-burst table 0, best 1
9 balloons: last 1708 in 165 steps, first 744 in 165 steps, every order 1708 in 986409 steps`;

export default {
  id: "m23",

  intro: `<p>Module 22 taught dynamic programming as a method: say what a state means in words, write the transition, the base cases, the evaluation order and where the answer is, then reduce the space and rebuild the choices. This module keeps the method and makes the states harder, because most medium and hard DP questions are hard only in their state. Lesson 23.1 puts two strings in the state, a pair of prefixes, and walks back through the table to rebuild the answer. Lesson 23.2 changes what a cell means (a count, a yes-or-no, a pattern character that can use many letters) and introduces tables over the pieces of one string. Lesson 23.3 solves rows piece by piece, explains why "the last balloon to burst" is the right question, and plays two-player games in which both players play optimally. Lesson 23.4 runs tree DP on edge lists with 10⁵ vertices, without recursion, with costs or with counts modulo a prime, and shows rerooting. Lesson 23.5 stores sets as the bits of an <code>int</code> for problems with about 20 items. Lesson 23.6 counts numbers up to 10¹⁸ by their digits, and shows where overflow hides in modular counting. Lesson 23.7 asks first whether a DP is the right tool at all, against a greedy rule or a graph search, and then speeds up a correct DP with a monotonic deque or binary search.</p>
<p>One practice session follows lesson 23.7: two DP problems whose statements, like interview questions, do not say what kind of state they need. Before any code, write the state in words, the transition, the base cases, the order and where the answer is. The lab runs <a href="#/problem/P0312">Burst Balloons</a> end to end on your machine with the course harness and its stress test, plants a fill-order bug, and then puts the "first balloon to burst" state on trial against every burst order of every small row.</p>
<p><b>The Phase 5 checkpoint.</b> The module, and Phase 5, ends with the checkpoint: about 60 minutes plus the review block, in three parts. First, 30 minutes for one unseen Rail Saathi problem whose solution you design from scratch as a DP. Before writing any code, write the design on paper or in a comment block: the state in words, the transition, the base cases, the evaluation order and where the answer is; then code it and run its tests. Second, 20 minutes for one more unseen problem; like an interview question it does not say which technique it needs, so read the statement and the constraints in full, and before you code, write the technique with the cue that chose it in one line and why it is correct in one more. Third, a recorded explanation of no more than two minutes of your design from the first part, as you would give it to an interviewer. Passing completes Phase 5.</p>
<p><b>How the checkpoint is judged.</b> The first part passes when the written design came before the code and has all five parts, and the code passes the tests within the 30 minutes. The second part passes when the solution passes its tests within the 20 minutes and the written line names a technique and a reason that actually hold. The recording passes when you can tick every item of this list: the state said in words, not only as array indices; why the transition covers every case; why the order computes each state after the states it needs; the base cases; the time and memory with the numbers from the constraints; and one test you would run first and why.</p>`,

  objectives: [
    "Design two-string DPs over pairs of prefixes (the longest common subsequence, edit distance, distinct subsequences, interleaving, wildcard and regular-expression matching), name the three arrows and the base row and column, and rebuild an answer by walking back from the corner.",
    "Solve interval DPs by choosing the decision that leaves independent pieces with a cost fixed by the piece's ends (the last balloon, the last merge, the first cut), fill them by length, and solve two-player games from either end with the mover's best lead.",
    "Write tree DPs for trees given as 10⁵ edges, with an explicit-stack order, several states per vertex, costs or counts modulo 10⁹ + 7, and explain how rerooting answers for every root in O(n).",
    "Use bitmask DP for sets of up to about 20 items (Held–Karp, covering, assignment) with correct Java bit operations and precedence, and estimate its time and memory from n.",
    "Count numbers up to 10¹⁸ with digit DP (position, tight, started, extra state) and keep modular counting correct in Java: long products, floorMod differences, long loop counters.",
    "Choose between DP, a greedy rule and a graph search with reasons, and speed up a correct DP with a monotonic deque or binary search, testing it against the plain version."
  ],

  quiz: [
    { type: "short", q: "What is the length of a longest common subsequence of \"bhopal\" and \"bharuch\"? (a number)",
      answers: ["3", "three"], why: "\"bha\" appears in order in both (b, h, a); no fourth letter can follow, because l, o and p do not occur in \"bharuch\" after the a. The LCS table's corner is 3." },
    { type: "single", q: "In an edit-distance table, a[i − 1] ≠ b[j − 1] and dp[i][j] = dp[i][j − 1] + 1. Which operation is that?",
      options: [
        { t: "Insert b[j − 1]", ok: true, why: "The left arrow uses up one letter of b while a stays the same: the letter is supplied by an insert." },
        { t: "Delete a[i − 1]", ok: false, why: "Deleting shortens a, which is the up arrow, dp[i − 1][j] + 1." },
        { t: "Replace a[i − 1] by b[j − 1]", ok: false, why: "A replacement uses one letter of each string: the diagonal." },
        { t: "Keep a[i − 1]", ok: false, why: "Keeping needs equal letters and costs 0, on the diagonal." }
      ] },
    { type: "multi", q: "Which statements about the star are true?",
      options: [
        { t: "A wildcard '*' cell reads the cell to its left (the star takes nothing) and the cell above (it takes one more letter)", ok: true, why: "The star is a character of its own that matches any run, so it may stay in play after taking a letter." },
        { t: "A regular-expression \"x*\" cell reads two columns to the left (no copy) and the cell above if the letter matches x", ok: true, why: "The star belongs to the element before it, so skipping the element skips two pattern characters." },
        { t: "In both languages the empty string matches only the empty pattern", ok: false, why: "\"*\" and \"a*b*\" both match the empty string, so the base row has true cells after column 0." },
        { t: "A greedy matcher that lets every star take as much as it can is correct for regular expressions", ok: false, why: "\"a*a\" against \"aaa\" needs the star to leave one a for the last character; PatternMatch.java shows the greedy failing." }
      ] },
    { type: "short", q: "In how many ways can \"ab\" be picked, in order, from the letters of \"aabb\"? (a number)",
      answers: ["4", "four"], why: "Either a with either b: 2 · 2 = 4. The distinct-subsequences table adds dp[i − 1][j] (letter unused) and dp[i − 1][j − 1] (letter used) whenever the letters match." },
    { type: "single", q: "Why does Burst Balloons decide which balloon bursts LAST between two standing balloons l and r?",
      options: [
        { t: "Until it bursts it separates the two sides, so they are independent pieces, and when it bursts its neighbours are exactly l and r", ok: true, why: "Both conditions of a good interval decision hold: independent parts, and a cost fixed by the piece's ends." },
        { t: "Bursting the largest balloon last is always optimal", ok: false, why: "The DP tries every balloon as the last one; no fixed rule about sizes is safe." },
        { t: "It needs fewer states than choosing the first balloon", ok: false, why: "Both have n² pieces and n choices; the first-burst version is simply wrong (BalloonStates.java: wrong on 1 283 of 1 364 small rows)." },
        { t: "The last balloon always earns the most coins", ok: false, why: "It earns a[l] · a[k] · a[r], which can be small; the point is independence, not size." }
      ] },
    { type: "order", q: "Put the loops of a split-point interval DP in order, outermost first.",
      items: [
        "for each length len, from short to long",
        "for each start i of a piece of that length",
        "set j = i + len − 1 and start the running best at \"nothing yet\"",
        "for each split point k inside the piece",
        "combine dp[i][k], dp[k + 1][j] and the cost of the decision at k"
      ],
      why: "Shorter pieces must be final before a longer piece reads them, so the length is the outermost loop; the running best starts at Long.MAX_VALUE (or the first candidate), never at 0." },
    { type: "short", q: "Two players take numbers from either end of 4, 9, 3, both playing optimally. What is lead[0][2], the first player's best final lead? (a number, possibly negative)",
      answers: ["-2", "−2"], why: "lead[1][2] = max(9 − 3, 3 − 9) = 6 and lead[0][1] = max(4 − 9, 9 − 4) = 5, so lead[0][2] = max(4 − 6, 3 − 5) = −2: whatever the first player takes, the second takes the 9." },
    { type: "single", q: "Weighted guards on a tree: a station has no guard but a child has one. What may each of its children be in?",
      options: [
        { t: "has or covered, and at least one child must be has", ok: true, why: "Without help from above, every child must be watched from its own subtree or by its own guard, and one guard among the children watches the station." },
        { t: "has, covered or needs", ok: false, why: "A child in needs waits for its parent, but the parent has no guard here." },
        { t: "needs only", ok: false, why: "Then no child has a guard, so the station itself would not be watched." },
        { t: "covered only", ok: false, why: "Then no child has a guard either; that is the needs state of the station." }
      ] },
    { type: "multi", q: "A tree with 10⁵ vertices arrives as n − 1 edges (x, y). Which practices are right in Java?",
      options: [
        { t: "Store every edge in both directions and give each vertex its parent while rooting", ok: true, why: "Edges come in any direction (ATDPP#w1 fails on the single edge \"2 1\")." },
        { t: "Build the order with an explicit ArrayDeque stack and fill the DP in reverse order", ok: true, why: "Every child then comes before its parent, and the depth lives on the heap." },
        { t: "A recursive DFS is fine because the recursion is only as deep as the tree is high", ok: false, why: "A line of 10⁵ vertices is 10⁵ nested calls; DeepLine.java throws StackOverflowError." },
        { t: "Keep counts modulo 10⁹ + 7 in int, since each one is below the modulus", ok: false, why: "The product of two such counts needs a long (ATDPP#w2)." }
      ] },
    { type: "single", q: "Which Java line computes the mask of all n cities?",
      options: [
        { t: "int full = (1 << n) - 1;", ok: true, why: "All n bits set: 15 for n = 4." },
        { t: "int full = 1 << n - 1;", ok: false, why: "- binds more tightly than <<, so this is 1 << (n − 1), one city only: 8 for n = 4." },
        { t: "int full = 1 << n;", ok: false, why: "That is one bit past the last city (P0847#w3)." },
        { t: "int full = ~0 >>> n;", ok: false, why: "That keeps 32 − n bits set, not n." }
      ] },
    { type: "match", q: "Match each problem with what its bitmask stands for.",
      pairs: [
        ["A tour that visits every city once", "The cities visited so far"],
        ["The smallest team that covers every skill", "The skills covered so far"],
        ["Assign n people to n jobs, one each", "The jobs already taken"],
        ["The fewest moves to collect every key in a grid", "The keys held so far"]
      ],
      why: "The mask is always the set the future depends on, taken over the small side of the problem: 16 skills rather than 60 people." },
    { type: "short", q: "In Java, what does (3 - 10) % 1000000007 evaluate to? (a number)",
      answers: ["-7", "−7"], why: "% keeps the sign of the left operand. A range count f(hi) − f(lo − 1) of reduced values needs Math.floorMod, which gives 1000000000." },
    { type: "multi", q: "Counting modulo 10⁹ + 7 in Java: which of these overflow or give a wrong result?",
      options: [
        { t: "The int product of two reduced counts", ok: true, why: "About 10¹⁸ does not fit in an int: 999999999 * 999999999 % MOD prints 808348673 instead of 64." },
        { t: "The int sum of three reduced counts", ok: true, why: "Up to about 3 · 10⁹ is more than 2³¹ − 1: ModCounts.java prints −294967271." },
        { t: "The int sum of two reduced counts", ok: false, why: "At most 2 · 10⁹ + 12, which still fits below 2³¹ − 1 = 2 147 483 647." },
        { t: "An int loop counter p *= 10 while p ≤ n, for n = 2 · 10⁹", ok: true, why: "p wraps round past 2³¹ − 1; DigitOnes.java ends with ArithmeticException: / by zero." }
      ] },
    { type: "match", q: "Match each cue with the tool it calls for.",
      pairs: [
        ["dp[i] = cost(i) + min of dp over the last k states, n = k = 10⁵", "A monotonic deque of indices"],
        ["Each sorted booking needs the last earlier booking that ends by its start", "Binary search on the sorted ends"],
        ["Moves go both ways and every cost is non-negative", "Dijkstra"],
        ["dp[i] = min over j of dp[j] + (h[i] − h[j])²", "The convex hull trick"],
        ["An exchange argument proves the local choice safe", "A greedy rule"]
      ],
      why: "A sliding window makes the deque work; a monotone predicate makes binary search work; cycles call for a shortest path; a cost that couples i and j needs lines; a proof allows a greedy." },
    { type: "single", q: "Halt fees can be negative (rebates), and every hop goes forward by 1 to k stations. Why is Dijkstra wrong here while the DP is right?",
      options: [
        { t: "Dijkstra needs non-negative weights to settle a station for good; forward-only hops form a DAG, so index order is a valid DP order whatever the signs", ok: true, why: "RS24#w3 settles a station too early and reports −10 where −15 is possible; the DP never finalises a station before all its predecessors." },
        { t: "Dijkstra is too slow for 10⁵ stations", ok: false, why: "Speed is not the issue: O((V + E) log V) is fine; the answer is wrong." },
        { t: "The DP handles negative weights because it uses long", ok: false, why: "The type is unrelated; the order of evaluation is what makes the DP correct." },
        { t: "Dijkstra cannot be used on graphs with more than one edge per vertex", ok: false, why: "It works on any graph with non-negative weights." }
      ] }
  ],

  lab: {
    title: "Burst Balloons end to end, a planted fill-order bug, and the first-burst state on trial",
    problem: "P0312",
    files: ["labs/m23/BalloonStates.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0312">Burst Balloons</a> (LeetCode 312), the problem lesson 23.3 used to explain why "the last balloon to burst" is the right state, from the empty stub to a verified RESULT line and a passing stress test, with your own solution. Then plant a bug that every interval DP invites, filling the table row by row instead of by length, predict what it breaks, and let the harness and the stress test find it. Finally, run <code>BalloonStates.java</code>, which compares the last-burst table, a first-burst table and a brute force over every burst order on every row of up to 5 balloons, and counts the work of each on 9 balloons. Do this lab after lesson 23.3, or in the practice session after lesson 23.7.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0312.java</code> and <code>StressP0312.java</code> with the buttons on this page, and <code>BalloonStates.java</code> from the starter files below, into one empty folder. The harness downloads contain your saved draft of Burst Balloons if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m23/P0312/</code>, and <code>BalloonStates.java</code> is in <code>labs/m23/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub:</p><pre><code class="language-bash">java --source 21 P0312.java</code></pre><p>The stub returns 0, so 13 of the 15 tests fail, but 2 pass: a single balloon of 0 and a row of zeros, whose answer really is 0.</p>`,
      `<p>Before you write code, write the five parts of your design as a comment in <code>P0312.java</code>: the state in words (the coins from bursting everything strictly between l and r while l and r stand), the transition (k bursts last), the base case, the order (by the width r − l) and the answer. Then work out two answers by hand: <code>[2, 3]</code> gives 9 (burst the 2 first: 1 · 2 · 3 = 6, then 1 · 3 · 1 = 3) and <code>[3, 1, 5]</code> gives 35.</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of <code>P0312.java</code>, and the one in <code>StressP0312.java</code> (keep the <code>class Brute</code> that follows it there), with your solution. Keep <code>public int maxCoins(int[] nums)</code>. Run both commands and paste the RESULT line into the "Run it locally" box on the Burst Balloons page:</p><pre><code class="language-bash">java --source 21 P0312.java
java --source 21 StressP0312.java 312 400</code></pre>`,
      `<p>Plant the bug: replace your width loop with a plain row order, the outer loop over the left end l from 0 upwards and the inner loop over the right end r from l + 2 upwards, keeping the loop over k. In the reference shape that is:</p><pre><code>for (int l = 0; l &lt;= n + 1; l++) {
    for (int r = l + 2; r &lt;= n + 1; r++) {</code></pre><p>Before running, predict which visible tests still pass, and which cell the bug reads before it is ready. Run both commands again. The stress test stops at a two-balloon row; trace it by hand with the bug and without it. Then undo the change.</p>`,
      `<p>Investigation, prediction first. <code>BalloonStates.java</code> compares three methods on all 1 364 rows of 1 to 5 balloons with numbers 0 to 3: the last-burst table, a first-burst table that charges each balloon its original neighbours, and trying every burst order. Write down how often you expect the first-burst table to be wrong (rarely? often?), and the smallest row on which it fails. Then run it:</p><pre><code class="language-bash">java --source 21 BalloonStates.java</code></pre>`,
      `<p>Write an insight card for Burst Balloons: the trigger is "removing an item changes its neighbours' values, and the order of removals is free", the technique is an interval DP over open intervals with walls, choosing the last item removed between two that stand, the invariant is "every narrower interval is final when an interval is filled", and the trap is "choosing the first item removed, or forgetting the walls".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution and its stress test:</p>
${term(GOOD_RUN)}
<p>Step 5, the row order, applied to the reference solution (some passing tests are cut):</p>
${term(ORDER_RUN)}
<p>Step 6, the investigation:</p>
${term(STATES_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0312 s1vajd10 15/15 111111111111111 0ii7sdw</code>, and the stress test with <code>STRESS PASS P0312 400 seed 312</code>; pasting the RESULT line on the Burst Balloons page records the attempt as passed locally. With the row order, a solution shaped like the reference prints <code>RESULT P0312 s1vajd10 8/15 111001111100000 039w4b9</code>: the first three visible tests still pass, which is why visible tests alone cannot certify a DP, and the stress test stops at trial 46 with <code>nums = [8,2]</code>, brute force 24 against 18. Your hand trace: with walls, a = [1, 8, 2, 1]; the cell dp[0][3] tries k = 1, which needs dp[1][3] = 16 (the 2 between the 8 and the wall), but in row order row 1 has not been filled yet, so it reads 0 and k = 1 gives only 8; k = 2 gives 16 + 2 = 18. Filled by width, dp[1][3] is ready and k = 1 gives 8 + 16 = 24. In step 6 the last-burst table must be wrong on 0 rows and the first-burst table on 1 283 of the 1 364, starting with <code>[1, 0]</code>: bursting the 0 first and then the 1 earns 1, but the first-burst table charges each balloon its original neighbours and finds 0. On 9 balloons both tables take 165 steps and trying every order takes 986 409.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "Every test says threw NoSuchMethodException: No method maxCoins taking 1 arguments in class Solution, and the RESULT line reads 0/15", fix: "The harness calls the method by its exact name and parameter types. Keep class Solution and public int maxCoins(int[] nums), even if your practice version used another name." },
      { problem: "Tests 14 and 15 show TLE (stopped after 1500 ms), and the RESULT line reads 13/15 111111111111100 1gmpjlq", fix: "Your solution tries burst orders, or recurses on (l, r) without a table: exponential work on 300 balloons. Store dp[l][r] in an int[n + 2][n + 2] (or memoise the recursion) so every piece is solved once: O(n³), about 4.5 · 10⁶ steps." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>BalloonStates.java</code>: its three methods and the loop over every small row are a ready harness for the next interval state you are unsure about, and a state that the brute force cannot break on every small row is a state worth proving.</p>`,
    reflection: "The row-order bug passed the first three visible tests and the first-burst table is right on 81 of the 1 364 small rows. Which sentence of your written design rules out each of them, and what will you add to your own tests for every interval DP from now on?"
  },

  summary: `<p><b>Two-string DP (23.1).</b> dp[i][j] for the prefixes a[0..i) and b[0..j); three arrows: ↖ pairs the last letters, ↑ drops a's, ← drops b's; fill row by row. LCS: match ↖ + 1, else max(↑, ←), zeros at the edges. Edit distance: base row j and column i; match ↖, else 1 + min of the three (replace, delete, insert). Walk back from (n, m) to rebuild; two rows for the length only. O(n · m). Traps: first-chance matching, max + 1 on a match, one row without the diagonal.</p>
<p><b>Harder string DP (23.2).</b> Same table, new cells: counts (distinct subsequences: unused + used), true or false (interleaving; check n + m == |c|). Wildcard '*': left or up; regex "x*": two columns left or up with a letter match; set the base row. One string: pieces s[i..j], filled by length or with i running down. Substring or subsequence decides the tool.</p>
<p><b>Interval DP (23.3).</b> Pieces from short to long; split at the decision that leaves independent parts with a cost fixed by the ends: the last balloon (a[l]·a[k]·a[r], walls of 1), the last merge (a prefix-sum total), the first cut (the piece's length). Games: lead[i][j] = max(v[i] − lead[i + 1][j], v[j] − lead[i][j − 1]). O(n³) and O(n²). Traps: the first balloon, a running minimum at 0, row order.</p>
<p><b>Tree DP (23.4).</b> Both directions, an explicit-stack order, children first; one value per state the parent cares about: (take, skip); (has, covered, needs) with costs. Counting: states add, children multiply, everything in long modulo the prime. Rerooting: a second, top-down pass. O(n).</p>
<p><b>Bitmask DP (23.5).</b> A set of up to ~20 items as an int; dp[mask][last] merges every order that reaches the same situation: O(2ⁿ · n²). Masks in increasing order; full = (1 &lt;&lt; n) − 1; brackets around &amp;; mask over the small side.</p>
<p><b>Digit DP (23.6).</b> f(hi) − f(lo − 1); walk the bound's digits with tight, started and the extra state; a smaller digit frees the rest; memoise loose states. Modulo 10⁹ + 7: long products, three-term sums, floorMod differences, long loop counters.</p>
<p><b>Choosing and optimising (23.7).</b> DP needs an order without cycles; greedy needs a proof; cycles mean shortest paths; forward-only negative costs mean DP, not Dijkstra. A sliding-window min or max → monotonic deque, O(n); the last compatible sorted item → binary search, O(n log n); coupled costs → convex hull trick.</p>
<p><b>Phase 5 checkpoint.</b> 30 minutes: one DP designed from scratch, the five parts written before any code. 20 minutes: one unseen timed problem, the technique and its reason written first. Then a two-minute recorded explanation of the DP.</p>`,

  cheatsheet: `<p><b>Choosing the state</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>State</th><th>Transition</th><th>Order</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Two strings: common subsequence, fewest edits, match a pattern</td><td>dp[i][j] over prefixes</td><td>↖ on a match; else max or 1 + min of ↖ ↑ ←</td><td>rows, left to right</td><td>O(n · m)</td></tr>
<tr><td>Count the ways t appears in s</td><td>dp[i][j] = ways</td><td>unused + used (if equal)</td><td>rows</td><td>O(n · m), long or mod</td></tr>
<tr><td>Wildcard '*' / regex "x*"</td><td>dp[i][j] = matches</td><td>'*': left or up; "x*": j − 2 or up if s[i − 1] matches x</td><td>rows; set the base row</td><td>O(n · m)</td></tr>
<tr><td>Palindromes in pieces of one string</td><td>dp[i][j] over s[i..j]</td><td>ends pair, or one end goes</td><td>by length, or i down</td><td>O(n²)</td></tr>
<tr><td>Merge, burst, cut or triangulate a row</td><td>dp over pieces</td><td>best split k (last burst, last merge, first cut)</td><td>by length</td><td>O(n³)</td></tr>
<tr><td>Two players take from the ends</td><td>lead[i][j]</td><td>max(v[i] − lead[i + 1][j], v[j] − lead[i][j − 1])</td><td>by length</td><td>O(n²)</td></tr>
<tr><td>A tree, a rule between neighbours</td><td>one value per state of v</td><td>sums or min over children; products to count</td><td>reverse stack order</td><td>O(n)</td></tr>
<tr><td>Visit or cover every item, n ≤ 20</td><td>dp[mask][extra]</td><td>push to mask | 1 &lt;&lt; next</td><td>increasing mask</td><td>O(2ⁿ · n²)</td></tr>
<tr><td>Count integers in [lo, hi] by their digits</td><td>(pos, tight, started, extra)</td><td>try digits up to the bound's while tight</td><td>left to right, memo loose</td><td>O(len · extra · 10)</td></tr>
<tr><td>min or max over the last k states</td><td>dp[i]</td><td>front of a monotonic deque</td><td>i upwards</td><td>O(n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// LCS and its walk back
dp[i][j] = a.charAt(i - 1) == b.charAt(j - 1) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
while (i &gt; 0 &amp;&amp; j &gt; 0) { if (match) { sb.append(c); i--; j--; } else if (dp[i - 1][j] &gt;= dp[i][j - 1]) i--; else j--; }

// regex "x*"
dp[i][j] = dp[i][j - 2] || (one(s.charAt(i - 1), p.charAt(j - 2)) &amp;&amp; dp[i - 1][j]);

// burst balloons: walls a[0] = a[n + 1] = 1, k bursts last
for (int w = 2; w &lt;= n + 1; w++) for (int l = 0; l + w &lt;= n + 1; l++) { int r = l + w;
    for (int k = l + 1; k &lt; r; k++) dp[l][r] = Math.max(dp[l][r], dp[l][k] + a[l] * a[k] * a[r] + dp[k][r]); }

// game: the mover's best lead
lead[i][j] = Math.max(v[i] - lead[i + 1][j], v[j] - lead[i][j - 1]);

// tree: explicit stack, then children first
for (int idx = n - 1; idx &gt;= 0; idx--) { int v = order[idx], p = parent[v]; if (p &lt; 0) continue;
    take[p] += skip[v]; skip[p] += Math.max(take[v], skip[v]); }

// Held-Karp
if ((mask &amp; (1 &lt;&lt; next)) == 0) dp[mask | (1 &lt;&lt; next)][next] = Math.min(dp[mask | (1 &lt;&lt; next)][next], dp[mask][last] + cost[last][next]);

// monotonic deque (minimum)
while (dq.peekFirst() &lt; i - k) dq.pollFirst();
dp[i] = dp[dq.peekFirst()] + fees[i];
while (!dq.isEmpty() &amp;&amp; dp[dq.peekLast()] &gt;= dp[i]) dq.pollLast();
dq.addLast(i);</code></pre>
<p><b>Traps</b></p>
<ul>
<li>charAt(i − 1) for prefix length i; edit distance's base row is j, not 0; one row loses the diagonal.</li>
<li>Regex: zero copies (j − 2) and the base row; a greedy star is wrong; subsequence is not substring.</li>
<li>Interval: the last balloon, not the first; walls of 1; loop over the length; a running min starts at Long.MAX_VALUE.</li>
<li>Trees: both directions; no recursion on 10⁵; children first; reduce every product and the final sum.</li>
<li>Masks: (1 &lt;&lt; n) − 1; brackets around &amp;; skip unreached states; mask the small side.</li>
<li>Digits: shorter numbers, stop when tight dies, count n itself, leading zeros; floorMod for differences.</li>
<li>Deque: indices, not values; the front leaves only below i − k; binary search with ≤ for touching intervals; no Dijkstra on negative costs.</li>
</ul>
<p><b>Checkpoint</b></p>
<p>Part 1 (30 minutes): state in words, transition, base cases, order, answer, written before code. Part 2 (20 minutes): technique, cue and reason in two lines before code. Part 3: two minutes aloud, covering the five parts, the cost and a first test.</p>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapters 7, 10 and 14 (DP, subsets, trees)", url: "https://cses.fi/book/book.pdf" },
    { title: "AtCoder Educational DP Contest (tasks F, L, N, O, P, S, U, V, Z for this module)", url: "https://atcoder.jp/contests/dp" },
    { title: "Erickson, Algorithms (2019), chapter 3: Dynamic Programming", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/" },
    { title: "USACO Guide: Range DP", url: "https://usaco.guide/gold/dp-ranges" }
  ]
};
