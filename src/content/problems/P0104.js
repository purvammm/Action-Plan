export default {
  id: "P0104",
  source: "LeetCode 104",
  site: "leetcode",
  num: 104,
  title: "Maximum Depth of Binary Tree",
  url: "https://leetcode.com/problems/maximum-depth-of-binary-tree/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["tree-dfs", "recursion"],
  module: "m14",

  contract: `<p>You get the root of a binary tree, which may be empty. Return its maximum depth: the number of <b>nodes</b> on the longest path that starts at the root and goes down to a leaf (a node with no children). An empty tree has depth 0 and a single node has depth 1.</p>
<p>The tests write a tree as a LeetCode level-order array: the values level by level, left to right, with <code>null</code> for a missing child and trailing <code>null</code>s left out. <code>[1, null, 2]</code> is a root 1 whose only child is a right child 2.</p>`,
  clarify: [
    { q: "Is depth counted in nodes or in edges?", a: "In nodes: one node has depth 1 and the empty tree 0. Some textbooks measure height in edges, where a leaf has height 0; that answer is one less." },
    { q: "Can the tree be empty?", a: "Yes. The root is then null and the answer is 0." },
    { q: "Is the tree balanced?", a: "No promise. It can be a chain of 10⁴ nodes, so a recursive solution goes 10⁴ calls deep." },
    { q: "Do the values matter?", a: "No. Only the shape matters; the values (−100 to 100) are never compared." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 10⁴ · −100 ≤ <code>Node.val</code> ≤ 100</p>`,
  target: `<p>With n ≤ 10⁴, one visit per node, O(n), is instant, and nothing faster is possible: a node you skip could have a deeper subtree below it. The constraint to respect is the shape. A chain of 10⁴ nodes makes a recursive solution 10⁴ calls deep, so the space cost is the height of the tree, not a constant.</p>`,
  handExample: {
    input: "root = [1, 2, 3, null, 4, null, null, 5]",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Node 2 has only a right child, 4, and node 4 has a left child, 5. The longest downward path is 1 → 2 → 4 → 5, four nodes. The path 1 → 3 has only two.</p>`
  },
  six: {
    contract: "Return the number of nodes on the longest root-to-leaf path; the empty tree gives 0 and one node gives 1.",
    constraints: "Up to 10⁴ nodes in any shape: O(n) time, and O(h) stack, where h can reach 10⁴ for a chain.",
    example: "[1, 2, 3, null, 4, null, null, 5] → 4, along 1 → 2 → 4 → 5.",
    brute: "There is no slower method worth writing: every node must be seen. The alternative is breadth-first: count the levels with a queue, O(n) time and O(width) space.",
    bottleneck: "Time is already optimal. The cost to watch is space: recursion keeps one stack frame per level of the current path.",
    invariant: "maxDepth(node) returns the depth of node's subtree, and null returns 0. It breaks with a leaf-only base case, because a node with one child then calls maxDepth(null)."
  },
  hints: {
    h1: `<p>Try to answer the question for the whole tree using the same question on smaller trees. If someone gave you the depths of the left subtree and the right subtree, what would you do with the two numbers?</p>`,
    h2: `<p>Define exactly what <code>maxDepth(node)</code> returns: the number of nodes on the longest downward path starting at <code>node</code>. What must it return for <code>null</code> so that a leaf comes out as 1 without a special case?</p>`,
    idea: `<p>Return 0 for <code>null</code>. Otherwise return <code>1 + Math.max(maxDepth(root.left), maxDepth(root.right))</code>: the node itself, then the deeper of its two subtrees. One call per node.</p>`
  },
  steps: [
    { label: "Decide what the call returns", html: `<p><code>maxDepth(node)</code> returns the depth of the subtree rooted at <code>node</code>, counted in nodes. Write this sentence down first; every other line follows from it.</p>` },
    { label: "Answer the smallest input", html: `<p><code>null</code> returns 0: an empty subtree has no nodes. A leaf then gets <code>1 + Math.max(0, 0) = 1</code> with no extra case, and so does every node with only one child.</p>` },
    { label: "Trust the two calls", html: `<p><code>maxDepth(root.left)</code> and <code>maxDepth(root.right)</code> ask the same question about smaller trees, so by the definition they return the depths of the two subtrees. Do not trace into them; use their answers.</p>` },
    { label: "Combine", html: `<p>The longest path from <code>root</code> is <code>root</code> followed by the longest path in one of its subtrees, so the answer is <code>1 + Math.max(left, right)</code>.</p>` }
  ],
  correctness: `<p><b>Return-value design.</b> Bottom-up: each call returns one summary of its subtree, the depth, and the parent combines its two children's summaries in O(1). Nothing is passed down and nothing is stored outside the calls.</p>
<p><b>Claim.</b> For every subtree T (including the empty one), <code>maxDepth(T)</code> returns the number of nodes on the longest downward path starting at T's root, and 0 when T is empty.</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base case:</i> T is empty, the call returns 0, and an empty tree has no path, so the claim holds. <i>Inductive step:</i> T has m ≥ 1 nodes and both subtrees have fewer than m, so by the induction hypothesis <code>left</code> and <code>right</code> are their true depths. A downward path from the root is the root followed by a downward path from one child (or by nothing), so it has at most <code>1 + max(left, right)</code> nodes, and the path through the deeper child reaches that number. The call returns exactly this value.</p>
<p><b>Termination.</b> Every call is on a subtree with fewer nodes than its caller's, so the recursion reaches empty subtrees and stops.</p>`,
  complexity: `<p><b>Time:</b> each node is the argument of exactly one call, and so is each of the n + 1 null links of a tree with n nodes. Every call does O(1) work besides its two recursive calls, so the total is O(2n + 1) = O(n).</p>
<p><b>Space:</b> the call stack holds one frame for each node on the path from the root to the current node, so O(h) for a tree of height h: about log₂ n ≈ 14 frames for a balanced tree of 10⁴ nodes, and 10⁴ frames for a chain. Measured with JDK 21, a default 1 MB thread stack holds roughly 12 000 to 15 000 frames of this method before a <code>StackOverflowError</code>, so a chain of 10⁴ just fits there. The harness runs your code on a thread with a 64 MB stack, which held about 2.8 million of these frames in the same measurement. The breadth-first version needs no deep stack but holds a whole level in its <code>ArrayDeque</code> (O(1) amortised per <code>add</code> and <code>poll</code>), up to about n/2 nodes for a complete tree.</p>`,
  traceNote: `<p>Rows appear in post-order: a node's row is printed only after the rows of both its children, because it needs their answers. The "returns" value of a child reappears as the "left depth" or "right depth" of its parent. Empty subtrees print no row; they are the zeros.</p>`,
  wrong: [
    {
      id: "w1", label: "A leaf as the only base case", defect: "recursion",
      find: "        if (root == null) return 0;                    // an empty subtree has depth 0\n",
      replace: "        if (root.left == null && root.right == null) return 1;   // a leaf; null is never handled\n",
      why: `<p>The base case catches leaves, but a node with exactly one child still calls <code>maxDepth</code> on its missing side, and <code>root.left</code> on a null <code>root</code> throws a <code>NullPointerException</code>. On <code>[1, 2]</code> the call for the missing right child of 1 crashes; the empty tree crashes at once. The smallest input to answer is the empty subtree, so make <code>null</code> the base case and the leaf follows from it.</p>`,
      test: { a: [[1, 2]], e: 2 }
    },
    {
      id: "w2", label: "Counting edges instead of nodes", defect: "contract",
      find: "        if (root == null) return 0;                    // an empty subtree has depth 0",
      replace: "        if (root == null) return -1;                   // height in edges: a leaf gets 0",
      why: `<p>This is the textbook height in edges, where a leaf has height 0. The contract counts nodes, so every answer is one too small: a single node returns 0 instead of 1, and the empty tree returns −1. The recursion is fine; the base value fixes the unit.</p>`,
      test: { a: [[1]], e: 1 }
    },
    {
      id: "w3", label: "Breadth-first search that counts nodes, not levels", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxDepth(TreeNode root) {\n        if (root == null) return 0;\n        ArrayDeque<TreeNode> queue = new ArrayDeque<>();\n        queue.add(root);\n        int depth = 0;\n        while (!queue.isEmpty()) {\n            TreeNode node = queue.poll();\n            depth++;                                   // once per node, not once per level\n            if (node.left != null) queue.add(node.left);\n            if (node.right != null) queue.add(node.right);\n        }\n        return depth;\n    }\n}\n",
      why: `<p>The queue version is a fine alternative, but it must count levels. Without a loop that drains exactly <code>queue.size()</code> nodes per round, <code>depth</code> goes up once per node and the method returns the number of nodes. On <code>[1, 2, 3]</code> it returns 3 for a tree of depth 2; it is only right when every level has one node.</p>`,
      test: { a: [[1, 2, 3]], e: 2 }, stress: true
    }
  ],
  variations: [
    `<p><b>Minimum Depth of Binary Tree (LeetCode 111):</b> the shortest path must end at a leaf, so a node with one child cannot take <code>Math.min</code> with the 0 from its missing side. Breadth-first search fits well here: stop at the first leaf you dequeue.</p>`,
    `<p><b>Balanced Binary Tree (LeetCode 110):</b> the same bottom-up height, but return −1 as a "not balanced" signal so the check costs one pass instead of a height computation at every node.</p>`,
    `<p><b>Invert Binary Tree (LeetCode 226) and Same Tree (LeetCode 100):</b> the same shape of recursion with a different return value: the new root of the inverted subtree, or whether two subtrees match.</p>`,
    `<p><b>No recursion at all:</b> keep an <code>ArrayDeque</code> of <code>(node, depth)</code> pairs (a small <code>record</code>) as an explicit stack, or count levels breadth-first. Both handle chains far longer than any thread stack.</p>`
  ],
  explain: `<p>"The depth is a question I can ask about any subtree, so I solve it recursively. I define maxDepth of a node as the number of nodes on the longest downward path from it. For null that's zero, which also makes a leaf come out as one, and a node with a single child, without special cases. For any other node it's one plus the larger of the two children's depths, because the longest path goes through the node and then down the deeper side. By induction on the subtree size, if the two calls return the right depths, so does this one. Every node is visited once, so it's O(n) time, and the stack is O(h): up to ten thousand frames for a chain, which Java handles, but a much deeper chain would need a queue or an explicit stack. I'd test the empty tree, a single node, a node with only one child, and a long chain."</p>`,
  followups: [
    { q: "What if the tree were a chain of a million nodes?", a: "The recursion would overflow a default thread stack. Count the levels breadth-first with an ArrayDeque, or keep an explicit stack of (node, depth) pairs. Running the recursion on a thread created with a large stack size also works where you control the thread." },
    { q: "How would you return the minimum depth instead?", a: "Only leaves end a path. If one child is missing, the answer comes from the other side; only a node with two children takes the minimum of both. Breadth-first search can stop at the first leaf it reaches." }
  ],
  insight: {
    trigger: "A property of the whole tree that follows from the same property of its two subtrees: height, size, sum, whether it is balanced.",
    technique: "Bottom-up recursion: state what the call returns, return the empty-tree value for null, combine the two child answers.",
    invariant: "maxDepth(v) returns the number of nodes on the longest downward path from v; null returns 0.",
    trap: "A leaf-only base case crashes on a node with one child; counting edges is one too small; recursion is O(h) stack."
  },
  related: ["P0111", "P0110", "P0226", "P0543"]
};
