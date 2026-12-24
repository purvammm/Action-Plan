// Module 17 · Backtracking and search: module-level content. The lessons live in m17-l1.js …
// m17-l4.js next to this file; the Phase 3 checkpoint (m17-cp) is defined in the outline and run by
// the Session screen. Lab outputs were recorded with Java 21.0.13 on the harness files the build
// writes to labs/m17/P0051/ (P0051.java and StressP0051.java) and on labs/m17/QueenNodes.java.
// The model answer of the checkpoint's hand trace is the output of
// practice/examples/m17-l4/CoachBalance.java (an extra file of lesson 17.4, checked by
// tools/run-examples.mjs), and a breadth-first search over coach layouts confirmed that 6 moves is
// the fewest. The page never names the techniques of the two timed checkpoint problems.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0051.java
DSA Mastery in Java · P0051 N-Queens · suite s1g9luoj
Java 21.0.13.1 · 9 tests

FAIL  #1   visible      2.6 ms  four queens: two boards
      input:    n = 4
      expected: [[".Q..","...Q","Q...","..Q."],["..Q.","Q...","...Q",".Q.."]]
      actual:   []
FAIL  #2   visible      0.1 ms  one queen
      input:    n = 1
      expected: [["Q"]]
      actual:   []
PASS  #3   visible      0.1 ms  two queens cannot be placed
PASS  #4   hidden       0.1 ms  three queens cannot be placed either
FAIL  #5   hidden       0.1 ms  five queens: ten boards
...
FAIL  #9   perf         0.1 ms  n = 9: 352 boards

7 of 9 tests did not pass.
Paste this line into the course page:
RESULT P0051 s1g9luoj 2/9 001100000 1vdvapf`;
const GOOD_RUN = `$ java --source 21 P0051.java
DSA Mastery in Java · P0051 N-Queens · suite s1g9luoj
Java 21.0.13.1 · 9 tests

PASS  #1   visible      2.9 ms  four queens: two boards
PASS  #2   visible      0.1 ms  one queen
PASS  #3   visible      0.1 ms  two queens cannot be placed
PASS  #4   hidden       0.1 ms  three queens cannot be placed either
PASS  #5   hidden       0.1 ms  five queens: ten boards
PASS  #6   hidden       0.1 ms  six queens: four boards
PASS  #7   hidden       0.2 ms  seven queens: 40 boards
PASS  #8   hidden       0.7 ms  eight queens: 92 boards
PASS  #9   perf         0.8 ms  n = 9: 352 boards

All tests passed.
Paste this line into the course page:
RESULT P0051 s1g9luoj 9/9 111111111 0una2e2

$ java --source 21 StressP0051.java 51 200
Stress test P0051 · seed 51 · 200 random inputs
No difference found in 200 random inputs.
STRESS PASS P0051 200 seed 51`;
const NODES_RUN = `$ java --source 21 QueenNodes.java
 n  solutions   every board   one per column   checked when placed
 4          2           341               65                    17
 5         10         3,906              326                    54
 6          4        55,987            1,957                   153
 7         40       960,800           13,700                   552
 8         92    19,173,961          109,601                 2,057
 9        352   435,848,050          986,410                 8,394`;
const PLANTED_RUN = `$ java --source 21 P0051.java
DSA Mastery in Java · P0051 N-Queens · suite s1g9luoj
Java 21.0.13.1 · 9 tests

FAIL  #1   visible      4.2 ms  four queens: two boards
      input:    n = 4
      expected: [[".Q..","...Q","Q...","..Q."],["..Q.","Q...","...Q",".Q.."]]
      actual:   []
