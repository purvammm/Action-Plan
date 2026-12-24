// Module 24 · Range queries: sparse tables, Fenwick and segment trees. Module-level content; the
// lessons live in m24-l1.js … m24-l4.js next to this file. The module's label ("High priority for
// Big Tech and hard online assessments; Good to know otherwise") is set in the outline. Lab outputs
// were recorded with Java 21.0.13 on the judge-style package the build writes to labs/m24/CSES1648/
// (the stub, a Fenwick solution, and the planted bugs of the verified wrong versions CSES1648#w2
// and #w4) and on labs/m24/RangeTiming.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ bash run-tests.sh
FAIL  01               34 ms
      first difference at token 1: expected 14, got (end of output)
FAIL  02               34 ms
      first difference at token 1: expected 5, got (end of output)
FAIL  03               35 ms
      first difference at token 1: expected 3000000000, got (end of output)
...
FAIL  09               35 ms
      first difference at token 1: expected 26, got (end of output)
FAIL  10               35 ms
FAIL  11               33 ms

0 of 11 tests passed. Paste this line into the course page:
RESULT CSES1648 s16440gu 0/11 00000000000 1yvllcu`;
const GOOD_RUN = `$ bash run-tests.sh
PASS  01               34 ms
PASS  02               35 ms
PASS  03               32 ms
PASS  04               33 ms
PASS  05               32 ms
PASS  06               33 ms
PASS  07               35 ms
PASS  08               33 ms
PASS  09               33 ms
PASS  10              185 ms
PASS  11              176 ms

11 of 11 tests passed. Paste this line into the course page:
RESULT CSES1648 s16440gu 11/11 11111111111 116epff`;
const ADD_RUN = `$ bash run-tests.sh
FAIL  01               33 ms
      first difference at token 3: expected 12, got 16
FAIL  02               34 ms
      first difference at token 2: expected 3, got 8
PASS  03               32 ms
FAIL  04               36 ms
      first difference at token 1: expected 2, got 8
FAIL  05               34 ms
      first difference at token 1: expected 10, got 15
FAIL  06               34 ms
      first difference at token 3: expected 1000000000, got 1000000005
PASS  07               32 ms
FAIL  08               37 ms
      first difference at token 1: expected 5000000001, got 6000000001
FAIL  09               35 ms
      first difference at token 2: expected 24, got 25
FAIL  10              167 ms
FAIL  11              174 ms

2 of 11 tests passed. Paste this line into the course page:
RESULT CSES1648 s16440gu 2/11 00100010000 0t82wdq`;
const INT_RUN = `$ bash run-tests.sh
PASS  01               34 ms
PASS  02               35 ms
FAIL  03               35 ms
      first difference at token 1: expected 3000000000, got -1294967296
PASS  04               34 ms
PASS  05               35 ms
PASS  06               34 ms
PASS  07               32 ms
FAIL  08               32 ms
      first difference at token 1: expected 5000000001, got 705032705
PASS  09               35 ms
FAIL  10              184 ms
FAIL  11              174 ms

7 of 11 tests passed. Paste this line into the course page:
RESULT CSES1648 s16440gu 7/11 11011110100 0t7h9rb`;
const TIMING_RUN = `$ java --source 21 RangeTiming.java
n = 50000 positions, 50000 operations (every other one a set, the rest range sums), seed 24
design            cells touched         ms
plain array           415906479        121
prefix rebuild        627465125        296
Fenwick tree             588777          2
segment tree            1810720         13
bottom-up tree           753002          5
checksum of the sums: 2080308514990482298; all five designs agree: true
$ java --source 21 RangeTiming.java 100000 7
n = 100000 positions, 100000 operations (every other one a set, the rest range sums), seed 7
design            cells touched         ms
plain array          1673279997        525
prefix rebuild       2495429148       1167
Fenwick tree            1253753          4
segment tree            3872445         29
bottom-up tree          1606964          9
checksum of the sums: 6760737352507408066; all five designs agree: true`;

export default {
  id: "m24",

  intro: `<p>Range queries are where interview problems meet data structures you build yourself. "The sum of positions l to r", "the smallest value in this stretch", "add 30 to every segment of this journey" are each easy once, and too slow when asked 2·10⁵ times on 2·10⁵ values. This module's label says how much weight to give it: <b>high priority</b> if you are aiming at Big Tech or at hard online assessments, where Fenwick and segment trees appear regularly in the third and fourth problems; <b>good to know</b> otherwise, because most product-company rounds stop at prefix sums and heaps. Either way, the first lesson's decision table is worth having, because it tells you when you do <i>not</i> need a tree.</p>
