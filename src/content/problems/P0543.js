export default {
  id: "P0543",
  source: "LeetCode 543",
  site: "leetcode",
  num: 543,
  title: "Diameter of Binary Tree",
  url: "https://leetcode.com/problems/diameter-of-binary-tree/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["tree-dfs", "recursion"],
  module: "m14",

  contract: `<p>You get the root of a non-empty binary tree. Return its <b>diameter</b>: the number of <b>edges</b> on the longest path between any two nodes. A path follows parent–child links, uses each node at most once, and does not have to pass through the root. A single node has diameter 0.</p>`,
  clarify: [
    { q: "Is the length counted in edges or in nodes?", a: "In edges. One node gives 0, two nodes give 1. A path with k nodes has k − 1 edges." },
    { q: "Does the path have to go through the root?", a: "No. It can lie entirely inside one subtree, and on lopsided trees the longest one often does." },
    { q: "Can the tree be empty, and do the values matter?", a: "There is at least one node. The values (−100 to 100) are never used; only the shape matters." },
    { q: "How deep can the tree be?", a: "Up to 10⁴ levels, for a chain, so a recursive solution may be 10⁴ calls deep." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 10⁴ · −100 ≤ <code>Node.val</code> ≤ 100</p>`,
  target: `<p>With n ≤ 10⁴ the target is one O(n) pass. The obvious method, computing the two subtree heights afresh at every node, repeats work: on a chain of 10⁴ nodes it makes about n²/2 = 5·10⁷ height calls. One post-order pass computes every height once. The other cost to respect is the stack: a recursive pass is as deep as the tree, up to 10⁴ frames.</p>`,
  handExample: {
    input: "root = [1, 2, 3, null, 4, null, 5, 6]",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>Node 2 has only a right child, 4, whose left child is 6; node 3 has only a right child, 5. The longest path is 6 → 4 → 2 → 1 → 3 → 5. It has six nodes and five edges, and the answer counts edges.</p>`
  },
  six: {
    contract: "Return the number of edges on the longest path between any two nodes; it need not pass through the root; one node gives 0.",
    constraints: "1 to 10⁴ nodes in any shape: O(n) time, O(h) recursion stack, up to 10⁴ frames for a chain.",
    example: "[1, 2, 3, null, 4, null, 5, 6] → 5, along 6 → 4 → 2 → 1 → 3 → 5.",
    brute: "At every node, compute the heights of its two subtrees with a separate height function and keep the largest sum: O(n·h) time, about n²/2 calls on a chain. Or a breadth-first search from every node: O(n²).",
    bottleneck: "The same subtree heights are recomputed at every ancestor. A post-order pass can compute each height once and use it twice: to update the answer and to hand it to the parent.",
    invariant: "height(v) returns the number of nodes on the longest downward path from v, and once it returns, best covers every path that bends inside v's subtree. It breaks if the call returns left + right + 1, the bent path, which a parent cannot extend."
  },
  hints: {
    h1: `<p>Every path in a tree has one highest node, the one closest to the root. The path goes down from there into at most two subtrees. If you knew how far down you could go on the left and on the right of one node, how long would the longest path that bends at that node be?</p>`,
    h2: `<p>Let one recursive call do two jobs. It <i>returns</i> the height of its subtree: an arm going down one side only, which the parent can extend. On the way it <i>records</i>, in a variable outside the calls, <code>left + right</code>: the longest path that bends at this node. Why can the parent not use <code>left + right</code> as its child's answer?</p>`,
    idea: `<p>One post-order pass with a field <code>best</code>. <code>height(null) = 0</code>. For a node: <code>left = height(node.left)</code>, <code>right = height(node.right)</code>, <code>best = Math.max(best, left + right)</code>, and return <code>1 + Math.max(left, right)</code>. The answer is <code>best</code>, already in edges.</p>`
  },
  steps: [
    { label: "Split every path at its highest node", html: `<p>A path bends at exactly one node, its highest, and from there one arm goes down into the left subtree and one into the right (either arm may be empty). So the diameter is the largest value, over all nodes, of "longest arm on the left + longest arm on the right".</p>` },
    { label: "Decide what the call returns", html: `<p><code>height(node)</code> returns the number of nodes on the longest downward path from <code>node</code>, and 0 for <code>null</code>. Seen from the parent, <code>height(child)</code> is exactly the number of edges in the longest arm that starts at the parent and goes down through that child.</p>` },
    { label: "Record the bent path in a field", html: `<p>After both calls, <code>left + right</code> is the length in edges of the longest path that bends here. Compare it with <code>best</code>, a field shared by all calls.</p>` },
    { label: "Return the one-sided arm", html: `<p>Return <code>1 + Math.max(left, right)</code>. A parent can continue only one arm through this node; a path that continued into both would use this node with three neighbours, which no path can.</p>` },
    { label: "Reset, run, read the answer", html: `<p>Set <code>best = 0</code> at the start of the public method, call <code>height(root)</code> and return <code>best</code>. The reset matters whenever the object or the field outlives one call.</p>` }
  ],
  correctness: `<p><b>Return-value design: the global-answer pattern.</b> Two different quantities are in play. The parent needs a <i>one-sided</i> value it can extend, the height. The answer is a <i>two-sided</i> value, the path that bends at a node. The call returns the first and records the second in a field, because a path can bend only once.</p>
<p><b>Claim.</b> For every subtree T, once <code>height(T)</code> returns: (a) it returned the number of nodes on T's longest downward path (0 if T is empty); (b) <code>best</code> is at least the length of every path whose highest node lies in T; and (c) <code>best</code> is always the length of some real path, so never too large.</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base case:</i> T is empty; the call returns 0, no path bends inside T, and <code>best</code> is unchanged. <i>Inductive step:</i> T has root v. Both subtrees are smaller, so by the induction hypothesis <code>left</code> and <code>right</code> are their heights, and after the two calls <code>best</code> covers every path bending inside them. A path whose highest node is v is v plus a downward arm into each side; the longest left arm has exactly <code>left</code> edges (one edge to the child, then <code>left − 1</code> more), and likewise on the right. So the best path bending at v has <code>left + right</code> edges, which is a real path, and the update makes (b) hold for v as well. For (a), the longest downward path from v is v followed by the longest downward path from one child, so it has <code>1 + max(left, right)</code> nodes.</p>
<p><b>Conclusion.</b> Every path has exactly one highest node, so after <code>height(root)</code>, <code>best</code> is at least every path's length by (b) and equals some path's length by (c): it is the diameter.</p>`,
  complexity: `<p><b>Time:</b> one call for each of the n nodes and one for each of the n + 1 null links, each doing O(1) work besides its two recursive calls: O(n). The brute force does a full height computation at every node, O(n·h).</p>
<p><b>Space:</b> the call stack holds one frame per node on the current root-to-node path, so O(h): about log₂ n ≈ 14 frames for a balanced tree of 10⁴ nodes, and 10⁴ for a chain. In a measurement with JDK 21, a default 1 MB thread stack held about 10 600 frames of a method of this shape on a first, cold run (more once the JIT compiler had compiled it), so the 10⁴ chain sits close to that limit. The harness runs your code on a thread with a 64 MB stack, which held about two million such frames. Beyond the stack the method uses O(1) space: one <code>int</code> field.</p>`,
  traceNote: `<p>Rows appear in post-order: a node's row comes after the rows of both its children, because it needs their heights. The answer is found at node 2, where two arms of length 2 meet (4 edges); the root's own bent path has only 3 + 0 = 3. "returns" is what the parent sees: one arm, never the bent path.</p>`,
  wrong: [
    {
      id: "w1", label: "Returning the path through the node instead of one arm", defect: "recursion",
      find: "        return 1 + Math.max(left, right);              // a parent can extend only one arm",
      replace: "        return 1 + left + right;                       // the whole bent path, handed up",
      why: `<p>The call now returns a path that already bends, and the parent extends it as if it were a single arm, so it counts a "path" that uses the child with three neighbours. On <code>[1, 2, null, 3, 4]</code>, node 2 returns 3 instead of 2, and the root records 3 + 0 = 3, but the real diameter is 2 (3 → 2 → 4 or 3 → 2 → 1). The two-sided value belongs in the field; the return value must be one-sided.</p>`,
      test: { a: [[1, 2, null, 3, 4]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Assuming the longest path passes through the root", defect: "contract",
      code: "class Solution {\n    public int diameterOfBinaryTree(TreeNode root) {\n        return height(root.left) + height(root.right);   // only paths that bend at the root\n    }\n\n    private int height(TreeNode node) {\n        if (node == null) return 0;\n        return 1 + Math.max(height(node.left), height(node.right));\n    }\n}\n",
      why: `<p>This measures only paths that bend at the root. On <code>[1, 2, null, 3, 4, 5, null, null, 6]</code> the root has no right subtree, so it returns 3, while the path 5 → 3 → 2 → 4 → 6 below the root has 4 edges. The contract says the path need not pass through the root, so every node must get its turn as the bending point.</p>`,
      test: { a: [[1, 2, null, 3, 4, 5, null, null, 6]], e: 4 }
    },
    {
      id: "w3", label: "Counting nodes instead of edges", defect: "off-by-one",
      find: "        best = Math.max(best, left + right);           // down both arms: left + right edges",
      replace: "        best = Math.max(best, left + right + 1);       // counts the nodes on the path",
      why: `<p>A path with k nodes has k − 1 edges. Adding 1 for the bending node counts nodes, so every answer is one too large: a single node gives 1 instead of 0. Because <code>height</code> counts nodes, <code>left + right</code> is already the number of edges of the bent path.</p>`,
      test: { a: [[1]], e: 0 }
    }
  ],
  variations: [
    `<p><b>Binary Tree Maximum Path Sum (LeetCode 124):</b> the same split with sums instead of lengths. Arms with a negative sum are dropped (clamped at 0), and the field starts at the smallest possible value because the best path may be a single negative node.</p>`,
    `<p><b>Balanced Binary Tree (LeetCode 110):</b> the same post-order height, but a call returns −1 as a "not balanced" signal, so the whole check is one O(n) pass.</p>`,
    `<p><b>Longest Univalue Path (LeetCode 687):</b> an arm may continue into a child only when the child has the same value; otherwise the arm through that child has length 0.</p>`,
    `<p><b>The diameter of a general tree given as an edge list (CSES Tree Diameter):</b> keep the two largest child heights at each node, or run two searches: from any node to the farthest node u, then from u to the farthest node, whose distance is the diameter.</p>`
  ],
  explain: `<p>"Every path in a tree has a highest node where it bends, with one arm going down the left and one down the right. So the diameter is the best, over all nodes, of left arm plus right arm. I compute that in one post-order pass. My helper returns the height of a subtree in nodes, which, from the parent's point of view, is exactly the length in edges of the arm through that child. At each node I get left and right from the two calls, update a field best with left plus right, which is the longest path bending here, and return one plus the larger of the two, because the parent can only extend one arm. If I returned left plus right instead, the parent would build a path through this node with three neighbours. By induction, after the call on the root, best has seen every bending point. It's O(n) time and O(h) stack, up to ten thousand frames for a chain. I'd test one node, two nodes, a chain, and a tree where the longest path avoids the root."</p>`,
  followups: [
    { q: "Can you avoid the field?", a: "Yes. Return both numbers from each call, for example a small record Info(int height, int best), where best is the diameter inside that subtree; a parent combines them as max(left.best, right.best, left.height + right.height). A one-element int[] passed down also works. The field is fine if it is reset at the start of the public method; a static field would carry over between calls in the same JVM." },
    { q: "How would you find the diameter of a general tree given as edges?", a: "Build adjacency lists. Either do the same post-order search, keeping the two largest child heights at each node, or search twice: from any node find the farthest node u, then from u find the farthest node; that distance is the diameter. Both are O(n); use an iterative search if the tree can be deep." }
  ],
  insight: {
    trigger: "The longest or best path anywhere in a tree, not necessarily through the root.",
    technique: "Global-answer post-order: return the one-sided arm (the height); record the two-sided path (left + right) in a field.",
    invariant: "height(v) is the longest downward arm from v in nodes; best covers every path that bends at a finished node.",
    trap: "Returning the bent path upwards, measuring only paths through the root, counting nodes instead of edges, and a field that is not reset."
  },
  related: ["P0124", "P0104", "P0110", "P0337"]
};
