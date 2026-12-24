// Module 15 · Binary search trees and ordered sets: module-level content. The lessons live in
// m15-l1.js … m15-l3.js next to this file. Lab outputs were recorded with Java 21.0.13 on the harness
// files the build writes to labs/m15/P0450/ (P0450.java and StressP0450.java, generated here with the
// build's own HarnessCore and checked byte for byte against the build's output for another lab) and
// on labs/m15/Degenerate.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0450.java
DSA Mastery in Java · P0450 Delete Node in a BST · suite s18vfcmw
Java 21.0.13.1 · 17 tests

FAIL  #1   visible      3.5 ms  two children: the successor 4 takes the place of 3
      input:    root = [5,3,6,2,4,null,7], key = 3
      expected: [5,4,6,2,null,null,7]
      actual:   [5,3,6,2,4,null,7]
PASS  #2   visible      0.1 ms  the key is not in the tree
PASS  #3   visible      0.1 ms  empty tree
FAIL  #4   hidden       0.1 ms  delete the only node
      input:    root = [1], key = 1
      expected: []
      actual:   [1]
...
FAIL  #15  perf         8.2 ms  a random search tree of 10^4 keys, delete the root
FAIL  #16  perf         5.9 ms  a right chain of 10^4 keys, delete the deepest (10^4 calls deep)
PASS  #17  perf         3.1 ms  a random search tree of 10^4 keys, the key is absent

14 of 17 tests did not pass.
Paste this line into the course page:
RESULT P0450 s18vfcmw 3/17 01100000000000001 1ddi8z6`;
const GOOD_RUN = `$ java --source 21 P0450.java
DSA Mastery in Java · P0450 Delete Node in a BST · suite s18vfcmw
Java 21.0.13.1 · 17 tests

PASS  #1   visible      3.6 ms  two children: the successor 4 takes the place of 3
PASS  #2   visible      0.1 ms  the key is not in the tree
PASS  #3   visible      0.1 ms  empty tree
PASS  #4   hidden       0.1 ms  delete the only node
PASS  #5   hidden       0.1 ms  delete a leaf
PASS  #6   hidden       0.1 ms  delete a root that has only a left child
PASS  #7   hidden       0.1 ms  delete a root that has only a right child
PASS  #8   hidden       0.0 ms  the root with two leaves
PASS  #9   hidden       0.1 ms  the successor is deep on the left of the right subtree
PASS  #10  hidden       0.1 ms  an inner node with two children
PASS  #11  hidden       0.1 ms  extreme keys
PASS  #12  hidden       0.1 ms  the successor is not the right child
PASS  #13  hidden       0.1 ms  a perfect tree of fifteen, delete the root
PASS  #14  hidden       0.1 ms  a right child with two children
PASS  #15  perf         9.6 ms  a random search tree of 10^4 keys, delete the root
PASS  #16  perf         3.2 ms  a right chain of 10^4 keys, delete the deepest (10^4 calls deep)
PASS  #17  perf         4.3 ms  a random search tree of 10^4 keys, the key is absent

All tests passed.
Paste this line into the course page:
RESULT P0450 s18vfcmw 17/17 11111111111111111 1c8rya0

$ java --source 21 StressP0450.java 450 500
Stress test P0450 · seed 450 · 500 random inputs
No difference found in 500 random inputs.
STRESS PASS P0450 500 seed 450`;
const DEGENERATE_RUN = `$ java --source 21 Degenerate.java
30,000 keys, increasing: plain tree height 29,999, built in   792 ms; TreeMap built in  14 ms
30,000 keys, shuffled  : plain tree height     32, built in     4 ms; TreeMap built in   9 ms
recursive delete of the deepest key, default stack: StackOverflowError
the same delete on a thread with a 256 MB stack: done, height now 29,998
iterative delete of the next deepest key: done, height now 29,997`;
const PLANTED_RUN = `$ java --source 21 StressP0450.java 450 500
Stress test P0450 · seed 450 · 500 random inputs