<p>It builds on prefix sums and difference arrays (lesson 5.4), bit operations (2.2), divide and conquer (4.4) and binary trees (module 14). Lesson 24.1 sorts range problems by two questions, whether the data changes and whether the operation can be undone, and adds the sparse table for static minimums. Lesson 24.2 is the Fenwick tree, why the lowest set bit makes it work, and counting with a tree over compressed values. Lesson 24.3 is the segment tree, recursive and bottom-up, with the question that decides every variant: what does each node store, and how do two children merge? Lesson 24.4 adds lazy propagation for range updates, coordinate compression of intervals, and answering queries offline.</p>
<p><b>Practice and lab.</b> The practice session is <a href="#/problem/CSES1648">Dynamic Range Sum Queries</a> (CSES 1648), judge-style, with the stretch problems <a href="#/problem/P0327">Count of Range Sum</a> and <a href="#/problem/P0699">Falling Squares</a> from the extra bank if time remains. The lab runs the same problem end to end on your machine, plants two real bugs, and then times five designs on the same 50 000 operations, counting the array cells each one touches.</p>`,

  objectives: [
    "Choose, from a statement's operations and constraints, between prefix sums, a difference array, a sparse table, a Fenwick tree, a segment tree and a lazy segment tree, and justify the choice with build, update and query costs.",
    "Build a sparse table in Java 21 and answer static range minimums in O(1), and explain why two overlapping blocks are correct for idempotent operations and wrong for sums.",
    "Implement a Fenwick tree (point add, prefix and range sum), explain with the lowest set bit why both loops take O(log n) steps, and count inversions or smaller elements with coordinate compression.",
    "Implement a segment tree recursively and bottom-up for point updates and range queries, state what each node stores and how children merge for sums, minimums and composite records, and find a first position by descent.",
    "Add lazy propagation for range add with range sum or minimum, and argue the invariant that keeps pending tags correct.",
    "Compress large or half-open coordinates and answer queries offline in a chosen order, printing the answers in input order."
  ],

  quiz: [
    { type: "single", q: "An array of 10⁵ values never changes, and 10⁵ queries ask for the gcd of a range. Which structure gives O(1) per query?",
      options: [
        { t: "A sparse table of gcds with two overlapping blocks", ok: true, why: "gcd(x, x) = x, so counting the overlap twice changes nothing; O(n log n) build, O(1) query." },
        { t: "Prefix gcds, subtracting the one before l", ok: false, why: "A gcd cannot be undone: there is no subtraction that removes the values before l." },
        { t: "A Fenwick tree of gcds", ok: false, why: "A Fenwick range needs prefix(r) − prefix(l − 1), which gcds do not allow; and nothing changes, so no updates are needed." },
        { t: "A difference array", ok: false, why: "That records range additions; it does not answer gcd queries." }
      ] },
    { type: "short", q: "A sparse-table query covers positions 5 to 24. What is k, the exponent of the two block lengths? (a number)",
      answers: ["4"], why: "The length is 20, and 2⁴ = 16 ≤ 20 < 32; in Java, 31 − Integer.numberOfLeadingZeros(20) = 4. The blocks are 5..20 and 9..24." },
    { type: "multi", q: "In which situations is a tree (Fenwick or segment) unnecessary?",
      options: [
        { t: "All 10⁵ range additions are given first, and the final array is read afterwards", ok: true, why: "A difference array with one prefix pass handles it in O(n + q)." },
        { t: "The array never changes and the queries ask for range sums", ok: true, why: "Prefix sums answer each one in O(1)." },
        { t: "Range sums are asked between point updates", ok: false, why: "Mixed updates and queries are exactly what the trees are for; prefix sums would need an O(n) rebuild per update." },
        { t: "The array never changes and the queries ask for range minimums", ok: true, why: "A sparse table answers them in O(1) after O(n log n)." }
      ] },
    { type: "single", q: "What is lowbit(40), that is 40 & -40?",
      options: [
        { t: "8", ok: true, why: "40 is 101000 in binary; its lowest 1 bit has value 8." },
        { t: "32", ok: false, why: "That is the highest set bit, Integer.highestOneBit(40)." },
        { t: "40", ok: false, why: "Only powers of two equal their own lowest bit." },
        { t: "2", ok: false, why: "Bit 1 is 0 in 101000; the lowest 1 is bit 3." }
      ] },
    { type: "single", q: "In a Fenwick tree with 16 cells, which cells does an update at position 6 change?",
      options: [
        { t: "6, 8, 16", ok: true, why: "6 = 0110: add the lowest bit 2 to get 8 = 1000, add 8 to get 16; 32 is past the end. These are exactly the cells whose block contains 6." },
        { t: "6, 4", ok: false, why: "Clearing the lowest bit is the prefix-query path, not the update path." },
        { t: "6, 7, 8", ok: false, why: "Cell 7 covers only position 7." },
        { t: "6 only", ok: false, why: "Cells 8 and 16 cover positions 1..8 and 1..16, which include 6, so they must change too." }
      ] },
    { type: "order", q: "Put the steps for counting, for every element, how many earlier elements are strictly greater, with values up to 10⁹, in order.",
      items: [
        "Copy and sort the values, then remove duplicates",
        "Give each element its rank: Arrays.binarySearch over the distinct values, plus 1",
        "Walk the elements from the first to the last",
        "Before inserting element j, answer j − prefix(rank[j])",
        "Insert rank[j] into the tree with add(rank[j], 1)"
      ],
      why: "Compression comes first so the tree fits; the walk direction makes the tree hold the earlier elements; querying before inserting keeps the element from counting itself; prefix(rank) counts values at most a[j], so the rest of the j earlier values are strictly greater." },
    { type: "single", q: "Why does a recursive segment tree with children at 2k and 2k + 1 need about 4n array slots rather than 2n?",
      options: [
        { t: "When n is not a power of two, the halves are uneven and node numbers grow past 2n (n = 6 already uses node 13)", ok: true, why: "The height is ⌈log₂ n⌉, so numbers stay below 2^(⌈log₂ n⌉ + 1) < 4n, but they can exceed 2n." },
        { t: "Each node stores two values", ok: false, why: "The slot count is about node numbers, not about what a node stores." },
        { t: "Leaves are stored twice", ok: false, why: "Each position has exactly one leaf." },
        { t: "It does not: 2n always suffices for the recursive layout", ok: false, why: "SegTreeBugs.java shows a 2n array throwing for n = 6; only the bottom-up layout fits in exactly 2n." }
      ] },
    { type: "match", q: "Match each range question (with point updates) to what a segment-tree node should store.",
      pairs: [
        ["Sum of l..r", "the sum; merge a + b, identity 0"],
        ["Minimum of l..r", "the minimum; merge Math.min, identity Integer.MAX_VALUE"],
        ["How many positions hold the minimum", "(min, count); add counts on equal minimums"],
        ["Best sum of consecutive values in l..r", "(sum, best prefix, best suffix, best)"],
        ["Leftmost position with value at least x", "the maximum, then descend"]
      ],
      why: "A node must hold just enough to merge two neighbours without looking inside them; searches use the stored summaries to choose a child." },
    { type: "multi", q: "Which statements about a segment-tree range query are true?",
      options: [
        { t: "At most two nodes per level overlap the range partly", ok: true, why: "Only the nodes holding the boundaries of l and r can be split, and nodes on one level are disjoint." },
        { t: "A node inside the range is returned whole, without visiting its children", ok: true, why: "Its stored value is already the merge of its whole range." },
        { t: "A node outside the range must return the merge's identity", ok: true, why: "0 for sums, Integer.MIN_VALUE for maximums; returning 0 for a maximum breaks all-negative data." },
        { t: "A longer range always visits more nodes", ok: false, why: "The whole array is answered by the root alone; long ranges are covered by a few large nodes." }
      ] },
    { type: "single", q: "A lazy segment tree supports range add and range MINIMUM. What does apply(k, lo, hi, v) do to tree[k]?",
      options: [
        { t: "tree[k] += v", ok: true, why: "Every value in the range rises by v, so their minimum rises by exactly v; no length factor." },
        { t: "tree[k] += v * (hi − lo + 1)", ok: false, why: "That is the rule for sums." },
        { t: "tree[k] = Math.min(tree[k], v)", ok: false, why: "That would be a \"chmin\" update, a different operation." },
        { t: "Nothing; only lazy[k] changes", ok: false, why: "Then the node itself would be stale, and queries that stop at it would read the old minimum." }
      ] },
    { type: "short", q: "In a lazy range-sum tree, apply(k, lo, hi, v) is called with lo = 2, hi = 9 and v = 3. By how much does tree[k] grow? (a number)",
      answers: ["24"], why: "The node covers 9 − 2 + 1 = 8 positions, each gaining 3: 24. lazy[k] grows by 3." },
    { type: "single", q: "Bookings are half-open intervals [start, end). After compressing all endpoints into xs, which compressed pieces does [s, e) cover?",
      options: [
        { t: "index(s) to index(e) − 1, where piece j stands for [xs[j], xs[j + 1])", ok: true, why: "The end e is excluded, so the piece starting at e is not covered; this keeps touching intervals from overlapping." },
        { t: "index(s) to index(e)", ok: false, why: "That treats e as included: [100, 400) and [400, 700) would overlap (CompressBug.java reports 3 instead of 2)." },
        { t: "index(s) + 1 to index(e)", ok: false, why: "That drops the first piece of every interval." },
        { t: "Only index(s)", ok: false, why: "An interval usually spans several pieces." }
      ] },
    { type: "match", q: "Match each situation to the simplest structure that fits.",
      pairs: [
        ["Static range sums", "prefix sums"],
        ["Static range minimums", "sparse table"],
        ["Point updates, range sums", "Fenwick tree"],
        ["Point updates, range maximums", "segment tree"],
        ["Range adds, single positions read", "Fenwick tree over the difference array"],
        ["Range adds, range sums", "lazy segment tree"]
      ],
      why: "This is lesson 24.1's decision table: first static or dynamic, then whether the operation can be undone, then whether updates cover ranges." },
    { type: "single", q: "Queries are answered offline in increasing order of a threshold x. What must the program do before printing?",
      options: [
        { t: "Put each answer back at its query's original index and print in input order", ok: true, why: "The judge compares the answers in the order the queries were given." },
        { t: "Nothing: sorted order is fine", ok: false, why: "The answers would be correct but in the wrong order, and every test with more than one query would fail." },
        { t: "Re-sort the answers by value", ok: false, why: "Answer values have nothing to do with the original order." },
        { t: "Answer the queries again online to check them", ok: false, why: "That throws away the reason for going offline." }
      ] }
  ],

  lab: {
    title: "Dynamic Range Sum Queries end to end, two planted bugs, then five designs on the same operations",
    problem: "CSES1648",
    files: ["labs/m24/RangeTiming.java"],
    goal: `<p>Run the judge-style package for CSES 1648 <a href="#/problem/CSES1648">Dynamic Range Sum Queries</a>, the module's practice problem, from the empty stub to a verified RESULT line, with your Fenwick tree from lesson 24.2 (or a segment tree from 24.3). Then plant two real bugs, adding the new value instead of the change and keeping sums in <code>int</code>, and see exactly which tests each one fails. Finally, investigate the decision table with numbers: <code>RangeTiming.java</code> runs five designs on the same 50 000 mixed operations and counts the array cells each one touches. Do this lab in the practice session or right after it, with your own solution.</p>`,
    setup: `<p>You need a JDK, version 21 or newer, with <code>java</code> and <code>javac</code> on the PATH, because the runner compiles <code>Main.java</code> before it runs the tests (the module 2 lab set this up). In WSL use <code>bash</code>; on Windows you can use PowerShell instead. Download <code>CSES1648.zip</code> with the button on this page and unzip it into an empty folder: it holds <code>Main.java</code> (the empty stub), <code>tests/</code> with nine input and output files plus two generated performance tests, <code>Checker.java</code>, <code>Gen.java</code>, <code>run-tests.sh</code>, <code>run-tests.ps1</code> and a <code>README.txt</code>. The same files are in the repository under <code>labs/m24/CSES1648/</code>. Download <code>RangeTiming.java</code> from the starter files below, into the same folder or any other.</p>`,
    steps: [
      `<p>Check the tools. Both commands must report version 21 or newer:</p><pre><code class="language-bash">java -version
javac -version</code></pre>`,
      `<p>Run the stub before writing any code, to see the runner work. In WSL, from the unzipped folder:</p><pre><code class="language-bash">bash run-tests.sh</code></pre><p>On Windows, in PowerShell:</p><pre><code class="language-bash">powershell -ExecutionPolicy Bypass -File run-tests.ps1</code></pre><p>All 11 tests fail, because the stub prints nothing; the last line is a RESULT line with <code>0/11</code>.</p>`,
      `<p>Before running your own code, work out three expected outputs by hand. Test 01 is <code>5 4</code>, values <code>3 1 4 1 5</code>, then <code>2 1 5</code>, <code>2 2 4</code>, <code>1 3 10</code>, <code>2 2 4</code>: the answers are 14, 6 and 12. Test 03 has three values of 10⁹ and asks for their sum: 3 000 000 000, more than an <code>int</code> holds. Then read the constraints, n and q up to 2·10⁵, and write down the cost of a plain array and of a prefix array for the worst input.</p>`,
      `<p>Replace the stub in <code>Main.java</code> with your solution from the practice session: a Fenwick tree (lesson 24.2) or a segment tree (lesson 24.3) over positions 1 to n, with the types you chose in step 3. Read with <code>BufferedReader</code> and <code>StringTokenizer</code>, print every answer from one <code>StringBuilder</code>, and keep <code>public class Main</code>. Run the same command again and paste the RESULT line into the "Run it locally" box on the Dynamic Range Sum Queries page.</p>`,
      `<p>Plant bug 1: in the update, add the new value itself, <code>add(k, u)</code>, instead of the change from the old value, <code>u - value[k]</code> (with a segment tree: add u to the leaf instead of replacing it). Predict first: which of tests 01 to 09 can still pass? Hint: look for tests with no update, or whose update does not change the value. Then run the tests and undo the change.</p><pre><code class="language-bash">bash run-tests.sh</code></pre>`,
      `<p>Plant bug 2: make the tree, the values and the prefix sum <code>int</code> (and read the values with <code>Integer.parseInt</code>). Predict which tests fail: test 03 sums three values of 10⁹, test 08 six of them, and tests 10 and 11 have 2·10⁵ random values up to 10⁹. Run the tests, then undo the change.</p>`,
      `<p>Investigation, prediction first. <code>RangeTiming.java</code> builds 50 000 random values and 50 000 operations, alternating "set position i" and "sum positions l to r", and runs them on a plain array, a prefix array rebuilt after every set, a Fenwick tree, a recursive segment tree and a bottom-up segment tree. Before running it, write down which design you expect to touch the most cells, and by roughly what factor the Fenwick tree beats the plain array. Then run it, and once more at twice the size:</p><pre><code class="language-bash">java --source 21 RangeTiming.java
java --source 21 RangeTiming.java 100000 7</code></pre><p>Compare how each design's count grows when n doubles.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines, the cell counts and the checksums must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a Fenwick tree with <code>long</code> sums and a copy of the values:</p>
${term(GOOD_RUN)}
<p>Step 5, adding the new value instead of the change: only test 03 (no update at all) and test 07 (sums only) still pass; every set leaves the old value inside the tree, so test 01 prints 16 instead of 12:</p>
${term(ADD_RUN)}
<p>Step 6, <code>int</code> sums: three values of 10⁹ wrap to −1 294 967 296, five of them plus a 1 to 705 032 705, and both performance tests fail; the small tests pass, which is why the constraint line, not the samples, must choose the type:</p>
${term(INT_RUN)}
<p>Step 7, on the course build machine:</p>
${term(TIMING_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT CSES1648 s16440gu 11/11 11111111111 116epff</code>; pasting it on the Dynamic Range Sum Queries page records the attempt as "Passed (local run)". With the first bug you should see <code>2/11 00100010000</code>, and with <code>int</code> sums <code>7/11 11011110100</code>. In step 7 the last line must say that all five designs agree, with the checksum 2080308514990482298 for the default run, and the cell counts must match exactly: the plain array touches 415 906 479 cells and the prefix rebuild 627 465 125, against 588 777 for the Fenwick tree. When n doubles, the two simple designs touch about four times as many cells, and the trees a little over twice as many.</p>`,
    fixes: [
      { problem: "bash says \"javac: command not found\", or PowerShell says that the term 'javac' is not recognised, although java -version works.", fix: "Only a Java runtime is on the PATH, or another Java comes first. Install a full JDK 21 or newer (Temurin or Corretto), put its bin folder on the PATH, open a new terminal and check javac -version again." },
      { problem: "Tests 10 and 11 show TLE (stopped after 2 s), while tests 01 to 09 pass.", fix: "Some operation is O(n): a loop over the range for every sum, or rebuilding prefix sums after every update; step 7 shows both touching hundreds of millions of cells. Use the Fenwick loops, i -= i & -i and i += i & -i. If the structure is right, check the input: Scanner on 8·10⁵ numbers is several times slower than BufferedReader with StringTokenizer (lesson 2.6), and printing each line separately is slower than one StringBuilder." },
      { problem: "Test 03 prints -1294967296, or tests 08, 10 and 11 fail with large wrong numbers.", fix: "A sum overflowed an int. The tree, the stored values and every prefix sum must be long: 2·10⁵ values of 10⁹ reach 2·10¹⁴. Reading with Integer.parseInt is fine, but the variables that add them up are not." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The runner leaves <code>build/</code> with the compiled classes, <code>out/</code> with each test's output, and the generated <code>tests/10.in</code> and <code>tests/11.in</code> (several megabytes); delete them if you like, because they are recreated on the next run. <code>RangeTiming.java</code> leaves nothing behind. Keep it: adding a sixth design, such as a lazy segment tree, is a quick way to check that it agrees with the others.</p>`,
    reflection: "The plain array and the prefix rebuild gave the right answer to every small test. What in the constraint line, before any run, already told you they would fail, and how many cells per operation would each need for n = q = 2·10⁵?"
  },

  summary: `<p><b>Choosing (24.1).</b> Ask two questions: does the data change between queries, and can the operation be undone? Static and undoable (sums, counts, xor): prefix sums, O(n) then O(1). Static and idempotent (min, max, gcd, AND, OR): a sparse table, <code>table[k][i]</code> = min of 2<sup>k</sup> values from i, built by doubling in O(n log n), answered by two overlapping blocks with k = <code>31 − numberOfLeadingZeros(len)</code>. All updates before all reads: a difference array. Otherwise a tree.</p>
<p><b>Fenwick tree (24.2).</b> 1-based; <code>tree[i]</code> covers the lowbit(i) positions ending at i, lowbit = <code>i &amp; -i</code>. Prefix: clear the lowest bit; update: add it; both at most ⌊log₂ n⌋ + 1 steps. Ranges by subtraction only, so sums and counts. Over compressed values (sort, dedupe, binarySearch + 1) it counts earlier or later, smaller or larger elements: walk direction picks the side, the query picks strict or not, query before inserting, totals in <code>long</code>.</p>
<p><b>Segment tree (24.3).</b> Node k = [lo, hi], children 2k and 2k + 1 split at mid, <code>tree[k]</code> = merge of the children. Query: outside returns the identity, inside returns the node, partial asks both children; at most four nodes per level, O(log n). Update: one path. 4n slots recursive, 2n bottom-up (half-open [l + n, r + n + 1)). Any associative summary works, records included; descend for "the first position with …".</p>
<p><b>Lazy propagation and offline (24.4).</b> A range update tags the O(log n) nodes that cover it: <code>tree[k] += v·len</code>, <code>lazy[k] += v</code>; push a node's tag before visiting its children. Point reads after range adds: a Fenwick tree over the difference array. Compress endpoints (half-open [s, e) covers index(s) to index(e) − 1); answer known queries in a convenient order and print them in input order.</p>
<p><b>Traps.</b> Overlapping blocks for sums; the second block at <code>r − (1 &lt;&lt; k)</code>; index 0 in a Fenwick tree; <code>prefix(rank)</code> for "strictly smaller"; adding instead of setting; <code>int</code> sums; parents before children; returning 0 outside a max tree; 2n slots for the recursive layout; a missing push.</p>`,

  cheatsheet: `<p><b>The decision table</b></p>
<table>
<thead><tr><th>Data and operations</th><th>Structure</th><th>Update</th><th>Query</th></tr></thead>
<tbody>
<tr><td>Static; sums, counts, xor</td><td>Prefix sums</td><td>-</td><td>O(1)</td></tr>
<tr><td>Static; min, max, gcd, AND, OR</td><td>Sparse table, O(n log n) build</td><td>-</td><td>O(1)</td></tr>
<tr><td>All range adds before all reads</td><td>Difference array</td><td>O(1)</td><td>one O(n) pass</td></tr>
<tr><td>Point updates; sums or counts by value</td><td>Fenwick tree</td><td>O(log n)</td><td>O(log n)</td></tr>
<tr><td>Point updates; min, max, gcd, records; "first position with …"</td><td>Segment tree</td><td>O(log n)</td><td>O(log n)</td></tr>
<tr><td>Range adds; single positions read</td><td>Fenwick tree over the difference array</td><td>O(log n)</td><td>O(log n)</td></tr>
<tr><td>Range adds or assignments; range sums or minimums</td><td>Lazy segment tree</td><td>O(log n)</td><td>O(log n)</td></tr>
<tr><td>Values up to 10⁹; all queries known</td><td>Compress; sort the queries</td><td>-</td><td>-</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// Sparse table (min): rows = 32 - nlz(n); query k = 31 - nlz(r - l + 1)
table[k][i] = Math.min(table[k - 1][i], table[k - 1][i + (1 &lt;&lt; (k - 1))]);   // i + (1 &lt;&lt; k) &lt;= n
int ans = Math.min(table[k][l], table[k][r - (1 &lt;&lt; k) + 1]);

// Fenwick (1-based)
for (; i &lt; tree.length; i += i &amp; -i) tree[i] += d;                  // add
for (; i &gt; 0; i -= i &amp; -i) s += tree[i];                              // prefix
long range = prefix(r) - prefix(l - 1);
int rank = Arrays.binarySearch(sorted, 0, m, x) + 1;                  // compression

// Segment tree (recursive, sum)
if (r &lt; lo || hi &lt; l) return 0;                                      // identity
if (l &lt;= lo &amp;&amp; hi &lt;= r) return tree[k];
int mid = lo + (hi - lo) / 2;
return query(2 * k, lo, mid, l, r) + query(2 * k + 1, mid + 1, hi, l, r);

// Bottom-up: leaves at n + i; half-open [l, r)
for (l += n, r += n + 1; l &lt; r; l /= 2, r /= 2) {
    if ((l &amp; 1) == 1) s += t[l++];
    if ((r &amp; 1) == 1) s += t[--r]; }

// Lazy: apply, then push before visiting children
tree[k] += v * (hi - lo + 1); lazy[k] += v;                             // apply
if (lazy[k] != 0) { apply(left...); apply(right...); lazy[k] = 0; }    // push</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Sparse table: idempotent operations only; second block at <code>r - (1 &lt;&lt; k) + 1</code>; rows <code>32 - nlz(n)</code>; fill while <code>i + (1 &lt;&lt; k) &lt;= n</code>.</li>
<li>Fenwick: never index 0; ranks are search result + 1; <code>prefix(rank - 1)</code> for strictly smaller; set = add the change and keep a copy; <code>long</code> totals.</li>
<li>Segment tree: children before parents; recompute the whole path; the identity for outside nodes; 4n slots recursive; inclusive or half-open written next to the method.</li>
<li>Lazy: multiply by the length for sums; push in both update and query; <code>long</code> tags; tags compose in a fixed order.</li>
<li>Compression and offline: half-open ends exclude index(e); keep each query's index.</li>
</ul>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 9: Range queries", url: "https://cses.fi/book/book.pdf" },
    { title: "CP-Algorithms: Fenwick Tree", url: "https://cp-algorithms.com/data_structures/fenwick.html" },
    { title: "CP-Algorithms: Segment Tree", url: "https://cp-algorithms.com/data_structures/segment_tree.html" },
    { title: "USACO Guide (Platinum): Range Update Range Query", url: "https://usaco.guide/plat/RURQ" }
  ]
};
