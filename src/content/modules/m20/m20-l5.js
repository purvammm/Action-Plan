// Lesson 20.5 · Minimum spanning trees. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m20-l5/. The trace inputs were checked with the graph/prim engine.
const LEFT = [["Ahmedabad", 30, 40], ["Gandhinagar", 30, 120], ["Rajkot", 30, 200]];
const RIGHT = [["Anand", 430, 40], ["Vadodara", 430, 105], ["Bharuch", 430, 170], ["Surat", 430, 235]];

export default {
  id: "m20-l5",
  minutes: 60,
  label: "Core",
  prereqs: ["m19-l3", "m20-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A spanning tree joins every station using as few links as possible: n − 1 links and no loop. A minimum spanning tree does it at the lowest total cost. Two greedy methods find one. Kruskal's algorithm takes the links from the cheapest up and skips any link whose two ends are already connected. Prim's algorithm grows one tree from a starting station and always adds the cheapest link that leaves the tree. Both are right for the same reason: if you split the stations into two groups in any way, the cheapest link between the groups is always safe to take.</p>`,
  analogy: {
    text: `<p>Rail Saathi is laying optical fibre between its Gujarat depots along existing tracks. Whatever the planner has laid so far, she can look at the gap between the depots that are already connected and those that are not, and the cheapest cable across that gap is one she will never regret: any plan that skips it must cross the gap with a dearer cable somewhere else.</p>`,
    limit: `<p>A real network also wants spare routes for when a cable is cut, while a minimum spanning tree has exactly one route between any two depots, so a single cut splits it in two.</p>`
  },
  how: `<p><b>Definitions.</b> The graph is undirected, connected and weighted. A <i>spanning tree</i> is a set of edges that connects all V vertices and contains no cycle; it always has exactly V − 1 edges. A <i>minimum spanning tree</i> (MST) has the smallest total weight among all spanning trees. Several MSTs can exist when weights tie, and they all have the same total; with all weights different the MST is unique.</p>
<p><b>The cut property.</b> A <i>cut</i> splits the vertices into two non-empty sides; an edge <i>crosses</i> the cut if its ends are on different sides. Claim: for every cut, a lightest crossing edge belongs to some MST. Exchange argument: take any MST T that does not contain that edge e = (u, v). Adding e to T creates exactly one cycle, and the cycle goes from u's side to v's side and back, so it crosses the cut at least once more, at some edge f of T. Since e is a lightest crossing edge, w(e) ≤ w(f), so T + e − f is a spanning tree that weighs no more than T: also an MST, and it contains e. Its mirror image, the <i>cycle property</i>, says that a strictly heaviest edge of any cycle belongs to no MST.</p>
<p><b>Kruskal's algorithm.</b> Sort the edges by weight. Go through them with union-find (lesson 19.1): if the ends of an edge already share a root, the edge would close a cycle, so skip it; otherwise take it and unite the two components. Every taken edge is safe: when it is taken, it is the lightest edge that crosses the cut between its first end's component and everything else, because a lighter crossing edge would already have joined that component to another. Stop after V − 1 edges; fewer at the end means the graph is not connected, and you have a minimum spanning forest.</p>
<p><b>Prim's algorithm.</b> Start with one vertex in the tree. Keep a <code>PriorityQueue</code> of edges from the tree to outside vertices, as entries <code>{weight, vertex}</code>. Poll the lightest; if its vertex is already in the tree, the entry is stale (lazy deletion again), so skip it; otherwise add the vertex, add the weight, and offer every edge from it to a vertex outside. Each step takes a lightest edge across the cut (tree, rest), so the cut property makes every step safe. Forgetting the in-tree check adds vertices twice and counts their edges twice (P1584#w3).</p>
<p><b>Prim is not Dijkstra.</b> The loops look the same, and the difference is the key: Prim orders entries by the weight of the last edge alone, Dijkstra by the whole distance from the source, <code>d + w</code>. So the trees differ. On the triangle s–a (2), s–b (2), a–b (1), Dijkstra's shortest-path tree from s is {s–a, s–b} with total 4, while the MST is a–b plus one of the 2-edges, total 3.</p>
<p><b>Sparse or dense.</b> Kruskal and heap-based Prim both cost O(E log E). When the graph is complete, as with "connect all these points" problems, E is about V²/2, and building and sorting every edge is the expensive part. Prim can then work with two arrays instead of a heap: <code>best[v]</code>, the cheapest edge from v to the tree, and an in-tree flag; each of the V steps scans the outside vertices for the smallest <code>best</code> and updates them from the new vertex, computing each weight on the fly, O(V²) time and O(V) memory.</p>
<p><b>Greedy rules that fail.</b> The V − 1 cheapest edges are not a tree in general: they can close a cycle and leave a vertex out (P1584#w1, and the worked example's six cheapest links leave Rajkot unconnected). Always extending from the most recently added point builds a chain, not a tree, and can pay far more (P1584#w2).</p>`,
  diagrams: [
    {
      id: "cut-property", title: "The cut property on the depot network",
      alt: "The seven depots are split into two sides. Left: Ahmedabad, Gandhinagar and Rajkot. Right: Anand, Vadodara, Bharuch and Surat. Three links cross the cut: Ahmedabad to Anand costing 7, Ahmedabad to Vadodara costing 10, and Rajkot to Surat costing 30. The lightest crossing link, Ahmedabad to Anand at 7, is highlighted: by the cut property it belongs to a minimum spanning tree, and indeed both Kruskal and Prim take it. Links inside each side, such as Ahmedabad to Gandhinagar, do not cross the cut.",
      svg: `<svg viewBox="0 0 600 290" xmlns="http://www.w3.org/2000/svg">
<rect class="c-mute" x="14" y="24" width="160" height="230" rx="14"/><rect class="c-mute" x="414" y="24" width="160" height="260" rx="14"/>
${LEFT.map(([n, x, y]) => `<rect class="c-box" x="${x}" y="${y}" width="128" height="34" rx="6"/><text class="t" x="${x + 64}" y="${y + 22}" text-anchor="middle">${n}</text>`).join("")}
${RIGHT.map(([n, x, y]) => `<rect class="c-box" x="${x}" y="${y}" width="128" height="34" rx="6"/><text class="t" x="${x + 64}" y="${y + 22}" text-anchor="middle">${n}</text>`).join("")}
<path class="ar" d="M 158 57 L 428 57"/><text class="t t-b" x="290" y="50" text-anchor="middle">7: lightest, safe</text>
<path class="ln" d="M 158 64 L 428 120"/><text class="t-s" x="290" y="104" text-anchor="middle">10</text>
<path class="ln" d="M 158 222 L 428 250"/><text class="t-s" x="290" y="228" text-anchor="middle">30</text>
<path class="ln" d="M 94 74 L 94 120"/><text class="t-s" x="104" y="102">3</text>
<path class="ln" d="M 94 154 L 94 200"/><text class="t-s" x="104" y="182">24</text>
<text class="t-s" x="20" y="278">Only links from one side to the other cross the cut.</text>
</svg>`
    },
    {
      id: "exchange", title: "The exchange argument behind the cut property",
      alt: "A spanning tree T is drawn as a path through the two sides of a cut, crossing it once at an edge f. The lightest crossing edge e is not in T. Adding e to T closes a cycle, and that cycle must cross the cut a second time, at f. Because e is a lightest crossing edge, its weight is at most f's weight, so removing f and keeping e gives a spanning tree T plus e minus f whose weight is at most T's. So some minimum spanning tree contains e.",
      svg: `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg">
<path class="ln-dash" d="M 300 10 L 300 200"/>
<text class="t-s" x="150" y="24" text-anchor="middle">side S</text><text class="t-s" x="450" y="24" text-anchor="middle">the rest</text>
${[[90, 70, "u"], [190, 150, "p"], [410, 150, "q"], [510, 70, "v"]].map(([x, y, n]) => `<rect class="c-box" x="${x - 30}" y="${y - 17}" width="60" height="34" rx="17"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${n}</text>`).join("")}
<path class="ln" d="M 108 84 L 170 136"/><path class="ln" d="M 492 84 L 430 136"/>
<path class="ln" d="M 220 150 L 380 150"/><text class="t-s" x="300" y="172" text-anchor="middle">f (in T)</text>
<path class="ar" d="M 120 66 L 478 66"/><text class="t t-b" x="300" y="56" text-anchor="middle">e, lightest across: w(e) &lt;= w(f)</text>
<text class="t-s" x="20" y="222">Adding e to T closes the cycle u, v, q, p; dropping f keeps a spanning tree that is no heavier.</text>
</svg>`
    }
  ],
  example: {
    title: "Connecting seven depots with optical fibre",
    tabs: [
      { label: "DepotNetwork.java", file: "practice/examples/m20-l5/DepotNetwork.java",
        output: "Kruskal takes: Ahmedabad-Gandhinagar 3, Anand-Vadodara 4, Bharuch-Surat 6, Ahmedabad-Anand 7, Vadodara-Bharuch 8, Ahmedabad-Rajkot 21; total 49\nKruskal skips: Ahmedabad-Vadodara 10, Anand-Bharuch 11, Vadodara-Surat 15, Gandhinagar-Rajkot 24, Rajkot-Surat 30\nPrim from Ahmedabad adds: Gandhinagar 3, Anand 7, Vadodara 4, Bharuch 8, Surat 6, Rajkot 21; total 49\nthe 6 cheapest links cost 38, close a loop: true, leave 2 separate groups\nthe lightest link across each of the 63 cuts is in the tree: true\n" }
    ],
    note: `<p>Run it with <code>java --source 21 DepotNetwork.java</code>. Eleven possible fibre links join seven depots, with costs in ₹ lakh. Kruskal takes six links for ₹49 lakh and skips five, each of which would close a loop: Ahmedabad–Vadodara (10) comes after Ahmedabad–Anand and Anand–Vadodara have already joined those depots. Prim from Ahmedabad adds the same six links in a different order, because it grows one tree instead of merging many. The fourth line is the tempting wrong answer: the six cheapest links cost only 38 but contain the loop Ahmedabad–Anand–Vadodara–Ahmedabad and leave Rajkot on its own. The last line checks the cut property directly: for each of the 2⁶ − 1 = 63 ways to split the depots into two non-empty sides, the lightest crossing link is one of the tree's links.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Kruskal on five vertices with the edges <code>0–1 (4), 1–2 (3), 0–2 (5), 2–3 (2), 3–4 (7), 1–4 (6), 2–4 (8)</code>. What is the total weight of the minimum spanning tree?</p>`,
      answer: "15", accept: ["15", "fifteen"],
      explain: `<p>In weight order: 2–3 (2) taken, 1–2 (3) taken, 0–1 (4) taken, 0–2 (5) skipped because 0 and 2 are already connected, 1–4 (6) taken, and then 3–4 (7) and 2–4 (8) are skipped: 2 + 3 + 4 + 6 = 15. <code>KruskalPredict.java</code> prints <code>total 15, skipped [0-2, 3-4, 2-4]</code>.</p>` },
    { type: "fixbug", q: `<p>This Kruskal loop links the two vertices of the edge instead of their roots. On the triangle 0–1 (1), 0–2 (2), 1–2 (3), already sorted, it returns 6 instead of 3. Fix the line that merges.</p>`,
      code: "for (int[] e : edges) {\n    int a = find(parent, e[0]), b = find(parent, e[1]);\n    if (a == b) continue;\n    parent[e[0]] = e[1];\n    total += e[2];\n}",
      answer: "parent[a] = b;",
      accept: ["parent[a] = b;", "parent[a]=b;", "parent[b] = a;", "parent[b]=a;"],
      explain: `<p>Only a root may get a new parent. Writing <code>parent[0] = 2</code> for the second edge overwrites 0's earlier link to 1, so vertex 1 falls out of the group, and the third edge, which closes a cycle, looks like a join and is taken too. <code>UnionBug.java</code> prints <code>buggy total 6, fixed total 3</code>.</p>` },
    { type: "choose", q: `<p>Three stations: s–a costs 2, s–b costs 2 and a–b costs 1. Which links form a minimum spanning tree?</p>`,
      options: [
        { t: "a–b and one of the two 2-links, total 3", ok: true, why: "The lightest link, a–b, is safe by the cut property ({a} against the rest), and one more link joins s. Two MSTs exist, both of weight 3." },
        { t: "s–a and s–b, total 4", ok: false, why: "That is Dijkstra's shortest-path tree from s: it makes every distance from s as small as possible, which is a different goal from the smallest total." },
        { t: "All three links, total 5", ok: false, why: "Three links on three vertices close a cycle; a spanning tree has V − 1 = 2 links." },
        { t: "a–b alone, total 1", ok: false, why: "s is not connected, so it is not a spanning tree." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m20-l5/KruskalPredict.java", run: true, output: "total 15, skipped [0-2, 3-4, 2-4]\n" },
    { file: "practice/examples/m20-l5/UnionBug.java", run: true, output: "buggy total 6, fixed total 3\n" }
  ],
  mistakes: [
    { mistake: `<p>Taking the V − 1 cheapest edges.</p>`,
      fix: `<p>Cheap edges can close a cycle and leave a vertex out (P1584#w1; the worked example leaves Rajkot alone for ₹38 lakh). Skip every edge whose ends are already connected, and keep going until V − 1 edges are taken.</p>` },
    { mistake: `<p>Growing a chain: always joining the newest point to its nearest unjoined point.</p>`,
      fix: `<p>The nearest point to the newest one can be far from the tree as a whole (P1584#w2). Prim looks at the cheapest edge from <i>any</i> tree vertex, which is what the cut property needs.</p>` },
    { mistake: `<p>Prim with a heap but no "already in the tree" check.</p>`,
      fix: `<p>Stale entries for vertices that joined earlier are added again with their weights (P1584#w3). Skip an entry whose vertex is in the tree, exactly as Dijkstra skips stale entries.</p>` },
    { mistake: `<p>Merging vertices instead of roots in union-find, <code>parent[e[0]] = e[1]</code>.</p>`,
      fix: `<p>It can cut a vertex off its group and let a cycle edge through (<code>UnionBug.java</code>). Find both roots first and link one root to the other, by size or rank (lesson 19.1).</p>` },
    { mistake: `<p>Confusing the MST with the tree that Dijkstra builds.</p>`,
      fix: `<p>Dijkstra's tree minimises each distance from one source; the MST minimises the sum of all its edges and has no source. On the triangle with costs 2, 2 and 1 they differ (total 4 against 3).</p>` }
  ],
  production: `<p>Minimum spanning trees are the first approximation of any "connect everything as cheaply as possible" design: fibre or power cables along existing routes, pipelines, or the links of a small private network. Real designs then add redundancy, because a tree has exactly one route between any two points. In data analysis, single-linkage hierarchical clustering merges clusters in exactly Kruskal's order, and cutting the k − 1 heaviest tree edges leaves k clusters with the largest possible gap between them. Felzenszwalb and Huttenlocher's graph-based image segmentation (2004) processes pixel edges in increasing weight with union-find, a Kruskal variant with an adaptive merge rule. For the travelling salesman problem with distances that obey the triangle inequality, walking around an MST and skipping repeated cities gives a tour at most twice the optimum. Ethernet's Spanning Tree Protocol is a useful contrast: it also removes loops to leave a tree, but it keeps the least-cost paths to one root bridge, which makes it a shortest-path tree, not a minimum spanning tree. Rail Saathi's depot fibre plan in the worked example is the textbook case.</p>`,
  deeper: `<p><b>Critical and pseudo-critical edges</b> (1489). An edge is <i>critical</i> if leaving it out makes every spanning tree heavier (or disconnects the graph): rerun Kruskal without it and compare the weight. It is <i>pseudo-critical</i> if it is not critical but some MST contains it: rerun Kruskal with it forced in first and check that the weight is still the minimum. With E ≤ 200 the 2E reruns cost O(E² α(V)), which is easily fast enough.</p>
<p><b>Borůvka's algorithm.</b> In each round, every component picks its cheapest outgoing edge, and all of them are added at once (with a fixed tie-break, this never closes a cycle). The number of components at least halves each round, so there are O(log V) rounds of O(E): O(E log V), and the rounds parallelise well, which is why the method appears in distributed and GPU MST code.</p>
<p><b>The minimax path.</b> For any two vertices, the path between them in an MST has the smallest possible largest edge among all paths (lesson 19.3's sorted union-find finds the same value). Swim in Rising Water (778) and Path With Minimum Effort (1631) are minimax questions in disguise.</p>
<p><b>Points in the plane.</b> For Manhattan or Euclidean distances, an MST can be found without all V² edges: for Manhattan distance, each point only needs edges to its nearest neighbour in each of eight angular regions, which a sweep finds in O(V log V), leaving O(V) candidate edges for Kruskal. For V up to a few thousand, the O(V²) array version of Prim is simpler and fast enough.</p>
<p><b>Directed graphs.</b> The cut property needs undirected edges. The directed version, a minimum-cost tree of edges pointing away from a root (an arborescence), needs the Chu–Liu/Edmonds algorithm, which contracts cycles; Kruskal and Prim give wrong answers there.</p>`,
  interview: {
    answer: `<p>"Connecting everything at minimum total cost, where connections can go through other points, is a minimum spanning tree. I'd use Kruskal: sort the edges by weight and go through them with union-find, taking an edge only when its ends are in different components, until I have n minus one edges. The invariant is that the edges taken so far are part of some MST, and that follows from the cut property: the lightest edge across any split of the vertices is always safe, by an exchange argument, because any tree without it has to cross the split with an edge that's at least as heavy, and swapping them doesn't make the tree heavier. Sorting dominates, so it's O(E log E), with near-constant union-find operations. Prim is the alternative: grow one tree with a heap of edges leaving it and skip entries whose vertex is already in; it's the same O(E log E) with a heap. If the graph is complete, like all pairs of points, I wouldn't build the n squared edges at all: Prim with plain arrays is O(n²) time and O(n) memory."</p>`,
    followups: [
      { q: "How do you know the answer is unique, or count how many MSTs there are?", a: "With all weights distinct, the MST is unique, because every cut has a single lightest edge. With ties, several MSTs can exist; checking uniqueness means asking, for each skipped edge, whether it ties with the heaviest edge on the tree path between its ends." },
      { q: "What changes if some connections already exist for free?", a: "Union their ends before starting Kruskal (they cost 0), then run the loop on the remaining edges; the cut property still applies to the contracted graph. In Prim, give those edges weight 0." }
    ]
  },
  recall: {
    line: "Undirected, connect everything at minimum total weight: Kruskal (sort edges, take one iff its ends are in different union-find sets, stop at V − 1) or Prim (heap of edges leaving the tree, skip vertices already in); cut property; O(E log E); O(V²) array Prim on complete graphs.",
    cards: [
      { front: "Which cue points to a minimum spanning tree, not a shortest path?", back: "\"Connect all of them as cheaply as possible\" (cables, roads, pipes), with connections allowed through other points, and no single source. A shortest path asks about routes from one place to others." },
      { front: "State the cut property and its proof idea.", back: "For any split of the vertices into two sides, a lightest edge crossing it is in some MST. Exchange: add it to an MST without it; the cycle crosses the split again at an edge at least as heavy; swap them." },
      { front: "Cost of Kruskal, and of Prim with a heap?", back: "Kruskal: O(E log E) to sort, plus E near-constant union-find operations. Prim with a binary heap and lazy deletion: each edge offered at most twice, O(E log E). Dense complete graphs: array Prim, O(V²)." },
      { front: "Two Java traps in Kruskal?", back: "Linking vertices instead of roots (parent[e[0]] = e[1]) breaks the sets; sorting with (a, b) -> a[2] - b[2] can overflow for large or negative weights. Use roots and Comparator.comparingInt; keep the total in a long." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Minimum spanning tree, Kruskal's algorithm with a disjoint set union", url: "https://cp-algorithms.com/graph/mst_kruskal_with_dsu.html" },
    { title: "CP-Algorithms: Minimum spanning tree, Prim's algorithm", url: "https://cp-algorithms.com/graph/mst_prim.html" },
    { title: "USACO Guide: Minimum Spanning Trees", url: "https://usaco.guide/gold/mst" }
  ],
  quick: [
    { type: "single", q: "Kruskal reaches the edge 3–8 of weight 12, and find(3) == find(8). What does it do, and why?",
      options: [
        { t: "Skips it: 3 and 8 are already connected by lighter edges, so it would close a cycle", ok: true, why: "Every edge on that cycle weighs at most 12, so by the cycle property the tree loses nothing by skipping it." },
        { t: "Takes it, because it is the lightest edge left", ok: false, why: "Being lightest is not enough: an edge between two vertices of one component would make a cycle." },
        { t: "Takes it and removes the heaviest edge of the cycle", ok: false, why: "That is the reverse-delete idea; Kruskal never removes edges, it only skips them." },
        { t: "Stops, because the tree is finished", ok: false, why: "The tree is finished when V − 1 edges are taken, not when a cycle edge appears." }
      ] },
    { type: "short", q: "A connected graph has 1 000 vertices and 4 500 edges. How many edges does every one of its spanning trees have? (a number)",
      answers: ["999"], why: "A tree on V vertices has V − 1 edges, whatever the graph's edge count." },
    { type: "single", q: "Which statement about Prim's algorithm and Dijkstra's algorithm is true?",
      options: [
        { t: "Prim orders the heap by the weight of the last edge, Dijkstra by the total distance from the source", ok: true, why: "That single change of key turns a shortest-path tree into a minimum spanning tree." },
        { t: "They always build the same tree when started from the same vertex", ok: false, why: "On the triangle with costs 2, 2 and 1, Dijkstra's tree weighs 4 and the MST weighs 3." },
        { t: "Prim needs non-negative weights, like Dijkstra", ok: false, why: "MST algorithms only compare edge weights; negative weights are fine." },
        { t: "Prim works on directed graphs, Dijkstra only on undirected ones", ok: false, why: "It is the other way round: Dijkstra handles directed graphs, and the cut property behind Prim needs undirected edges." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Connect all the points / cities / computers at minimum total cost\", where connections may pass through other points",
      "\"Minimum cost to make the graph connected\", \"cheapest network\", \"road repair so that all cities are linked\"",
      "\"Remove the most expensive links while keeping everything connected\", or a maximum spanning tree",
      "Split points into k groups so that the closest pair of different groups is as far apart as possible",
      "The smallest possible largest edge on a route between two points (a minimax path lies in the MST)"
    ],
    not: [
      "Not for the cheapest route between two given places: that is a shortest path (lessons 20.3 and 20.4)",
      "Not when costs do not matter, only connectivity: union-find or BFS counts components (module 19)",
      "Not for directed edges: a minimum arborescence needs the Chu–Liu/Edmonds algorithm"
    ]
  },
  idea: "Build the tree greedily from safe edges, the lightest edge across some cut: Kruskal takes edges in weight order and skips those whose ends are already connected; Prim adds the lightest edge leaving its tree.",
  invariant: "// the edges chosen so far are a subset of some minimum spanning tree;\n// Kruskal: union-find holds the components they form; Prim: inTree is connected by them",
  correctness: `<p><b>Cut property</b> (exchange argument). Let e = (u, v) be a lightest edge crossing a cut (S, V − S), and let T be an MST. If e is in T, done. Otherwise T + e contains exactly one cycle, which runs from u to v inside T and back along e; since u and v are on different sides, the path inside T crosses the cut at some edge f. Then w(e) ≤ w(f), and T + e − f is connected (any route that used f can go round the cycle instead) with V − 1 edges, so it is a spanning tree with weight w(T) + w(e) − w(f) ≤ w(T): an MST that contains e. The same swap extends any set A of edges contained in an MST, as long as no edge of A crosses the cut and f is chosen outside A.</p>
<p><b>Kruskal</b> (loop invariant: the taken edges are contained in some MST). <i>Initialisation:</i> the empty set is. <i>Maintenance:</i> when Kruskal takes e = (u, v), let C be u's component. Every edge lighter than e was processed already; none of them crosses the cut (C, V − C), because such an edge would have joined C to another component. So e is a lightest edge crossing that cut, no taken edge crosses it, and the cut property keeps the invariant. Skipped edges close cycles with taken edges, so they never belong to the forest. <i>Termination:</i> after all edges, the taken edges connect each connected part of the graph, so for a connected graph they are V − 1 edges contained in an MST: they are an MST.</p>
<p><b>Prim</b> (invariant: the tree edges so far are contained in some MST, and the heap holds every edge from the tree to an outside vertex). Each added edge is the lightest one leaving the tree, so it is a lightest edge crossing the cut (tree, rest), and no tree edge crosses that cut: the cut property applies. After V − 1 additions the tree spans the graph.</p>`,
  cost: `<p><b>Kruskal:</b> sorting E edges with <code>Arrays.sort</code> on <code>int[][]</code> (TimSort for object arrays) is O(E log E); each edge then costs two <code>find</code>s and at most one union, near-constant amortised with union by size and path compression (lesson 19.1), so the loop is O(E α(V)). Total O(E log E) time, O(V + E) memory. <b>Prim with a heap:</b> every edge is offered at most twice (once from each end, while the other end is outside), so the heap receives at most 2E entries, each <code>offer</code> or <code>poll</code> O(log E): O(E log E). <b>Array Prim:</b> V steps, each scanning V vertices for the smallest <code>best</code> and updating V entries: O(V²) time and O(V) memory, with no edge list. For 1 000 points the complete graph has 499 500 edges: Kruskal or heap Prim sorts or heaps half a million entries (about 10⁷ comparisons), while array Prim does about 2 · 10⁶ simple steps. <b>The total</b> needs a <code>long</code> whenever V × the largest weight can exceed 2³¹ − 1.</p>`,
  template: {
    file: "practice/templates/m20-l5.java",
    varies: `<p>What varies between problems: where the <b>edges</b> come from (an edge list, an adjacency list, or weights computed on the fly for every pair of points); whether some edges are <b>forced</b> in first or <b>excluded</b> (critical-edge checks, links that already exist); what to <b>return</b> (the total, the chosen edges, the largest tree edge, −1 when the graph is not connected); and for clustering, <b>when to stop</b>: at k components instead of one.</p>`
  },
  trace: {
    widget: "graph", engine: "prim",
    input: { n: 5, edges: [[0, 1, 4], [0, 2, 1], [1, 2, 2], [1, 3, 5], [2, 3, 8], [3, 4, 3], [2, 4, 9]], source: 0 },
    intro: `<p>Five yards and seven possible links, with costs in ₹ lakh. Prim starts from yard 0. Before each step, predict which entry <code>pq.poll()</code> returns (the lightest weight; ties go to the smaller vertex), whether its yard is already in the tree, and which entries the new yard offers. Some entries come out after their yard has joined by a lighter link: those are skipped, as in Dijkstra's lazy deletion. Each yard that joins does so by the lightest link leaving the tree, which is the cut property at work.</p>`,
    second: { input: { n: 6, edges: [[0, 1, 7], [0, 2, 3], [1, 2, 1], [1, 3, 6], [2, 3, 4], [3, 4, 2], [4, 5, 5], [3, 5, 8], [2, 4, 9]], source: 0 },
      columns: ["u", "w", "total"],
      intro: `<p>Now trace Prim by hand on six yards, without the visualiser: one row for each polled entry, and one more when a yard joins the tree, with the yard u, the weight w of the entry and the running total. Mark the entries that are skipped because their yard is already in the tree. Check: the tree weighs 15, and four entries are skipped at the end.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put Kruskal's loop in order and indent it",
    lines: [
      { code: "Arrays.sort(edges, Comparator.comparingInt(e -> e[2]));", indent: 0 },
      { code: "long total = 0;", indent: 0 },
      { code: "int taken = 0;", indent: 0 },
      { code: "for (int[] e : edges) {", indent: 0 },
      { code: "int a = find(parent, e[0]), b = find(parent, e[1]);", indent: 1 },
      { code: "if (a == b) continue;", indent: 1 },
      { code: "parent[a] = b;", indent: 1 },
      { code: "total += e[2];", indent: 1 },
      { code: "taken++;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return taken == n - 1 ? total : -1;", indent: 0 }
    ],
    distractors: [
      { code: "parent[e[0]] = e[1];", indent: 1, defect: "invariant", why: "Only roots may be relinked; this can detach a vertex from its group and let a cycle edge through (UnionBug.java returns 6 instead of 3)." },
      { code: "if (a == b) break;", indent: 1, defect: "invariant", why: "The first edge inside a component ends the loop, although heavier edges between other components may still be needed." },
      { code: "Arrays.sort(edges, (x, y) -> x[2] - y[2]);", indent: 0, defect: "overflow", why: "With weights near ±2 · 10⁹ the subtraction overflows and the sort order breaks; Comparator.comparingInt never subtracts." }
    ]
  },
  ladder: {
    warmup: ["CSES1675"],
    core: ["P1584"],
    stretch: ["P1489"],
    disguised: ["P0778"],
    deeper: [
      { title: "CSES 1676 Road Construction (components and the largest one as roads arrive)", url: "https://cses.fi/problemset/task/1676" },
      { title: "Codeforces 1095F Make It Connected (an MST over special offers and a cheap implicit edge rule)", url: "https://codeforces.com/problemset/problem/1095/F" },
      { title: "AtCoder ABC 065 D Built? (an MST on points without all V² edges)", url: "https://atcoder.jp/contests/abc065/tasks/arc076_b" }
    ]
  },
  bugs: [{ ref: "P1584#w1" }, { ref: "P1584#w2" }, { ref: "P1584#w3" }],
  whatIf: [
    { q: "What if the edges are directed?", a: "The cut property fails, and Kruskal or Prim can return a set that does not reach every vertex from the root. A minimum arborescence needs the Chu–Liu/Edmonds algorithm, O(V · E) in its simple form." },
    { q: "What if some links already exist and cost nothing?", a: "Union their ends first, then run Kruskal on the rest; equivalently give them weight 0. The answer is the cost of the extra links only." },
    { q: "What if you want the most expensive spanning tree, for example to keep the strongest links?", a: "Sort in decreasing order (or negate the weights): the cut property works the same way with \"heaviest\" in place of \"lightest\"." },
    { q: "What if you must split the points into exactly k groups with the largest possible gap between groups?", a: "Run Kruskal and stop when k components remain; the next edge Kruskal would take is the gap. This is single-linkage clustering." }
  ],
  contrast: {
    pattern: "dijkstra",
    text: `<p><b>MST or shortest paths?</b> Both pick edges greedily with a heap, and Prim's loop is Dijkstra's loop with a different key, which is why they are confused. Read what is minimised. "Connect every city as cheaply as possible", with no starting city, asks for the smallest <i>total</i> of the chosen edges: an MST. "The cheapest route from the depot to each city" asks for the smallest <i>sum along each route</i> from one source: Dijkstra's shortest-path tree. On the triangle with costs 2, 2 and 1 the two answers differ, 3 against 4, and so do the trees.</p>`
  }
};
