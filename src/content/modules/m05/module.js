// Module 5 · Arrays in place, hashing and prefix sums: module-level content. The lessons live in
// m05-l1.js … m05-l5.js next to this file (m05-l4 is the course's reference lesson); the practice
// sessions m05-p1 to m05-p3 (P0128, RS03, RS04) are defined in the outline. The lab outputs were
// recorded with Java 21.0.13 on the harness files the build writes to labs/m05/RS04/ (RS04.java
// and StressRS04.java), with the reference solution and its verified wrong versions w3 and w2
// pasted in as the learner's class.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 RS04.java
DSA Mastery in Java · RS04 Return Journeys · suite s1563tc7
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      1.3 ms  example 1: two trips each way
      input:    journeys = [["PUN","SUR"],["SUR","PUN"],["PUN","SUR"],["SUR","PUN"]]
      expected: 4
      actual:   0
...
FAIL  #15  perf         0.1 ms  50 000 outward trips, then 50 000 returns

10 of 15 tests did not pass.
Paste this line into the course page:
RESULT RS04 s1563tc7 5/15 001010110010000 1hnldjl`;
const GOOD_RUN = `$ java --source 21 RS04.java
DSA Mastery in Java · RS04 Return Journeys · suite s1563tc7
Java 21.0.13.1 · 15 tests

PASS  #1   visible      4.0 ms  example 1: two trips each way
PASS  #2   visible      0.3 ms  example 2: loops pair with each other
PASS  #3   visible      0.2 ms  example 3: the same direction twice
PASS  #4   visible      0.1 ms  the return booked before the outward trip
PASS  #5   hidden       0.1 ms  one loop booking does not pair with itself
PASS  #6   hidden       0.1 ms  two loops at the same station
PASS  #7   hidden       0.1 ms  a triangle is not a return
PASS  #8   hidden       0.1 ms  codes that join into the same text
PASS  #9   hidden       0.1 ms  three trips one way, two the other
PASS  #10  hidden       0.1 ms  loops at two stations
PASS  #11  hidden       0.1 ms  one booking
PASS  #12  hidden       0.3 ms  a mixed day of ten bookings
PASS  #13  perf        45.6 ms  10^5 bookings between 300 random stations
PASS  #14  perf        14.4 ms  10^5 loop bookings at one station (4 999 950 000 pairs)
PASS  #15  perf         9.7 ms  50 000 outward trips, then 50 000 returns

All tests passed.
Paste this line into the course page:
RESULT RS04 s1563tc7 15/15 111111111111111 1c558ph

$ java --source 21 StressRS04.java 7 400
Stress test RS04 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS RS04 400 seed 7`;
const INT_RUN = `$ java --source 21 RS04.java
...
PASS  #12  hidden       0.3 ms  a mixed day of ten bookings
PASS  #13  perf        33.4 ms  10^5 bookings between 300 random stations
FAIL  #14  perf         9.2 ms  10^5 loop bookings at one station (4 999 950 000 pairs)
FAIL  #15  perf        10.1 ms  50 000 outward trips, then 50 000 returns

2 of 15 tests did not pass.
Paste this line into the course page:
RESULT RS04 s1563tc7 13/15 111111111111100 1dj6eob

$ java --source 21 StressRS04.java 7 400
Stress test RS04 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS RS04 400 seed 7`;
const KEY_RUN = `$ java --source 21 StressRS04.java 7 400
Stress test RS04 · seed 7 · 400 random inputs

Mismatch on trial 9:
  input:        journeys = [["BA","B"],["BA","AB"],["AB","B"]]
  brute force:  0
  your answer:  1
Reproduce it with:  java --source 21 StressRS04.java 7 9
STRESS FAIL RS04 trial 9 seed 7

$ java --source 21 RS04.java
...
FAIL  #8   hidden       0.0 ms  codes that join into the same text
      input:    journeys = [["A","BC"],["C","AB"]]
      expected: 0
      actual:   1
