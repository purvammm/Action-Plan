// Lesson 18.3 · Breadth-first search. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m18-l3/.
const MAP = ["S..#....", ".#...#..", "...#..S.", ".##.....", "....#..S"];
const DIST = ["012#4323", "1#343#12", "234#2101", "3##43211", "4565#210"];
const mcell = (r, c) => {
  const x = 30 + c * 50, y = 34 + r * 42, ch = MAP[r][c], d = DIST[r][c];
  const cls = ch === "#" ? "c-mute" : ch === "S" ? "c-hl" : d === "6" ? "c-alt" : "c-box";
  return `<rect class="${cls}" x="${x}" y="${y}" width="46" height="38" rx="5"/><text class="t" x="${x + 23}" y="${y + 25}" text-anchor="middle">${ch === "#" ? "#" : ch === "S" ? "S" : d}</text>`;
};
const SRC = [[150, 60], [150, 130], [150, 200]];

export default {
  id: "m18-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m18-l2", "m11-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Breadth-first search explores in rings: first everything one step from the start, then everything two steps away, and so on. So the first time it reaches a place, it has found a route with the fewest steps. If you start with several places in the queue at once, the rings grow from all of them together, and each place is reached first from its nearest starting point.</p>`,
  analogy: {
    text: `<p>An announcement at Rail Saathi's three depots at 9:00: every hour, each station that has heard it phones its neighbouring stations. A station hears it in the hour equal to its number of hops from the nearest depot, and nobody has to plan which depot covers which station; the nearest one simply gets there first.</p>`,
    limit: `<p>Real phone calls take different times, and then the first call to arrive is not the one with the fewest hops; BFS assumes every step costs the same, and with different costs you need Dijkstra's algorithm (M20).</p>`
  },
  how: `<p><b>The search.</b> As in lesson 11.6: put the source in a queue with <code>dist = 0</code>; repeatedly poll the front vertex u and, for every neighbour v that has no distance yet, set <code>dist[v] = dist[u] + 1</code> and offer v. The mark is the distance itself, set at the moment of discovery. Each vertex is offered once and each adjacency list is read once: O(V + E).</p>
<p><b>Why the layers are distances.</b> Write δ(v) for the true distance, the fewest edges on any path from the source to v. Two facts carry the proof. <i>First, every value BFS writes is the length of a real path:</i> v got <code>dist[u] + 1</code> from the u that discovered it, so following those discoverers back to the source walks exactly <code>dist[v]</code> edges, and therefore <code>dist[v] ≥ δ(v)</code>. <i>Second, the queue stays sorted:</i> its distances never decrease from front to back, and the back is at most one more than the front. That holds at the start (only the source), and polling a front value d while appending values d + 1 keeps it, because everything already waiting is d or d + 1. So vertices leave the queue in nondecreasing order of <code>dist</code>. Now suppose some vertex has a wrong distance, and pick a wrong v with the smallest true distance k. The vertex u just before v on a shortest path has δ(u) = k − 1 and, being closer, a correct <code>dist[u] = k − 1</code>. When u was polled, either v was still undiscovered, so it received k, or it had been discovered by some w polled no later than u, so <code>dist[w] ≤ dist[u]</code> and <code>dist[v] ≤ k</code>. Together with the first fact, <code>dist[v] = k</code>: a contradiction, so every distance is right. Layer d of the search is exactly the set of vertices at distance d.</p>
<p><b>Many sources at once.</b> When something starts from several places, put <i>every</i> source into the queue with distance 0 before the loop. Picture an extra vertex σ joined to all the sources (second diagram): a normal BFS from σ would discover all the sources in layer 1 and then proceed exactly as the multi-source search does, so by the proof above each distance is one less than the distance from σ, which is the distance to the <i>nearest</i> source. Ties go to whichever source's wave the queue processes first, and any nearest source is correct. One multi-source search costs O(V + E); one search per source costs k times as much, and taking the first search's answers instead of the minimum is simply wrong (P0994#w3). <code>OneVersusMany.java</code> shows both on a 300 × 300 yard with 50 depots: 71 685 polls against 3 584 250, with identical distances. Problems of this shape: distance from every cell to the nearest 0 (542), the largest distance to the nearest land (1162), and a spread that happens everywhere at once, minute by minute (994).</p>
<p><b>Layer by layer.</b> When the answer is a number of rounds (minutes, hours, moves), handle one layer per round: remember where the layer ends (<code>queue.size()</code> at the start of the round, or a <code>head</code> and <code>end</code> index into an <code>int[]</code> queue) and count the round only if it reaches something new. The usual bug counts the last round too, in which the vertices reached last have nobody left to reach: one too many, and 1 instead of 0 when nothing needs reaching (P0994#w1, and the fix-the-bug task below). The largest <code>dist</code> value gives the same number without rounds.</p>
<p><b>The route, not just its length.</b> Record <code>parent[v] = u</code> when u discovers v. Walking parents back from the target lists the route from the end to the start, so reverse it once at the end (CSES Labyrinth prints the moves, and printing them unreversed is CSES1193#w2). Using a stack instead of a queue still reaches the target, but along whatever path it tried first: 8 moves instead of 2 on a small map (CSES1193#w3).</p>
<p><b>Grids.</b> A cell is an id <code>r * cols + c</code>; its neighbours come from direction offsets with a bounds check. Shortest Path in Binary Matrix (1091) allows <i>eight</i> directions, counts the cells on the path rather than the moves, and has no path at all when the start or the end is blocked. For maps of 10⁶ cells, an <code>int[]</code> queue with head and tail indices avoids creating one <code>int[]</code> object per cell, which <code>ArrayDeque&lt;int[]&gt;</code> does.</p>`,
  diagrams: [
    {
      id: "depot-layers", title: "Distances to the nearest of three depots",
      alt: "The 5 by 8 map of the worked example. Three depots S are at (0, 0), (2, 6) and (4, 7); walls are marked #. Every open square shows its distance to the nearest depot: the first row reads 0, 1, 2, wall, 4, 3, 2, 3; the bottom row reads 4, 5, 6, 5, wall, 2, 1, 0. The square at (4, 2), with distance 6, is highlighted as the farthest from every depot. One search started from all three depots produced every number.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="30" y="22">S = depot, # = wall, number = steps to the nearest depot</text>
${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4, 5, 6, 7].map(c => mcell(r, c)).join("")).join("")}
<text class="t-s" x="450" y="60">all three depots start</text>
<text class="t-s" x="450" y="78">in the queue at 0</text>
<text class="t-s" x="450" y="120">layer d = squares at</text>
<text class="t-s" x="450" y="138">distance d from the</text>
<text class="t-s" x="450" y="156">nearest depot</text>
<text class="t-s" x="450" y="200">farthest square: 6</text>
<text class="t-s" x="450" y="218">(highlighted)</text>
</svg>`
    },
    {
      id: "super-source", title: "Why multi-source BFS works: one imagined extra vertex",
      alt: "An imagined vertex sigma on the left, drawn dashed, joined by dashed edges to three sources S1, S2 and S3. Beyond them, the real graph. A BFS from sigma would put the three sources in layer 1, their neighbours in layer 2, and so on. Starting the real search with all sources at distance 0 is that same search shifted by one, so every distance is the distance to the nearest source.",
      svg: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
<circle class="c-mute" cx="50" cy="130" r="22"/><text class="t t-b" x="50" y="135" text-anchor="middle">σ</text>
${SRC.map(([x, y], i) => `<path class="ln-dash" d="M 72 130 L ${x - 20} ${y}"/><circle class="c-hl" cx="${x}" cy="${y}" r="20"/><text class="t t-b" x="${x}" y="${y + 5}" text-anchor="middle">S${i + 1}</text>`).join("")}
<path class="ln" d="M 170 60 L 260 60"/><path class="ln" d="M 170 130 L 260 95"/><path class="ln" d="M 170 200 L 260 200"/><path class="ln" d="M 280 60 L 370 95"/><path class="ln" d="M 280 95 L 370 95"/><path class="ln" d="M 280 200 L 370 165"/>
<circle class="c-box" cx="270" cy="60" r="12"/><circle class="c-box" cx="270" cy="95" r="12"/><circle class="c-box" cx="270" cy="200" r="12"/><circle class="c-box" cx="380" cy="95" r="12"/><circle class="c-box" cx="380" cy="165" r="12"/>
<text class="t-s" x="40" y="250">layer 0 (imagined)</text>
<text class="t-s" x="122" y="30">layer 1 = dist 0</text>
<text class="t-s" x="236" y="30">dist 1</text>
<text class="t-s" x="356" y="30">dist 2</text>
<text class="t-s" x="410" y="125">dist = distance from σ − 1</text>
<text class="t-s" x="410" y="143">= distance to the nearest</text>
<text class="t-s" x="410" y="161">source</text>
</svg>`
    }
  ],
  example: {
    title: "Nearest ticket office for every station, then one search against fifty",
    tabs: [
      { label: "NearestOffice.java", file: "practice/examples/m18-l3/NearestOffice.java",
        output: "layer 0: Mumbai CSMT, Pune\nlayer 1: Dadar, Lonavala\nlayer 2: Thane, Karjat\nlayer 3: Kalyan, Vashi, Panvel\ndist   = [0, 1, 2, 3, 2, 1, 0, 3, 3]\nnearest office: Mumbai CSMT=Mumbai, Dadar=Mumbai, Thane=Mumbai, Kalyan=Mumbai, Karjat=Pune, Lonavala=Pune, Pune=Pune, Panvel=Pune, Vashi=Mumbai\nroute from Panvel: Panvel -> Karjat -> Lonavala -> Pune\n" },
      { label: "OneVersusMany.java", file: "practice/examples/m18-l3/OneVersusMany.java",
        output: "  012#4323\n  1#343#12\n  234#2101\n  3##43211\n  4565#210\nfarthest open square: 6 steps from its nearest depot\n300 x 300 yard, 50 depots: multi-source BFS polled 71685 squares, 50 separate searches polled 3584250\nsame distances: true\n" }
    ],
    note: `<p>Run them with <code>java --source 21 NearestOffice.java</code> and <code>java --source 21 OneVersusMany.java</code>. In the first, both ticket offices start in the queue at distance 0, and each round prints one layer. A station inherits its office from the station that discovered it. Kalyan is three hops from both offices; the Mumbai side reached it first in queue order, and either answer would be a correct nearest office. The route from Panvel follows the <code>from</code> pointers back to its office. In the second, the small map's numbers are the first diagram, and on the large yard one search does the work of 50: each square is polled once instead of once per depot, and the minimum over the 50 separate searches gives exactly the same distances.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A multi-source BFS runs on the map below, starting from both depots S at distance 0, with four directions and # as walls. What is the largest distance it writes?</p><pre><code class="language-text">S....
.#.#.
....S</code></pre>`,
      answer: "3", accept: ["3", "three"],
      explain: `<p>The distances are <code>[[0, 1, 2, 3, 2], [1, -1, 3, -1, 1], [2, 3, 2, 1, 0]]</code>: three squares, (0, 3), (1, 2) and (2, 1), are 3 steps from their nearest depot, and each is reached from both depots at the same time. With only the top-left depot, the bottom-right corner would be 6 steps away. <code>LayerPredict.java</code> prints the array and <code>largest 3</code>.</p>` },
    { type: "choose", q: `<p>A station concourse has 10⁶ walkable squares and 500 exits. For every square you need the walking distance (in steps) to the nearest exit. What do you run?</p>`,
      options: [
        { t: "One BFS that starts from all 500 exits at distance 0", ok: true, why: "Each square is polled once: O(squares), and each distance is to the nearest exit by the super-source argument." },
        { t: "A BFS from every square until it reaches an exit", ok: false, why: "Correct but up to 10⁶ searches of up to 10⁶ squares each, about 10¹² steps." },
        { t: "A BFS from each exit, keeping the first distance found for each square", ok: false, why: "500 times the work, and the first search's distance is to that exit, not to the nearest one; you would have to take the minimum (P0994#w3)." },
        { t: "A DFS from all exits", ok: false, why: "DFS reaches every square but not along shortest paths, so the distances it records can be far too large." }
      ] },
    { type: "fixbug", q: `<p>A notice spreads from station 0 to the neighbouring stations every hour. This method should return the hours until every station has it, or −1, but on the path 0–1–2–3 it returns 4 instead of 3. Fix the loop condition (<code>reached</code> counts the stations that have the notice).</p>`,
      code: "int hours = 0, reached = 1;\nwhile (!queue.isEmpty()) {\n    for (int k = queue.size(); k > 0; k--) {\n        int u = queue.poll();\n        for (int v : adj.get(u)) if (!told[v]) { told[v] = true; reached++; queue.offer(v); }\n    }\n    hours++;\n}\nreturn reached < n ? -1 : hours;",
      answer: "while (!queue.isEmpty() && reached < n) {",
      accept: ["while (!queue.isEmpty() && reached < n) {", "while (!queue.isEmpty() && reached < n)", "while(!queue.isEmpty()&&reached<n){", "reached < n"],
      explain: `<p>After hour 3 every station has the notice, but station 3 is still in the queue, so the loop runs a fourth round that tells nobody and counts it. Stopping as soon as everyone is reached counts only rounds that did something, and a single station now needs 0 hours instead of 1. <code>HoursBug.java</code> prints <code>buggy: 4 hours, fixed: 3 hours</code> and <code>one station: buggy 1, fixed 0</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m18-l3/LayerPredict.java", run: true, output: "[[0, 1, 2, 3, 2], [1, -1, 3, -1, 1], [2, 3, 2, 1, 0]], largest 3\n" },
    { file: "practice/examples/m18-l3/HoursBug.java", run: true, output: "buggy: 4 hours, fixed: 3 hours\none station: buggy 1, fixed 0\n" }
  ],
  mistakes: [
    { mistake: `<p>Running one search per source and keeping its answers, or running them one after another.</p>`,
      fix: `<p>The time a cell is reached is its distance to the <i>nearest</i> source, so all sources must start together: put them all in the queue at distance 0. On <code>[[2, 1, 1, 1, 2]]</code> the left source alone needs 3 minutes for a cell the right one reaches in 1 (P0994#w3).</p>` },
    { mistake: `<p>Counting the final round, in which the last layer reaches nothing new.</p>`,
      fix: `<p>Stop when everything is reached, or count a round only if it discovered something, or return the largest distance. Otherwise every answer is one too large and the "nothing to do" case returns 1 (P0994#w1).</p>` },
    { mistake: `<p>Marking a vertex when it is polled instead of when it is discovered.</p>`,
      fix: `<p>A vertex waiting in the queue is then added again by every neighbour polled before it, and each copy adds its own neighbours again: on an all-land grid the copies grow exponentially, about 4·10⁷ queue entries for a 14 × 14 grid (P0200#w1). Set <code>dist</code> or the mark at discovery.</p>` },
    { mistake: `<p>Using a stack, or a recursive DFS, for "fewest steps".</p>`,
      fix: `<p>Only first-in, first-out order processes vertices in order of distance; a stack follows whatever path it tried first, 8 moves instead of 2 on CSES Labyrinth's small map (CSES1193#w3).</p>` },
    { mistake: `<p>Printing the route as it comes out of the parent walk.</p>`,
      fix: `<p>Parents lead from the target back to the start, so the list is reversed; reverse once at the end, never insert at position 0 in a loop (that is O(L²): CSES1193#w1 and #w2).</p>` }
  ],
  production: `<p>Breadth-first order appears wherever "number of hops" matters. A crawler that fetches pages breadth-first from its seed pages reaches them in order of link distance; Najork and Wiener (2001) found that this order tends to find high-quality pages early. Flooding in networks spreads a message one hop per round, which is a BFS executed by the network itself, and peer-to-peer and social systems talk about first-, second- and third-degree contacts, which are BFS layers. Multi-source BFS has a well-known image-processing form, the distance transform: OpenCV's <code>distanceTransform</code> gives every pixel its distance to the nearest zero pixel, which is 01 Matrix (542) with other distance measures. Games compute one distance map from all goals at once, so that every character can walk downhill to the nearest goal instead of planning its own route. In Rail Saathi, "fewest changes" between two stations, "the nearest ticket office" and "which stations does a disruption at three junctions reach within two hops" are BFS questions; fares and travel times, which differ per edge, are Dijkstra's (M20).</p>`,
  deeper: `<p><b>Bidirectional BFS.</b> With one source and one target, search from both ends and stop when the two frontiers meet. If each vertex has about b neighbours and the answer is d steps, one search explores about b<sup>d</sup> vertices and two half searches about 2·b<sup>d/2</sup>: for b = 10 and d = 6, a million against two thousand. Word Ladder (127) and Open the Lock (752) are the classic uses. The two searches must alternate a layer at a time and check meeting at layer boundaries to get the length right.</p>
<p><b>Counting shortest paths.</b> Process vertices in BFS order and add <code>ways[u]</code> to <code>ways[v]</code> for every edge u → v with <code>dist[v] == dist[u] + 1</code>. Because all of v's predecessors on shortest paths are in the previous layer, they are finished before v is polled. Taken modulo 10⁹ + 7, this is how "number of shortest routes" questions are answered in O(V + E); with weights it becomes Dijkstra plus the same rule (1976, M20).</p>
<p><b>Lexicographically smallest shortest path.</b> Trying neighbours in a fixed order (U, D, L, R or sorted vertices) gives some shortest path, but not necessarily the alphabetically smallest. To get that, BFS from the target to get distances, then walk from the start, at each step choosing the smallest letter whose cell is one step closer.</p>
<p><b>Implicit, unbounded grids.</b> Knight moves on an infinite board, or a robot that can wander anywhere, have no edge of the map. Bound the search region by an argument (the answer never needs to leave a box a few cells larger than the one spanned by start and target) and encode cells with an offset so that they fit an array, or use a <code>HashSet&lt;Long&gt;</code> of visited positions.</p>
<p><b>Edges of cost 0 and 1.</b> With some free moves, a plain queue no longer polls in order of cost. Putting a vertex reached by a free move at the <i>front</i> of a deque and the others at the back restores the sorted-queue property: that is 0-1 BFS (M20).</p>`,
  interview: {
    answer: `<p>"Every step costs the same, and the question is about fewest steps, so it's a breadth-first search. The twist is that the spreading starts from several places at once. The time a cell is reached is its distance to the nearest source, so instead of one search per source I'd put every source in the queue at distance 0 before the loop; that's the same as a normal BFS from an imaginary vertex joined to all of them. Then I poll the front cell and give each unvisited neighbour its distance plus one, marking it at that moment so it's queued only once. The invariant is that the queue holds cells in nondecreasing distance, at most two layers, so the first distance a cell gets is final. If the answer is a number of rounds, I process one layer per round and count only rounds that reach something new, or take the largest distance, and I check at the end whether some target was never reached, which gives minus one. Each cell is polled once and checks four neighbours, so it's O(rows times cols) time and space, compared with k times that for a search per source."</p>`,
    followups: [
      { q: "Why can't you use DFS for the distances?", a: "DFS reaches every cell, but the first path it finds to a cell is whatever path it tried first, which can be much longer than the shortest. BFS's first-in, first-out order processes cells in order of distance, which is what makes the first discovery shortest." },
      { q: "What changes if moving onto some cells costs 2 instead of 1?", a: "The queue order no longer matches the cost order, so BFS gives wrong answers. With small integer costs I could split each costly step into unit steps, or use 0-1 BFS for costs 0 and 1; in general Dijkstra with a PriorityQueue, O((V + E) log V)." }
    ]
  },
  recall: {
    line: "BFS: queue, mark at discovery, layers are distances (the queue stays sorted); many sources start together at 0; count rounds that reach something; parents give the route, reversed once.",
    cards: [
      { front: "Which cue points to multi-source BFS?", back: "Something spreads from several places at the same speed, or every cell needs its distance to the nearest of many targets (exits, zeros, land, rotten oranges)." },
      { front: "Why is the first distance BFS gives a vertex its true distance?", back: "Every written value is the length of a real path, and the queue stays sorted (nondecreasing, at most two layers); a smallest wrong vertex would have a correct predecessor on a shortest path that discovers it with the right value first." },
      { front: "Cost of one multi-source BFS versus one BFS per source?", back: "O(V + E) once versus O(k·(V + E)); measured 71 685 versus 3 584 250 polls for 50 depots on a 300 × 300 yard." },
      { front: "Off-by-one traps in BFS answers?", back: "Counting the last round that reaches nothing (rounds = largest distance), counting moves when the problem counts cells (1091 counts cells: dist + 1), and k stops meaning k + 1 edges." },
      { front: "Java detail for BFS on a 10⁶-cell grid?", back: "Use an int[] queue with head and tail and cell ids r * cols + c; ArrayDeque<int[]> creates an object per cell." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Breadth-first search", url: "https://cp-algorithms.com/graph/breadth-first-search.html" },
    { title: "USACO Guide: Breadth First Search (BFS)", url: "https://usaco.guide/gold/bfs" },
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" }
  ],
  quick: [
    { type: "single", q: "BFS has just polled a vertex u with dist[u] = 4. Which distances can the vertices still waiting in the queue have?",
      options: [
        { t: "Only 4 and 5", ok: true, why: "The queue is sorted and spans at most two neighbouring layers: the rest of layer 4 in front, then the layer 5 vertices discovered so far." },
        { t: "Any value from 0 to 5", ok: false, why: "Everything at distance 3 or less was polled before u, because vertices leave in nondecreasing order of distance." },
        { t: "Only 5", ok: false, why: "Other vertices of layer 4 may still be waiting in front of the new layer 5 vertices." }
      ] },
    { type: "short", q: "A multi-source BFS starts with 3 sources on a connected graph of 1 000 vertices. How many vertices does it poll in total?",
      answers: ["1000", "1 000", "1,000", "all 1000", "V"], why: "Every vertex is offered once, the sources at the start and the rest when first discovered, so each of the 1 000 is polled exactly once, whatever the number of sources." },
    { type: "order", q: "Put the steps of a layer-by-layer multi-source BFS in order.",
      items: [
        "Set every distance to -1",
        "Offer every source with distance 0",
        "Note where the current layer ends in the queue",
        "Poll each vertex of the layer and give every undiscovered neighbour its distance + 1",
        "Count the round if it discovered anything, and repeat until the queue is empty"
      ],
      why: "All sources must be in the queue before the first round, a round handles exactly one layer, and only rounds that reach something new count." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Minimum number of steps, moves, minutes or changes\" where every step costs the same",
      "Something spreads from several places at the same speed, or each cell needs its distance to the nearest of many targets",
      "Shortest path in a maze or grid, possibly with the path itself printed",
      "\"Level by level\" or \"within k hops\" questions on a graph"
    ],
    not: [
      "Not when steps have different costs: Dijkstra (M20), or a deque for costs 0 and 1 (0-1 BFS)",
      "Not when moves go only right and down: the grid is a DAG, and grid DP (M22) is simpler",
      "Not when what you carry changes what you may do next (keys, remaining stops): BFS over states (lesson 18.5)"
    ]
  },
  idea: "Explore in rings of equal distance with a first-in, first-out queue: the first time a vertex is reached is along a fewest-steps route, and starting with every source in the queue gives the distance to the nearest one.",
  invariant: "// the queue holds vertices in nondecreasing dist, at most two layers; dist[v] is final once v is discovered",
  correctness: `<p><b>Single source</b> (two lemmas and a minimal counterexample). <i>Lemma 1:</i> whenever <code>dist[v]</code> is set, it equals <code>dist[u] + 1</code> for the vertex u that discovered v, so by induction it is the length of the path source → … → u → v, hence <code>dist[v] ≥ δ(v)</code>. <i>Lemma 2</i> (loop invariant): the queue's distances are nondecreasing from front to back and the last exceeds the first by at most 1. Initialisation: only the source. Maintenance: the poll removes the front value d; every value appended is d + 1, and every value already waiting is d or d + 1, so both properties survive. Hence vertices are polled in nondecreasing order of <code>dist</code>. <i>Theorem:</i> suppose some reachable v ends with <code>dist[v] ≠ δ(v)</code>; choose such a v with the smallest δ(v) = k ≥ 1, and let u precede v on a shortest path, so δ(u) = k − 1 and, by minimality, <code>dist[u] = k − 1</code>. When u is polled, v is either undiscovered and gets k, or it was discovered when some w was polled, no later than u, so <code>dist[v] = dist[w] + 1 ≤ dist[u] + 1 = k</code>. With Lemma 1, <code>dist[v] = k</code>, a contradiction. Unreachable vertices are never discovered, because only neighbours of discovered vertices are, so they keep −1.</p>
<p><b>Many sources.</b> Add an imagined vertex σ joined to every source. A BFS from σ discovers all sources in its first round with distance 1 and from then on performs the same polls and discoveries as the multi-source search, with every distance one larger. By the theorem, the distances from σ are true distances, and δ(σ, v) = 1 + the distance from v's nearest source; so the multi-source <code>dist[v]</code> is the distance to the nearest source.</p>
<p><b>Rounds.</b> By Lemma 2, at the start of a round the queue holds exactly one layer, so the number of rounds that discover something equals the largest distance.</p>`,
  cost: `<p><b>Time:</b> each vertex is offered and polled once, O(V) queue operations at O(1) each (<code>ArrayDeque.offer</code> and <code>poll</code> are amortised O(1); an <code>int[]</code> queue is O(1) with no allocation); each adjacency list is read once when its vertex is polled, so O(E) neighbour checks for a directed graph, O(2E) for an undirected one: O(V + E). On a grid with R × C cells that is O(R·C) with 4 (or 8) bounds checks per cell. Seeding k sources costs O(k) and nothing else changes; k separate searches cost O(k·(V + E)). <b>Space:</b> <code>dist</code> and the queue are O(V); a <code>parent</code> array adds O(V); the route costs O(L) to rebuild and one O(L) reversal. <code>ArrayDeque&lt;int[]&gt;</code> on a 10⁶-cell grid creates 10⁶ small arrays of 24 bytes each, about 24 MB of short-lived objects, against one 4 MB <code>int[]</code> queue.</p>`,
  template: {
    file: "practice/templates/m18-l3.java",
    varies: `<p>What varies: the <b>sources</b> (one vertex, every cell of one kind, every border cell in lesson 18.4), the <b>neighbour rule</b> (adjacency lists, four or eight offsets, generated states), <b>what you record</b> (distance, parent for the route, which source reached a vertex, the number of rounds) and <b>when to stop</b> (the target is polled, everything is reached, the queue is empty). Marking at discovery never varies.</p>`
  },
  trace: {
    widget: "graph", engine: "grid-bfs",
    input: { grid: ["S...#", ".##..", "....S", ".#.##", ".#.#."] },
    intro: `<p>A small concourse with two exits, marked S, and walls #. Both exits start in the queue at distance 0. Before each step, predict which cell leaves the queue and which open neighbour it discovers next (it tries up, down, left, right). Watch the queue's distances: they never decrease from front to back and never span more than two values, which is Lemma 2 of the proof. At the end, count the open cells that no exit can reach.</p>`,
    second: { input: { grid: ["S.#.", "....", "#..S"] }, columns: ["r", "c", "queue"],
      intro: `<p>Now run the same search by hand on this map, both S cells starting in the queue in reading order. Write one row each time a cell is polled and each time it discovers a neighbour: the cell (r, c) being processed and the queue afterwards, front first, as row,column pairs.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put a multi-source BFS in order and indent it",
    lines: [
      { code: "int[] dist = new int[n];", indent: 0 },
      { code: "Arrays.fill(dist, -1);", indent: 0 },
      { code: "ArrayDeque<Integer> queue = new ArrayDeque<>();", indent: 0 },
      { code: "for (int s : sources) {", indent: 0 },
      { code: "dist[s] = 0;", indent: 1 },
      { code: "queue.offer(s);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "while (!queue.isEmpty()) {", indent: 0 },
      { code: "int u = queue.poll();", indent: 1 },
      { code: "for (int v : adj.get(u)) {", indent: 1 },
      { code: "if (dist[v] == -1) {", indent: 2 },
      { code: "dist[v] = dist[u] + 1;", indent: 3 },
      { code: "queue.offer(v);", indent: 3 },
      { code: "}", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "queue.push(v);", indent: 3, defect: "wrong-technique", why: "push adds at the front of an ArrayDeque, so the newest vertex is polled next: depth-first order, and the distances are no longer shortest." },
      { code: "dist[v] = dist[u];", indent: 3, defect: "off-by-one", why: "Every discovered vertex would get distance 0; a neighbour is one step further than the vertex that discovers it." },
      { code: "queue.offer(sources[0]);", indent: 0, defect: "wrong-technique", why: "Starting from one source gives distances to that source, not to the nearest one (P0994#w3); every source must start in the queue." }
    ]
  },
  ladder: {
    warmup: ["P1091"],
    core: ["P0994", "P0542", "CSES1193"],
    stretch: ["P0934"],
    disguised: ["P1162"],
    deeper: [
      { title: "CSES 1194 Monsters (two multi-source searches race each other)", url: "https://cses.fi/problemset/task/1194" },
      { title: "CSES 1667 Message Route (BFS with the route printed)", url: "https://cses.fi/problemset/task/1667" }
    ]
  },
  bugs: [{ ref: "P0994#w1" }, { ref: "P0994#w3" }, { ref: "CSES1193#w3" }, { ref: "P0200#w1" }],
  whatIf: [
    { q: "What if some moves are free (cost 0) and the rest cost 1?", a: "A plain queue would poll a vertex reached by an expensive move before one reached for free. Use 0-1 BFS: a deque, free moves to the front and paid moves to the back, still O(V + E) (M20, 2290 and 1368)." },
    { q: "What if each step has its own positive cost, such as minutes between stations?", a: "The order of discovery is no longer the order of cost. Use Dijkstra with a PriorityQueue keyed by the cost so far and lazy deletion, O((V + E) log V) (M20)." },
    { q: "What if the graph is huge and implicit, with one source and one target?", a: "Search from both ends one layer at a time and stop when the frontiers meet: about 2·b^(d/2) states instead of b^d." },
    { q: "What if you must count how many shortest routes there are?", a: "Keep ways[v]; when polling u, add ways[u] to ways[v] for every neighbour v with dist[v] == dist[u] + 1 (discovered now or earlier in this layer). It stays O(V + E)." }
  ],
  contrast: {
    pattern: "dijkstra",
    text: `<p><b>BFS or Dijkstra?</b> Both take the closest waiting vertex next. With equal step costs, the order of discovery is the order of distance, so a plain queue is enough and every distance is final at discovery. With different costs, a vertex found early through an expensive edge may later be reached more cheaply, so the queue must be a priority queue keyed by cost, and a vertex is final only when it is polled. Many sources work for both: seed all of them at cost 0. Cue: "fewest steps, moves, minutes, changes" is BFS; "cheapest, shortest time, lowest fare" with edge costs is Dijkstra.</p>`
  }
};
