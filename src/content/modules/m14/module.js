// Module 14 · Binary trees: module-level content. The lessons live in m14-l1.js … m14-l7.js next to
// this file; the practice sessions m14-p1 (P1448) and m14-p2 (P0437) are defined in the outline and
// run by the Session screen. Lab outputs were recorded with Java 21.0.13 on the harness files the
// build writes to labs/m14/P1448/ (P1448.java and StressP1448.java) and on labs/m14/DeepChain.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P1448.java
DSA Mastery in Java · P1448 Count Good Nodes in Binary Tree · suite s0q0wqv1
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      3.5 ms  3, 4, the lower 3 and 5 are good
      input:    root = [3,1,4,3,null,1,5]
      expected: 4
      actual:   0
FAIL  #2   visible      0.1 ms  a value equal to the maximum above it is good
      input:    root = [3,3,null,4,2]
      expected: 3
      actual:   0
...
FAIL  #13  perf         0.1 ms  10^5 nodes (the maximum), random shape
FAIL  #14  perf         0.1 ms  a left chain of 10^5 nodes, values never decreasing (recursion 10^5 calls deep)
FAIL  #15  perf         0.1 ms  a complete tree of 10^5 nodes, random values

15 of 15 tests did not pass.
Paste this line into the course page:
RESULT P1448 s0q0wqv1 0/15 000000000000000 0ivgt8l`;
const GOOD_RUN = `$ java --source 21 P1448.java
DSA Mastery in Java · P1448 Count Good Nodes in Binary Tree · suite s0q0wqv1
Java 21.0.13.1 · 15 tests

PASS  #1   visible      4.6 ms  3, 4, the lower 3 and 5 are good
PASS  #2   visible      0.1 ms  a value equal to the maximum above it is good
PASS  #3   visible      0.1 ms  one node: the root is always good
PASS  #4   hidden       0.1 ms  a negative root
PASS  #5   hidden       0.1 ms  equal values
PASS  #6   hidden       0.1 ms  larger than its parent but smaller than the root
PASS  #7   hidden       0.1 ms  extreme values
PASS  #8   hidden       0.1 ms  a decreasing chain: only the root
PASS  #9   hidden       0.1 ms  an increasing chain: every node
PASS  #10  hidden       0.1 ms  a deep 4 below an 8
PASS  #11  hidden       0.1 ms  5, 8 and 9
PASS  #12  hidden       0.1 ms  mixed signs, four levels
PASS  #13  perf         3.6 ms  10^5 nodes (the maximum), random shape
PASS  #14  perf         2.0 ms  a left chain of 10^5 nodes, values never decreasing (recursion 10^5 calls deep)
PASS  #15  perf         0.4 ms  a complete tree of 10^5 nodes, random values

All tests passed.
Paste this line into the course page:
RESULT P1448 s0q0wqv1 15/15 111111111111111 06a6ek4

$ java --source 21 StressP1448.java 1448 500
Stress test P1448 · seed 1448 · 500 random inputs
No difference found in 500 random inputs.
STRESS PASS P1448 500 seed 1448`;
const DEEP_RECURSIVE = `$ java --source 21 DeepChain.java
left chain of   1,000 stations: main thread 1000               64 MB thread 1000
left chain of 100,000 stations: main thread StackOverflowError 64 MB thread 100000

$ java -Xss64m --source 21 DeepChain.java
left chain of   1,000 stations: main thread 1000               64 MB thread 1000
left chain of 100,000 stations: main thread 100000             64 MB thread 100000`;
const DEEP_LOOP = `$ java --source 21 DeepChain.java
left chain of   1,000 stations: main thread 1000               64 MB thread 1000
left chain of 100,000 stations: main thread 100000             64 MB thread 100000`;
const PLANTED_RUN = `$ java --source 21 StressP1448.java 1448 500
Stress test P1448 · seed 1448 · 500 random inputs

Mismatch on trial 88:
  input:        root = [0,1,-2,null,null,null,-2,1]
  brute force:  3
  your answer:  4
