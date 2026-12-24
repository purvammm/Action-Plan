export default {
  id: "P0863",
  source: "LeetCode 863",
  site: "leetcode",
  num: 863,
  title: "All Nodes Distance K in Binary Tree",
  url: "https://leetcode.com/problems/all-nodes-distance-k-in-binary-tree/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["tree-bfs", "graph-traversal", "hashing"],
  module: "m14",

  contract: `<p>You get the root of a binary tree whose values are distinct, a node <code>target</code> of that tree, and an integer <code>k ≥ 0</code>. Return the values of all nodes whose <b>distance</b> from <code>target</code> is exactly k, in any order. Distance is the number of edges on the path between two nodes, and that path may go <i>up</i> through ancestors and then down another branch. For k = 0 the answer is the target alone; if no node is that far away, return an empty list.</p>
<p>The tests name the target by its value. The driver passes your method the node with that value and sorts your list before comparing it.</p>`,
  clarify: [
    { q: "Can the path go upwards?", a: "Yes. Distance is measured along the tree's edges in either direction, so the target's parent is at distance 1, its sibling at distance 2, and so on." },
    { q: "In which order should the values come?", a: "Any order is accepted; the tests sort your answer first." },
    { q: "What if k is larger than any distance in the tree?", a: "Return an empty list. k can be up to 1000 while the tree has at most 500 nodes." },
    { q: "Are values unique, and is the target always in the tree?", a: "Yes to both. Values only label the nodes; the method works with node references." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 500 · 0 ≤ <code>Node.val</code> ≤ 500 · all values distinct · <code>target</code> is a node of the tree · 0 ≤ k ≤ 1000</p>`,
  target: `<p>With at most 500 nodes any polynomial method is fast; even O(n²) is only 2.5·10⁵ steps. The constraints do not force the technique, the modelling does: child links lead only downwards, so the real step is to add parent links, which turns the tree into an undirected graph. Then the answer is one ring of a breadth-first search: O(n) time and space.</p>`,
  handExample: {
    input: "root = [7, 3, 9, 1, 5, null, 11, null, 2], target = 5, k = 2",
    answer: "[1, 7]",
    accept: ["[1, 7]", "[7, 1]", "1, 7", "7, 1"],
    explain: `<p>7 has children 3 and 9; 3 has children 1 and 5; 9 has a right child 11; 1 has a right child 2. Node 5 has no children, so every path from it starts by going up to 3. From 3, one more step reaches 1 (down) or 7 (up). So the nodes at distance 2 are 1 and 7. Node 2 is at distance 3 and 9 at distance 3 as well.</p>`
  },
  six: {
    contract: "Return the values of all nodes exactly k edges from target, where paths may go up through ancestors; any order; k = 0 gives the target alone.",
    constraints: "Up to 500 nodes and k up to 1000: anything polynomial is fast; O(n) with parent links and a breadth-first search is the clean answer.",
    example: "[7, 3, 9, 1, 5, null, 11, null, 2], target 5, k = 2 → [1, 7].",
    brute: "For every node, compute its distance to the target by walking up to the first ancestor it shares with the target (a parent map plus the target's ancestors and their distances): O(n·h).",
    bottleneck: "Child links only lead down. Once every node also knows its parent, the tree is an undirected graph, and the nodes at distance k are exactly the k-th ring of a breadth-first search from the target.",
    invariant: "At the start of round d the frontier holds exactly the nodes at distance d, and seen holds every node at distance at most d. It breaks without the seen set: the search walks back to where it came from."
  },
  hints: {
    h1: `<p>From the target, walking down to its children is easy. What stops you from walking up, and what could you add to the tree so that you can?</p>`,
    h2: `<p>Store every node's parent in a map. Now each node has up to three neighbours, left, right and parent, and the tree is an undirected graph. Which search visits nodes in rings of equal distance from a start node, and what must it remember so that it never steps back to a node it came from?</p>`,
    idea: `<p>One traversal fills a <code>HashMap&lt;TreeNode, TreeNode&gt;</code> of parents. Then run a breadth-first search from the target, one ring per round: freeze the queue size, poll that many nodes, and add each unseen neighbour (left, right, parent), marking it in a <code>HashSet</code> when it is queued. After k rounds, or once the queue is empty, the queue holds exactly the answer.</p>`
  },
  steps: [
    { label: "Make every edge two-way", html: `<p>Walk the tree once with an explicit stack and record <code>parent.put(child, node)</code> for every child. <code>TreeNode</code> does not override <code>equals</code> or <code>hashCode</code>, so the map compares nodes by identity, which is what we want.</p>` },
    { label: "Start the search at the target", html: `<p>Put the target in the queue and in the <code>seen</code> set. The queue now holds the ring at distance 0.</p>` },
    { label: "Expand one ring per round", html: `<p>Read <code>size = queue.size()</code>, poll that many nodes, and for each one add its left child, right child and parent if they exist and are not yet seen. Mark a node when it is <i>queued</i>, so it can never be queued twice.</p>` },
    { label: "Stop after k rounds", html: `<p>Run k rounds, or stop early if the queue empties: then no node is that far away, and the empty queue is the right answer.</p>` },
    { label: "Read the ring", html: `<p>The nodes left in the queue are exactly the nodes at distance k; return their values.</p>` }
  ],
  correctness: `<p><b>Design.</b> The tree as given is directed (parent to child), but distance ignores direction. The parent map makes the edges two-way without changing the tree, and then the question "what does the queue hold?" has a precise answer: one ring of equal distance.</p>
<p><b>Invariant.</b> At the start of round d, the queue holds exactly the nodes at distance d from the target, and <code>seen</code> holds exactly the nodes at distance at most d.</p>
<p><b>Initialisation.</b> For d = 0 both hold only the target, the one node at distance 0.</p>
<p><b>Maintenance.</b> Take a node u at distance d + 1. The node before it on its path from the target is at distance d, so it is in the queue, and u is one of its neighbours. A neighbour of a node at distance d is at distance d − 1 or d + 1, never d, because two neighbours at equal distance would close a cycle, and a tree has none. The nodes at distance at most d are already in <code>seen</code>, so the unseen neighbours added in this round are exactly the nodes at distance d + 1, each queued once because it is marked when queued. After the round both statements hold for d + 1.</p>
<p><b>Termination.</b> After k rounds the queue is the ring at distance k. If the queue empties earlier, at round d &lt; k, then no node is at distance d, so none is farther either, and the empty answer is right.</p>
<p><b>The recursive alternative, by induction on the subtree.</b> Without a parent map, the design is a return value: <code>distanceTo(v)</code> returns the distance from v down to the target when the target is in v's subtree, and −1 otherwise. An empty subtree returns −1 and the target itself returns 0. For any other v, at most one child's subtree contains the target, and by the induction hypothesis that child returns its distance d′, so v is at distance d = d′ + 1. Every node in v's <i>other</i> subtree reaches the target through v, so its distance is d + 1 + its depth below that other child: the nodes at distance k there are exactly k − d − 1 levels below it.</p>`,
  complexity: `<p><b>Time:</b> the parent pass pushes and pops each node once with an O(1) average <code>HashMap.put</code>. The search queues each node at most once, because <code>seen.add</code> returns <code>false</code> for a node already marked, and each polled node looks at three neighbours with O(1) average set and map operations. Total O(n) expected, however large k is: the loop stops when the queue empties.</p>
<p><b>Space:</b> O(n) for the parent map, the <code>seen</code> set and the queue, each entry costing a few dozen bytes for the boxed references and hash entries. Both passes are iterative, so the depth of the tree does not touch the call stack.</p>`,
  traceNote: `<p>One row per round, then the final ring. Ring 1 around 5 is its two children, 6 and 2, and its parent, 3. Ring 2 is built from those: 7 and 4 below 2, and 1 across the root. The count of seen nodes grows by exactly the size of each new ring, so no node is visited twice.</p>`,
  wrong: [
    {
      id: "w1", label: "Searching only below the target", defect: "contract",
      find: "                for (TreeNode next : new TreeNode[]{node.left, node.right, parent.get(node)}) {",
      replace: "                for (TreeNode next : new TreeNode[]{node.left, node.right}) {    // never goes up",
      why: `<p>Following only child links finds the nodes k levels <i>below</i> the target, but distance also runs through ancestors. On <code>[1, 2]</code> with target 2 and k = 1, the answer is the parent, 1, and this version returns an empty list. Every node has up to three neighbours, and the parent is one of them.</p>`,
      test: { a: [[1, 2], 2, 1], e: [1] }
    },
    {
      id: "w2", label: "No seen set", defect: "visited",
      find: "                    if (next != null && seen.add(next)) frontier.add(next);   // mark when queued",
      replace: "                    if (next != null) frontier.add(next);                     // nothing stops it going back",
      why: `<p>With parent links the graph has edges in both directions, so without a seen set the search steps from a child straight back to its parent. On <code>[1, 2]</code> with target 1 and k = 2, it goes 1 → 2 → 1 and reports the target itself at distance 2; the right answer is empty. In larger trees nodes also appear several times.</p>`,
      test: { a: [[1, 2], 1, 2], e: [] }, stress: true
    },
    {
      id: "w3", label: "Off by one in the recursive version", defect: "off-by-one",
      code: "import java.util.*;\n\nclass Solution {\n    private final List<Integer> result = new ArrayList<>();\n\n    public List<Integer> distanceK(TreeNode root, TreeNode target, int k) {\n        distanceTo(root, target, k);\n        return result;\n    }\n\n    // Returns the distance from node down to target (-1 if target is not below node),\n    // collecting the nodes at distance k on the way.\n    private int distanceTo(TreeNode node, TreeNode target, int k) {\n        if (node == null) return -1;\n        if (node == target) { collect(node, k); return 0; }\n        int left = distanceTo(node.left, target, k);\n        if (left >= 0) {\n            int d = left + 1;                            // node's distance from target\n            if (d == k) result.add(node.val);\n            else collect(node.right, k - d);             // should be k - d - 1\n            return d;\n        }\n        int right = distanceTo(node.right, target, k);\n        if (right >= 0) {\n            int d = right + 1;\n            if (d == k) result.add(node.val);\n            else collect(node.left, k - d);              // should be k - d - 1\n            return d;\n        }\n        return -1;\n    }\n\n    // Adds the nodes exactly depth levels below node.\n    private void collect(TreeNode node, int depth) {\n        if (node == null || depth < 0) return;\n        if (depth == 0) { result.add(node.val); return; }\n        collect(node.left, depth - 1);\n        collect(node.right, depth - 1);\n    }\n}\n",
      why: `<p>This is the map-free alternative: each call returns its distance down to the target, and an ancestor at distance d collects the nodes in its <i>other</i> subtree. The other child is already one edge further away, at distance d + 1, so the search below it must go k − d − 1 levels, not k − d. On <code>[1, 2, 3]</code> with target 2 and k = 2, the root is at distance 1 and should collect 3 at depth 0 below the right child; this version looks one level too deep and returns an empty list.</p>`,
      test: { a: [[1, 2, 3], 2, 2], e: [3] }
    }
  ],
  variations: [
    `<p><b>Without a parent map:</b> a depth-first search returns each node's distance down to the target (or −1). An ancestor at distance d adds itself when d = k and otherwise collects the nodes k − d − 1 levels below its other child. O(n) time and O(h) stack, no map, but the arithmetic is easy to get wrong (see the third wrong version).</p>`,
    `<p><b>Amount of Time for Binary Tree to Be Infected (LeetCode 2385):</b> the same graph view. The answer is the number of breadth-first rounds from the start node until every node has been reached.</p>`,
    `<p><b>Distance between two given nodes:</b> depth(p) + depth(q) − 2·depth(their lowest common ancestor), using Lowest Common Ancestor of a Binary Tree (LeetCode 236).</p>`,
    `<p><b>Rotting Oranges (LeetCode 994):</b> the same ring-by-ring search on a grid, started from many sources at once.</p>`
  ],
  explain: `<p>"Distance here can go up through the parent and down another branch, but tree nodes only point to their children. So first I make the edges two-way: one traversal records every node's parent in a HashMap, keyed by the node itself. Now each node has up to three neighbours and the tree is now an undirected graph, so the nodes at distance k are the k-th ring of a breadth-first search from the target. I run the search one ring per round: freeze the queue size, poll that many nodes, and queue each unseen neighbour, marking it in a HashSet as I queue it so the search never walks back. The invariant is that at the start of round d the queue holds exactly the nodes at distance d. After k rounds, or as soon as the queue is empty, the queue is the answer. It's O(n) time and O(n) space, all iterative. I'd test k equal to zero, a k larger than the tree, a target whose answer is only its parent, and a path that crosses the root."</p>`,
  followups: [
    { q: "Can you do it without the extra map?", a: "Yes: a recursive search returns each node's distance down to the target, or −1 if the target is not below it. On the way back up, an ancestor at distance d adds itself if d equals k and otherwise collects the nodes k − d − 1 levels below its other child. O(n) time and O(h) stack." },
    { q: "What if many (target, k) queries arrive for the same tree?", a: "Build the parent map once and run one breadth-first search per query, O(n) each. With n = 500 you can also precompute all distances in a 500 × 500 int table (about 1 MB) by one search from every node, then answer any query by scanning one row." }
  ],
  insight: {
    trigger: "Distances in a tree that may run through ancestors: all nodes k edges away, or how long something takes to spread from one node.",
    technique: "Add parent links with a HashMap from node to parent, then search breadth-first in rings from the start node over left, right and parent.",
    invariant: "At the start of round d the queue is exactly the ring at distance d; seen holds every closer node.",
    trap: "Searching only downwards, no seen set (the search walks back), and k − d instead of k − d − 1 in the recursive version."
  },
  related: ["P0236", "P0102", "P0994"]
};
