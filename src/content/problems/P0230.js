export default {
  id: "P0230",
  source: "LeetCode 230",
  site: "leetcode",
  num: 230,
  title: "Kth Smallest Element in a BST",
  url: "https://leetcode.com/problems/kth-smallest-element-in-a-bst/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["bst", "stack", "tree-dfs"],
  module: "m15",

  contract: `<p>You get the root of a binary search tree with n nodes and an integer k with 1 ≤ k ≤ n. Return the k-th smallest of the node values, counting from 1: k = 1 asks for the minimum and k = n for the maximum. The search-tree order is the input's only promise; the tree may be unbalanced.</p>`,
  clarify: [
    { q: "Is k counted from 1?", a: "Yes. k = 1 is the smallest value and k = n the largest." },
    { q: "Is k always valid?", a: "Yes, 1 ≤ k ≤ n, so an answer always exists. The code can still throw an exception after the loop for an impossible k." },
    { q: "Is the tree balanced?", a: "No promise. It can be a chain of 10⁴ nodes, so the height h can equal n." },
    { q: "What if the tree changes often and k-th queries are frequent?", a: "That is the follow-up: store in each node the size of its subtree, and answer each query in O(h) without a traversal." }
  ],
  constraints: `<p>1 ≤ k ≤ n ≤ 10⁴ · 0 ≤ <code>Node.val</code> ≤ 10⁴</p>`,
  target: `<p>With n ≤ 10⁴, copying all values and sorting them is O(n log n) and passes. The search tree is already sorted along its in-order, though, so a walk in increasing order finds the answer at its k-th visit. With an explicit stack the walk can stop right there: O(h + k) time and O(h) memory, where h is the height.</p>`,
  handExample: {
    input: "root = [60, 20, 80, 10, 40, 70, 90, null, null, 30, 50], k = 4",
    answer: "40",
    accept: ["40", "forty"],
    explain: `<p>60 has children 20 and 80; 20 has 10 and 40; 40 has 30 and 50; 80 has 70 and 90. In increasing order the values are 10, 20, 30, 40, 50, 60, 70, 80, 90, and the fourth is 40. The left subtree of 60 alone holds five values, so the answer must be in it.</p>`
  },
  six: {
    contract: "Return the k-th smallest value in a search tree, counting from 1 (k = 1 is the minimum); 1 ≤ k ≤ n.",
    constraints: "Up to 10⁴ nodes in any shape: O(n) is enough, O(h + k) with early stopping is the target; O(h) memory.",
    example: "[60, 20, 80, 10, 40, 70, 90, null, null, 30, 50], k = 4 → 40.",
    brute: "Collect every value into a list, sort it and return element k − 1: O(n log n) time and O(n) memory, ignoring the order the tree already has.",
    bottleneck: "An in-order walk of a search tree produces the values in increasing order, so the k-th value it visits is the answer, and nothing after it is needed.",
    invariant: "The nodes popped so far hold the smallest values in increasing order, and k counts how many are still to pop. It breaks if a node is counted on the way down (preorder)."
  },
  hints: {
    h1: `<p>Which traversal of a search tree lists its values in increasing order? What do you know at the moment that traversal has visited k nodes?</p>`,
    h2: `<p>In-order visits a search tree in increasing order. With an explicit stack you can stop after any visit: push the path down to the left, pop the next smallest node, then continue into its right subtree. At which moment does a node count as visited, and when can you stop?</p>`,
    idea: `<p>Iterative in-order with an <code>ArrayDeque</code>: push left while possible, pop a node, decrement k, and return the node's value when k reaches 0; otherwise continue with <code>node.right</code>. Time O(h + k), memory O(h).</p>`
  },
  steps: [
    { label: "Use the order the tree already has", html: `<p>In a search tree, everything left of a node is smaller and everything right of it is larger, so the in-order (left subtree, node, right subtree) lists the values in increasing order. The k-th node visited in-order is the answer.</p>` },
    { label: "Walk in-order with an explicit stack", html: `<p>From the current node, push every node while moving left. The top of the stack is then the smallest value not yet visited. Pop it, and continue with its right child: everything there comes next in order.</p>` },
    { label: "Count only when a node is popped", html: `<p>A node is visited when it comes off the stack, after its whole left subtree. Decrement k at exactly that moment; counting while pushing would count in preorder.</p>` },
    { label: "Stop at the k-th value", html: `<p>When k reaches 0, return the popped node's value. The rest of the tree, often most of it, is never touched.</p>` },
    { label: "Guard the impossible case", html: `<p>If the loop ends without returning, k was larger than n. The constraints rule that out, so throw an <code>IllegalArgumentException</code> rather than return a made-up value.</p>` }
  ],
  correctness: `<p><b>Why in-order is sorted.</b> By induction on the subtree: the in-order of an empty tree is empty, and for a search tree with root v it is in-order(left), v, in-order(right). Every left value is below v and every right value above it, and by the induction hypothesis both parts are increasing, so the whole sequence increases.</p>
<p><b>Invariant of the loop.</b> This is the loop of Binary Tree Inorder Traversal (LeetCode 94), stopped early. Let S be the in-order sequence. At the top of the outer loop, S consists of the values already popped, then the in-order of <code>node</code>'s subtree, then, for each stacked node from the top, that node followed by the in-order of its right subtree. Pushing left and popping keep this true, so each pop yields the next value of S.</p>
<p><b>Counting.</b> k starts as the requested rank and goes down by one at every pop. After p pops, the popped values are the first p values of S, which are the p smallest values because S increases, and k equals the original k minus p.</p>
<p><b>Termination.</b> Since k ≤ n, the k-th pop happens before the walk runs out of nodes; at that moment k becomes 0, and the popped value is the k-th smallest. The method returns it at once.</p>`,
  complexity: `<p><b>Time:</b> every popped node was pushed once, and the nodes pushed but never popped are on the stack at the end, at most h + 1 of them. So there are k pops and at most k + h + 1 pushes, each O(1) amortised on an <code>ArrayDeque</code>: O(h + k). For k = n that is O(n); for a small k on a balanced tree it is about log₂ n.</p>
<p><b>Space:</b> the stack holds at most one root-to-node path, O(h). The left chain of 10⁴ nodes in the performance tests pushes all of them before the first pop, which is already the answer; the right chain never holds more than one node. There is no recursion, so the depth of the tree never touches the call stack. Sorting a copy instead costs O(n) memory and O(n log n) time.</p>`,
  traceNote: `<p>One row per pop. The values come out in increasing order, 1, 2, 3, and "still to pop" counts down to 0, where the method returns. The stack column shows the nodes still waiting, top first: 5 is still waiting when the walk stops, and 4 and 6 are never reached at all.</p>`,
  wrong: [
    {
      id: "w1", label: "Checking k before counting the popped node", defect: "off-by-one",
      find: "            k--;                                       // one more value counted\n            if (k == 0) return node.val;               // it is the k-th smallest: stop here",
      replace: "            if (k == 0) return node.val;               // checked before this value is counted\n            k--;",
      why: `<p>Testing before decrementing returns the node popped <i>after</i> the k-th one, the (k + 1)-th smallest. On <code>[3, 1, 4, null, 2]</code> with k = 1, the first pop is 1, k is still 1, so the walk moves on and returns 2. Count the node first, then compare; or compare <code>k == 1</code> before decrementing, but not a mix of the two.</p>`,
      test: { a: [[3, 1, 4, null, 2], 1], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Counting nodes on the way down", defect: "update-order",
      find: "            while (node != null) {                     // the smallest unvisited value is down-left\n                stack.push(node);\n                node = node.left;\n            }\n            node = stack.pop();                        // next value in increasing order\n            k--;                                       // one more value counted",
      replace: "            while (node != null) {                     // counted on the way down: preorder\n                if (--k == 0) return node.val;\n                stack.push(node);\n                node = node.left;\n            }\n            node = stack.pop();",
      why: `<p>A node pushed on the way down has not been visited in order yet: its whole left subtree, all smaller values, comes first. Counting at the push counts in preorder. On <code>[2, 1, 3]</code> with k = 1 this returns the root 2 instead of the minimum 1. In the in-order invariant a node may be counted only when it leaves the stack.</p>`,
      test: { a: [[2, 1, 3], 1], e: 1 }
    },
    {
      id: "w3", label: "A recursive counter passed by value", defect: "recursion",
      code: "class Solution {\n    private int answer;\n\n    public int kthSmallest(TreeNode root, int k) {\n        visit(root, k, 0);\n        return answer;\n    }\n\n    // count is a copy: visits made inside the left subtree are lost when the call returns\n    private void visit(TreeNode node, int k, int count) {\n        if (node == null) return;\n        visit(node.left, k, count);\n        count++;\n        if (count == k) { answer = node.val; return; }\n        visit(node.right, k, count);\n    }\n}\n",
      why: `<p>Java passes the <code>int</code> by value, so the visits counted inside the left subtree never reach the caller. On <code>[2, 1, 3]</code> with k = 2, the left call counts 1 and stops, but the root still believes nothing has been counted, so it calls itself number 1, and the right child becomes number 2: the answer comes out as 3 instead of 2. Keep the count in a field, return it from each call, or use the iterative walk.</p>`,
      test: { a: [[2, 1, 3], 2], e: 2 }
    }
  ],
  variations: [
    `<p><b>Frequent updates and many queries (the follow-up):</b> store in every node the size of its subtree. At a node, let s = size(left): if k ≤ s go left; if k = s + 1 the node is the answer; otherwise go right with k − s − 1. Each query is O(h), and an insert or delete updates the sizes along its path.</p>`,
    `<p><b>Binary Search Tree Iterator (LeetCode 173):</b> exactly this loop cut into pieces: the constructor pushes the left path, and <code>next()</code> pops one node and pushes the left path of its right child. O(h) memory and O(1) amortised per call.</p>`,
    `<p><b>The k-th largest:</b> walk in reverse in-order (right subtree, node, left subtree) and stop at the k-th pop, or ask for the (n − k + 1)-th smallest when n is known.</p>`,
    `<p><b>Rank queries in Java's library:</b> <code>TreeMap</code> and <code>TreeSet</code> keep no subtree sizes, so they cannot return the k-th key in O(log n). For rank queries over a changing set, use a Fenwick tree over compressed values (M24) or your own size-augmented tree.</p>`
  ],
  explain: `<p>"In a search tree the in-order traversal visits the values in increasing order, because everything to the left of a node is smaller and everything to the right is larger. So the k-th node visited in-order is the k-th smallest. I do the in-order with an explicit ArrayDeque so I can stop early: push nodes while going left, pop one, and that pop is the next value in sorted order. I decrement k exactly when a node is popped, and when k hits zero I return that value. Otherwise I continue with the popped node's right child. The invariant is that the popped values are the smallest ones, in increasing order. That's O(h plus k) time and O(h) memory, with no recursion, so a chain of ten thousand is fine. If the tree changed often, I'd store subtree sizes in the nodes and answer each query in O(h). I'd test k equal to one and to n, a left chain, a right chain, and an answer that's a right child."</p>`,
  followups: [
    { q: "The tree is modified often and k-th queries are frequent. What would you change?", a: "Augment every node with the size of its subtree. A query compares k with size(left) + 1 at each node and goes left, returns, or goes right with k reduced by size(left) + 1: O(h). Inserts and deletes update the sizes on their path, also O(h); with a balanced tree, h is O(log n)." },
    { q: "How would you return the k-th largest instead?", a: "Mirror the walk: push while going right, pop, decrement k, then move to the left child; the k-th pop is the k-th largest. Alternatively return the (n − k + 1)-th smallest, which needs n first." }
  ],
  insight: {
    trigger: "A rank question on a search tree: the k-th smallest or largest value, the median, the next value after x.",
    technique: "Iterative in-order with an ArrayDeque, counting pops and stopping at the k-th.",
    invariant: "The popped values are the smallest values in increasing order; k counts how many are still to pop.",
    trap: "Counting on the way down (preorder), testing k before counting (the (k + 1)-th), and a recursive counter passed by value."
  },
  related: ["P0094", "P0173", "P0098", "P0450"]
};