Reproduce it with:  java --source 21 StressP1448.java 1448 88
STRESS FAIL P1448 trial 88 seed 1448`;

export default {
  id: "m14",

  intro: `<p>Trees are where recursion stops being a trick and becomes a design skill. Almost every tree question is answered by deciding, before any code, what one call returns about the subtree below a node, what it receives about the path above it, and whether some answer belongs in neither place. This module asks that question in every lesson. It builds on the call stack and induction from module 4 (lessons 4.1 and 4.2), references and nodes from lesson 10.1, stacks and queues from module 11, and prefix sums with a hash map from lesson 5.4.</p>
<p>Lesson 14.1 fixes the vocabulary and <code>TreeNode</code>, and shows what recursion costs on a skewed tree. Lesson 14.2 writes the three depth-first orders recursively and with an explicit stack, with Morris traversal in Go deeper. Lesson 14.3 walks a tree level by level with a queue and frozen level sizes. Lesson 14.4 separates information passed down from information returned up, and introduces the global-answer variable for paths that bend. Lesson 14.5 rebuilds trees from two traversals and serialises them as text. Lesson 14.6 finds lowest common ancestors with a proof, reaches nodes at distance k through parent links, and sums downward paths with prefix sums, with binary lifting in Go deeper. Lesson 14.7 turns the return value into a few states per node, tree DP, as a bridge to module 23.</p>
<p><b>The stack on deep trees.</b> A recursion on a tree is as deep as the tree is tall, and a tree of 10⁵ nodes may be a single chain. Java's default thread stack, 1 MB on Linux/x64, overflows long before 10⁵ nested calls. The course harness runs your method on a thread with a 64 MB stack, so recursive solutions pass its tests on chains of 10⁵ nodes; an online judge may run your code on the default stack, where the same solution can throw <code>StackOverflowError</code>. Every lesson says how to replace the recursion with an explicit stack or a level order, and the lab measures the limit on your machine.</p>
<p><b>The two practice sessions.</b> Practice session 1, after lesson 14.4, is <a href="#/problem/P1448">Count Good Nodes in Binary Tree</a> (LeetCode 1448) on the time ladder: decide what each call must receive from above. Practice session 2, after lesson 14.7, is <a href="#/problem/P0437">Path Sum III</a> (LeetCode 437): count downward paths with a given sum, which needs information passed down and a map that is undone on the way back up. The lab uses the first of these, with your own solution, and then pushes it onto a chain of 100 000 stations.</p>`,

  objectives: [
    "For any tree question, write one sentence saying what a call returns for one subtree, turn it into a recursion whose base case is the empty tree, and state its O(n) time and O(h) stack, including when a chain of 10⁵ nodes needs an explicit stack.",
    "Traverse a tree in preorder, inorder and postorder recursively and with an ArrayDeque stack, and level by level with frozen level sizes, and choose the order a task needs.",
    "Decide whether information flows down as a parameter, up as a return value, or into a field, and use the global-answer pattern for longest and heaviest paths that may not pass through the root.",
    "Rebuild a tree from preorder and inorder with an index map and a shared cursor, and serialise and deserialise any binary tree with null markers.",
    "Find a lowest common ancestor with the report recursion and prove it correct, find the nodes at distance k through parent links, and sum downward paths with prefix sums kept for the current path.",
    "Design a tree DP by choosing the states a subtree reports, such as (skip, take), and check the states against a brute force on small random trees."
  ],

  quiz: [
    { type: "single", q: "A recursive tree method's only base case is if (node.left == null && node.right == null) return 1;. On which input does it first fail?",
      options: [
        { t: "A node with exactly one child, such as [1, 2]", ok: true, why: "The node with one child is not a leaf, so the method calls itself on the missing child and reads null.left: NullPointerException." },
        { t: "A single node", ok: false, why: "A single node is a leaf, so the base case catches it and returns 1." },
        { t: "A perfect tree of seven nodes", ok: false, why: "In a perfect tree every node has 0 or 2 children, so no call is ever made on null; it works by luck." },
        { t: "Only a chain of 10⁵ nodes", ok: false, why: "It fails long before: any node with one child calls the method on null." }
      ] },
    { type: "short", q: "Counting edges, what is the height of a perfect binary tree with 15 nodes?",
      answers: ["3", "three"], why: "Levels 0 to 3 hold 1 + 2 + 4 + 8 = 15 nodes, so the longest path from the root to a leaf has 3 edges. Counting nodes, LeetCode's unit, it would be 4." },
    { type: "multi", q: "A recursive solution makes one nested call per level, and the tree may be a chain of 10⁵ nodes. Which statements are true?",
      options: [
        { t: "It needs about 10⁵ stack frames at its deepest point", ok: true, why: "Every node on the chain waits for its child, so the frames pile up one per level." },
        { t: "On Java's default thread stack (1 MB on Linux/x64) it throws StackOverflowError", ok: true, why: "The lab's DeepChain.java shows it: the main thread overflows on 100 000 stations." },
        { t: "The course harness runs it on a 64 MB stack, so it passes the harness's tests", ok: true, why: "The harness calls your method on a thread created with a 64 MB stack, as P1448's chain test shows." },
        { t: "Every online judge runs Java with the same 64 MB stack", ok: false, why: "That is not guaranteed; a judge may use the default stack, which is why the loop versions matter." },
        { t: "A loop with an ArrayDeque keeps the same O(h) state on the heap instead", ok: true, why: "The pending nodes move from thread-stack frames to a heap object, which has hundreds of megabytes." }
      ] },
    { type: "order", q: "Put the steps of one pass of the iterative inorder loop in order.",
      items: [
        "Push node and move to node.left, until node is null",
        "Pop the top of the stack",
        "Append the popped node's value to the result",
        "Set node to the popped node's right child"
      ],
      why: "The left spine waits on the stack; a popped node's left subtree is finished, so it is visited, and its right subtree is walked next. Recording a value when it is pushed would give preorder." },
    { type: "match", q: "Match each task with the traversal it needs.",
      pairs: [
        ["Print the network as an outline, each junction above its branches", "Preorder"],
        ["List a search tree's keys in sorted order", "Inorder"],
        ["Delete a directory tree, contents before each directory", "Postorder"],
        ["Name the station seen from the right on every level", "Level order"]
      ],
      why: "Preorder handles a node before its subtrees, inorder between them, postorder after both; levels need a queue, and the last node of each round is the right side view." },
    { type: "short", q: "Level order of the tree [4, 9, 2, null, 6, 5, null, 1]: how many lists does the result hold?",
      answers: ["4", "four"], why: "4 is level 0; 9 and 2 are level 1; 9's right child 6 and 2's left child 5 are level 2; 6's left child 1 is level 3. Four levels, so four lists." },
    { type: "single", q: "Why does the level-order loop read int size = queue.size() before polling, instead of testing k < queue.size() in the loop?",
      options: [
        { t: "Children join the queue during the round, so a bound that is re-read moves and the level takes in nodes of the next one", ok: true, why: "At the start of a round the queue holds exactly one level; freezing its size keeps the round to that level (P0102#w1)." },
        { t: "queue.size() is O(n) for ArrayDeque", ok: false, why: "ArrayDeque.size() is O(1); the problem is that its value changes during the round." },
        { t: "To avoid a NullPointerException on an empty tree", ok: false, why: "The empty tree is handled by not offering null at all; the size has nothing to do with it." },
        { t: "It makes no difference", ok: false, why: "On [1, 2, 3] the re-read bound returns [[1, 2], [3]]." }
      ] },
    { type: "single", q: "In the longest-path (diameter) recursion, what does a call return to its parent, and what does it put into the field?",
      options: [
        { t: "It returns its longest downward arm and records left arm + right arm in the field", ok: true, why: "A parent can extend only a straight-down arm; the path that bends here is complete, so it goes into best." },
        { t: "It returns left + right and records the longest arm", ok: false, why: "Returning the bent path lets the parent extend a path through a node with three neighbours (P0543#w1)." },
        { t: "It returns left + right + 1 and records nothing", ok: false, why: "That mixes up nodes and edges and loses paths that bend below the root." },
        { t: "It returns the field's value", ok: false, why: "The field is the answer for the whole tree; the parent needs the arm of this subtree." }
      ] },
    { type: "multi", q: "For which of these questions must each call receive a parameter from its parent?",
      options: [
        { t: "Does some root-to-leaf path add up to a target?", ok: true, why: "The remaining amount depends on the values above, so it comes down as a parameter." },
        { t: "How many nodes have no larger value anywhere above them?", ok: true, why: "A node cannot see its ancestors; a summary of the path above must be passed down." },
        { t: "What is the height of the tree?", ok: false, why: "Heights are built from the children's heights: bottom-up." },
        { t: "Is the tree balanced?", ok: false, why: "Balance depends on the heights below each node: bottom-up, with −1 as the bad news." },
        { t: "How many leaves does the tree have?", ok: false, why: "A count over the subtree, returned and added." }
      ] },
    { type: "short", q: "A tree has preorder [6, 4, 2, 7, 9] and inorder [2, 4, 6, 7, 9]. What is the value of the root's right child?",
      answers: ["7", "seven"], why: "6 is the root; in inorder 7 and 9 lie to its right, and among them preorder lists 7 first, so 7 is the right subtree's root, with 9 as its right child." },
    { type: "single", q: "A serialiser writes an empty string for the empty tree. What happens when the deserialiser reads it back with data.split(\",\") and Integer.parseInt?",
      options: [
        { t: "\"\".split(\",\") gives one empty token, and Integer.parseInt(\"\") throws NumberFormatException", ok: true, why: "split returns an array of length 1 when nothing matches. Write a marker such as # for the empty tree (P0297#w3)." },
        { t: "split returns an empty array, so the reader returns null as it should", ok: false, why: "That would be convenient, but the array has length 1, holding the empty string." },
        { t: "It works, because parseInt(\"\") returns 0", ok: false, why: "parseInt rejects the empty string; and a 0 would be a node, not an empty tree." },
        { t: "split throws an exception on an empty string", ok: false, why: "split is fine; the failure comes one step later, in parseInt." }
      ] },
    { type: "single", q: "The lowest-common-ancestor recursion returns node as soon as node == p, without looking below. When is that early return wrong?",
      options: [
        { t: "When q might not be in the tree at all", ok: true, why: "The call on p cannot tell whether q is below; with both guaranteed present, p is the answer whenever q is below it." },
        { t: "When q is a descendant of p", ok: false, why: "Then p is the lowest common ancestor, exactly what the early return reports." },
        { t: "When p and q are in different subtrees of the root", ok: false, why: "Then the root, or a lower node, hears reports from both sides and returns itself; p's early return only reports p." },
        { t: "When the tree is a binary search tree", ok: false, why: "The method works on any binary tree; a search tree only allows a faster walk." }
      ] },
    { type: "multi", q: "To return every node at distance k from a target node (LeetCode 863), which of these do you need?",
      options: [
        { t: "A map from each node to its parent", ok: true, why: "Distances can run upwards, and a TreeNode cannot see its parent." },
        { t: "A seen set, marked when a node is queued", ok: true, why: "With parent links every edge goes both ways, so without it a child walks straight back up (P0863#w2)." },
        { t: "Rounds with a frozen queue size, k of them", ok: true, why: "After round k the queue holds exactly the nodes at distance k." },
        { t: "Sorting the nodes by value", ok: false, why: "Values say nothing about distance; any order of the output is accepted." }
      ] },
    { type: "short", q: "House Robber III: a node with value 6 has children that return (skip, take) = (3, 5) and (4, 2). What is the node's take?",
      answers: ["13", "thirteen"], why: "take = node.val + left.skip + right.skip = 6 + 3 + 4. (Its skip would be max(3, 5) + max(4, 2) = 9.)" },
    { type: "single", q: "Why does the pair version of House Robber III run in O(n) while the direct recursion (rob the node plus the grandchildren, or skip it and recurse into the children) does not?",
      options: [
        { t: "The pair hands each subtree's two answers to the one parent that needs them, so no subtree is solved twice", ok: true, why: "The direct recursion solves every subtree from its parent and again from its grandparent: 7 049 153 calls on a chain of 30 against 61 (FestivalStalls.java)." },
        { t: "The pair version uses a HashMap memo", ok: false, why: "It needs no memo at all; returning both states is what removes the repeated work." },
        { t: "The direct recursion has a wrong base case", ok: false, why: "It returns the right value; it is too slow, not wrong (P0337#w2)." },
        { t: "Records are faster than int arrays", ok: false, why: "The difference is exponential against linear, not a constant factor." }
      ] }
  ],

  lab: {
    title: "Count Good Nodes end to end, then find where the stack runs out",
    problem: "P1448",
    files: ["labs/m14/DeepChain.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P1448">Count Good Nodes in Binary Tree</a> (LeetCode 1448, practice session 1) from the empty stub to a verified RESULT line and a passing stress test. Then investigate what this module keeps warning about: put your solution on a chain of 100 000 stations, see where Java's default stack gives up, why the harness still passes, and what an explicit stack changes. Finally plant a realistic bug and let the stress test find it. Do this lab after practice session 1, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P1448.java</code> and <code>StressP1448.java</code> with the buttons on this page, and <code>DeepChain.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of P1448 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m14/P1448/</code>, and <code>DeepChain.java</code> is in <code>labs/m14/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P1448.java</code></pre><p>All 15 tests fail: the stub returns 0, and every non-empty tree has at least one good node, its root. Read the input format in the first failures: a tree is written in level order, as in every lesson of this module.</p>`,
      `<p>Before running your code, write down the expected answers of the three visible tests: <code>[3, 1, 4, 3, null, 1, 5]</code> gives 4; <code>[3, 3, null, 4, 2]</code> gives 3, because a value equal to the largest one above it still counts; <code>[1]</code> gives 1.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from practice session 1 (keep <code>public int goodNodes(TreeNode root)</code>, and paste only the class: the harness already imports <code>java.util.*</code>). Run both commands, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the P1448 page:</p><pre><code class="language-bash">java --source 21 P1448.java
java --source 21 StressP1448.java 1448 500</code></pre>`,
      `<p>Investigation, prediction first. Paste the same <code>Solution</code> class over the stub in <code>DeepChain.java</code>. It builds left chains of 1 000 and 100 000 stations whose values never decrease, so the right answer is the length of the chain, and counts each chain twice: on the main thread, whose stack has the default size unless <code>-Xss</code> changes it, and on a thread with a 64 MB stack, as the harness does. Before running, write down which of the four results you expect to be <code>StackOverflowError</code>, then run it both ways:</p><pre><code class="language-bash">java --source 21 DeepChain.java
java -Xss64m --source 21 DeepChain.java</code></pre>`,
      `<p>Rewrite your solution without recursion: an <code>ArrayDeque</code> used as a stack of frames, each holding a node and the largest value above it (a <code>record Frame(TreeNode node, int maxAbove)</code> reads well). Pop a frame, count the node if it is good, and push its children with the updated maximum. Run <code>DeepChain.java</code> again without <code>-Xss</code>, and run <code>P1448.java</code> to check that it still passes all 15 tests.</p><pre><code class="language-bash">java --source 21 DeepChain.java
java --source 21 P1448.java</code></pre>`,
      `<p>Plant a bug and let the stress test find it. In your recursive solution, pass only the parent's value down instead of the largest value on the path (the bug of P1448#w1), run the stress test, and trace the mismatch it reports by hand. Undo the change afterwards.</p><pre><code class="language-bash">java --source 21 StressP1448.java 1448 500</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle failures are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct recursive solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the same recursive solution in <code>DeepChain.java</code>:</p>
${term(DEEP_RECURSIVE)}
<p>Step 6, a solution with an explicit stack (<code>P1448.java</code> then ends with the same RESULT line as in step 4):</p>
${term(DEEP_LOOP)}
<p>Step 7, passing only the parent's value down:</p>
${term(PLANTED_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P1448 s0q0wqv1 15/15 111111111111111 06a6ek4</code>, and the stress test with <code>STRESS PASS P1448 500 seed 1448</code>; pasting the RESULT line on the P1448 page records the attempt as passed locally. In step 5, a recursive solution must print <code>StackOverflowError</code> for exactly one of the four counts, the main thread on 100 000 stations, and 100000 for it once <code>-Xss64m</code> enlarges the main thread's stack; that is the difference between the course harness and a judge that keeps the default. In step 6 all four counts must be correct without <code>-Xss</code>. In step 7, trace <code>[0, 1, -2, null, null, null, -2, 1]</code>: the root 0 and its child 1 are good; the right child −2 is not, because 0 lies above it; its child −2 compares only with its parent −2 and is wrongly counted, although 0 above it is larger; the bottom 1 is good. The brute force says 3, the planted bug 4.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "P1448.java:646: error: class, interface, enum, or record expected, pointing at an import line, then error: compilation failed", fix: "You pasted import lines at the bottom of the file, after other classes. Paste only class Solution; the harness already imports java.util.*. In DeepChain.java, write java.util.ArrayDeque in full or move the import to the top of the file." },
      { problem: "Test 14 reports TLE (stopped after 1000 ms) and the RESULT line reads 14/15 111111111111101 14onrgx.", fix: "Your solution scans the whole path above every node, O(n · h): about 5 · 10⁹ steps on the chain of 10⁵ nodes. Pass the largest value above as a parameter instead, one comparison per node." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>DeepChain.java</code>: swapping in any recursive tree solution tells you at once whether it survives a chain of 10⁵ nodes on the default stack.</p>`,
    reflection: "Your recursive solution passed the harness, which runs on a 64 MB stack, but overflowed on the default stack. In an interview or on a judge whose stack you do not know, how would you decide between the recursive and the explicit-stack version, and what would you say aloud about it?"
  },

  summary: `<p><b>Trees and recursion (14.1).</b> Write what a call returns for one subtree; the base case is <code>null</code>, not the leaf; trust both calls; combine. Height in edges (null −1) or in nodes (null 0): pick one. 2n + 1 calls, O(n) time; O(h) stack, log n balanced, n for a chain. Java's default stack (1 MB on Linux/x64) overflows on a chain of 10⁵; the harness uses 64 MB; a judge may not.</p>
<p><b>Traversals (14.2).</b> Pre, in and post differ only in where the visit sits. Loops with <code>ArrayDeque</code>: preorder pushes right then left; inorder pushes the left spine and visits on pop, while <code>node != null || !stack.isEmpty()</code>; postorder peeks and uses a <code>last</code> pointer or reverses a node-right-left preorder. Morris: O(1) memory with temporary threads.</p>
<p><b>Level order (14.3).</b> Offer the root; each round, freeze <code>size</code>, poll that many, offer children. Variations change only what a round records: zigzag, right view, averages, minimum depth (stop early). Width: heap indices, re-based per level. Next pointers: walk the linked level above.</p>
<p><b>Top-down and bottom-up (14.4).</b> Ancestors' facts come down as parameters, subtree facts go up as return values, and a path that bends at a node goes into a field: return one arm, record left + right. Copy a shared path list when storing it and undo it on the way back. Recomputing below every node is O(n²) on a chain.</p>
<p><b>Construction and serialisation (14.5).</b> Preorder gives roots, inorder splits them (index map, shared cursor, left first). Serialise in preorder with <code>#</code> for null: 2n + 1 tokens, and <code>read()</code> consumes exactly one subtree. Flatten returns its tail.</p>
<p><b>Ancestors and distances (14.6).</b> <code>lca</code> reports null, a target or the junction; both sides non-null means split here. Distance = depth(p) + depth(q) − 2 · depth(lca). Distance k: parent map, rounds, seen set. Downward path sums: prefix sums of the current path in a map, seeded with 0, looked up before inserting, removed on exit, in <code>long</code>.</p>
<p><b>Tree DP (14.7).</b> Return one best value per state of the subtree's root: (skip, take) for 337, three coverage states for 968, one arm plus a global starting at <code>Integer.MIN_VALUE</code> for 124. Check states against a brute force; evaluate in reverse level order for deep trees.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant or contract</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>A whole-tree quantity built from the two subtrees' answers</td><td>Bottom-up recursion, null as the base case</td><td>solve(node) answers for node's subtree</td><td>O(n), O(h) stack</td></tr>
<tr><td>Values in pre-, in- or postorder; sorted keys of a search tree; an iterator</td><td>Recursion, or an ArrayDeque stack</td><td>Each stacked node waits for its visit and its right side (inorder)</td><td>O(n), O(h)</td></tr>
<tr><td>Level by level, side views, zigzag, width, shallowest leaf</td><td>Queue with frozen level sizes</td><td>At a round's start the queue holds one whole level</td><td>O(n), O(width)</td></tr>
<tr><td>A condition on the path from the root</td><td>Top-down parameter</td><td>The parameter summarises root .. parent</td><td>O(n)</td></tr>
<tr><td>Longest or heaviest path anywhere</td><td>Return an arm, keep the bend in a field</td><td>best ≥ every path bending at a finished node</td><td>O(n)</td></tr>
<tr><td>Rebuild from two traversals; serialise</td><td>Index map and shared cursor; preorder with # markers</td><td>build(lo, hi) consumes exactly its subtree</td><td>O(n)</td></tr>
<tr><td>Lowest common ancestor</td><td>Report recursion</td><td>null, a target, or the junction</td><td>O(n), or O(log n) per query with lifting</td></tr>
<tr><td>Distance k, spreading through parents</td><td>Parent map, then rounds with a seen set</td><td>Round d holds the nodes at distance d</td><td>O(n)</td></tr>
<tr><td>Downward paths with sum k, starting anywhere</td><td>Prefix sums of the current path in a map</td><td>Map = prefixes of root .. parent, plus 0</td><td>O(n) expected</td></tr>
<tr><td>Choose nodes with a rule between neighbours</td><td>Tree DP with states</td><td>One best value per state of the root</td><td>O(n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// bottom-up: what does this call return?
int solve(TreeNode node) { if (node == null) return 0; return 1 + solve(node.left) + solve(node.right); }

// inorder with a stack
while (node != null || !stack.isEmpty()) {
    while (node != null) { stack.push(node); node = node.left; }
    node = stack.pop(); out.add(node.val); node = node.right;
}

// level order
while (!queue.isEmpty()) { int size = queue.size(); for (int k = 0; k &lt; size; k++) { /* poll, record, offer children */ } }

// global answer: return an arm, record the bend
int arm(TreeNode n) { if (n == null) return 0; int l = arm(n.left), r = arm(n.right); best = Math.max(best, l + r); return 1 + Math.max(l, r); }

// lowest common ancestor
if (node == null || node == p || node == q) return node;
TreeNode l = lca(node.left, p, q), r = lca(node.right, p, q);
return l != null &amp;&amp; r != null ? node : l != null ? l : r;

// tree DP with two states
Plan l = plan(node.left), r = plan(node.right);
return new Plan(l.best() + r.best(), node.val + l.skip() + r.skip());</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Base case <code>null</code>, not the leaf; say whether height counts edges or nodes.</li>
<li>Recursion depth is the height: a chain of 10⁵ overflows the default stack (1 MB on Linux/x64); the harness has 64 MB, a judge may not.</li>
<li><code>ArrayDeque</code>: <code>push</code>/<code>pop</code>/<code>peek</code> at the head, <code>offer</code>/<code>poll</code> for a queue; no <code>null</code> elements.</li>
<li>Level loop: read <code>size</code> once; zigzag reverses the output, never the queue.</li>
<li>Global answers: return the arm, not the bend; reset the field; <code>int</code> parameters are copies.</li>
<li>Serialising: a separator, a marker that is not a value, <code>#</code> for the empty tree; <code>split</code> drops trailing empty tokens.</li>
<li>Distance k: mark seen when queuing. Prefix sums: seed 0, look up before inserting, remove on exit, <code>long</code>.</li>
<li>Tree DP: <code>best = Integer.MIN_VALUE</code> when values can be negative; a skipped node's children are free.</li>
</ul>`,

  references: [
    { title: "Open Data Structures (Java), chapter 6: Binary Trees", url: "https://opendatastructures.org/ods-java/6_1_BinaryTree_Basic_Binary.html" },
    { title: "USACO Guide: Introduction to Tree Algorithms", url: "https://usaco.guide/silver/intro-tree" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapters 14 (tree algorithms) and 18 (tree queries)", url: "https://cses.fi/book/book.pdf" },
    { title: "CP-Algorithms: Lowest Common Ancestor, binary lifting", url: "https://cp-algorithms.com/graph/lca_binary_lifting.html" }
  ]
};
