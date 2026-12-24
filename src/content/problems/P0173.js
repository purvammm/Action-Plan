export default {
  id: "P0173",
  source: "LeetCode 173",
  site: "leetcode",
  num: 173,
  title: "Binary Search Tree Iterator",
  url: "https://leetcode.com/problems/binary-search-tree-iterator/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["bst", "stack", "design"],
  module: "m15",

  contract: `<p>Design a class <code>BSTIterator</code> that hands out the values of a binary search tree one at a time, in increasing order (the tree's in-order sequence). The constructor receives the root. <code>next()</code> returns the next value, so the first call returns the smallest. <code>hasNext()</code> returns <code>true</code> while at least one value has not been returned yet, and it does not move the iterator. Every call to <code>next()</code> is valid: a value always remains when it is called.</p>`,
  clarify: [
    { q: "Does hasNext() move the iterator?", a: "No. It only reports whether a value remains. Two calls in a row give the same answer, and the following next() returns the same value either way." },
    { q: "Can next() be called after the last value?", a: "No, the contract promises that every next() is valid. In the stack version, ArrayDeque.pop would throw a NoSuchElementException, which is a reasonable reaction to a broken promise." },
    { q: "Is the tree balanced?", a: "No promise. It can be a chain of 10⁵ nodes, so the height h can be as large as n." },
    { q: "How much memory may the iterator use?", a: "The follow-up asks for O(h) memory, where h is the height, with O(1) average time per call. Copying every value into a list works, but it uses O(n) memory." },
    { q: "Can the tree change while we iterate?", a: "No, it stays fixed. If it could change, the iterator would have to detect that, as Java's own collection iterators do." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 10⁵ · 0 ≤ <code>Node.val</code> ≤ 10⁶ · at most 10⁵ calls to <code>hasNext</code> and <code>next</code> in total · every call to <code>next</code> is valid</p>`,
  target: `<p>There are 10⁵ calls on up to 10⁵ nodes. Any design with O(1) or O(log n) work per call passes; re-walking the tree on every call is O(n) per call and up to 10¹⁰ steps in total. Copying the in-order sequence in the constructor costs O(n) once and O(1) per call, so it is fast, but it holds all n values. The follow-up wants O(1) average time <i>and</i> O(h) memory, which is exactly the explicit stack of the iterative in-order walk, paused between calls. Note that O(h) time per call is not good enough: on a chain, h = n.</p>`,
  handExample: {
    input: "root = [5, 3, 8, 1, 4, null, 9]; calls: next(), next(), next(), hasNext(), next(). What do the five calls return?",
    answer: "1, 3, 4, true, 5",
    accept: ["1, 3, 4, true, 5", "1 3 4 true 5", "[1, 3, 4, true, 5]"],
    explain: `<p>5 has children 3 and 8; 3 has children 1 and 4; 8 has a right child 9. In increasing order the values are 1, 3, 4, 5, 8, 9. The first three calls to <code>next()</code> return 1, 3 and 4; <code>hasNext()</code> returns <code>true</code> because 5, 8 and 9 remain, and it does not use up a value, so the last <code>next()</code> returns 5.</p>`
  },
  six: {
    contract: "An iterator over a search tree's values in increasing order: next() returns the next value (the smallest first), hasNext() reports whether one remains without moving; every next() is valid.",
    constraints: "Up to 10⁵ nodes and 10⁵ calls, and the tree may be a chain: O(1) amortised per call, and the follow-up asks for O(h) memory.",
    example: "[5, 3, 8, 1, 4, null, 9]: next, next, next, hasNext, next → 1, 3, 4, true, 5.",
    brute: "Copy the in-order sequence into a list in the constructor and walk an index along it: O(n) once, O(1) per call, but O(n) memory.",
    bottleneck: "The copy stores every value although a call only needs the next one. An iterative in-order walk needs nothing but its stack of waiting nodes, so the walk can be paused between calls and resumed.",
    invariant: "The stack holds, top first, the nodes still to be returned whose left subtrees are finished; the values to come are each stacked node followed by its right subtree. It breaks if next() pushes only the right child instead of the right child's whole left path."
  },
  hints: {
    h1: `<p>Recall the iterative in-order traversal with an explicit stack. Between visiting one node and the next, what does that loop need to remember?</p>`,
    h2: `<p>Only its stack. After pushing the path that goes left from the root, the top is the smallest value. When you pop a node, which nodes must go onto the stack so that the top is again the next value in order?</p>`,
    idea: `<p>Keep an <code>ArrayDeque&lt;TreeNode&gt;</code>. The constructor pushes the left path from the root (the root, its left child, that child's left child, and so on). <code>next()</code> pops the top node, pushes the left path of its right child, and returns the popped value. <code>hasNext()</code> returns <code>!stack.isEmpty()</code>.</p>`
  },
  steps: [
    { label: "Start from the iterative in-order walk", html: `<p>In-order visits a search tree in increasing order. The loop from Kth Smallest Element in a BST pushes nodes while going left, pops the next value, and continues into the popped node's right subtree. An iterator is that loop, stopped after each pop and resumed on the next call.</p>` },
    { label: "Push the left path in the constructor", html: `<p><code>pushLeftPath(root)</code> pushes nodes while moving left until it reaches <code>null</code>. The last node pushed has no left child, so it holds the smallest value, and it is on top.</p>` },
    { label: "Pop the next value, then prepare its successor", html: `<p><code>next()</code> pops the top node. If it has a right subtree, the successor is that subtree's leftmost node, so push the left path of <code>node.right</code>. If it has none, the successor is the nearest ancestor still waiting, which is already on the stack. Return the popped value.</p>` },
    { label: "Answer hasNext() without moving", html: `<p>Return <code>!stack.isEmpty()</code>. All the state lives in the one stack, so there is no second field that could fall out of step with it.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Let S be the sequence of values not yet returned, in increasing order. Between calls, S consists of the stacked nodes from the top down, each one followed by the in-order sequence of its right subtree.</p>
<p><b>Initialisation.</b> The constructor pushes the left path p₀ (the root), p₁ = p₀.left, …, p<sub>k</sub>, where p<sub>k</sub> has no left child. Expanding the in-order sequence of the root along this path gives p<sub>k</sub>, in-order(p<sub>k</sub>.right), p<sub>k−1</sub>, in-order(p<sub>k−1</sub>.right), …, p₀, in-order(p₀.right), which is the invariant with p<sub>k</sub> on top.</p>
<p><b>Maintenance.</b> <code>next()</code> pops the top node t. By the invariant, t's value is the first value of S, so returning it is right, and what remains is in-order(t.right) followed by the rest. <code>pushLeftPath(t.right)</code> expands in-order(t.right) exactly as the constructor expanded the whole tree, so the invariant holds again. <code>hasNext()</code> changes nothing.</p>
<p><b>hasNext.</b> Every stacked node contributes at least its own value to S, so S is empty exactly when the stack is empty.</p>
<p><b>Memory.</b> Every node on the stack is an ancestor of the nodes above it: true after the constructor, and after a pop, the nodes pushed lie in the right subtree of the popped node t, below every remaining ancestor of t. So the stack is always part of one root-to-node path, and it never holds more than h + 1 nodes.</p>`,
  complexity: `<p><b>Time:</b> every node is pushed exactly once (when the left path that contains it is walked) and popped exactly once (by the <code>next()</code> that returns it). n calls to <code>next()</code> therefore cost O(n) in total: O(1) amortised per call. A single call can cost O(h): on a left chain the constructor pushes all 10⁵ nodes before the first value comes out. <code>hasNext()</code> is O(1). <code>ArrayDeque.push</code> and <code>pop</code> are O(1) amortised: the deque is a circular array that doubles when it fills.</p>
<p><b>Space:</b> O(h) for the stack, by the memory argument above: about 17 references for a balanced tree of 10⁵ nodes, and up to 10⁵ for a chain. The list copy always holds n boxed <code>Integer</code> values. Keeping that copy and calling <code>ArrayList.remove(0)</code> in <code>next()</code> would also make every call O(n), because <code>remove(0)</code> shifts all the elements behind it.</p>`,
  traceNote: `<p>Each row shows the stack after the call, top first. The constructor pushes the left path 7, 3, so 3 is on top. Returning 3 pushes nothing, because 3 has no right child. Returning 7 pushes the left path of its right child 15, so 9 lands on top of 15. The stack never holds more than two nodes here: one root-to-node path of this three-level tree.</p>`,
  wrong: [
    {
      id: "w1", label: "Pushing only the right child", defect: "invariant",
      find: "        pushLeftPath(node.right);             // its successor is the leftmost node of its right subtree",
      replace: "        if (node.right != null) stack.push(node.right);   // only the right child itself",
      why: `<p>The successor of a node with a right subtree is the <i>leftmost</i> node of that subtree, not its root. Pushing only <code>node.right</code> puts the right subtree's root on top, above smaller values that are never pushed. On <code>[2, null, 4, 3]</code> the iterator returns 2 and then 4, skipping 3 for good. The invariant needs every stacked node's left subtree to be finished, and pushing the whole left path is what makes that true.</p>`,
      test: { ops: ["BSTIterator", "next", "next"], a: [[[2, null, 4, 3]], [], []], e: [null, 2, 3] }
    },
    {
      id: "w2", label: "A lazy walk whose hasNext() forgets half the state", defect: "invariant",
      code: "import java.util.*;\n\nclass BSTIterator {\n    private final ArrayDeque<TreeNode> stack = new ArrayDeque<>();\n    private TreeNode cur;                      // the subtree still to be walked\n\n    public BSTIterator(TreeNode root) {\n        cur = root;                            // nothing is pushed before the first next()\n    }\n\n    public int next() {\n        while (cur != null) {\n            stack.push(cur);\n            cur = cur.left;\n        }\n        TreeNode node = stack.pop();\n        cur = node.right;\n        return node.val;\n    }\n\n    public boolean hasNext() {\n        return !stack.isEmpty();               // ignores the subtree in cur\n    }\n}\n",
      why: `<p>This version moves the push-left loop into <code>next()</code>, which is a correct way to pause the walk, but then the values still to come are the stack <i>plus</i> the subtree in <code>cur</code>. Its <code>hasNext()</code> looks only at the stack, so it answers <code>false</code> before the first call on a one-node tree, and again whenever the node just returned has a right child. Either check <code>cur != null || !stack.isEmpty()</code>, or keep all the state in the stack, as the reference does.</p>`,
      test: { ops: ["BSTIterator", "hasNext"], a: [[[1]], []], e: [null, true] }
    },
    {
      id: "w3", label: "Searching for the successor from the root on every call", defect: "too-slow",
      code: "import java.util.*;\n\nclass BSTIterator {\n    private final TreeNode root;\n    private final int max;                     // the largest value in the tree\n    private long last = Long.MIN_VALUE;        // the value returned most recently\n\n    public BSTIterator(TreeNode root) {\n        this.root = root;\n        TreeNode node = root;\n        while (node.right != null) node = node.right;\n        max = node.val;\n    }\n\n    public int next() {\n        TreeNode node = root, best = null;     // the smallest value above last: O(h) per call\n        while (node != null) {\n            if (node.val > last) { best = node; node = node.left; }\n            else node = node.right;\n        }\n        last = best.val;\n        return best.val;\n    }\n\n    public boolean hasNext() {\n        return last < max;\n    }\n}\n",
      why: `<p>This uses O(1) memory and returns the right values, because the successor of the last value is the smallest value above it. But each call walks down from the root, which is O(h), and nothing promises a balanced tree. On a right chain of 10⁵ nodes the k-th call walks k nodes, so the 10⁵ calls take about 5·10⁹ steps. The stack keeps the walk's position between calls, so each node is pushed and popped only once.</p>`,
      perf: 3
    }
  ],
  variations: [
    `<p><b>Largest value first:</b> mirror everything. Push the right path in the constructor, and after popping a node push the right path of its left child.</p>`,
    `<p><b>Two iterators as two pointers:</b> Two Sum IV - Input is a BST (LeetCode 653) asks whether two values add up to k. Run one ascending and one descending iterator and move them like two pointers on a sorted array: O(n) time and O(h) memory, without copying the values out.</p>`,
    `<p><b>Pausing other traversals:</b> Peeking Iterator (LeetCode 284) caches one value ahead, and Flatten Nested List Iterator (LeetCode 341) keeps a stack of list positions. In each case the iterator stores the state that a loop or a recursion would have kept, so that the work can stop after every value.</p>`,
    `<p><b>O(1) extra memory (Morris traversal):</b> instead of a stack, temporarily point the right link of each node's in-order predecessor back at the node, and remove the link on the way out. It needs no stack at all, but it modifies the tree during the walk, which a read-only or shared tree may not allow. Java's <code>TreeMap</code> iterators take a third route: its nodes keep parent links, so the successor is found by walking up.</p>`
  ],
  explain: `<p>"An in-order walk of a search tree gives the values in increasing order, so the iterator is an in-order traversal that I pause after each value. Copying every value into a list would work, but it uses O(n) memory and the follow-up asks for O(h). With an explicit stack the walk only needs its stack. In the constructor I push the path that goes left from the root, so the smallest value is on top. next() pops the top node, and if that node has a right subtree I push the left path of its right child, because the successor is the leftmost node there. Then I return the popped value. hasNext() just checks whether the stack is empty. The invariant is that the stack holds the waiting nodes, top first, each followed by its right subtree, so the top is always the next value. Every node is pushed once and popped once, so next() is O(1) amortised, and the stack is always part of one root-to-node path, so memory is O(h). I'd test a one-node tree, a left chain, a right chain, and a node whose successor is the left child of its right child."</p>`,
  followups: [
    { q: "Can you do it in O(1) extra memory?", a: "With Morris traversal: thread each node's in-order predecessor's right pointer back to the node, follow the threads, and remove them on the way. Time is still O(1) amortised and the tree ends unchanged, but it is modified during the walk, so it is unsafe if other code reads the tree at the same time. With parent pointers, as in TreeMap, you can walk up to the successor without any stack." },
    { q: "What if the tree can be modified between calls?", a: "The stack could then hold removed nodes or miss new ones. Java's collection iterators count modifications and throw ConcurrentModificationException when the count changes (fail-fast). Another option is to remember the last value returned and, after a change, rebuild the stack with one O(h) search for the smallest value above it." }
  ],
  insight: {
    trigger: "Step through a search tree, or any in-order walk, one value per call, with memory limited to the height.",
    technique: "Pause the iterative in-order walk: an ArrayDeque holds the left path; next() pops a node and pushes the left path of its right child.",
    invariant: "The top of the stack is the next value, each stacked node is followed by its right subtree, and the stack is part of one root-to-node path.",
    trap: "Pushing only the right child instead of its whole left path; keeping part of the state outside the stack and forgetting it in hasNext(); searching from the root on every call, which is O(n) per call on a chain."
  },
  related: ["P0094", "P0230", "P0098", "P0099"]
};
