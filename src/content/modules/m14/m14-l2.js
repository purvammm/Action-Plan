// Lesson 14.2 · Traversals. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m14-l2/.

// Diagram helpers: a tree in LeetCode's level order, drawn in in-order columns, one row per depth.
function shape(level) {
  if (!level.length || level[0] == null) return [];
  const mk = (val, depth) => ({ val, depth, left: null, right: null });
  const root = mk(level[0], 0), all = [root], queue = [root];
  for (let i = 1; i < level.length; i += 2) {
    const p = queue.shift();
    if (level[i] != null) { p.left = mk(level[i], p.depth + 1); all.push(p.left); queue.push(p.left); }
    if (i + 1 < level.length && level[i + 1] != null) { p.right = mk(level[i + 1], p.depth + 1); all.push(p.right); queue.push(p.right); }
  }
  let col = 0;
  (function walk(n) { if (!n) return; walk(n.left); n.col = col++; walk(n.right); })(root);
  return all;
}
function drawTree(level, o) {
  const all = shape(level), r = o.r || 17;
  const X = n => o.x + n.col * o.dx, Y = n => o.y + n.depth * o.dy;
  const edges = all.flatMap(n => [n.left, n.right].filter(Boolean).map(c => `<path class="ln" d="M ${X(n)} ${Y(n)} L ${X(c)} ${Y(c)}"/>`)).join("");
  const nodes = all.map(n => `<circle class="${o.cls ? o.cls(n.val) : "c-box"}" cx="${X(n)}" cy="${Y(n)}" r="${r}"/><text class="t" x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle">${n.val}</text>`).join("");
  return edges + nodes;
}
// A row of value boxes, with the values in hl highlighted.
const row = (x, y, vals, hl, w = 40) => vals.map((v, i) => `<rect class="${hl.includes(v) ? "c-hl" : "c-box"}" x="${x + i * (w + 4)}" y="${y}" width="${w}" height="28" rx="5"/><text class="t" x="${x + i * (w + 4) + w / 2}" y="${y + 19}" text-anchor="middle">${v}</text>`).join("");

const T = [50, 30, 70, 20, 40, null, 80];