...
FAIL  #13  perf        66.7 ms  10^5 bookings between 300 random stations
...
2 of 15 tests did not pass.
Paste this line into the course page:
RESULT RS04 s1563tc7 13/15 111111101111011 141uw5f`;

export default {
  id: "m05",

  intro: `<p>Arrays and hash maps are the most common interview material, and this module makes them precise. You learn to change an array in place without losing a value (lesson 5.1), how a hash map works inside and what makes a key safe (5.2), the one-pass hash-map patterns (5.3), prefix sums and difference arrays for range questions (5.4), and the index arithmetic of matrices (5.5). It builds on what M2 taught about arrays in memory and the cost of collections, on M3's amortised analysis, and on the tracing habits of M1.</p>
<p>Two habits run through all of it, because they decide most of the bugs: get <b>index ownership</b> right (for every index, the one statement that moves it, and which writes survive), and always <b>say what the map holds</b> before each lookup. Three practice sessions follow the lessons, each one problem on the full time ladder: <a href="#/problem/P0128">Longest Consecutive Sequence</a> after the hash-map patterns, and two Rail Saathi originals, <a href="#/problem/RS03">Free Seats in a Block</a> (a grid of seats) and <a href="#/problem/RS04">Return Journeys</a> (matching trips, where the type of the answer matters). The lab then runs Return Journeys on your own machine and plants the two bugs this module warns about most.</p>`,

  objectives: [
    "Write an in-place compaction, a merge from the back, a rotation by three reversals and a cyclic placement, and say which statement owns each index and why no unread value is overwritten.",
    "Build a chained hash map with put, get and resize, and explain how java.util.HashMap picks a bucket, when it resizes (more than 0.75 full) and when a bucket becomes a tree (a 9th node with at least 64 buckets).",
    "Write hashCode and equals that keep the contract, or use a record, and recognise the bugs caused by array keys, keys changed after insertion and == on boxed values.",
    "Solve pair, frequency, grouping and seen-before problems in one pass, state what the map holds before each lookup, and choose between a set, a map of counts and a counting array.",
    "Answer range sums, exact-k subarray counts and range updates with prefix sums and difference arrays, in one and two dimensions.",
    "Walk and transform a matrix with index arithmetic: flat ids, neighbours, diagonals, spiral bounds, rotation in place and marking in place.",
    "Run a problem's harness and stress test on your machine, and use them to expose an overflow and an inexact key."
  ],

  quiz: [
    { type: "single", q: "An in-place compaction keeps the valid fares. After the loop, fares = [450, 300, 820, 120, -1, 820, 120] and the method returns 4. What may the caller rely on?",
      options: [
        { t: "fares[0..4) = [450, 300, 820, 120]; the slots from index 4 on are leftovers", ok: true, why: "Only the output region is defined. The tail still holds old values (here −1, 820 and 120), which is why such methods return the new length." },
        { t: "Every slot from index 4 on holds −1", ok: false, why: "Nothing writes the tail: it keeps whatever was there. Only a problem that demands a specific tail needs an extra step." },
        { t: "The array now has length 4", ok: false, why: "A Java array never changes its length; the method can only report how much of it is meaningful." }
      ] },
    { type: "order", q: "Put the steps of rotating an array of n elements right by k, in O(1) extra space, in order.",
      items: ["Reduce k with k %= n", "Reverse the whole array", "Reverse the first k elements", "Reverse the remaining n − k elements"],
      why: "Reducing first keeps the reversal bounds in range when k ≥ n. Reversing everything brings the last k elements to the front in reverse order; the two partial reversals put each block back in order." },
    { type: "short", q: "What is the smallest missing positive integer of [3, 4, -1, 1]?",
      answers: ["2"],
      why: "Cyclic placement turns the array into [1, −1, 3, 4]; index 1 should hold 2 but does not, so 2 is missing, and 1 is present." },
    { type: "single", q: "A new HashMap<>() receives its 13th distinct key. What happens inside it?",
      options: [
        { t: "The table doubles from 16 to 32 buckets, because size 13 is more than the threshold 12", ok: true, why: "The default table has 16 buckets and threshold (int) (16 × 0.75f) = 12; ++size > threshold triggers resize()." },
        { t: "The longest chain is turned into a red-black tree", ok: false, why: "Treeifying depends on a chain's length (and a table of at least 64 buckets), not on the total size." },
        { t: "Nothing, until the map holds 16 keys", ok: false, why: "The map resizes at three-quarters full, not when it is full." }
      ] },
    { type: "multi", q: "For classes that keep the hashCode and equals contract, which statements always hold?",
      options: [
        { t: "If a.equals(b), then a.hashCode() == b.hashCode()", ok: true, why: "This is the rule a hash table depends on: equal keys must select the same bucket." },
        { t: "If a.hashCode() == b.hashCode(), then a.equals(b)", ok: false, why: "Different objects may share a hash code; that is a collision, allowed but slower. \"Aa\" and \"BB\" both hash to 2112." },
        { t: "a.equals(null) returns false", ok: true, why: "The contract requires it for any non-null a." },
        { t: "hashCode returns the same value in every run of the program", ok: false, why: "It must stay the same within one run while the fields used by equals do not change; across runs it may differ, as Object's identity hash codes do." }
      ] },
    { type: "match", q: "Match each HashMap key with what happens when you use it.",
      pairs: [
        ["A record SeatKey(int coach, int number)", "Works: equals and hashCode come from the components"],
        ["An int[] holding two coordinates", "Never found again by an equal array: arrays compare by identity"],
        ["A class that overrides equals but not hashCode", "Equal keys usually land in different buckets"],
        ["A key whose fields change after it is stored", "Stranded in the bucket of its old hash"]
      ],
      why: "A HashMap finds a key by its hash code first and confirms with equals, so both must agree and must not change while the key is stored. Records and Strings get this right; arrays and half-written key classes do not." },
    { type: "single", q: "When does java.util.HashMap turn a bucket into a red-black tree?",
      options: [
        { t: "When a put adds a node to a chain that already has 8 nodes, and the table has at least 64 buckets", ok: true, why: "TREEIFY_THRESHOLD = 8 and MIN_TREEIFY_CAPACITY = 64 in the JDK 21 source; with fewer buckets treeifyBin resizes instead." },
        { t: "As soon as any chain has 8 nodes, whatever the table size", ok: false, why: "With fewer than 64 buckets the map doubles its table instead, because a bigger table usually splits the chain." },
        { t: "When the load factor passes 0.75", ok: false, why: "That is the resize rule. Trees are about long chains, which a good hash code almost never produces." }
      ] },
    { type: "single", q: "You count pairs i < j with nums[i] + nums[j] == target. Which loop body is correct for every input?",
      options: [
        { t: "pairs += count.getOrDefault(target - x, 0); count.merge(x, 1, Integer::sum);", ok: true, why: "Each element is matched only against earlier ones, with their multiplicities: [3, 3, 3] with target 6 gives 3." },
        { t: "count.merge(x, 1, Integer::sum); pairs += count.getOrDefault(target - x, 0);", ok: false, why: "Inserting first lets x find itself: [3, 3, 3] gives 6 instead of 3." },
        { t: "if (seen.contains(target - x)) pairs++; seen.add(x);", ok: false, why: "A set forgets multiplicities and adds at most 1 per element: [3, 3, 3] gives 2." }
      ] },
    { type: "short", q: "What does seen.add(x) return when x is already in the HashSet seen?",
      answers: ["false"],
      why: "add returns false when the set already contains the element, so one call is both the \"seen before?\" query and the insert." },
    { type: "multi", q: "Which statements about one-pass Two Sum with a hash map are true?",
      options: [
        { t: "A pair (i, j) with i < j is found when the scan reaches j", ok: true, why: "At step j the map holds nums[0..j), which includes nums[i]." },
        { t: "Looking up before inserting stops an element pairing with itself", ok: true, why: "nums[j] is not in the map yet when its own partner is looked up." },
        { t: "It needs the array to be sorted", ok: false, why: "The map answers \"is this value present?\" in any order; sorting is what two pointers need." },
        { t: "It uses O(1) extra space", ok: false, why: "The map can hold up to n entries: O(n) space, traded for O(n) time." }
      ] },
    { type: "single", q: "prefix has n + 1 entries with prefix[0] = 0 and prefix[i + 1] = prefix[i] + nums[i]. Which expression is the sum of nums[2..5], both ends included?",
      options: [
        { t: "prefix[6] − prefix[2]", ok: true, why: "prefix[6] covers nums[0..5] and prefix[2] covers nums[0..1]; the difference is nums[2..5]." },
        { t: "prefix[5] − prefix[2]", ok: false, why: "That is nums[2..4]: it drops nums[5]." },
        { t: "prefix[6] − prefix[1]", ok: false, why: "That adds nums[1] by mistake." }
      ] },
    { type: "match", q: "Match each task with the tool from lesson 5.4.",
      pairs: [
        ["Count subarrays with sum exactly k, negative values allowed", "Prefix sums with a map from sum to count"],
        ["Add 7 to 10⁵ ranges, then print the final array once", "A difference array"],
        ["Free seats in any rectangle of a fixed grid, 10⁵ queries", "2-D prefix sums"],
        ["The product of all other elements, without division", "Prefix and suffix products"]
      ],
      why: "Exact-k counts need one map lookup per end index; range updates are two marks each and one running sum; rectangle sums are four lookups after an O(rc) build; products from both sides avoid dividing by zero." },
    { type: "single", q: "Which sequence rotates an n × n matrix 90° clockwise in place?",
      options: [
        { t: "Transpose, then reverse each row", ok: true, why: "(r, c) → (c, r) → (c, n − 1 − r), the clockwise rule." },
        { t: "Reverse each row, then transpose", ok: false, why: "That gives (n − 1 − c, r): the counter-clockwise turn." },
        { t: "Swap a[r][c] and a[c][r] for every r and c", ok: false, why: "Every pair is swapped twice, so the matrix ends unchanged; the transpose swaps only pairs with c > r." }
      ] },
    { type: "short", q: "A grid has 6 rows and 7 columns, numbered row by row from 0. Which cell has id 30? Answer as (row, column).",
      answers: ["(4, 2)", "4, 2", "4 2", "(4,2)"],
      why: "Each row holds 7 cells: row 30 / 7 = 4, column 30 % 7 = 2; check 4 × 7 + 2 = 30." },
    { type: "single", q: "In the lab, a Return Journeys solution whose pair counter is an int fails only the performance tests with 4 999 950 000 and 2.5 · 10⁹ pairs, and passes the stress test. Why does the stress test miss it?",
      options: [
        { t: "Its random inputs have at most 8 bookings, so the count never comes near 2³¹ − 1", ok: true, why: "Overflow needs huge counts; only tests at the maximum constraints reach them. Small random tests catch logic bugs, large ones catch overflow and slowness." },
        { t: "Because the method's return type is long, so the int is safe", ok: false, why: "The int wraps round inside the loop and is widened only on return, after the damage is done; the performance tests show it." },
        { t: "Because the brute force has the same overflow", ok: false, why: "The brute force counts in a long; the two would disagree on a large input, but the stress test never generates one." }
      ] }
  ],

  lab: {
    title: "Run Return Journeys through the harness, then expose an overflow and an inexact key",
    problem: "RS04",
    goal: `<p>Do this lab after practice session 5.p3. Run your <a href="#/problem/RS04">Return Journeys</a> solution on your own machine with the course harness until its RESULT line is accepted, and check it against a brute force with the stress test. Then plant, one at a time, the two bugs this module warns about most: a pair counter declared as <code>int</code> (the type of the answer, lesson 5.3) and a key made by joining the two station codes without a separator (exact keys, lessons 5.2 and 5.3). Before each run you predict which tests will fail; afterwards you know which kind of test catches which kind of bug.</p>`,
    setup: `<p>You need JDK 21 or newer, set up as in the M1 lab (<code>java -version</code> prints the version). Download <code>RS04.java</code> and <code>StressRS04.java</code> with the buttons on this page into an empty folder. The downloads contain your saved draft of Return Journeys if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m05/RS04/</code>. Have your solution from practice session 5.p3 ready. If you have not solved it yet, do that first: the lab is about testing a solution, not finding one.</p>`,
    steps: [
      `<p>Check the JDK; the first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, which always returns 0:</p><pre><code class="language-bash">java --source 21 RS04.java</code></pre><p>Ten tests fail, but five pass, because their answer happens to be 0. Note which ones: a test whose answer is 0 cannot tell a stub from a solution.</p>`,
      `<p>Write down the expected answers of the first four visible tests before running your code: two trips each way between PUN and SUR give 4; the Shimla loops plus AHM–VAD give 3; DEL→AGR twice gives 0; VAD→AHM then AHM→VAD gives 1.</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of <b>both</b> files with your solution (keep the class name and <code>public long countReturnPairs(String[][] journeys)</code>; a record declared inside the class is fine). Run both commands and paste the RESULT line into the "Run it locally" box on the Return Journeys page:</p><pre><code class="language-bash">java --source 21 RS04.java
