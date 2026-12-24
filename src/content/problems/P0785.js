export default {
  id: "P0785",
  source: "LeetCode 785",
  site: "leetcode",
  num: 785,
  title: "Is Graph Bipartite?",
  url: "https://leetcode.com/problems/is-graph-bipartite/",
  difficulty: "Medium",
  tier: 1,
  minutes: 15,
  patterns: ["graph-traversal"],
  module: "m18",
  seenInGuide: true,

  contract: `<p>You get an undirected graph as adjacency lists: <code>graph[u]</code> lists the neighbours of vertex u, for vertices 0 to n − 1. Return <code>true</code> if the vertices can be split into two groups so that every edge joins a vertex of one group to a vertex of the other (the graph is <b>bipartite</b>), and <code>false</code> otherwise. The graph may consist of several separate pieces.</p>`,
  clarify: [
    { q: "Is the graph connected?", a: "Not necessarily. Every piece must split into two groups, so the search has to start again from every vertex that is still uncoloured, not only from vertex 0." },
    { q: "Are the lists consistent?", a: "Yes: if v is in graph[u], then u is in graph[v]; no vertex lists itself, and no neighbour is listed twice." },
    { q: "May a group be empty?", a: "Yes. A single vertex, or a graph with no edges at all, is bipartite." },
    { q: "Does it matter which group the first vertex of a piece goes into?", a: "No. Once one vertex of a piece is placed, every other vertex of that piece is forced; swapping the two groups gives the other valid split, and different pieces do not affect each other." }
  ],
  constraints: `<p>1 ≤ n ≤ 100 · 0 ≤ <code>graph[u].length</code> &lt; n · 0 ≤ <code>graph[u][i]</code> ≤ n − 1 · <code>graph[u]</code> does not contain u, and its entries are distinct · v in <code>graph[u]</code> exactly when u in <code>graph[v]</code></p>`,
  target: `<p>n ≤ 100 and at most 4950 edges, so even O(V·E) would pass; one traversal, O(V + E), is the natural cost. Trying all 2ⁿ splits is hopeless at n = 100. The useful observation is that nothing is really chosen: once one vertex's group is fixed, the groups of its whole piece are forced, so one search per piece settles it.</p>`,
  handExample: {
    input: "graph = [[1, 2], [0, 3], [0, 3], [1, 2, 4], [3]]",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>Put 0 in group A. Its neighbours 1 and 2 must go to B; their common neighbour 3 must go to A; and 3's other neighbour, 4, goes to B. Checking every edge: 0–1, 0–2, 1–3, 2–3 and 3–4 all join A to B, so the split works.</p>`
  },
  six: {
    contract: "Can the vertices be split into two groups with every edge going across? The graph may have several pieces.",
    constraints: "n ≤ 100 and E ≤ 4950: one traversal, O(V + E); the 2ⁿ splits are out of reach.",
    example: "A triangle → false; a cycle of six → true; an isolated vertex plus a triangle → false.",
    brute: "Try all 2ⁿ assignments of the groups and check every edge: O(2ⁿ·E).",
    bottleneck: "Almost every assignment fails at once: once a vertex's group is fixed, each neighbour's group is forced. A search can follow the forcing instead of guessing.",
    invariant: "Every coloured vertex has the opposite colour to the vertex that reached it, and every edge from a polled vertex has been checked. It breaks if only vertex 0's piece is searched, or if an already coloured neighbour is not compared."
  },
  hints: {
    h1: `<p>Put vertex 0 in group A. Where must its neighbours go? And their neighbours? Is anything left to choose?</p>`,
    h2: `<p>The colouring spreads like a search: each newly reached vertex gets the opposite colour to the vertex it was reached from. At what moment does the spreading prove that no split exists? And what about the vertices that a search from 0 never reaches?</p>`,
    idea: `<p>Keep <code>colour[]</code> with 0 for uncoloured and ±1 for the groups. For every uncoloured vertex, give it colour 1 and run a BFS: an uncoloured neighbour gets <code>−colour[u]</code> and is queued; a neighbour with the same colour as u means an odd cycle, so return <code>false</code>. If every search finishes, return <code>true</code>.</p>`
  },
  steps: [
    { label: "Search every piece", html: `<p>Loop over all vertices and start a breadth-first search at each one that is still uncoloured. That loop is what handles a disconnected graph.</p>` },
    { label: "Fix the first colour", html: `<p><code>colour[start] = 1</code>. Either colour would do for a new piece, because nothing outside the piece constrains it.</p>` },
    { label: "Force the neighbours", html: `<p>For each neighbour v of the polled vertex u that is uncoloured, set <code>colour[v] = −colour[u]</code> and queue it. The colour, set at queueing time, is also the visited mark.</p>` },
    { label: "Check edges to coloured vertices", html: `<p>If a neighbour already has the same colour as u, the edge u–v lies inside one group, and no other choice could have avoided it: return <code>false</code>.</p>` },
    { label: "Every search finished: true", html: `<p>All vertices are coloured and every edge was checked, so colour 1 and colour −1 are the two groups.</p>` }
  ],
  correctness: `<p><b>If the method returns false, no split exists.</b> In the search tree of a piece with start s, colours alternate along tree edges, so a vertex has the colour of s exactly when its tree path from s has even length. The method returns false on an edge u–v with <code>colour[u] == colour[v]</code>, so the tree paths from s to u and to v have lengths of the same parity. Together with the edge u–v they make a closed walk of odd length (even + even + 1, or odd + odd + 1), and a closed walk of odd length contains a cycle of odd length. An odd cycle cannot be split: going round it the groups must alternate, which fails after an odd number of steps.</p>
<p><b>If it returns true, the colours are a valid split.</b> Every vertex is coloured, because each piece's search reaches all of it, and a colour never changes once set. Every edge u–v is examined when u is polled: either v is uncoloured and gets <code>−colour[u]</code>, or it is coloured and the check found it different. So every edge joins colour 1 to colour −1.</p>`,
  complexity: `<p><b>Time:</b> each vertex is coloured and queued once, in exactly one of the searches, and polling u reads <code>graph[u]</code> once, so each edge is read twice in total; the outer loop adds n checks. O(V + E): at most 100 + 9900 list entries here. <code>ArrayDeque</code> operations are O(1) amortised.</p>
<p><b>Space:</b> the <code>colour</code> array and the queue, O(V). The adjacency lists arrive ready-made, so nothing has to be built.</p>`,
  traceNote: `<p>One row per polled vertex; A and B are the two colours and a dot means not coloured yet. The search from 0 colours the square 0–1–2–3 and checks each of its edges from both ends. Vertices 4 and 5 form a separate piece, so they stay uncoloured until the outer loop starts a new search at 4.</p>`,
  wrong: [
    {
      id: "w1", label: "Searching only from vertex 0", defect: "edge-case",
      find: "for (int start = 0; start < n; start++) {",
      replace: "for (int start = 0; start < 1; start++) {",
      why: `<p>A search from vertex 0 colours only 0's own piece. If the odd cycle is in another piece, it is never looked at, and the method answers <code>true</code>: with vertex 0 alone and a triangle on 1, 2 and 3, the right answer is <code>false</code>. The loop over all start vertices is what handles a disconnected graph.</p>`,
      test: { a: [[[], [2, 3], [1, 3], [1, 2]]], e: false }, stress: true
    },
    {
      id: "w2", label: "Never comparing an already coloured neighbour", defect: "invariant",
      find: "                    } else if (colour[v] == colour[u]) {\n                        return false;                     // an edge inside one group: an odd cycle\n                    }",
      replace: "                    }",
      why: `<p>Colouring the neighbours is only half the invariant; the other half is that every edge joins two different colours, and that has to be checked for neighbours that were coloured earlier. Without the check the method colours every graph and returns <code>true</code>, even for a triangle.</p>`,
      test: { a: [[[1, 2], [0, 2], [0, 1]]], e: false }
    },
    {
      id: "w3", label: "A DFS that returns the first recursive call's result", defect: "recursion",
      code: "class Solution {\n    public boolean isBipartite(int[][] graph) {\n        int[] colour = new int[graph.length];\n        for (int start = 0; start < graph.length; start++)\n            if (colour[start] == 0 && !paint(graph, start, 1, colour)) return false;\n        return true;\n    }\n\n    private boolean paint(int[][] graph, int u, int c, int[] colour) {\n        colour[u] = c;\n        for (int v : graph[u]) {\n            if (colour[v] == c) return false;\n            if (colour[v] == 0) return paint(graph, v, -c, colour);   // stops after the first branch\n        }\n        return true;\n    }\n}\n",
      why: `<p><code>return paint(...)</code> hands back the result of the first uncoloured neighbour and abandons the rest of u's list. Those neighbours stay uncoloured, and the outer loop later starts a fresh piece at one of them with colour 1, whatever its neighbours already are. On the path 1 – 0 – 2 – 3 the search from 0 colours only 0 and 1; vertex 2 is restarted with the same colour as its neighbour 0, and a perfectly bipartite path is reported as <code>false</code>. Only a failure should return early: <code>if (colour[v] == 0 &amp;&amp; !paint(...)) return false;</code>.</p>`,
      test: { a: [[[1, 2], [0], [0, 3], [2]]], e: true }
    }
  ],
  variations: [
    `<p><b>Possible Bipartition (LeetCode 886):</b> the graph arrives as a list of "dislike" pairs. Build adjacency lists first, then colour in the same way.</p>`,
    `<p><b>Building Teams (CSES 1668):</b> print a valid split itself, for 10⁵ pupils read from standard input, where reading quickly and avoiding deep recursion matter.</p>`,
    `<p><b>Union-find (M19):</b> all neighbours of a vertex must share a group, so union them together; the graph is bipartite exactly when no vertex ends up in the same set as one of its neighbours.</p>`,
    `<p><b>A proof of "no":</b> keep each vertex's BFS parent; on the conflicting edge u–v, walk both vertices up the tree until the paths meet. The two paths and the edge form an odd cycle that anyone can check.</p>`
  ],
  explain: `<p>"I want to split the vertices into two groups with every edge going across, which is two-colouring. Nothing is really a choice: once I put one vertex in group A, all its neighbours are forced into B, their neighbours into A, and so on. So I keep a colour array, zero for uncoloured and plus or minus one for the groups, and for every vertex that is still uncoloured I give it colour one and run a BFS. An uncoloured neighbour gets the opposite colour and joins the queue; a neighbour that already has the same colour as the current vertex means an edge inside one group, which closes an odd cycle, so I return false. The outer loop matters because the graph can be in several pieces, and the odd cycle might not be in vertex zero's piece. If every search finishes, every edge has been checked across two colours, so I return true. It's O(V plus E) time and O(V) space. I'd test a single vertex, a triangle, an even cycle, and an isolated vertex followed by a triangle."</p>`,
  followups: [
    { q: "How would you prove to someone that a graph is not bipartite?", a: "Return an odd cycle. Keep each vertex's BFS parent; when an edge u–v has equal colours, walk u and v up through their parents until the two paths meet. The two tree paths plus the edge u–v form a cycle of odd length, which can be checked by hand." },
    { q: "Would a depth-first search work as well?", a: "Yes, with the same colour rule and the same check. With n ≤ 100 a recursive DFS is fine; on 10⁵ vertices, as in Building Teams, a path-shaped graph would make the recursion 10⁵ calls deep, so BFS or an explicit stack is safer." }
  ],
  insight: {
    trigger: "Split items into two groups so that conflicting pairs are apart: teams, sides, two colours.",
    technique: "Two-colour with BFS or DFS from every uncoloured vertex; a neighbour gets the opposite colour, and an edge with equal colours means an odd cycle.",
    invariant: "Every coloured vertex has the opposite colour to the vertex that reached it, and every edge is checked when one of its ends is polled.",
    trap: "Searching only from vertex 0, skipping the check for neighbours that are already coloured, and returning the result of the first recursive call."
  },
  related: ["P0886", "CSES1668", "P1971", "P0684"]
};
