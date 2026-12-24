// Module 20 · Ordering, shortest paths and spanning trees: module-level content. The lessons live in
// m20-l1.js … m20-l6.js next to this file; the Phase 4 checkpoint (m20-cp) is defined in the outline
// and run by the Session screen. Lab outputs were recorded with Java 21.0.13 on the judge-style
// package the build writes to labs/m20/CSES1671/ (the stub, the reference solution and two planted
// bugs, the verified wrong versions CSES1671#w2 and #w1) and on labs/m20/RouteWork.java. The page never
// names the techniques of the two timed checkpoint problems; the five written scenarios are about
// choosing a shortest-path algorithm, and their model answers follow lesson 20.4's table.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ bash run-tests.sh
FAIL  01               34 ms
      first difference at token 1: expected 0, got (end of output)
FAIL  02               35 ms
      first difference at token 1: expected 0, got (end of output)
...
FAIL  09               37 ms
      first difference at token 1: expected 0, got (end of output)
FAIL  10               35 ms
FAIL  11               36 ms
FAIL  12               38 ms

0 of 12 tests passed. Paste this line into the course page:
RESULT CSES1671 s1ed0jhj 0/12 000000000000 1obx2yn`;
const GOOD_RUN = `$ bash run-tests.sh
PASS  01               46 ms
PASS  02               43 ms
PASS  03               45 ms
PASS  04               42 ms
PASS  05               44 ms
PASS  06               46 ms
PASS  07               44 ms
PASS  08               44 ms
PASS  09               45 ms
PASS  10              265 ms
PASS  11              244 ms
PASS  12              208 ms

12 of 12 tests passed. Paste this line into the course page:
RESULT CSES1671 s1ed0jhj 12/12 111111111111 0xkbgcr`;
const NOSKIP_RUN = `$ bash run-tests.sh
PASS  01               47 ms
...
PASS  09               44 ms
PASS  10              257 ms
PASS  11              214 ms
TLE   12             2019 ms
      stopped after 2 s (time limit)

11 of 12 tests passed. Paste this line into the course page:
RESULT CSES1671 s1ed0jhj 11/12 111111111110 0xabuns`;
const INT_RUN = `$ bash run-tests.sh
PASS  01               42 ms
PASS  02               43 ms
PASS  03               44 ms
FAIL  04               42 ms
      first difference at token 4: expected 3000000000, got -1294967296
PASS  05               43 ms
...
PASS  09               44 ms
FAIL  10              365 ms
FAIL  11              229 ms
PASS  12              216 ms

9 of 12 tests passed. Paste this line into the course page:
RESULT CSES1671 s1ed0jhj 9/12 111011111001 06z7xze`;
const WORK_RUN = `$ java --source 21 RouteWork.java
Cheapest fares from city 0: n = 20000 cities, m = 60000 flights, seed 20
network  method         polls/rounds     edge scans        ms
random   lazy + skip           24270          60000        12
random   lazy, no skip         24270          72414         8
random   TreeSet               20000          60000        17
random   Bellman-Ford             12         720000         4
chain    lazy + skip           20000          60000         2
chain    lazy, no skip         20000          60000         2
chain    TreeSet               20000          60000         7
chain    Bellman-Ford          10004      600240000      3159
hub      lazy + skip           31988          60000         5
hub      lazy, no skip         31988       58002000       177
hub      TreeSet               20000          60000        16
hub      Bellman-Ford              4         240000         1
All four methods found the same distances on every network.`;

// The five scenarios of the checkpoint's written part, shared with the Session screen.
const CHECKPOINT_SCENARIOS = [
  { q: `The Rail Saathi app shows, for the station the user is standing at, the fewest segments needed to reach each of the network's 12 000 stations, which are joined by 40 000 two-way segments. Every segment has a length in kilometres, but the screen counts segments, not kilometres.`,
    a: `<b>BFS from the user's station.</b> The question counts segments, so every edge has the same weight and the kilometres are irrelevant; BFS layers are exactly the distances (lesson 18.3), in O(V + E) = 52 000 steps. Dijkstra on kilometres would answer a different question, and Dijkstra with weight 1 is correct but adds a heap and a log factor for nothing.` },
  { q: `A booking request asks for the cheapest fare between two given stations on a network of 8 000 stations and 30 000 one-way segments. Fares are whole rupees from ₹0, for segments a season pass covers, up to ₹2 500.`,
    a: `<b>Dijkstra from the source, returning when the target is polled.</b> One source, and every weight is non-negative; zero fares are allowed, because the proof only needs "no weight below 0". O((V + E) log V) is about 38 000 × 13 heap steps. Not 0-1 BFS, because fares take many values; not BFS, because the segment count is not the cost; Bellman–Ford would be O(V · E) = 2.4 · 10⁸ per request.` },
  { q: `A freight yard is mapped as a 1 000 × 1 000 grid. A shunting engine moves up, down, left or right; moving into a cell with laid track is free, and moving into a cell without track costs one crew shift to lay it. Find the fewest shifts from the shed to the loading bay.`,
    a: `<b>0-1 BFS with an <code>ArrayDeque</code>.</b> Every move costs 0 or 1, so a deque that takes 0-moves at the front and 1-moves at the back keeps the order a heap would give, in O(V + E): 10⁶ cells and about 4 · 10⁶ moves, generated on the fly. Plain BFS is wrong, because it counts moves, not shifts; Dijkstra is correct but pays O(log V) per step for nothing.` },
  { q: `Partner cashback makes the net cost of some legs negative, and the scheme guarantees that no loop of legs earns money. A promotional ticket allows at most 3 legs. Find the cheapest net cost from Delhi to each of 500 cities over 4 000 one-way legs, using such a ticket.`,
    a: `<b>Bellman–Ford with exactly 3 rounds, each reading a copy of the previous round.</b> Negative weights rule out Dijkstra, and the 3-leg limit is the k-rounds view: after round k, a city's value is the cheapest net cost with at most k legs. O(k · E) = 12 000 relaxations. Relaxing in place would let one round chain several legs and break the limit; Dijkstra fails on the negative legs and ignores the limit anyway; the graph may have cycles, so a DP in topological order does not apply.` },
  { q: `The yearly printed fare chart lists the cheapest fare between every pair of 250 stations in Gujarat. All fares are positive, the chart is rebuilt once a year, and the code should be short enough to review in five minutes.`,
    a: `<b>Floyd–Warshall.</b> All pairs, V = 250: V³ ≈ 1.6 · 10⁷ updates in three nested loops with k outermost, and a 250 × 250 table of 62 500 entries. It is the shortest correct code for all pairs and runs once a year. Dijkstra from each of the 250 stations is also correct and fine at this size, but longer; Bellman–Ford from each station would be O(V² · E), far slower.` }
];

