export default {
  id: "P0094",
  source: "LeetCode 94",
  site: "leetcode",
  num: 94,
  title: "Binary Tree Inorder Traversal",
  url: "https://leetcode.com/problems/binary-tree-inorder-traversal/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["tree-dfs", "stack"],
  module: "m14",

  contract: `<p>You get the root of a binary tree, possibly empty. Return the values of all its nodes in <b>in-order</b>: for every node, first everything in its left subtree, then the node itself, then everything in its right subtree. The result is a list with one entry per node; an empty tree gives an empty list. The tree is not a search tree in general, so the result need not be sorted.</p>`,
  clarify: [
    { q: "What exactly is in-order?", a: "Left subtree, then the node, then the right subtree, applied at every node. Preorder puts the node first, postorder last." },
    { q: "Recursive or iterative?", a: "The recursive version is a few lines. The follow-up asks for an iterative one, which is the version to practise: it replaces the call stack with an explicit stack." },
    { q: "Can values repeat, and do they matter?", a: "They can repeat and they never decide anything: the order comes from the shape. Equal values simply appear as many times as their nodes." },
    { q: "What should an empty tree return?", a: "An empty list, not null." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 100 · −100 ≤ <code>Node.val</code> ≤ 100</p>`,
  target: `<p>With at most 100 nodes any linear traversal is instant, so the size is not the point. The target is the shape of the solution: O(n) time with O(h) extra space for the stack, where h is the height, done once with recursion and once with an explicit <code>ArrayDeque</code>.</p>`,
  handExample: {
    input: "root = [2, 1, 4, null, null, 3]",
    answer: "[1, 2, 3, 4]",
    accept: ["[1, 2, 3, 4]", "1, 2, 3, 4", "1 2 3 4", "[1,2,3,4]"],
    explain: `<p>The root 2 has a left child 1 and a right child 4, and 4 has a left child 3. In-order lists 2's left subtree (just 1), then 2, then 4's subtree in in-order: 3 before 4. So 1, 2, 3, 4.</p>`
  },
  six: {
    contract: "Return the node values in in-order (left subtree, node, right subtree at every node); an empty tree gives an empty list.",
    constraints: "At most 100 nodes: O(n) time is trivial; the real requirement is an iterative version with O(h) extra space.",
    example: "[2, 1, 4, null, null, 3] → [1, 2, 3, 4].",
    brute: "The recursive definition: walk(left), add the node, walk(right), appending to one shared list. O(n) time, O(h) call stack.",
    bottleneck: "Nothing is slow. The recursion's hidden state is the call stack; the iterative version must hold the same information, the nodes waiting for their left subtree to finish, in an explicit stack.",
    invariant: "Full in-order = order + inorder(node) + (for each stacked node, top first: the node, then its right subtree). It breaks if a value is added on the way down (that is preorder)."
  },
  hints: {
    h1: `<p>Write the recursive version first and look at what each call has to remember while it is inside its left subtree. Which nodes are "waiting", and in which order will they be visited?</p>`,
    h2: `<p>Keep the waiting nodes in a stack. From any node, the first node to visit is found by going left as far as possible, and every node passed on the way is waiting for its left subtree to finish. What should happen to a node when it comes off the stack?</p>`,
    idea: `<p>Loop while <code>node != null || !stack.isEmpty()</code>. Push nodes while going left. Then pop one: its left subtree is done, so add its value, and continue with <code>node = popped.right</code>. Each node is pushed and popped exactly once.</p>`
  },
  steps: [
    { label: "Start from the definition", html: `<p>In-order of an empty tree is empty; in-order of a tree is in-order(left), the root, in-order(right). A recursive helper <code>walk(node, order)</code> that appends to one shared list is the whole solution, and it is the reference for the iterative one.</p>` },
    { label: "Go left, saving the path", html: `<p>From the current node, push every node while moving to <code>node.left</code>. Each pushed node is waiting: it will be visited once everything to its left is done. When <code>node</code> becomes <code>null</code>, the top of the stack is the leftmost node not yet visited.</p>` },
    { label: "Visit the top", html: `<p>Pop it and add its value to <code>order</code>. Its left subtree is finished (either empty, or already visited), so this is exactly its turn.</p>` },
    { label: "Continue with the right subtree", html: `<p>Set <code>node = popped.right</code> and repeat. The loop runs while there is a subtree to walk or a node still waiting: <code>node != null || !stack.isEmpty()</code>.</p>` }
  ],
  correctness: `<p><b>Return-value design.</b> The recursive version returns nothing from its helper: each call appends its subtree's values to one shared list (an accumulator), so the order of the appends is the answer. Returning a fresh list from every call also works, but only if the caller uses those lists, and the copying costs O(n·h).</p>
<p><b>The recursive version, by induction on the subtree.</b> Claim: <code>walk(T, order)</code> appends exactly the in-order of T. An empty T appends nothing, which is its in-order. For a non-empty T, the two calls are on smaller subtrees, so by the induction hypothesis they append in-order(left) and in-order(right), with the root appended between them: that is the definition.</p>
<p><b>The iterative version, by an invariant.</b> Let R be the in-order of the whole tree. At the top of the outer loop, R equals <code>order</code>, followed by the in-order of <code>node</code>'s subtree, followed by, for each stacked node s from the top down, s itself and then the in-order of s.right.</p>
<p><i>Initialisation:</i> <code>order</code> and the stack are empty and <code>node = root</code>, so the statement reads R = in-order(root). <i>Maintenance:</i> pushing <code>node</code> and moving to <code>node.left</code> rewrites in-order(node) as in-order(node.left), node, in-order(node.right), which is exactly what the new stack entry stands for, so the right side is unchanged. When <code>node</code> is <code>null</code> its in-order is empty, so the next value of R is the top s; popping it, appending s, and setting <code>node = s.right</code> keeps the statement true. <i>Termination:</i> every node is pushed once (when the walk first reaches it) and popped once, so the loop ends after n pops with <code>node == null</code> and an empty stack, and then R = <code>order</code>.</p>`,
  complexity: `<p><b>Time:</b> each node is pushed once and popped once, and each null link is looked at once; <code>ArrayDeque.push</code> and <code>pop</code> and <code>ArrayList.add</code> are O(1) amortised, so O(n) in total.</p>
<p><b>Space:</b> the stack holds only the waiting nodes on the current path, so at most h + 1 entries: O(log n) for a balanced tree, O(n) for a chain. The output list is O(n) on top, which every solution needs. The recursive version uses O(h) call-stack frames instead of stack entries; with at most 100 nodes either is safe here (a default 1 MB Java thread stack holds roughly 12 000 frames of a small recursive tree method in our measurement, and the harness runs your code on a 64 MB stack thread). Morris traversal, which temporarily links each predecessor to its successor, gets the extra space down to O(1).</p>`,
  traceNote: `<p>One row per visit. The stack column shows the nodes still waiting, top first; a node joins it on the way down to the left and leaves it exactly when it is visited. After a visit the walk continues in the "right child" subtree: visiting 2 sends it to 3, and once 3 is done (it has no right child) the next visit is the 4 that was waiting at the bottom of the stack.</p>`,
  wrong: [
    {
      id: "w1", label: "Recursion that drops the returned lists", defect: "recursion",
      code: "import java.util.*;\n\nclass Solution {\n    public List<Integer> inorderTraversal(TreeNode root) {\n        List<Integer> order = new ArrayList<>();\n        if (root == null) return order;\n        inorderTraversal(root.left);         // returns the left subtree's list ... which is ignored\n        order.add(root.val);\n        inorderTraversal(root.right);        // same here\n        return order;\n    }\n}\n",
      why: `<p>Each call builds its own new list, and the caller throws the children's lists away, so only the root's value survives. On <code>[2, 1]</code> the answer is <code>[2]</code>. A recursive call that returns a value must have that value used: either combine the returned lists, or pass one shared list down and append to it.</p>`,
      test: { a: [[2, 1]], e: [1, 2] }
    },
    {
      id: "w2", label: "Recording a value on the way down", defect: "update-order",
      find: "            while (node != null) {                     // go left, saving each node for later\n                stack.push(node);\n                node = node.left;\n            }\n            node = stack.pop();                        // its left subtree is finished\n            order.add(node.val);                       // so it is next in order",
      replace: "            while (node != null) {                     // go left, saving each node for later\n                order.add(node.val);                   // recorded before its left subtree\n                stack.push(node);\n                node = node.left;\n            }\n            node = stack.pop();                        // its left subtree is finished",
      why: `<p>Adding the value when a node is pushed records it before its left subtree, which is preorder, not in-order. On <code>[2, 1]</code> it gives <code>[2, 1]</code>. In the invariant a stacked node stands for "this node, then its right subtree", so its value may only be written when it comes off the stack.</p>`,
      test: { a: [[2, 1]], e: [1, 2] }, stress: true
    },
    {
      id: "w3", label: "Mixing queue and stack methods on ArrayDeque", defect: "collection-trap",
      find: "                stack.push(node);",
      replace: "                stack.add(node);                       // add puts it at the tail; pop takes the head",
      why: `<p><code>ArrayDeque</code> is both a stack and a queue: <code>push</code> and <code>pop</code> work at the head, while <code>add</code> and <code>offer</code> append at the tail. With <code>add</code> and <code>pop</code> together it behaves as a queue, so the node pushed first comes out first. On <code>[2, 1]</code> the root comes out before its left child: <code>[2, 1]</code>. Use <code>push</code> with <code>pop</code>, or <code>offerLast</code> with <code>pollLast</code>, consistently.</p>`,
      test: { a: [[2, 1]], e: [1, 2] }
    }
  ],
  variations: [
    `<p><b>Binary Tree Preorder Traversal (LeetCode 144):</b> record the value when the node is first reached. The simplest iterative form pushes the root, then repeatedly pops a node, records it, and pushes its right child before its left child.</p>`,
    `<p><b>Binary Tree Postorder Traversal (LeetCode 145):</b> the node comes after both subtrees. One iterative form runs a "node, right, left" preorder and reverses the result; another keeps the last visited node to know whether the right subtree is finished.</p>`,
    `<p><b>Validate Binary Search Tree (LeetCode 98) and Kth Smallest Element in a BST (LeetCode 230):</b> in-order visits a search tree in increasing order, so you can compare each value with the previous one, or stop at the k-th visit.</p>`,
    `<p><b>Binary Search Tree Iterator (LeetCode 173):</b> this exact loop, cut into pieces: <code>next()</code> pops one node and pushes the left path of its right child, O(h) memory and O(1) amortised per call.</p>`
  ],
  explain: `<p>"In-order means left subtree, node, right subtree, at every node. Recursively that's three lines appending to one shared list. The follow-up wants it iterative, so I make the call stack explicit with an ArrayDeque. From the current node I go left as far as possible and push every node on the way: they're all waiting for their left side to finish. When I can't go further left, the top of the stack is the next node in order, so I pop it, record it, and move to its right child, and repeat while I have a node or the stack isn't empty. The invariant is that the answer is what I've recorded, then the current subtree, then each stacked node followed by its right subtree. Every node is pushed and popped once, so it's O(n) time and O(h) extra space. I'd test an empty tree, a left chain, a right chain, and a node with only a left child."</p>`,
  followups: [
    { q: "Can you do it with O(1) extra space?", a: "Morris traversal: before going into a node's left subtree, make the rightmost node of that subtree point back to the node, so you can return without a stack; remove the link on the way back. O(n) time, O(1) extra space, and the tree is restored at the end." },
    { q: "How would you turn this into an iterator with next() and hasNext()?", a: "Keep the stack as a field. The constructor pushes the left path from the root; next() pops a node, pushes the left path of its right child, and returns the value; hasNext() checks whether the stack is empty. That is O(h) memory and O(1) amortised per next()." }
  ],
  insight: {
    trigger: "Visit every node of a binary tree in a fixed order, especially in-order on a search tree, without recursion.",
    technique: "An explicit ArrayDeque stack: push while going left, pop and visit, then move to the right child.",
    invariant: "Answer = recorded values + in-order(current subtree) + for each stacked node: the node, then its right subtree.",
    trap: "Recording on the way down gives preorder; add with pop on ArrayDeque gives a queue; recursive calls whose returned lists are ignored."
  },
  related: ["P0144", "P0145", "P0098", "P0230", "P0173"]
};
