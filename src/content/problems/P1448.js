export default {
  id: "P1448",
  source: "LeetCode 1448",
  site: "leetcode",
  num: 1448,
  title: "Count Good Nodes in Binary Tree",
  url: "https://leetcode.com/problems/count-good-nodes-in-binary-tree/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["tree-dfs", "recursion"],
  module: "m14",

  contract: `<p>You get the root of a non-empty binary tree. Call a node <b>good</b> when no node on the path from the root down to it has a larger value; nodes with an <i>equal</i> value do not stop it from being good. Return the number of good nodes. The root is always good, because nothing lies above it. Only the node's ancestors matter, not nodes in other branches.</p>`,
  clarify: [
    { q: "If an ancestor has the same value, is the node still good?", a: "Yes. Only a strictly larger value above it disqualifies a node, so equal values are fine." },
    { q: "Is the root counted?", a: "Always. Its path contains only itself." },
    { q: "Do nodes in other branches matter, or only ancestors?", a: "Only the path from the root down to the node. A large value in a sibling's subtree changes nothing." },
    { q: "Can values be negative, and how deep can the tree be?", a: "Values run from −10⁴ to 10⁴, so 0 is not a safe starting maximum. There can be 10⁵ nodes, so a chain gives a recursion 10⁵ calls deep." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 10⁵ · −10⁴ ≤ <code>Node.val</code> ≤ 10⁴</p>`,
  target: `<p>With n = 10⁵, O(n) or O(n log n) is the target. Checking every node against its whole path is O(n·h): fine for balanced trees, but a chain of 10⁵ nodes makes it about n²/2 = 5·10⁹ comparisons, which is far too slow. A single pass that carries one number down the path is O(n). The stack is the other cost: recursion is as deep as the tree.</p>`,
  handExample: {
    input: "root = [8, 3, 10, 5, 9, 12, 1]",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>8 is the root, with children 3 and 10; 3 has children 5 and 9, and 10 has 12 and 1. Good: 8 (the root), 9 (the path 8, 3, 9 has nothing larger), 10 and 12. Not good: 3 and 1, and also 5: it is larger than its parent 3, but the root 8 above it is larger still. So 4.</p>`
  },
  six: {
    contract: "Count the nodes whose value is at least every value on the path from the root down to them; ties count; the root always counts.",
    constraints: "Up to 10⁵ nodes, values in ±10⁴: O(n) time and O(h) stack, up to 10⁵ frames for a chain.",
    example: "[8, 3, 10, 5, 9, 12, 1] → 4: 8, 9, 10 and 12. 5 beats its parent 3 but not the root 8.",
    brute: "Keep the whole root-to-node path in a list and scan it at every node: O(n·h) time, about 5·10⁹ comparisons on a chain of 10⁵ nodes.",
    bottleneck: "Each scan needs only one fact about the path, its maximum, and the maximum of a longer path follows from the shorter one in O(1). Pass that number down instead of the path.",
    invariant: "count(node, maxAbove) is called with the largest value on the path above node and returns the number of good nodes in node's subtree. It breaks if only the parent's value is passed down."
  },
  hints: {
    h1: `<p>Whether a node is good depends only on the nodes above it. While you walk down from the root, what is the smallest piece of information about the path so far that settles the question for the next node?</p>`,
    h2: `<p>Carry the largest value seen on the path so far as a parameter, <code>maxAbove</code>. A node is good exactly when <code>node.val &gt;= maxAbove</code>. What do you pass to its children, and what should each call return so that the root's call gives the total?</p>`,
    idea: `<p>One preorder pass: <code>count(node, maxAbove)</code> returns 0 for <code>null</code>; otherwise <code>good = node.val &gt;= maxAbove ? 1 : 0</code>, and it returns <code>good</code> plus the two child calls, each given <code>Math.max(maxAbove, node.val)</code>. Start at the root with <code>Integer.MIN_VALUE</code>, so the root is good whatever its value.</p>`
  },
  steps: [
    { label: "Name the state the path must carry", html: `<p>A node is good when its value is at least the maximum of its ancestors' values. So the whole path above a node is summarised by one number, its maximum, and that number is cheap to update on the way down.</p>` },
    { label: "Decide what goes down and what comes up", html: `<p>The parameter <code>maxAbove</code> carries the path's maximum <i>down</i>. The return value carries the answer <i>up</i>: the number of good nodes in the subtree. Writing both sentences down before coding fixes the signature <code>int count(TreeNode node, int maxAbove)</code>.</p>` },
    { label: "Judge the node", html: `<p>Return 0 for <code>null</code>. Otherwise the node is good when <code>node.val &gt;= maxAbove</code>; use <code>&gt;=</code>, because an equal ancestor does not disqualify it.</p>` },
    { label: "Pass the new maximum to both children", html: `<p>For the children, the path now includes this node, so pass <code>Math.max(maxAbove, node.val)</code> to both calls and return <code>good + left + right</code>.</p>` },
    { label: "Start below every value", html: `<p>The root has no ancestors, so start with <code>Integer.MIN_VALUE</code>. Starting with 0 would wrongly reject a negative root and every negative node below it.</p>` }
  ],
  correctness: `<p><b>Return-value design: state down, answer up.</b> The parameter <code>maxAbove</code> summarises the path <i>above</i> a node; the return value summarises the subtree <i>below</i> it. No field is needed, because a subtree's answer is the sum of its parts. (Compare House Robber III, where nothing needs to go down and everything comes up.)</p>
<p><b>Claim.</b> If <code>count(v, m)</code> is called with m equal to the largest value among v's ancestors (or <code>Integer.MIN_VALUE</code> when v is the root), it returns the number of good nodes in v's subtree.</p>
<p><b>Proof by induction on the size of the subtree.</b> <i>Base case:</i> an empty subtree has no good nodes, and the call returns 0. <i>Inductive step:</i> v is good exactly when <code>v.val</code> is at least every ancestor value, that is, when <code>v.val ≥ m</code>, which is what the code tests (for the root, any value is at least <code>Integer.MIN_VALUE</code>). Every node u in v's left subtree has as its ancestors v's ancestors, v itself, and some nodes inside the left subtree. So the largest ancestor value from outside the left subtree is <code>max(m, v.val)</code>, exactly the argument passed to the left child, which therefore meets the precondition. The left subtree is smaller, so by the induction hypothesis its call returns its number of good nodes; likewise on the right. Every good node of v's subtree is v, or lies in exactly one of the two subtrees, so the sum is the total.</p>
<p><b>Conclusion.</b> The first call, <code>count(root, Integer.MIN_VALUE)</code>, meets the precondition, so it returns the number of good nodes in the whole tree.</p>`,
  complexity: `<p><b>Time:</b> one call per node and per null link, each doing O(1) work (a comparison and a <code>Math.max</code>): O(n). The path-scanning brute force does O(depth) work at every node instead, O(n·h) in total.</p>
<p><b>Space:</b> O(h) call stack, one frame per node on the current path. A chain of 10⁵ nodes means 10⁵ frames. In a measurement with JDK 21, a default 1 MB thread stack held only about 7 900 frames of a method of this shape on a first, cold run, so a chain of 10⁵ would throw <code>StackOverflowError</code> there. The harness runs your code on a thread with a 64 MB stack, which held about two million such frames, so the recursive version passes the chain test here. Where you cannot choose the stack size, keep an explicit <code>ArrayDeque</code> of <code>(node, maxAbove)</code> pairs (a small <code>record</code>): the same O(n) time, with the O(h) storage on the heap instead of the stack.</p>`,
  traceNote: `<p>Rows appear in preorder: each node is judged on the way down, before its children are visited. A node's "max passed down" becomes the "max above" of both its children. The lower 3 is good because the maximum above it is 3, a tie; the 1 under the 4 is not.</p>`,
  wrong: [
    {
      id: "w1", label: "Comparing with the parent only", defect: "invariant",
      find: "        int maxHere = Math.max(maxAbove, node.val);    // the summary its children's paths need",
      replace: "        int maxHere = node.val;                        // only the parent's value is passed down",
      why: `<p>The children now receive their parent's value instead of the maximum of the whole path, so a node that beats its parent but not a higher ancestor is counted. On <code>[3, 1, null, 2]</code>, node 2 is compared with 1 and counted, although the root 3 above it is larger: the answer is 1, not 2. The parameter must summarise the entire path above the node.</p>`,
      test: { a: [[3, 1, null, 2]], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Treating ties as not good", defect: "contract",
      find: "        int good = node.val >= maxAbove ? 1 : 0;       // good: nothing above it is larger",
      replace: "        int good = node.val > maxAbove ? 1 : 0;        // ties are wrongly rejected",
      why: `<p>The contract forbids only a <i>larger</i> value above the node. With <code>&gt;</code>, a node equal to the maximum above it is rejected. On <code>[1, 1]</code> the child 1 is good (nothing above it is larger), so the answer is 2, but this version returns 1.</p>`,
      test: { a: [[1, 1]], e: 2 }
    },
    {
      id: "w3", label: "Starting the maximum at 0", defect: "edge-case",
      find: "        return count(root, Integer.MIN_VALUE);         // nothing lies above the root",
      replace: "        return count(root, 0);                         // assumes values are never negative",
      why: `<p>Values can be negative. Starting at 0 pretends there is an ancestor with value 0 above the root, so a negative root is rejected, and so is every negative node whose real path maximum is below 0. On <code>[-1]</code> the answer is 1, but this returns 0. The neutral start for a maximum is <code>Integer.MIN_VALUE</code> (or a separate case for the root).</p>`,
      test: { a: [[-1]], e: 1 }
    },
    {
      id: "w4", label: "Scanning the whole path at every node", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int goodNodes(TreeNode root) {\n        return count(root, new ArrayList<>());\n    }\n\n    private int count(TreeNode node, List<Integer> path) {\n        if (node == null) return 0;\n        boolean good = true;\n        for (int v : path) if (v > node.val) { good = false; break; }   // O(depth) per node\n        path.add(node.val);\n        int total = (good ? 1 : 0) + count(node.left, path) + count(node.right, path);\n        path.remove(path.size() - 1);\n        return total;\n    }\n}\n",
      why: `<p>This is correct, and it is the brute force used as the test oracle, but it rescans the path for every node. On a chain of 10⁵ nodes whose values never decrease, no scan stops early: about n²/2 = 5·10⁹ comparisons, each unboxing an <code>Integer</code> from the list, and it runs out of time. Only the path's maximum matters, and it can be updated in O(1) on the way down.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Path Sum (LeetCode 112) and Path Sum II (LeetCode 113):</b> pass the remaining sum down and check it at each leaf. For 113 also keep the current path in a list, add the node on the way down and remove it on the way back up, copying the list only when a leaf matches.</p>`,
    `<p><b>Maximum Difference Between Node and Ancestor (LeetCode 1026):</b> pass both the minimum and the maximum of the path down; at every node the best difference is the larger of <code>node.val − min</code> and <code>max − node.val</code>.</p>`,
    `<p><b>Sum Root to Leaf Numbers (LeetCode 129):</b> the state passed down is the number spelled by the path so far, <code>number * 10 + node.val</code>, added to the answer at each leaf.</p>`,
    `<p><b>Good nodes judged by their descendants instead:</b> if a node counted when it was at least every value <i>below</i> it, the information would flow up instead: each call returns its subtree's maximum, and the parent compares itself with its children's maxima. Same tree, opposite direction.</p>`
  ],
  explain: `<p>"Whether a node is good depends only on its ancestors: it's good if nothing above it is larger. Rescanning the path at every node would be O(n times h), and with a hundred thousand nodes in a chain that's billions of comparisons. But the scan only needs one number, the largest value on the path so far, and that's easy to update going down. So I recurse with a parameter maxAbove. A node is good when its value is at least maxAbove, with greater-or-equal because ties count. Then I pass the max of maxAbove and the node's value to both children, and return one or zero plus the two counts. I start at the root with Integer.MIN_VALUE, not zero, because values can be negative. By induction each call gets the true maximum of its ancestors and returns the count for its subtree. That's O(n) time and O(h) stack; for a very deep tree I'd switch to an explicit stack of node and max pairs. I'd test a single negative node, equal values, and a node that beats its parent but not the root."</p>`,
  followups: [
    { q: "What if the tree had a million levels?", a: "The recursion would overflow a default thread stack. Use an ArrayDeque of record Frame(TreeNode node, int maxAbove) as an explicit stack, or a breadth-first queue that stores the same pair; push each child with max(maxAbove, node.val). Time stays O(n), and the O(h) or O(w) storage moves to the heap." },
    { q: "How would the solution change if a node were good when it is at least every value below it?", a: "The information then flows up: each call returns the maximum of its subtree (Integer.MIN_VALUE for null), and a node is good when its value is at least the maxima returned by both children. The answer can be summed in the same pass, so it is still O(n)." }
  ],
  insight: {
    trigger: "A node's status depends on its ancestors: the largest value so far, the sum so far, the depth or the path itself.",
    technique: "Recursion down: pass a summary of the path as a parameter (here its maximum) and return the count up.",
    invariant: "count(v, maxAbove) receives the largest value above v and returns the number of good nodes in v's subtree.",
    trap: "Passing only the parent's value, using > so ties fail, starting the maximum at 0 with negative values, and rescanning the path at every node."
  },
  related: ["P0112", "P0113", "P0437", "P0337"]
};
