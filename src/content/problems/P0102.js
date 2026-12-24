export default {
  id: "P0102",
  source: "LeetCode 102",
  site: "leetcode",
  num: 102,
  title: "Binary Tree Level Order Traversal",
  url: "https://leetcode.com/problems/binary-tree-level-order-traversal/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["tree-bfs", "queue"],
  module: "m14",

  contract: `<p>You get the root of a binary tree, possibly empty. Return the node values grouped by <b>level</b>: one list per depth, starting with the root's level, and inside each list the values from left to right. The result has as many lists as the tree has levels; an empty tree gives an empty list, not a list containing an empty list.</p>
<p>The tests write a tree as a LeetCode level-order array: values level by level, <code>null</code> for a missing child, trailing <code>null</code>s left out.</p>`,
  clarify: [
    { q: "Inside one level, in which order do the values go?", a: "Left to right, as the nodes would appear if you drew the tree. A node's left child comes before its right child, and the children of a node further left come before the children of a node further right." },
    { q: "What should an empty tree return?", a: "An empty list, []. A list holding one empty list, [[]], is wrong." },
    { q: "Do missing children leave gaps in a level?", a: "No. Each level lists only the nodes that exist; nothing marks the gaps." },
    { q: "Can values repeat or be negative?", a: "Yes, from −1000 to 1000. They are only copied into the output, never compared, so neither matters." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 2000 · −1000 ≤ <code>Node.val</code> ≤ 1000</p>`,
  target: `<p>Every value must appear in the output, so O(n) is the lower bound, and with n ≤ 2000 any linear method is instant. The constraints do not force the technique; the output shape does. A queue visits nodes in level order by itself, and the only design question is how to tell where one level ends. Extra space is O(w) for the queue, where w is the widest level: 977 nodes for a complete tree of 2000.</p>`,
  handExample: {
    input: "root = [4, 2, 7, 1, null, 6, 9, null, 3]",
    answer: "[[4], [2, 7], [1, 6, 9], [3]]",
    accept: ["[[4], [2, 7], [1, 6, 9], [3]]", "[[4],[2,7],[1,6,9],[3]]"],
    explain: `<p>Read the array level by level. 4 is the root with children 2 and 7. The next four entries are the children of 2 and 7: 2 has a left child 1 and no right child; 7 has 6 and 9. The next pair belongs to 1: no left child, right child 3. So the levels are [4], [2, 7], [1, 6, 9] and [3]; the missing right child of 2 leaves no gap.</p>`
  },
  six: {
    contract: "Return one list per level, top level first, values left to right inside each level; an empty tree gives [].",
    constraints: "Up to 2000 nodes: O(n) time is the floor and is instant; O(w) extra space for the queue, where w is the widest level.",
    example: "[4, 2, 7, 1, null, 6, 9, null, 3] → [[4], [2, 7], [1, 6, 9], [3]].",
    brute: "Depth-first with the depth as a parameter: visit left before right and append each value to the list for its depth, creating that list on first arrival. O(n) time and O(h) stack. A slower honest version collects depth 0, then depth 1, and so on with a fresh walk per depth: O(n·h).",
    bottleneck: "Nothing is slow. The difficulty is the boundary: one FIFO queue holds the end of the current level and the start of the next, so you must know how many queued nodes belong to the current level before you start adding children.",
    invariant: "At the top of every round the queue holds exactly the nodes of one level, left to right, and the result holds every level above it. It breaks if the inner loop re-reads queue.size() while children are joining."
  },
  hints: {
    h1: `<p>Which order of visiting gives you every node at depth d before any node at depth d + 1? Think about what has to wait and what goes first: is it last in, first out, or first in, first out?</p>`,
    h2: `<p>A first-in, first-out queue visits nodes level by level, but once you start adding children it holds two levels at once. Which single number, read at exactly the right moment, tells you how many of the queued nodes belong to the level you are building?</p>`,
    idea: `<p>Breadth-first search with an <code>ArrayDeque</code>. Return <code>[]</code> for an empty tree. Otherwise put the root in the queue and repeat while it is not empty: read <code>size = queue.size()</code> first, then poll exactly <code>size</code> nodes, adding each value to a new list and each non-null child to the back of the queue. Append the list. When a round ends, the queue holds exactly the next level.</p>`
  },
  steps: [
    { label: "Handle the empty tree", html: `<p>If <code>root</code> is <code>null</code>, return the empty list straight away. This also protects the queue: <code>ArrayDeque</code> throws a <code>NullPointerException</code> if you add <code>null</code>.</p>` },
    { label: "Seed the queue with level 0", html: `<p>Create an <code>ArrayDeque&lt;TreeNode&gt;</code> and <code>add</code> the root. The queue now holds exactly the first level.</p>` },
    { label: "Freeze the size of the level", html: `<p>At the start of each round, store <code>int size = queue.size()</code>. These <code>size</code> nodes are the whole current level; anything added during the round belongs to the next one.</p>` },
    { label: "Drain one level, queue the next", html: `<p>Poll exactly <code>size</code> nodes. For each one, add its value to the level's list, then <code>add</code> its left child and its right child to the back of the queue if they exist, left first.</p>` },
    { label: "Record the level and repeat", html: `<p>Append the level's list to the result. The loop ends when a round leaves the queue empty, which happens right after the deepest level.</p>` }
  ],
  correctness: `<p><b>Design.</b> There is no recursion here, so the question "what does this call return?" becomes "what does the queue hold at the top of the loop?". The answer is one whole level, and every line of the loop body exists to keep that true.</p>
<p><b>Invariant.</b> At the top of round d, the queue holds exactly the nodes at depth d in left-to-right order, and <code>levels</code> holds the correct lists for depths 0 to d − 1.</p>
<p><b>Initialisation.</b> For a non-empty tree, round 0 starts with only the root in the queue, which is the whole of depth 0, and <code>levels</code> is empty.</p>
<p><b>Maintenance.</b> The round reads <code>size</code> before polling, so it polls exactly the depth-d nodes, in order, and the list it appends is the correct level d. Every node at depth d + 1 is the child of exactly one node at depth d, and it is added when its parent is polled, so after the round the queue holds exactly depth d + 1. Their order is right too: children of a parent further left are added earlier, and a left child is added before its right sibling, which is the left-to-right order of the level.</p>
<p><b>Termination.</b> Each node joins the queue once, when its parent is polled, so the loop ends. It ends after the round for the deepest level, because that round adds no children; at that point <code>levels</code> holds every level.</p>
<p><b>The depth-first version, by induction on the subtree.</b> Its helper <code>visit(node, depth, levels)</code> returns nothing; its contract is an effect: it appends each value of node's subtree to the list for that value's depth, and for each depth it appends the subtree's nodes in left-to-right order, after whatever the list already held. An empty subtree appends nothing. Otherwise the node's value goes to list <code>depth</code> first, then, by the induction hypothesis, the left subtree's nodes and then the right subtree's, so at every depth the left subtree's nodes come before the right subtree's: left-to-right order. Called on the root with depth 0, it builds the same lists as the queue.</p>`,
  complexity: `<p><b>Time:</b> each of the n nodes is added to the queue once and polled once, and its value is appended to one list once. <code>ArrayDeque.add</code> and <code>poll</code> and <code>ArrayList.add</code> are O(1) amortised (the arrays double when full), and each node checks its two child links once, so the total is O(n).</p>
<p><b>Space:</b> the output holds n values, which every solution needs. Beyond it, the queue holds the rest of the current level plus the children added so far, never more than two adjacent levels: O(w) for a widest level w. For a complete tree of 2000 nodes the bottom level has 2000 − 1023 = 977 nodes; for a chain the queue never holds more than one node. There is no recursion, so the call stack stays constant even for the 2000-level chain in the performance tests. The depth-first alternative turns this around: O(h) stack and no queue.</p>`,
  traceNote: `<p>One row per level. <code>size</code> is the queue length when the round starts, and exactly that many values make up the level. The children added during the round appear in the last column, which is the next row's starting queue. Node 3 has only a right child, so the third level is 4, 5, 6 with no gap.</p>`,
  wrong: [
    {
      id: "w1", label: "Re-reading queue.size() in the loop condition", defect: "invariant",
      find: "            int size = queue.size();                           // freeze the level's size first\n            List<Integer> level = new ArrayList<>(size);\n            for (int i = 0; i < size; i++) {",
      replace: "            List<Integer> level = new ArrayList<>();\n            for (int i = 0; i < queue.size(); i++) {          // the size changes while children join",
      why: `<p>The loop condition is evaluated after every poll, and by then children have joined the queue, so the bound moves. On <code>[1, 2, 3]</code> the first round polls 1 and adds 2 and 3, the condition sees <code>1 &lt; 2</code> and polls 2 into the first level as well, giving <code>[[1, 2], [3]]</code>. The invariant needs the number of nodes in the current level, which is only known before the first child is added.</p>`,
      test: { a: [[1, 2, 3]], e: [[1], [2, 3]] }
    },
    {
      id: "w2", label: "push instead of add on the ArrayDeque", defect: "collection-trap",
      find: "                if (node.left != null) queue.add(node.left);   // children join the back:\n                if (node.right != null) queue.add(node.right); // they form the next level",
      replace: "                if (node.left != null) queue.push(node.left);  // push puts it at the front\n                if (node.right != null) queue.push(node.right);",
      why: `<p><code>ArrayDeque</code> is both a stack and a queue. <code>push</code> inserts at the head, and <code>poll</code> also takes from the head, so together they behave as a stack: the last child pushed comes out first. On <code>[1, 2, 3]</code> the second level comes out as <code>[3, 2]</code>, and in deeper trees grandchildren jump ahead of the rest of their parent's level. For a queue, use <code>add</code> or <code>offer</code> with <code>poll</code>.</p>`,
      test: { a: [[1, 2, 3]], e: [[1], [2, 3]] }, stress: true
    },
    {
      id: "w3", label: "No check for the empty tree", defect: "edge-case",
      find: "        if (root == null) return levels;                       // ArrayDeque refuses null\n",
      replace: "",
      why: `<p>Without the check, <code>queue.add(null)</code> runs for the empty tree, and <code>ArrayDeque</code> rejects <code>null</code> elements with a <code>NullPointerException</code>. (A <code>LinkedList</code> would accept the <code>null</code> and crash one line later on <code>node.val</code>.) The empty tree is the first case on the checklist; its answer is <code>[]</code>.</p>`,
      test: { a: [[]], e: [] }
    }
  ],
  variations: [
    `<p><b>Binary Tree Zigzag Level Order Traversal (LeetCode 103):</b> the same rounds, but every second level is reversed. Build each level normally and reverse it on odd depths, or add values to the front of an <code>ArrayDeque&lt;Integer&gt;</code> on those levels.</p>`,
    `<p><b>Binary Tree Right Side View (LeetCode 199):</b> keep only the last value polled in each round. The depth-first version visits the right child first and records the first node it meets at each new depth.</p>`,
    `<p><b>Maximum Width of Binary Tree (LeetCode 662):</b> queue each node with its position in a complete tree (children of position i are 2i and 2i + 1). The width of a level is last position − first position + 1; renumber from 0 on every level so the positions do not overflow.</p>`,
    `<p><b>Maximum Depth of Binary Tree (LeetCode 104):</b> the number of rounds is the depth, so the same loop answers it without building any lists.</p>`
  ],
  explain: `<p>"I want the values level by level, so I'll use breadth-first search with an ArrayDeque as a queue, because first in, first out hands me every node of one depth before any node of the next. The catch is that once I add children, the queue holds two levels at once. So at the start of each round I read the queue's size and poll exactly that many nodes: those are the whole current level. For each one I record its value and add its left and then its right child to the back. When the round ends, the queue holds exactly the next level, in left-to-right order, and that's the invariant. I check for an empty tree first and return an empty list, partly because ArrayDeque won't accept null. Every node goes in and out once, so it's O(n) time, and the queue holds at most about two levels, so O(width) extra space. I'd test the empty tree, a single node, a chain, and a level with a gap in the middle."</p>`,
  followups: [
    { q: "How would you return the levels from the bottom up?", a: "Build them top-down exactly as before and reverse the result at the end: Collections.reverse(levels), or return levels.reversed(), the reversed view that Java 21's sequenced collections add to List. Inserting each level at index 0 of an ArrayList would cost O(levels²) shifts." },
    { q: "The tree is very wide and memory is tight. What would you change?", a: "The queue needs O(width) memory, up to about n/2 for a complete tree. The depth-first version with a depth parameter needs O(height) stack instead, about log₂ n for a balanced tree, so it uses far less memory on wide, shallow trees. The output itself is still O(n)." }
  ],
  insight: {
    trigger: "Anything per level or by depth in a tree: lists of levels, the rightmost node of each level, level sums or averages, the first leaf by depth.",
    technique: "Breadth-first search with an ArrayDeque: freeze size = queue.size(), poll exactly size nodes, add their children to the back.",
    invariant: "At the top of each round the queue holds exactly one level, left to right.",
    trap: "Reading queue.size() in the loop condition, push with poll (a stack, not a queue), and adding null to an ArrayDeque."
  },
  related: ["P0103", "P0199", "P0662", "P0104"]
};