export default {
  checkpointScenarios: CHECKPOINT_SCENARIOS,
  id: "m20",

  intro: `<p>Module 18 found routes when every move counts the same, and module 19 grouped what is connected. This module adds direction and weight, the two things that make most real networks interesting, and the judgement to choose among the tools that handle them. Lesson 20.1 orders tasks that depend on each other, with Kahn's algorithm and with the DFS finishing order, proves both, and connects them to the build tools you use every day. Lesson 20.2 turns that order into a DP: longest paths, earliest starts, critical paths and route counts, including DAGs that hide in grids. Lesson 20.3 is Dijkstra with a <code>PriorityQueue</code> and lazy deletion, its greedy invariant and proof, and a counterexample that shows exactly where negative edges break it. Lesson 20.4 covers the other shortest-path tools, 0-1 BFS, Bellman–Ford with its k-rounds view and negative-cycle check, and Floyd–Warshall, and ends with the table that chooses among them. Lesson 20.5 builds minimum spanning trees with Kruskal and Prim and proves them with the cut property. Lesson 20.6 practises the step that comes before every algorithm: turning a statement about trains, coupons, depots or currencies into the right graph.</p>
<p>Two practice sessions sit between the lessons. After lesson 20.3, <a href="#/problem/CSES1671">Shortest Routes I</a> runs judge-style with fast input in Java, followed by <a href="#/problem/P0210">Course Schedule II</a>. After lesson 20.6, pick two of <a href="#/problem/P1631">Path With Minimum Effort</a>, <a href="#/problem/CSES1197">Cycle Finding</a> and <a href="#/problem/RS19">Fewest Changes</a>, a Rail Saathi problem. The lab runs Shortest Routes I end to end on your machine, plants two real bugs, and then counts the work of four shortest-path methods on three networks built to tell them apart.</p>
<p><b>The Phase 4 checkpoint.</b> The module, and Phase 4, ends with the checkpoint, a session of about 60 minutes plus the review block and a two-minute recorded explanation. First come two unseen Rail Saathi problems on one 45-minute clock, judge-style, reading standard input and writing standard output. They can draw on anything in Phase 4, modules 18 to 20, and like interview questions they do not say which technique they need, so read each statement and its constraints in full, decide what the vertices and edges are, and write the technique with the cue that chose it in one line before you code. Then comes a 15-minute written part, described below: the shortest-path algorithm for five scenarios, each with its reasons. Passing completes Phase 4.</p>
<p><b>The 15-minute written choice, precisely.</b> For each scenario, write three lines without running anything: the algorithm; the property of the weights or of the question that decides it, with the cost for the sizes given; and why the most tempting alternative is wrong or worse. The part passes when at least four choices are right and every reason names the deciding property, not just the algorithm.</p>
<ol>${CHECKPOINT_SCENARIOS.map(x => `<li>${x.q}</li>`).join("")}</ol>
<p>Write your own answers before you look. Check yourself: five different algorithms are not required, but every reason must mention the weights (equal, 0 or 1, non-negative, negative) or the question (one source, an edge limit, all pairs), and every cost must use the numbers in the scenario.</p>
<details class="disclosure"><summary>Show the model answers</summary>
<ol>${CHECKPOINT_SCENARIOS.map(x => `<li>${x.a}</li>`).join("")}</ol>
</details>`,

  objectives: [
    "Turn dependency rules into a directed graph with the right edge direction, produce a topological order with Kahn's algorithm or the DFS finishing order, detect and report a cycle, and prove both methods correct.",
    "Compute longest paths, earliest starts, critical paths and route counts in a topological order, and recognise DAGs hidden in grids, timetables and index order.",
    "Implement Dijkstra in Java 21 with a PriorityQueue and lazy deletion, prove its greedy invariant, and show with a counterexample why negative edges break it.",
    "Choose between BFS, 0-1 BFS, Dijkstra, Bellman–Ford (with its k-rounds view and negative-cycle check) and Floyd–Warshall from the weights and the question, and give each one's cost for the sizes in a statement.",
    "Build a minimum spanning tree with Kruskal and union-find or with Prim and a heap, and justify every greedy step with the cut property.",
    "Model a statement as a graph, with states, layers, virtual or reversed parts, logarithms, split vertices or events, and argue that the model keeps the cost of every journey."
  ],

  quiz: [
    { type: "single", q: "Edges 0 → 2, 1 → 2, 2 → 3 and 1 → 3, where u → v means u comes before v. Which list is a topological order?",
      options: [
        { t: "1, 0, 2, 3", ok: true, why: "Every edge points forwards: 0 and 1 come before 2, and 2 and 1 come before 3." },
        { t: "0, 2, 1, 3", ok: false, why: "1 → 2 points backwards: 2 is placed before its prerequisite 1." },
        { t: "2, 0, 1, 3", ok: false, why: "2 comes before both of its prerequisites." },
        { t: "0, 1, 3, 2", ok: false, why: "2 → 3 points backwards." }
      ] },
    { type: "multi", q: "Which of these correctly detect a cycle in a directed graph?",
      options: [
        { t: "Kahn's algorithm outputs fewer than n vertices", ok: true, why: "The vertices left all wait for each other, and a backwards walk among them must repeat a vertex." },
        { t: "A three-colour DFS meets an edge to a grey vertex", ok: true, why: "A grey vertex is on the current path, so the edge closes a cycle (lesson 20.1)." },
        { t: "Union-find meets an edge whose ends already share a root", ok: false, why: "That detects cycles in undirected graphs; the diamond 0 → 1, 0 → 2, 1 → 3, 2 → 3 triggers it without any directed cycle." },
        { t: "A DFS meets an edge to any vertex it has visited before", ok: false, why: "A finished (black) vertex can be reached twice without a cycle, as in the same diamond (P0207#w1)." }
      ] },
    { type: "short", q: "A DAG has the edges 0 → 1, 0 → 2, 1 → 2, 1 → 3, 2 → 3 and 3 → 4. How many different routes lead from 0 to 4? (a number)",
      answers: ["3", "three"], why: "In topological order: ways[1] = 1, ways[2] = ways[0] + ways[1] = 2, ways[3] = ways[1] + ways[2] = 3, and ways[4] = ways[3] = 3. The routes are 0-1-3-4, 0-2-3-4 and 0-1-2-3-4." },
    { type: "single", q: "In Longest Increasing Path in a Matrix, why may you process the cells in increasing order of their values?",
      options: [
        { t: "Every move goes to a strictly larger value, so every cell a path can come from is processed earlier: the sorted order is a topological order", ok: true, why: "That is all a DP order needs; equal values share no edge, so their relative order does not matter." },
        { t: "Cells with larger values always have longer paths", ok: false, why: "A large isolated value has a path of length 1; the order is about dependencies, not about path lengths." },
        { t: "Because the grid has at most 200 × 200 cells", ok: false, why: "Size decides the cost, not whether an order is valid." },
        { t: "Equal values must be processed together because they share an edge", ok: false, why: "Equal neighbours share no edge at all; the strict rule is what keeps the graph acyclic." }
      ] },
    { type: "order", q: "Put one iteration of Dijkstra with lazy deletion in order.",
      items: [
        "Poll the entry {d, u} with the smallest distance",
        "If d > dist[u], skip it: the entry is stale",
        "Otherwise u is settled and dist[u] is final",
        "For each edge u → v, check whether d + w < dist[v]",
        "For every improvement, lower dist[v] and offer {dist[v], v}"
      ],
      why: "The stale check comes before any edge is scanned; a vertex is final only when its current entry is polled, never when it is offered." },
    { type: "single", q: "Ahmedabad → Vadodara costs ₹200, Ahmedabad → Surat ₹500, Surat → Vadodara pays back ₹400 (weight −400) and Vadodara → Mumbai costs ₹100. What does a Dijkstra that never settles a city twice return for Mumbai?",
      options: [
        { t: "₹300, although ₹200 is possible", ok: true, why: "Vadodara is settled at 200 and Mumbai at 300 before Surat is polled; Surat's −400 leg reaches Vadodara too late (NegativeEdge.java prints textbook 300)." },
        { t: "₹200, the true cheapest fare", ok: false, why: "That needs Vadodara to be improved after it was settled, which this version forbids; the lazy version and Bellman–Ford find 200." },
        { t: "₹100", ok: false, why: "No route reaches Mumbai for 100: the cheapest is 500 − 400 + 100 = 200." },
        { t: "It throws an exception on the negative weight", ok: false, why: "Nothing in the code checks signs; it silently returns a wrong answer, which is why the weights must be checked before choosing it." }
      ] },
    { type: "single", q: "Why can Path With Minimum Effort use Dijkstra with Math.max(d, step) in place of d + w?",
      options: [
        { t: "A route's cost is its largest step, and extending a route never lowers that maximum, so the closest-first proof still works", ok: true, why: "The proof only needs \"a longer route is never better\", which holds for max as it does for sums of non-negative weights." },
        { t: "Because the grid has no cycles", ok: false, why: "A grid has many cycles; that is not what makes it work." },
        { t: "Because all heights are positive", ok: false, why: "Signs of heights do not matter; differences are absolute values, and max is monotone either way." },
        { t: "It cannot: minimum effort needs binary search on the answer", ok: false, why: "Binary search with a BFS also works, but Dijkstra with max is correct and O(mn log(mn))." }
      ] },
    { type: "match", q: "Match each situation with the shortest-path tool it calls for.",
      pairs: [
        ["Every edge counts the same", "BFS"],
        ["Edges cost only 0 or 1", "0-1 BFS with a deque"],
        ["Non-negative, varied weights, one source", "Dijkstra with a PriorityQueue"],
        ["Negative weights, cycles possible, at most k edges", "Bellman–Ford, k rounds from a copy"],
        ["Any weights, and the graph has no cycles", "DP in topological order"],
        ["Every pair, V about 300", "Floyd–Warshall"]
      ],
      why: "Read the weights first and the number of sources second; this is lesson 20.4's table, and it is the core of the checkpoint's written part." },
    { type: "short", q: "Floyd–Warshall on V = 300 vertices: how many times does the innermost update line run? (a number)",
      answers: ["27000000", "27 000 000", "27,000,000", "2.7*10^7", "2.7·10⁷", "300^3", "300³"], why: "Three nested loops of 300 each: 300³ = 2.7 · 10⁷ updates, well inside the n³ row of lesson 3.2 for n ≤ 500." },
    { type: "single", q: "For Cheapest Flights Within K Stops, why must each Bellman–Ford round read the previous round's copy instead of updating in place?",
      options: [
        { t: "In place, a value written early in a round can be extended later in the same round, so one round may add several flights and break the limit", ok: true, why: "With a copy, round r knows exactly the cheapest routes with at most r flights (P0787#w1 relaxes in place)." },
        { t: "Updating in place is slower", ok: false, why: "It is not slower; it is wrong for edge limits, and for plain shortest paths it is fine." },
        { t: "Java arrays cannot be read and written in the same loop", ok: false, why: "They can; the copy is about meaning, not about Java." },
        { t: "Without a copy, negative cycles cannot be detected", ok: false, why: "Negative-cycle detection works in place too; the issue is the edge count." }
      ] },
    { type: "single", q: "In a connected graph whose edge weights are all different, which edge is certainly in the minimum spanning tree?",
      options: [
        { t: "The lightest edge of the whole graph", ok: true, why: "It is the lightest edge across the cut that separates one of its ends from everything else, so the cut property puts it in the (unique) MST." },
        { t: "The heaviest edge of the whole graph", ok: false, why: "It is in the MST only if it is the only link to some part of the graph; on a cycle the heaviest edge is never needed." },
        { t: "Every edge of the vertex with the most neighbours", ok: false, why: "A tree may use only one of them; the others can close cycles." },
        { t: "The edges of the shortest path between the two farthest vertices", ok: false, why: "Shortest paths and spanning trees answer different questions; on a triangle with costs 2, 2 and 1 they differ." }
      ] },
    { type: "multi", q: "Which statements about minimum spanning trees are true?",
      options: [
        { t: "If all edge weights are different, the MST is unique", ok: true, why: "Every cut then has a single lightest edge, so there is never a choice." },
        { t: "A spanning tree of a connected graph with V vertices has V − 1 edges", ok: true, why: "That holds for every tree, whatever the weights." },
        { t: "The path between two vertices in the MST is a shortest path between them", ok: false, why: "On the triangle s–a (2), s–b (2), a–b (1), the MST path from s to b can be s–a–b, costing 3 instead of 2." },
        { t: "Negative weights make Kruskal wrong", ok: false, why: "Kruskal only compares weights; the cut property does not care about signs." }
      ] },
    { type: "single", q: "A Rail Saathi inspector's pass allows at most 2 free rides; every other ride costs its fare. To find the cheapest trip with Dijkstra, what should a vertex be?",
      options: [
        { t: "(station, free rides used so far): three layers of the network", ok: true, why: "The next ride's cost depends on how many free rides are left, so that count belongs in the state; a free ride moves up one layer at cost 0." },
        { t: "(station) alone", ok: false, why: "A cheap arrival with no free rides left would block a dearer one that could still ride free (the P0787#w2 mistake)." },
        { t: "(station, previous station)", ok: false, why: "Where you came from does not change the cost of the next ride, and the free-ride count is still missing." },
        { t: "(free rides used so far) alone", ok: false, why: "Without the station, the search does not know where the inspector is." }
      ] },
    { type: "match", q: "Match each statement with the modelling move it needs.",
      pairs: [
        ["One coupon halves the fare of one leg", "Two layers: (station, coupon used)"],
        ["The nearest of 40 depots, for every station", "A virtual source joined to every depot by 0-edges"],
        ["Travel time from every station to Mumbai over one-way tracks", "Reverse the edges and search once from Mumbai"],
        ["Reliabilities multiply along a route", "Weights −log(p), then Dijkstra"],
        ["A halt fee at intermediate stations only", "Split each station into an in copy and an out copy"]
      ],
      why: "Each move keeps the cost of every journey while making the question one search: layers remember a resource, a virtual source merges many starts, reversal turns many starts into one, logarithms turn products into sums, and splitting puts a cost on passing through." }
  ],

  lab: {
    title: "Shortest Routes I end to end, two planted bugs, then four methods on three networks",
    problem: "CSES1671",
    files: ["labs/m20/RouteWork.java"],
    goal: `<p>Run the judge-style package for CSES 1671 <a href="#/problem/CSES1671">Shortest Routes I</a>, the first practice session's problem, from the empty stub to a verified RESULT line, with your Dijkstra from lesson 20.3. Then plant two real bugs, delete the stale check and use <code>int</code> distances, and see exactly which tests each one fails and why. Finally, investigate what each part of the method buys: <code>RouteWork.java</code> runs Dijkstra with lazy deletion, the same without the stale check, Dijkstra with a <code>TreeSet</code> that updates entries, and Bellman–Ford on three networks of the same size, and counts their work. Do this lab in the first practice session or right after it, with your own solution.</p>`,
    setup: `<p>You need a JDK, version 21 or newer, with <code>java</code> and <code>javac</code> on the PATH, because the runner compiles <code>Main.java</code> before it runs the tests (the module 2 lab set this up). In WSL use <code>bash</code>; on Windows you can use PowerShell instead. Download <code>CSES1671.zip</code> with the button on this page and unzip it into an empty folder: it holds <code>Main.java</code> (the empty stub), <code>tests/</code> with nine input and output files plus three generated performance tests, <code>Checker.java</code>, <code>Gen.java</code>, <code>run-tests.sh</code>, <code>run-tests.ps1</code> and a <code>README.txt</code>. The same files are in the repository under <code>labs/m20/CSES1671/</code>. Download <code>RouteWork.java</code> from the starter files below, into the same folder or any other.</p>`,
    steps: [
      `<p>Check the tools. Both commands must report version 21 or newer:</p><pre><code class="language-bash">java -version
javac -version</code></pre>`,
      `<p>Run the stub before writing any code, to see the runner work. In WSL, from the unzipped folder:</p><pre><code class="language-bash">bash run-tests.sh</code></pre><p>On Windows, in PowerShell:</p><pre><code class="language-bash">powershell -ExecutionPolicy Bypass -File run-tests.ps1</code></pre><p>All 12 tests fail, because the stub prints nothing; the last line is a RESULT line with <code>0/12</code>.</p>`,
      `<p>Before running your own code, work out three expected outputs by hand. Test 01 is <code>4 5</code> with flights <code>1 2 7</code>, <code>1 3 2</code>, <code>3 2 3</code>, <code>2 4 1</code>, <code>3 4 9</code>: the answer is <code>0 5 2 6</code>, because 1 → 3 → 2 beats the direct flight. Test 03 is <code>1 2 4</code>, <code>2 3 4</code>, <code>1 3 10</code>: <code>0 4 8</code>. Then read the constraints, up to 10⁵ cities and flights of up to 10⁹, and write down the largest distance a route can reach and the type it needs.</p>`,
      `<p>Replace the stub in <code>Main.java</code> with your Dijkstra from lesson 20.3 (keep <code>public class Main</code>, read with <code>BufferedReader</code> and print all n distances with one <code>StringBuilder</code>), run the same command again, and compare with the expected output. Paste the RESULT line into the "Run it locally" box on the Shortest Routes I page.</p>`,
      `<p>Plant bug 1: delete your stale check, the line <code>if (d &gt; dist[u]) continue;</code>. Predict first: will any answer change? Which of tests 10 (random flights), 11 (a chain of 10⁵ flights of 10⁹) and 12 (a hub improved 50 000 times, with 10⁵ flights out of it) slows down, and by how much? Then run the tests, and put the line back afterwards.</p><pre><code class="language-bash">bash run-tests.sh</code></pre>`,
      `<p>Plant bug 2: make the distances <code>int</code>, with an <code>int[]</code> queue entry and <code>Comparator.comparingInt</code>. Predict which tests fail: test 04 has three flights of 10⁹ in a row, test 10 has random lengths up to 10⁹, and test 11 is the chain. Run the tests, then undo the change.</p>`,
      `<p>Investigation, prediction first. <code>RouteWork.java</code> builds three networks of 20 000 cities and 60 000 one-way flights: random flights, a shuffled chain of 10⁹-rupee flights with cheap flights only backwards, and a hub that 1 000 feeder cities keep improving. Before running it, write down for each network which of the four methods you expect to scan the most edges, and how many rounds Bellman–Ford needs on the chain. Then run it:</p><pre><code class="language-bash">java --source 21 RouteWork.java</code></pre><p>Optionally run it at another size and seed, <code>java --source 21 RouteWork.java 40000 7</code>, and compare how the slowest numbers grow when n doubles.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct Dijkstra with <code>long</code> distances and the stale check:</p>
${term(GOOD_RUN)}
<p>Step 5, without the stale check: every answer that finishes is still right, but on the hub each of the hub's stale entries rescans its 10⁵ flights, about 5 · 10⁹ scans, and test 12 hits the 2-second limit:</p>
${term(NOSKIP_RUN)}
<p>Step 6, <code>int</code> distances: three flights of 10⁹ already pass 2³¹ − 1 and wrap to −1 294 967 296, and the random and chain tests print wrong numbers too; the hub's distances are small, so test 12 passes:</p>
${term(INT_RUN)}
<p>Step 7, on the course build machine:</p>
${term(WORK_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT CSES1671 s1ed0jhj 12/12 111111111111 0xkbgcr</code>; pasting it on the Shortest Routes I page records the attempt as "Passed (local run)". Without the stale check you should see <code>11/12 111111111110</code> with a TLE on test 12, and with <code>int</code> distances <code>9/12 111011111001</code>. In step 7 the last line must say that all four methods found the same distances, and the counts must match the expected output exactly: on the hub, "lazy, no skip" scans 58 002 000 edges against 60 000 with the skip; on the chain, Bellman–Ford needs 10 004 rounds and 600 240 000 edge scans; on the random network it needs only 12 rounds, and the stale check makes no measurable difference there.</p>`,
    fixes: [
      { problem: "bash says \"javac: command not found\", or PowerShell says that the term 'javac' is not recognised, although java -version works.", fix: "Only a Java runtime is on the PATH, or another Java comes first. Install a full JDK 21 or newer (Temurin or Corretto), put its bin folder on the PATH, open a new terminal and check javac -version again." },
      { problem: "Tests 10, 11 and 12 all show TLE (stopped after 2 s), while tests 01 to 09 pass.", fix: "The search does more than O((V + E) log V) work. Scanning every city for the closest one is O(V²), 10¹⁰ steps for 10⁵ cities, and PriorityQueue.remove(Object) to update an entry is linear per call. Use the heap with lazy deletion. If only test 12 times out, the stale check is missing (step 5). Read the input with BufferedReader and StringTokenizer, because lesson 2.6 measured Scanner about five times slower." },
      { problem: "Test 04 prints a negative number such as -1294967296, or tests 10 and 11 fail with no detail.", fix: "A distance overflowed an int. Use long[] for dist, long[] queue entries and Comparator.comparingLong; 10⁵ flights of 10⁹ can reach about 10¹⁴." },
      { problem: "Compilation failed: Main.java:3: error: class ShortestRoutes is public, should be declared in a file named ShortestRoutes.java", fix: "The runner compiles Main.java and runs the class Main. Keep the file name Main.java and the declaration public class Main." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The runner leaves <code>build/</code> with the compiled classes, <code>out/</code> with each test's output, and the generated <code>tests/10.in</code> to <code>tests/12.in</code> (several megabytes); delete them if you like, because they are recreated on the next run. <code>RouteWork.java</code> leaves nothing behind. Keep it: changing its networks gives you a ready way to test any shortest-path variant against the others.</p>`,
    reflection: "On the random network, the version without the stale check gave the same answers and was not measurably slower, so random tests would have passed it. Which input exposed it, what property of that input made it slow, and what kind of input will you now add to your own stress tests for every heap-based algorithm?"
  },

  summary: `<p><b>Topological order (20.1).</b> Edge from what comes first ([a, b] in Course Schedule is b → a). Kahn: queue every in-degree-0 vertex, poll, append, decrement out-neighbours, queue at 0; fewer than n placed means a cycle. DFS: reverse the finishing order; an edge to a grey vertex is a cycle; the visit order is not an order. Rounds of Kahn = vertices on the longest path. O(V + E). Build tools (Maven's reactor, Gradle's task DAG) and the Java module system are topological sorts with cycle checks.</p>
<p><b>DP on DAGs (20.2).</b> Process in topological order (push in Kahn's order or pull with a memoised DFS): max for longest paths and critical paths, min for shortest paths with any signs, + for route counts (modulo 10⁹ + 7). Sentinel for unreachable; a memo, not a visited flag. Strict moves on a grid, time and index order hide DAGs; equal steps create cycles.</p>
<p><b>Dijkstra (20.3).</b> Non-negative weights: poll the closest entry, skip it if <code>d &gt; dist[u]</code>, relax, offer every improvement. Final when polled, never when offered. Proof: a detour leaves the settled set at a vertex at least as far, and the rest costs ≥ 0. <code>long[]</code> entries with <code>comparingLong</code>; O((V + E) log V). Works for max (effort) and products ≤ 1. Negative edges: wrong (300 against 200) or exponential (2ᵏ settles).</p>
<p><b>Other tools (20.4).</b> 0/1 weights: 0-1 BFS, 0 to the front and 1 to the back, O(V + E). Negative weights or at most k edges: Bellman–Ford, rounds from a copy, round k = at most k edges, round V still changing = negative cycle, O(V · E). All pairs with small V: Floyd–Warshall, k outermost, O(V³). Choose by the weights first, then the number of sources.</p>
<p><b>Spanning trees (20.5).</b> Undirected, connect everything at minimum total weight. Cut property: the lightest edge across any cut is safe (exchange argument). Kruskal: sort, take an edge iff its ends have different roots, stop at V − 1; Prim: heap of edges leaving the tree, skip vertices already in. O(E log E); array Prim O(V²) on complete graphs. Not a shortest-path tree.</p>
<p><b>Modelling (20.6).</b> Vertex = place + exactly what changes the future; edge = one move with its cost; then the weights choose. Layers for a limited resource, a virtual source for many starts, reversed edges for one target, −log for products (rates above 1 mean Bellman–Ford), in and out copies for costs through a vertex, events for timetables.</p>
<p><b>Phase 4 checkpoint.</b> Two unseen judge-style problems from modules 18 to 20 on one 45-minute clock, then the shortest-path algorithm for the five scenarios in the introduction, each with its deciding property, its cost and the tempting alternative. Model the graph and write the technique with its cue before you code.</p>`,

  cheatsheet: `<p><b>Choosing the tool</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Tool</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Prerequisites, "before", build or install order, a directed cycle check</td><td>Kahn's algorithm, or DFS finishing order</td><td>Queue = unplaced vertices with in-degree 0; reverse finish puts u before v</td><td>O(V + E)</td></tr>
<tr><td>Longest chain, earliest start, number of routes, no cycles possible</td><td>DP in topological order</td><td>A vertex is final when it leaves the queue</td><td>O(V + E)</td></tr>
<tr><td>Fewest moves, every move the same</td><td>BFS</td><td>Queue holds layer d, then d + 1</td><td>O(V + E)</td></tr>
<tr><td>Moves cost 0 or 1</td><td>0-1 BFS</td><td>Deque holds d at the front, d + 1 behind</td><td>O(V + E)</td></tr>
<tr><td>Cheapest or fastest from one source, weights ≥ 0 (also max-step, products ≤ 1)</td><td>Dijkstra, lazy deletion</td><td>Polled with d == dist[u] means final</td><td>O((V + E) log V)</td></tr>
<tr><td>Negative weights, or at most k edges, or "can costs fall for ever?"</td><td>Bellman–Ford</td><td>After round k: best with ≤ k edges (copy per round)</td><td>O(V · E), O(k · E)</td></tr>
<tr><td>Every pair, V up to a few hundred</td><td>Floyd–Warshall</td><td>After pass k: intermediates in {0..k}</td><td>O(V³)</td></tr>
<tr><td>Connect everything at minimum total cost (undirected)</td><td>Kruskal or Prim</td><td>Chosen edges lie in some MST (cut property)</td><td>O(E log E); O(V²) dense</td></tr>
<tr><td>Next move depends on the past; many starts; one target; products</td><td>Model first: layers, virtual source, reversed edges, −log</td><td>Every journey ↔ one path with the same cost</td><td>The algorithm's cost on the model's V′, E′</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// Kahn: edge b -> a for the pair [a, b]
for (int v = 0; v &lt; n; v++) if (indeg[v] == 0) q.offer(v);
while (!q.isEmpty()) { int u = q.poll(); order[k++] = u;
    for (int v : adj.get(u)) if (--indeg[v] == 0) q.offer(v); }
boolean ok = k == n;                                    // k &lt; n: a cycle

// DAG DP in Kahn's order (push)
if (best[u] != NONE) best[v] = Math.max(best[v], best[u] + w);

// Dijkstra with lazy deletion
long[] t = pq.poll(); long d = t[0]; int u = (int) t[1];
if (d &gt; dist[u]) continue;                              // stale
for (int[] e : adj.get(u)) if (d + e[1] &lt; dist[e[0]]) { dist[e[0]] = d + e[1]; pq.offer(new long[]{dist[e[0]], e[0]}); }

// 0-1 BFS
if (dist[u] + w &lt; dist[v]) { dist[v] = dist[u] + w; if (w == 0) dq.offerFirst(v); else dq.offerLast(v); }

// Bellman-Ford, at most k edges
for (int r = 1; r &lt;= k; r++) { long[] next = dist.clone();
    for (int[] e : edges) if (dist[e[0]] != INF &amp;&amp; dist[e[0]] + e[2] &lt; next[e[1]]) next[e[1]] = dist[e[0]] + e[2];
    dist = next; }

// Floyd-Warshall: k outermost, INF = Long.MAX_VALUE / 4
for (k) for (i) for (j) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);

// Kruskal
Arrays.sort(edges, Comparator.comparingInt(e -&gt; e[2]));
for (int[] e : edges) { int a = find(e[0]), b = find(e[1]); if (a != b) { parent[a] = b; total += e[2]; } }</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Edge direction from the statement; reversing it hides in Course Schedule and shows in Course Schedule II.</li>
<li>Kahn: compare the count with n, never "queue empty"; DFS: three colours, an edge to grey only; no recursion on 10⁵-long chains.</li>
<li>DAG DP: a memo, not a visited flag; a sentinel for unreachable; strict comparisons keep grids acyclic.</li>
<li>Dijkstra: final when polled, not when offered; skip stale entries; <code>long</code> distances; never <code>(a, b) -&gt; (int) (a[0] - b[0])</code>; no negative weights.</li>
<li>0-1 BFS: 0 to the front, 1 to the back. Bellman–Ford: k stops = k + 1 rounds, each from a copy. Floyd–Warshall: k outermost, INF + INF must not overflow.</li>
<li>MST: not the V − 1 cheapest edges; link roots, not vertices; Prim skips vertices already in; an MST is not a shortest-path tree.</li>
<li>Modelling: put in the state exactly what changes the next moves; take the best over every goal state.</li>
</ul>
<p><b>Checkpoint written part (15 minutes)</b></p>
<p>For each of the five scenarios in the introduction: the algorithm, the deciding property of the weights or the question with the cost for the given sizes, and why the most tempting alternative is wrong or worse. Pass: at least four right, every reason naming the deciding property.</p>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapters 13 (shortest paths), 15 (spanning trees) and 16 (directed graphs)", url: "https://cses.fi/book/book.pdf" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.), section 4.4: Shortest Paths", url: "https://algs4.cs.princeton.edu/44sp/" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.), section 4.3: Minimum Spanning Trees", url: "https://algs4.cs.princeton.edu/43mst/" },
    { title: "CP-Algorithms: Dijkstra's algorithm", url: "https://cp-algorithms.com/graph/dijkstra.html" }
  ]
};