Mismatch on trial 133:
  input:        root = [-3,-6,2,null,null,-1,6,null,null,3], key = 2
  brute force:  [-1,-6,3,null,-3,null,6]
  your answer:  [-3,-6,6,null,null,-1,3]
Reproduce it with:  java --source 21 StressP0450.java 450 133
STRESS FAIL P0450 trial 133 seed 450`;

export default {
  id: "m15",

  intro: `<p>Module 14 made recursion over trees a design skill. A binary search tree adds one invariant to the binary tree: everything in a node's left subtree is smaller than it, and everything in its right subtree is larger. That single rule turns many whole-tree recursions into single-path walks, puts a sorted list inside the tree that you never have to build, and is the structure behind Java's <code>TreeMap</code> and <code>TreeSet</code>, the ordered maps you already used for floor and ceiling queries in lesson 8.6 and for calendars in lesson 13.4.</p>
<p>Lesson 15.1 states the invariant precisely, as a window of legal keys that every node inherits from its ancestors, and builds search, insert and delete on it, including the two-children case with the in-order successor. Lesson 15.2 uses the order: the k-th smallest key, an iterator with O(h) memory, the successor and predecessor of any key, the lowest common ancestor, and balanced trees built from sorted data. Lesson 15.3 asks what balance buys: why keys that arrive in order ruin a plain tree, how AVL rotations and red-black colours keep the height logarithmic, why <code>TreeMap</code> can promise O(log n), how it compares with <code>HashMap</code>, and which questions, ranks above all, it cannot answer quickly. From this phase on, each lesson ends with an unguided warm-up problem: a 15-minute cap and one hint at 10 minutes.</p>
<p>The module closes with one practice session of two shorter problems on the time ladder: <a href="#/problem/P0450">Delete Node in a BST</a>, to delete with the invariant, and <a href="#/problem/P0173">Binary Search Tree Iterator</a>, an iterator with O(h) memory. The lab runs Delete Node in a BST end to end on your machine, then measures what a degenerate tree costs in time and in stack depth, and lets the stress test catch a planted successor bug.</p>`,

  objectives: [
    "State the search-tree invariant as a rule about whole subtrees (every node inside the window its ancestors set) and use it to search, insert and delete in O(h), including the two-children case with the in-order successor.",
    "Explain with a counterexample why comparing each node with its children does not validate a search tree, and say which two checks do.",
    "Use the order of a search tree: the k-th smallest key with an explicit stack, an iterator with O(h) memory and O(1) amortised next(), the successor, predecessor and lowest common ancestor from the root, and a balanced tree built from sorted data.",
    "Explain why keys inserted in order degenerate a plain tree, perform AVL rotations by hand, and derive TreeMap's height bound of 2 log₂(n + 1) from the red-black properties.",
    "Choose between TreeMap or TreeSet, HashMap and a sorted array for a task, and use floor, ceiling, range views and multiset counts without the null, comparator and view-size traps.",
    "Recognise rank and k-th queries that TreeMap cannot answer in O(log n), and name what replaces it: an order-statistic tree or a Fenwick tree over compressed values."
  ],

  quiz: [
    { type: "single", q: "In a search tree, the path from the root to node 47 turns left at 60, right at 30 and right at 45. Which keys may 47's right subtree contain?",
      options: [
        { t: "Keys strictly between 47 and 60", ok: true, why: "The right subtree is above 47, and every key below the left turn at 60 must stay below 60. The right turns at 30 and 45 give lower bounds that 47 already exceeds." },
        { t: "Keys strictly between 45 and 60", ok: false, why: "That is 47's own window. Its right subtree must also be larger than 47 itself." },
        { t: "Any key larger than 47", ok: false, why: "It forgets the ancestor 60: the whole path lies in 60's left subtree, so everything there is below 60." },
        { t: "Keys strictly between 30 and 60", ok: false, why: "It ignores both 45 and 47, the tighter lower bounds." }
      ] },
    { type: "multi", q: "Which of these trees, in LeetCode's level order, are valid binary search trees with distinct keys?",
      options: [
        { t: "[8, 3, 10, 1, 6, null, 14]", ok: true, why: "In-order 1, 3, 6, 8, 10, 14 strictly increases." },
        { t: "[8, 3, 10, 1, 9, null, 14]", ok: false, why: "9 is a fine right child of 3, but it lies in 8's left subtree, so it must be below 8. In-order 1, 3, 9, 8 drops." },
        { t: "[5, 5]", ok: false, why: "Equal keys are not allowed: the left subtree must be strictly smaller." },
        { t: "[2147483647]", ok: true, why: "A single node is always a search tree, whatever its value; a validator that uses Integer.MAX_VALUE as 'no bound' wrongly rejects it." },
        { t: "[4, 2, 6, 1, 3, 5, 7]", ok: true, why: "A perfect tree whose in-order sequence is 1 to 7." }
      ] },
    { type: "order", q: "Put the steps of deleting a key whose node has two children in order (recursive form).",
      items: [
        "Compare and recurse left or right until the node holding the key is found",
        "Go one step to the right child",
        "Go left until a node has no left child: that is the successor",
        "Copy the successor's key into the node",
        "Delete the successor's key from the right subtree",
        "Return the node, so that its parent stores the result in its link"
      ],
      why: "The successor is the leftmost node of the right subtree. Deleting its key from the right subtree is an easy case because it has no left child, and every call returns the root of its subtree so the parent can relink." },
    { type: "short", q: "Delete 50 from [50, 30, 70, 20, 40, 60, 80] using the in-order successor. Which key is at the root afterwards?",
      answers: ["60"], why: "The successor of 50 is the leftmost key of its right subtree: 70, then left to 60, which has no left child. 60 is copied into the root and its leaf is removed." },
    { type: "single", q: "A recursive delete calls deleteNode(root.left, key) without storing the result. What happens when the key is a leaf on the left?",
      options: [
        { t: "Nothing changes: the call returns null for the leaf, but the parent still points at it", ok: true, why: "Removing a node works by returning a new subtree root to the parent. P0450#w1 leaves [2, 1] unchanged when deleting 1." },
        { t: "The leaf is removed, because Java passes the node by reference", ok: false, why: "The reference to the node is passed by value: changing what the callee returns does not change the parent's field." },
        { t: "A NullPointerException is thrown", ok: false, why: "Nothing dereferences null here; the result is silently ignored." },
        { t: "The whole left subtree is removed", ok: false, why: "Only an assignment could remove it, and there is none." }
      ] },
    { type: "short", q: "A BST iterator is built on [8, 4, 12, 2, 6, 10, 14]. Which keys are on its stack, top first, right after the constructor?",
      answers: ["[2, 4, 8]", "2, 4, 8", "2 4 8"], why: "The constructor pushes the left spine from the root: 8, 4, 2. The last pushed, 2, the smallest key, is on top." },
    { type: "single", q: "Iterating all n keys of a search tree of height h with the stack iterator costs what in time and in memory?",
      options: [
        { t: "O(n) time in total and O(h) memory", ok: true, why: "Every node is pushed once and popped once, and the stack never holds more than one root-to-leaf path." },
        { t: "O(n·h) time and O(h) memory", ok: false, why: "A single next() can cost O(h), but the pushes are shared out over the whole walk: 2n stack operations in total." },
        { t: "O(n) time and O(n) memory", ok: false, why: "That is the cost of copying the keys into a list, which the iterator avoids." },
        { t: "O(n log n) time and O(1) memory", ok: false, why: "Nothing is sorted: the tree already holds the order. O(1) memory needs Morris traversal or parent links." }
      ] },
    { type: "match", q: "Match each task on a search tree with the technique that solves it in O(h) or better.",
      pairs: [
        ["The k-th smallest key", "In-order with an explicit stack, stopping at the k-th pop"],
        ["The smallest key greater than x", "Walk from the root, remembering the last node where you turned left"],
        ["The lowest common ancestor of two keys", "Walk from the root until the two keys go different ways"],
        ["A height-balanced tree from a sorted array", "The middle key as the root, recursively on each half"],
        ["Check that a binary tree is a search tree", "Every node inside its ancestors' window, or a strictly increasing in-order"]
      ],
      why: "Each technique lets the order decide the direction, so only one path, or only the needed prefix of the in-order sequence, is visited." },
    { type: "single", q: "Insert 30, 10 and 20 into an empty AVL tree. What happens at the third insert?",
      options: [
        { t: "A left-right double rotation: 10 is rotated left, then 30 right, and 20 becomes the root", ok: true, why: "30 has factor +2 and the new key went into its left child's right side, the left-right case." },
        { t: "A single right rotation at 30, making 10 the root", ok: false, why: "That would leave 10 with a right side two taller: the zigzag must be straightened first." },
        { t: "Nothing: three keys always fit in an AVL tree of height 2", ok: false, why: "A path of three nodes has a balance factor of +2 at the top, which AVL never allows." },
        { t: "A single left rotation at 10", ok: false, why: "That is only the first half of the fix; 30 is still unbalanced afterwards." }
      ] },
    { type: "multi", q: "Which of these are among the four properties that Java's TreeMap keeps as a red-black tree?",
      options: [
        { t: "The root is black", ok: true, why: "fixAfterInsertion ends by colouring the root black." },
        { t: "A red node has no red child", ok: true, why: "This, with the equal black counts, is what caps the height at 2 log₂(n + 1)." },
        { t: "Every path from a node down to a null link has the same number of black nodes", ok: true, why: "The black height; it makes the shortest and the longest paths differ by at most a factor of two." },
        { t: "Every leaf is red", ok: false, why: "Leaves can be either colour: in the nine-train tree 2100 is a black leaf and 6200 a red one." },
        { t: "The two children of a node have the same colour", ok: false, why: "Not required: in the nine-train tree the root's children are 3200, which is red, and 7400, which is black." }
      ] },
    { type: "single", q: "What does treeMap.headMap(x).size() cost on a TreeMap with n keys, k of them below x?",
      options: [
        { t: "O(k): the view's size is counted by iterating it", ok: true, why: "In the JDK 21 source, EntrySetView.size() walks an iterator over the view (and caches the count until the map changes). RankTiming.java needed 1.5 to 2.0 s for 1 000 such counts on 10⁵ keys." },
        { t: "O(1): the size is stored in the view", ok: false, why: "Only the whole map stores its size; a view has to count." },
        { t: "O(log n): the tree knows the size of every subtree", ok: false, why: "TreeMap's entries hold no subtree sizes, which is exactly why it cannot answer rank queries quickly." },
        { t: "O(n log n): the view is sorted first", ok: false, why: "The keys are already sorted; the cost is the walk over the k keys in the view." }
      ] },
    { type: "short", q: "TreeSet<Train> uses Comparator.comparingInt(Train::fare). You add four different trains, two of which cost ₹450. What does size() return?",
      answers: ["3", "three"], why: "A TreeSet decides equality with its comparator, so the second ₹450 train counts as already present and is not added. Break ties with thenComparingInt(Train::number)." },
    { type: "single", q: "Booking IDs arrive in increasing order, and the service needs floor queries and deletions on them all day. Which structure fits?",
      options: [
        { t: "A TreeMap (a red-black tree)", ok: true, why: "O(log n) guaranteed for put, remove and floorKey, whatever the order of arrival." },
        { t: "A plain search tree of your own", ok: false, why: "Increasing keys make it a path: O(n) per call, and recursion on it can overflow the stack (the lab shows both)." },
        { t: "A HashMap", ok: false, why: "O(1) expected lookups, but no floor queries: its order has nothing to do with the keys' order." },
        { t: "A sorted ArrayList with binary search", ok: false, why: "Floor queries are O(log n), but every deletion in the middle shifts the elements behind it: O(n)." }
      ] }
  ],

  lab: {
    title: "Delete Node in a BST end to end, then measure a degenerate tree",
    problem: "P0450",
    files: ["labs/m15/Degenerate.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0450">Delete Node in a BST</a> (LeetCode 450, this module's first practice problem) from the empty stub to a verified RESULT line and a passing stress test. Then investigate what balance buys: build the same keys into a plain search tree and a <code>TreeMap</code> in increasing and in shuffled order, time both, and see a recursive delete overflow the stack on the degenerate tree. Finally plant the most common successor bug and let the stress test find it. Do this lab after lesson 15.3, with your own solution from lesson 15.1.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0450.java</code> and <code>StressP0450.java</code> with the buttons on this page, and <code>Degenerate.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of P0450 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m15/P0450/</code>, and <code>Degenerate.java</code> is in <code>labs/m15/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P0450.java</code></pre><p>14 of the 17 tests fail, but 3 pass, because the stub returns the tree unchanged, which is right whenever the key is absent or the tree is empty. A test that the stub passes cannot tell a right solution from a wrong one.</p>`,
      `<p>Before running your code, write down the expected answers of the three visible tests: <code>[5, 3, 6, 2, 4, null, 7]</code> with key 3 gives <code>[5, 4, 6, 2, null, null, 7]</code> (the successor 4 replaces 3); the same tree with key 0 is unchanged; the empty tree <code>[]</code> stays empty. The harness accepts any valid search tree with the right keys, so a predecessor-based answer passes too.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from lesson 15.1 (keep the class name and <code>public TreeNode deleteNode(TreeNode root, int key)</code>; do not add a <code>TreeNode</code> class, the harness has one). Run both commands, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the P0450 page:</p><pre><code class="language-bash">java --source 21 P0450.java
java --source 21 StressP0450.java 450 500</code></pre>`,
      `<p>Investigation, prediction first. <code>Degenerate.java</code> inserts 30 000 keys into a plain search tree (iteratively) and into a <code>TreeMap</code>, once in increasing order and once shuffled, then deletes the deepest key of the increasing tree three ways: with lesson 15.1's recursive delete on the default thread, with the same code on a thread with a 256 MB stack, and with an iterative delete. Before running it, write down the plain tree's height for both orders, how many times slower you expect the increasing build to be, and which of the three deletes you expect to fail. Then run it:</p><pre><code class="language-bash">java --source 21 Degenerate.java</code></pre>`,
      `<p>Explain the numbers. The increasing build makes about n²/2 = 4.5·10⁸ comparisons: how does that compare with the shuffled build, and why does the <code>TreeMap</code> not care about the order? Why does the recursive delete overflow here, while test 16 of the harness, also 10⁴ calls deep, passes? (The harness runs your code on a thread with a 64 MB stack.) Optionally rerun with <code>java --source 21 Degenerate.java 60000</code> and check that the increasing build takes about four times as long, as n² predicts.</p>`,
      `<p>Plant a bug and let the stress test find it. In your solution, delete the line that walks left from the right child, so that the right child itself is copied up as the "successor" (P0450#w3). Run the stress test again, then trace the mismatch it reports by hand: which key should have replaced the deleted one? Undo the change afterwards.</p><pre><code class="language-bash">java --source 21 StressP0450.java 450 500</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines, the heights and the overflow must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the investigation:</p>
${term(DEGENERATE_RUN)}
<p>Step 7, with the right child taken as the successor:</p>
${term(PLANTED_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0450 s18vfcmw 17/17 11111111111111111 1c8rya0</code>, and the stress test with <code>STRESS PASS P0450 500 seed 450</code>; pasting the RESULT line on the P0450 page records the attempt as passed locally. <code>Degenerate.java</code> must report a plain-tree height of 29 999 for increasing keys and 32 for the shuffled ones, a <code>StackOverflowError</code> for the recursive delete on the default stack, and success for the other two deletes; on the course machine the increasing build took about 0.8 s against 4 ms shuffled, roughly 200 times slower, while the <code>TreeMap</code> took 8 to 14 ms either way. In step 7, the mismatch deletes 2 from <code>[-3, -6, 2, null, null, -1, 6, null, null, 3]</code>: 2's right subtree is 6 with the left child 3, so the successor is 3, but the bug copies 6 up and leaves 3 to the right of 6, which breaks the invariant. The brute force shows another valid answer: any search tree with the remaining keys passes.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "P0450.java:726: error: duplicate class: TreeNode, then error: compilation failed", fix: "You pasted your own TreeNode class into the file. The harness already defines TreeNode with val, left and right; delete your copy and keep only class Solution. (The line number counts from the top of the whole file, so your code is near the bottom.)" },
      { problem: "Tests 9, 12, 13 and 15 fail and the RESULT line reads RESULT P0450 s18vfcmw 13/17 11111111011001011 0ut7fgi", fix: "Your two-children case takes the right child as the successor. The successor is the leftmost node of the right subtree: one step right, then follow left links until there is none. Test 12 (\"the successor is not the right child\") is the smallest input to trace." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>Degenerate.java</code>: changing its key orders (for example "increasing with a few random swaps") is a quick way to see how sensitive a plain search tree is to its input.</p>`,
    reflection: "The shuffled plain tree was built faster than the TreeMap, yet you would still choose TreeMap for booking IDs. What exactly does TreeMap guarantee that the plain tree does not, and what does that guarantee cost per operation?"
  },

  summary: `<p><b>The invariant (15.1).</b> For every node: left subtree &lt; node &lt; right subtree, a rule about whole subtrees. Equivalently every node lies in the window (last right turn, last left turn) on its root path, and the in-order sequence strictly increases. Search, insert (attach where the search falls off) and delete are one path each, O(h). Delete: leaf, splice one child, or copy the in-order successor (right once, then left to the end) and delete it from the right subtree. Always store the returned subtree root: <code>node.left = delete(node.left, key)</code>. Validate with windows or in-order, never by comparing children.</p>
<p><b>Using order (15.2).</b> In-order with a stack of the left spine: k-th smallest in O(h + k); the iterator pops and pushes the left spine of the popped node's right child, O(1) amortised and O(h) memory. Successor from the root: remember the last left turn; predecessor mirrors it. LCA in a BST: the first node where the keys go different ways. Sorted data: the middle key as the root, height ⌊log₂ n⌋; rebalance by in-order plus build.</p>
<p><b>Balance and ordered sets (15.3).</b> Sorted inserts make a path: O(n) per call, n²/2 to build. Rotations change the shape and keep the in-order. AVL: every balance factor −1, 0, +1, one single or double rotation per insert, height ≤ 1.44 log₂ n. Red-black (<code>TreeMap</code>): root black, no red–red, equal black heights, so height ≤ 2 log₂(n + 1); insert ≤ 2 rotations, delete ≤ 3. Treaps (random priorities) and skip lists (random levels) give expected O(log n). <code>TreeMap</code> against <code>HashMap</code>: O(log n) and order against O(1) expected and about eight times faster. Traps: null from floor and ceiling, comparator ties drop entries, view <code>size()</code> is O(k). Rank and k-th: an order-statistic tree, or a Fenwick tree over compressed values (24.2).</p>
<p><b>Practice.</b> Delete Node in a BST, then Binary Search Tree Iterator, on the time ladder; the lab adds the harness run, a degenerate-tree measurement and a planted successor bug.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Search, insert, delete in a given BST</td><td>Compare and walk one path; return and relink</td><td>Left &lt; node &lt; right for every node</td><td>O(h)</td></tr>
<tr><td>Validate or repair a BST</td><td>Windows (lo, hi) from the ancestors, or increasing in-order</td><td>Every node inside its window</td><td>O(n)</td></tr>
<tr><td>k-th smallest; next() and hasNext()</td><td>In-order with a stack of the left spine</td><td>Stack top = next key</td><td>O(h + k); O(1) amortised, O(h) memory</td></tr>
<tr><td>Next larger, previous smaller, floor, ceiling</td><td>Walk from the root, remember the last turn</td><td>best = best candidate on the path</td><td>O(h)</td></tr>
<tr><td>LCA in a BST</td><td>Walk until the keys split</td><td>Both keys in node's subtree</td><td>O(h)</td></tr>
<tr><td>Sorted array to a balanced BST; rebalance</td><td>Middle as root, recursively</td><td>Halves differ by at most one</td><td>O(n)</td></tr>
<tr><td>Changing ordered data with floor, first, range</td><td>TreeMap / TreeSet (red-black)</td><td>Height ≤ 2 log₂(n + 1)</td><td>O(log n) per call</td></tr>
<tr><td>How many below x; the k-th key, with updates</td><td>Fenwick over compressed values, or subtree sizes</td><td>Prefix sum = count of positions ≤ i</td><td>O(log n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// delete (two children: successor copy)
if (node == null) return null;
if (key &lt; node.val) node.left = delete(node.left, key);
else if (key &gt; node.val) node.right = delete(node.right, key);
else if (node.left == null) return node.right;
else if (node.right == null) return node.left;
else { TreeNode s = node.right; while (s.left != null) s = s.left;
       node.val = s.val; node.right = delete(node.right, s.val); }
return node;

// iterator: the stack holds the left spine of what is still to come
int next() { TreeNode n = stack.pop(); pushLeft(n.right); return n.val; }

// successor of x (smallest key &gt; x) from the root
while (node != null) { if (x &lt; node.val) { best = node; node = node.left; } else node = node.right; }

// LCA in a BST
while (true) { if (p &lt; node.val &amp;&amp; q &lt; node.val) node = node.left;
               else if (p &gt; node.val &amp;&amp; q &gt; node.val) node = node.right; else return node; }</code></pre>
<p><b>Costs</b></p>
<ul>
<li>Plain BST: O(h), h from ⌊log₂ n⌋ to n − 1; sorted inserts cost n²/2 comparisons.</li>
<li>AVL: height ≤ 1.44 log₂ n; red-black (TreeMap): height ≤ 2 log₂(n + 1); both O(log n) per call.</li>
<li>TreeMap entry 40 bytes plus the boxed key; HashMap node 32 bytes plus table slots; 10⁶ puts and gets: about 1.8 s against 0.2 s.</li>
<li>View <code>size()</code>: O(k). Fenwick rank query: O(log n).</li>
</ul>
<p><b>Traps</b></p>
<ul>
<li>Comparing nodes only with their children; using <code>Integer.MIN_VALUE</code>/<code>MAX_VALUE</code> as "no bound".</li>
<li>Not storing the returned subtree root; taking the right child as the successor; deleting the old key after the copy.</li>
<li>Counting in-order visits at the push, or with an <code>int</code> parameter; pushing only <code>node.right</code> after a pop.</li>
<li><code>int x = set.floor(t)</code> when the result can be <code>null</code>; <code>lower</code>/<code>higher</code> where the contract includes equality.</li>
<li>A comparator that ties different objects; mutating a key inside a TreeSet; recursion on a degenerate tree.</li>
</ul>`,

  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 3.2 Binary Search Trees", url: "https://algs4.cs.princeton.edu/32bst/" },
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 3.3 Balanced Search Trees", url: "https://algs4.cs.princeton.edu/33balanced/" },
    { title: "Java SE 21 API: TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 4 (set and map structures) and chapter 9 (range queries)", url: "https://cses.fi/book/book.pdf" }
  ]
};