export default {
  id: "m14-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l1", "m11-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A traversal visits every node of a tree once, in a fixed order. Preorder writes a node down before its two subtrees, inorder between the left and the right subtree, and postorder after both. Written recursively, the three are the same five lines with the "write it down" line in a different place. Written with a loop, they keep the nodes that are still waiting on a stack of their own, which is exactly what the recursion kept on the call stack.</p>`,
  analogy: {
    text: `<p>Trace the outline of a tree drawing with a pencil, starting just left of the root and keeping the tree on your right. The pencil passes each node three times: on its left side on the way down, underneath it between its two subtrees, and on its right side on the way back up. Preorder lists the nodes in the order of the first passes, inorder in the order of the second, postorder in the order of the third.</p>`,
    limit: `<p>The pencil does pass every node three times, and so does the recursion; the loop versions save work by deciding when to push and when to pop, and the walk says nothing about level order, which needs a queue instead (lesson 14.3).</p>`
  },
  how: `<p><b>Three orders, one walk.</b> Each recursive traversal checks for <code>null</code>, then does three things: visit the node, walk the left subtree, walk the right subtree. Only the position of the visit changes: first for preorder (node, left, right), in the middle for inorder (left, node, right), last for postorder (left, right, node). For the tree <code>[50, 30, 70, 20, 40, null, 80]</code> they give <code>50 30 20 40 70 80</code>, <code>20 30 40 50 70 80</code> and <code>20 40 30 80 70 50</code> (first diagram).</p>
<p><b>What does a traversal call return?</b> Nothing. Its job is a side effect: it appends its subtree's values to one list that is passed down to every call, an <i>accumulator</i> in the sense of lesson 4.2. The sentence is "<code>in(node, order)</code> appends the inorder of node's subtree to order". If you prefer each call to return its own list, the caller must use the returned lists; a call that creates a new list and ignores what its children return keeps only the root's value (P0094#w1). Returning lists also copies every value once per level when the caller concatenates, which is O(n²) on a chain, so pass one list down.</p>
<p><b>What each order is good for.</b> <i>Preorder</i> handles a node before anything below it: copying a tree, writing it out so it can be rebuilt (lesson 14.5), printing an indented outline, passing information down to the children (lesson 14.4). Inserting a search tree's preorder into an empty search tree rebuilds the same shape. <i>Inorder</i> lists a binary search tree in sorted order, which M15 uses to validate a search tree, find the kth smallest key and build an iterator. <i>Postorder</i> handles a node after everything below it: sizes, heights, deleting a tree, evaluating an expression tree, every bottom-up answer. The recursions of lesson 14.1 are postorder: they combine after both children have returned.</p>
<p><b>Preorder with a stack.</b> Push the root. While the stack is not empty, pop a node, visit it, then push its right child and then its left child, so that the left one comes off first. The stack is last in, first out, so pushing in the wrong order mirrors the left and right sides of the output (the first Try it task).</p>
<p><b>Inorder with a stack.</b> A node cannot be visited until its whole left subtree has been, so it has to wait. Start with <code>node = root</code>. Push nodes while walking left (the "left spine"); when <code>node</code> becomes <code>null</code>, pop the top: its left subtree is finished, so visit it and continue with <code>node = popped.right</code>. Stop when <code>node</code> is <code>null</code> and the stack is empty. Every node on the stack is waiting for two things, its own visit and then its right subtree (second diagram). The loop condition needs both parts, <code>node != null || !stack.isEmpty()</code>: with only the stack test the loop never starts, because the stack begins empty (the third Try it task). Recording a value when it is pushed instead of when it is popped gives preorder (P0094#w2).</p>
<p><b>Postorder with a stack.</b> Two ways. The first keeps a pointer <code>last</code> to the node visited most recently: push the left spine, then peek at the top; if it has a right child that is not <code>last</code>, its right subtree is not done, so go there; otherwise pop it, visit it and set <code>last</code> to it. The second runs a preorder that visits node, right, left (push left before right) and reverses the result, which <code>addFirst</code> on a deque does as it goes; it is simpler, but the output only exists once the whole walk is done.</p>
<p><b>ArrayDeque as a stack.</b> <code>push</code>, <code>pop</code> and <code>peek</code> all work at the head of the deque, while <code>add</code> and <code>offer</code> append at the tail. Mix <code>add</code> with <code>pop</code> and the deque behaves as a queue, so the first node in comes out first (P0094#w3). <code>ArrayDeque</code> also refuses <code>null</code>, so test a child before you push it. Prefer it to <code>java.util.Stack</code>, which is synchronised and extends <code>Vector</code>.</p>
<p><b>Why an explicit stack at all?</b> Both versions use O(h) memory for a tree of height h; the difference is where. The recursion uses the thread stack, 1 MB by default on Linux/x64, which a chain of 10⁵ nodes overflows (lesson 14.1). The <code>ArrayDeque</code> lives on the heap, which has hundreds of megabytes. An explicit stack can also stop in the middle and resume later, which an iterator needs: the search-tree iterator of M15 is this inorder loop cut into <code>next()</code> calls.</p>`,
  diagrams: [
    {
      id: "three-orders", title: "Three orders of one walk: where the root lands",
      alt: "The tree 50 with children 30 and 70; 30 has children 20 and 40; 70 has a right child 80. Beside it, three rows of boxes. Preorder: 50, 30, 20, 40, 70, 80, with 50 highlighted first. Inorder: 20, 30, 40, 50, 70, 80, with 50 highlighted in the middle; the tree is a search tree, so inorder is sorted. Postorder: 20, 40, 30, 80, 70, 50, with 50 highlighted last.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
${drawTree(T, { x: 26, y: 40, dx: 40, dy: 62, cls: v => v === 50 ? "c-hl" : "c-box" })}
<text class="t t-b" x="290" y="38">preorder: node, left, right</text>
${row(290, 48, [50, 30, 20, 40, 70, 80], [50])}
<text class="t t-b" x="290" y="108">inorder: left, node, right</text>
${row(290, 118, [20, 30, 40, 50, 70, 80], [50])}
<text class="t t-b" x="290" y="178">postorder: left, right, node</text>
${row(290, 188, [20, 40, 30, 80, 70, 50], [50])}
<text class="t-s" x="8" y="240">The root comes first, in the middle, last. This tree is a search tree, so its inorder is sorted.</text>
</svg>`
    },
    {
      id: "inorder-stack", title: "Inorder with a stack: every stacked node is waiting",
      alt: "The same tree just after the loop has pushed the left spine 50, 30, 20 and node has become null. The three nodes are highlighted. Beside the tree, the stack is drawn top first: 20, 30, 50. Each stacked node is waiting for its own visit and then for its right subtree: 20 waits for nothing on the right, 30 for 40, 50 for 70 and 80. The next steps are: pop 20, visit it, go right to null; pop 30, visit it, go right to 40 and push it.",
      svg: `<svg viewBox="0 0 640 270" xmlns="http://www.w3.org/2000/svg">
${drawTree(T, { x: 26, y: 40, dx: 40, dy: 62, cls: v => [50, 30, 20].includes(v) ? "c-hl" : "c-box" })}
<text class="t t-b" x="290" y="30">stack, top first</text>
<rect class="c-hl" x="290" y="42" width="56" height="30" rx="5"/><text class="t" x="318" y="62" text-anchor="middle">20</text>
<rect class="c-hl" x="290" y="76" width="56" height="30" rx="5"/><text class="t" x="318" y="96" text-anchor="middle">30</text>
<rect class="c-hl" x="290" y="110" width="56" height="30" rx="5"/><text class="t" x="318" y="130" text-anchor="middle">50</text>
<text class="t-s" x="360" y="62">visit 20, then its right: nothing</text>
<text class="t-s" x="360" y="96">visit 30, then its right: 40</text>
<text class="t-s" x="360" y="130">visit 50, then its right: 70, 80</text>
<text class="t" x="290" y="174">node = null: the left spine is pushed.</text>
<text class="t" x="290" y="198">Next: pop 20 and visit it; pop 30, visit it,</text>
<text class="t" x="290" y="222">then node = 40, which is pushed.</text>
<text class="t-s" x="8" y="258">A value is written when its node comes off the stack, never when it goes on.</text>
</svg>`
    }
  ],
  example: {
    title: "A train-number index in three orders, and a stress test of the loop versions",
    tabs: [
      { label: "Traversals.java", file: "practice/examples/m14-l2/Traversals.java",
        output: "preorder:  [12951, 12009, 11463, 12267, 12430, 22953, 22957]  stack agrees: true\ninorder:   [11463, 12009, 12267, 12430, 12951, 22953, 22957]  stack agrees: true\npostorder: [11463, 12430, 12267, 12009, 22957, 22953, 12951]  stack agrees: true\nrebuilt from preorder: same tree = true, height 4\nrebuilt from inorder:  same tree = false, height 7\n" },
      { label: "StackOrders.java", file: "practice/examples/m14-l2/StackOrders.java",
        output: "preorder, right pushed first:   1000 of 1000 agree\ninorder, left spine:            1000 of 1000 agree\npostorder, last-visited check:  1000 of 1000 agree\npostorder, reversed preorder:   1000 of 1000 agree\nplanted bug, left pushed first: 303 of 1000 agree\n  first mismatch, trial 2: expected [1, 2, 3, 4, 5, 6], got [1, 5, 6, 2, 3, 4]\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. <code>Traversals</code> builds Rail Saathi's index by inserting seven train numbers into a search tree, prints the three orders, and checks each stack version against its recursion. Inserting the preorder again rebuilds the same tree; inserting the sorted inorder builds a chain of height 7, the skewed shape of lesson 14.1. <code>StackOrders</code> uses the recursive versions as the oracle for 1 000 random trees from seed 14, as the course harness does with a brute force. The planted bug agrees on 303 trees: exactly those in which no node has two children, so tests made only of chains would have passed it.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>This iterative preorder pushes the left child before the right one. The tree is 1 with children 2 and 3, and 2 has children 4 and 5. What does it return?</p><pre><code>while (!stack.isEmpty()) {
    TreeNode node = stack.pop();
    order.add(node.val);
    if (node.left != null) stack.push(node.left);
    if (node.right != null) stack.push(node.right);
}</code></pre>`,
      answer: "[1, 3, 2, 5, 4]", accept: ["[1, 3, 2, 5, 4]", "1, 3, 2, 5, 4", "1 3 2 5 4", "[1,3,2,5,4]"],
      explain: `<p>After 1, the stack holds 3 on top of 2, so 3 is visited next. Then 2 comes off and pushes 4 and 5, and 5 comes out before 4: <code>[1, 3, 2, 5, 4]</code>. That is node, right, left, a mirrored preorder; the correct order is <code>[1, 2, 4, 5, 3]</code>. <code>PushOrder.java</code> prints the result.</p>` },
    { type: "choose", q: `<p>Rail Saathi prints its network as an indented outline: every junction on its own line, above the lines that branch off it, indented by its depth. Which traversal fits?</p>`,
      options: [
        { t: "Preorder, passing the depth down as a parameter", ok: true, why: "A node is printed before its subtrees, so each junction appears above everything below it, and the depth parameter gives the indent." },
        { t: "Inorder", ok: false, why: "The left subtree would be printed before its own junction, so branches would appear above the junction they leave." },
        { t: "Postorder", ok: false, why: "Every junction would come after everything below it: the outline would be upside down." },
        { t: "Level order", ok: false, why: "It lists all junctions of one depth together, so a branch would be separated from the junction it belongs to." }
      ] },
    { type: "fixbug", q: `<p>This iterative inorder returns <code>[]</code> for every tree, for example <code>[2, 1, 3]</code>. Fix the outer loop's condition.</p>`,
      code: "TreeNode node = root;\nwhile (!stack.isEmpty()) {\n    while (node != null) { stack.push(node); node = node.left; }\n    node = stack.pop();\n    order.add(node.val);\n    node = node.right;\n}",
      answer: "while (node != null || !stack.isEmpty()) {",
      accept: ["while (node != null || !stack.isEmpty()) {", "while (node != null || !stack.isEmpty())", "node != null || !stack.isEmpty()", "while (!stack.isEmpty() || node != null) {", "!stack.isEmpty() || node != null"],
      explain: `<p>Work can wait in two places: in <code>node</code>, the root of a subtree not yet started, and on the stack. At the start everything is in <code>node</code> and the stack is empty, so a test of the stack alone stops at once. Later the stack can be empty while <code>node</code> is a right subtree still to walk, as when the root has been visited and its right side remains. <code>InorderLoop.java</code> prints <code>buggy: []</code> and <code>fixed: [1, 2, 3]</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m14-l2/PushOrder.java", run: true, output: "[1, 3, 2, 5, 4]\n" },
    { file: "practice/examples/m14-l2/InorderLoop.java", run: true, output: "buggy: []\nfixed: [1, 2, 3]\n" },
    { file: "practice/examples/m14-l2/Morris.java", run: true, output: "Morris inorder: [20, 30, 40, 50, 70, 80]  matches recursion: true\ntree restored:  true  [50, 30, 70, 20, 40, null, 80]\n" }
  ],
  mistakes: [
    { mistake: `<p>A recursive traversal in which each call builds a new list and ignores the lists its children return.</p>`, fix: `<p>Only the root's value survives (P0094#w1 returns <code>[2]</code> for <code>[2, 1]</code>). Pass one list down and append to it, or use every returned list. Say what the call does: "appends the inorder of node's subtree to order".</p>` },
    { mistake: `<p>Recording a value when its node is pushed in the inorder loop.</p>`, fix: `<p>A node is pushed on the way down, before its left subtree, so recording it then gives preorder (P0094#w2). A stacked node stands for "this node, then its right subtree"; write its value when it is popped.</p>` },
    { mistake: `<p>Mixing the stack methods and the queue methods of <code>ArrayDeque</code>: <code>add</code> with <code>pop</code>, or <code>push</code> with <code>pollLast</code>.</p>`, fix: `<p><code>push</code>, <code>pop</code> and <code>peek</code> use the head; <code>add</code>, <code>offer</code> append at the tail. Choose one pair and keep it (P0094#w3 is <code>add</code> with <code>pop</code>, which turns the stack into a queue).</p>` },
    { mistake: `<p>Pushing the left child first in an iterative preorder.</p>`, fix: `<p>The stack is last in, first out, so the child pushed last comes out first. Push right, then left. A stress test against the recursion catches it, but only on trees where some node has two children.</p>` },
    { mistake: `<p>Pushing a <code>null</code> child onto an <code>ArrayDeque</code>.</p>`, fix: `<p><code>ArrayDeque</code> throws <code>NullPointerException</code> for <code>null</code> elements, so test <code>node.left != null</code> before pushing. A <code>LinkedList</code> would accept the <code>null</code> and fail one line later on <code>node.val</code>.</p>` }
  ],
  production: `<p>File systems are the everyday traversal. <code>find</code> lists a directory before its contents, a preorder, and <code>find -depth</code> switches to contents first, a postorder, because <code>rm -r</code> can only remove a directory once it is empty. Java's <code>Files.walkFileTree</code> gives you both hooks: <code>preVisitDirectory</code> runs before a directory's entries and <code>postVisitDirectory</code> after them, which is where code that deletes a directory tree does its work. Garbage collectors mark live objects with an explicit mark stack rather than recursion, because a chain of references can be millions of objects long. Compilers emit code for an expression in postorder, operands before the operator, which is reverse Polish notation and how a stack machine such as the JVM evaluates <code>a + b * c</code>. Database indexes read a range in key order by walking a B-tree's keys in order, the inorder of M15. In Rail Saathi the network outline is a preorder, the train-number index in sorted order an inorder, and closing branch lines for the night from the termini inwards a postorder.</p>`,
  deeper: `<p><b>Morris traversal: inorder with O(1) extra memory.</b> J. M. Morris (Information Processing Letters, 1979) removed the stack by borrowing the empty right pointers of the tree. At a node with a left subtree, find its inorder predecessor, the rightmost node of the left subtree. If that node's right pointer is <code>null</code>, point it at the current node (a temporary "thread") and go left. If it already points at the current node, you have come back through the thread: the left subtree is finished, so remove the thread, visit the node and go right. A node without a left subtree is visited at once. Each edge is walked a constant number of times, so it is O(n) time with O(1) extra memory, and the tree is restored at the end (<code>Morris.java</code> checks both). The price is that the tree is modified during the walk, so no other thread may read it meanwhile, and an exception in the middle leaves threads behind.</p>
<p><b>One loop for every order.</b> Push (node, not ready). When a frame that is not ready comes off, push its three parts in the reverse of the wanted order, with the node itself now marked ready; when a ready frame comes off, visit it. Changing one list changes the order (<code>anyOrder</code> in the template). It is longer than the three special loops but hard to get wrong.</p>
<p><b>Entry and exit times.</b> Number the nodes as a preorder first meets them, and record when each node's subtree is finished. A node's subtree is then exactly the nodes numbered from its entry time to its exit time, a contiguous range. That turns "sum over a subtree" into a range query on an array (CSES 1137, with a Fenwick tree in M24), and it is also how one can test "is u an ancestor of v" in O(1).</p>
<p><b>Which pairs of orders fix the tree?</b> Preorder with inorder, or postorder with inorder, determine a tree with distinct values (lesson 14.5). Preorder with postorder do not in general: <code>[1, 2]</code> and <code>[1, null, 2]</code> both have preorder 1 2 and postorder 2 1. They do when every node has 0 or 2 children; LeetCode 889 accepts any tree that fits both orders, and there is exactly one only in that case.</p>`,
  interview: {
    answer: `<p>"Recursively, inorder is three lines: left, visit, right, appending to one shared list. Iteratively, I simulate what the call stack would hold. I keep a current node and an ArrayDeque used as a stack. While the current node isn't null, I push it and go left, so the stack holds the left spine. When I fall off the left, I pop: that node's left subtree is finished, so I record its value and move to its right child. The loop runs while the current node isn't null or the stack isn't empty. The invariant is that every node on the stack is still waiting for two things, its own visit and then its right subtree, and the current node is the root of the next subtree to explore; that's why I record a value when it's popped, never when it's pushed. Each node is pushed once and popped once, so it's O(n) time, and the stack holds at most one node per level, O(h) space: log n when balanced, n for a chain. I'd test an empty tree, a single node, a left chain and a right chain, and compare against the recursive version on random trees."</p>`,
    followups: [
      { q: "Can you do it with O(1) extra memory?", a: "Yes, with Morris traversal: before going left, point the rightmost node of the left subtree back at the current node, follow that thread back up later and remove it. O(n) time and O(1) extra memory, but the tree is modified during the walk, so it is not safe while others read it." },
      { q: "How would you turn this into an iterator with next() and hasNext()?", a: "Keep the stack as a field. The constructor pushes the left spine from the root; next() pops a node, pushes the left spine of its right child and returns the value; hasNext() checks the stack. Each node is pushed once, so next() is O(1) amortised with O(h) memory (LeetCode 173)." }
    ]
  },
  recall: {
    line: "Pre: node, left, right. In: left, node, right. Post: left, right, node. Loop inorder: push the left spine, pop and visit, go right, while node != null || stack not empty.",
    cards: [
      { front: "Which cue points to inorder, and which to postorder?", back: "Inorder: a binary search tree read in sorted order (kth smallest, validation, an iterator). Postorder: a node needs its children's results first (sizes, heights, deleting, evaluating an expression)." },
      { front: "Invariant of the iterative inorder loop?", back: "Every node on the stack is waiting for its own visit and then its right subtree; node is the root of the next subtree to explore. Values are written when popped, never when pushed." },
      { front: "Time and extra space of an iterative traversal on a tree of height h?", back: "O(n) time: each node is pushed and popped once (ArrayDeque push and pop are amortised O(1)). O(h) space on the heap, which avoids the thread-stack limit." },
      { front: "Java pitfall: ArrayDeque methods in a stack-based traversal?", back: "push, pop and peek work at the head; add and offer at the tail. Mixing them turns the stack into a queue. ArrayDeque also throws NullPointerException on null, so check children before pushing." }
    ]
  },
  references: [
    { title: "Open Data Structures (Java), 6.1.2: Traversing binary trees", url: "https://opendatastructures.org/ods-java/6_1_BinaryTree_Basic_Binary.html" },
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" },
    { title: "Java SE 21 API: Files.walkFileTree (pre- and post-visit hooks)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/file/Files.html#walkFileTree(java.nio.file.Path,java.nio.file.FileVisitor)" }
  ],
  quick: [
    { type: "single", q: "In the iterative inorder loop, what does a node on the stack stand for?",
      options: [
        { t: "A node whose left subtree is being walked, still waiting for its own visit and then its right subtree", ok: true, why: "It was pushed on the way down the left spine; when it comes off, its left side is done, so it is visited and its right subtree comes next." },
        { t: "A node that has already been visited, waiting for its children", ok: false, why: "That is the preorder picture. In inorder a node is visited only when it comes off the stack." },
        { t: "A node whose two subtrees are both finished", ok: false, why: "That describes the moment a postorder visits a node; an inorder node waits only for its left side." },
        { t: "Any node of the current level", ok: false, why: "Levels belong to the queue of level order; the stack holds one path down the tree." }
      ] },
    { type: "short", q: "A tree has preorder 1 2 4 5 3 and inorder 4 2 5 1 3. Write its postorder, values separated by spaces.",
      answers: ["4 5 2 3 1", "4, 5, 2, 3, 1", "[4, 5, 2, 3, 1]", "45231"], why: "Preorder starts with the root 1. In inorder, 4 2 5 lie left of 1 and 3 right of it. The left part has preorder 2 4 5, so 2 is its root with 4 on the left and 5 on the right. Postorder: 4 5 2, then 3, then 1. Lesson 14.5 turns this into code." },
    { type: "single", q: "Why does the iterative preorder push the right child before the left child?",
      options: [
        { t: "The stack is last in, first out, so the child pushed last, the left one, is visited first", ok: true, why: "Preorder visits the left subtree before the right one; pushing left last puts it on top." },
        { t: "So that the right subtree is visited first", ok: false, why: "Preorder visits left before right; pushing right first achieves the opposite of this." },
        { t: "Because ArrayDeque.push adds at the tail", ok: false, why: "push adds at the head; that is why it behaves as a stack together with pop." },
        { t: "It does not matter; both orders give preorder", ok: false, why: "Pushing left first gives node, right, left, a mirrored preorder, on any tree where a node has two children." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The output is the values in preorder, inorder or postorder, or a statement that a node comes before or after its descendants",
      "A binary search tree read in sorted order: the kth smallest, validation, the next larger key",
      "The traversal must pause and resume: an iterator with next() and hasNext()",
      "The tree can be a chain of 10⁵ nodes and the recursion might overflow the stack"
    ],
    not: [
      "Not when the question is about levels, rows or distance from the root: a queue (14.3)",
      "Not when one root-to-leaf path is enough, as in a search tree lookup: walk down without a stack (M15)",
      "Not when each node needs its children's answers combined into a value: write the returning recursion of 14.1 and 14.4, which is a postorder anyway"
    ]
  },
  idea: "All three orders are one walk that differs in when a node is written down, and a loop with an explicit stack holds exactly the nodes the recursion would be waiting on.",
  invariant: "// order + inorder(node) + (each stacked s, top first: s, then inorder(s.right)) == inorder(root)",
  correctness: `<p><b>The iterative inorder, as a loop invariant.</b> Let "what is left" be the inorder of <code>node</code>'s subtree, followed, for each node s on the stack from the top down, by s and then the inorder of s's right subtree. Claim: <code>order</code> followed by what is left is always the inorder of the whole tree. <i>Initialisation:</i> <code>order</code> and the stack are empty and <code>node</code> is the root, so what is left is the whole inorder. <i>Maintenance, pushing:</i> when <code>node</code> is not <code>null</code>, its inorder is the inorder of its left subtree, then node, then the inorder of its right subtree; pushing node and moving to its left child rewrites exactly that, so what is left does not change. <i>Maintenance, popping:</i> when <code>node</code> is <code>null</code> its inorder is empty, so what is left begins with the top s and then the inorder of s's right subtree; appending s to <code>order</code> and setting <code>node = s.right</code> moves s from one side to the other. <i>Termination:</i> the loop stops when <code>node</code> is <code>null</code> and the stack is empty, so nothing is left and <code>order</code> is the whole inorder. Each node is pushed once, when the walk first reaches it, and popped once, so the loop ends after 2n stack operations.</p>
<p><b>Preorder.</b> Invariant: <code>order</code> followed by the preorders of the stacked subtrees, from the top down, is the preorder of the tree. Popping a node s and pushing its right child and then its left child replaces "the preorder of s's subtree" by "s, then the preorder of the left subtree, then that of the right one", which is its definition.</p>
<p><b>Postorder with <code>last</code>.</b> The top of the stack is visited only when it has no right child or its right child is <code>last</code>; in a postorder the node visited just before a node with a right subtree is the root of that right subtree, so at that moment both of its subtrees are complete. Otherwise the right subtree has not been entered yet, and the walk enters it with the top still waiting.</p>`,
  cost: `<p><b>Time.</b> Every node is pushed once and popped once, and every <code>peek</code> in the postorder loop either pops a node or moves into a right subtree, which happens once per node. <code>ArrayDeque.push</code>, <code>pop</code> and <code>peek</code> are amortised O(1), because the backing array doubles when full, and <code>ArrayList.add</code> is amortised O(1) too. Total O(n). <b>Space.</b> The stack holds at most one node per level of the path being explored, so O(h): O(log n) for a balanced tree and O(n) for a chain, on the heap rather than the thread stack. The result list is O(n), which the output needs anyway. The recursive versions use O(h) frames of the thread stack instead.</p>
<p><b>Returned lists.</b> A recursion that returns new lists and concatenates them copies each value once per ancestor, so O(n · h): O(n²) for a chain. One shared list keeps it O(n). <b>Morris.</b> O(n) time, because each edge is walked a constant number of times while finding predecessors, and O(1) extra memory.</p>`,
  template: {
    file: "practice/templates/m14-l2.java",
    varies: `<p>What varies between problems: the <b>visit</b> (append a value, compare with the previous value to check a search tree, count down to the kth node, print with an indent), whether the loop must <b>stop early</b> (kth smallest stops at k), and whether it must <b>pause</b> between values (an iterator keeps the stack as a field). For a deep tree on a judge's default stack, choose the loop.</p>`
  },
  trace: {
    widget: "tree", engine: "traversal",
    input: { tree: [50, 30, 70, 20, 40, null, 80], order: "post" },
    intro: `<p>This is the postorder loop with the <code>last</code> pointer. At every "go right, or visit the top" step, predict which of the two happens: the top's right subtree still needs a walk, or both of its subtrees are finished and it is written down. Watch 30 twice: the first time its right child 40 has not been visited; the second time <code>last</code> is 40. When you reach the end, press <b>Edit input</b>, set <code>order</code> to <code>pre</code> and run the same tree again: predict which child each pop pushes first.</p>`,
    second: { input: { tree: [6, 2, 8, 1, 4, null, 9, null, null, 3], order: "in" }, columns: ["node", "stack", "result"],
      intro: `<p>Now trace the inorder loop by hand for a second tree: 6 with children 2 and 8; 2 with children 1 and 4; 4 with a left child 3; 8 with a right child 9. Write a row after every push and every pop, with the stack written top first. Then check your table.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the iterative inorder",
    code: "List<Integer> order = new ArrayList<>();\nDeque<TreeNode> stack = new ArrayDeque<>();\nTreeNode node = root;\nwhile ([[1]]) {\n    while (node != null) {\n        [[2]];\n        node = node.left;\n    }\n    node = [[3]];\n    order.add(node.val);\n    node = [[4]];\n}\nreturn order;",
    blanks: [
      { answer: "node != null || !stack.isEmpty()", options: ["node != null || !stack.isEmpty()", "!stack.isEmpty()", "node != null && !stack.isEmpty()"], why: "Work waits in node or on the stack. Testing the stack alone never starts, because it begins empty; && stops as soon as either is exhausted, for example after the last pop with a right subtree still to walk." },
      { answer: "stack.push(node)", options: ["stack.push(node)", "stack.add(node)", "order.add(node.val)"], why: "push puts the node on top, where pop takes it. add appends at the tail, which with pop makes a queue; recording the value here gives preorder." },
      { answer: "stack.pop()", options: ["stack.pop()", "stack.peek()", "stack.pollLast()"], why: "pop removes the top. peek leaves it there, so it would be visited forever; pollLast takes the bottom of the stack, the oldest node." },
      { answer: "node.right", options: ["node.right", "node.left", "null"], why: "The popped node's left subtree is finished; its right subtree comes next. Setting null would skip every right subtree." }
    ]
  },
  ladder: {
    warmup: ["P0144"],
    core: ["P0094", "P0145"],
    stretch: ["P0173"],
    disguised: ["P0538"],
    deeper: [
      { title: "CSES 1137 Subtree Queries (entry and exit times)", url: "https://cses.fi/problemset/task/1137" },
      { title: "Codeforces 1006E Military Problem (preorder of a subtree)", url: "https://codeforces.com/problemset/problem/1006/E" }
    ]
  },
  bugs: [{ ref: "P0094#w1" }, { ref: "P0094#w2" }, { ref: "P0094#w3" }],
  whatIf: [
    { q: "What if the tree can be a chain of 10⁵ nodes and the judge runs on the default stack?", a: "The recursive traversal overflows the default thread stack. The loop with an ArrayDeque keeps the same O(h) nodes on the heap and passes; this is the main practical reason to know it." },
    { q: "What if you may use only O(1) extra memory?", a: "Morris traversal threads the tree through the empty right pointers of the inorder predecessors and removes the threads on the way, O(n) time. It changes the tree during the walk, so it is unsafe when other code reads the tree at the same time." },
    { q: "What if the values are needed one at a time, on request?", a: "Keep the stack as a field and cut the inorder loop at the visit: next() pops, pushes the left spine of the right child and returns. O(1) amortised per call and O(h) memory, the iterator of LeetCode 173." },
    { q: "What if every node also has a parent pointer?", a: "The walk can decide where to go from where it came from (parent, left child or right child), so it needs no stack and does not modify the tree: O(n) time and O(1) extra memory (Open Data Structures 6.1.2)." }
  ],
  contrast: {
    pattern: "tree-bfs",
    text: `<p><b>Stack or queue?</b> The same <code>ArrayDeque</code> gives both, and the methods decide. <code>push</code> with <code>pop</code> is last in, first out: the walk goes deep along one path before it comes back, which yields preorder, inorder and postorder. <code>offer</code> with <code>poll</code> is first in, first out: nodes come out in order of their depth, which is level order (lesson 14.3). The cue is in the question: "before or after its descendants", "sorted order" or "an iterator" point to a stack; "level", "row", "seen from the side" or "fewest steps from the root" point to a queue.</p>`
  }
};
