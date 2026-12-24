export default {
  id: "P0684",
  source: "LeetCode 684",
  site: "leetcode",
  num: 684,
  title: "Redundant Connection",
  url: "https://leetcode.com/problems/redundant-connection/",
  difficulty: "Medium",
  tier: 2,
  minutes: 15,
  patterns: ["union-find"],
  module: "m19",
  seenInGuide: true,

  contract: `<p>A graph started as a tree on the vertices 1 to n, and then one extra edge between two different vertices was added, so it now has n undirected edges and exactly one cycle. The edges arrive as a list of pairs <code>[a, b]</code> with a &lt; b. Return an edge whose removal leaves a tree on all n vertices. If several edges qualify, return the one that appears <b>last</b> in the list.</p>`,
  clarify: [
    { q: "Which edges can be removed?", a: "Exactly the edges of the one cycle. Removing any of them leaves n − 1 edges that still connect everything, which is a tree; removing any other edge cuts the graph in two." },
    { q: "What if several edges qualify?", a: "Return the one that comes last in the input. With that rule the answer is unique." },
    { q: "Is the graph connected, and can an edge repeat?", a: "It is connected, no edge repeats, and no edge joins a vertex to itself. The vertices are numbered 1 to n, so arrays of size n + 1 avoid off-by-one shifts." },
    { q: "How large can it be?", a: "3 ≤ n ≤ 1000 edges." }
  ],
  constraints: `<p>n == <code>edges.length</code> · 3 ≤ n ≤ 1000 · <code>edges[i] = [a, b]</code> with 1 ≤ a &lt; b ≤ n · no repeated edges · the graph is connected</p>`,
  target: `<p>n ≤ 1000, so even O(n²), one search for each candidate edge, passes. One pass with union-find costs O(n·α(n)), and it has a second advantage: the edge it finds is automatically the one the contract asks for, the last cycle edge in the input.</p>`,
  handExample: {
    input: "edges = [[1, 2], [2, 3], [2, 4], [3, 4], [4, 5]]",
    answer: "[3, 4]",
    accept: ["[3, 4]", "3, 4", "3 4"],
    explain: `<p>The cycle is 2 – 3 – 4 – 2, made of [2, 3], [2, 4] and [3, 4]. Removing any of the three leaves a tree, and of those [3, 4] comes last. The edges [1, 2] and [4, 5] are not on the cycle: removing one would cut off vertex 1 or vertex 5.</p>`
  },
  six: {
    contract: "Return the edge to remove so that a tree remains: among the edges of the single cycle, the one that comes last in the input.",
    constraints: "n ≤ 1000: anything up to O(n²) passes; union-find in one pass is O(n·α(n)).",
    example: "[[1, 2], [1, 3], [2, 3]] → [2, 3]: all three are on the cycle, and [2, 3] is listed last.",
    brute: "From the last edge backwards, remove it and check with a search whether the other edges still connect all n vertices: O(n²).",
    bottleneck: "Each check repeats a whole search. Adding the edges in order with union-find answers \"are these two already connected?\" in nearly O(1), and the first edge that joins two connected vertices is the answer.",
    invariant: "Before an edge is read, the earlier edges form a forest, and two vertices share a root exactly when those edges connect them. It breaks if \"both endpoints seen before\" is taken to mean \"connected\", or if a union links the vertices instead of their roots."
  },
  hints: {
    h1: `<p>Add the edges one at a time to a graph that starts with no edges. At which moment does the cycle appear, and what is special about the edge that creates it?</p>`,
    h2: `<p>An edge closes a cycle exactly when its two ends are already connected by the edges added before it. How can you answer "already connected?" quickly after every addition? And why is the edge you find that way the one that comes last among the cycle's edges?</p>`,
    idea: `<p>Union-find over the vertices 1 to n. For each edge in input order: if <code>find(a) == find(b)</code>, return the edge; otherwise union the two roots, by size. The cycle cannot close before all its other edges have been added, so the first edge found is the cycle edge that comes last in the input.</p>`
  },
  steps: [
    { label: "One set per vertex", html: `<p><code>parent[v] = v</code> and <code>size[v] = 1</code> for v = 1 to n. Arrays of length n + 1 let the vertex numbers be used as indices directly.</p>` },
    { label: "Add the edges in input order", html: `<p>For each edge [a, b], find both roots. The order matters: it is what makes the first edge found the last cycle edge.</p>` },
    { label: "Same root: this edge closes the cycle", html: `<p>If a and b already share a root, the earlier edges connect them, so this edge completes a cycle. Return it at once.</p>` },
    { label: "Different roots: union by size", html: `<p>Otherwise hang the smaller tree's root under the larger tree's root and add the sizes. Always link roots, never the vertices themselves.</p>` }
  ],
  correctness: `<p><b>The removable edges are the cycle's edges.</b> The graph is connected with n vertices and n edges, one more than a tree, so it contains exactly one cycle C. Removing an edge of C leaves n − 1 edges that still connect everything, because the rest of C joins its two ends: that is a tree. An edge that is not on C lies on no cycle at all, so removing it disconnects the graph.</p>
<p><b>The method returns the last edge of C in the input.</b> Invariant: when an edge is read, the earlier edges form a forest, and the union-find roots record exactly which vertices they connect. Every edge read before the last edge of C finds its ends unconnected, since otherwise the earlier edges together with it would already contain a cycle, and C is the only one, which is not complete yet; so it is unioned, and the forest grows without a cycle. When the last edge of C arrives, say [a, b], the other edges of C are all present and form a path from a to b, so <code>find(a) == find(b)</code> and the method returns it. By the first part, that is exactly the removable edge that appears last.</p>`,
  complexity: `<p><b>Time:</b> n edges, each with two finds and at most one union. With union by size and path compression each operation is O(α(n)) amortised, so the whole method is O(n·α(n)), about a thousand steps. The method may even stop before reading every edge.</p>
<p><b>Space:</b> two <code>int</code> arrays of length n + 1. The brute force for comparison runs up to n searches of O(n) each, O(n²) = 10⁶ steps, which also passes at this size.</p>`,
  traceNote: `<p>One row per edge, showing the two roots before any union. The first three edges join different roots and are unioned. When [1, 4] arrives, vertex 1 and vertex 4 already share root 1, because the earlier edges connect them, so [1, 4] closes the cycle 1 – 2 – 3 – 4 – 1. The method returns without reading [1, 5].</p>`,
  wrong: [
    {
      id: "w1", label: "Returning the first removable edge", defect: "contract",
      code: "class Solution {\n    public int[] findRedundantConnection(int[][] edges) {\n        int n = edges.length;\n        for (int skip = 0; skip < n; skip++) {                 // from the front: the first one that works\n            int[] parent = new int[n + 1];\n            for (int v = 1; v <= n; v++) parent[v] = v;\n            int unions = 0;\n            for (int i = 0; i < n; i++) {\n                if (i == skip) continue;\n                int ra = find(parent, edges[i][0]), rb = find(parent, edges[i][1]);\n                if (ra != rb) { parent[ra] = rb; unions++; }\n            }\n            if (unions == n - 1) return edges[skip];         // the other edges connect every vertex\n        }\n        return new int[0];\n    }\n\n    private int find(int[] parent, int x) {\n        while (parent[x] != x) x = parent[x];\n        return x;\n    }\n}\n",
      why: `<p>The test "the other edges still form a tree" is right, but the search runs from the front, so it returns the first cycle edge instead of the last. In the triangle [[1, 2], [1, 3], [2, 3]] every edge is removable; this version returns [1, 2], while the contract asks for [2, 3]. Scanning from the back would fix it, but adding the edges in order with one union-find finds the last cycle edge directly.</p>`,
      test: { a: [[[1, 2], [1, 3], [2, 3]]], e: [2, 3] }
    },
    {
      id: "w2", label: "Treating \"both ends seen before\" as \"connected\"", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] findRedundantConnection(int[][] edges) {\n        Set<Integer> seen = new HashSet<>();\n        for (int[] e : edges) {\n            if (seen.contains(e[0]) && seen.contains(e[1])) return e;   // seen is not the same as connected\n            seen.add(e[0]);\n            seen.add(e[1]);\n        }\n        return new int[0];\n    }\n}\n",
      why: `<p>An edge closes a cycle only when its ends are already <i>connected</i>, not merely touched by some earlier edges. In [[1, 2], [3, 4], [2, 3], [1, 4]], when [2, 3] arrives, vertices 2 and 3 have both been seen, but in two separate pieces, {1, 2} and {3, 4}; [2, 3] joins them. The cycle only closes with [1, 4]. Tracking pieces needs union-find, or a search.</p>`,
      test: { a: [[[1, 2], [3, 4], [2, 3], [1, 4]]], e: [1, 4] }, stress: true
    },
    {
      id: "w3", label: "Linking the vertices instead of their roots", defect: "invariant",
      find: "            parent[rb] = ra;                              // union by size: the smaller tree goes under",
      replace: "            parent[e[0]] = e[1];                          // links the vertices, not their roots",
      why: `<p>Setting the parent of a vertex that is not a root overwrites its old link and cuts it off from its tree. In the triangle [[1, 2], [1, 3], [2, 3]], the first edge sets 1 → 2; the second sets 1 → 3, which detaches vertex 2; so when [2, 3] arrives, 2 and 3 have different roots, the cycle is never detected, and the method returns an empty array. A union must link one <i>root</i> under the other.</p>`,
      test: { a: [[[1, 2], [1, 3], [2, 3]]], e: [2, 3] }
    }
  ],
  variations: [
    `<p><b>Redundant Connection II (LeetCode 685, Hard):</b> the edges are directed and the result must be a rooted tree. Besides a cycle, one vertex can have two parents, so there are two cases to check, each with union-find.</p>`,
    `<p><b>Checking whether a graph is a tree:</b> it must have exactly n − 1 edges, and no union may find two equal roots. LeetCode's version of this question (Graph Valid Tree) is premium-only, but the check is the same loop as here.</p>`,
    `<p><b>Kruskal's minimum spanning tree (M20):</b> process the edges by increasing weight and skip exactly the edges this method would return, those whose ends are already connected.</p>`,
    `<p><b>Number of Operations to Make Network Connected (LeetCode 1319):</b> every edge whose ends are already connected is a spare cable; count the spares and the components.</p>`
  ],
  explain: `<p>"The graph is a tree plus one edge, so it has exactly one cycle, and the removable edges are exactly the cycle's edges; the contract wants the one that comes last in the input. If I add the edges one at a time, the cycle appears at the moment an edge joins two vertices that the earlier edges already connect, and that can only happen when the last of the cycle's edges arrives, because before that the cycle isn't complete. So I keep a union-find over the vertices: for each edge in order I find both roots; if they're the same, I return the edge; otherwise I union the roots, smaller tree under the larger, with path compression in find. The invariant is that the edges read so far form a forest and the roots record exactly which vertices they connect. That's O(n times alpha of n), basically linear, with O(n) space. I'd test a triangle in different orders, a cycle through every vertex, a short cycle followed by tree edges, and a case where both ends have been seen but aren't connected yet."</p>`,
  followups: [
    { q: "How would you return every edge of the cycle?", a: "After finding the closing edge [a, b], build adjacency lists from the edges read before it, which form a forest, and find the path from a to b with a BFS that records parents; that path plus [a, b] is the cycle." },
    { q: "What if several extra edges had been added?", a: "Then every edge whose ends are already connected when it is read is redundant, and one union-find pass finds them all: they are exactly the edges that a spanning forest built in input order leaves out." }
  ],
  insight: {
    trigger: "A tree plus extra edges: find the edge that closes a cycle, or decide edge by edge whether it joins parts that are already connected.",
    technique: "Union-find over the vertices, adding edges in input order; the first edge whose ends share a root closes the cycle.",
    invariant: "Before each edge, the earlier edges form a forest, and the roots record exactly which vertices they connect.",
    trap: "Returning the first cycle edge instead of the last, treating \"both ends seen\" as \"connected\", and linking vertices instead of roots."
  },
  related: ["P0547", "P1319", "P0990", "P0785"]
};
