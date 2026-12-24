export default {
  id: "P1584",
  source: "LeetCode 1584",
  site: "leetcode",
  num: 1584,
  title: "Min Cost to Connect All Points",
  url: "https://leetcode.com/problems/min-cost-to-connect-all-points/",
  difficulty: "Medium",
  tier: 3,
  minutes: 20,
  patterns: ["mst", "union-find"],
  module: "m20",

  contract: `<p>You get the coordinates of n distinct points on a plane. Joining two points costs their Manhattan distance, |x₁ − x₂| + |y₁ − y₂|. Return the smallest total cost of a set of joins that connects all the points, so that every point can reach every other one through joins. That set is a minimum spanning tree of the complete graph on the points.</p>`,
  clarify: [
    { q: "May I join any two points, or only neighbours?", a: "Any two. Every pair is a possible edge, so the graph is complete: n(n − 1)/2 edges, about 5·10⁵ for n = 1000." },
    { q: "Must the points be connected directly?", a: "No. Connected means reachable through a chain of joins, so the cheapest answer never contains a cycle: it is a tree with exactly n − 1 joins." },
    { q: "What if there is only one point?", a: "Nothing needs joining, so the cost is 0." },
    { q: "Can the total overflow an int?", a: "One join can cost up to 4·10⁶, and 999 of those would overflow, but a minimum spanning tree is never that long. Visiting the points strip by strip gives a route of length at most about 2L√n ≈ 1.3·10⁸ for side L = 2·10⁶ and n = 1000, and the tree costs no more than that route. LeetCode's return type is int as well." }
  ],
  constraints: `<p>1 ≤ <code>points.length</code> ≤ 1000 · −10⁶ ≤ x, y ≤ 10⁶ · all points are distinct</p>`,
  target: `<p>n ≤ 1000 points and every pair is an edge, so E ≈ 5·10⁵. Kruskal sorts all edges: O(E log E) ≈ 10⁷ steps, plus 5·10⁵ edge objects in memory. Prim with a plain array is O(n²) = 10⁶ steps and needs no edge list at all, because the distance between two points can be computed on demand. On a complete graph, O(n²) Prim is the best choice.</p>`,
  handExample: {
    input: "points = [[0, 0], [3, 0], [3, 3], [9, 3]]",
    answer: "12",
    accept: ["12", "twelve"],
    explain: `<p>The cheapest joins are (0, 0)–(3, 0) for 3 and (3, 0)–(3, 3) for 3. (3, 3)–(9, 3) costs 6, the cheapest way to reach the far point. Total 3 + 3 + 6 = 12; the join (0, 0)–(3, 3), also cost 6, would close a cycle and is not needed.</p>`
  },
  six: {
    contract: "Smallest total Manhattan length of joins that connect all n points: the weight of a minimum spanning tree of the complete graph.",
    constraints: "n ≤ 1000, so about 5·10⁵ pairs: Prim in O(n²) with arrays, or Kruskal in O(n² log n).",
    example: "[[0, 0], [3, 0], [3, 3], [9, 3]] → 12 (3 + 3 + 6).",
    brute: "Try every set of n − 1 joins and keep the cheapest one that connects everything: exponential.",
    bottleneck: "Most join sets are never worth checking. The cut property says the cheapest join leaving the connected part is always safe, so the tree can be grown one cheapest join at a time.",
    invariant: "The joins chosen so far belong to some minimum spanning tree, and best[v] is the cheapest join from each outside point v to the tree. It breaks if a join can close a cycle, or if best[] is not updated after each addition."
  },
  hints: {
    h1: `<p>An optimal set of joins never contains a cycle, because removing one join of a cycle keeps everything connected and costs less. What kind of structure is left?</p>`,
    h2: `<p>Grow the structure from one point. Of all the joins between a point inside it and a point outside it, the cheapest one is always part of some optimal answer (the cut property). What do you need to remember about each outside point to find that cheapest join quickly?</p>`,
    idea: `<p>Prim's algorithm with arrays. Keep <code>best[v]</code>, the cheapest join from each outside point to the tree, starting with 0 for point 0. n times: pick the outside point with the smallest <code>best</code>, add its cost, mark it inside, and lower <code>best[v]</code> for every outside v using the distance to the new point. O(n²), no edge list.</p>`
  },
  steps: [
    { label: "Recognise a minimum spanning tree", html: `<p>An optimal answer has no cycle, so it is a tree with n − 1 joins: a minimum spanning tree of the complete graph whose edge weights are Manhattan distances.</p>` },
    { label: "Choose Prim with arrays for a complete graph", html: `<p>Kruskal would build and sort all n(n − 1)/2 ≈ 5·10⁵ edges. Prim only needs, for each outside point, the cheapest join to the tree so far, in <code>int[] best</code>, and computes distances on demand. Each step scans the array: O(n) per step, O(n²) in total, with no heap.</p>` },
    { label: "Add the closest outside point", html: `<p>Scan for the outside point u with the smallest <code>best[u]</code>, mark it <code>inTree</code> and add <code>best[u]</code> to the total. For point 0 that cost is 0, which starts the tree.</p>` },
    { label: "Update the cheapest joins", html: `<p>The tree now contains u, so every outside point v may have a cheaper join: <code>best[v] = Math.min(best[v], distance(u, v))</code>. After n steps every point is inside, and the total is the answer.</p>` }
  ],
  correctness: `<p><b>Cut property.</b> Split the points into two non-empty groups. A cheapest join between the groups belongs to some minimum spanning tree: take any minimum spanning tree T without it; adding the join closes a cycle, and that cycle crosses the split at least once more, through some join f. Swapping f for the cheaper (or equal) join gives a spanning tree that costs no more, so it is minimum too.</p>
<p><b>Invariant.</b> Before each step, the joins chosen so far lie in some minimum spanning tree, and <code>best[v]</code> is the cheapest join from each outside point v to a point inside the tree.</p>
<p><b>Initialisation.</b> Nothing is chosen, so the first part is trivial. <code>best[0] = 0</code> makes point 0 the first to enter; every other <code>best</code> is infinity and becomes a real distance in the first update.</p>
<p><b>Maintenance.</b> The point u with the smallest <code>best</code> is the far end of a cheapest join e between the tree and the rest. Take a minimum spanning tree T that contains the joins chosen so far. If T lacks e, adding e closes a cycle that crosses between the tree and the rest at least once more, through a join f that is not one of the chosen joins, because those all lie inside the tree. Swapping f for e keeps every chosen join and costs no more, so some minimum spanning tree contains the chosen joins and e. Once u is inside, the cheapest join from an outside v is either its old best or the join to u, which is exactly the update.</p>
<p><b>Termination.</b> After n steps all points are inside, n − 1 joins have been added (point 0 cost nothing), and they lie in a minimum spanning tree with n − 1 edges, so they are that tree and the total is its cost.</p>`,
  complexity: `<p><b>Time.</b> n steps; each scans <code>best</code> to choose u (O(n)) and updates every outside point with one distance computation (O(n)). Total O(n²): about 2·10⁶ simple operations for n = 1000. Kruskal on the same graph sorts 5·10⁵ edges with <code>List.sort</code>, O(E log E) ≈ 10⁷ comparisons, and keeps every edge in memory.</p>
<p><b>Space.</b> One <code>int[]</code> and one <code>boolean[]</code> of size n: O(n). Kruskal would need O(n²) for the edge list, about 5·10⁵ small arrays.</p>`,
  traceNote: `<p>Each row is one point joining the tree. In the best column, "-" marks a point already inside, and every other entry is that point's cheapest join to the tree. After point 0 joins, point 3 has best 5; after point 1 joins it stays 5, and only when point 2 joins does it drop to 4, which is the join that is finally used.</p>`,
  wrong: [
    {
      id: "w1", label: "Taking the n − 1 cheapest joins", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public int minCostConnectPoints(int[][] points) {\n        int n = points.length;\n        List<int[]> edges = new ArrayList<>();\n        for (int i = 0; i < n; i++)\n            for (int j = i + 1; j < n; j++)\n                edges.add(new int[]{Math.abs(points[i][0] - points[j][0]) + Math.abs(points[i][1] - points[j][1]), i, j});\n        edges.sort(Comparator.comparingInt(e -> e[0]));\n        int total = 0;\n        for (int k = 0; k < n - 1; k++) total += edges.get(k)[0];    // the n - 1 cheapest joins\n        return total;\n    }\n}\n",
      why: `<p>Kruskal without its cycle check. The three cheapest joins of the test are the triangle (0, 0), (1, 0), (0, 1), costing 1 + 1 + 2 = 4, and they leave (10, 10) unconnected. A join is useful only if its ends are in different groups; union-find answers that question in near-constant time.</p>`,
      test: { a: [[[0, 0], [1, 0], [0, 1], [10, 10]]], e: 21 }
    },
    {
      id: "w2", label: "Always extending from the newest point", defect: "greedy",
      code: "class Solution {\n    public int minCostConnectPoints(int[][] points) {\n        int n = points.length, total = 0, last = 0;\n        boolean[] used = new boolean[n];\n        used[0] = true;\n        for (int k = 1; k < n; k++) {\n            int next = -1, cost = Integer.MAX_VALUE;\n            for (int v = 0; v < n; v++) {\n                if (used[v]) continue;\n                int d = Math.abs(points[last][0] - points[v][0]) + Math.abs(points[last][1] - points[v][1]);\n                if (d < cost) { cost = d; next = v; }\n            }\n            used[next] = true;\n            total += cost;\n            last = next;                                   // the chain continues from the newest point\n        }\n        return total;\n    }\n}\n",
      why: `<p>A nearest-neighbour chain builds a path, not a tree: each new point can only be joined to the point added just before it. On a line with points 0, 1 and −2, the chain goes 0 → 1 → −2 for 1 + 3 = 4, while joining −2 to 0 costs 2, for a total of 3. Prim's choice is the cheapest join to <i>any</i> point in the tree, which is why <code>best[]</code> keeps a value for every point.</p>`,
      test: { a: [[[0, 0], [1, 0], [-2, 0]]], e: 3 },
      stress: true
    },
    {
      id: "w3", label: "A heap-based Prim that never checks whether a point is already in", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    public int minCostConnectPoints(int[][] points) {\n        int n = points.length, total = 0, joined = 0;\n        boolean[] inTree = new boolean[n];\n        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {cost, point}\n        pq.add(new int[]{0, 0});\n        while (joined < n) {\n            int[] top = pq.poll();\n            int u = top[1];\n            inTree[u] = true;                       // u may already be in the tree\n            total += top[0];\n            joined++;\n            for (int v = 0; v < n; v++)\n                if (!inTree[v]) pq.add(new int[]{Math.abs(points[u][0] - points[v][0]) + Math.abs(points[u][1] - points[v][1]), v});\n        }\n        return total;\n    }\n}\n",
      why: `<p>With a heap, the same point is pushed once for every tree point that offers a join to it, so old entries stay behind. Without <code>if (inTree[u]) continue;</code> after the poll, an old, cheap entry for a point that is already inside is counted as a new join. In the test, (0, 1) is joined twice, the loop counts four joins and stops before (10, 10) is reached, and the answer is 4 instead of 21.</p>`,
      test: { a: [[[0, 0], [1, 0], [0, 1], [10, 10]]], e: 21 }
    }
  ],
  variations: [
    `<p><b>Kruskal with union-find:</b> sort all edges and add each one whose ends have different roots. O(E log E); the better choice when the graph is sparse and given as an edge list, as in Road Reparation (CSES 1675).</p>`,
    `<p><b>Prim with a heap:</b> O(E log V), good for sparse graphs given as adjacency lists; on this complete graph it is slower than the array version, because E is about n².</p>`,
    `<p><b>Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree (LeetCode 1489):</b> rerun Kruskal without an edge (if the cost rises, the edge is critical) and with an edge forced in first (if the cost stays the same, it can belong to some minimum spanning tree).</p>`,
    `<p><b>Swim in Rising Water (LeetCode 778):</b> processing edges in increasing order with union-find until two cells meet is Kruskal stopped early; the route it finds lies on a minimum spanning tree.</p>`
  ],
  explain: `<p>"Joining two points costs their Manhattan distance, and the cheapest way to connect everything has no cycle, so it's a minimum spanning tree of the complete graph. With a thousand points that graph has about half a million edges. Kruskal would sort them all, but Prim with plain arrays doesn't need an edge list: I keep, for each point outside the tree, the cheapest join to the tree so far, starting the tree at point zero with cost zero. Each step I scan for the outside point with the smallest value, add that cost, mark it inside, and then lower every outside point's value using its distance to the new point. The cut property is why that's safe: the cheapest join across the boundary of the tree always belongs to some minimum spanning tree. It's n steps of O(n) each, so O(n squared), about a million operations, and O(n) space. An int is enough, because a minimum spanning tree in this square is at most about ten to the eight. I'd test one point, points on a line, and a case where the cheapest edges form a triangle."</p>`,
  followups: [
    { q: "When would you choose Kruskal instead?", a: "When the graph is sparse and arrives as an edge list, for example 10⁵ roads: sorting E edges is O(E log E) and union-find makes each check near-constant. On a complete graph, E ≈ n², so O(n²) Prim is faster and needs no edge list." },
    { q: "How would you also list the joins, not just the cost?", a: "Keep a parent[] array next to best[]: when best[v] drops because of the new point u, set parent[v] = u. When v enters the tree, (parent[v], v) is the join that was used." }
  ],
  insight: {
    trigger: "Connect everything as cheaply as possible, and connection may go through other points (cables, roads, pipes).",
    technique: "A minimum spanning tree: Prim with arrays in O(n²) on complete graphs, Kruskal with union-find on sparse edge lists.",
    invariant: "The joins chosen so far belong to some minimum spanning tree, and best[v] is v's cheapest join to the tree.",
    trap: "Taking the cheapest edges without a cycle check, chaining from the newest point, and a heap version that adds a point twice."
  },
  related: ["CSES1675", "P1489", "P0778", "P0721"]
};
