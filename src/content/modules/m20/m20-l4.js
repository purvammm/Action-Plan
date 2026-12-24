// Lesson 20.4 · Other shortest-path tools. Outputs were recorded with Java 21.0.13 from the files
// in practice/examples/m20-l4/. The trace inputs were checked with the graph/zero-one-bfs engine.
const ROUNDS = [
  ["start", "0", "INF", "INF", "INF"],
  ["round 1", "0", "5", "2", "INF"],
  ["round 2", "0", "−2", "2", "8"],
  ["round 3", "0", "−2", "2", "1"]
];

export default {
  id: "m20-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m20-l3", "m18-l5"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Dijkstra is not always the best tool. When every move costs either nothing or one unit, a double-ended queue does the heap's job: free moves go to the front, paid moves to the back. When some costs are negative, Bellman–Ford relaxes every edge again and again, and after k rounds it knows the cheapest routes that use at most k edges, which also answers "at most k stops". For every pair among a few hundred stations, Floyd–Warshall's three nested loops fill the whole table. Choosing among them comes down to the weights and to how many sources you need.</p>`,
  analogy: {
    text: `<p>A season-pass holder in Mumbai plans a trip with two piles of options. A ride on a line the pass covers costs nothing, so its option goes on top of the pile; a ride that needs a ticket costs one more, so it goes to the bottom. Working from the top, she follows every free continuation before she ever pays for one more ticket, so the first time she reaches a station she has used the fewest tickets.</p>`,
    limit: `<p>With fares of many different sizes, two piles are not enough: a ₹10 ticket and a ₹500 ticket would need different places in the pile, which is exactly the heap's job in Dijkstra.</p>`
  },
  how: `<p><b>0-1 BFS.</b> If every weight is 0 or 1, keep an <code>ArrayDeque</code> instead of a heap. Poll from the front; when an edge improves v, put v at the front if the edge cost 0 (same distance as u) and at the back if it cost 1 (one more). The deque then always holds at most two distances, d at the front and d + 1 behind, in non-decreasing order, so the front is always a vertex with the smallest distance waiting, exactly as Dijkstra's heap would give it. A vertex can be offered twice, first at the back with d + 1 and then at the front with d when a 0-edge improves it; the extra copy finds nothing to improve when it comes out. Each vertex's distance falls at most twice, so the cost is O(V + E). Grid problems are the usual disguise: entering an obstacle costs 1 and an empty cell 0 (P2290), or following a cell's arrow costs 0 and turning costs 1 (1368). Generate the four neighbours of a cell on the fly instead of building the graph.</p>
<p><b>Bellman–Ford.</b> Relax every edge, in any order, and repeat. A shortest path that repeats no vertex has at most V − 1 edges, so V − 1 rounds always suffice, and you can stop early when a round changes nothing. It works with negative weights, costs O(V · E), and detects negative cycles: if round V still improves something, some cycle reachable from the source has a negative total, and "the cheapest route" no longer exists, because going round the cycle once more is always cheaper.</p>
<p><b>The k-rounds view.</b> Let every round read the previous round's distances from a copy and write into a fresh array. Then, by induction, after round k <code>dist[v]</code> is the cheapest walk from the source to v with at most k edges: a walk with at most k edges is a walk with at most k − 1 edges plus one last edge, and round k tries every last edge. That answers Cheapest Flights Within K Stops (787 again, from lesson 18.5's state view): k stops mean k + 1 flights, so k + 1 rounds (P0787#w3). Relaxing in place is fine for plain shortest paths, because it can only find routes sooner, but it breaks the limit: one round can chain several new edges (P0787#w1). <code>WithinKTrains.java</code> shows it: in place, round 1 already reaches Varanasi with four trains.</p>
<p><b>Floyd–Warshall.</b> For all pairs at once, start <code>d[i][j]</code> with the edge weights (0 on the diagonal, a large INF elsewhere) and run <code>for k, for i, for j: d[i][j] = min(d[i][j], d[i][k] + d[k][j])</code>. After the pass for k, <code>d[i][j]</code> is the cheapest route from i to j whose intermediate vertices all come from {0, …, k}, which is why k must be the outermost loop. It is O(V³) time and O(V²) memory, works with negative edges, and reports a negative cycle as some <code>d[i][i] &lt; 0</code>. V = 400 means 6.4 · 10⁷ updates, inside lesson 3.2's n³ row for n ≤ 500. Choose INF = <code>Long.MAX_VALUE / 4</code> (or skip INF terms) so that INF + INF does not overflow. With booleans instead of lengths it computes reachability for every pair (Warshall's transitive closure), one way to answer Course Schedule IV.</p>
<p><b>Choosing.</b> Look at the weights first, then at the number of sources:</p>
<table>
<thead><tr><th>Weights</th><th>Question</th><th>Use</th><th>Cost</th><th>Java core</th></tr></thead>
<tbody>
<tr><td>all equal (or none)</td><td>one source</td><td>BFS (18.3)</td><td>O(V + E)</td><td><code>ArrayDeque</code> as a queue</td></tr>
<tr><td>only 0 and 1</td><td>one source</td><td>0-1 BFS</td><td>O(V + E)</td><td><code>ArrayDeque</code>, both ends</td></tr>
<tr><td>non-negative</td><td>one source</td><td>Dijkstra (20.3)</td><td>O((V + E) log V)</td><td><code>PriorityQueue&lt;long[]&gt;</code>, lazy deletion</td></tr>
<tr><td>any sign, the graph is a DAG</td><td>one source</td><td>DP in topological order (20.2)</td><td>O(V + E)</td><td>Kahn's order and an array</td></tr>
<tr><td>negative allowed, or at most k edges</td><td>one source</td><td>Bellman–Ford</td><td>O(V · E), or O(k · E)</td><td>two <code>long[]</code>, a copy per round</td></tr>
<tr><td>any sign, V up to a few hundred</td><td>all pairs</td><td>Floyd–Warshall</td><td>O(V³)</td><td><code>long[][]</code>, k outermost</td></tr>
<tr><td>non-negative, V large, sparse</td><td>all pairs</td><td>Dijkstra from every source</td><td>O(V (V + E) log V)</td><td>the lesson 20.3 template in a loop</td></tr>
<tr><td>negative, "can costs fall for ever?"</td><td>negative cycle</td><td>Bellman–Ford, a change in round V</td><td>O(V · E)</td><td>all distances start at 0 to search everywhere</td></tr>
</tbody>
</table>`,
  diagrams: [
    {
      id: "deque-order", title: "0-1 BFS: the deque holds two distances, in order",
      alt: "A deque drawn as a row of cells. The front part holds vertices with distance d, the back part vertices with distance d plus 1. The vertex u at the front is polled. An edge of weight 0 from u reaches v with the same distance d, so v goes to the front. An edge of weight 1 reaches x with distance d plus 1, so x goes to the back. Both ends keep the deque sorted by distance, so the front always holds a vertex with the smallest distance waiting, as a heap would.",
      svg: `<svg viewBox="0 0 600 205" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="30">front</text><text class="t-s" x="548" y="30">back</text>
${[0, 1, 2].map(i => `<rect class="c-hl" x="${60 + i * 80}" y="44" width="74" height="40" rx="6"/><text class="t" x="${97 + i * 80}" y="69" text-anchor="middle">${i === 0 ? "u: d" : "d"}</text>`).join("")}
${[0, 1, 2].map(i => `<rect class="c-alt" x="${300 + i * 80}" y="44" width="74" height="40" rx="6"/><text class="t" x="${337 + i * 80}" y="69" text-anchor="middle">d + 1</text>`).join("")}
<rect class="c-box" x="60" y="150" width="120" height="40" rx="6"/><text class="t" x="120" y="175" text-anchor="middle">v: weight 0</text>
<rect class="c-box" x="420" y="150" width="120" height="40" rx="6"/><text class="t" x="480" y="175" text-anchor="middle">x: weight 1</text>
<path class="ar" d="M 120 148 C 120 120, 40 110, 52 70"/><path class="ar" d="M 480 148 C 480 120, 580 110, 566 70"/>
<text class="t-s" x="132" y="134">offerFirst(v): same d</text>
<text class="t-s" x="468" y="134" text-anchor="end">offerLast(x): d + 1</text>
</svg>`
    },
    {
      id: "bf-rounds", title: "Bellman–Ford rounds: round k knows the routes with at most k edges",
      alt: "Four stations 0 to 3 with one-way edges 0 to 1 costing 5, 0 to 2 costing 2, 2 to 1 costing minus 4, 1 to 3 costing 3 and 2 to 3 costing 6. A table of distances: at the start 0, infinity, infinity, infinity. After round 1, which allows one edge: 0, 5, 2, infinity. After round 2, two edges: 0, minus 2, 2, 8, because 0 to 2 to 1 costs minus 2 and 0 to 1 to 3 costs 8. After round 3, three edges: 0, minus 2, 2, 1, from 0 to 2 to 1 to 3. A fourth round changes nothing, so there is no negative cycle.",
      svg: `<svg viewBox="0 0 620 240" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="24">edges: 0-&gt;1 (5), 0-&gt;2 (2), 2-&gt;1 (−4), 1-&gt;3 (3), 2-&gt;3 (6)</text>
<text class="t-s" x="140" y="54" text-anchor="middle">dist[0]</text><text class="t-s" x="260" y="54" text-anchor="middle">dist[1]</text><text class="t-s" x="380" y="54" text-anchor="middle">dist[2]</text><text class="t-s" x="500" y="54" text-anchor="middle">dist[3]</text>
${ROUNDS.map((row, r) => `<text class="t" x="20" y="${88 + r * 40}">${row[0]}</text>${row.slice(1).map((v, i) => `<rect class="${r > 0 && row[i + 1] !== ROUNDS[r - 1][i + 1] ? "c-hl" : "c-box"}" x="${100 + i * 120}" y="${66 + r * 40}" width="80" height="32" rx="6"/><text class="t" x="${140 + i * 120}" y="${88 + r * 40}" text-anchor="middle">${v}</text>`).join("")}`).join("\n")}
<text class="t-s" x="20" y="232">Highlighted: values that improved in that round. Round 4 changes nothing, so there is no negative cycle.</text>
</svg>`
    }
  ],
  example: {
    title: "A season pass, a k-train fare cap, and an all-pairs fare chart",
    tabs: [
      { label: "SeasonPass.java", file: "practice/examples/m20-l4/SeasonPass.java",
        output: "Churchgate 0\nDadar      0\nBandra     0\nAndheri    0\nGhatkopar  1\nKurla      1\nThane      2\nVashi      1\npolled: Churchgate, Dadar, Bandra, Andheri, Kurla, Vashi, Ghatkopar, Thane\nlargest difference inside the deque: 1\nDijkstra agrees: true\n" },
      { label: "WithinKTrains.java", file: "practice/examples/m20-l4/WithinKTrains.java",
        output: "cheapest fares from Delhi with at most k trains (Delhi Agra Lucknow Kanpur Prayagraj Varanasi):\nk = 1: 0 300 900 - - 1500   Varanasi 1500\nk = 2: 0 300 900 700 - 1350   Varanasi 1350\nk = 3: 0 300 900 700 900 1200   Varanasi 1200\nk = 4: 0 300 900 700 900 1050   Varanasi 1050\nin place, round 1: Varanasi 1050 (a route with 4 trains)\n" },
      { label: "FareChart.java", file: "practice/examples/m20-l4/FareChart.java",
        output: "from \\ to       Pune Lonavala   Mumbai   Nashik    Surat\nPune               0       90      200      420      530\nLonavala         630        0      110      330      440\nMumbai           520      610        0      220      330\nNashik           300      390      500        0      260\nSurat            610      700      810     1030        0\nk innermost: Lonavala -> Pune unreachable instead of 630\n" }
    ],
    note: `<p>Run each with <code>java --source 21 SeasonPass.java</code>. <b>SeasonPass</b> counts the fewest tickets from Churchgate when a season pass covers the Western line to Andheri and the Harbour stretch from Kurla to Vashi; it checks that the deque never spans more than one ticket and that Dijkstra gives the same answers. Kurla is polled before Ghatkopar although both cost one ticket, because Vashi reached through Kurla costs nothing more and jumps to the front. <b>WithinKTrains</b> prints the fares of every city after each Bellman–Ford round: round k is the cheapest with at most k trains, and the cap of four trains brings Delhi to Varanasi down from ₹1 500 to ₹1 050. Its last line relaxes in place, and a single round already finds the four-train route. <b>FareChart</b> builds the one-way fare chart of five stations with Floyd–Warshall, then reruns the loops with k innermost: Lonavala to Pune, which needs two intermediate stations, is still unreachable when its cell is finished.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>One-way trains: 0→1 ₹100, 1→2 ₹100, 2→3 ₹100, 0→2 ₹500, 0→3 ₹1 000, 1→3 ₹600. Bellman–Ford with a copy per round. What is the cheapest fare from 0 to 3 with at most 2 trains?</p>`,
      answer: "600", accept: ["600", "₹600", "rs 600"],
      explain: `<p>Round 1 allows one train: 0→3 directly, 1 000. Round 2 reads round 1's fares (1 is 100, 2 is 500) and tries every last train: 1→3 gives 700 and 2→3 gives 600, so 600. The three-train route 0→1→2→3 at 300 appears only in round 3. <code>RoundsPredict.java</code> prints <code>at most 1: 1000</code>, <code>at most 2: 600</code> and <code>at most 3: 300</code>.</p>` },
    { type: "fill", q: `<p>Complete the first line of each round so that round k finds the cheapest routes with at most k edges.</p>`,
      code: "for (int k = 1; k <= limit; k++) {\n    long[] next = ___;\n    for (int[] e : edges)\n        if (fare[e[0]] != INF && fare[e[0]] + e[2] < next[e[1]]) next[e[1]] = fare[e[0]] + e[2];\n    fare = next;\n}",
      answer: "fare.clone()",
      accept: ["fare.clone()", "Arrays.copyOf(fare, fare.length)", "Arrays.copyOf(fare, n)", "fare.clone();"],
      explain: `<p>The round must write into a copy and read only the previous round's <code>fare</code>, so that a value written in this round cannot be extended again in the same round. A fresh array filled with INF would lose the routes with fewer edges, and <code>next = fare</code> is the in-place version that chains several edges per round (P0787#w1).</p>` },
    { type: "choose", q: `<p>A yard map of 10⁶ cells: moving along a track is free, and moving into a cell where a track must be laid costs one crew shift. You need the fewest shifts from the shed to the platform. What do you use?</p>`,
      options: [
        { t: "0-1 BFS with an ArrayDeque", ok: true, why: "Weights are only 0 and 1, so a deque keeps the order a heap would, in O(V + E) for about 4 · 10⁶ moves." },
        { t: "BFS with an ordinary queue", ok: false, why: "BFS counts moves, not shifts: the first route found to a cell may lay track where a longer free route exists (P2290#w1)." },
        { t: "Bellman–Ford", ok: false, why: "Correct, but O(V · E) is about 10¹² steps here; it is for negative weights or edge limits." },
        { t: "Floyd–Warshall", ok: false, why: "All pairs of 10⁶ cells need 10¹² cells of memory and 10¹⁸ steps." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m20-l4/RoundsPredict.java", run: true, output: "at most 1: 1000\nat most 2: 600\nat most 3: 300\n" }
  ],
  mistakes: [
    { mistake: `<p>A plain BFS for 0/1 costs, counting the cost of the first route that reaches each cell.</p>`,
      fix: `<p>BFS orders cells by moves, so a route with fewer moves but an obstacle wins over a longer free one (P2290#w1). Order by cost: 0-1 BFS, or Dijkstra.</p>` },
    { mistake: `<p>Putting 0-edges at the back and 1-edges at the front.</p>`,
      fix: `<p>The deque stops being sorted by distance, so "polled means final" fails, and an early return at the target gives a too-large answer (P2290#w2). Same distance goes to the front, one more to the back.</p>` },
    { mistake: `<p>Bellman–Ford for "at most k stops" with in-place relaxation, or with k rounds.</p>`,
      fix: `<p>In place, one round can chain several new edges, so the limit is not respected (P0787#w1). And k stops are k + 1 flights, so run k + 1 rounds, each from a copy (P0787#w3).</p>` },
    { mistake: `<p>Floyd–Warshall with the k loop inside, or with INF = <code>Long.MAX_VALUE</code>.</p>`,
      fix: `<p>With k innermost, a cell is finished before the routes it needs exist (<code>FareChart.java</code> leaves Lonavala to Pune unreachable). And <code>Long.MAX_VALUE + 1</code> wraps to a negative number that wins every <code>min</code>: use <code>Long.MAX_VALUE / 4</code> or skip INF terms.</p>` },
    { mistake: `<p>Looking for a negative cycle only from vertex 1 when the question asks whether one exists anywhere.</p>`,
      fix: `<p>A cycle that vertex 1 cannot reach never changes a distance. Start every distance at 0, as if a virtual source joined every vertex with a 0 edge, so that every cycle is within reach.</p>` }
  ],
  production: `<p>Bellman–Ford's rounds run inside distance-vector routing. RIP, specified in RFC 2453, describes itself as based on the Bellman–Ford algorithm: every router repeatedly sends its distance table to its neighbours, and each neighbour relaxes its own table with it, one round per update. The same RFC explains the price of doing this across a network: when a destination disappears, routers can keep raising each other's distances one step at a time, "counting to infinity", so RIP treats a metric of 16 as unreachable and limits networks to 15 hops; link-state protocols such as OSPF run Dijkstra on a full map instead (lesson 20.3). Floyd–Warshall suits small, dense, all-pairs tables that are rebuilt rarely, such as a fare or distance chart between a few hundred stations printed for the year, and its boolean form, transitive closure, answers "which modules depend on which?" in dependency tools for small graphs. 0-1 BFS fits any grid-based planner, in games or robotics, where some moves are free and the others cost one unit.</p>`,
  deeper: `<p><b>Recovering a negative cycle.</b> Keep a parent pointer for every relaxation. If round V changes vertex x, x may be downstream of a negative cycle rather than on it; walking back V times along parents is guaranteed to land on the cycle, and walking on until you return gives the cycle. The practice session's Cycle Finding (CSES 1197) asks for exactly this, with all distances starting at 0.</p>
<p><b>SPFA.</b> The "shortest path faster algorithm" relaxes only the out-edges of vertices whose distance just changed, using a queue. It is often fast on random graphs, but its worst case is still O(V · E), and adversarial inputs reach it; judges include such inputs, so treat it as Bellman–Ford with a better average, not a better bound.</p>
<p><b>Johnson's algorithm.</b> All pairs with negative edges on a sparse graph: one Bellman–Ford from a virtual source gives potentials h, the reweighted edges w + h(u) − h(v) are non-negative, and Dijkstra from every vertex finishes in O(V · E log V), better than O(V³) when E is far below V².</p>
<p><b>Paths from Floyd–Warshall.</b> Keep <code>next[i][j]</code>, the first hop on the best route, set to j for direct edges and to <code>next[i][k]</code> whenever k improves the pair; follow it from i until j.</p>
<p><b>More than two weights.</b> With integer weights 0 to C, Dial's algorithm keeps C + 1 buckets in a circle, O(E + V · C). With weights 1 and 2, splitting every 2-edge into two 1-edges through a new vertex turns the graph into a BFS problem: modelling sometimes removes the need for a heap.</p>
<p><b>The k-rounds view as DP.</b> Round k is the DP dp[k][v] = min(dp[k − 1][v], min over u → v of dp[k − 1][u] + w), with only two rows kept. Lesson 18.5's BFS over (city, flights used) states and Bellman–Ford with k + 1 rounds are two ways of filling the same table for 787.</p>`,
  interview: {
    answer: `<p>"I pick the algorithm from the weights. If every edge costs the same, it's BFS. If costs are only 0 or 1, like obstacles in this grid, I use 0-1 BFS: an ArrayDeque where an improvement through a 0-edge goes to the front and through a 1-edge to the back. The invariant is that the deque holds at most two distances, d then d plus one, in order, so the front is always the closest vertex, just as Dijkstra's heap would give it, and every vertex's distance drops at most twice, so it's O(V + E) instead of O((V + E) log V). For this problem the cells are the vertices, entering an obstacle costs one, and I return when the bottom-right cell is polled. If there were negative costs I'd use Bellman–Ford, O(VE), which also detects negative cycles in round V; if the route could use at most k edges, I'd run k rounds of Bellman–Ford from a copy each time, because round k is exactly the cheapest route with at most k edges. And for all pairs on a few hundred vertices, Floyd–Warshall with k as the outer loop, O(V³)."</p>`,
    followups: [
      { q: "Why must Bellman–Ford read from a copy for the k-edge version, when the plain version doesn't care?", a: "In place, a value written early in a round can be extended later in the same round, so one round may add several edges. For plain shortest paths that only speeds things up, but with an edge limit it lets through routes that are too long, so each round must read only the previous round." },
      { q: "What if the weights are 0, 1 and 2?", a: "Two values no longer fit in a deque's order. I'd use Dijkstra, or Dial's buckets for small integer weights, or split every 2-edge into two 1-edges through an extra vertex and run 0-1 BFS." }
    ]
  },
  recall: {
    line: "0/1 weights: deque, 0 to the front, 1 to the back, O(V + E). Negative weights or at most k edges: Bellman–Ford, k rounds from a copy, a change in round V means a negative cycle. All pairs, small V: Floyd–Warshall, k outermost, O(V³).",
    cards: [
      { front: "Which cue points to 0-1 BFS?", back: "A shortest path where every move costs 0 or 1: free moves and paid moves, obstacles to remove, arrows to follow or change. A heap would work, but a deque is O(V + E)." },
      { front: "What does Bellman–Ford know after round k, and when?", back: "If round k reads only round k − 1's values (a copy), dist[v] is the cheapest walk with at most k edges. k stops mean k + 1 rounds." },
      { front: "Floyd–Warshall: the loop order, the cost and the negative-cycle test?", back: "k outermost, then i, then j; O(V³) time, O(V²) memory; d[i][i] < 0 afterwards means a negative cycle through i." },
      { front: "Java trap shared by Bellman–Ford and Floyd–Warshall?", back: "INF + w overflows when INF = Long.MAX_VALUE: it wraps negative and wins every min. Skip INF terms or use Long.MAX_VALUE / 4." }
    ]
  },
  references: [
    { title: "CP-Algorithms: 0-1 BFS", url: "https://cp-algorithms.com/graph/01_bfs.html" },
    { title: "CP-Algorithms: Bellman–Ford algorithm (with negative-cycle detection)", url: "https://cp-algorithms.com/graph/bellman_ford.html" },
    { title: "CP-Algorithms: Floyd–Warshall algorithm", url: "https://cp-algorithms.com/graph/all-pair-shortest-path-floyd-warshall.html" }
  ],
  quick: [
    { type: "single", q: "During 0-1 BFS the front vertex has distance 4. Which distances can the deque hold right now?",
      options: [
        { t: "Only 4 and 5, with every 4 in front of every 5", ok: true, why: "0-edges add vertices with the same distance at the front and 1-edges add one more at the back, so the deque never spans more than two neighbouring values." },
        { t: "Any distances from 4 upwards, in any order", ok: false, why: "That would be a heap's job; the two-ended rule keeps the deque sorted and narrow." },
        { t: "Only 4", ok: false, why: "A 1-edge from a distance-4 vertex adds a 5 at the back." },
        { t: "3, 4 and 5", ok: false, why: "Every vertex with distance 3 was polled before the first 4 reached the front." }
      ] },
    { type: "short", q: "Cheapest Flights Within K Stops with k = 2. How many Bellman–Ford rounds, each reading the previous round, give the answer? (a number)",
      answers: ["3", "three", "k + 1"], why: "Two stops allow three flights, and round r knows the cheapest routes with at most r flights (P0787#w3 runs k rounds instead)." },
    { type: "single", q: "Bellman–Ford on 6 vertices is still improving distances in round 6. What does that prove?",
      options: [
        { t: "A cycle with a negative total is reachable from the source", ok: true, why: "Without one, every shortest route has at most 5 edges and round 5 would already be final." },
        { t: "The graph has a vertex that the source cannot reach", ok: false, why: "Unreachable vertices stay at INF and never change." },
        { t: "The edges were listed in a bad order, so more rounds are needed", ok: false, why: "Order only decides how early a round finds things; V − 1 rounds suffice for any order." },
        { t: "Some weights are negative, so the answer is wrong", ok: false, why: "Negative weights alone are fine for Bellman–Ford; only a negative cycle keeps it changing." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Moves that cost either 0 or 1: free and paid moves, obstacles to remove, arrows to follow or change",
      "Negative weights (rebates, cashback, gains), or the question whether costs can fall for ever",
      "\"At most k stops / edges / transfers\" with weights",
      "Distances between every pair, with V at most a few hundred",
      "A fare, distance or reachability table for all pairs, rebuilt rarely"
    ],
    not: [
      "Not when weights are positive and varied with one source: Dijkstra (lesson 20.3) beats Bellman–Ford's O(V · E)",
      "Not for 0-1 BFS when a third weight appears (0, 1 and 2): Dijkstra, Dial's buckets, or split the 2-edges",
      "Not Floyd–Warshall for V around 10⁴ or more: 10¹² steps; run single-source searches instead",
      "Not when the graph is a DAG: a DP in topological order handles negative weights in O(V + E) (lesson 20.2)"
    ]
  },
  idea: "Match the tool to the weights: a deque when costs are 0 or 1, rounds of relaxing every edge when costs can be negative or edges are limited, and three nested loops when every pair is needed on a small graph.",
  invariant: "// 0-1 BFS: deque distances are non-decreasing from front to back and span at most d and d + 1\n// Bellman-Ford with a copy: after round k, dist[v] = cheapest walk to v with at most k edges\n// Floyd-Warshall: after pass k, d[i][j] = cheapest route whose intermediate vertices are all <= k",
  correctness: `<p><b>0-1 BFS.</b> Invariant: the deque's distances are non-decreasing from front to back and differ by at most 1. Initially it holds the source alone. Polling the front u (distance d, the smallest waiting) and relaxing an edge of weight 0 puts v in front with distance d, which is at most every other distance; an edge of weight 1 puts v at the back with d + 1, which is at least every distance waiting (all are d or d + 1). So the order holds after every step, the vertices come out in non-decreasing distance order as in Dijkstra, and Dijkstra's proof (lesson 20.3) applies unchanged: the first current copy of a vertex to come out has its final distance.</p>
<p><b>Bellman–Ford, k-rounds view</b> (induction on k). Claim: after round k, <code>dist[v]</code> is the cheapest walk from s to v with at most k edges. <i>k = 0:</i> only s, at 0. <i>Step:</i> a cheapest walk with at most k edges either has at most k − 1 edges, and then it is already <code>dist[v]</code> from round k − 1, which the copy keeps, or it is a walk with k − 1 edges to some u plus the edge u → v, whose cost is at least the round k − 1 value of u plus w(u, v), which round k tries. Every value written is the cost of a real walk with at most k edges, so the minimum is exact. <i>Termination and cycles:</i> without a negative cycle, some cheapest walk to each vertex repeats no vertex and has at most V − 1 edges, so round V − 1 is final and round V changes nothing; if round V still changes a value, some walk with exactly V edges is cheaper than every walk with fewer edges. Such a walk visits V + 1 vertices, so it repeats one and contains a cycle; removing the cycle gives a walk with fewer edges that costs more, so the cycle's total is negative.</p>
<p><b>Floyd–Warshall</b> (induction on k). After pass k, <code>d[i][j]</code> is the cheapest route from i to j with intermediate vertices in {0, …, k}. Such a route either avoids k, which pass k − 1 already holds, or passes k once (a cheapest route repeats no vertex when there are no negative cycles), splitting into i → k and k → j routes with intermediates in {0, …, k − 1}, both final from pass k − 1; the update takes the better of the two. Updating in place is safe, because pass k never changes <code>d[i][k]</code> or <code>d[k][j]</code> (going through k twice cannot help).</p>`,
  cost: `<p><b>0-1 BFS:</b> each vertex's distance falls at most twice (from ∞ to d + 1, then perhaps to d), so it is offered at most twice; each poll scans the vertex's edges, and a second copy finds nothing to improve. With <code>ArrayDeque</code>'s O(1) <code>offerFirst</code>, <code>offerLast</code> and <code>pollFirst</code>, the total is O(V + E) time and O(V) extra memory. On a grid V = mn and E ≤ 4mn. <b>Bellman–Ford:</b> each round scans all E edges, O(E), and allocates one copy, O(V); k rounds cost O(k · (V + E)), and the plain version at most V rounds, O(V · E). Early exit helps on easy inputs, but a shuffled chain needs about V/2 rounds: the module lab's chain network takes 10 004 rounds and 600 240 000 edge scans for 20 000 cities. <b>Floyd–Warshall:</b> V³ updates, each two array reads and a comparison, O(V³) time and O(V²) memory: 8 bytes × V² for a <code>long[][]</code>, 1.28 MB at V = 400. Skipping a row when <code>d[i][k]</code> is INF saves time on sparse graphs.</p>`,
  template: {
    file: "practice/templates/m20-l4.java",
    varies: `<p>What varies between problems: for <b>0-1 BFS</b>, how the neighbours and their 0/1 costs are generated (entering an obstacle, following an arrow) and whether to return at the target; for <b>Bellman–Ford</b>, the number of rounds (k + 1 for k stops, V for a negative-cycle check), whether all distances start at 0 (any cycle anywhere) or only the source, and whether you keep parents to rebuild a cycle; for <b>Floyd–Warshall</b>, the value type (lengths, booleans for reachability, a maximum for bottlenecks) and the question asked of the finished table.</p>`
  },
  trace: {
    widget: "graph", engine: "zero-one-bfs",
    input: { n: 8, edges: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [1, 5, 1], [5, 4, 1], [4, 3, 1], [5, 7, 0], [4, 6, 1], [7, 6, 1]], directed: false, source: 0 },
    intro: `<p>This is the season-pass network of the worked example: 0 Churchgate, 1 Dadar, 2 Bandra, 3 Andheri, 4 Ghatkopar, 5 Kurla, 6 Thane, 7 Vashi, with weight 0 where the pass covers a segment and 1 where a ticket is needed. Before each step, predict which vertex leaves the front of the deque, and for each edge whether its vertex goes to the front, to the back, or nowhere. Check the invariant as you go: the deque's distances never decrease from front to back and never differ by more than 1.</p>`,
    second: { input: { n: 5, edges: [[0, 2, 1], [0, 1, 0], [1, 2, 0], [2, 3, 1], [1, 3, 1], [3, 4, 0], [2, 4, 1]], directed: true, source: 0 },
      columns: ["u", "v", "w", "deque"],
      intro: `<p>Now a one-way graph by hand, without the visualiser: one row for every edge the loop looks at, with u, v, the weight w and the deque after the step, front first. Vertex 2 is offered twice in this graph, once at the back and once at the front; follow what its second copy does when it comes out. Check: the final distances are 0, 0, 0, 1 and 1.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in 0-1 BFS",
    code: "deque.offerFirst(src);\nwhile (!deque.isEmpty()) {\n    int u = deque.[[1]]();\n    for (int[] e : adj.get(u)) {\n        int v = e[0], w = e[1];\n        if (dist[u] + w [[2]] dist[v]) {\n            dist[v] = dist[u] + w;\n            if (w == 0) deque.[[3]](v);\n            else deque.[[4]](v);\n        }\n    }\n}",
    blanks: [
      { answer: "pollFirst", options: ["pollFirst", "pollLast", "peekFirst", "removeLast"], why: "The smallest distance waiting is at the front. pollLast takes the largest; peekFirst never removes, so the loop never ends." },
      { answer: "<", options: ["<", "<=", "!=", ">"], why: "Only a strict improvement is offered. With <=, two vertices joined by 0-edges offer each other for ever." },
      { answer: "offerFirst", options: ["offerFirst", "offerLast", "add"], why: "A 0-edge keeps the distance d, which belongs in front of the d + 1 values; offerLast and add (which adds at the tail) put it behind them (P2290#w2)." },
      { answer: "offerLast", options: ["offerLast", "offerFirst", "push"], why: "A 1-edge gives d + 1, which belongs at the back; push adds at the head, in front of the d values that must come out first." }
    ]
  },
  ladder: {
    warmup: ["P1334"],
    core: ["P2290", "P0787"],
    stretch: ["CSES1197"],
    disguised: ["P1368"],
    deeper: [
      { title: "CSES 1672 Shortest Routes II (Floyd–Warshall with 500 cities, judge-style)", url: "https://cses.fi/problemset/task/1672" },
      { title: "CSES 1673 High Score (Bellman–Ford on negated weights, with reachability checks)", url: "https://cses.fi/problemset/task/1673" },
      { title: "Codeforces 1063B Labyrinth (a grid where only left and right moves are counted)", url: "https://codeforces.com/problemset/problem/1063/B" }
    ]
  },
  bugs: [{ ref: "P2290#w1" }, { ref: "P2290#w2" }, { ref: "P0787#w1" }, { ref: "P0787#w3" }],
  whatIf: [
    { q: "What if weights are small integers from 0 to 9, not just 0 and 1?", a: "A deque can only keep two neighbouring distances in order. Use Dijkstra, or Dial's buckets (ten lists indexed by distance modulo 10), O(E + 10V)." },
    { q: "What if a route may use at most k edges, and all weights are positive?", a: "Dijkstra alone ignores the limit. Run Bellman–Ford for k rounds from copies, O(k · E), or Dijkstra/BFS over (vertex, edges used) states, as in lesson 18.5." },
    { q: "What if you need all pairs for V = 5 000 with positive weights and E = 20 000?", a: "Floyd–Warshall would need 1.25 · 10¹¹ steps. Dijkstra from each vertex costs about V · (V + E) · log V ≈ 1.5 · 10⁹ basic steps here: heavy but far better, and often only the queried pairs are needed." },
    { q: "What if a negative cycle exists but cannot reach the target?", a: "The target's distance is still well defined. Run Bellman–Ford, find the vertices changed in round V, and check whether any of them can reach the target (a BFS on the original edges); only then is the answer unbounded (CSES 1673)." }
  ],
  contrast: {
    pattern: "dijkstra",
    text: `<p><b>Dijkstra or one of these?</b> Dijkstra is the default for one source and non-negative weights, and the cues that move you away from it are specific. Weights of only 0 and 1: 0-1 BFS does the same job with a deque in O(V + E). A negative weight anywhere, or a limit on the number of edges: Bellman–Ford, because Dijkstra's closest-first order either breaks (negatives) or ignores the limit. Every pair on a small graph: Floyd–Warshall, three loops instead of V heap searches. Say the weights out loud before you choose; "costs are positive fares" and "some legs pay a rebate" lead to different algorithms.</p>`
  }
};
