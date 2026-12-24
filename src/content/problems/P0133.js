export default {
  id: "P0133",
  source: "LeetCode 133",
  site: "leetcode",
  num: 133,
  title: "Clone Graph",
  url: "https://leetcode.com/problems/clone-graph/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["graph-traversal", "hashing"],
  module: "m18",

  contract: `<p>You get a reference to one node of a connected, undirected graph, or <code>null</code> for an empty graph. Each <code>Node</code> has an <code>int val</code> and a <code>List&lt;Node&gt; neighbors</code>. Return a <b>deep copy</b>: a new node for every node of the graph, with the same values, joined the same way and with each neighbour list in the same order, sharing no node and no list with the original. The tests describe the graph as an adjacency list: entry i lists the values of the neighbours of the node with value i + 1, and your method receives the node with value 1. The course driver builds that graph, calls your method, and checks the copy.</p>`,
  clarify: [
    { q: "What exactly counts as a deep copy?", a: "Every node reachable in the copy is a new Node object, every neighbour list is a new list, and the original graph is left unchanged. The driver checks all three by object identity, not by values." },
    { q: "How is the graph given to my method?", a: "Only as the node with value 1. You reach the rest by following the neighbour lists; the adjacency list exists only to describe the test." },
    { q: "Can the graph be empty, or a single node?", a: "Yes. An empty graph is null, and the answer is null. A single node has an empty neighbour list, and its copy must too." },
    { q: "Are the values unique, and does the order of neighbours matter?", a: "Values are unique, 1 to n. Keep each neighbour list in the original order: the driver compares the copy's adjacency list with the input." },
    { q: "Is every node reachable from the node I get?", a: "Yes, the graph is connected, so one traversal from node 1 reaches all of it." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 100 · 1 ≤ <code>Node.val</code> ≤ 100, all distinct · no repeated edges and no self-loops · the graph is connected</p>`,
  target: `<p>At most 100 nodes and 4950 edges, so any O(V + E) traversal is instant, and even O(V·E) would pass. The difficulty here is correctness, not speed: every undirected edge is a cycle of length two (u → v → u), so a copy that follows links without remembering what it has already copied never finishes.</p>`,
  handExample: {
    input: "adjList = [[2, 3], [1], [1]]",
    answer: "[[2, 3], [1], [1]]",
    accept: ["[[2, 3], [1], [1]]", "[[2,3],[1],[1]]"],
    explain: `<p>A correct copy has exactly the same shape, so it prints the same adjacency list: node 1 joined to 2 and 3, and each of them joined back to 1. What the printout cannot show, and the driver checks separately, is that all three nodes and all three lists are new objects.</p>`
  },
  six: {
    contract: "Return a new graph with the same values and edges, neighbour order kept, sharing no node or list with the original; null for null.",
    constraints: "At most 100 nodes and 4950 edges: speed is no issue, cycles are: every edge leads back to where it came from.",
    example: "[[2], [1]] → [[2], [1]], built from two new nodes.",
    brute: "Copy a node, then recursively copy its neighbours without remembering anything: it never ends, because 1 → 2 → 1 → … .",
    bottleneck: "Cycles bring the copy back to originals it has already copied. A map from each original to its copy lets every original be copied once and found again.",
    invariant: "The map holds exactly the originals already copied, and a copy is registered before its neighbours are copied, so a path back to it reuses it. It breaks if the copy is registered after the neighbours (endless recursion) or if the copy's neighbours are original nodes (a shallow copy)."
  },
  hints: {
    h1: `<p>Copying a single node is easy; its neighbours are the hard part. Follow the links of the two-node graph <code>[[2], [1]]</code> by hand: what happens when the copy of node 2 asks for a copy of its neighbour, node 1?</p>`,
    h2: `<p>Keep a <code>HashMap</code> from each original node to its copy, and look a node up before copying it; if it is there, reuse that copy. When does a new copy have to go into the map: before you copy its neighbours, or after?</p>`,
    idea: `<p>Depth-first with a <code>HashMap&lt;Node, Node&gt;</code>. For <code>null</code>, return <code>null</code>. If the map has the node, return its copy. Otherwise create the copy, put it into the map at once, then append <code>copy(neighbour)</code> for every neighbour in order, and return the copy.</p>`
  },
  steps: [
    { label: "Handle the empty graph", html: `<p><code>null</code> in, <code>null</code> out. Every other graph has at least the node you were given.</p>` },
    { label: "Remember every copy", html: `<p>A <code>HashMap&lt;Node, Node&gt;</code> from original to copy. <code>Node</code> does not override <code>equals</code> and <code>hashCode</code>, so the map compares keys by identity, which is exactly "this very node".</p>` },
    { label: "Register before you recurse", html: `<p>Create the copy and put it into the map <i>before</i> copying any neighbour. A path that leads back to this node, and every undirected edge does, then finds the copy in the map and stops instead of copying the node again.</p>` },
    { label: "Fill the neighbour lists in order", html: `<p>For each original neighbour, in order, append the copy that <code>copy(neighbour)</code> returns. The copy's list therefore holds only copies, in the original order, and it is a new list because the <code>Node(int)</code> constructor creates one.</p>` }
  ],
  correctness: `<p><b>Each original is copied at most once.</b> A copy is created only when the node is not in the map, and it is put into the map before any other call runs, so every later call for that node finds it.</p>
<p><b>The recursion ends.</b> Each call either returns at once (for <code>null</code> or a node already in the map) or creates a new copy. At most V copies can be created, and a creating call makes one call per neighbour, so there are at most 1 + Σ deg = 1 + 2E calls.</p>
<p><b>The shape is the same.</b> The creating call for x appends, in order, <code>copy(y)</code> for each neighbour y, and by the first point that is the one and only copy of y, whether new or found. So the copy of x has the copies of x's neighbours, in x's order. Its list contains only copies, never originals, and every copy has its own new list, so nothing is shared.</p>
<p><b>Nothing is missed.</b> The calls follow every edge out of every copied node, and the graph is connected, so every node reachable from node 1, which is every node, gets copied. Together: x ↦ <code>copies.get(x)</code> is a one-to-one map that keeps values, edges and neighbour order, so the result is a deep copy.</p>`,
  complexity: `<p><b>Time:</b> each node is copied once, and its creating call loops over its neighbours, so the loop bodies run Σ deg = 2E times in total. Each does one <code>HashMap.get</code>, and each node adds one <code>put</code>, O(1) expected. So O(V + E): at most 100 + 9900 steps here.</p>
<p><b>Space:</b> the copy itself is O(V + E). The map holds V entries, each a small entry object of a few dozen bytes. The recursion is as deep as the longest chain of first visits, up to V = 100 calls on a path, which is harmless here. For graphs of 10⁵ nodes in a long chain, the breadth-first version below avoids deep recursion.</p>`,
  traceNote: `<p>One row per call of <code>copy</code>, with the originals already in the map at that moment. The triangle has 3 nodes and 3 edges, so there are 1 + 2·3 = 7 calls: 3 make a copy and 4 reuse one. The third row is where the first cycle closes: node 2's first neighbour is node 1, which is already in the map, so the recursion stops there instead of copying node 1 again.</p>`,
  wrong: [
    {
      id: "w1", label: "Copying without remembering what was copied", defect: "visited",
      code: "class Solution {\n    public Node cloneGraph(Node node) {\n        if (node == null) return null;\n        Node clone = new Node(node.val);\n        for (Node next : node.neighbors) clone.neighbors.add(cloneGraph(next));   // copies again and again\n        return clone;\n    }\n}\n",
      why: `<p>This is how a tree is copied, and a tree has no cycles. In a graph, the copy of node 1 asks for a copy of node 2, whose neighbour is node 1 again, so the recursion goes 1 → 2 → 1 → 2 … and creates new nodes until the stack runs out: <code>StackOverflowError</code> even on two nodes. The map of copies is the visited set of this traversal.</p>`,
      test: { a: [[[2], [1]]], e: [[2], [1]] }
    },
    {
      id: "w2", label: "Registering the copy after its neighbours", defect: "update-order",
      find: "        copies.put(node, clone);                                // register first, then the neighbours\n        for (Node next : node.neighbors) clone.neighbors.add(copy(next, copies));",
      replace: "        for (Node next : node.neighbors) clone.neighbors.add(copy(next, copies));\n        copies.put(node, clone);                                // registered only after the neighbours",
      why: `<p>The map is right, but the order is not. While node 1's neighbours are being copied, node 1 is not in the map yet, so when node 2 asks for node 1 it is copied again, and so on without end: <code>StackOverflowError</code> on <code>[[2], [1]]</code>. The copy must be visible in the map before the recursion can come back to it.</p>`,
      test: { a: [[[2], [1]]], e: [[2], [1]] }
    },
    {
      id: "w3", label: "A shallow copy that points at the original nodes", defect: "state-leak",
      code: "import java.util.*;\n\nclass Solution {\n    public Node cloneGraph(Node node) {\n        if (node == null) return null;\n        return new Node(node.val, new ArrayList<>(node.neighbors));   // a new list, but of original nodes\n    }\n}\n",
      why: `<p>The returned node and its list are new, but the list holds the <i>original</i> neighbours, so walking the "copy" from node 1 leads straight back into the old graph. Printed by value it looks perfect, which is why this bug survives a quick look; the driver checks identity and reports the first shared node. A deep copy needs a new node for every node, found through the map.</p>`,
      test: { a: [[[2], [1]]], e: [[2], [1]] }
    }
  ],
  variations: [
    `<p><b>Breadth-first copy:</b> copy the start node, put it into the map and queue the original. For each polled original, look at each neighbour: if it has no copy yet, create one, put it into the map and queue the neighbour; then append the neighbour's copy to the polled node's copy. Same O(V + E), no recursion.</p>`,
    `<p><b>Copy List with Random Pointer (LeetCode 138):</b> the same map from original to copy, on a linked list whose extra pointer can point anywhere, including backwards.</p>`,
    `<p><b>A graph given as numbered vertices:</b> when the graph is an <code>int[][]</code> adjacency list, a copy needs no map at all, because the vertex numbers already identify the nodes: copy each inner array. The map is needed only when nodes are objects without an index.</p>`,
    `<p><b>Serialising the graph:</b> a breadth-first walk that writes each node's value and its neighbours' values produces exactly the adjacency list the tests use, which is how the driver checks the copy (compare Serialize and Deserialize Binary Tree, LeetCode 297).</p>`
  ],
  explain: `<p>"I get node 1 of a connected graph and must build an independent copy. The danger is cycles: every undirected edge leads back, so if I copy a node and then blindly copy its neighbours, the copy of node 2 asks for a copy of node 1 again and the recursion never ends. So I keep a HashMap from each original node to its copy; Node doesn't override equals, so the keys compare by identity, which is what I want. My copy function returns the existing copy if there is one. Otherwise it creates the copy, puts it in the map straight away, and only then copies the neighbours, appending each neighbour's copy in the original order. Registering before recursing is the key step: when a cycle comes back to this node, it finds the copy and stops. Each node is copied once and each edge is followed twice, so it's O(V plus E) time and space, with recursion depth up to the number of nodes. I'd test null, a single node, two nodes, a triangle, and I'd check that no node of the copy is an original one."</p>`,
  followups: [
    { q: "How would you do it without recursion?", a: "Breadth-first: copy the start node, map it and queue the original. For each polled original, create and queue any neighbour that has no copy yet, then append the neighbour's copy to the polled node's copy. The map does the same job as before: it is both the visited set and the lookup from original to copy." },
    { q: "How would you test that a copy is really deep?", a: "Collect the original nodes and lists in an IdentityHashMap, walk the copy, and fail if any copied node or neighbour list is in it. Then compare the copy's adjacency list with the original's, and check that the original was not changed. That is what the course driver does." }
  ],
  insight: {
    trigger: "Copy a structure of objects that can point back at each other: graphs, lists with random pointers.",
    technique: "Traverse the original with a HashMap from each original to its copy, and create a copy only when the map has none.",
    invariant: "A copy goes into the map before its neighbours are copied, so any path back to it finds it.",
    trap: "No map (endless recursion), registering the copy after the neighbours, and a shallow copy whose neighbours are the original nodes."
  },
  related: ["P0138", "P0297", "P0841", "P1971"]
};