PASS  #2   visible      0.2 ms  one queen
PASS  #3   visible      0.1 ms  two queens cannot be placed
PASS  #4   hidden       0.0 ms  three queens cannot be placed either
FAIL  #5   hidden       0.1 ms  five queens: ten boards
      input:    n = 5
      expected: [["Q....","..Q..","....Q",".Q...","...Q."],["Q....","...Q.",".Q...","....Q","..Q.."], …
      actual:   [["Q....","..Q..","....Q",".Q...","...Q."]]
...
6 of 9 tests did not pass.
Paste this line into the course page:
RESULT P0051 s1g9luoj 3/9 011100000 1x5ch86

$ java --source 21 StressP0051.java 51 200
Stress test P0051 · seed 51 · 200 random inputs

Mismatch on trial 121:
  input:        n = 4
  brute force:  [[".Q..","...Q","Q...","..Q."],["..Q.","Q...","...Q",".Q.."]]
  your answer:  []
Reproduce it with:  java --source 21 StressP0051.java 51 121
STRESS FAIL P0051 trial 121 seed 51`;

export default {
  id: "m17",

  intro: `<p>Backtracking is the systematic way to try every arrangement: subsets, orderings, placements, paths through a grid. It answers "list all" questions, it writes the brute-force oracles behind your stress tests, and once you notice which partial answers repeat, it becomes the first step towards dynamic programming. This module builds on module 4 (the call stack, trusting a call's contract, recursion trees and the first memo in lesson 4.3) and on module 14, because a backtracking search is a tree recursion over a tree of choices that is never stored. Lesson 17.1 writes the template, choose, explore, un-choose, and reads its cost off the decision tree by counting leaves. Lesson 17.2 removes duplicate answers with sorting and the skip rule, <code>i &gt; start</code> and not <code>i &gt; 0</code>, and adds targets and validity rules. Lesson 17.3 prunes: O(1) constraint marks for N-Queens and Sudoku, mark and restore for word search, bounds, order and symmetry for equal splits. Lesson 17.4 turns a search that counts into a memoised function of a small state, the bridge to dynamic programming in module 22.</p>
<p>Two practice sessions follow the lessons: after lesson 17.2, <a href="#/problem/P0039">Combination Sum</a> on the full time ladder; after lesson 17.4, <a href="#/problem/P0051">N-Queens</a> with pruning and <a href="#/problem/P0022">Generate Parentheses</a> as two shorter problems. The lab runs N-Queens end to end on your machine and then measures what pruning buys: the same solutions found with no pruning, with one queen per column, and with a check at every placement.</p>
<p><b>The Phase 3 checkpoint.</b> The module, and Phase 3, ends with the checkpoint, a session of about 60 minutes plus the review block and a two-minute recorded explanation. First come two unseen Rail Saathi problems on one 45-minute clock. They can draw on anything in Phase 3, modules 14 to 17, and like interview questions they do not say which technique they need, so read each statement and its constraints in full and write the technique, with the cue that chose it, in one line before you code. Then comes a 15-minute hand trace on paper, described below, of a recursion on a tree whose return value is not the answer it computes. Passing completes Phase 3.</p>
<p><b>The 15-minute hand trace, precisely.</b> Rail Saathi keeps spare coaches at its depots. The depots form a binary tree: each depot except the head depot is joined to its parent depot by one track. There are exactly as many spare coaches as depots, but they are parked unevenly, and every depot should end up with exactly one. One move takes one coach along one track. The method below returns the fewest moves; <code>TreeNode</code> is LeetCode's binary tree node, and <code>val</code> is the number of coaches parked at a depot.</p>
<pre><code>class CoachBalance {
    private int moves;

    int fewestMoves(TreeNode depot) {
        moves = 0;
        excess(depot);
        return moves;
    }

    private int excess(TreeNode depot) {
        if (depot == null) return 0;
        int left = excess(depot.left);
        int right = excess(depot.right);
        moves += Math.abs(left) + Math.abs(right);
        return depot.val + left + right - 1;
    }
}</code></pre>
<p>Trace <code>fewestMoves</code> on five depots, written in level order as <code>[0, 4, 0, null, null, 1, 0]</code>: the head depot A holds 0 coaches; its left child B holds 4 and its right child C holds 0; C's left child D holds 1 and its right child E holds 0. Without running anything, write:</p>
<ol>
<li>One row per depot, in the order in which the calls on depots return (calls on <code>null</code> return 0 and need no row): the depot, <code>left</code>, <code>right</code>, <code>moves</code> after the update, and the value returned; then the value that <code>fewestMoves</code> returns.</li>
<li>The contract of <code>excess</code> in one sentence: what it returns, in words, including what its sign means.</li>
<li>The return-value design in three or four sentences: why the parent needs exactly this number and not the moves made inside the subtree, why an empty subtree returns 0, and where the final answer is kept and what the head depot's own return value tells you.</li>
</ol>
<p>Check yourself before you look: five rows, in the order B, D, E, C, A; at least one negative return value; and an explanation that talks about the track between a depot and its parent. This part passes when the rows and the final answer are right and your explanation says what crosses that track. Open the model answer only after you have written your own.</p>
<details class="disclosure"><summary>Show the model answer</summary>
<table>
<thead><tr><th>Depot</th><th>left</th><th>right</th><th>moves</th><th>returns</th></tr></thead>
<tbody>
<tr><td>B (4)</td><td>0</td><td>0</td><td>0</td><td>3</td></tr>
<tr><td>D (1)</td><td>0</td><td>0</td><td>0</td><td>0</td></tr>
<tr><td>E (0)</td><td>0</td><td>0</td><td>0</td><td>−1</td></tr>
<tr><td>C (0)</td><td>0</td><td>−1</td><td>1</td><td>−2</td></tr>
<tr><td>A (0)</td><td>3</td><td>−2</td><td>6</td><td>0</td></tr>
</tbody>
</table>
<p>The rows are in the order the calls return; the number in brackets is the coaches parked at the depot, and <code>moves</code> is the field after the call's update.</p>
<p><code>fewestMoves</code> returns 6: three coaches go up from B to A, two go down from A to C, and one goes on from C to E.</p>
<p><b>Contract.</b> <code>excess(d)</code> returns the number of coaches parked in d's subtree minus the number of depots in it. A positive value is how many coaches must leave the subtree over the track to d's parent; a negative value is how many must come in over that track. By the time it returns, the call has added to <code>moves</code> the coaches that must cross every track inside the subtree.</p>
<p><b>Design.</b> The track to the parent is the only way into or out of d's subtree, and the subtree must end with exactly as many coaches as depots, so exactly |excess(d)| coaches cross that track, all in the same direction: no plan can use fewer, and moving them that way wastes no move. So the answer is the sum of |excess| over all the tracks, and the parent needs the signed number, not a count of moves: its own excess is its coaches plus its children's excesses minus the one coach it keeps, while a child's move count says nothing about the traffic on the parent's own track. That is why the moves accumulate in a field and the return value carries the one fact the parent needs. An empty subtree has no coaches and no depots, so it returns 0 and adds no moves. The head depot has no track above it; its excess, all the coaches minus all the depots, is 0 for a valid input, so a non-zero value would reveal a broken input.</p>
<p>The table is the output of running this method on the tree, and a breadth-first search over every way of moving the coaches confirms that 6 is the fewest. The same idea is LeetCode 979, Distribute Coins in Binary Tree, in the extra bank.</p>
</details>`,

  objectives: [
    "Write the backtracking template (choose, explore, un-choose) in Java 21 for combinations, subsets and permutations, and state its invariant: a call returns with the path and every mark as it found them.",
    "Derive the cost of a search by counting the nodes and leaves of its decision tree, such as about e·n! calls for orderings and C(n, k) leaves for combinations, plus the copy made for each answer.",
    "List each distinct answer exactly once from input with repeated values by sorting and skipping equal siblings, and show with a separating test why the rule is i > start and not i > 0.",
    "Prune a constraint search with O(1) marks (boolean arrays or bitmasks), bounds, a good choice order and symmetry breaking, restoring every mark on the way back.",
    "Spot repeated states in a counting search, choose a memo key that holds everything the future depends on, and give the cost as states × choices.",
    "Trace a tree recursion by hand and explain its return-value design, as the Phase 3 checkpoint asks."
  ],

  quiz: [
    { type: "single", q: "In the backtracking template, what must be true when a call returns?",
      options: [
        { t: "The path and every mark are exactly as they were when the call started", ok: true, why: "That is what lets the caller's next iteration extend the same path; it follows from every choice being undone after its recursive call." },
        { t: "The path holds a complete answer", ok: false, why: "Answers are recorded as copies at the leaves; after the call the path is back to its state on entry." },
        { t: "The result list has grown by exactly one answer", ok: false, why: "A call adds every answer in its subtree, which can be none or many." },
        { t: "Every entry of used is false", ok: false, why: "Only the entries the call itself set are cleared; the marks of the ancestors' choices are still set." }
      ] },
    { type: "short", q: "How many calls does the permutations search make for three distinct items, the first call included?",
      answers: ["16", "sixteen"], why: "1 call at depth 0, 3 at depth 1, 6 at depth 2 and 6 leaves at depth 3: 16, which is ⌊e · 3!⌋ (lesson 17.1)." },
    { type: "single", q: "A method must return every subset of n distinct items, n ≤ 20. What does it cost, at best?",
      options: [
        { t: "O(n · 2ⁿ), because the output alone holds n · 2ⁿ⁻¹ values", ok: true, why: "No method can write the answers faster than their total size, and the backtracking search matches it." },
        { t: "O(2ⁿ), because there are 2ⁿ subsets", ok: false, why: "Each subset must also be copied into the result, k values for a subset of size k." },
        { t: "O(n²), with two nested loops", ok: false, why: "The number of answers is exponential, so no polynomial method can list them." },
        { t: "O(n!), because the items can be ordered in n! ways", ok: false, why: "Subsets ignore order; n! counts orderings." }
      ] },
    { type: "multi", q: "Which of these tasks call for a backtracking search?",
      options: [
        { t: "Return every combination of 4 numbers from 1 to 15 that add up to 30", ok: true, why: "A list of combinations with a target: combinations with a sum constraint and pruning." },
        { t: "Return all distinct orderings of the letters of an 8-letter string with repeated letters", ok: true, why: "A list of orderings with repeats: the used[] tree with the skip rule." },
        { t: "Return every way to place 6 non-attacking queens on a 6 × 6 board", ok: true, why: "A list of placements under constraints: constraint search with O(1) marks." },
        { t: "Count the ways to climb 10⁵ stairs with steps of 1 or 2, modulo 10⁹ + 7", ok: false, why: "A single number with a state that repeats: dynamic programming, O(n)." },
        { t: "Return the length of the longest increasing subsequence of 10⁵ numbers", ok: false, why: "One number from a large input: exponential search is hopeless; use the O(n log n) LIS method." }
      ] },
    { type: "single", q: "The subsets search runs on the sorted input [1, 2, 2] with the skip rule written as i > 0 && a[i] == a[i − 1]. Which subsets go missing?",
      options: [
        { t: "[1, 2, 2] and [2, 2]", ok: true, why: "Both are built by a call whose first iteration, i == start, takes a value equal to its parent's choice; i > 0 skips that iteration." },
        { t: "[2] and [1, 2]", ok: false, why: "Those are still built once each, at the first index of 2; the rule removes only their duplicates." },
        { t: "None: i > 0 and i > start behave the same", ok: false, why: "They differ exactly at i == start > 0, the separating case." },
        { t: "Every subset that contains a 2", ok: false, why: "[2] and [1, 2] survive; only the answers that use both copies are lost." }
      ] },
    { type: "match", q: "Match each problem with the choice rule of its search.",
      pairs: [
        ["Combinations of k items from n", "Loop from start, recurse with i + 1"],
        ["Combination Sum, items reusable", "Loop from start, recurse with i"],
        ["Permutations of distinct values", "Any i whose used[i] is false"],
        ["Permutations with repeated values", "Also skip a[i] == a[i − 1] while used[i − 1] is false"],
        ["Well-formed brackets", "\"(\" while open < n, \")\" while close < open"]
      ],
      why: "Sets use a start index so that each set has one route; reuse keeps i available; orderings let any unused item come next, and repeated values must enter in index order; brackets encode validity in two counters." },
    { type: "order", q: "Put the steps of one loop iteration of a backtracking call in the order they run.",
      items: [
        "Skip the choice if a rule or the skip rule forbids it",
        "Apply the choice to the path and to every mark",
        "Recurse to explore everything below the choice",
        "Undo the choice: remove it from the path and clear its marks"
      ],
      why: "Testing first prunes the subtree before anything changes; the undo comes after the recursive call so that the next iteration starts from the same state." },
    { type: "single", q: "N-Queens on a 4 × 4 board with boolean arrays: which slot of the anti-diagonal array does a queen at row 2, column 0 mark?",
      options: [
        { t: "5, from r − c + n − 1 = 2 − 0 + 3", ok: true, why: "The shift by n − 1 maps r − c, from −3 to 3, onto the slots 0 to 6." },
        { t: "2, from r + c", ok: false, why: "r + c indexes the other diagonal family." },
        { t: "2, from r − c", ok: false, why: "Without the shift, r − c is negative for squares right of the main diagonal and cannot index an array." },
        { t: "0, its column", ok: false, why: "The column has its own array, cols." }
      ] },
    { type: "multi", q: "Which changes to an equal-split search (k groups with equal sums) keep it correct?",
      options: [
        { t: "Place the items in decreasing order", ok: true, why: "The order of placement does not change which splits exist, and large items fail early." },
        { t: "Return false at once when the total is not divisible by k", ok: true, why: "No equal split can exist then: a bound that prunes the whole tree." },
        { t: "Skip a group whose load equals the load of the group before it", ok: true, why: "Groups with equal loads are interchangeable, so the skipped branch repeats one already tried." },
        { t: "Skip every group whose load is 0", ok: false, why: "At the start every load is 0, so nothing could ever be placed; only the empty groups after the first one may be skipped." },
        { t: "Stop as soon as one group reaches the target", ok: false, why: "The other groups must still be filled exactly; stopping there reports splits that do not exist." }
      ] },
    { type: "single", q: "Word search marks a cell while the current path uses it. What goes wrong if the search does not restore the cell when it backs out?",
      options: [
        { t: "Later paths that need the cell fail, so the search can return false for a word that is on the board", ok: true, why: "Unlike flood fill, a cell can belong to many paths; [[a, a], [b, c]] with aab returns false without the restore (P0079#w1)." },
        { t: "Nothing: a cell that failed once can never help again", ok: false, why: "It failed for one path; another path that reaches it in a different order may need it." },
        { t: "The search loops for ever", ok: false, why: "Marks only shrink the moves available, so the search still ends; it ends with the wrong answer." }
      ] },
    { type: "short", q: "A memoised search count(i, left) has i from 0 to 20 and left from 0 to 1000. At most how many different states can its memo hold?",
      answers: ["21021", "21 021", "21,021"], why: "21 values of i times 1001 values of left: 21 021 states, each computed once." },
    { type: "single", q: "Counting the trips along a line with at most k tickets, a colleague memoises count(station, ticketsLeft) in a table indexed by the station alone. What happens?",
      options: [
        { t: "Some counts come out wrong: an answer computed for one number of tickets left is handed to a call with a different number", ok: true, why: "The key misses a field the answer depends on; the worked example of lesson 17.4 returns 1 instead of 3." },
        { t: "It is correct but slower", ok: false, why: "It is faster and wrong: calls that should be recomputed read another state's answer." },
        { t: "It throws ArrayIndexOutOfBoundsException", ok: false, why: "The station index is in range; the failure is silent, which makes it dangerous." }
      ] },
    { type: "single", q: "n = 40 items with values up to 10⁹: count the subsets whose sum equals a target. Which approach fits?",
      options: [
        { t: "Meet in the middle: list the 2²⁰ subset sums of each half, sort one list, and match the other by binary search, O(2^(n/2) · n)", ok: true, why: "About 2 · 10⁶ sums and 10⁶ searches instead of 2⁴⁰ ≈ 1.1 · 10¹² subsets." },
        { t: "Memoise on (index, sum)", ok: false, why: "Sums up to 4 · 10¹⁰ give far too many states to store." },
        { t: "Plain backtracking with pruning", ok: false, why: "With arbitrary values nothing prunes reliably, and 2⁴⁰ leaves are too many." },
        { t: "Sort and use two pointers on the whole array", ok: false, why: "Two pointers find pairs, not subsets of any size." }
      ] },
    { type: "single", q: "A memo is written as memo.computeIfAbsent(key, k -> f(...)) on a HashMap, where f recurses through the same map. What happens on JDK 21?",
      options: [
        { t: "It throws ConcurrentModificationException, because the recursive calls insert into the map during computeIfAbsent", ok: true, why: "HashMap detects the change and throws, as ComputeIfAbsent.java in lesson 17.4 shows; use get, compute, then put." },
        { t: "It works and is the idiomatic way to memoise in Java", ok: false, why: "It is fine for a non-recursive function, but here the mapping function changes the map." },
        { t: "It returns stale values silently", ok: false, why: "The JDK fails fast here instead of returning a value." }
      ] }
  ],

  lab: {
    title: "N-Queens end to end, then measure what pruning buys",
    problem: "P0051",
    files: ["labs/m17/QueenNodes.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0051">N-Queens</a> (LeetCode 51, from the second practice session) from the empty stub to a verified RESULT line and a passing stress test. Then measure what pruning buys: <code>QueenNodes.java</code> runs three searches that find the same solutions, from no pruning to a check at every placement, and counts their calls; you predict the counts before you run it. Finally, plant the commonest backtracking bug, a missing un-choose, and watch the harness and the stress test catch it. Do this lab after the second practice session, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0051.java</code> and <code>StressP0051.java</code> with the buttons on this page, and <code>QueenNodes.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of P0051 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m17/P0051/</code>, and <code>QueenNodes.java</code> is in <code>labs/m17/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P0051.java</code></pre><p>Seven of the nine tests fail, but two pass: the stub returns an empty list, and n = 2 and n = 3 have no solution. A test that the empty stub passes cannot tell a right solution from a wrong one.</p>`,
      `<p>Before running your code, write down the expected answers of the three visible tests: n = 4 gives two boards, <code>.Q.. / ...Q / Q... / ..Q.</code> and its mirror image <code>..Q. / Q... / ...Q / .Q..</code>; n = 1 gives the single board <code>Q</code>; n = 2 gives no board at all.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from the practice session (keep the class name and <code>public List&lt;List&lt;String&gt;&gt; solveNQueens(int n)</code>). Run both commands, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the P0051 page:</p><pre><code class="language-bash">java --source 21 P0051.java
java --source 21 StressP0051.java 51 200</code></pre>`,
      `<p>Investigation, prediction first. <code>QueenNodes.java</code> counts the calls of three searches for n = 4 to 9. <i>Every board</i> gives every row any column and checks only full boards; <i>one per column</i> gives the rows different columns (a permutation) and checks the diagonals on full boards; <i>checked when placed</i> tests the column and both diagonals as each queen is placed, like your solution. Before running it, write down your estimate for n = 8 in each column, using the leaf counting of lesson 17.1 for the first two. Then run it; n = 9 for every board takes a few seconds:</p><pre><code class="language-bash">java --source 21 QueenNodes.java</code></pre>`,
      `<p>Explain the three numbers for n = 8 in one line each: why every board makes 1 + 8 + 8² + … + 8⁸ calls, why one per column makes ⌊e · 8!⌋, and why checked when placed needs only 2 057. Then compute the ratio between the first and the last column for n = 9.</p>`,
      `<p>Plant the commonest backtracking bug: in your solution, delete the line that clears the three marks after the recursive call, the un-choose. Run both commands again, and work out by hand why n = 4 now finds no board while n = 5 finds exactly one. Undo the change afterwards.</p><pre><code class="language-bash">java --source 21 P0051.java
java --source 21 StressP0051.java 51 200</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the investigation:</p>
${term(NODES_RUN)}
<p>Step 7, without the un-choose line, with a solution like the course's (rows in order, columns tried from 0 upwards; long lines and the middle tests are cut):</p>
${term(PLANTED_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0051 s1g9luoj 9/9 111111111 0una2e2</code>, and the stress test with <code>STRESS PASS P0051 200 seed 51</code>; pasting the RESULT line on the P0051 page records the attempt as passed locally. <code>QueenNodes</code> must print, for n = 8, 92 solutions with 19 173 961, 109 601 and 2 057 calls. In step 6: every board makes one call for each way of filling rows 0 to k − 1, 8<sup>k</sup> of them for each k from 0 to 8; one per column has 8!/(8 − k)! calls at depth k, ⌊e · 8!⌋ = 109 601 in all; checked when placed makes a call only for placements whose queens are pairwise safe, and most branches die within two or three rows. For n = 9 the ratio is 435 848 050 / 8 394, about 52 000. In step 7: for n = 4 the first branch, a queen in the corner, is a dead end whose marks stay behind and block both solutions; for n = 5 the first solution, columns 0, 2, 4, 1, 3, is reached without any dead end, and afterwards all five columns stay marked, so nothing else can be placed.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "error: compilation failed (after a line such as P0051.java:603: error: ';' expected), or every test says threw NoSuchMethodException: No method solveNQueens taking 1 arguments in class Solution", fix: "The line number counts from the top of the whole file, and class Solution starts near line 591, so scroll down to your code. For NoSuchMethodException, keep class Solution and the exact signature public List<List<String>> solveNQueens(int n); the harness already imports java.util.*." },
      { problem: "Test #9 reports TLE (stopped after 1000 ms) and the RESULT line reads 8/9 111111110 0ux9o31.", fix: "Your solution builds complete boards and checks them at the end, generate and test: 387 420 489 boards for n = 9. Test the column and both diagonals as each queen is placed, with three boolean arrays, so attacked squares are cut off at once." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>QueenNodes.java</code>: replacing one of its searches gives you a ready way to measure a pruning idea by its calls before you time it.</p>`,
    reflection: "QueenNodes counts calls, not milliseconds. Why is the number of calls a better first measure of a pruning idea than a timing, and when would you still need the timing?"
  },

  summary: `<p><b>The template (17.1).</b> A call is a node of the decision tree: if the path is complete, record a copy and return; otherwise, for each allowed choice, choose, explore, un-choose. Invariant: a call returns with the path and every mark as it found them. Combinations: loop from <code>start</code>, recurse with <code>i + 1</code>, C(n, k) leaves. Permutations: <code>used[]</code>, any unused item next, n! leaves and ⌊e·n!⌋ calls. Subsets: 2ⁿ. Cost = nodes × work per node + leaves × copy: O(n·n!), O(n·2ⁿ), O(k·C(n, k)).</p>
<p><b>Duplicates and constraints (17.2).</b> Sort, then skip an equal sibling: <code>i &gt; start &amp;&amp; a[i] == a[i - 1]</code>; the separating test [2, 2] fails <code>i &gt; 0</code>. Orderings: skip <code>a[i] == a[i - 1] &amp;&amp; !used[i - 1]</code>. Targets: pass <code>remaining</code>, break on <code>a[i] &gt; remaining</code> (sorted only), recurse with <code>i</code> to reuse or <code>i + 1</code> to use once. Test validity rules when choosing: brackets with <code>open &lt; n</code> and <code>close &lt; open</code>, address parts of 1 to 3 digits up to 255.</p>
<p><b>Pruning and constraint search (17.3).</b> Prune by feasibility, bounds and symmetry, as early as possible. N-Queens marks <code>cols[c]</code>, <code>diag[r + c]</code>, <code>anti[r - c + n - 1]</code>, or bitmasks passed by value; Sudoku keeps row, column and box marks. Word search marks a cell, explores, and restores it, unlike flood fill. Equal splits: divisible total, loads at most total / k, largest first, skip equal loads. Choose the most constrained item first; return at the first answer when one is enough.</p>
<p><b>From search to memoisation (17.4).</b> When the question is a number or a yes/no and a call depends only on a small state that repeats, memoise: key = everything the future reads, "not computed" = −1, cost = states × choices. Never memoise a list of answers or a path-dependent call; avoid a recursive <code>computeIfAbsent</code>. Bottom-up DP fills the same table in dependency order (M22); n ≈ 40 with large values calls for meet in the middle.</p>
<p><b>Phase 3 checkpoint.</b> Two unseen problems from modules 14 to 17 on one 45-minute clock, then the 15-minute hand trace from the introduction and a two-minute recorded explanation. Write the technique and its cue before you code.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>List every subset, or every set of k items</td><td>Start-index tree, recurse with i + 1</td><td>Path increasing, all before start</td><td>O(n·2ⁿ), O(k·C(n, k))</td></tr>
<tr><td>List every ordering</td><td>used[] tree, any unused item next</td><td>used marks exactly the path</td><td>O(n·n!), ⌊e·n!⌋ calls</td></tr>
<tr><td>"All distinct" and the input repeats values</td><td>Sort; skip i &gt; start &amp;&amp; a[i] == a[i − 1] (orderings: &amp;&amp; !used[i − 1])</td><td>Each distinct value once among siblings</td><td>At most the above</td></tr>
<tr><td>Combinations that hit a target</td><td>remaining; break if a[i] &gt; remaining (sorted); i to reuse, i + 1 once</td><td>remaining ≥ 0</td><td>Proportional to valid prefixes</td></tr>
<tr><td>Every valid string, bracket sequence or address</td><td>Test the rule at each choice</td><td>Every prefix valid</td><td>Proportional to valid prefixes</td></tr>
<tr><td>Place items with no conflicts (queens, digits)</td><td>O(1) marks: boolean arrays or bitmasks</td><td>Marks = the placed items</td><td>Exponential, pruned</td></tr>
<tr><td>A path in a grid, each cell at most once</td><td>Mark, try four neighbours, restore</td><td>Marked cells = the current path</td><td>≤ m·n·4·3<sup>L−1</sup></td></tr>
<tr><td>Split into k groups with equal sums</td><td>Largest first, load ≤ total / k, skip equal loads</td><td>Loads = the placed items</td><td>≤ kⁿ, pruned</td></tr>
<tr><td>How many, fewest, possible; small repeated state</td><td>Memoised search on the state</td><td>memo[s] is unset or f(s)</td><td>States × choices</td></tr>
<tr><td>About 40 items, subset sums with large values</td><td>Meet in the middle</td><td>Each half listed and sorted</td><td>O(2<sup>n/2</sup>·n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// choose, explore, un-choose (k of n)
void choose(int start, List&lt;Integer&gt; path) {
    if (path.size() == k) { out.add(new ArrayList&lt;&gt;(path)); return; }
    for (int i = start; i &lt; n; i++) {
        path.add(a[i]); choose(i + 1, path); path.remove(path.size() - 1);
    }
}
// orderings: if (used[i]) continue; used[i] = true; path.add(a[i]); arrange(path); path.remove(path.size() - 1); used[i] = false;
// distinct (sorted): if (i &gt; start &amp;&amp; a[i] == a[i - 1]) continue;
// distinct orderings: if (i &gt; 0 &amp;&amp; a[i] == a[i - 1] &amp;&amp; !used[i - 1]) continue;
// N-Queens: if (cols[c] || diag[r + c] || anti[r - c + n - 1]) continue;
// grid: char saved = g[r][c]; g[r][c] = '#'; boolean f = /* four neighbours */; g[r][c] = saved;
// memo: if (memo[s] != -1) return memo[s]; long ways = /* sum over choices */; return memo[s] = ways;</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Record <code>new ArrayList&lt;&gt;(path)</code>, never <code>path</code>; undo every change, path and marks; un-choose with <code>path.remove(path.size() - 1)</code>, never <code>remove(value)</code> on a <code>List&lt;Integer&gt;</code>.</li>
<li>Skip rule: <code>i &gt; start</code>, not <code>i &gt; 0</code>; sort first; <code>break</code> on an overshoot only when sorted.</li>
<li>Grid search: bounds before reading a cell; restore the cell; both diagonal families with the <code>n - 1</code> shift.</li>
<li>Memo: the key holds the whole state; −1, not 0, means "not computed"; offset negative sums; no recursive <code>computeIfAbsent</code>.</li>
</ul>
<p><b>Checkpoint hand trace (15 minutes)</b></p>
<p>One row per call in the order the calls return: the children's results, the field after the update, the value returned. Then the contract in one sentence, including the sign, and why the parent needs exactly that value.</p>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 5 (complete search, backtracking, pruning, meet in the middle)", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Complete Search with Recursion", url: "https://usaco.guide/bronze/complete-rec" },
    { title: "USACO Guide: Meet In The Middle", url: "https://usaco.guide/gold/meet-in-the-middle" },
    { title: "Knuth, Dancing Links (exact cover search with O(1) undo)", url: "https://arxiv.org/abs/cs/0011047" }
  ]
};
