export default {
  id: "P1971",
  source: "LeetCode 1971",
  site: "leetcode",
  num: 1971,
  title: "Find if Path Exists in Graph",
  url: "https://leetcode.com/problems/find-if-path-exists-in-graph/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["graph-traversal"],
  module: "m18",
  seenInGuide: true,

  contract: `<p>A graph has <code>n</code> vertices labelled 0 to <code>n − 1</code> and a list of <b>undirected</b> edges, each written as <code>[u, v]</code>. Return <code>true</code> if you can walk from <code>source</code> to <code>destination</code> along edges, and <code>false</code> otherwise. A vertex can always reach itself, so <code>source == destination</code> gives <code>true</code> even when there are no edges.</p>`,
  clarify: [
    { q: "Are the edges one-way?", a: "No. Every edge works in both directions, so [3, 2] also lets you go from 2 to 3. Each edge belongs in the neighbour lists of both ends." },
    { q: "What if source equals destination?", a: "Then the answer is true: the empty walk counts. With n = 1 and no edges that is the only possible question." },
    { q: "Can an edge repeat, or join a vertex to itself?", a: "No: no edge appears twice and every edge joins two different vertices. A search would still work with repeats; it would only store extra entries." },
    { q: "Is the graph connected?", a: "Not necessarily; that is the whole question. Some vertices may have no edges at all." },
    { q: "How large can it be?", a: "Up to 2·10⁵ vertices and 2·10⁵ edges. A long path of 2·10⁵ vertices is allowed, so a recursive search may go that deep." }
  ],
  constraints: `<p>1 ≤ <code>n</code> ≤ 2·10⁵ · 0 ≤ <code>edges.length</code> ≤ 2·10⁵ · 0 ≤ u, v ≤ n − 1 · u ≠ v · no repeated edges · 0 ≤ <code>source</code>, <code>destination</code> ≤ n − 1</p>`,
  target: `<p>V and E are up to 2·10⁵, so the target is O(V + E): a few hundred thousand steps. Two tempting representations do not fit. An adjacency matrix needs n² = 4·10¹⁰ cells, about 40 GB even as booleans. Finding the neighbours of each vertex by scanning the whole edge list costs O(V·E) = 4·10¹⁰ steps on a long path. So build adjacency lists once, then search.</p>`,
  handExample: {
    input: "n = 5, edges = [[0, 4], [4, 1], [2, 3]], source = 1, destination = 0",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>Vertex 1 is joined to 4, and 4 to 0, so the walk 1 → 4 → 0 works. It uses both edges against the direction they are written in, which is fine because edges are undirected. Vertices 2 and 3 form a separate piece that does not matter here.</p>`
  },
  six: {
    contract: "Decide whether destination can be reached from source along undirected edges; source = destination is true.",
    constraints: "V, E ≤ 2·10⁵: O(V + E) with adjacency lists; no matrix and no edge scan per vertex; a recursive search can go 2·10⁵ deep.",
    example: "n = 4, [[0, 1], [1, 2], [3, 2]], 0 → 3: true, along 0 → 1 → 2 → 3.",
    brute: "Sweep the edge list again and again, marking both ends of any edge that has one marked end, until a sweep changes nothing: O(V·E), 4·10¹⁰ steps on a path.",
    bottleneck: "Every sweep reads all edges to find the few that touch newly reached vertices. Adjacency lists hand over the neighbours of a vertex directly, so each edge is read twice in the whole search.",
    invariant: "Every queued or polled vertex is reachable from source and marked, and each vertex is queued once because it is marked when queued. It breaks if an edge is stored in one direction only, or if destination is checked only when found as a neighbour (source = destination is missed)."
  },
  hints: {
    h1: `<p>The graph is in plain sight: vertices, edges, and the question of getting from one to the other. While you spread out from <code>source</code>, what must you be able to find quickly for the vertex you are standing on?</p>`,
    h2: `<p>You need a vertex's neighbours without reading every edge. Build one list per vertex and add each edge to the lists of <i>both</i> ends. Then spread out from <code>source</code>, marking vertices so that none is handled twice. At which moment should a vertex be marked?</p>`,
    idea: `<p>Adjacency lists in a <code>List&lt;List&lt;Integer&gt;&gt;</code>, then a breadth-first search from <code>source</code> with an <code>ArrayDeque&lt;Integer&gt;</code> and a <code>boolean[] visited</code>. Mark a vertex when you add it to the queue; return <code>true</code> when you poll <code>destination</code>; return <code>false</code> when the queue is empty.</p>`
  },
  steps: [
    { label: "Build the adjacency lists", html: `<p>Create <code>n</code> empty <code>ArrayList</code>s. For each edge <code>[u, v]</code>, add <code>v</code> to the list of <code>u</code> <i>and</i> <code>u</code> to the list of <code>v</code>: an undirected edge can be walked both ways.</p>` },
    { label: "Start the search at source", html: `<p>Mark <code>source</code> and put it in the queue. There is no special case for <code>source == destination</code>: the destination is checked when a vertex is polled, and <code>source</code> is the first vertex polled.</p>` },
    { label: "Spread out, marking when you queue", html: `<p>Poll <code>u</code>. If it is the destination, return <code>true</code>. Otherwise mark and queue every neighbour that is not marked yet. Marking at the moment of queueing means a vertex reached from two neighbours, like 3 in the trace, is queued only once.</p>` },
    { label: "Report when the queue runs dry", html: `<p>An empty queue means every vertex reachable from <code>source</code> has been polled, and none of them was the destination: return <code>false</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of each loop iteration: (1) every marked vertex is reachable from <code>source</code>; (2) the queue holds exactly the marked vertices not yet polled; (3) every neighbour of every polled vertex is marked.</p>
<p><b>Initialisation.</b> Only <code>source</code> is marked, it is in the queue, and nothing has been polled.</p>
<p><b>Maintenance.</b> Polling <code>u</code> and marking each unmarked neighbour <code>v</code>: <code>v</code> is reachable through <code>u</code>, so (1) holds; <code>v</code> is queued at the moment it is marked and never again, so (2) holds; after the loop over <code>u</code>'s list all its neighbours are marked, so (3) holds for <code>u</code>.</p>
<p><b>Termination.</b> If <code>destination</code> is polled, it is marked, so by (1) it is reachable and <code>true</code> is right. If the queue empties, every marked vertex has been polled, so by (3) no edge leads from a marked vertex to an unmarked one. A walk from <code>source</code> therefore never leaves the marked set, and since <code>destination</code> was never polled it is not in that set: <code>false</code> is right. The loop ends because each vertex is queued at most once.</p>`,
  complexity: `<p><b>Time:</b> creating n <code>ArrayList</code>s is O(V); each edge is appended to two lists, amortised O(1) per <code>add</code>, so O(E). In the search every vertex is added to and polled from the <code>ArrayDeque</code> at most once (O(1) amortised each), and polling a vertex reads its list once, so 2E list entries are read in total. Overall O(V + E), about 6·10⁵ basic steps at the maximum.</p>
<p><b>Space:</b> O(V + E). The lists hold 2E = 4·10⁵ entries as boxed <code>Integer</code>s; Java caches only −128 to 127, so almost every entry is a separate 16-byte object, plus one <code>ArrayList</code> object per vertex. An <code>int[]</code> layout (count the degrees, then fill one array by offsets) uses several times less memory: that is the "arrays for speed" option of lesson 18.1.</p>
<p><b>Recursion depth:</b> a recursive depth-first search is just as fast, but it goes as deep as the path it follows: 2·10⁵ calls on the long path. In a measurement with JDK 21 that recursion overflowed a 1 MB thread stack after about 9500 calls. The harness runs your code on a thread with a 64 MB stack, where it passes; a queue or an explicit <code>ArrayDeque</code> stack needs no deep stack anywhere.</p>`,
  traceNote: `<p>One row per polled vertex, showing the queue and the marked vertices after its neighbours were handled. Vertex 3 is a neighbour of both 1 and 2, but it is queued only once: it was marked when 1 queued it, so 2 skips it. The search returns <code>true</code> when it polls 4, before a row for 4 is written.</p>`,
  wrong: [
    {
      id: "w1", label: "Scanning every edge to find the neighbours", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean validPath(int n, int[][] edges, int source, int destination) {\n        boolean[] visited = new boolean[n];\n        ArrayDeque<Integer> queue = new ArrayDeque<>();\n        visited[source] = true;\n        queue.add(source);\n        while (!queue.isEmpty()) {\n            int u = queue.poll();\n            if (u == destination) return true;\n            for (int[] e : edges) {                        // every edge, for every vertex\n                int v = e[0] == u ? e[1] : e[1] == u ? e[0] : -1;\n                if (v >= 0 && !visited[v]) {\n                    visited[v] = true;\n                    queue.add(v);\n                }\n            }\n        }\n        return false;\n    }\n}\n",
      why: `<p>The search is correct, but without adjacency lists it reads all E edges for every vertex it polls. On the path of 2·10⁵ vertices it polls every vertex before reaching the far end, so it reads 2·10⁵ × 2·10⁵ = 4·10¹⁰ edges. Building the lists costs O(E) once and makes each vertex's work proportional to its degree.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Storing each edge in one direction", defect: "contract",
      find: "            adj.get(e[0]).add(e[1]);\n            adj.get(e[1]).add(e[0]);",
      replace: "            adj.get(e[0]).add(e[1]);                     // one direction only",
      why: `<p>The edges are undirected, but this version records <code>[u, v]</code> only as u → v. A walk that needs an edge against the direction it is written in becomes impossible: with the single edge <code>[0, 1]</code>, going from 1 to 0 returns <code>false</code>. Tests whose edges happen to be written in walking order hide the bug, which is why the visible tests write one edge backwards.</p>`,
      test: { a: [2, [[0, 1]], 1, 0], e: true }, stress: true
    },
    {
      id: "w3", label: "Checking the destination only when it is discovered", defect: "edge-case",
      find: "            if (u == destination) return true;\n            for (int v : adj.get(u)) {\n",
      replace: "            for (int v : adj.get(u)) {\n                if (v == destination) return true;       // checked only when found as a neighbour\n",
      why: `<p>Returning as soon as the destination appears among a vertex's neighbours saves a few steps, but the start vertex is never anybody's neighbour at the beginning. When <code>source == destination</code> and the vertex has no edges, nothing is ever discovered, and the method returns <code>false</code> for a question whose answer is <code>true</code>. Checking when a vertex is polled covers the start vertex too.</p>`,
      test: { a: [1, [], 0, 0], e: true }
    }
  ],
  variations: [
    `<p><b>Counting the pieces (Number of Provinces, LeetCode 547):</b> loop over all vertices and start a new search from each unvisited one; the number of searches started is the number of connected components.</p>`,
    `<p><b>Union-find (M19):</b> union the two ends of every edge, then compare <code>find(source)</code> with <code>find(destination)</code>. It costs nearly O(1) per edge and also handles edges that arrive over time.</p>`,
    `<p><b>Keys and Rooms (LeetCode 841):</b> a directed graph that arrives already as adjacency lists; the question is whether one search from room 0 reaches every room.</p>`,
    `<p><b>The length of a shortest path:</b> the same breadth-first search, storing <code>dist[v] = dist[u] + 1</code> when <code>v</code> is queued, gives the fewest edges from source to every vertex (CSES Message Route asks for the path itself).</p>`
  ],
  explain: `<p>"The input is an edge list, and I can't search an edge list efficiently, so the first step is modelling: I build adjacency lists, one ArrayList per vertex, and because the edges are undirected I add every edge to both ends. A matrix would be n squared, forty billion cells here, so lists it is. Then I run a breadth-first search from source with an ArrayDeque and a boolean visited array. I mark a vertex when I put it in the queue, not when I take it out, so nothing is queued twice. When I poll a vertex I check whether it's the destination, which also covers source equal to destination. If the queue runs dry, I've seen source's whole component without meeting the destination, so the answer is false. The invariant is that every marked vertex is reachable, and when the queue is empty no edge leaves the marked set. It's O(V plus E) time and space. I avoid recursion because a path of two hundred thousand vertices would make a recursive DFS that deep. I'd test a single vertex, an edge written backwards, two separate pieces, and the long path."</p>`,
  followups: [
    { q: "What if there were 10⁵ queries on the same graph?", a: "Label the components once: start a search from every unlabelled vertex and give everything it reaches the same label, O(V + E) in total. Then each query compares two labels in O(1). Union-find gives the same answers and also copes with edges added between queries." },
    { q: "Why breadth-first and not depth-first?", a: "Either answers reachability in O(V + E). A recursive DFS is shorter to write but on a path of 2·10⁵ vertices it is 2·10⁵ calls deep, which overflows Java's default 512 KB to 1 MB thread stack. BFS with a queue, or DFS with an explicit ArrayDeque stack, keeps that state on the heap." }
  ],
  insight: {
    trigger: "Can you get from A to B, given pairs of things that are linked (roads, cables, friendships)?",
    technique: "Build adjacency lists from the edge list, then BFS (or iterative DFS) from the source with a visited array.",
    invariant: "Mark a vertex when you queue it: every marked vertex is reachable, and each is queued once.",
    trap: "Storing an undirected edge one way, scanning all edges for every vertex, missing source = destination, and deep recursion on a long path."
  },
  related: ["P0841", "P0200", "P0547", "P0684"]
};
