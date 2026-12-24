export default {
  id: "RS28",
  source: "Rail Saathi original",
  site: "original",
  title: "Critical Junctions",
  difficulty: "Hard",
  tier: 4,
  minutes: 35,
  patterns: ["bridges", "graph-traversal"],
  module: "m25",

  statement: `<p>Rail Saathi's network team wants to know which stations are single points of failure. The network has <code>n</code> stations, numbered 0 to n − 1, and a list of track <code>segments</code>: segment <code>[u, v]</code> joins two different stations and can be used in both directions. The network need not be in one piece; some stations may have no track to the others at all.</p>
<p>Closing a station removes it together with every segment that touches it. A station is a <b>critical junction</b> if, once it is closed, the remaining stations fall into more connected groups than the whole network had before. Return every critical junction in increasing order.</p>
<p><b>Input:</b> an integer <code>n</code> and an array <code>segments</code> of pairs <code>[u, v]</code>. <b>Output:</b> the critical junctions as a list in increasing order, or an empty list if there are none.</p>
<p><b>Constraints:</b> 1 ≤ n ≤ 10⁵ · 0 ≤ <code>segments.length</code> ≤ 2·10⁵ · 0 ≤ u, v ≤ n − 1 · u ≠ v · the same pair of stations may appear more than once (parallel tracks).</p>`,
  examples: [
    { input: "n = 5, segments = [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4]]", output: "[1, 3]", explain: `<p>Stations 0, 1 and 2 form a triangle, so closing 0 or 2 leaves the rest joined. Closing station 1 cuts 3 and 4 off from 0 and 2, and closing station 3 cuts station 4 off. Stations at the end of a line, like 4, are never critical: closing them removes a station but splits nothing.</p>` },
    { input: "n = 6, segments = [[0, 1], [1, 2], [3, 4], [4, 5], [5, 3]]", output: "[1]", explain: `<p>The network starts in two groups: the line 0–1–2 and the triangle 3–4–5. Closing station 1 splits the first group into {0} and {2}, giving three groups in all. No station of the triangle is critical.</p>` },
    { input: "n = 3, segments = [[0, 1], [1, 2], [2, 0]]", output: "[]", explain: `<p>In a ring every station can be reached the other way round, so closing any one of them leaves the other two joined.</p>` }
  ],

  contract: `<p>Given n stations and undirected segments (repeats allowed, no segment from a station to itself), return in increasing order every station whose removal, together with its segments, increases the number of connected groups among the remaining stations. In graph terms these are the <b>articulation points</b> (cut vertices). The network may already be in several groups.</p>`,
  clarify: [
    { q: "Is a station with no segments critical?", a: "No. Closing it removes one group but splits nothing, so the number of groups goes down, not up." },
    { q: "Do parallel tracks between the same two stations change anything?", a: "No. Closing a station removes all its segments, however many there are, so repeated segments never decide whether a station is critical. The algorithm needs no special case for them." },
    { q: "What if the network is already in several groups?", a: "Each group is judged on its own: a station is critical if it splits its own group. Start a new search from every station that is still unvisited." },
    { q: "What should two stations joined by one segment give?", a: "An empty list. Closing either station leaves the other alone, which is still one group." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 0 ≤ <code>segments.length</code> ≤ 2·10⁵ · u ≠ v · repeated pairs allowed · the network may be disconnected</p>`,
  target: `<p>Closing each station and counting groups with a BFS costs n searches of O(n + m), about 10⁵ × 3·10⁵ = 3·10¹⁰ steps. One depth-first search with discovery times and low-links finds every articulation point in O(n + m), about 5·10⁵ steps, so that is the target.</p>`,
  handExample: {
    input: "n = 6, segments = [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4], [4, 5]]",
    answer: "[1, 3, 4]",
    accept: ["[1, 3, 4]", "1, 3, 4", "1 3 4"],
    explain: `<p>Stations 1, 2 and 3 form a triangle. Station 0 hangs off 1, and the line 3–4–5 hangs off 3. Closing 1 cuts off 0, closing 3 cuts off 4 and 5, and closing 4 cuts off 5. Closing 2 leaves the triangle's other two stations joined, and closing 0 or 5 removes an end of a line.</p>`
  },
  six: {
    contract: "Return, in increasing order, every station whose closure increases the number of connected groups (articulation points); the network may be disconnected and segments may repeat.",
    constraints: "n ≤ 10⁵ and m ≤ 2·10⁵: one O(n + m) depth-first search, up to 10⁵ levels deep.",
    example: "Triangle 0-1-2 with the line 1-3-4 → [1, 3].",
    brute: "Close each station and count the groups with a BFS: O(n·(n + m)) ≈ 3·10¹⁰.",
    bottleneck: "Each BFS rediscovers the same structure. One DFS can tell, for each tree edge u–v, whether v's subtree has a segment that climbs above u.",
    invariant: "low[v] is the smallest discovery time v's subtree reaches with tree edges down and one edge back up. A non-root u is critical when some child v has low[v] ≥ disc[u]; a root is critical when it has two or more children in the search tree. It breaks if a back edge contributes low[v] instead of disc[v], or if the root gets the ≥ test."
  },
  hints: {
    h1: `<p>Run a depth-first search. Closing station u cuts off the part of the search tree below one of its children unless that part has a segment leading back above u. How could the search record whether it does?</p>`,
    h2: `<p>Number stations in the order the search reaches them (<code>disc</code>) and compute <code>low[v]</code>: the smallest number v's subtree reaches with tree edges down and one other segment up. For a station u that is not where a search started, which comparison between <code>low[v]</code> and <code>disc[u]</code> means the subtree of child v is cut off when u closes? And why does that test fail for the station where the search started?</p>`,
    idea: `<p>For each unvisited station, start a search there and count its children in the search tree; it is critical when it has at least two. Inside <code>dfs(u, parent)</code>: for each neighbour v other than the parent, if v is unvisited, recurse, take <code>low[u] = min(low[u], low[v])</code>, and mark u critical when <code>low[v] &gt;= disc[u]</code>; otherwise take <code>low[u] = min(low[u], disc[v])</code>. Collect the marked stations in increasing order.</p>`
  },
  steps: [
    { label: "Build adjacency lists", html: `<p>One list per station, each segment added in both directions. Repeated segments appear twice and need no special handling.</p>` },
    { label: "Start a search from every unvisited station", html: `<p>The network may be in several groups, so loop over all stations. A station where a search starts is a <b>root</b>: give it its discovery time, then call <code>dfs</code> on each neighbour that is still unvisited, counting those calls. A root is critical exactly when it has at least two children, because nothing joins two different subtrees of a root except the root itself.</p>` },
    { label: "Compute low on the way back up", html: `<p>In <code>dfs(u, parent)</code>, start with <code>low[u] = disc[u]</code>. After returning from a child v, take <code>low[v]</code>. For a neighbour that is already visited, take its <code>disc</code>, not its <code>low</code>: the segment reaches that station, and only that station.</p>` },
    { label: "Test each child when it returns", html: `<p>If <code>low[v] ≥ disc[u]</code>, nothing in v's subtree reaches above u, so closing u cuts the subtree off: mark u. The test uses ≥, unlike the bridge test: a segment from the subtree back to u itself does not help once u is closed.</p>` },
    { label: "Collect in increasing order", html: `<p>Walk the stations from 0 to n − 1 and add every marked one. A station can be marked by several children; the boolean array keeps it once.</p>` }
  ],
  correctness: `<p><b>What low means.</b> In a depth-first search of an undirected graph, every segment that is not a tree edge joins a station to one of its ancestors. By induction on the order in which calls return, <code>low[v]</code> is the smallest discovery time among the stations of v's subtree and the ancestors reached by their non-tree segments (the segment back to the immediate parent is skipped).</p>
<p><b>Non-root stations.</b> Let u be a non-root and close it. A child subtree T(v) stays joined to the rest of the group exactly when some segment leads from T(v) to a station outside T(v) other than u. Such a segment goes to a proper ancestor of u, whose discovery time is below <code>disc[u]</code>. So T(v) is cut off exactly when <code>low[v] ≥ disc[u]</code>, and u is critical exactly when this holds for at least one child; then the group of u splits into that subtree and the part containing u's parent, so the count rises. Parallel segments to the parent are skipped along with the tree edge, which is safe: they lead to u's parent, never above it, so they could not change the test at the parent.</p>
<p><b>Roots.</b> Different subtrees of a root are joined only through the root, because a non-tree segment always joins a station to its ancestor. So closing the root splits its group exactly when it has at least two children; with one child the rest stays joined. That is why the root needs its own rule: <code>low[v] ≥ disc[root]</code> holds for every child.</p>
<p><b>Groups.</b> Each search covers one group, and closing a station changes only its own group, so judging every group separately gives exactly the stations that raise the total count.</p>`,
  complexity: `<p><b>Time.</b> Building the lists is O(n + m). Each station starts a search or is visited exactly once, and each adjacency entry is scanned once with O(1) work, so the searches cost O(n + m). Collecting the answer is O(n). In total O(n + m), about 5·10⁵ steps for the largest input.</p>
<p><b>Space.</b> O(n + m): 2m boxed <code>Integer</code>s in the lists, three arrays of n, and the answer. The recursion can be n levels deep on a line of stations; the course harness gives your code a 64 MB stack, and elsewhere you would run the search on a thread with a large stack or make it iterative.</p>`,
  traceNote: `<p>The network is two triangles sharing station 1. Watch the row "back from 3 to 1": <code>low[3]</code> is 2, which equals <code>disc[1]</code>, so station 1 is marked. Station 4's segment back to station 1 brought <code>low[4]</code> down only to <code>disc[1]</code>, not to <code>low[1]</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Giving the root the same test as everyone else", defect: "edge-case",
      find: "            disc[root] = low[root] = ++timer;\n            int children = 0;\n            for (int v : graph.get(root)) {\n                if (disc[v] == 0) { children++; dfs(v, root); }\n            }\n            critical[root] = children >= 2;           // a root is critical only if it splits subtrees\n",
      replace: "            dfs(root, -1);                            // the root gets the same test as everyone\n",
      why: `<p>For the root, <code>low[v] ≥ disc[root]</code> holds for every child, because nothing was discovered before the root. So any root with a child gets marked. In a ring of three, the search starts at station 0 and marks it, although closing it leaves 1 and 2 joined. The root is critical only when it has two or more children in the search tree.</p>`,
      test: { a: [3, [[0, 1], [1, 2], [2, 0]]], e: [] }
    },
    {
      id: "w2", label: "Taking low instead of disc on a back edge", defect: "invariant",
      find: "} else low[u] = Math.min(low[u], disc[v]);       // an edge back up: use disc, not low",
      replace: "} else low[u] = Math.min(low[u], low[v]);        // low of the station reached",
      why: `<p>A segment from u back to an ancestor v reaches v, and only v. Taking <code>low[v]</code> pretends it also reaches everything v's other subtrees reach. With two triangles sharing station 1, station 4's segment back to 1 picks up <code>low[1]</code> = 1, which came from the <i>other</i> triangle, so <code>low[3]</code> drops below <code>disc[1]</code> and station 1 is missed. For bridges this mistake happens to be harmless; for junctions it is not.</p>`,
      test: { a: [5, [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 1]]], e: [1] }, stress: true
    },
    {
      id: "w3", label: "Searching only from station 0", defect: "edge-case",
      find: "for (int root = 0; root < n; root++) {        // the network may be in several groups",
      replace: "for (int root = 0; root < 1; root++) {        // one search from station 0",
      why: `<p>The statement allows a disconnected network, so one search from station 0 can miss whole groups. With station 0 on its own and the line 1–2–3, the search never leaves station 0, and station 2 is never examined.</p>`,
      test: { a: [4, [[1, 2], [2, 3]]], e: [2] }
    },
    {
      id: "w4", label: "Closing each station and counting groups", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<Integer> criticalJunctions(int n, int[][] segments) {\n        List<List<Integer>> graph = new ArrayList<>();\n        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());\n        for (int[] s : segments) { graph.get(s[0]).add(s[1]); graph.get(s[1]).add(s[0]); }\n        int before = groups(n, graph, -1);\n        List<Integer> result = new ArrayList<>();\n        for (int closed = 0; closed < n; closed++) if (groups(n, graph, closed) > before) result.add(closed);\n        return result;\n    }\n\n    private int groups(int n, List<List<Integer>> graph, int closed) {   // one BFS over everything\n        boolean[] seen = new boolean[n];\n        int count = 0;\n        for (int s = 0; s < n; s++) {\n            if (s == closed || seen[s]) continue;\n            count++;\n            ArrayDeque<Integer> queue = new ArrayDeque<>();\n            queue.add(s);\n            seen[s] = true;\n            while (!queue.isEmpty()) {\n                int u = queue.poll();\n                for (int v : graph.get(u)) if (v != closed && !seen[v]) { seen[v] = true; queue.add(v); }\n            }\n        }\n        return count;\n    }\n}\n",
      why: `<p>This follows the definition and is correct, which makes it a useful brute force for testing. But it runs a full BFS for each of up to 10⁵ stations, O(n·(n + m)), about 10¹⁰ steps on a line of 10⁵ stations, and the first performance test stops it at the limit.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Critical Connections in a Network (LeetCode 1192):</b> critical segments instead of stations, that is, bridges. The same search, with the strict test <code>low[v] &gt; disc[u]</code> and no special rule for the root.</p>`,
    `<p><b>Critical Cities (CSES 1703):</b> the stations that lie on every route from city 1 to city n. Only articulation points can qualify, but an articulation point counts only if it separates those two cities, so check whether city n is in the cut-off subtree.</p>`,
    `<p><b>Biconnected groups:</b> push segments on a stack during the search; each time <code>low[v] ≥ disc[u]</code>, pop the segments down to u–v. Each popped set is a part of the network that survives the closure of any single station.</p>`,
    `<p><b>How much does a closure hurt?</b> For each critical junction, the sizes of the cut-off subtrees are known when each child returns, so the number of passengers' station pairs that become disconnected can be computed in the same O(n + m) pass.</p>`
  ],
  explain: `<p>"These are articulation points. Closing each station and counting groups is n times n plus m, so I use one depth-first search with discovery times and low-links. Low of a station is the smallest discovery time its subtree reaches with tree edges down and one segment back up. For a station u that isn't where a search started, a child v's subtree is cut off when u closes exactly when low of v is at least disc of u; it's greater-or-equal, because a segment back to u itself doesn't help once u is gone. The station where a search starts has no ancestors, so that test is always true there; instead it's critical only if it has two or more children in the search tree. On a back edge I take the neighbour's disc, not its low. The network can be disconnected, so I start a search from every unvisited station, and repeated segments need no special case. It's O(n plus m) time and space, with recursion up to n deep. I'd test a ring, a line, a star, and two triangles sharing a station."</p>`,
  followups: [
    { q: "Why is the root different from every other station?", a: "Nothing is discovered before the root, so low[v] ≥ disc[root] holds for every child and the usual test would mark every root. Different subtrees of the root are joined only through the root, so the right test is whether it has at least two children in the search tree." },
    { q: "How would you also list the critical segments?", a: "In the same search, mark the tree edge u–v as a bridge when low[v] > disc[u], strictly. With repeated segments allowed, skip only the arrival edge by its index, so that a parallel track counts as a second way back and the doubled segment is not reported." }
  ],
  insight: {
    trigger: "Which nodes (stations, servers, junctions) disconnect a network when removed?",
    technique: "One DFS with discovery times and low-links: a non-root u is an articulation point if some child has low[v] ≥ disc[u]; a root if it has at least two search-tree children.",
    invariant: "low[v] is the smallest discovery time v's subtree reaches with tree edges down and one edge back up; back edges contribute disc, not low.",
    trap: "The root rule, low instead of disc on a back edge, and searching only from station 0 in a disconnected network."
  },
  related: ["P1192", "CSES1683", "P0547", "CSES2076"]
};
