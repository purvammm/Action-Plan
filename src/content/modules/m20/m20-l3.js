// Lesson 20.3 · Dijkstra. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m20-l3/. The trace inputs were checked with the graph/dijkstra engine.
const SETTLED = [["s", 0, 40, 60], ["a", 3, 40, 150], ["b", 5, 150, 105]];
const FRONT = [["u", 7, 330, 40], ["y", 9, 330, 120], ["z", 12, 330, 200]];

export default {
  id: "m20-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m18-l3", "m12-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Dijkstra's algorithm finds the cheapest route from one station to every other station when no segment costs less than zero. It keeps settling the closest station that is not settled yet: every segment costs zero or more, so no detour through a station that is farther away can make that one cheaper. A priority queue hands over the closest candidate each time. When a cheaper route to a station turns up, the algorithm adds a new queue entry and simply ignores the old, out-of-date one when it comes out later.</p>`,
  analogy: {
    text: `<p>A delay announcement spreads through Rail Saathi's control rooms over telephone lines, each with a known delay in minutes. Every room passes the news on as soon as it hears it. A room hears it first along the fastest chain of calls, and once it has heard, no later chain can tell it any earlier. Dijkstra replays this spreading in order of arrival time: the room that hears next is always the one with the earliest arrival time not yet reached.</p>`,
    limit: `<p>The real news spreads along all lines at once with no queue; the algorithm only simulates it, and the simulation breaks if some line could deliver news before it was sent, which is what a negative edge would mean.</p>`
  },
  how: `<p><b>The setting.</b> A directed or undirected graph whose edges have weights w ≥ 0, and one source s. <code>dist[v]</code> is a tentative distance: the cost of the best route to v found so far, starting at 0 for s and ∞ (<code>Long.MAX_VALUE</code>) for the rest. <i>Relaxing</i> an edge u → v means: if <code>dist[u] + w &lt; dist[v]</code>, set <code>dist[v] = dist[u] + w</code> and remember u as v's parent.</p>
<p><b>The greedy rule.</b> Repeatedly take the vertex u with the smallest tentative distance among those not yet settled, declare <code>dist[u]</code> final (u is <i>settled</i>), and relax u's out-edges. Why can u be trusted? Any route from s to u has to leave the settled set somewhere, by an edge x → y with x settled and y not. The part up to y costs at least <code>dist[y]</code>, which is at least <code>dist[u]</code> because u was the smallest; the rest, from y to u, costs at least 0 because no weight is negative. So no route beats <code>dist[u]</code>. That last step, "the rest costs at least 0", is the only place where non-negative weights are used, and it is exactly what a negative edge breaks.</p>
<p><b>A <code>PriorityQueue</code> with lazy deletion.</b> Java's <code>PriorityQueue</code> has no "decrease key" operation, and <code>remove(Object)</code> scans the whole array, O(n). So when a relaxation improves v, offer a new entry <code>{dist[v], v}</code> and leave the old one where it is. When an entry <code>{d, u}</code> is polled with <code>d &gt; dist[u]</code>, a cheaper entry for u came out earlier: the entry is <i>stale</i>, and you skip it before scanning u's edges. Without that check the answer is still right, but a vertex with many stale entries is expanded again and again; the module lab's hub network shows 58 002 000 edge scans instead of 60 000. Store entries as <code>long[]{distance, vertex}</code> and order them with <code>Comparator.comparingLong(e -&gt; e[0])</code>, never by subtracting.</p>
<p><b>Stopping early.</b> If only one target matters, return its distance when it is <i>polled</i> with a current entry, not when it is first offered: an offer is only a candidate, and a cheaper route can still arrive (P1631#w4). Marking a vertex as final at offer time is the same mistake (P0743#w1). To print a route, follow <code>parent[]</code> back from the target and reverse.</p>
<p><b>Changing the cost of a route.</b> The proof needs one property: extending a route never makes it better. Sums of non-negative weights have it, and so do other costs. <i>Minimum effort</i> (1631): a route costs its largest single step, so relax with <code>Math.max(d, step)</code>. <i>Maximum probability</i> (1514): probabilities in [0, 1] multiply, and a product never grows along a route, so use a max-heap on probability (or weights −log p ≥ 0 with an ordinary min-heap). <i>Counting shortest routes</i> (1976): keep <code>ways[v]</code>; a strictly shorter route copies <code>ways[u]</code>, an equally short one adds it, modulo 10⁹ + 7, and distances need a <code>long</code>. <i>Network delay</i> (743): the answer is the largest finite distance, or −1 if some vertex stays at ∞.</p>
<p><b>Why negative edges break it.</b> In <code>NegativeEdge.java</code>, Ahmedabad → Vadodara costs ₹200, Ahmedabad → Surat ₹500, Vadodara → Mumbai ₹100, and Surat → Vadodara pays back ₹400 (weight −400). Vadodara is settled at 200 and Mumbai at 300 before Surat is even reached; Surat then offers Vadodara 100, too late for a version that never settles a vertex twice, which returns 300 although the true fare is 200. The lazy version of this lesson has no "settled" flag, so it pushes Vadodara again, settles it a second time and then fixes Mumbai: the answer is right, but the invariant "polled means final" is false, and the running-time bound goes with it. On the program's doubling family, k + 1 cities make the lazy version settle cities 2<sup>k</sup> times, 65 536 times for 17 cities. With a loop whose total is negative it never stops: after a million settles the program is still lowering the fare. Negative weights need Bellman–Ford (lesson 20.4), or a DP in topological order if the graph is a DAG (lesson 20.2).</p>`,
  diagrams: [
    {
      id: "greedy-proof", title: "Why the closest unsettled vertex is final",
      alt: "On the left, the settled set: s with distance 0, a with 3 and b with 5, all final. On the right, the unsettled vertices with tentative distances: u 7, y 9 and z 12. u has the smallest tentative distance, so Dijkstra settles it next. Any other route from s to u must leave the settled set by some edge into an unsettled vertex such as y, which already costs at least 9 when it gets there, at least as much as 7; the rest of that route, from y to u, cannot cost less than 0 because no weight is negative. So no route reaches u for less than 7.",
      svg: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
<rect class="c-mute" x="20" y="30" width="250" height="210" rx="14"/>
<text class="t-s" x="34" y="52">settled: final distances</text>
${SETTLED.map(([n, d, x, y]) => `<rect class="c-box" x="${x}" y="${y}" width="80" height="34" rx="6"/><text class="t" x="${x + 40}" y="${y + 22}" text-anchor="middle">${n} = ${d}</text>`).join("")}
${FRONT.map(([n, d, x, y]) => `<rect class="${n === "u" ? "c-hl" : "c-box"}" x="${x}" y="${y}" width="90" height="34" rx="6"/><text class="t" x="${x + 45}" y="${y + 22}" text-anchor="middle">${n}: ${d}</text>`).join("")}
<path class="ar" d="M 230 122 L 328 60"/><path class="ar" d="M 230 122 L 328 136"/><path class="ar-muted" d="M 120 180 L 328 214"/>
<path class="ar" d="M 375 120 C 410 100, 410 80, 380 76"/>
<text class="t-s" x="432" y="62">u is the smallest:</text>
<text class="t-s" x="432" y="80">settle it next</text>
<text class="t-s" x="432" y="140">a detour via y costs</text>
<text class="t-s" x="432" y="158">at least 9 + 0 &gt;= 7</text>
<text class="t-s" x="20" y="262">Only non-negative weights guarantee the "+ 0": the part of a route after it leaves the settled set.</text>
</svg>`
    },
    {
      id: "lazy-deletion", title: "Lazy deletion: the old entry stays and is skipped later",
      alt: "Three snapshots of the priority queue during the fare example. First, after Ahmedabad is settled: entries 120 Vadodara and 300 Surat. Second, after Vadodara is settled: Surat improves to 270, so a new entry 270 Surat is offered and the old entry 300 Surat stays in the queue, now stale; Indore 530 is also offered. Third, much later, the entry 300 Surat is polled, but dist of Surat is already 270, so d is greater than dist and the entry is skipped without scanning any edges.",
      svg: `<svg viewBox="0 0 620 205" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="26">after Ahmedabad</text>
<rect class="c-box" x="20" y="38" width="150" height="30" rx="6"/><text class="t" x="95" y="58" text-anchor="middle">120 Vadodara</text>
<rect class="c-box" x="20" y="74" width="150" height="30" rx="6"/><text class="t" x="95" y="94" text-anchor="middle">300 Surat</text>
<text class="t t-b" x="225" y="26">after Vadodara</text>
<rect class="c-hl" x="225" y="38" width="150" height="30" rx="6"/><text class="t" x="300" y="58" text-anchor="middle">270 Surat (new)</text>
<rect class="c-mute" x="225" y="74" width="150" height="30" rx="6"/><text class="t" x="300" y="94" text-anchor="middle">300 Surat (stale)</text>
<rect class="c-box" x="225" y="110" width="150" height="30" rx="6"/><text class="t" x="300" y="130" text-anchor="middle">530 Indore</text>
<text class="t t-b" x="430" y="26">later: poll 300 Surat</text>
<rect class="c-mute" x="430" y="38" width="170" height="30" rx="6"/><text class="t" x="515" y="58" text-anchor="middle">300 &gt; dist = 270</text>
<text class="t-s" x="430" y="90">skip it: no edges scanned</text>
<path class="ar" d="M 172 89 L 223 89"/><path class="ar" d="M 377 89 L 428 55"/>
<text class="t-s" x="20" y="172">PriorityQueue has no decrease-key, and remove(Object) is O(n). Offer a new entry instead,</text>
<text class="t-s" x="20" y="192">and test d &gt; dist[u] when an entry comes out. The queue holds at most E + 1 entries.</text>
</svg>`
    }
  ],
  example: {
    title: "Cheapest fares from Ahmedabad, and three experiments with negative edges",
    tabs: [
      { label: "FareDijkstra.java", file: "practice/examples/m20-l3/FareDijkstra.java",
        output: "city        fare  route\nAhmedabad      0  Ahmedabad\nVadodara     120  Ahmedabad -> Vadodara\nSurat        270  Ahmedabad -> Vadodara -> Surat\nMumbai       520  Ahmedabad -> Vadodara -> Surat -> Mumbai\nPune         640  Ahmedabad -> Vadodara -> Surat -> Mumbai -> Pune\nNashik       550  Ahmedabad -> Vadodara -> Surat -> Nashik\nIndore       530  Ahmedabad -> Vadodara -> Indore\nsettled in order: Ahmedabad, Vadodara, Surat, Mumbai, Indore, Nashik, Pune\npolls 8, stale entries skipped 1, improvements 7\n" },
      { label: "NegativeEdge.java", file: "practice/examples/m20-l3/NegativeEdge.java",
        output: "fare to Mumbai: textbook 300, lazy 200, Bellman-Ford 200\nthe lazy version settled 4 cities 6 times\ndoubling family (k + 1 cities, k(k + 1)/2 legs):\nk =  4:  10 legs, the lazy version settles     16 times, distances right: true\nk =  8:  36 legs, the lazy version settles    256 times, distances right: true\nk = 12:  78 legs, the lazy version settles   4096 times, distances right: true\nk = 16: 136 legs, the lazy version settles  65536 times, distances right: true\nnegative loop: stopped after 1000000 settles, dist[1] = -999993\n" }
    ],
    note: `<p>Run each with <code>java --source 21 FareDijkstra.java</code>. <b>FareDijkstra</b> runs the lesson's loop on seven cities and ten two-way segments. Cities are settled in increasing fare order, and Surat's first entry (₹300 directly from Ahmedabad) goes stale as soon as Vadodara offers ₹270, so 8 polls settle 7 cities. The parent array rebuilds every route. <b>NegativeEdge</b> is the counterexample of the lesson, then the doubling family, where city 0 reaches city i for 4<sup>i</sup> and city i reaches every lower city j for 4<sup>j</sup> − 4<sup>i</sup> − 2<sup>i</sup>: each set of higher cities that a route passes gives a different, cheaper fare, and the queue discovers them one at a time. Bellman–Ford confirms every distance. The last line runs the lazy version on a loop worth −2 and stops it after a million settles.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Dijkstra from vertex 0 on the one-way edges <code>0→1 (7), 0→2 (3), 2→1 (2), 1→3 (2), 2→3 (8), 3→4 (1), 2→4 (9)</code>, with lazy deletion and ties broken by the smaller vertex. How many polled entries are skipped as stale?</p>`,
      answer: "3", accept: ["3", "three"],
      explain: `<p>Polling 0 offers {7, 1} and {3, 2}. Polling 2 (3) improves 1 to 5, 3 to 11 and 4 to 12, so {7, 1} is now stale. Polling 1 (5) improves 3 to 7, making {11, 3} stale; {7, 1} comes out next and is skipped. Polling 3 (7) improves 4 to 8, making {12, 4} stale. Then 4 (8) is settled, and {11, 3} and {12, 4} are skipped: three stale entries. <code>SettleOrder.java</code> prints <code>dist = [0, 5, 3, 7, 8], stale entries skipped: 3</code>.</p>` },
    { type: "fixbug", q: `<p>Distances are <code>long</code>, and some reach 3 · 10⁹. With this comparator, a queue holding <code>{0, 1}</code> and <code>{3000000000, 2}</code> polls the far entry first. Write the correct line.</p>`,
      code: "PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> (int) (a[0] - b[0]));",
      answer: "PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));",
      accept: ["PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));", "new PriorityQueue<>(Comparator.comparingLong(e -> e[0]))", "Comparator.comparingLong(e -> e[0])", "PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0]));", "(a, b) -> Long.compare(a[0], b[0])"],
      explain: `<p>3 000 000 000 − 0 is fine as a <code>long</code>, but the cast to <code>int</code> keeps only the low 32 bits, −1 294 967 296, so the comparator says the far entry is smaller. <code>ComparatorBug.java</code> prints <code>buggy: first poll has distance 3000000000</code> and <code>fixed: first poll has distance 0</code>. <code>Comparator.comparingLong</code> or <code>Long.compare</code> compares without subtracting.</p>` },
    { type: "choose", q: `<p>Which of these can Dijkstra solve with at most a one-line change to the relaxation?</p>`,
      options: [
        { t: "The route whose largest single climb is as small as possible", ok: true, why: "The cost of a route is the maximum of its steps, and extending a route never lowers that maximum, so the greedy proof still works with Math.max(d, step) (Path With Minimum Effort, 1631)." },
        { t: "The cheapest fare when some legs pay a cashback larger than their fare", ok: false, why: "Those legs have negative weights, and a settled city can still be undercut (NegativeEdge.java). Use Bellman–Ford." },
        { t: "The longest route that never repeats a station", ok: false, why: "With max instead of min, extending a route makes it better, so the closest-first rule proves nothing; the longest simple path is NP-hard in general." },
        { t: "The most reliable route, where one link has a reliability factor of 1.2", ok: false, why: "A factor above 1 lets a longer route become better than a shorter one, which is a negative weight after taking −log." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m20-l3/SettleOrder.java", run: true, output: "dist = [0, 5, 3, 7, 8], stale entries skipped: 3\n" },
    { file: "practice/examples/m20-l3/ComparatorBug.java", run: true, output: "buggy: first poll has distance 3000000000\nfixed: first poll has distance 0\n" }
  ],
  mistakes: [
    { mistake: `<p>Treating a vertex as final when it is first offered (a visited flag set at push time).</p>`,
      fix: `<p>The first route found to a vertex is not necessarily the cheapest; later relaxations can still improve it (P0743#w1, CSES1671#w3). A vertex is final only when an entry for it is polled with <code>d == dist[u]</code>.</p>` },
    { mistake: `<p>Returning as soon as the target is offered.</p>`,
      fix: `<p>Same mistake at the target (P1631#w4): wait until the target is polled with a current entry. Returning at that moment is a valid early exit.</p>` },
    { mistake: `<p>Leaving out the stale check <code>if (d &gt; dist[u]) continue;</code>.</p>`,
      fix: `<p>The distances stay right, but every stale entry re-scans its vertex's edges. On a hub improved 50 000 times with 10⁵ edges out, that is about 5 · 10⁹ scans (CSES1671#w2); random tests rarely show it.</p>` },
    { mistake: `<p><code>int</code> distances, or a comparator that subtracts.</p>`,
      fix: `<p>10⁵ edges of 10⁹ give distances near 10¹⁴, which overflow an <code>int</code> and wrap negative (CSES1671#w1). Use <code>long[]</code> and <code>Comparator.comparingLong</code>.</p>` },
    { mistake: `<p>Sizing the arrays <code>n</code> when vertices are numbered 1 to n, or reporting a vertex that was never reached as if it were.</p>`,
      fix: `<p>Allocate n + 1 slots for 1-based labels (P0743#w3), and check for <code>Long.MAX_VALUE</code> before using a distance: Network Delay Time must return −1 when some node is unreachable (P0743#w2).</p>` }
  ],
  production: `<p>Link-state routing protocols run Dijkstra on every router. In OSPF each router keeps a database of the network's links and computes a shortest-path tree with itself as the root using Dijkstra's algorithm, as RFC 2328 describes in section 16.1; on ties it keeps every next hop, which is how equal-cost multipath routing spreads traffic. IS-IS works the same way. Road and journey planners cannot afford a plain Dijkstra over a whole continent for every query, so they preprocess: OSRM, an open-source routing engine for OpenStreetMap data, offers two pipelines, Contraction Hierarchies and Multi-Level Dijkstra, both of which shrink the part of the graph a query explores; OpenTripPlanner routes on streets with a generalised-cost A*, a Dijkstra guided by an estimate of the remaining distance. The engineering trade-offs are the ones in this lesson: what the weights mean (time, money, a weighted mix), whether they can change between queries, and how much preprocessing a faster query is worth. Rail Saathi's fare search is the worked example at a larger scale, with fares that never go below zero.</p>`,
  deeper: `<p><b>Decrease-key or lazy deletion.</b> With a heap that supports decrease-key, every vertex is in the queue at most once; Fibonacci heaps give O(E + V log V) in theory, but their constants are large, and binary heaps with lazy deletion usually win in practice. In Java, a <code>TreeSet</code> of <code>{distance, vertex}</code> pairs (with the vertex as a tie-break, or equal distances collapse) can remove the old entry in O(log V); the module lab measures it against lazy deletion on the same networks.</p>
<p><b>Dense graphs.</b> When E is close to V², the heap is pure overhead: keep <code>dist</code> and a <code>settled</code> array and find the minimum by scanning, O(V²) in total, which beats O(V² log V).</p>
<p><b>A* and potentials.</b> A* runs Dijkstra on the reduced weights w(u, v) + h(v) − h(u), where h estimates the distance to the target. If h never overestimates and satisfies h(u) ≤ w(u, v) + h(v), the reduced weights are non-negative and the proof still holds, while the search heads towards the target. Johnson's algorithm uses the same reweighting with potentials from one Bellman–Ford run, so that Dijkstra can then run from every vertex of a graph with negative edges but no negative cycle.</p>
<p><b>Small integer weights.</b> With weights from 0 to C, a bucket queue (Dial's algorithm) replaces the heap: an array of C + 1 lists indexed by distance modulo C + 1, O(E + V · C). Lesson 20.4's 0-1 BFS is the case C = 1 with a deque.</p>
<p><b>Ties and counting.</b> The vertices are settled in non-decreasing distance order, which is a topological order of the shortest-path DAG (the edges with <code>dist[u] + w == dist[v]</code>). That is why counting shortest routes can be done during the run, as long as zero-weight edges are absent or handled with care.</p>`,
  interview: {
    answer: `<p>"Since all the weights are non-negative, I'd use Dijkstra. I keep dist, initialised to infinity except zero at the source, and a priority queue of distance-and-vertex pairs ordered by distance. Each time I poll the smallest entry; if its distance is larger than dist of that vertex, it's stale and I skip it, otherwise that vertex is settled and I relax its edges, pushing a new entry for every improvement. Java's PriorityQueue has no decrease-key, so lazy deletion is the standard approach. The invariant is that a vertex polled with a current entry has its final distance: any other route has to leave the settled set through some vertex whose distance is already at least as large, and the rest of that route can't be negative. Each edge is relaxed once and the heap holds at most E plus one entries, so it's O((V + E) log V) time and O(V + E) space, with long distances to avoid overflow. For Network Delay Time I'd return the largest distance, or minus one if any node is still at infinity."</p>`,
    followups: [
      { q: "Why not BFS?", a: "BFS settles vertices in order of the number of edges, which equals the cost only when every edge costs the same. With different weights, a route with more but cheaper edges can win; Dijkstra is BFS with the queue ordered by cost." },
      { q: "What if some edges are negative?", a: "Then the proof fails: the part of a route after it leaves the settled set can be negative, so a settled vertex can be undercut. I'd use Bellman–Ford, O(VE), which also detects negative cycles, or a DP in topological order if the graph has no cycles." }
    ]
  },
  recall: {
    line: "Non-negative weights: poll the closest entry, skip it if d > dist[u] (stale), else relax and offer every improvement; final when polled, never when pushed; long[] entries with comparingLong; O((V + E) log V); negative edges break the proof.",
    cards: [
      { front: "Which cue points to Dijkstra rather than BFS?", back: "Shortest, cheapest or fastest from one source with different non-negative weights (fares, minutes, efforts, probabilities ≤ 1). Equal weights: BFS. Weights 0 and 1: 0-1 BFS. Negative weights: Bellman–Ford." },
      { front: "Dijkstra's invariant with lazy deletion?", back: "A polled entry {d, u} with d == dist[u] is final; entries with d > dist[u] are stale and skipped; for every unsettled v, dist[v] is the best route whose earlier vertices are all settled." },
      { front: "Cost of Dijkstra with a binary heap, and why?", back: "O((V + E) log V): each edge is relaxed once, each improvement offers one entry (at most E + 1 entries), and each offer or poll costs O(log E) = O(log V)." },
      { front: "Two Java traps in Dijkstra?", back: "int distances overflow (10⁵ × 10⁹): use long[]. A comparator that subtracts, (a, b) -> (int) (a[0] - b[0]), misorders large distances: use Comparator.comparingLong." },
      { front: "Why do negative edges break Dijkstra?", back: "The proof assumes the rest of a route after it leaves the settled set costs ≥ 0. A negative edge can undercut a settled vertex: Mumbai settles at 300, then a −400 leg makes it 200." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Dijkstra on sparse graphs (priority queue versions)", url: "https://cp-algorithms.com/graph/dijkstra_sparse.html" },
    { title: "Java SE 21 API: PriorityQueue (costs of offer, poll and remove(Object))", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" },
    { title: "RFC 2328, OSPF Version 2, section 16.1: calculating the shortest-path tree", url: "https://www.rfc-editor.org/rfc/rfc2328" }
  ],
  quick: [
    { type: "single", q: "An entry {9, 4} is polled, and dist[4] is 7. What does the lazy-deletion loop do?",
      options: [
        { t: "Skips it: a cheaper entry for vertex 4 was polled earlier, so this one is stale", ok: true, why: "dist[4] dropped to 7 after this entry was offered, so vertex 4 has already been settled with 7." },
        { t: "Relaxes the edges of vertex 4 using 9", ok: false, why: "That repeats work and can only offer routes that are worse than the ones offered from 7." },
        { t: "Sets dist[4] back to 9", ok: false, why: "Distances only ever fall; 7 is a real route and better." },
        { t: "Throws, because the queue is corrupted", ok: false, why: "Stale entries are expected: they are how lazy deletion replaces decrease-key." }
      ] },
    { type: "short", q: "A graph has V = 10⁵ vertices and E = 2 · 10⁵ edges. At most how many entries can the lazy-deletion queue receive in one run? (write it as a number or as E + 1)",
      answers: ["200001", "200 001", "E + 1", "e+1", "2*10^5 + 1", "2·10⁵ + 1"], why: "One entry for the source plus at most one per successful relaxation, and each edge is relaxed once, when its tail is settled." },
    { type: "single", q: "Where exactly does the correctness proof of Dijkstra use the fact that weights are non-negative?",
      options: [
        { t: "To say that the part of a route after it leaves the settled set costs at least 0", ok: true, why: "That is what lets dist[y] ≥ dist[u] bound the whole detour; a negative edge after y breaks it." },
        { t: "To make sure the priority queue never holds two entries for one vertex", ok: false, why: "Lazy deletion holds duplicates by design, with or without negative weights." },
        { t: "To guarantee that every vertex is reachable", ok: false, why: "Reachability has nothing to do with the signs of the weights." },
        { t: "To avoid integer overflow in dist[u] + w", ok: false, why: "Overflow is a type question (long), not a sign question." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Cheapest\", \"shortest\", \"fastest\", \"minimum time for a signal to reach all nodes\" from one source, with different non-negative weights",
      "Weights are fares, minutes, distances or efforts that can never be negative",
      "\"Minimise the largest step\" or \"maximise a product of probabilities\": a route cost that never improves when extended",
      "\"Number of shortest routes\" modulo 10⁹ + 7",
      "Up to about 10⁵ vertices and 2 · 10⁵ edges: (V + E) log V fits easily"
    ],
    not: [
      "Not when every edge costs the same: BFS is simpler and O(V + E) (lesson 18.3)",
      "Not when weights are only 0 and 1: 0-1 BFS with a deque, O(V + E) (lesson 20.4)",
      "Not with negative weights: Bellman–Ford (lesson 20.4), or a DP in topological order if the graph is a DAG (lesson 20.2)",
      "Not when the number of edges on the route is limited (\"at most k stops\"): Bellman–Ford rounds or states (lessons 20.4 and 18.5)"
    ]
  },
  idea: "Settle the unsettled vertex with the smallest tentative distance, which nothing can undercut when weights are non-negative, then relax its edges; a heap with lazy deletion finds that vertex in O(log V).",
  invariant: "// an entry {d, u} polled with d == dist[u] is final: u is settled;\n// for every unsettled v, dist[v] = cheapest route to v whose earlier vertices are all settled;\n// an entry with d > dist[u] is stale and is skipped",
  correctness: `<p><b>Claim</b> (loop invariant, by induction on the number of settled vertices): every settled vertex has its true distance δ, and for every unsettled v, <code>dist[v]</code> is the cheapest route to v whose vertices before v are all settled (∞ if none).</p>
<p><i>Initialisation:</i> nothing is settled; <code>dist[s] = 0</code> is the empty route, every other value is ∞, and the queue holds {0, s}.</p>
<p><i>Maintenance:</i> let the next current entry be {d, u}, the smallest among unsettled vertices (stale entries are skipped and change nothing). Take any route P from s to u, and let y be its first unsettled vertex (y may be u itself). The part of P up to y uses only settled vertices before y, so it costs at least <code>dist[y]</code>, and <code>dist[y] ≥ dist[u]</code> because u had the smallest entry. The rest of P, from y to u, costs at least 0 because every weight is non-negative. So P costs at least <code>dist[u]</code>, and <code>dist[u]</code> is itself a real route, hence <code>dist[u] = δ(u)</code>. Settling u and relaxing its out-edges restores the second half of the invariant: the cheapest route to v through settled vertices either avoids u (unchanged) or ends with the edge u → v, which the relaxation just considered. Every improvement offers a new entry, so each unsettled reachable vertex always has a current entry in the queue.</p>
<p><i>Termination:</i> each vertex is settled at most once (later entries for it are stale, because <code>dist</code> never falls after settling), so the loop ends when the queue is empty, after at most E + 1 polls. Every reachable vertex has been settled with its true distance; the others stay at ∞.</p>`,
  cost: `<p><b>Relaxations:</b> each vertex is settled once, and its out-edges are scanned then, so there are E relaxations in total (2E for an undirected graph stored both ways). <b>Queue:</b> one entry for the source and at most one per successful relaxation: at most E + 1 entries, each <code>offer</code> and <code>poll</code> O(log(E + 1)) on <code>PriorityQueue</code>'s binary heap, and log E ≤ 2 log V. Stale polls cost O(log E) each and scan nothing. <b>Total:</b> O((V + E) log V) time; O(V + E) space for the adjacency lists, <code>dist</code>, <code>parent</code> and the queue. <b>Java details:</b> a <code>long[]{d, v}</code> entry is a small array object, about 32 bytes, so 2 · 10⁵ entries cost a few megabytes; <code>remove(Object)</code> would be O(n) per call, which is why lazy deletion is used. Without the stale check a vertex is expanded once per stale entry: the hub network of the module lab makes 58 002 000 edge scans instead of 60 000.</p>`,
  template: {
    file: "practice/templates/m20-l3.java",
    varies: `<p>What varies between problems: how the <b>graph</b> is built (1-based labels, directed or undirected, a grid whose cells are vertices); the <b>cost combination</b> in the relaxation (<code>d + w</code>, <code>Math.max(d, step)</code>, a product of probabilities with a max-heap); the <b>stopping rule</b> (all vertices, or return when the target is polled); and the <b>answer</b>: one distance, the largest distance or −1, a route from <code>parent[]</code>, or a count of shortest routes kept beside <code>dist</code>.</p>`
  },
  trace: {
    widget: "graph", engine: "dijkstra",
    input: { n: 5, edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]], directed: false, source: 0 },
    intro: `<p>Five stations joined by two-way segments, with fares in hundreds of rupees. Before each step, predict which entry <code>pq.poll()</code> returns, whether it is stale or settles its vertex, and what <code>dist[v]</code> becomes after each relaxation. Watch two entries go stale: one for station 1 and one for station 3. Ties in the queue are broken by the smaller vertex.</p>`,
    second: { input: { n: 5, edges: [[0, 1, 2], [0, 2, 6], [1, 2, 3], [1, 3, 8], [2, 3, 1], [3, 4, 2], [2, 4, 7]], directed: true, source: 0 },
      columns: ["u", "d", "pq"],
      intro: `<p>Now a one-way network by hand, without the visualiser. Write a row after every poll and after every relaxation that improves a distance: the vertex u being processed, the distance d of its polled entry, and the whole queue as sorted <code>[distance, vertex]</code> pairs. Mark each row where the polled entry is stale (d is larger than the distance already final for u). Check: three entries go stale, and the final distances are 0, 2, 5, 6 and 8.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put Dijkstra with lazy deletion in order and indent it",
    lines: [
      { code: "long[] dist = new long[n];", indent: 0 },
      { code: "Arrays.fill(dist, Long.MAX_VALUE);", indent: 0 },
      { code: "dist[src] = 0;", indent: 0 },
      { code: "PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));", indent: 0 },
      { code: "pq.offer(new long[]{0, src});", indent: 0 },
      { code: "while (!pq.isEmpty()) {", indent: 0 },
      { code: "long[] top = pq.poll();", indent: 1 },
      { code: "long d = top[0]; int u = (int) top[1];", indent: 1 },
      { code: "if (d > dist[u]) continue;", indent: 1 },
      { code: "for (int[] e : adj.get(u)) {", indent: 1 },
      { code: "if (d + e[1] < dist[e[0]]) {", indent: 2 },
      { code: "dist[e[0]] = d + e[1];", indent: 3 },
      { code: "pq.offer(new long[]{dist[e[0]], e[0]});", indent: 3 },
      { code: "}", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (d >= dist[u]) continue;", indent: 1, defect: "off-by-one", why: "A current entry has d == dist[u], so this skips every entry, starting with the source's {0, src}: nothing is ever relaxed." },
      { code: "PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> (int) (a[0] - b[0]));", indent: 0, defect: "overflow", why: "The difference of two long distances is cut to 32 bits, so distances that differ by more than 2³¹ − 1 come out in the wrong order." },
      { code: "settled[e[0]] = true;", indent: 3, defect: "visited", why: "Marking a vertex final when it is offered blocks later, cheaper routes to it (P0743#w1)." }
    ]
  },
  ladder: {
    warmup: ["CSES1671"],
    core: ["P0743", "P1514"],
    stretch: ["P1976", "P0778"],
    disguised: ["P1631"],
    deeper: [
      { title: "CSES 1195 Flight Discount (Dijkstra over states: coupon used or not)", url: "https://cses.fi/problemset/task/1195" },
      { title: "CSES 1196 Flight Routes (the k cheapest routes: settle each vertex up to k times)", url: "https://cses.fi/problemset/task/1196" },
      { title: "CSES 1202 Investigation (count, fewest and most flights among cheapest routes)", url: "https://cses.fi/problemset/task/1202" }
    ]
  },
  bugs: [{ ref: "P0743#w1" }, { ref: "P0743#w2" }, { ref: "CSES1671#w1" }, { ref: "CSES1671#w2" }],
  whatIf: [
    { q: "What if a few edges have negative weights?", a: "The greedy proof fails, and NegativeEdge.java shows a wrong fare (300 instead of 200) for the version that never settles twice and exponential work for the lazy one. Use Bellman–Ford, O(VE), or a DP in topological order if the graph has no cycles." },
    { q: "What if every weight is 0 or 1?", a: "The queue only ever holds two distances, d and d + 1, so a deque replaces the heap: 0-1 BFS, O(V + E) (lesson 20.4). If every weight is 1, plain BFS." },
    { q: "What if the graph is complete, with V = 2 000 and E ≈ 4 · 10⁶?", a: "The heap adds a log factor to 4 · 10⁶ relaxations for nothing. Use the array version: scan dist for the closest unsettled vertex, V times, O(V²) = 4 · 10⁶ steps." },
    { q: "What if a route may use at most k edges?", a: "The closest-first order no longer respects the limit: a cheap route with too many edges can block a dearer one with few. Run Bellman–Ford for k rounds, or Dijkstra over (vertex, edges used) states (lessons 20.4 and 18.5)." }
  ],
  contrast: {
    pattern: "graph-traversal",
    text: `<p><b>BFS or Dijkstra?</b> Both grow a frontier from one source and settle each vertex once. BFS settles in order of the number of edges, so its first arrival is the shortest only when every edge costs the same; Dijkstra settles in order of cost, which needs a priority queue and non-negative weights. Cue: "fewest moves, steps or stops" with no costs means BFS; any fares, times or lengths that differ mean Dijkstra; costs of only 0 and 1 sit in between (0-1 BFS). Running BFS on weighted edges is a classic wrong answer: in P2290#w1 the first route found to the corner passes an obstacle while a free route exists.</p>`
  }
};
