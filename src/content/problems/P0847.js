export default {
  id: "P0847",
  source: "LeetCode 847",
  site: "leetcode",
  num: 847,
  title: "Shortest Path Visiting All Nodes",
  url: "https://leetcode.com/problems/shortest-path-visiting-all-nodes/",
  difficulty: "Hard",
  tier: 3,
  minutes: 35,
  patterns: ["dp-bitmask", "state-bfs"],
  module: "m23",

  contract: `<p>You get a connected, undirected graph with n nodes, numbered 0 to n − 1, as adjacency lists: <code>graph[i]</code> lists the neighbours of node i. Return the number of edges in the shortest walk that visits every node at least once. The walk may start and end at any nodes, and it may pass through nodes and use edges as many times as it likes.</p>`,
  clarify: [
    { q: "May the walk visit a node twice or reuse an edge?", a: "Yes, both. That is what makes the problem tractable for small n, and why a plain search over simple paths is wrong: a star has no path through all its nodes, but it has a walk." },
    { q: "Where does the walk start and end?", a: "Anywhere. Fixing the start at node 0 can give a longer answer, so every node is a possible start." },
    { q: "Is the answer counted in nodes or in edges?", a: "In edges. A single node needs a walk of 0 edges." },
    { q: "Is the graph connected, and how large is it?", a: "It is always connected, with 1 ≤ n ≤ 12. That small n is the cue: subsets of the nodes, 2¹² = 4096 of them, can be part of the state." }
  ],
  constraints: `<p>1 ≤ n = <code>graph.length</code> ≤ 12 · <code>graph[i]</code> lists distinct neighbours, never i itself · the graph is undirected and connected</p>`,
  target: `<p>Trying every order of first visits costs n!, about 4.8·10⁸ orders for n = 12, each with n steps: too slow. The future of a walk depends only on where it is and which nodes it has already seen, so the state is (node, visited set): 12 · 2¹² = 49 152 states, each with at most 11 moves. BFS over these states takes about 5·10⁵ steps.</p>`,
  handExample: {
    input: "graph = [[1], [0, 2, 4], [1, 3], [2], [1]]",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>Node 1 has three branches: node 0, node 4, and the path 2–3. A walk can leave node 1 into one branch and come back only by passing node 1 again, so one branch costs a return trip. Start at 0: 0–1–4–1–2–3 is 5 edges. Four edges would be a path through all five nodes, and none exists, because a path through node 1 can use only two of its three branches.</p>`
  },
  six: {
    contract: "Fewest edges in a walk that visits every node of a connected graph; any start and end; revisits allowed.",
    constraints: "n ≤ 12: BFS over (node, visited set), 12 · 4096 = 49 152 states.",
    example: "A T shape [[1], [0, 2, 4], [1, 3], [2], [1]] → 5 (0–1–4–1–2–3).",
    brute: "Try every order of first visits, joining consecutive nodes by shortest paths: n! orders.",
    bottleneck: "Orders with the same visited set and the same current node have the same future; only (node, set) matters.",
    invariant: "The BFS queue holds states (v, mask) in order of distance, each enqueued once when first reached; the first state with the full mask gives the answer. It breaks if visited is kept per node instead of per (node, mask)."
  },
  hints: {
    h1: `<p>Revisiting is allowed, so "which node am I at" cannot decide whether a move is useful. What else about the past does the future of the walk depend on?</p>`,
    h2: `<p>Make the state (current node, set of visited nodes), with the set stored as a bit mask. Moving along an edge to u turns (v, mask) into (u, mask | 1 &lt;&lt; u). Every move costs one edge, so which search finds the fewest edges?</p>`,
    idea: `<p>BFS from all n starting states (i, 1 &lt;&lt; i) at once, with <code>seen[mask][v]</code> marked when a state is enqueued. Process the queue level by level; the level number at which a state with <code>mask == (1 &lt;&lt; n) − 1</code> is taken out is the answer.</p>`
  },
  steps: [
    { label: "See why a node alone is not a state", html: `<p>A walk may pass the same node many times, so standing at node v says little: a walk that has seen everything else is almost done, one that has seen nothing is not. What the future depends on is the current node <b>and</b> the set of nodes already visited. With n ≤ 12 the set fits in an <code>int</code> as a bit mask: bit i is 1 when node i has been visited.</p>` },
    { label: "The state, in words", html: `<p>For a state (v, mask), dist(v, mask) is the fewest edges of a walk that ends at node v and has visited exactly the nodes in mask. There are n · 2ⁿ = 49 152 states at most.</p>` },
    { label: "The transition and the base cases", html: `<p>From (v, mask), every edge v–u leads to <code>(u, mask | (1 &lt;&lt; u))</code> with one more edge; moving to a visited node keeps the mask. The walk may start anywhere, so every (i, 1 &lt;&lt; i) has distance 0: all n of them start in the queue together.</p>` },
    { label: "The evaluation order: breadth first", html: `<p>Moves back to visited nodes keep the mask unchanged, so states with the same mask can reach each other: there is no "smaller mask first" order to fill a table in. But every move costs exactly one edge, so BFS takes the states out in order of distance, and a state's distance is final when it is first reached. Mark <code>seen[mask][v]</code> when a state is <i>enqueued</i>, so each state enters the queue once.</p>` },
    { label: "Where the answer is", html: `<p>Process the queue level by level, counting the levels in <code>steps</code>. The first state taken out with <code>mask == (1 &lt;&lt; n) − 1</code> ends a walk that has visited every node, and no full state is closer, so return <code>steps</code>.</p>` },
    { label: "The bitmask DP view", html: `<p>The same states can be filled as a table if every move adds a new node: compute all-pairs distances first (a BFS from every node), then <code>dp[mask][v] = min over u in mask of dp[mask without v][u] + d(u, v)</code>, with masks in increasing order. That is the Held–Karp algorithm for the travelling salesman, O(2ⁿ · n²), and it also works when edges have weights.</p>` }
  ],
  correctness: `<p><b>Walks are paths in the state graph.</b> Build a graph whose vertices are the states (v, mask), with an edge from (v, mask) to (u, mask | 1 &lt;&lt; u) for every graph edge v–u. A walk in the original graph that starts at s and uses k edges corresponds to a path of k edges in the state graph from (s, {s}), whose final mask is exactly the set of nodes the walk visited, and every such state path comes from a walk. So the answer is the shortest distance from any start state (s, {s}) to any state with the full mask.</p>
<p><b>BFS finds it.</b> With all start states at distance 0 in the queue and unit-cost edges, breadth-first search takes the states out in order of distance and reaches each one first along a shortest path: the queue holds at most two consecutive distances, and a state's first discovery comes from a state one closer. Marking a state when it is enqueued never loses a shorter path, because any later discovery is at the same or a larger distance.</p>
<p><b>Termination and the answer.</b> The graph is connected, so a full state is reachable, for example by a depth-first walk. The first full state taken out has the smallest distance among all full states, which is the answer.</p>`,
  complexity: `<p><b>Time.</b> At most n · 2ⁿ states are enqueued, each once. Taking a state out scans the neighbours of its node, so the work is the sum over all masks of the sum of the degrees: 2ⁿ · 2E, where E is the number of edges. For the complete graph on 12 nodes (66 edges) that is 4096 · 132 ≈ 5.4·10⁵ steps. <code>ArrayDeque.add</code> and <code>poll</code> are O(1) amortised; the mask operations are single machine instructions.</p>
<p><b>Space.</b> <code>boolean[1 &lt;&lt; n][n]</code>, about 49 000 flags, and a queue of at most 49 152 small <code>int[]</code> pairs, roughly a megabyte. Packing a state into one <code>int</code> (<code>mask &lt;&lt; 4 | v</code>) would avoid the small arrays, at some cost in readability.</p>`,
  traceNote: `<p>Each row is one BFS level, before it is processed: how many states are at that distance, and how many nodes the best of them has visited (written as a bit string, node 0 on the right). The count of visited nodes grows by at most one per level, so a walk through all five nodes needs at least four edges; here it reaches all five only at five edges, because of the return trip through node 1.</p>`,
  wrong: [
    {
      id: "w1", label: "Marking nodes as visited instead of states", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    public int shortestPathLength(int[][] graph) {\n        int n = graph.length, full = (1 << n) - 1, best = Integer.MAX_VALUE;\n        for (int start = 0; start < n; start++) {           // a BFS from every start\n            boolean[] seen = new boolean[n];                // one visit per node\n            ArrayDeque<int[]> queue = new ArrayDeque<>();\n            queue.add(new int[]{start, 1 << start, 0});\n            seen[start] = true;\n            while (!queue.isEmpty()) {\n                int[] s = queue.poll();\n                if (s[1] == full) { best = Math.min(best, s[2]); break; }\n                for (int u : graph[s[0]])\n                    if (!seen[u]) { seen[u] = true; queue.add(new int[]{u, s[1] | 1 << u, s[2] + 1}); }\n            }\n        }\n        return best == Integer.MAX_VALUE ? -1 : best;\n    }\n}\n",
      why: `<p>This is ordinary graph BFS with a mask carried along, but <code>seen</code> forbids entering a node twice, so the walk can never come back through a node, and each mask only follows one branch of the BFS tree. On the star [[1, 2, 3], [0], [0], [0]] no single branch contains all four nodes, so this version finds no full mask at all and returns −1 instead of 4. The visited check must cover the whole state, (node, mask): node 0 with {0, 1} and node 0 with {0, 1, 2} are different situations.</p>`,
      test: { a: [[[1, 2, 3], [0], [0], [0]]], e: 4 }, stress: true
    },
    {
      id: "w2", label: "Starting only at node 0", defect: "contract",
      find: "        for (int v = 0; v < n; v++) {                            // a walk may start at any node\n            seen[1 << v][v] = true;\n            queue.add(new int[]{v, 1 << v});\n        }\n",
      replace: "        seen[1][0] = true;                                       // starts at node 0 only\n        queue.add(new int[]{0, 1});\n",
      why: `<p>The walk may start anywhere, and the best start is often a leaf. In [[1, 2], [0], [0]] node 0 is the centre: from node 0 the shortest walk is 0–1–0–2, 3 edges, while starting at a leaf gives 1–0–2, 2 edges. Seeding the queue with every (i, {i}) costs nothing extra and finds the best start in the same BFS.</p>`,
      test: { a: [[[1, 2], [0], [0]]], e: 2 }
    },
    {
      id: "w3", label: "The full mask off by one", defect: "off-by-one",
      find: "full = (1 << n) - 1;",
      replace: "full = 1 << n;",
      why: `<p>The mask with all n nodes visited has bits 0 to n − 1 set, which is <code>(1 &lt;&lt; n) − 1</code>. <code>1 &lt;&lt; n</code> has only bit n set, a node that does not exist, so no state ever equals it: the BFS runs out of states and returns −1. Even the single node [[]], whose answer is 0, fails. Check the mask arithmetic on n = 1 or n = 2 before trusting it.</p>`,
      test: { a: [[[]]], e: 0 }
    },
    {
      id: "w4", label: "Trying every order of first visits", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int shortestPathLength(int[][] graph) {\n        int n = graph.length;\n        int[][] d = new int[n][n];                               // all-pairs distances by Floyd–Warshall\n        for (int[] row : d) Arrays.fill(row, 1 << 20);\n        for (int v = 0; v < n; v++) { d[v][v] = 0; for (int u : graph[v]) d[v][u] = 1; }\n        for (int k = 0; k < n; k++)\n            for (int i = 0; i < n; i++)\n                for (int j = 0; j < n; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);\n        boolean[] used = new boolean[n];\n        int best = Integer.MAX_VALUE;\n        for (int s = 0; s < n; s++) {\n            used[s] = true;\n            best = Math.min(best, tryOrders(d, used, s, 1, 0));\n            used[s] = false;\n        }\n        return best;\n    }\n\n    private int tryOrders(int[][] d, boolean[] used, int last, int count, int length) {   // every order of first visits\n        if (count == d.length) return length;\n        int best = Integer.MAX_VALUE;\n        for (int v = 0; v < d.length; v++) {\n            if (used[v]) continue;\n            used[v] = true;\n            best = Math.min(best, tryOrders(d, used, v, count + 1, length + d[last][v]));\n            used[v] = false;\n        }\n        return best;\n    }\n}\n",
      why: `<p>The idea is right: a shortest walk is a sequence of shortest paths between first visits, so it is enough to choose the order. But there are n! orders, about 4.8·10⁸ for 12 nodes. Two partial orders that have visited the same set and stopped at the same node have the same best completion, and there are only n · 2ⁿ such pairs: remembering them is exactly the bitmask DP.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Shortest Path to Get All Keys (LeetCode 864):</b> BFS over (cell, keys held) in a grid; a lock can be crossed only when its key's bit is set. The same "position plus a small set" state.</p>`,
    `<p><b>Hamiltonian Flights (CSES 1690):</b> count the routes that visit every city exactly once. No revisits means every move adds a city, so dp[mask][v] can be filled in increasing order of mask, O(2ⁿ · n²) with counts modulo 10⁹ + 7.</p>`,
    `<p><b>Weighted edges:</b> BFS no longer gives the fewest total weight; run Dijkstra over the (node, mask) states, or compute all-pairs distances and use the Held–Karp table from the last step.</p>`,
    `<p><b>Smallest Sufficient Team (LeetCode 1125):</b> the mask is the set of skills covered so far, and dp[mask] is the smallest team that covers it: bitmask DP without a graph.</p>`
  ],
  explain: `<p>"Revisits are allowed, so the current node alone isn't a useful state; what matters is where I am and which nodes I've already visited. n is at most twelve, so the visited set fits in a bit mask, and the state is node and mask: at most twelve times four thousand ninety-six states. A move along an edge to u goes to u with mask or one shifted by u, and costs one edge. Every edge costs the same, so I run BFS, starting from all n states, node i with only bit i set, at distance zero, because the walk can start anywhere. I mark a state as seen when I enqueue it, so each state enters once at its shortest distance. The first time I take out a state whose mask is all ones, its level is the answer. That's about n times two to the n states with up to n moves each, around half a million steps. I'd test one node, a star, where you have to go back through the centre, and a graph where starting at node zero is worse."</p>`,
  followups: [
    { q: "What if the edges had weights?", a: "BFS assumes equal costs. Run Dijkstra over the same (node, mask) states, or compute all-pairs shortest paths and fill dp[mask][v] in increasing order of mask (Held–Karp), O(2ⁿ · n²)." },
    { q: "Would this work for n = 30?", a: "No: 30 · 2³⁰ states is about 3·10¹⁰. The problem includes deciding whether a Hamiltonian path exists, which is NP-complete, so exponential state spaces are expected; the bitmask only makes n up to about 20 feasible." }
  ],
  insight: {
    trigger: "Visit every node or collect every item, revisits allowed, with n at most about 15 to 20.",
    technique: "BFS (or a DP) over states (node, visited mask): n · 2ⁿ states, all starting states in the queue at once.",
    invariant: "Each state is enqueued once, when first reached, at its fewest edges; the first full mask taken out is the answer.",
    trap: "A visited flag per node instead of per state, a single start, the full mask off by one, and trying every order."
  },
  related: ["P0864", "CSES1690", "P1125", "P0752"]
};
