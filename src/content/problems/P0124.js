export default {
  id: "P0124",
  source: "LeetCode 124",
  site: "leetcode",
  num: 124,
  title: "Binary Tree Maximum Path Sum",
  url: "https://leetcode.com/problems/binary-tree-maximum-path-sum/",
  difficulty: "Hard",
  tier: 3,
  minutes: 40,
  patterns: ["dp-tree", "tree-dfs", "recursion"],
  module: "m14",

  contract: `<p>You get the root of a non-empty binary tree. A <b>path</b> is a sequence of one or more nodes in which each consecutive pair is joined by an edge and no node appears twice. It can start and end at any nodes, so it may go up one side of a node and down the other, and it need not pass through the root. Return the largest sum of node values over all paths. Because a path has at least one node, the answer can be negative.</p>`,
  clarify: [
    { q: "Can a path be a single node, and can the answer be negative?", a: "Yes to both. If every value is negative, the answer is the largest single value; an empty path is not allowed." },
    { q: "Must the path go through the root, or only downwards?", a: "Neither. It can bend at any node: up from one child, through the node, down into the other child." },
    { q: "Can a path skip a node in the middle, or use one twice?", a: "No. It follows edges, so it includes every node between its ends, and each node at most once." },
    { q: "Can the sum overflow an int, and how deep is the tree?", a: "At most 3·10⁴ nodes of ±1000, so every sum lies within ±3·10⁷: an int is safe. A chain makes the recursion 3·10⁴ calls deep." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 3·10⁴ · −1000 ≤ <code>Node.val</code> ≤ 1000</p>`,
  target: `<p>With n = 3·10⁴, trying every pair of end points is O(n²) = 9·10⁸, too slow. Even the tidier brute force that recomputes the best arms below every node is O(n·h): in a measurement it took about 2.1 s on a chain of 3·10⁴ nodes, against under 2 ms for one pass. The target is one O(n) post-order pass with an O(h) stack.</p>`,
  handExample: {
    input: "root = [2, -6, 3, 4, 1, null, -2]",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>2 has children −6 and 3; −6 has children 4 and 1; 3 has a right child −2. The path 2 → 3 sums to 5. The 4 is tempting, but every path that uses it and more nodes must pass through −6: 4 → −6 → 2 → 3 gives 3, and 4 alone gives only 4. Adding −2 only lowers a sum. So 5.</p>`
  },
  six: {
    contract: "Return the largest sum of a non-empty path (nodes joined by edges, none repeated) that may bend at any node; the answer can be negative.",
    constraints: "Up to 3·10⁴ nodes with values in ±1000: every sum fits in an int; O(n) is needed; the recursion can be 3·10⁴ deep.",
    example: "[2, −6, 3, 4, 1, null, −2] → 5, the path 2 → 3; the 4 is not worth the −6 on the way.",
    brute: "Every path joins two nodes: walk out from every node adding up values, O(n²) = 9·10⁸. Recomputing each node's best arms with fresh recursions is O(n·h), about 2.1 s on a chain of 3·10⁴.",
    bottleneck: "Both recompute the best downward arm of the same subtrees again and again. One post-order pass computes each node's best arm once, uses it for the path bending there, and hands it to the parent.",
    invariant: "gain(v) returns the best downward sum that starts at v (v plus at most one arm, negative arms dropped); best covers every path bending at a finished node. It breaks if gain returns the bent path, or if best starts at 0."
  },
  hints: {
    h1: `<p>Every path has a highest node, where it bends. If you knew, for one node, the best sum you could collect going down its left side and going down its right side, what is the best path that bends at that node? When would you rather not go down a side at all?</p>`,
    h2: `<p>Let the recursive call return a one-sided value, the best sum of a downward path that starts at the node. Record the two-sided value, node + left arm + right arm, in a field. Drop a child's arm when it is negative by taking <code>Math.max(0, ...)</code>. And since every value might be negative, what must the field start at?</p>`,
    idea: `<p>A field <code>best = Integer.MIN_VALUE</code>. <code>gain(null) = 0</code>. For a node: <code>left = Math.max(0, gain(node.left))</code>, <code>right = Math.max(0, gain(node.right))</code>, <code>best = Math.max(best, node.val + left + right)</code>, and return <code>node.val + Math.max(left, right)</code>. The answer is <code>best</code>.</p>`
  },
  steps: [
    { label: "Split each path at its highest node", html: `<p>A path bends at exactly one node, its highest. From there it uses an optional arm down the left and an optional arm down the right. So the answer is the best, over all nodes, of "node + best left arm + best right arm".</p>` },
    { label: "Decide what the call returns", html: `<p><code>gain(node)</code> returns the largest sum of a downward path that <i>starts</i> at <code>node</code>: the node itself plus at most one child's arm. That is the only shape a parent can extend, because a path entering a node from above can leave through one child only.</p>` },
    { label: "Drop arms that hurt", html: `<p>Take <code>Math.max(0, gain(child))</code> for each child. An arm with a negative sum would only lower any path that used it, so the node goes without it; 0 means "no arm on this side".</p>` },
    { label: "Record the path bending here", html: `<p><code>node.val + left + right</code> is the best path whose highest node is this one. Compare it with the field <code>best</code>, then return the one-sided <code>node.val + Math.max(left, right)</code> to the parent.</p>` },
    { label: "Start the record below every answer", html: `<p>Initialise <code>best = Integer.MIN_VALUE</code> in the public method. Starting at 0 would claim an empty path with sum 0, which a tree of negative values does not have.</p>` }
  ],
  correctness: `<p><b>Return-value design: the global-answer pattern, with clamping.</b> The parent needs a one-sided value it can extend (the best arm starting at a child); the answer is a two-sided value (the best path bending at a node). The call returns the first and records the second in a field. Clamping at 0 belongs to the <i>parent</i>, which decides whether to use an arm; the child reports its true best arm, which may be negative.</p>
<p><b>Claim.</b> Once <code>gain(T)</code> returns: (a) it returned the largest sum of a downward path starting at T's root, or 0 if T is empty; (b) <code>best</code> is at least the sum of every path whose highest node lies in T; (c) <code>best</code> is always the sum of some real non-empty path.</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base case:</i> T is empty; the call returns 0, and no path has its highest node in T. <i>Inductive step:</i> T has root v, and by the induction hypothesis the child calls return the best downward sums from the children (0 for a missing child), and <code>best</code> already covers every path bending inside the subtrees. A downward path from v is v alone or v followed by a downward path from one child, so the best one has sum <code>v.val + max(L, R)</code> where L and R are the clamped child values: that is (a). A path bending at v is v plus an optional downward arm on each side, so the best one has sum <code>v.val + L + R</code>, and the update makes (b) hold for v. That value is the sum of a real path through v, so (c) still holds.</p>
<p><b>Conclusion.</b> Every non-empty path has exactly one highest node, so after <code>gain(root)</code>, <code>best</code> is at least every path's sum by (b) and equals some path's sum by (c): it is the maximum. The start value matters for (c): <code>Integer.MIN_VALUE</code> is below every real sum, while 0 would survive as the answer for a tree of negative values.</p>`,
  complexity: `<p><b>Time:</b> one call per node and per null link, each doing O(1) work besides its two recursive calls: O(n). The recompute-everything brute force is O(n·h): measured at about 2.1 s on a chain of 3·10⁴ nodes, against 1.6 ms for the single pass in the same run.</p>
<p><b>Space:</b> O(h) for the call stack, plus one <code>int</code> field. A chain of 3·10⁴ nodes means 3·10⁴ frames. In a measurement with JDK 21, a default 1 MB thread stack held about 10 600 frames of a method of this shape on a cold run, so the chain would throw <code>StackOverflowError</code> there; the harness's 64 MB thread stack held about two million. Without control over the stack, compute the gains in an iterative post-order (an <code>ArrayDeque</code> as the stack, gains stored per node) with the same O(n) time.</p>`,
  traceNote: `<p>Post-order rows: each node after both its children. Clamping is visible at −1: its right child −8 returns −8, so −1 takes a right arm of 0 and returns −1 + 2 = 1. The best path, 12, bends at 5 (2 → −1 → 5 → 6), below the root; the root's own bent path is only 10. "returns" is always one-sided: 5 hands up 11 (5 + 6), not 12.</p>`,
  wrong: [
    {
      id: "w1", label: "Returning the path through the node instead of one arm", defect: "recursion",
      find: "        return node.val + Math.max(left, right);       // a parent can extend only one arm",
      replace: "        return node.val + left + right;                // the whole bent path, handed up",
      why: `<p>The call now hands its bent path to the parent, which extends it as if it were one arm, so it builds a "path" that uses the child with three neighbours. On <code>[1, 2, null, 3, 4]</code> the best real path is 3 → 2 → 4 = 9, but node 2 returns 9 instead of 6, and the root records 1 + 9 = 10. The two-sided value belongs in the field; the return value must be one-sided.</p>`,
      test: { a: [[1, 2, null, 3, 4]], e: 9 }, stress: true
    },
    {
      id: "w2", label: "Starting the best sum at 0", defect: "edge-case",
      find: "        best = Integer.MIN_VALUE;                      // the answer may be negative",
      replace: "        best = 0;                                      // assumes some path is non-negative",
      why: `<p>A path has at least one node, so when every value is negative the answer is negative too. Starting at 0 stands for an empty path that does not exist, and no real path ever beats it: <code>[-3]</code> returns 0 instead of −3. Start below every possible sum.</p>`,
      test: { a: [[-3]], e: -3 }
    },
    {
      id: "w3", label: "Always taking both arms, even negative ones", defect: "invariant",
      find: "        int left = Math.max(0, gain(node.left));       // an arm that would lower the sum is dropped\n        int right = Math.max(0, gain(node.right));",
      replace: "        int left = gain(node.left);                    // a negative arm is always taken\n        int right = gain(node.right);",
      why: `<p>Without clamping, a node must include its child's best arm even when that arm is negative, so the path that bends at the node is forced to carry a loss. On <code>[2, -1]</code> the best path is the root alone, 2, but this version records 2 + (−1) = 1 at the root and never considers 2 by itself. "At most one arm per side" includes "no arm".</p>`,
      test: { a: [[2, -1]], e: 2 }
    },
    {
      id: "w4", label: "Recomputing the arms below every node", defect: "too-slow",
      code: "class Solution {\n    public int maxPathSum(TreeNode root) {\n        if (root == null) return Integer.MIN_VALUE;\n        int here = root.val + Math.max(0, arm(root.left)) + Math.max(0, arm(root.right));\n        return Math.max(here, Math.max(maxPathSum(root.left), maxPathSum(root.right)));\n    }\n\n    // The best downward sum starting at node, recomputed from scratch on every call.\n    private int arm(TreeNode node) {\n        if (node == null) return 0;\n        return node.val + Math.max(0, Math.max(arm(node.left), arm(node.right)));\n    }\n}\n",
      why: `<p>This is correct: it tries every node as the bending point and computes its best arms with a fresh recursion. But the arms of a node's subtree are recomputed for every ancestor, O(n·h) in total. On a chain of 3·10⁴ nodes that is about 4.5·10⁸ calls and it runs out of time. The single pass returns each arm once and uses it twice.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Diameter of Binary Tree (LeetCode 543):</b> the same split into arms, counting edges instead of adding values. Lengths are never negative, so no clamping is needed and the field can start at 0.</p>`,
    `<p><b>Paths that only go downwards:</b> if a path had to run from a node to one of its descendants, the best arm itself is the answer at each node: take the largest <code>gain</code> over all nodes, with no bending term.</p>`,
    `<p><b>The largest sum between two leaves:</b> both ends must be leaves, so a node with one child cannot drop the arm on that side, and a missing child cannot count as an arm of 0. The same post-order works with these cases handled separately.</p>`,
    `<p><b>Binary Tree Cameras (LeetCode 968):</b> another tree DP where the return value is the design decision: each call returns one of three states (covered with a camera, covered without one, not covered), and the parent chooses greedily.</p>`
  ],
  explain: `<p>"Every path has a highest node where it bends, so the best path is the best over all nodes of the node plus its best left arm plus its best right arm. I compute that in one post-order pass. The helper returns a one-sided value: the best sum of a downward path starting at this node, which is the node plus at most one child's arm, because a parent can only extend a single arm. At each node I take each child's arm clamped at zero, since a negative arm is better left out, update a field best with node plus left plus right, and return node plus the larger arm. The field starts at Integer.MIN_VALUE, not zero, because if every value is negative the answer is the largest single node. By induction, each call returns its best arm and best has seen every bending point. It's O(n) time and O(h) stack; on a long chain I'd make the post-order iterative. I'd test a single negative node, a negative child next to a positive root, and a tree where the best path bends below the root."</p>`,
  followups: [
    { q: "How would you return the path itself, not only its sum?", a: "Remember, for each node, which child its best arm uses (or none), and remember the node where best last improved. After the pass, start from that node and follow the chosen arms down each side, then join the two halves through the node. O(n) extra memory and time." },
    { q: "What changes if a chain of a million nodes is possible?", a: "Replace the recursion with an iterative post-order: an ArrayDeque as the stack, visiting a node only after both children are finished, and storing each node's gain (in a HashMap<TreeNode, Integer> or in the nodes' positions in the post-order). Time stays O(n); the O(h) storage moves from the call stack to the heap." }
  ],
  insight: {
    trigger: "The best path anywhere in a tree, where paths may bend at a node and values can be negative.",
    technique: "Global-answer post-order: return the best one-sided arm, let the parent clamp it at 0, and record node + left + right in a field that starts at Integer.MIN_VALUE.",
    invariant: "gain(v) is the best downward sum starting at v; best covers every path that bends at a finished node.",
    trap: "Returning the bent path upwards, best = 0 with all-negative values, always taking negative arms, and recomputing arms at every node."
  },
  related: ["P0543", "P0337", "P0968"]
};
