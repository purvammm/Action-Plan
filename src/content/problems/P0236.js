export default {
  id: "P0236",
  source: "LeetCode 236",
  site: "leetcode",
  num: 236,
  title: "Lowest Common Ancestor of a Binary Tree",
  url: "https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["tree-dfs", "recursion"],
  module: "m14",

  contract: `<p>You get the root of a binary tree and two different nodes of it, <code>p</code> and <code>q</code>. Return their <b>lowest common ancestor</b>: the deepest node whose subtree contains both of them, where a node counts as part of its own subtree. So if <code>p</code> is an ancestor of <code>q</code>, the answer is <code>p</code>. Return the node itself, a reference into the tree. The tree is not a search tree, so values say nothing about where a node is.</p>
<p>The tests name <code>p</code> and <code>q</code> by their values, which are unique. The driver builds the tree, passes your method the two nodes that hold those values, and reports the value of the node you return; a new node that merely has the right value is rejected.</p>`,
  clarify: [
    { q: "Can one of the two nodes be an ancestor of the other?", a: "Yes. Then that node is the answer, because a node is in its own subtree." },
    { q: "Are p and q guaranteed to be in the tree and different?", a: "Yes, both are. The usual solution relies on it: it stops searching below p as soon as it finds p." },
    { q: "Is the tree a binary search tree?", a: "No. Values give no direction, so walking left or right by comparing values (the method for LeetCode 235) does not apply." },
    { q: "How large and how deep can the tree be?", a: "Up to 10⁵ nodes, possibly in one chain, so a recursive search can be 10⁵ calls deep. Values reach ±10⁹ and fit in an int." }
  ],
  constraints: `<p>2 ≤ number of nodes ≤ 10⁵ · −10⁹ ≤ <code>Node.val</code> ≤ 10⁹ · all values distinct · <code>p != q</code> · <code>p</code> and <code>q</code> are in the tree</p>`,
  target: `<p>With n = 10⁵ the target is O(n): look at each node at most once. Asking at every node "is p on my left? is q on my left?" with a fresh search costs O(n·h), about 5·10⁹ steps on a chain, which is far too slow. One post-order pass in which each subtree reports what it found is O(n), with an O(h) stack.</p>`,
  handExample: {
    input: "root = [10, 4, 12, 2, 8, null, 15, null, null, 16, 9], p = 16, q = 2",
    answer: "4",
    accept: ["4", "node 4"],
    explain: `<p>10 has children 4 and 12; 4 has children 2 and 8; 8 has children 16 and 9. So 16 lies under 8, which lies under 4, and 2 is the left child of 4. Both are in the subtree of 4, but they hang from different children of 4 (2 itself, and 8), so no deeper node holds both. The answer is node 4. (The tree is not a search tree: 16 is the left child of 8.)</p>`
  },
  six: {
    contract: "Return the deepest node whose subtree contains both p and q, counting a node as part of its own subtree; both exist, they differ, and the tree has no ordering.",
    constraints: "Up to 10⁵ nodes in any shape: O(n) time and O(h) stack, up to 10⁵ frames; values of ±10⁹ fit in an int.",
    example: "[10, 4, 12, 2, 8, null, 15, null, null, 16, 9], p = 16, q = 2 → 4.",
    brute: "Record every node's parent, walk up from p putting its ancestors in a set, then walk up from q to the first node in the set: O(n) time and O(n) extra space. Testing at each node which side holds p and q with fresh searches is O(n·h).",
    bottleneck: "The containment tests repeat the same subtree searches for every ancestor. A single post-order pass can make each subtree report what it found, and the first node that hears 'found' from both sides is the answer.",
    invariant: "lca(v) returns the LCA if both targets are in v's subtree, the target itself if only one is, and null if neither. It breaks if a node passes up the left result without checking whether the right side also found something."
  },
  hints: {
    h1: `<p>Imagine every subtree sending one report to its parent. What is the smallest report that would let a parent decide whether it is the answer?</p>`,
    h2: `<p>Let each call return a node: <code>null</code> when its subtree contains neither target, and something non-null when it contains at least one. When does a node receive a non-null report from <i>both</i> children, and what does that prove? What should a call return when it is standing on <code>p</code> or <code>q</code> itself?</p>`,
    idea: `<p>Post-order. If <code>root</code> is <code>null</code>, <code>p</code> or <code>q</code>, return <code>root</code>. Otherwise get <code>left</code> and <code>right</code> from the two subtrees. If both are non-null, <code>p</code> and <code>q</code> lie on different sides, so <code>root</code> is the answer: return it. Otherwise return whichever is non-null, which carries a found target, or the answer found deeper, up to the parent.</p>`
  },
  steps: [
    { label: "State what a call returns", html: `<p><code>lca(v)</code> returns the lowest common ancestor if both targets are in v's subtree, the target itself if exactly one is, and <code>null</code> if neither is. Three cases, one return type: the parent tells them apart by what its two children report.</p>` },
    { label: "Stop at null or at a target", html: `<p>Return <code>root</code> when it is <code>null</code>, <code>p</code> or <code>q</code>. Not searching below a target is safe: if the other target is below it, this node is the answer; if not, the other target is found elsewhere. Compare nodes with <code>==</code>, not values.</p>` },
    { label: "Ask both subtrees", html: `<p>Call the method on <code>root.left</code> and on <code>root.right</code>, and trust their reports by the claim above.</p>` },
    { label: "Decide from the two reports", html: `<p>Both non-null: one target on each side, so <code>root</code> is the lowest node holding both; return it. Exactly one non-null: pass it up unchanged. Both <code>null</code>: return <code>null</code>.</p>` },
    { label: "Read the answer at the top", html: `<p>Both targets are in the whole tree, so by the first case the root's call returns their lowest common ancestor.</p>` }
  ],
  correctness: `<p><b>Return-value design: one report, three meanings.</b> Each call returns a node that means "the answer", "the one target I found" or, as <code>null</code>, "nothing here". The parent never needs to know which of the first two it got: it only checks whether both sides reported.</p>
<p><b>Claim.</b> For every subtree T: if both p and q are in T, <code>lca(T)</code> returns their lowest common ancestor; if exactly one of them is, it returns that node; if neither is, it returns <code>null</code>.</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base cases:</i> an empty T contains neither target and the call returns <code>null</code>. If T's root is p, the call returns p: when q is also in T, p is an ancestor of q, so p is their lowest common ancestor; when q is not in T, p is the only target in T. The same holds for q. <i>Inductive step:</i> T's root v is neither target, and both subtrees are smaller, so their reports follow the claim. If p and q lie in different subtrees, each subtree holds exactly one target and reports it, both reports are non-null, and the call returns v, which is correct: v holds both, and no deeper node does, because any deeper node lies in only one of v's subtrees. If both lie in the left subtree, the left report is their lowest common ancestor, which is inside the left subtree, and the right report is <code>null</code>, so the call passes up the right answer; the same holds on the right. If exactly one target is in T, its side reports it and the other reports <code>null</code>, so the call returns that target. If neither is, both reports are <code>null</code> and so is the result.</p>
<p><b>Conclusion.</b> p and q are both in the whole tree, so the call on the root returns their lowest common ancestor. The base case is the only place the guarantee "both exist" is used: without it, returning p could not distinguish "p is the answer" from "only p was found".</p>`,
  complexity: `<p><b>Time:</b> each node is the argument of at most one call, and each null link of at most one, with O(1) work per call: O(n). The search does not go below p or q, so it can finish early, but on a chain with both targets at the bottom it visits everything.</p>
<p><b>Space:</b> O(h) call stack, one frame per node on the current path, so up to 10⁵ frames for a chain. In a measurement with JDK 21, a default 1 MB thread stack held only about 7 400 frames of a three-argument method like this one on a cold run, so a chain of 10⁵ nodes would throw <code>StackOverflowError</code> there. The harness runs your code on a 64 MB stack, which held about 1.6 million such frames. The parent-map method needs no recursion: a <code>HashMap</code> of n parents (O(1) average per <code>put</code> and <code>get</code>) and a <code>HashSet</code> of p's ancestors, O(n) time and space, which is the safer choice for very deep trees.</p>`,
  traceNote: `<p>Post-order rows: a node reports after both its children. 6 and 4 are the targets, so they report themselves without searching below ("not searched"). Node 2 passes 4 up, and node 5 is the first to hear a non-null report from both sides, so it returns itself. From there 5 travels up unchanged: the right subtree of the root reports <code>null</code>, and the root returns 5.</p>`,
  wrong: [
    {
      id: "w1", label: "Passing up the left report without checking both sides", defect: "recursion",
      find: "        if (left != null && right != null) return root;            // p and q on different sides\n",
      replace: "",
      why: `<p>Without the both-sides check, a node that hears from both children passes up only the left report, so the answer can never be a node whose two subtrees each hold one target. On <code>[1, 2, 3]</code> with p = 2 and q = 3, the root hears 2 from the left and 3 from the right and returns 2, although 2 does not have 3 in its subtree. The design gives "non-null from both sides" exactly one meaning: this node is the answer.</p>`,
      test: { a: [[1, 2, 3], 2, 3], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Walking down by values as in a search tree", defect: "wrong-technique",
      code: "class Solution {\n    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {\n        TreeNode node = root;\n        while (node != null) {                        // the method for a binary search tree\n            if (p.val < node.val && q.val < node.val) node = node.left;\n            else if (p.val > node.val && q.val > node.val) node = node.right;\n            else return node;\n        }\n        return null;\n    }\n}\n",
      why: `<p>This is the right method for a search tree (LeetCode 235), where smaller values live on the left. Here values say nothing about position. On <code>[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]</code> with p = 6 and q = 4, both values are larger than the root's 3, so it walks right into the subtree that holds neither target, and falls off the tree returning <code>null</code>; the answer is 5.</p>`,
      test: { a: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 6, 4], e: 5 }
    },
    {
      id: "w3", label: "Searching each side again from every node", defect: "too-slow",
      code: "class Solution {\n    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {\n        TreeNode node = root;\n        while (true) {\n            if (node == p || node == q) return node;\n            boolean pLeft = contains(node.left, p), qLeft = contains(node.left, q);\n            if (pLeft && qLeft) node = node.left;             // both below on the left\n            else if (!pLeft && !qLeft) node = node.right;     // both below on the right\n            else return node;                                  // split here\n        }\n    }\n\n    private boolean contains(TreeNode node, TreeNode target) {\n        if (node == null) return false;\n        return node == target || contains(node.left, target) || contains(node.right, target);\n    }\n}\n",
      why: `<p>The logic is correct: move down while both targets lie on the same side. But every step searches the left subtree again, twice. On a chain of 10⁵ nodes with both targets at the bottom, step d searches the remaining n − d nodes, about n² = 10¹⁰ node visits in all, and it runs out of time. The post-order version gets the same information from one pass by making each subtree report what it found.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Lowest Common Ancestor of a Binary Search Tree (LeetCode 235):</b> here values do give directions. Walk down from the root while both targets are smaller (go left) or both larger (go right); the first node where they split, or that equals one of them, is the answer. O(h) time and no recursion.</p>`,
    `<p><b>When a target may be missing:</b> returning p as soon as it is found is no longer safe. Make each call return how many of the two targets its subtree contains, remember the first node where the count reaches 2, and report "none" if the root's count is below 2.</p>`,
    `<p><b>Many queries on one tree:</b> binary lifting stores, for every node, its 2<sup>k</sup>-th ancestor. After O(n log n) preprocessing, lift the deeper node to the other's depth, then lift both while their ancestors differ: O(log n) per query.</p>`,
    `<p><b>Distance between two nodes:</b> depth(p) + depth(q) − 2·depth(LCA). This is one way to think about All Nodes Distance K in Binary Tree (LeetCode 863), although adding parent links is simpler there.</p>`
  ],
  explain: `<p>"I'll let every subtree report to its parent with a single node. The report means: null if neither target is in that subtree, the target itself if only one is, and the lowest common ancestor if both are. If the current node is null, or is p or q, I return it straight away. Stopping at p is safe because both nodes are guaranteed to exist: either q is below p and p is the answer, or q gets reported from somewhere else. Otherwise I ask the left and right subtrees. If both report something, p and q are on different sides, so this node is the lowest one holding both, and I return it. If only one side reports, I pass that report up. By induction on the subtree, each call returns exactly what the claim says, so the root returns the answer. Every node is visited at most once, so it's O(n) time and O(h) stack, which can be a hundred thousand frames on a chain. I'd test p being an ancestor of q, targets on different sides of the root, and both in one subtree."</p>`,
  followups: [
    { q: "What if p or q might not be in the tree?", a: "Then the early return at p is unsafe, because it cannot distinguish 'p is the answer' from 'only p was found'. Search the whole tree, have each call return how many targets its subtree contains (or a pair: count and candidate), record the first node where the count reaches 2, and return null when the total is below 2." },
    { q: "How would you answer many LCA queries on the same tree?", a: "Preprocess once. Binary lifting: record each node's depth and up[k][v], its 2^k-th ancestor, in O(n log n); a query lifts the deeper node to the same depth, then lifts both together while their ancestors differ, O(log n). An Euler tour with a sparse table gives O(1) per query after O(n log n) preprocessing." }
  ],
  insight: {
    trigger: "The lowest common ancestor, or the point where the paths to two nodes meet, in a tree with no ordering.",
    technique: "Post-order reports: return null, a found target, or the answer; the first node that hears non-null from both children is the LCA.",
    invariant: "lca(v) returns the LCA if both targets are below v, the target if exactly one is, and null if neither is.",
    trap: "Passing up the left report without checking both sides, the search-tree walk on a general tree, and fresh containment searches from every node (O(n·h))."
  },
  related: ["P0235", "P0863", "P0543"]
};