java --source 21 StressRS04.java 7 400</code></pre>`,
      `<p>Plant bug 1 in <code>RS04.java</code>: change the declaration of your pair counter from <code>long</code> to <code>int</code> and leave the return type as <code>long</code>. The code still compiles. Predict which of the 15 tests fail and whether the stress test notices, then run both files with the same change.</p>`,
      `<p>Undo bug 1. Plant bug 2 in both files: make the key the two codes joined without a separator, <code>b[0] + b[1]</code> when you insert a booking and <code>b[1] + b[0]</code> when you look up its reverse, with a <code>Map&lt;String, Integer&gt;</code>. The stress test draws codes from A, B, AB, BA and C; before running, find three bookings over those codes that make the joined key report a pair that does not exist. Then run the stress test, reproduce its failure with the command it prints, and trace that input by hand.</p><pre><code class="language-bash">java --source 21 StressRS04.java 7 400</code></pre>`,
      `<p>Undo bug 2, run both commands from step 4 again, and log what you learned as an insight card for Return Journeys: the trap is "an int counter hides until the counts are huge; a joined key hides until two codes run together".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13; your times will differ, the RESULT lines must not. Step 2, the stub (the middle of the output is cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the <code>int</code> counter (the passing tests before #12 are cut):</p>
${term(INT_RUN)}
<p>Step 6, the joined key (the harness output is cut to its failures):</p>
${term(KEY_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT RS04 s1563tc7 15/15 111111111111111 1c558ph</code>, and the stress test with <code>STRESS PASS RS04 400 seed 7</code>. With the <code>int</code> counter, only tests 14 and 15 fail (<code>13/15 111111111111100</code>): 4 999 950 000 and 2 500 000 000 pairs do not fit in 2³¹ − 1 = 2 147 483 647, while the stress test still passes, because 8 random bookings never come close. With the joined key, the stress test stops on trial 9 with <code>[["BA","B"],["BA","AB"],["AB","B"]]</code>: the third booking, AB→B, looks up "B" + "AB" = "BAB", which is the key of the first booking, BA→B, so it counts a return trip that does not exist. The harness fails test 8 and the random performance test 13 (<code>13/15 111111101111011</code>).</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21, or java: command not found", fix: "Your java is older than 21 or not on the PATH. Install or switch to JDK 21 or newer as in the M1 lab, open a new terminal and check java -version." },
      { problem: "Every test says threw NoSuchMethodException: No method countReturnPairs taking 1 arguments in class Solution, or a compilation error points at a line near the bottom of the file", fix: "Keep class Solution and the exact signature public long countReturnPairs(String[][] journeys). Line numbers count from the top of the whole file, so scroll to your class at the bottom; a missing import is not the cause, because the harness already imports java.util." },
      { problem: "FAIL on the performance tests 13 to 15 with times near the limit, while every other test passes", fix: "On a slow or busy laptop, run java -DlimitFactor=2 --source 21 RS04.java to double the limits. If they still fail by a wide margin, the solution is O(n²): look for a loop over all earlier bookings, or List.contains, instead of one map lookup per booking." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder with your fixed solution: you can rerun both commands whenever you change it.</p>`,
    reflection: "The int counter passed 13 of 15 tests and the whole stress test, and the joined key passed every visible test. For each bug, which item of the edge-case checklist names it, and which single test would you have written before running anything to catch it?"
  },

  summary: `<p><b>In place (5.1).</b> Read and write indices: <code>read</code> visits every element and belongs to the loop; <code>write</code> is the next output slot and moves only for a kept element. Invariant: <code>nums[0..write)</code> is the output, in order; <code>write &lt;= read</code>, so nothing unread is overwritten; the tail is leftover. Free space at the end means writing from the back (merge, 88). Rotate right by k: <code>k %= n</code>, reverse all, reverse <code>[0, k)</code>, reverse <code>[k, n)</code>. Values 1..n: cyclic placement sends v to index v − 1 with the guard <code>nums[nums[i] − 1] != nums[i]</code>, at most n swaps, O(n). Traps: an index moved in two places, comparing with an overwritten input slot, <code>if</code> for <code>while</code>, <code>nums = newArray</code>.</p>
<p><b>Hashing inside (5.2).</b> Bucket = <code>(n − 1) &amp; (h ^ (h &gt;&gt;&gt; 16))</code>; chains compared by hash, then <code>equals</code>. Resize when size &gt; 0.75 n (16 → 32 at the 13th key; <code>new HashMap&lt;&gt;(100)</code> grows at the 97th); split by one bit. A chain getting its 9th node becomes a tree if the table has ≥ 64 buckets, else the table resizes. O(1) expected; O(n) worst as a chain; O(log n) in a tree bin only if the colliding keys differ in hash or are <code>Comparable</code>. Contract: equal objects, equal hash codes; immutable keys; records are safe, arrays are not; <code>==</code> on <code>Integer</code> works only for −128..127. Small dense keys: an <code>int[]</code> (4 bytes per counter against about 57 to 74 bytes per map entry).</p>
<p><b>Hash-map patterns (5.3).</b> Say what the map holds before each lookup; query, then insert. Value = index (which pair), count (how many; total in a <code>long</code>), list (groups), nothing (a set for "seen before"). Grouping keys must be exact: canonical forms or records, never sums or text joined without a separator. <code>merge(x, 1, Integer::sum)</code>, not <code>put(x, get(x) + 1)</code>.</p>
<p><b>Prefix sums (5.4).</b> <code>prefix[i]</code> = sum of the first i elements; range = <code>prefix[r + 1] − prefix[l]</code>; exact-k counts look up <code>sum − k</code> before inserting, seeded with <code>{0: 1}</code>; difference arrays mark <code>+δ</code> at l and <code>−δ</code> at r + 1; 2-D sums by inclusion–exclusion.</p>
<p><b>Matrices (5.5).</b> Rows = <code>matrix.length</code>, columns = <code>matrix[0].length</code>; id = r · cols + c. Spiral: four bounds, check <code>top &lt;= bottom</code> and <code>left &lt;= right</code> before the bottom row and the left column. Clockwise = transpose (c &gt; r) + reverse each row. Marking in place: row 0 and column 0 as markers, saved first and written last.</p>`,

  cheatsheet: `<p><b>Which tool? Cues from the statement</b></p>
<table>
<thead><tr><th>Cue</th><th>Tool</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>In place, keep the relative order, return the new length</td><td>read and write indices</td><td>O(n), O(1)</td></tr>
<tr><td>Free space at the end of one array</td><td>write from the back</td><td>O(m + n), O(1)</td></tr>
<tr><td>Rotate or reverse</td><td>three reversals (k %= n)</td><td>O(n), O(1)</td></tr>
<tr><td>Values in 1..n: missing or repeated</td><td>cyclic placement</td><td>O(n), O(1)</td></tr>
<tr><td>Pair with a target sum or difference, unsorted</td><td>complement lookup, query before insert</td><td>O(n), O(n)</td></tr>
<tr><td>How many, most frequent, first unique</td><td>frequency map (or <code>int[]</code> for small keys)</td><td>O(n), O(distinct)</td></tr>
<tr><td>Group the ones that match</td><td>map from exact signature to list</td><td>O(n · key cost)</td></tr>
<tr><td>Seen before?</td><td><code>HashSet.add</code> returns false</td><td>O(n), O(n)</td></tr>
<tr><td>Range sums, data fixed</td><td>prefix sums</td><td>O(n) build, O(1) query</td></tr>
<tr><td>Subarrays with sum exactly k, negatives allowed</td><td>prefix sums + map of counts</td><td>O(n), O(n)</td></tr>
<tr><td>Many range updates, one final read</td><td>difference array</td><td>O(1) per update, O(n) rebuild</td></tr>
<tr><td>Spiral, diagonal, rotate, mark rows and columns</td><td>matrix index arithmetic</td><td>O(mn), O(1)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// compaction: nums[0..write) is the output; write &lt;= read
int write = 0;
for (int read = 0; read &lt; n; read++) if (keep(nums[read])) nums[write++] = nums[read];

// rotate right by k
k %= n; reverse(a, 0, n - 1); reverse(a, 0, k - 1); reverse(a, k, n - 1);

// cyclic placement: v belongs at index v - 1
while (nums[i] &gt;= 1 &amp;&amp; nums[i] &lt;= n &amp;&amp; nums[nums[i] - 1] != nums[i]) swap(nums, i, nums[i] - 1);

// complement lookup: before i, seen holds nums[0..i)
Integer j = seen.get(target - nums[i]); if (j != null) return new int[]{j, i}; seen.put(nums[i], i);

// counting pairs: query, then insert, total in a long
pairs += count.getOrDefault(target - x, 0); count.merge(x, 1, Integer::sum);

// grouping by an exact signature
groups.computeIfAbsent(signature(item), k -&gt; new ArrayList&lt;&gt;()).add(item);

// prefix sums: prefix[i] = nums[0] + ... + nums[i - 1]
long range = prefix[r + 1] - prefix[l];

// spiral: unvisited = rows top..bottom x columns left..right
// top row; top++; right column; right--; if (top &lt;= bottom) bottom row, bottom--; if (left &lt;= right) left column, left++

// rotate clockwise: transpose (c &gt; r), then reverse each row</code></pre>
<p><b>java.util.HashMap, from the JDK 21 source</b></p>
<table>
<thead><tr><th>Item</th><th>Value</th></tr></thead>
<tbody>
<tr><td>Bucket index</td><td><code>(n - 1) &amp; (h ^ (h &gt;&gt;&gt; 16))</code>, n a power of two</td></tr>
<tr><td>Default table</td><td>created at the first put: 16 buckets, threshold 12</td></tr>
<tr><td>Resize</td><td>when <code>++size &gt; (int) (n × 0.75f)</code>; doubles; each chain splits by <code>hash &amp; oldCap</code></td></tr>
<tr><td>Treeify</td><td>a chain getting its 9th node, with at least 64 buckets (else resize); back to a chain at 6 or fewer</td></tr>
<tr><td>Costs</td><td>O(1) expected; O(n) worst as a chain; O(log n) in a tree bin if keys differ in hash or are Comparable</td></tr>
<tr><td>Memory (measured)</td><td>about 57 bytes per <code>Integer</code> entry with small values, 74 above 127; <code>int[]</code> 4 bytes per slot</td></tr>
<tr><td>Integer cache</td><td><code>Integer.valueOf</code> caches −128 to 127; compare boxes with <code>equals</code></td></tr>
</tbody>
</table>
<p><b>Traps:</b> <code>nums = result</code> in a void method · an index moved in two places · <code>if</code> instead of <code>while</code> in placement · rotation without <code>k %= n</code> · equals without hashCode · mutated keys · array keys · <code>==</code> on boxed values · insert before query · a set where counts are needed · <code>put(x, get(x) + 1)</code> · pair totals in an <code>int</code> · <code>prefix[r] − prefix[l]</code> for an inclusive range · <code>matrix.length</code> as the column count · <code>id / rows</code> · a transpose that starts at c = 0 · zeroing rows while still scanning.</p>`,

  references: [
    { title: "Java SE 21 API: HashMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html" },
    { title: "Java SE 21 API: Object.hashCode and Object.equals", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Object.html#hashCode()" },
    { title: "JEP 180: Handle Frequent HashMap Collisions with Balanced Trees", url: "https://openjdk.org/jeps/180" },
    { title: "USACO Guide: Introduction to Prefix Sums", url: "https://usaco.guide/silver/prefix-sums" }
  ]
};
