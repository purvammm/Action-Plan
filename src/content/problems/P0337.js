export default {
  id: "P0337",
  source: "LeetCode 337",
  site: "leetcode",
  num: 337,
  title: "House Robber III",
  url: "https://leetcode.com/problems/house-robber-iii/",
  difficulty: "Medium",
  tier: 3,
  minutes: 35,
  patterns: ["dp-tree", "tree-dfs", "recursion"],
  module: "m14",

  contract: `<p>The houses of a neighbourhood form a binary tree, and each node's value is the money in that house (never negative). A thief may rob any set of houses, as long as no two robbed houses are <b>directly linked</b>, that is, no parent is robbed together with its child. Return the largest total he can take. The tree has at least one house.</p>`,
  clarify: [
    { q: "Which pairs count as directly linked?", a: "Only a parent and its child. Two siblings, or a grandparent and a grandchild, can both be robbed." },
    { q: "Must the root be robbed?", a: "No. Any valid set counts, with or without the root." },
    { q: "Can a house hold 0, or a negative amount?", a: "Values run from 0 to 10⁴, so never negative. Leaving a house out is always allowed, so the answer is at least 0." },
    { q: "Can the total overflow, and how deep is the tree?", a: "At most 10⁴ houses of 10⁴ each, so the total is at most 10⁸ and fits in an int. A chain of 10⁴ makes the recursion 10⁴ calls deep." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 10⁴ · 0 ≤ <code>Node.val</code> ≤ 10⁴</p>`,
  target: `<p>With n = 10⁴, trying every subset (2ⁿ) is out of the question, and so is the natural recursion "rob this house and solve its grandchildren, or skip it and solve its children", which solves the same subtrees again and again: on a chain its number of calls grows like the Fibonacci numbers. The target is O(n): solve each subtree once, returning two numbers.</p>`,
  handExample: {
    input: "root = [6, 9, 2, null, 4, 7]",
    answer: "17",
    accept: ["17", "seventeen"],
    explain: `<p>6 has children 9 and 2; 9 has a right child 4, and 2 has a left child 7. Robbing 6 rules out 9 and 2 but allows both grandchildren: 6 + 4 + 7 = 17. Skipping 6, the best is 9 + 7 = 16 (9 and 7 are not linked). Robbing the two richest houses, 9 and 7, is therefore not the best plan.</p>`
  },
  six: {
    contract: "Choose houses (nodes) so that no parent and child are both chosen, maximising the total; values are at least 0 and the tree is non-empty.",
    constraints: "Up to 10⁴ houses of at most 10⁴: the total fits in an int (≤ 10⁸); O(n) is needed; the recursion can be 10⁴ deep.",
    example: "[6, 9, 2, null, 4, 7] → 17: the root with its grandchildren 4 and 7.",
    brute: "Every subset, checking each parent–child pair: O(2ⁿ·n). The direct recursion max(val + grandchildren, children) is correct but recomputes subtrees: exponential on a chain.",
    bottleneck: "A parent needs only two facts about each child's subtree: the best total if the child is robbed, and the best if it is not. Returning both from one call solves every subtree exactly once.",
    invariant: "loot(v) returns (best with v robbed, best with v left alone) for v's subtree. It breaks if 'left alone' forces the children to be robbed instead of letting each choose its better state."
  },
  hints: {
    h1: `<p>Decide about the root first: rob it or not. What does each choice force, or allow, for its two children? Which facts about a child's subtree would you need to compare the two choices?</p>`,
    h2: `<p>Let each call return <i>two</i> numbers for its subtree: the best total when its root is robbed, and the best total when it is not. A robbed node needs both children left alone; a node left alone lets each child be robbed or not, whichever is better. How do you combine the two children's pairs?</p>`,
    idea: `<p>Post-order with a pair, for example a small <code>record Loot(int robbed, int skipped)</code>. <code>null</code> gives (0, 0). For a node: <code>robbed = val + left.skipped + right.skipped</code> and <code>skipped = max(left.robbed, left.skipped) + max(right.robbed, right.skipped)</code>. The answer is the larger of the root's two numbers.</p>`
  },
  steps: [
    { label: "Name the two states of a subtree", html: `<p>For every subtree, keep two answers: the most money if its root is robbed, and the most if its root is left alone. A single number is not enough, because the parent's choice depends on which state the child is in.</p>` },
    { label: "Answer the empty subtree", html: `<p>An empty subtree gives (0, 0): there is nothing to rob in either state. A leaf then comes out as (its value, 0) with no special case.</p>` },
    { label: "Rob the node: leave both children alone", html: `<p><code>robbed = node.val + left.skipped() + right.skipped()</code>. The two subtrees share no edge, so each child's best "left alone" total can be taken independently.</p>` },
    { label: "Skip the node: let each child choose", html: `<p><code>skipped = Math.max(left.robbed(), left.skipped()) + Math.max(right.robbed(), right.skipped())</code>. Leaving the node alone puts no constraint on its children, so each subtree contributes its better state.</p>` },
    { label: "Choose at the root", html: `<p>The root has no parent to constrain it, so the answer is <code>Math.max(robbed, skipped)</code> of the root's pair.</p>` }
  ],
  correctness: `<p><b>Return-value design: recursion up, with a tuple.</b> Nothing needs to go down: a subtree's best totals do not depend on anything above it, except whether its root may be robbed, and both cases are returned. Compare Count Good Nodes in Binary Tree (LeetCode 1448), where the state goes down and only a count comes up. Here the whole state comes up, as a pair.</p>
<p><b>Claim.</b> For every subtree T, <code>loot(T)</code> returns (R, S), where R is the most money from a valid set of houses in T that includes T's root, and S is the most from a valid set that excludes it (both 0 for an empty T).</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base case:</i> an empty T has only the empty set, worth 0 in both states. <i>Inductive step:</i> T has root v and subtrees A and B, whose pairs are correct by the induction hypothesis. No edge joins A and B, so a set in T is valid exactly when its parts in A and in B are valid and, if v is in it, neither child of v is. If v is robbed, both children must be excluded, and the best parts are the best sets of A and of B that exclude their roots: <code>v.val + S_A + S_B</code>. If v is not robbed, the parts in A and B are unconstrained, and the best part of each is the better of its two states: <code>max(R_A, S_A) + max(R_B, S_B)</code>. These are exactly the two values the call returns. This is optimal substructure: an optimal set for T restricted to A is an optimal set for A in the corresponding state, because swapping in a better one would keep T's set valid and increase its total.</p>
<p><b>Conclusion.</b> Every valid set for the whole tree either includes the root or not, so the answer is the larger of the root's two values.</p>`,
  complexity: `<p><b>Time:</b> one call per node and per null link, each doing O(1) work and allocating one small record: O(n). The direct recursion instead calls itself on children and on grandchildren; on a chain its call count satisfies T(n) = T(n − 1) + T(n − 2) + 1, which grows like 1.618ⁿ.</p>
<p><b>Space:</b> O(h) for the call stack; each call keeps two small records alive while it combines them. A chain of 10⁴ nodes means 10⁴ frames. In a measurement with JDK 21, a default 1 MB thread stack held about 6 400 frames of a record-returning method of this shape on a cold run, so a 10⁴ chain would overflow there; the harness runs your code on a 64 MB stack, which held about two million. An <code>int[2]</code> instead of the record works the same way; the record names the two states, which is clearer to read aloud.</p>`,
  traceNote: `<p>Post-order rows, each node after its children. A leaf shows (its value, 0). At the left child 4, robbing gives 4 + 0 + 0 = 4 and leaving it gives 1 + 3 = 4: a tie. At the root, robbing gives 3 + 4 + 1 = 8 (both children left alone), while leaving it gives 4 + 5 = 9, the answer.</p>`,
  wrong: [
    {
      id: "w1", label: "Robbing alternate levels", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int rob(TreeNode root) {\n        int even = 0, odd = 0, depth = 0;                 // levels 0, 2, 4, ... against 1, 3, 5, ...\n        ArrayDeque<TreeNode> queue = new ArrayDeque<>();\n        queue.add(root);\n        while (!queue.isEmpty()) {\n            int sum = 0;\n            for (int size = queue.size(); size > 0; size--) {\n                TreeNode node = queue.poll();\n                sum += node.val;\n                if (node.left != null) queue.add(node.left);\n                if (node.right != null) queue.add(node.right);\n            }\n            if (depth++ % 2 == 0) even += sum; else odd += sum;\n        }\n        return Math.max(even, odd);\n    }\n}\n",
      why: `<p>Taking every second level never robs a parent with its child, but it is only one family of valid plans. The best plan can take different levels in different branches. On <code>[2, 1, 3, null, 4]</code>, the even levels give 2 + 4 = 6 and the odd levels 1 + 3 = 4, but robbing 3 (level 1, right) together with 4 (level 2, left) gives 7. A greedy rule needs an exchange argument, and this one has a counterexample.</p>`,
      test: { a: [[2, 1, 3, null, 4]], e: 7 }
    },
    {
      id: "w2", label: "The direct recursion without memoisation", defect: "too-slow",
      code: "class Solution {\n    public int rob(TreeNode root) {\n        if (root == null) return 0;\n        int take = root.val;                               // rob root: go to the grandchildren\n        if (root.left != null) take += rob(root.left.left) + rob(root.left.right);\n        if (root.right != null) take += rob(root.right.left) + rob(root.right.right);\n        int leave = rob(root.left) + rob(root.right);      // skip root: the children are free\n        return Math.max(take, leave);\n    }\n}\n",
      why: `<p>The logic is right, but each call solves its grandchildren directly and again through its children, so subtrees are solved many times over. On a chain the call count grows like the Fibonacci numbers, about 1.618ⁿ, and a chain of 10⁴ houses never finishes. Memoising <code>rob</code> in a <code>HashMap&lt;TreeNode, Integer&gt;</code> fixes the time; returning both states from one call fixes it without a map.</p>`,
      perf: 2
    },
    {
      id: "w3", label: "Leaving a node alone forces its children to be robbed", defect: "invariant",
      find: "        int skipped = Math.max(left.robbed(), left.skipped())\n                    + Math.max(right.robbed(), right.skipped());           // each child chooses freely",
      replace: "        int skipped = left.robbed() + right.robbed();     // assumes the children are robbed",
      why: `<p>"Left alone" means the node puts no constraint on its children, so each child may also be left alone. This version reads it as "the children are robbed", which rules out two skipped houses in a row. On the chain <code>[4, 1, null, 2, null, 3]</code> the best plan robs 4 and 3 and skips both 1 and 2, for 7; this version cannot skip two in a row and returns 6.</p>`,
      test: { a: [[4, 1, null, 2, null, 3]], e: 7 }, stress: true
    }
  ],
  variations: [
    `<p><b>House Robber (LeetCode 198):</b> the same two states along an array, where each house has one neighbour on each side. Keeping only the previous pair gives O(1) space.</p>`,
    `<p><b>House Robber II (LeetCode 213):</b> the houses form a circle, so the first and last are neighbours. Solve the array version twice, once without the first house and once without the last, and take the larger.</p>`,
    `<p><b>AtCoder DP Contest P, Independent Set:</b> the same two states on a general tree given as edges, but counting the ways to colour nodes so that no two black nodes are adjacent: the products of the children's counts replace the sums and maxima.</p>`,
    `<p><b>Binary Tree Cameras (LeetCode 968):</b> three states per node instead of two (has a camera, covered by a child, not covered yet), combined bottom-up in the same way.</p>`
  ],
  explain: `<p>"For any subtree, its best total depends on one thing from above: whether its root is allowed to be robbed. So I return both answers from each call, as a small record: the best if this node is robbed, and the best if it's left alone. For null both are zero. If I rob a node, both children must be left alone, so it's the node's value plus each child's 'left alone' total. If I leave a node alone, each child is free, so I add the better of each child's two numbers. The two subtrees share no edge, so they can be combined independently; by induction on the subtree, each call returns the two correct optima, and at the root I take the larger. Nothing is passed down; everything comes up. Each node is computed once, so it's O(n) time and O(h) stack. The direct recursion that tries 'rob, then grandchildren' against 'skip, then children' is correct but exponential on a chain, which is why I return the pair. I'd test one house, a parent with one child, a chain where two houses in a row should be skipped, and a tree where alternate levels are not optimal."</p>`,
  followups: [
    { q: "How would you also report which houses to rob?", a: "Keep each node's pair (in a HashMap<TreeNode, Loot> or by recomputing), then walk down from the root: at a node that may be robbed, rob it if robbed ≥ skipped and mark both children as 'must be left alone'; a node that must be left alone is skipped and its children are free again. O(n) time." },
    { q: "Would this work on a general graph instead of a tree?", a: "No. The method relies on a node splitting its subtree into parts with no edges between them. On a general graph the problem is maximum-weight independent set, which is NP-hard. On trees with any number of children it works unchanged: sum the children's values over the adjacency list." }
  ],
  insight: {
    trigger: "Choose nodes of a tree under a rule about neighbours (no parent with its child, every edge covered, cameras) to maximise or minimise a total.",
    technique: "Tree DP: each call returns a small tuple, one best value per state of its root; the parent combines its children's tuples.",
    invariant: "loot(v) = (best with v robbed, best with v left alone) for v's subtree.",
    trap: "Alternate levels (a greedy with a counterexample), the direct rob-or-skip recursion (exponential), and a 'left alone' state that forces the children to be robbed."
  },
  related: ["P0198", "P0213", "P0968", "P1448"]
};
