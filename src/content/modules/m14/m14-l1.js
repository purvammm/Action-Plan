// Lesson 14.1 · Trees and recursion. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m14-l1/.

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
  const nodes = all.map(n => {
    const note = o.note ? o.note(n.val) : "";
    return `<circle class="${o.cls ? o.cls(n.val) : "c-box"}" cx="${X(n)}" cy="${Y(n)}" r="${r}"/><text class="t" x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle">${n.val}</text>` +
      (note ? `<text class="t-s t-b" x="${X(n) + r + 3}" y="${Y(n) - r + 8}">${note}</text>` : "");
  }).join("");
  return edges + nodes;
}

const NET = [12, 7, 9, 3, 5, null, 4, null, null, 1];
const SIZES = { 12: 7, 7: 4, 9: 2, 3: 1, 5: 2, 4: 1, 1: 1 };

export default {
  id: "m14-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m04-l2", "m10-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A binary tree is a set of nodes in which every node has at most two children, a left one and a right one, and every node except the top one, the root, has exactly one parent. Tree code is nearly always recursive, and you write it by answering one question first: what does a call on a node return about the part of the tree below it? Answer it for the empty tree, trust the two calls on the children to keep the same promise, and combine their two answers with the node's own value.</p>`,
  analogy: {
    text: `<p>A head-count report in a company where every manager has at most two direct reports. To answer "how many people are in your part of the company?", a manager asks each direct report the same question, waits for both numbers, adds one for themselves and passes a single number up. Nobody needs a picture of the whole company: each person combines two answers and their own.</p>`,
    limit: `<p>A manager can ask both reports at the same time. A recursive call asks the left child, waits until that whole side has answered, and only then asks the right child, so the calls that are waiting pile up on the call stack, one for every level of the tree.</p>`
  },
  how: `<p><b>Vocabulary.</b> A <i>node</i> holds a value and two references, <code>left</code> and <code>right</code>, either of which may be <code>null</code>. An <i>edge</i> joins a parent to a child. The <i>root</i> is the only node without a parent, and a <i>leaf</i> is a node without children. The <i>subtree</i> of a node is the node together with everything below it, so every node is the root of its own subtree. The <i>ancestors</i> of a node are the nodes on the path from the root down to its parent, and its <i>descendants</i> are the other nodes of its subtree. A tree with n nodes has exactly n − 1 edges, because every node except the root has exactly one edge up to its parent. The <i>size</i> of a tree is its number of nodes.</p>
<p><b>Depth, height and two units.</b> The <i>depth</i> of a node is the number of edges from the root down to it, so the root has depth 0, and a <i>level</i> is the set of nodes with the same depth. The <i>height</i> of a node is the number of edges on the longest path from it down to a leaf. Textbooks such as Open Data Structures count edges, so a leaf has height 0 and the empty tree −1. LeetCode's "maximum depth" (104) counts <i>nodes</i> instead: a single node has depth 1 and the empty tree 0. Both units are fine; the bug is mixing them. Say the unit aloud before you write the base case: in edges, null gives −1; in nodes, null gives 0.</p>
<p><b>Shapes.</b> In a <i>full</i> binary tree every node has 0 or 2 children. In a <i>complete</i> one every level is full except possibly the last, which is filled from the left; that is the shape of a binary heap, stored in an array with the children of index i at 2i + 1 and 2i + 2 (lesson 12.1). In a <i>perfect</i> one every level is full, so height h in edges means 2<sup>h+1</sup> − 1 nodes. A <i>balanced</i> tree, in the sense of LeetCode 110 and AVL trees, has subtree heights that differ by at most 1 at every node, which keeps the height O(log n). In a <i>skewed</i> (degenerate) tree every node has at most one child, so it is a linked list with height n − 1. Level d holds at most 2<sup>d</sup> nodes, so n nodes need height at least ⌊log₂ n⌋ and can reach n − 1. Some books say "full" for what is called perfect here, so read the definition a problem gives.</p>
<p><b>TreeNode and the test format.</b> LeetCode's <code>TreeNode</code> has an <code>int val</code>, the two references and three constructors (no arguments, a value, a value and two children); it appears in every stub of this module. It is a plain binary tree, not a search tree, so a value says nothing about where its node is. Tests write a tree in <i>level order</i>: the values level by level and left to right, <code>null</code> for a missing child, nothing for the children of a missing node, and no trailing <code>null</code>s. <code>[1, null, 2]</code> is a root 1 with only a right child 2, and <code>[]</code> is the empty tree.</p>
<p><b>What does this call return?</b> Before you write a tree method, write one sentence that says what a call on a node returns about that node's subtree, and what it returns for <code>null</code>. For the stations of a network: "<code>size(node)</code> returns the number of nodes in node's subtree, and 0 for the empty subtree." The code follows the sentence. The base case is the empty subtree; the two recursive calls answer the same question for the children; one line combines them: <code>return 1 + size(node.left) + size(node.right);</code>. This is the inductive step of lesson 4.2: each child's subtree is strictly smaller, so if the calls on the children keep the promise, this call keeps it too. Nearly every method in this module has this shape, and what changes is the sentence, the base value and the combining line.</p>
<p><b>The empty tree is the base case, not the leaf.</b> A leaf is a node whose two subtrees are empty, and the general case already handles it: <code>size</code> of a leaf is 1 + 0 + 0. A method that stops only at leaves still calls itself on the missing child of a node with one child, and <code>node.left</code> on <code>null</code> throws a <code>NullPointerException</code> (P0104#w1). An extra leaf case is fine when the null case comes first, as in <code>termini</code> in the worked example.</p>
<p><b>Mirror (LeetCode 226).</b> "<code>mirror(node)</code> swaps left and right everywhere in node's subtree and returns its root." Mirror both children, then hang each on the opposite side. Read both children into local variables first: <code>node.left = mirror(node.right); node.right = mirror(node.left);</code> reads <code>node.left</code> after it has been replaced, so one subtree lands on both sides and the other is lost (the first Try it task).</p>
<p><b>Same tree (100).</b> "<code>same(a, b)</code> returns true when the two subtrees have the same shape and the same values." If either one is <code>null</code>, they are equal only when both are, which <code>return a == b;</code> says in one line. Otherwise the values must be equal and both pairs of children must be the same. <code>&amp;&amp;</code> stops at the first difference, so the method returns as soon as it finds one.</p>
<p><b>Subtree (572).</b> "<code>contains(root, part)</code> returns true when some node of root's tree, with everything below it, is an exact copy of part." That is <code>same(root, part)</code>, or the same question asked of the left child, or of the right child. Two cautions. A copy of only the top of a subtree does not count: in the worked example <code>[7, 3, 5]</code> is not contained, because in the network 5 has a child 1. And the recursive calls must ask <code>contains</code> again, not <code>same</code>, or only the top two levels are searched (the third Try it task).</p>
<p><b>What it costs, and the stack.</b> Each of these methods calls itself on every node and on every null child. A tree of n nodes has n + 1 null children, so there are 2n + 1 calls of O(1) work each: O(n) time. <code>contains</code> can start <code>same</code> from each of the n nodes, and each run can compare up to m nodes of part, so it costs O(n · m) in the worst case. The extra space is the call stack: a call stays on it while it waits for a child, so the deepest pile of frames is one more than the height (the last frame is the call on <code>null</code>). That is O(log n) for a balanced tree and O(n) for a chain (third diagram).</p>
<p><b>Deep trees and the Java stack.</b> Every Java thread has a stack of fixed size. The <code>java</code> documentation lists the default as 1024 KB on Linux/x64 and macOS/x64 and 2048 KB on ARM64, and says that on Windows it depends on the system; <code>java -XX:+PrintFlagsFinal -version</code> shows it as <code>ThreadStackSize</code>, in kilobytes, which is 1024 on the Linux/x64 machine that recorded this course's runs. A chain of 100 000 nodes needs 100 000 nested calls, more than that stack holds, so the recursion throws <code>StackOverflowError</code> (the second tab of the worked example). The course harness runs your method on a thread with a 64 MB stack, so a recursive solution passes its tests on a chain of 10⁵ nodes; an online judge may run your code on the default stack, where the same solution can fail. When the constraints allow a deep chain, either keep the pending work in an <code>ArrayDeque</code> on the heap (lesson 14.2) or say that you rely on a large stack.</p>`,
  diagrams: [
    {
      id: "vocabulary", title: "One tree, its vocabulary and its two height units",
      alt: "The branch-line network of the worked example: root 12 at depth 0; its children 7 and 9 at depth 1; 3 and 5 below 7 and 4 below 9 at depth 2; 1 below 5 at depth 3. The root is highlighted and the leaves 3, 1 and 4 are marked. A dashed box surrounds 7, 3, 5 and 1, the subtree of 7. The notes say: root 12; leaves 3, 1, 4; size 7 nodes; 6 edges, n − 1; height 3 edges; LeetCode's maximum depth 4 nodes.",
      svg: `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
<rect class="ln-dash" x="74" y="72" width="258" height="168" rx="14"/>
<text class="t-s" x="82" y="234">subtree of 7</text>
${[0, 1, 2, 3].map(d => `<text class="t-s" x="8" y="${44 + d * 58}">depth ${d}</text>`).join("")}
${drawTree(NET, { x: 100, y: 40, dx: 50, dy: 58, cls: v => v === 12 ? "c-hl" : [3, 1, 4].includes(v) ? "c-alt" : "c-box" })}
<text class="t t-b" x="440" y="54">root: 12</text>
<text class="t" x="440" y="82">leaves: 3, 1, 4</text>
<text class="t" x="440" y="110">size: 7 nodes</text>
<text class="t" x="440" y="138">edges: 6 (n − 1)</text>
<text class="t" x="440" y="166">height: 3 edges</text>
<text class="t" x="440" y="194">LeetCode depth: 4 nodes</text>
<text class="t-s" x="8" y="272">Depth counts edges down from the root; height counts edges down to the deepest leaf.</text>
</svg>`
    },
    {
      id: "answers-flow-up", title: "What each call returns: sizes flow up from the leaves",
      alt: "The same tree with the answer of size written beside every node: 12 returns 7, 7 returns 4, 9 returns 2, 3 returns 1, 5 returns 2, 4 returns 1 and 1 returns 1. Node 7 and its children 3 and 5 are highlighted. The text below says that size(7) = 1 + size(3) + size(5) = 1 + 1 + 2 = 4, that every missing child returns 0, and that a call answers only after both of its children have answered.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${drawTree(NET, { x: 100, y: 40, dx: 50, dy: 58, cls: v => v === 7 ? "c-hl" : [3, 5].includes(v) ? "c-alt" : "c-box", note: v => "= " + SIZES[v] })}
<text class="t t-b" x="440" y="54">size(node) returns</text>
<text class="t" x="440" y="78">the number of nodes</text>
<text class="t" x="440" y="102">in node's subtree;</text>
<text class="t" x="440" y="126">size(null) = 0</text>
<text class="t t-b" x="20" y="252">size(7) = 1 + size(3) + size(5) = 1 + 1 + 2 = 4</text>
<text class="t-s" x="20" y="276">A call answers only after both children have answered, so the numbers appear from the</text>
<text class="t-s" x="20" y="292">leaves upwards. Every missing child is a call on null that returns 0 at once.</text>
</svg>`
    },
    {
      id: "stack-depth", title: "The recursion is as deep as the tree is tall",
      alt: "Two trees with seven nodes each. Left, a perfect tree: 4 at the root, 2 and 6 below it, 1, 3, 5 and 7 at the bottom; its longest path from the root, 4 to 2 to 1, is highlighted, and the note says height 2 edges, at most 4 frames on the stack including the call on null. Right, a chain in which every node has only a left child, 7 down to 1; the whole chain is highlighted and the note says height 6 edges, up to 8 frames. A chain of 100 000 nodes needs 100 000 frames, which overflows Java's default thread stack, 1 MB on Linux/x64.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="30" y="22">Balanced: O(log n) frames</text>
${drawTree([4, 2, 6, 1, 3, 5, 7], { x: 40, y: 60, dx: 36, dy: 56, r: 15, cls: v => [4, 2, 1].includes(v) ? "c-hl" : "c-box" })}
<text class="t-s" x="30" y="214">height 2 edges: at most 4 frames</text>
<text class="t-s" x="30" y="230">(3 nodes on the path + the call on null)</text>
<text class="t t-b" x="350" y="22">Chain: O(n) frames</text>
${drawTree([7, 6, null, 5, null, 4, null, 3, null, 2, null, 1], { x: 380, y: 44, dx: 30, dy: 27, r: 12, cls: () => "c-hl" })}
<text class="t-s" x="350" y="230">height 6 edges: up to 8 frames</text>
<text class="t t-b" x="30" y="272">A chain of 100 000 nodes needs 100 000 frames, more than 1 MB holds.</text>
<text class="t-s" x="30" y="292">The course harness gives your method a 64 MB stack; a judge may not.</text>
</svg>`
    }
  ],
  example: {
    title: "Branch lines out of a hub, and how deep a recursion can go",
    tabs: [
      { label: "BranchLines.java", file: "practice/examples/m14-l1/BranchLines.java",
        output: "network:   [12, 7, 9, 3, 5, null, 4, null, null, 1]\nstations:  7\nboardings: 41 hundred a day\ntermini:   3\nsame as the depot's copy: true\nafter one change:         false\ncontains [9, null, 4]: true\ncontains [7, 3, 5]:    false\nmirrored:  [12, 9, 7, 4, null, 5, 3, null, null, null, 1]\n" },
      { label: "DeepChain.java", file: "practice/examples/m14-l1/DeepChain.java",
        output: "chain of   1,000: main thread 1000               64 MB thread 1000    loop 1000\nchain of 100,000: main thread StackOverflowError 64 MB thread 100000  loop 100000\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. In <code>BranchLines</code> every method opens with the sentence that says what it returns; <code>mirror</code> changes the tree in place, so it runs last. <code>[7, 3, 5]</code> is not contained because the network's 5 has a child 1, and a subtree means a node with everything below it. In <code>DeepChain</code> the main thread's default stack, 1 MB on Linux/x64, overflows on a chain of 100 000 stations, while a thread with a 64 MB stack, the size the course harness uses, and the loop with an <code>ArrayDeque</code> both count it. Exactly where the overflow starts depends on the frame size, which changes when the JIT compiles the method, so treat any precise limit as an estimate; 100 000 is far past it.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>This mirror assigns the children directly: <code>node.left = mirrorBuggy(node.right); node.right = mirrorBuggy(node.left);</code>. What does it return for the tree <code>[1, 2, 3]</code>, written in level order?</p>`,
      answer: "[1, 3, 3]", accept: ["[1, 3, 3]", "1, 3, 3", "[1,3,3]", "1 3 3"],
      explain: `<p>The first line mirrors the leaf 3, which stays 3, and hangs it on the left, replacing 2. The second line then reads <code>node.left</code>, which is now 3, mirrors it again and hangs it on the right as well. The same node 3 sits on both sides and 2 is lost: <code>[1, 3, 3]</code>. The fixed version reads both children into locals first and returns <code>[1, 3, 2]</code>. <code>MirrorBug.java</code> prints both lines.</p>` },
    { type: "choose", q: `<p>You are writing <code>sum(node)</code>, which returns the total of the values in node's subtree. Which base case is right?</p>`,
      options: [
        { t: "if (node == null) return 0;", ok: true, why: "The empty subtree has total 0, and the general case handles every node, leaves included: a leaf returns val + 0 + 0." },
        { t: "if (node.left == null && node.right == null) return node.val;", ok: false, why: "A node with exactly one child still calls sum on its missing side, and node.left on null throws a NullPointerException; the empty tree crashes at once." },
        { t: "if (node == null) return node.val;", ok: false, why: "node is null on that line, so reading node.val throws a NullPointerException." },
        { t: "Both a null check and a leaf check, or leaves are counted twice", ok: false, why: "The null check alone is enough, and nothing is counted twice without the leaf check. A leaf check is an optional shortcut." }
      ] },
    { type: "fixbug", q: `<p>This check returns <code>false</code> for the network <code>[12, 7, 9, 3, 5, null, 4, null, null, 1]</code> and the part <code>[5, 1]</code>, although station 5 with its branch to 1 is in the network. Fix the return line.</p>`,
      code: "static boolean contains(TreeNode root, TreeNode part) {\n    if (root == null) return false;\n    return same(root, part) || same(root.left, part) || same(root.right, part);\n}",
      answer: "return same(root, part) || contains(root.left, part) || contains(root.right, part);",
      accept: ["return same(root, part) || contains(root.left, part) || contains(root.right, part);", "return same(root, part) || contains(root.left, part) || contains(root.right, part)", "same(root, part) || contains(root.left, part) || contains(root.right, part)"],
      explain: `<p>The children must be asked the whole question again, not compared once. With <code>same</code> on the children only the root and its two children are tried as starting points, and 5 sits two levels down. <code>ContainsBug.java</code> prints <code>buggy: false</code> and <code>fixed: true</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m14-l1/MirrorBug.java", run: true, output: "buggy: [1, 3, 3]\nfixed: [1, 3, 2]\n" },
    { file: "practice/examples/m14-l1/ContainsBug.java", run: true, output: "buggy: false\nfixed: true\n" }
  ],
  mistakes: [
    { mistake: `<p>Making the leaf the only base case: <code>if (node.left == null &amp;&amp; node.right == null) return 1;</code>.</p>`, fix: `<p>A node with one child still calls the method on its missing side and crashes on <code>null</code> (P0104#w1 fails on <code>[1, 2]</code>). Start with <code>if (node == null)</code>; the leaf is then an ordinary node whose children both return the empty answer.</p>` },
    { mistake: `<p>Mixing the two units of height: edges in one place and nodes in another.</p>`, fix: `<p>Write the unit next to the base case. Counting nodes, <code>null</code> returns 0 and a leaf 1; counting edges, <code>null</code> returns −1 and a leaf 0. LeetCode 104 wants nodes; a diameter is measured in edges. P0104#w2 returns −1 for the empty tree because it counts edges.</p>` },
    { mistake: `<p>Overwriting a child before reading it, as in <code>node.left = mirror(node.right); node.right = mirror(node.left);</code>.</p>`, fix: `<p>Read both children into local variables, then assign. When an assignment changes a field that a later line reads, ask what that field holds at that moment.</p>` },
    { mistake: `<p>Treating a match of the top part as a subtree, or calling <code>same</code> instead of <code>contains</code> on the children.</p>`, fix: `<p>A subtree is a node with everything below it, so <code>same</code> must reach <code>null</code> on both sides together. The search over starting points must recurse with the search itself, <code>contains(root.left, part)</code>.</p>` },
    { mistake: `<p>Comparing nodes with <code>==</code> when the question is about values.</p>`, fix: `<p><code>a == b</code> is true only when both references point to the same object. Two trees built separately with the same values have different nodes, so <code>same</code> compares <code>a.val == b.val</code> and uses <code>a == b</code> only when at least one side is <code>null</code>.</p>` }
  ],
  production: `<p>Recursions that ask the children and combine run wherever software has nested structure. A compiler parses source code into an abstract syntax tree; an arithmetic expression becomes a binary tree, and evaluating or type-checking it is a post-order recursion in which each call returns the value or the type of its subtree. Disk-usage tools such as <code>du</code> compute a directory's size from its children's sizes, which is <code>size</code> on a tree with many children per node. Git stores each directory as a tree object whose id is a hash of its entries, including the ids of its subdirectories, so two directories with the same id hold the same files: <code>same</code> in O(1), which lets Git skip unchanged directories when it compares commits (a Merkle tree). Deep nesting is a real failure mode: a recursive parser uses one stack frame per level, which is why CPython stops recursion at 1 000 levels by default and why Jackson, the JSON library most Java services use, rejects documents nested more than 1 000 levels deep by default since version 2.15, so that a hostile document of nested brackets cannot overflow the stack. In Rail Saathi, totals for a zone hierarchy (revenue, staff, passengers) are bottom-up sums such as <code>boardings</code>.</p>`,
  deeper: `<p><b>Structural induction.</b> Every proof in this module has the same skeleton: show the contract for the empty tree, assume it for the two subtrees of a node (each has fewer nodes), and show it for the node. Because sizes are non-negative integers that drop with every call, the recursion ends and the induction covers every tree.</p>
<p><b>How many shapes?</b> The number of binary tree shapes with n nodes is the Catalan number C<sub>n</sub> = (2n)! / ((n + 1)! · n!): 1, 1, 2, 5, 14, 42 for n = 0 to 5. Trying shapes is hopeless; one visit per node is the cost to aim for.</p>
<p><b>Subtree in O(n + m).</b> Write both trees in preorder with a marker for every null child and a separator before every value, such as <code>,12,7,3,#,#,5,…</code>. Then part is a subtree exactly when its string occurs inside the network's string, and KMP or the Z-function (M26) finds it in O(n + m). The separator matters: without it the value 2 would match inside 12. Another way gives each distinct subtree an id from a <code>HashMap</code> keyed by (left id, value, right id), so that equal subtrees get equal ids in O(n) expected time, as in LeetCode 652.</p>
<p><b>No tail calls in Java.</b> Some languages turn a call in tail position into a jump, so a walk down a chain needs constant stack. The JVM does not do this, so even a "tail-recursive" walk keeps one frame per node, and only a loop makes it constant-space.</p>
<p><b>Counting a complete tree in O(log² n).</b> In a complete tree, if a subtree's leftmost and rightmost depths are equal, the subtree is perfect and has 2<sup>h</sup> − 1 nodes (h in nodes) without visiting them. Otherwise recurse into both children; one of them is always perfect, so each level costs one O(log n) depth measurement (LeetCode 222).</p>`,
  interview: {
    answer: `<p>"For tree questions I first say what my recursive function returns for one subtree. Here I'd write two. same(a, b) returns true when two subtrees have the same shape and values: if either is null they're equal only if both are; otherwise the values match and both pairs of children are the same. Then contains(root, sub) returns true when some node of root's tree, with everything below it, is a copy of sub: that's same(root, sub), or contains on the left child, or contains on the right child. My base case is the empty tree, not the leaf, so a node with one child is safe. Correctness is induction on the size: each child's subtree is smaller, so I can trust its answer. The cost is O(n times m) in the worst case, because same can compare up to m nodes from each of the n starting nodes, and the extra space is the recursion depth, the height: log n when balanced, n for a chain. If the tree can be a chain of 10 to the 5 nodes, I'd point out that the recursion can overflow Java's default stack, and that serialising both trees and using string matching brings it down to O(n + m)."</p>`,
    followups: [
      { q: "What if the tree is a chain of 10⁵ nodes?", a: "The recursion is 10⁵ frames deep, which overflows Java's default thread stack, 1 MB on Linux/x64. I'd keep the pending nodes in an ArrayDeque used as a stack, which lives on the heap, or run on a thread created with a larger stack size if the platform allows it." },
      { q: "Can you check for a subtree faster than O(n · m)?", a: "Yes. Serialise both trees in preorder with a null marker and a separator before each value, then look for one string inside the other with KMP, O(n + m). Or give every subtree a hash built from its children's hashes and compare hashes, confirming real equality on a match." }
    ]
  },
  recall: {
    line: "Say what a call returns for one subtree; return it for null; trust the two calls; combine. O(n) time, O(height) stack: log n balanced, n for a chain.",
    cards: [
      { front: "Which cue says 'write a recursion that returns something about a subtree'?", back: "A question about the whole tree that you could answer if someone gave you the same answer for the left and the right subtree: sizes, sums, heights, mirror images, equality, containment." },
      { front: "The contract of size(node), and the line it gives you?", back: "size(node) returns the number of nodes in node's subtree and 0 for null, so return 1 + size(node.left) + size(node.right)." },
      { front: "Time and extra space of a tree recursion with O(1) work per call (n nodes, height h)?", back: "O(n) time: 2n + 1 calls, counting the n + 1 calls on null children. O(h) stack: O(log n) when balanced, O(n) for a chain." },
      { front: "Java pitfall: a recursive tree method on a chain of 10⁵ nodes?", back: "StackOverflowError on the default thread stack (1 MB on Linux/x64). The course harness runs on a 64 MB stack, a judge may not; use an explicit ArrayDeque when the tree can be that deep." },
      { front: "Height of a leaf and of null: in edges, and in nodes (LeetCode 104)?", back: "Edges: leaf 0, null −1. Nodes: leaf 1, null 0. Choose the unit before writing the base case." }
    ]
  },
  references: [
    { title: "Open Data Structures (Java), 6.1: BinaryTree, a basic binary tree", url: "https://opendatastructures.org/ods-java/6_1_BinaryTree_Basic_Binary.html" },
    { title: "The java command, Java SE 21: -Xss and the default thread stack size per platform", url: "https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html" },
    { title: "Java SE 21 API: Thread(ThreadGroup, Runnable, String, long stackSize)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.html#%3Cinit%3E(java.lang.ThreadGroup,java.lang.Runnable,java.lang.String,long)" }
  ],
  quick: [
    { type: "single", q: "Counting edges, what are the smallest and the largest possible heights of a binary tree with 7 nodes?",
      options: [
        { t: "2 and 6", ok: true, why: "A perfect tree fits 1 + 2 + 4 = 7 nodes in levels 0 to 2, so height 2; a chain of 7 nodes has 6 edges." },
        { t: "3 and 7", ok: false, why: "That counts nodes, LeetCode 104's unit, not edges." },
        { t: "2 and 7", ok: false, why: "The largest is right in nodes but not in edges: a chain of 7 nodes has 6 edges. Mixing the units is the classic slip." },
        { t: "3 and 6", ok: false, why: "3 is the smallest height in nodes, 6 the largest in edges: two different units." }
      ] },
    { type: "short", q: "size(node) runs on a chain of 5 nodes. At the deepest moment, how many size calls are on the stack at once, counting the call on null?",
      answers: ["6", "six"], why: "One frame for each of the 5 nodes on the path, plus the call on the last node's null child, which returns 0 at once: height in nodes + 1. For a chain that grows with n." },
    { type: "single", q: "contains(root, part) runs same(root, part) from every node of root's tree. With n nodes in root's tree and m in part, what is the worst-case time?",
      options: [
        { t: "O(n · m)", ok: true, why: "same can compare up to m nodes from each of the n starting points, for example when all values are equal and every comparison fails only at the bottom." },
        { t: "O(n + m)", ok: false, why: "That needs another method: serialise both trees and use string matching, or hash the subtrees." },
        { t: "O(n log m)", ok: false, why: "Nothing is halved here; each start can cost m comparisons." },
        { t: "O(n)", ok: false, why: "Each of the n starts may cost up to m comparisons, not O(1)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A question about the whole tree that the same answer for the two subtrees would settle: a count, a sum, a height, a mirror image",
      "Two trees compared node by node: equal, mirror images, one inside the other",
      "The input is a TreeNode root and O(n) is expected: visit every node once"
    ],
    not: [
      "Not when a node's answer depends on the path above it (the largest value so far, a remaining sum): pass it down as a parameter (14.4)",
      "Not when the question is about levels or the shallowest node: a queue, level by level (14.3)",
      "Not when the tree is a search tree and one root-to-leaf path is enough: walk down by comparing values, O(h) (M15)"
    ]
  },
  idea: "Say in one sentence what a call returns for one subtree, return that for the empty tree, and build every other answer from the two children's answers.",
  invariant: "// size(node) == number of nodes in node's subtree; size(null) == 0, so size(node) == 1 + size(node.left) + size(node.right)",
  correctness: `<p><b>Structural induction on the size of the subtree.</b> Claim: for every node, and for <code>null</code>, the call returns exactly what its sentence promises. <i>Base:</i> the empty subtree; the method returns the stated value directly (0 nodes, a total of 0, <code>true</code> for two empty trees). <i>Step:</i> the left and right subtrees of a node each have fewer nodes than the node's own subtree, so by the induction hypothesis the two calls return correct answers for them. The combining line is then correct by the definition of the quantity: the nodes of a subtree are the node itself and the nodes of its two subtrees, with no overlap, so 1 + left + right counts each of them exactly once. <i>Termination:</i> every call is on a strictly smaller subtree, and sizes are non-negative integers.</p>
<p><b>same.</b> Two subtrees are equal exactly when both are empty, or both are non-empty with equal root values, equal left subtrees and equal right subtrees. The method tests these cases in that order, and its recursive calls are on smaller pairs.</p>
<p><b>contains.</b> A copy of part, if there is one, starts at some node x. Either x is the root, which <code>same(root, part)</code> checks, or x lies in the left or the right subtree, which the two recursive calls check correctly by the induction hypothesis. If no node starts a copy, all three parts are false.</p>
<p><b>mirror.</b> By the hypothesis the two calls return the mirrored left and right subtrees. The mirror of a node's subtree is the node with the mirrored right subtree on its left and the mirrored left subtree on its right, which the two assignments build. Reading both children into locals first makes the step use the original children.</p>`,
  cost: `<p><b>Calls.</b> A tree of n nodes has 2n child slots, and n − 1 of them hold the other nodes, so n + 1 slots are <code>null</code>. A method that calls itself on both children therefore makes n + (n + 1) = 2n + 1 calls, each O(1) apart from its own calls: O(n) time. <b>Stack.</b> A call stays on the stack while its child's subtree is processed, so the deepest pile is the longest root-to-null path: height + 1 frames, O(log n) for a balanced tree and O(n) for a chain. On the default stack, 1 MB on Linux/x64, a chain of 10⁵ nodes overflows (<code>DeepChain.java</code>); the course harness uses 64 MB.</p>
<p><b>contains.</b> Up to n starting nodes times up to m comparisons each: O(n · m) in the worst case, plus O(height) stack. When values differ early, <code>same</code> usually stops after a comparison or two.</p>
<p><b>The loop version.</b> <code>sizeWithStack</code> pushes and pops each node once; <code>ArrayDeque.push</code> and <code>pop</code> are amortised O(1), because the deque doubles its array when it is full. Its stack holds at most one pending right child per level of the current path plus the current node, so O(h) references on the heap instead of O(h) frames on the thread stack.</p>`,
  template: {
    file: "practice/templates/m14-l1.java",
    varies: `<p>What varies between problems: the <b>sentence</b> (what a call returns), the <b>base value</b> for <code>null</code> (0, <code>0L</code>, <code>true</code>, <code>null</code>, or −1 for heights in edges) and the <b>combining line</b> (<code>1 + l + r</code>, <code>val + l + r</code>, <code>Math.max</code>, <code>&amp;&amp;</code>, <code>||</code>). Questions about two trees recurse on pairs: <code>a.left</code> with <code>b.left</code> for equality, <code>a.left</code> with <code>b.right</code> for mirror images (LeetCode 101).</p>`
  },
  trace: {
    widget: "tree", engine: "returns",
    input: { tree: [12, 7, 9, 3, 5, null, 4, null, null, 1], fn: "height" },
    intro: `<p>This is the height in nodes, LeetCode's unit, so <code>height(null)</code> is 0. Before each call returns, predict its value from its children's answers alone; you never need to look further down. Notice that a call cannot answer until both children have answered, and count the frames that wait on the stack while the call on 1 runs.</p>`,
    second: { input: { tree: [5, 2, 8, null, 4, 6, null, 3], fn: "height" }, columns: ["node", "left", "right", "returns"],
      intro: `<p>Now trace a lopsided tree without the visualiser. Draw it from its level order first: 2 has only a right child 4, 4 only a left child 3, and 8 only a left child 6. Write one row for every step: a call starting on a node, a call collecting a child's answer, and a call returning its value. Then check your table.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put same and contains in order and indent them",
    lines: [
      { code: "static boolean same(TreeNode a, TreeNode b) {", indent: 0 },
      { code: "if (a == null || b == null) return a == b;", indent: 1 },
      { code: "return a.val == b.val && same(a.left, b.left) && same(a.right, b.right);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "static boolean contains(TreeNode root, TreeNode part) {", indent: 0 },
      { code: "if (root == null) return part == null;", indent: 1 },
      { code: "return same(root, part) || contains(root.left, part) || contains(root.right, part);", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (a == null && b == null) return true;", indent: 1, defect: "null-pointer", why: "On its own it misses the case where exactly one side is null, and the next line then reads a.val or b.val on null." },
      { code: "return same(root, part) || same(root.left, part) || same(root.right, part);", indent: 1, defect: "recursion", why: "It tries only the root and its two children as starting points; a copy deeper down is never found." },
      { code: "return a == b && same(a.left, b.left) && same(a.right, b.right);", indent: 1, defect: "contract", why: "a == b compares references: two separately built trees with equal values are different objects, so it returns false." }
    ]
  },
  ladder: {
    warmup: ["P0226"],
    core: ["P0104", "P0100", "P0572"],
    stretch: ["P0222"],
    disguised: ["CSES1674"],
    deeper: [
      { title: "Codeforces 115A Party (the height of a forest)", url: "https://codeforces.com/problemset/problem/115/A" },
      { title: "CSES 1131 Tree Diameter (a preview of lesson 14.4)", url: "https://cses.fi/problemset/task/1131" }
    ]
  },
  bugs: [{ ref: "P0104#w1" }, { ref: "P0104#w2" }, { ref: "P0104#w3" }],
  whatIf: [
    { q: "What if a node can have any number of children, as in a file system?", a: "The recursion is the same with a loop over the children: size is 1 plus the sum of the children's sizes. It still visits each node once, so O(n); only the combining line changes (LeetCode 559 asks for the depth)." },
    { q: "What if the tree can be a chain of 10⁵ nodes and the judge uses the default stack?", a: "The recursion throws StackOverflowError. Keep the pending nodes in an ArrayDeque used as a stack (lesson 14.2), or count level by level with a queue; both keep their memory on the heap." },
    { q: "What if the tree is stored as an array in level order, like a heap?", a: "Then no TreeNode is needed: the children of index i are 2i + 1 and 2i + 2, and the same recursion runs on indices, with an index past the end as the empty case. Heaps (12.1) and segment trees (M24) work this way." },
    { q: "What if each node also had a parent reference?", a: "A node's depth becomes a loop up to the root, O(depth), and a traversal can run with O(1) extra memory by remembering which neighbour it came from (Open Data Structures 6.1.2). The contracts of the recursive methods do not change." }
  ],
  contrast: {
    pattern: "tree-bfs",
    text: `<p><b>Recursion from the children, or level order with a queue?</b> Both visit every node in O(n). Recursion fits when a node's answer is built from its children's answers: size, height, equality, a mirror image. A queue fits when the question is about levels: the values level by level, the last node of each level, or the shallowest leaf (LeetCode 111), where a breadth-first search can stop at the first leaf it meets instead of exploring the whole tree. The memory differs too: recursion keeps O(height) frames and a queue holds O(width) nodes, so a chain is cheap for the queue and deep for the recursion, while a perfect tree is the reverse, because its last level holds about half of the nodes.</p>`
  }
};
