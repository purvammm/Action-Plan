export default {
  id: "P1192",
  source: "LeetCode 1192",
  site: "leetcode",
  num: 1192,
  title: "Critical Connections in a Network",
  url: "https://leetcode.com/problems/critical-connections-in-a-network/",
  difficulty: "Hard",
  tier: 4,
  minutes: 30,
  patterns: ["bridges", "graph-traversal"],
  module: "m25",

  contract: `<p>There are <code>n</code> servers, numbered 0 to n − 1, and a list of undirected <code>connections</code>, each joining two different servers. To begin with, every server can reach every other one, directly or through others. A connection is <b>critical</b> if removing it leaves some pair of servers unable to reach each other. Return all critical connections, in any order, each written with its two servers in either order.</p>`,
  clarify: [
    { q: "Is the whole network connected at the start?", a: "Yes, every server can reach every other one. So a single depth-first search from server 0 visits everything." },
    { q: "Can the same two servers be joined twice?", a: "No, there are no repeated connections. That matters: with two copies of a connection neither would be critical, and the usual 'skip the parent' check would have to skip the edge by its index rather than by the parent's number." },
    { q: "Does the output order matter?", a: "No. Any order of the connections is accepted, and either order of the two servers inside one; the course tests sort both before comparing." },
    { q: "How deep can the search go?", a: "Up to n = 10⁵ levels, for servers in a line. A recursive search then needs a large stack; the course harness and LeetCode provide one, but a judge with a small default stack may not." }
  ],
  constraints: `<p>2 ≤ n ≤ 10⁵ · n − 1 ≤ <code>connections.length</code> ≤ 10⁵ · 0 ≤ a, b ≤ n − 1 · a ≠ b · no repeated connections</p>`,
  target: `<p>Removing each connection and testing whether its two ends still meet is m searches of O(n + m) each, about 10⁵ × 2·10⁵ = 2·10¹⁰ steps. Tarjan's bridge-finding needs one depth-first search, O(n + m), about 3·10⁵ steps. Here a connection whose removal disconnects the network is called a <b>bridge</b>.</p>`,
  handExample: {
    input: "n = 5, connections = [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4]]",
    answer: "[[2, 3], [3, 4]]",
    accept: ["[[2, 3], [3, 4]]", "[[3, 4], [2, 3]]", "[2,3],[3,4]", "2-3, 3-4", "2-3 3-4", "[[3, 2], [4, 3]]"],
    explain: `<p>Servers 0, 1 and 2 form a ring, so removing any one of its three connections still leaves a way round the other side. Server 3 hangs off server 2 by a single connection, and server 4 off server 3, so removing either of those cuts the network in two.</p>`
  },
  six: {
    contract: "A connected undirected graph; return every edge whose removal disconnects it, in any order.",
    constraints: "n and m up to 10⁵: one O(n + m) depth-first search, which can be 10⁵ levels deep.",
    example: "Ring 0-1-2 plus the line 2-3-4 → [2, 3] and [3, 4].",
    brute: "Remove each edge and run a BFS between its ends: O(m·(n + m)) ≈ 2·10¹⁰.",
    bottleneck: "Every BFS rediscovers the same structure. One DFS can record, for each tree edge u–v, whether anything in v's subtree climbs back to u or above.",
    invariant: "low[v] is the smallest discovery time v's subtree reaches with tree edges down and one back edge; the tree edge u–v is a bridge exactly when low[v] > disc[u]. It breaks with ≥ (the articulation-point test) or without low[u] = min(low[u], low[v])."
  },
  hints: {
    h1: `<p>Run one depth-first search. A tree edge from u down to v is critical unless something below v is connected back to u or to a server above u. What could the search record to find that out?</p>`,
    h2: `<p>Number the servers in the order the search first reaches them (<code>disc</code>). For each server, let <code>low</code> be the smallest number its subtree can reach using tree edges downwards and then one non-tree edge. What condition on <code>low[v]</code> and <code>disc[u]</code> says that the edge u–v is the only way out of v's subtree?</p>`,
    idea: `<p><code>dfs(u, parent)</code>: set <code>disc[u] = low[u] = ++timer</code>. For each neighbour v other than the parent: if v is unvisited, call <code>dfs(v, u)</code>, then <code>low[u] = min(low[u], low[v])</code>, and report u–v when <code>low[v] &gt; disc[u]</code>; otherwise v was visited earlier, so <code>low[u] = min(low[u], disc[v])</code>.</p>`
  },
  steps: [
    { label: "Build adjacency lists", html: `<p>One list per server; each connection is added in both directions because it is undirected. For 10⁵ connections that is 2·10⁵ list entries.</p>` },
    { label: "Number the servers in search order", html: `<p><code>disc[u] = ++timer</code> when u is first reached, so the numbers start at 1 and <code>disc[u] == 0</code> means "not visited yet". Start the search at server 0; the network is connected, so one search reaches all servers.</p>` },
    { label: "Compute low on the way back up", html: `<p>Start with <code>low[u] = disc[u]</code>. After returning from a child v, take <code>low[v]</code>: whatever v's subtree reaches, u's subtree reaches too. For a neighbour that is already visited, take its <code>disc</code>. Skip the parent itself, because the edge you arrived by is not a second way back.</p>` },
    { label: "Test each tree edge when its child returns", html: `<p>If <code>low[v] &gt; disc[u]</code>, nothing in v's subtree reaches u or anything above u, so removing u–v cuts the subtree off: record <code>List.of(u, v)</code>. Equality is not enough: <code>low[v] == disc[u]</code> means some edge from below climbs back to u itself, which is a second route.</p>` }
  ],
  correctness: `<p><b>Edges of an undirected search.</b> In a depth-first search of an undirected graph, every edge that is not a tree edge joins a server to one of its ancestors; there are no edges between separate branches. Such an edge is seen from both ends: from the lower end it reaches an ancestor, and from the upper end it leads to a descendant that is already visited, where <code>disc[v] &gt; disc[u] ≥ low[u]</code>, so it changes nothing.</p>
<p><b>What low means.</b> By induction on the order in which calls return, <code>low[u]</code> is the minimum of <code>disc[w]</code> over all w in u's subtree and of <code>disc[x]</code> over all non-tree edges w–x leaving that subtree. A leaf only has its own number and its non-tree edges; an inner server combines those with the values of its children, each correct by the induction hypothesis. Skipping the parent keeps the arrival edge from counting as a way back.</p>
<p><b>The bridge test.</b> Removing a tree edge u–v disconnects v's subtree exactly when no other edge leaves that subtree. Any other leaving edge is a non-tree edge to an ancestor of v outside the subtree, that is, to u or above, with a number at most <code>disc[u]</code>. So u–v is a bridge exactly when <code>low[v] &gt; disc[u]</code>. A non-tree edge is never a bridge, because it closes a cycle with the tree path between its ends. Every edge is examined, so the list is complete.</p>`,
  complexity: `<p><b>Time.</b> Building the lists is O(n + m), with <code>ArrayList.add</code> amortised O(1). The search visits each server once and scans each adjacency entry once, doing O(1) work per entry, so O(n + m), about 3·10⁵ steps for the largest input.</p>
<p><b>Space.</b> O(n + m): the lists hold 2m boxed <code>Integer</code>s (Java caches only −128 to 127, so most are separate objects), plus <code>disc</code>, <code>low</code> and the answer. The recursion can be n frames deep, each holding a few locals and an iterator; 10⁵ frames need several megabytes of stack. The course harness runs your code on a thread with a 64 MB stack; elsewhere, run the search on <code>new Thread(null, task, "dfs", 1 &lt;&lt; 26)</code> or make it iterative.</p>`,
  traceNote: `<p>The search starts at server 0. Watch <code>low</code> change on the "back from" rows: server 2's edge to server 0 pulls <code>low[2]</code> down to 1, which then flows up to server 1. Server 3 has no such edge, so <code>low[3]</code> stays 4, which is greater than <code>disc[1]</code> = 2, and 1–3 is recorded.</p>`,
  wrong: [
    {
      id: "w1", label: "Using ≥, the articulation-point test", defect: "off-by-one",
      find: "if (low[v] > disc[u]) bridges.add(List.of(u, v));", replace: "if (low[v] >= disc[u]) bridges.add(List.of(u, v));",
      why: `<p><code>low[v] == disc[u]</code> means some edge from v's subtree climbs back to u itself, so after removing u–v the subtree is still attached through that edge. The test <code>≥</code> belongs to articulation points, where removing the server u removes that edge too. In a ring of three, the first tree edge gets <code>low[1] = disc[0] = 1</code> and is reported, although nothing in a ring is critical.</p>`,
      test: { a: [3, [[0, 1], [1, 2], [2, 0]]], e: [] }
    },
    {
      id: "w2", label: "Not skipping the edge you arrived by", defect: "visited",
      find: "            if (v == parent) continue;               // the edge we arrived by (no repeated connections)\n",
      replace: "",
      why: `<p>Without the check, every child sees its parent as a visited neighbour and takes <code>low[v] = min(low[v], disc[u])</code>. Then <code>low[v] ≤ disc[u]</code> for every tree edge, and nothing is ever reported. With two servers and one connection the answer should be that connection, but the result is empty.</p>`,
      test: { a: [2, [[0, 1]]], e: [[0, 1]] }
    },
    {
      id: "w3", label: "Not pulling low up from the children", defect: "invariant",
      find: "                low[u] = Math.min(low[u], low[v]);\n", replace: "",
      why: `<p>Then <code>low[u]</code> records only u's own non-tree edges, not those of its subtree, which breaks the invariant. In a ring of four searched 0 → 1 → 2 → 3, only server 3 sees the edge back to 0; servers 1 and 2 keep their own numbers, so 0–1 and 1–2 are reported although the ring has no critical connection.</p>`,
      test: { a: [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], e: [] }, stress: true
    },
    {
      id: "w4", label: "Removing each connection and searching again", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> criticalConnections(int n, List<List<Integer>> connections) {\n        List<List<Integer>> critical = new ArrayList<>();\n        for (int skip = 0; skip < connections.size(); skip++) {      // try removing each connection\n            List<List<Integer>> graph = new ArrayList<>();\n            for (int i = 0; i < n; i++) graph.add(new ArrayList<>());\n            for (int e = 0; e < connections.size(); e++) {\n                if (e == skip) continue;\n                int a = connections.get(e).get(0), b = connections.get(e).get(1);\n                graph.get(a).add(b);\n                graph.get(b).add(a);\n            }\n            int from = connections.get(skip).get(0), to = connections.get(skip).get(1);\n            boolean[] seen = new boolean[n];\n            ArrayDeque<Integer> queue = new ArrayDeque<>();\n            queue.add(from);\n            seen[from] = true;\n            while (!queue.isEmpty()) {\n                int u = queue.poll();\n                for (int v : graph.get(u)) if (!seen[v]) { seen[v] = true; queue.add(v); }\n            }\n            if (!seen[to]) critical.add(connections.get(skip));   // the two ends fell apart\n        }\n        return critical;\n    }\n}\n",
      why: `<p>It follows the definition exactly, so every answer is right. But it rebuilds the graph and runs a search for each of up to 10⁵ connections, O(m·(n + m)), about 2·10¹⁰ steps on a line of 10⁵ servers, and the first performance test stops it at the limit.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Critical Junctions (RS28, this module):</b> critical servers instead of connections, that is, articulation points. The same search works with <code>low[v] ≥ disc[u]</code> for a non-root u, and the root is critical exactly when it has at least two children in the search tree.</p>`,
    `<p><b>Repeated connections allowed:</b> pass the index of the arrival edge instead of the parent's number, and skip only that edge. A second copy of the same connection then counts as a way back, so neither copy is reported.</p>`,
    `<p><b>Necessary Roads (CSES 2076):</b> the same problem judge-style, with up to 2·10⁵ roads; read with <code>BufferedReader</code>, and either make the search iterative or run it on a thread with a large stack.</p>`,
    `<p><b>A disconnected network:</b> start a search from every server that is still unvisited; the bridge test is unchanged inside each component.</p>`
  ],
  explain: `<p>"I want the connections whose removal splits the network. Trying each one with a fresh search is m times n plus m, about two times ten to the ten, so I use Tarjan's bridge-finding: one depth-first search. I number servers in the order the search reaches them, and for each server I compute low: the smallest number its subtree can reach going down tree edges and then up one non-tree edge. In an undirected search every non-tree edge goes to an ancestor, so a tree edge from u to v is critical exactly when low of v is strictly greater than disc of u; equal means something climbs back to u itself. I skip the edge I arrived by, which is safe because there are no repeated connections, and I pull low up from each child after it returns. That's O(n plus m) time and space; the recursion can be a hundred thousand deep, so on a strict judge I'd run it on a thread with a big stack. I'd test a ring, a line, and two rings joined by one connection."</p>`,
  followups: [
    { q: "What changes if the same pair of servers can be connected twice?", a: "Neither copy is critical, because the other copy still joins them. Skip only the edge you arrived by, identified by its index, so the second copy is treated as a non-tree edge and pulls low[v] down to disc[u]." },
    { q: "How would you avoid a stack overflow with 10⁵ levels?", a: "Either run the search on a thread with a larger stack, new Thread(null, task, \"dfs\", 1 << 26), or make it iterative: an explicit stack of (server, next neighbour index) frames, updating the parent's low and testing the bridge when a frame is popped." }
  ],
  insight: {
    trigger: "Which links, roads or connections disconnect a network when removed?",
    technique: "One DFS with discovery times and low-links (Tarjan): a tree edge u–v is a bridge when low[v] > disc[u].",
    invariant: "low[v] is the smallest discovery time v's subtree reaches with tree edges down and one non-tree edge up.",
    trap: "Using ≥ (the articulation-point test), not pulling low up from the children, and treating the arrival edge as a way back."
  },
  related: ["CSES2076", "RS28", "CSES1683", "P0684"]
};
