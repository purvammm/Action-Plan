export default {
  id: "P0098",
  source: "LeetCode 98",
  site: "leetcode",
  num: 98,
  title: "Validate Binary Search Tree",
  url: "https://leetcode.com/problems/validate-binary-search-tree/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["bst", "tree-dfs"],
  module: "m15",

  contract: `<p>You get the root of a non-empty binary tree. Return <code>true</code> if it is a valid <b>binary search tree</b>: for every node, every value in its left subtree is strictly smaller than the node's value, every value in its right subtree is strictly larger, and the two subtrees are search trees themselves. Otherwise return <code>false</code>. Values can be any <code>int</code>, including <code>Integer.MIN_VALUE</code> and <code>Integer.MAX_VALUE</code>.</p>`,
  clarify: [
    { q: "Are equal values allowed anywhere?", a: "No. Left means strictly smaller and right strictly larger, so any repeated value makes the tree invalid." },
    { q: "Is it enough to compare each node with its two children?", a: "No. The rule is about whole subtrees: a grandchild can be on the wrong side of its grandparent while every parent–child pair looks fine." },
    { q: "Which values can occur?", a: "The whole int range, −2³¹ to 2³¹ − 1. So Integer.MIN_VALUE and Integer.MAX_VALUE are legal node values and cannot double as 'no bound' markers." },
    { q: "How large and deep can the tree be?", a: "Up to 10⁴ nodes, possibly a chain, so a recursive check can be 10⁴ calls deep." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 10⁴ · −2³¹ ≤ <code>Node.val</code> ≤ 2³¹ − 1</p>`,
  target: `<p>Every node must be examined, so O(n) is the floor, and one pass reaches it. Checking each node against its entire subtree also works but costs O(n·h), about 5·10⁷ comparisons on a chain of 10⁴. The value range is the constraint that shapes the code: bounds that start at "no bound" must be wider than every <code>int</code>.</p>`,
  handExample: {
    input: "root = [8, 3, 10, 1, 9, null, 12]",
    answer: "false",
    accept: ["false", "no", "invalid"],
    explain: `<p>8 has children 3 and 10; 3 has children 1 and 9; 10 has a right child 12. Every parent–child pair looks right (9 is larger than its parent 3), but 9 lies in 8's left subtree, where every value must be smaller than 8. So the tree is not a search tree.</p>`
  },
  six: {
    contract: "Return whether every node is strictly greater than everything in its left subtree and strictly smaller than everything in its right subtree.",
    constraints: "Up to 10⁴ nodes over the whole int range: O(n) time, O(h) stack; Integer.MIN_VALUE and MAX_VALUE are legal values, so the bounds must be long or nullable.",
    example: "[8, 3, 10, 1, 9, null, 12] → false: 9 sits in 8's left subtree.",
    brute: "For every node, scan its whole left subtree for a value that is not smaller and its right subtree for one that is not larger: O(n·h). Or write the in-order sequence into a list and check that it strictly increases: O(n) time and memory.",
    bottleneck: "A node's ancestors impose only two constraints that matter: the tightest lower bound and the tightest upper bound. Passing that window down checks every node once, against all its ancestors at the same time.",
    invariant: "valid(v, lo, hi) is called with exactly the window (lo, hi) that v's ancestors allow and returns whether v's subtree is a search tree inside it. It breaks if a node is compared only with its parent."
  },
  hints: {
    h1: `<p>A node can be fine next to its parent and still be in the wrong place. Which nodes, other than its parent, restrict the value a node may hold?</p>`,
    h2: `<p>Each ancestor whose left subtree contains the node gives it an upper bound, and each ancestor whose right subtree contains it gives a lower bound. Only the tightest bound on each side matters, so pass a window <code>(lo, hi)</code> down the recursion. What window should the root get, when every <code>int</code> is a legal value?</p>`,
    idea: `<p><code>valid(node, lo, hi)</code>: <code>null</code> is valid; otherwise require <code>lo &lt; node.val &lt; hi</code>, then return <code>valid(node.left, lo, node.val) &amp;&amp; valid(node.right, node.val, hi)</code>. Start with <code>long</code> bounds, <code>Long.MIN_VALUE</code> and <code>Long.MAX_VALUE</code> (or <code>Integer</code> parameters where <code>null</code> means no bound), so no node value can equal a bound by accident.</p>`
  },
  steps: [
    { label: "Write the rule for whole subtrees", html: `<p>A tree is a search tree when its root is larger than everything on its left, smaller than everything on its right, and both subtrees are search trees. "Everything" is the part that a parent check misses.</p>` },
    { label: "Collapse the ancestors into one window", html: `<p>Walking down from the root, each step left sets a new upper bound (the node you left from), and each step right sets a new lower bound. The latest bound on each side is the tightest, so a node only needs the open window <code>(lo, hi)</code>.</p>` },
    { label: "Check the node, then narrow the window", html: `<p>Return <code>false</code> unless <code>lo &lt; node.val &lt; hi</code>. The left child then gets <code>(lo, node.val)</code> and the right child <code>(node.val, hi)</code>.</p>` },
    { label: "Choose bounds no value can equal", html: `<p>Use <code>long</code> parameters starting at <code>Long.MIN_VALUE</code> and <code>Long.MAX_VALUE</code>: every <code>int</code>, including <code>Integer.MIN_VALUE</code> and <code>Integer.MAX_VALUE</code>, lies strictly inside. <code>Integer</code> parameters with <code>null</code> for "no bound" work too.</p>` },
    { label: "Stop at the first violation", html: `<p>Combine the two calls with <code>&amp;&amp;</code>: when the left subtree fails, Java does not evaluate the right call, so the check ends as soon as the answer is known.</p>` }
  ],
  correctness: `<p><b>Return-value design: a window down, a verdict up.</b> The window <code>(lo, hi)</code> is state passed down, summarising every ancestor at once, as the path maximum does in Count Good Nodes. The boolean is the answer passed up. The window is what turns a local check into a check of the whole subtree rule.</p>
<p><b>Claim.</b> For every subtree T and bounds lo &lt; hi, <code>valid(T, lo, hi)</code> returns <code>true</code> exactly when T is a search tree and all its values lie strictly between lo and hi.</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base case:</i> an empty T is a search tree with no values, and the call returns <code>true</code>. <i>Inductive step:</i> let T have root value v and subtrees A and B. T is a search tree with values in (lo, hi) exactly when (1) lo &lt; v &lt; hi, (2) A is a search tree with values in (lo, v), and (3) B is a search tree with values in (v, hi). Indeed, if (1)–(3) hold, every value in A is below v and every value in B above it, both subtrees are search trees, and all values lie in (lo, hi); conversely, the search-tree rule at the root forces A's values below v and B's above v, and they lie in (lo, hi) because they are values of T. The call tests (1) directly, and by the induction hypothesis its two recursive calls decide (2) and (3) exactly, so it returns the right answer.</p>
<p><b>Conclusion.</b> Every <code>int</code> lies strictly between <code>Long.MIN_VALUE</code> and <code>Long.MAX_VALUE</code>, so the first call's window excludes nothing, and it returns whether the whole tree is a search tree. A parent-only check enforces just the bound from the parent, which is the window's latest bound on one side; it forgets the other side, which is where the grandparents' constraints live.</p>`,
  complexity: `<p><b>Time:</b> each node is visited at most once with two comparisons, and the null links once each: O(n). The search stops at the first violation, so invalid trees often finish early.</p>
<p><b>Space:</b> O(h) for the call stack, two <code>long</code>s per frame. A chain of 10⁴ nodes means 10⁴ frames. In a measurement with JDK 21, a default 1 MB thread stack held about 9 100 frames of a method of this shape on a cold run, so a 10⁴ chain is at the edge there; the harness runs your code on a 64 MB stack, which held about 1.6 million. The iterative alternative, an in-order walk with an <code>ArrayDeque</code> that compares each value with the previous one, keeps the O(h) storage on the heap instead.</p>`,
  traceNote: `<p>One row per node visited, in preorder. Going left lowers the upper bound to the node's value, going right raises the lower bound. Node 3 receives the window (5, 6): it is smaller than its parent 6, as a left child should be, but it is not above 5. The check stops there, and node 7 is never visited, because <code>&amp;&amp;</code> skips the right call once the left call has returned <code>false</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Comparing each node only with its children", defect: "invariant",
      code: "class Solution {\n    public boolean isValidBST(TreeNode root) {\n        if (root == null) return true;\n        if (root.left != null && root.left.val >= root.val) return false;    // only parent and child\n        if (root.right != null && root.right.val <= root.val) return false;\n        return isValidBST(root.left) && isValidBST(root.right);\n    }\n}\n",
      why: `<p>Every parent–child pair can be in order while a deeper node is on the wrong side of an ancestor. On <code>[5, 4, 6, null, null, 3, 7]</code>, 3 is a correct left child of 6, but it lies in 5's right subtree, where every value must exceed 5; this version answers <code>true</code>. The search-tree rule is about whole subtrees, and the window carries the constraints of all ancestors, not just the parent's.</p>`,
      test: { a: [[5, 4, 6, null, null, 3, 7]], e: false }, stress: true
    },
    {
      id: "w2", label: "Integer.MIN_VALUE and MAX_VALUE as 'no bound'", defect: "constraint",
      find: "        return valid(root, Long.MIN_VALUE, Long.MAX_VALUE);       // long: wider than every int value",
      replace: "        return valid(root, Integer.MIN_VALUE, Integer.MAX_VALUE);   // these are legal node values",
      why: `<p>The window is open, so a node equal to a bound is rejected. That is right for real bounds, but <code>Integer.MAX_VALUE</code> is also a legal node value: the one-node tree <code>[2147483647]</code> is valid, and this version answers <code>false</code> because the value equals the pretend upper bound. The same happens at the bottom with <code>Integer.MIN_VALUE</code>. "No bound" must be something no value can equal: a wider type, or <code>null</code>.</p>`,
      test: { a: [[2147483647]], e: true }
    },
    {
      id: "w3", label: "Letting equal values through", defect: "contract",
      find: "        if (node.val <= lo || node.val >= hi) return false;       // outside the window",
      replace: "        if (node.val < lo || node.val > hi) return false;         // equal values slip through",
      why: `<p>Left means strictly smaller and right strictly larger, so the window is open at both ends. With <code>&lt;</code> and <code>&gt;</code>, a child equal to its parent passes: <code>[1, 1]</code> is reported valid, but the contract allows no repeated values.</p>`,
      test: { a: [[1, 1]], e: false }
    }
  ],
  variations: [
    `<p><b>The in-order check:</b> a binary tree is a search tree exactly when its in-order sequence strictly increases. Walk it with an explicit stack (Binary Tree Inorder Traversal, LeetCode 94) and compare each value with the previous one, kept in a <code>long</code> or a nullable <code>Integer</code> so that <code>Integer.MIN_VALUE</code> is not mistaken for "nothing yet".</p>`,
    `<p><b>Kth Smallest Element in a BST (LeetCode 230):</b> the same in-order walk, stopped at the k-th value.</p>`,
    `<p><b>Recover Binary Search Tree (LeetCode 99):</b> exactly two values were swapped. The in-order sequence then drops in one or two places; the first drop gives the first wrong node, the last drop the second, and swapping their values repairs the tree.</p>`,
    `<p><b>Maximum Sum BST in Binary Tree (LeetCode 1373):</b> information flows the other way: each call returns whether its subtree is a search tree, with its minimum, maximum and sum, and the parent checks <code>left.max &lt; val &lt; right.min</code>.</p>`
  ],
  explain: `<p>"A search tree needs every value in a node's left subtree to be smaller and every value in its right subtree to be larger, strictly. Checking each node only against its children isn't enough, because a grandchild can sit on the wrong side of its grandparent. So I pass down a window: the open interval of values this node is allowed to have, given all its ancestors. The root gets no bounds; going left, the node's value becomes the new upper bound, and going right it becomes the new lower bound. A node outside its window makes the answer false, and I combine the two subtree checks with double-ampersand, so it stops at the first violation. Values can be Integer.MIN_VALUE and MAX_VALUE, so I use long bounds that start outside the int range. By induction on the subtree, valid of a node and its window is true exactly when that subtree is a search tree inside the window. It's O(n) time and O(h) stack. I'd test a grandchild on the wrong side, equal values, and single nodes holding the two extreme ints."</p>`,
  followups: [
    { q: "Can you do it without recursion?", a: "Yes: an iterative in-order walk with an ArrayDeque as the stack, comparing each popped value with the previous one. Keep the previous value in a long initialised to Long.MIN_VALUE, or in an Integer that starts as null. O(n) time, O(h) heap memory." },
    { q: "What if equal values were allowed, always placed in the right subtree?", a: "Then the window is half-open: a left subtree must stay strictly below the node, and a right subtree may contain values equal to it. Pass the node's value as an exclusive upper bound to the left call and as an inclusive lower bound to the right call, for example with a flag or by comparing lo ≤ val for right descendants." }
  ],
  insight: {
    trigger: "Check, or rely on, the search-tree property of a whole tree: validate it, repair it, or read it in order.",
    technique: "Pass an open window (lo, hi) down: the left child gets (lo, val), the right child (val, hi); or compare consecutive in-order values.",
    invariant: "valid(v, lo, hi) receives exactly the window v's ancestors allow and returns whether v's subtree fits it as a search tree.",
    trap: "Checking only parent and child, Integer.MIN_VALUE and MAX_VALUE as 'no bound' although they are legal values, and allowing equal values."
  },
  related: ["P0094", "P0230", "P0099", "P0450"]
};
