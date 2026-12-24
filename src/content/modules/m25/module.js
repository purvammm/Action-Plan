// Module 25 · Advanced graph topics: module-level content. The lessons live in m25-l1.js …
// m25-l3.js next to this file. The practice session m25-p1 (RS28 Critical Junctions) comes with a
// "Go deeper" reading on maximum flow and bipartite matching; the app has no separate page type for
// it, so it is the collapsed section at the end of the introduction (GO_DEEPER below), and lesson
// 25.1's Go deeper points to it. Lab outputs were recorded with Java 21.0.13 on the harness files the
// build writes to labs/m25/RS28/ (the stub, a correct solution and the planted bug of the verified
// wrong version RS28#w1) and on labs/m25/DeepLine.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const GO_DEEPER = `<details class="disclosure"><summary>Go deeper: beyond interview scope, maximum flow and bipartite matching</summary>
<p><b>Why this is here.</b> Bridges answer "which single track, if closed, cuts the network?". The natural next questions, "how many tracks must close, at least, to cut Surat off from Mumbai?", "how many trains can run from Ahmedabad to Mumbai at once if every segment has a capacity?", "can every driver get a train he is qualified for?", have no greedy answer and no DFS trick. They are <i>flow</i> and <i>matching</i> problems. Coding rounds almost never ask you to implement them, but hard online assessments and contests sometimes contain one, and recognising it saves you from hunting for a greedy that does not exist. This reading is an outline: what the problems are, what the algorithms do and cost, and the cues that point to them.</p>
<p><b>Networks and flows.</b> A flow network is a directed graph whose edges have capacities c(e), with a source s and a sink t. A flow puts an amount f(e) on every edge with 0 ≤ f(e) ≤ c(e), and at every vertex other than s and t the flow in equals the flow out. Its value is the net flow leaving s. The maximum flow problem asks for the largest value. Example: s → a (3), s → b (2), a → b (1), a → t (2), b → t (3). Sending 2 along s → a → t, 1 along s → a → b → t and 2 along s → b → t gives 5, and 5 is the most, because the two edges out of s carry at most 3 + 2.</p>
<p><b>Cuts, and the theorem that ties them to flows.</b> An s–t cut splits the vertices into S, containing s, and T, containing t; its capacity is the total capacity of edges from S to T. Every unit of flow must cross every cut, so any flow is at most any cut. The max-flow min-cut theorem says the two meet: the maximum flow equals the minimum cut capacity, and the algorithms below find both. With every capacity 1, this is Menger's theorem: the largest number of edge-disjoint s–t paths equals the fewest edges whose removal separates s from t. A bridge between s and t is the case where that number is 1. For vertex-disjoint paths, or the fewest <i>stations</i> to close (the question after Critical Junctions), split each vertex v into v<sub>in</sub> → v<sub>out</sub> with capacity 1 and send every edge into v<sub>in</sub> and out of v<sub>out</sub>.</p>
<p><b>Augmenting paths, and why greedy fails.</b> Ford–Fulkerson repeatedly finds a path from s to t in the <i>residual graph</i> and pushes as much flow along it as its tightest edge allows. The residual graph contains every edge with capacity left, and also, for every edge carrying flow, a backward edge that can cancel it. The backward edges are the whole point. In the network s → a, s → b, a → b, a → t, b → t with every capacity 1, a greedy first path s → a → b → t leaves no second path without cancelling; the residual backward edge b → a allows s → b → a → t, which reroutes the first unit, and the answer is 2. Choosing each augmenting path by BFS (Edmonds–Karp) bounds the work by O(V · E²); Dinic's algorithm, with BFS levels and blocking flows, by O(V² · E), and much less on unit-capacity graphs.</p>
<p><b>Bipartite matching.</b> Drivers on one side, trains on the other, an edge for each qualified pair: a matching pairs each driver with at most one train and each train with at most one driver. The largest matching is a maximum flow: s → every driver (capacity 1), driver → train for each qualified pair (1), every train → t (1). Kuhn's algorithm runs the augmenting-path idea directly with one DFS per left vertex, O(V · E); Hopcroft–Karp finds many shortest augmenting paths per round, O(E · √V). In bipartite graphs, König's theorem says the largest matching equals the smallest vertex cover (the fewest vertices touching every edge). With costs on the pairs, the cheapest perfect assignment is the Hungarian algorithm or min-cost flow.</p>
<p><b>How to recognise a flow or matching problem.</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Model</th></tr></thead>
<tbody>
<tr><td>"The largest number of routes that share no track (or no station)"</td><td>Max flow with unit capacities; split vertices for stations</td></tr>
<tr><td>"The fewest tracks (or stations) to close so that s cannot reach t", or the cheapest such set</td><td>Min cut, found with max flow</td></tr>
<tr><td>"Assign each X to at most one Y it is compatible with; maximise the pairs"</td><td>Bipartite matching</td></tr>
<tr><td>"Each Y can take up to k of the X", "each X needs one of several resources"</td><td>Flow with capacities on the Y → t edges</td></tr>
<tr><td>"The fewest chains (or paths) that cover a DAG"</td><td>Vertices − maximum matching on the split graph</td></tr>
<tr><td>"Choose projects for the most profit when some need others"</td><td>Min cut (project selection)</td></tr>
</tbody>
</table>
<p>The sizes help too: flow problems in contests usually have a few hundred to a few thousand vertices, not 10⁵. Anti-cues: if an exchange argument works (interval scheduling, the greedy pairings of module 21), if the graph is a tree, or if only one best route matters (shortest paths), it is not a flow problem; and matching in a general, non-bipartite graph needs Edmonds' blossom algorithm, far beyond interviews.</p>
<p><b>Saying it in an interview.</b> "This is a maximum bipartite matching: I'd build the flow network with unit capacities and run augmenting paths, Kuhn's DFS per driver, O(V · E), which is fine for a few hundred drivers. If you'd rather not go there, a greedy gives a lower bound, and here is the small case where it fails." That is usually all an interviewer wants. To practise beyond this course: CSES 1694 Download Speed (max flow), 1695 Police Chase (a min cut's edges), 1696 School Dance (bipartite matching) and 1711 Distinct Routes (edge-disjoint paths), with CP-Algorithms' pages on Edmonds–Karp, Dinic and Kuhn's algorithm and section 6.4 of Sedgewick and Wayne.</p>
</details>`;

const STUB_RUN = `$ java --source 21 RS28.java
DSA Mastery in Java · RS28 Critical Junctions · suite s03768o1
Java 21.0.13.1 · 16 tests

FAIL  #1   visible      4.8 ms  a triangle with a line hanging off it
      input:    n = 5, segments = [[0,1],[1,2],[2,0],[1,3],[3,4]]
      expected: [1,3]
      actual:   []
PASS  #2   visible      0.2 ms  a ring: no single point of failure
...
FAIL  #14  perf         0.1 ms  10^5 stations in one line (recursion 10^5 deep)
FAIL  #15  perf         0.1 ms  10^5 stations, 2*10^5 segments in three groups
FAIL  #16  perf         0.1 ms  a chain of 24 999 rings of five stations (99 997 stations)

12 of 16 tests did not pass.
Paste this line into the course page:
RESULT RS28 s03768o1 4/16 0100110000010000 19b2r9n`;
const GOOD_RUN = `$ java --source 21 RS28.java
DSA Mastery in Java · RS28 Critical Junctions · suite s03768o1
Java 21.0.13.1 · 16 tests

PASS  #1   visible      3.4 ms  a triangle with a line hanging off it
PASS  #2   visible      0.1 ms  a ring: no single point of failure
PASS  #3   visible      0.1 ms  a line
PASS  #4   visible      0.2 ms  two separate groups
PASS  #5   hidden       0.1 ms  one station, no segments
PASS  #6   hidden       0.1 ms  two stations, one segment
PASS  #7   hidden       0.1 ms  a star: the centre is the first station searched
PASS  #8   hidden       0.1 ms  two triangles sharing station 1
PASS  #9   hidden       0.1 ms  isolated stations and a doubled segment
PASS  #10  hidden       0.1 ms  station 0 hangs off a triangle
PASS  #11  hidden       0.1 ms  three triangles in a chain
PASS  #12  hidden       0.1 ms  every pair joined
PASS  #13  hidden       0.1 ms  a ring with a triangle, and a bowtie
PASS  #14  perf        36.4 ms  10^5 stations in one line (recursion 10^5 deep)
PASS  #15  perf        25.6 ms  10^5 stations, 2*10^5 segments in three groups
PASS  #16  perf        17.6 ms  a chain of 24 999 rings of five stations (99 997 stations)

All tests passed.
Paste this line into the course page:
RESULT RS28 s03768o1 16/16 1111111111111111 0sxbj1p`;
const GOOD_STRESS = `$ java --source 21 StressRS28.java 28 1000
Stress test RS28 · seed 28 · 1000 random inputs
No difference found in 1000 random inputs.
STRESS PASS RS28 1000 seed 28`;
const ROOT_RUN = `$ java --source 21 RS28.java
DSA Mastery in Java · RS28 Critical Junctions · suite s03768o1
Java 21.0.13.1 · 16 tests

FAIL  #1   visible      3.1 ms  a triangle with a line hanging off it
      input:    n = 5, segments = [[0,1],[1,2],[2,0],[1,3],[3,4]]
      expected: [1,3]
      actual:   [0,1,3]
FAIL  #2   visible      0.1 ms  a ring: no single point of failure
      input:    n = 4, segments = [[0,1],[1,2],[2,3],[3,0]]
      expected: []
      actual:   [0]
...
FAIL  #13  hidden       0.1 ms  a ring with a triangle, and a bowtie
      input:    n = 10, segments = [[0,1],[1,2],[2,3],[3,1],[3,4],[5,6],[6,7],[7,5],[7,8],[8,9],[9,7],[4,0]]
      expected: [7]
      actual:   [0,5,7]
PASS  #14  perf       102.7 ms  10^5 stations in one line (recursion 10^5 deep)
FAIL  #15  perf        26.6 ms  10^5 stations, 2*10^5 segments in three groups
FAIL  #16  perf        16.0 ms  a chain of 24 999 rings of five stations (99 997 stations)

13 of 16 tests did not pass.
Paste this line into the course page:
RESULT RS28 s03768o1 3/16 0000101000000100 1fy3x4a`;
const ROOT_STRESS = `$ java --source 21 StressRS28.java 28 1000
Stress test RS28 · seed 28 · 1000 random inputs

Mismatch on trial 30:
  input:        n = 2, segments = [[1,0]]
  brute force:  []
  your answer:  [0]
Reproduce it with:  java --source 21 StressRS28.java 28 30
STRESS FAIL RS28 trial 30 seed 28`;
const DEEP_RUN = `$ java --source 21 DeepLine.java
recursive search on the main thread (default stack):
  recursive, main thread           n =     1,000: 998 critical stations (2 ms)
  recursive, main thread           n =    10,000: StackOverflowError (2 ms)
  recursive, main thread           n =   100,000: StackOverflowError (30 ms)
recursive search on a thread created with a 256 MB stack:
  recursive, 256 MB thread         n =   100,000: 99998 critical stations (10 ms)
  recursive, 256 MB thread         n = 1,000,000: 999998 critical stations (62 ms)
iterative search with an explicit stack (main thread):
  iterative, main thread           n =   100,000: 99998 critical stations (35 ms)
  iterative, main thread           n = 1,000,000: 999998 critical stations (75 ms)`;

export default {
  id: "m25",

  intro: `<p>This module covers three graph ideas that sit at the edge of interview scope: Tier 3 and 4 topics that top companies and hard online assessments use occasionally, which is why the module is labelled <b>good to know</b>. Each is one depth-first search with a twist, so they build directly on DFS (lesson 18.2) and on topological order (20.1). Lesson 25.1 finds single points of failure in an undirected network, bridges and articulation points, with discovery times and low-links. Lesson 25.2 finds strongly connected components in a directed graph with Kosaraju's two passes and Tarjan's one, and shrinks them into a DAG on which the DP of module 20 works again. Lesson 25.3 builds routes that use every edge exactly once with Hierholzer's algorithm, and tells them apart from the Hamiltonian look-alike. All three come with Java warnings: these searches can be 10⁵ calls deep.</p>
<p><b>Practice and lab.</b> The practice session is <a href="#/problem/RS28">Critical Junctions</a>, a Rail Saathi problem: which stations, if closed, split the network into more groups? The lab runs it end to end with the downloadable harness and its stress test, plants the most common articulation-point bug, and then measures how deep a recursive search can go on Java's default stack. The session ends with the reading below, an outline of what lies just beyond interview scope, maximum flow and bipartite matching, and how to recognise a problem that needs them.</p>
${GO_DEEPER}`,

  objectives: [
    "Compute discovery times and low-links in one DFS and find bridges (low[v] > disc[u]) and articulation points (low[v] ≥ disc[u], with the root rule), handling parallel edges, disconnected graphs and 10⁵-deep searches in Java.",
    "Find strongly connected components with Kosaraju's two passes and with Tarjan's single pass, explain why the latest finisher starts a component, and condense a directed graph into a DAG for counting or DP.",
    "Decide from degrees and reachability whether an Euler path or circuit exists, and build one with Hierholzer's algorithm for directed and undirected graphs, including the lexically smallest itinerary.",
    "Tell these patterns from their look-alikes from a statement's cues: union-find for connectivity over time, topological order for DAGs, backtracking or bitmask DP for Hamiltonian paths.",
    "Recognise a problem that needs maximum flow, a minimum cut or bipartite matching, and state the model and the cost of the standard algorithm."
  ],

  quiz: [
    { type: "single", q: "After dfs(v) returns to its parent u, low[v] = 5 and disc[u] = 3. What follows?",
      options: [
        { t: "u–v is a bridge, and u is a cut vertex unless it is the root", ok: true, why: "low[v] > disc[u]: nothing below v climbs to u or above, so the edge is the only link; and low[v] ≥ disc[u] makes a non-root u a cut vertex." },
        { t: "u–v is not a bridge, because low[v] is larger than disc[u]", ok: false, why: "A larger low means the subtree cannot climb back; that is exactly the bridge case." },
        { t: "Nothing can be concluded without disc[v]", ok: false, why: "The two tests compare only low[v] with disc[u]." },
        { t: "The search made a mistake: low[v] can never exceed disc[u]", ok: false, why: "low[v] is at most disc[v], which is larger than disc[u]; low[v] > disc[u] happens whenever the subtree has no back edge to u or above." }
      ] },
    { type: "multi", q: "Which statements about the low-link search on an undirected graph are true?",
      options: [
        { t: "Every non-tree edge joins a vertex to one of its ancestors or descendants", ok: true, why: "If v had finished before u was discovered, the search at v would have taken the edge to u: there are no cross edges." },
        { t: "A search root is an articulation point exactly when it has at least two children in the search tree", ok: true, why: "Two subtrees of a root are joined only through the root." },
        { t: "With parallel edges, skipping the parent vertex instead of the arrival edge is safe for bridges", ok: false, why: "The second copy of an edge is a real way back; skipping it by vertex reports a doubled track as a bridge (CriticalTracks.java)." },
        { t: "A back edge can never be a bridge", ok: true, why: "It lies on a cycle with the tree path between its ends." }
      ] },
    { type: "short", q: "A connected undirected graph is a single cycle through 8 vertices. How many articulation points does it have? (a number)",
      answers: ["0", "zero", "none"], why: "Removing any one vertex of a cycle leaves a path, which is still connected." },
    { type: "single", q: "Why does Kosaraju's algorithm start pass 2 from the vertex that finished last in pass 1?",
      options: [
        { t: "It lies in a component that no other component can enter, so a search on the reversed graph from it cannot leak out", ok: true, why: "If an edge went from Y into its component X, some vertex of Y would finish later (the finishing-time lemma)." },
        { t: "It has the most outgoing edges", ok: false, why: "Finishing time says nothing about degree." },
        { t: "It is always vertex 0", ok: false, why: "Vertex 0 starts pass 1; the last to finish is often a different vertex (Palanpur in OneWayLoops)." },
        { t: "Any vertex would do; the order only affects the labels", ok: false, why: "Starting in a non-source component, the backward search reaches other unassigned components and merges them." }
      ] },
    { type: "order", q: "Put the steps of Kosaraju's algorithm in order.",
      items: [
        "Build the graph and its reverse",
        "Pass 1: DFS from every unvisited vertex, appending each vertex when it finishes",
        "Walk the finishing order from the end",
        "From each vertex with no component yet, search the reversed graph and label what it reaches",
        "Shrink each component to one vertex to get the condensation DAG"
      ],
      why: "The finishing order comes from the original graph; the components come from backward searches in decreasing finishing time; condensation is the optional last step for DAG questions." },
    { type: "single", q: "In Tarjan's algorithm, u looks at an already discovered neighbour v that is NOT on the stack. What should happen to low[u]?",
      options: [
        { t: "Nothing: v belongs to a finished component, and the edge is a one-way exit", ok: true, why: "Lowering low[u] there would merge u with a component it cannot get back from (TarjanBug.java merges 0 and 2)." },
        { t: "low[u] = min(low[u], disc[v])", ok: false, why: "That is right only while v is on the stack." },
        { t: "low[u] = min(low[u], low[v])", ok: false, why: "That is the rule for a tree child that has just returned." },
        { t: "Pop the stack down to v", ok: false, why: "Popping happens only when a vertex finishes with low == disc." }
      ] },
    { type: "short", q: "The condensation of a directed graph has 6 components, of which 2 are sources and 4 are sinks. What is the fewest number of edges to add so that every vertex reaches every other? (a number)",
      answers: ["4", "four"], why: "Each sink needs an edge out and each source an edge in; max(2, 4) = 4 edges, pairing sinks with sources, always suffice." },
    { type: "single", q: "A directed graph has out − in = +1 at A, −1 at B, 0 elsewhere, and every edge is reachable from A. Which is true?",
      options: [
        { t: "There is an Euler path from A to B", ok: true, why: "Exactly the directed condition: one start with an extra edge out, one end with an extra edge in." },
        { t: "There is an Euler circuit", ok: false, why: "A circuit needs every vertex balanced." },
        { t: "There is an Euler path from B to A", ok: false, why: "The extra outgoing edge must be used first, so the path starts at A." },
        { t: "There is a Hamiltonian path from A to B", ok: false, why: "Degrees say nothing about visiting every vertex exactly once." }
      ] },
    { type: "multi", q: "Which statements about Hierholzer's algorithm are true?",
      options: [
        { t: "A vertex is appended to the path only when it has no unused edges left", ok: true, why: "That is what makes the popped list a finished tail of the answer, backwards." },
        { t: "The path must be reversed at the end", ok: true, why: "Vertices are popped last stop first." },
        { t: "It needs backtracking when the walk gets stuck early", ok: false, why: "It never undoes an edge: dead ends are recorded and later detours are spliced in." },
        { t: "In an undirected graph each edge needs one used flag shared by both ends", ok: true, why: "Otherwise the edge is taken again from the other end and the route is twice as long (InspectionRun.java)." }
      ] },
    { type: "match", q: "Match each statement cue to the technique it calls for.",
      pairs: [
        ["Which single link, if cut, disconnects the network?", "Bridges with low-links"],
        ["Which stations, if closed, split the network into more groups?", "Articulation points with the root rule"],
        ["Groups of cities that can all reach each other along one-way roads", "Strongly connected components"],
        ["Use every ticket exactly once, starting at JFK", "Hierholzer's Euler path"],
        ["Visit every city exactly once", "Bitmask DP (Hamiltonian path)"],
        ["The fewest roads to close so that s cannot reach t", "Minimum cut via maximum flow"]
      ],
      why: "Removing one item is a low-link question; mutual reachability is SCCs; every edge once is Euler; every vertex once is Hamiltonian; and \"at least how many to separate\" is a cut, beyond a single DFS." },
    { type: "single", q: "Why do the lessons of this module warn about Java's stack?",
      options: [
        { t: "A DFS on a line of 10⁵ vertices is 10⁵ calls deep, more than the default stack holds; DeepLine.java overflows already at 10 000", ok: true, why: "Run the search on a thread with a large stack (new Thread(null, task, name, 1L << 27)) or use an explicit stack." },
        { t: "Because ArrayDeque is slower than Stack", ok: false, why: "ArrayDeque is the recommended stack in Java; the issue is recursion depth." },
        { t: "Because recursion is O(n²) in Java", ok: false, why: "Recursion has the same time complexity as the iterative version; only the call stack is limited." },
        { t: "Because the JVM forbids recursion in multithreaded programs", ok: false, why: "It does not; a new thread is in fact how you get a bigger stack." }
      ] },
    { type: "single", q: "Twenty drivers and twenty trains; each driver is qualified for some trains, and each train needs exactly one driver. Which model finds the largest number of trains that can run?",
      options: [
        { t: "Bipartite matching: drivers on one side, trains on the other, an edge per qualified pair", ok: true, why: "A matching pairs each driver with at most one train and vice versa; augmenting paths (Kuhn, or max flow with unit capacities) find the largest one." },
        { t: "Greedy: give each driver the first free train he is qualified for", ok: false, why: "An early choice can block a later driver who had no other option; augmenting paths reroute such choices." },
        { t: "Strongly connected components of the qualification graph", ok: false, why: "Mutual reachability says nothing about pairing each driver with one train." },
        { t: "A Euler path through the qualified pairs", ok: false, why: "That would use every pair, while a matching chooses a subset with no shared endpoints." }
      ] },
    { type: "short", q: "A network has unit capacities, and the largest number of edge-disjoint routes from s to t is 3. What is the fewest number of edges whose removal separates s from t? (a number)",
      answers: ["3", "three"], why: "Menger's theorem, the unit-capacity case of max-flow min-cut: the maximum number of edge-disjoint paths equals the minimum edge cut." }
  ],

  lab: {
    title: "Critical Junctions end to end with a stress test and a planted root bug, then how deep Java's stack goes",
    problem: "RS28",
    files: ["labs/m25/DeepLine.java"],
    goal: `<p>Run <a href="#/problem/RS28">Critical Junctions</a>, the module's practice problem, from the empty stub to a verified RESULT line with your articulation-point search from lesson 25.1, and confirm it with 1 000 random networks against a brute force. Then plant the most common articulation-point bug, the root treated like every other station, and see which tests and which random input expose it. Finally, measure what the harness was protecting you from: <code>DeepLine.java</code> runs the same search on long lines of stations, recursively on the default stack, recursively on a thread with a big stack, and iteratively. Do this lab in the practice session or right after it, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer (<code>java -version</code>). Download <code>RS28.java</code> and <code>StressRS28.java</code> with the buttons on this page into an empty folder; each is a single file that holds the tests and an empty <code>Solution</code> class at the bottom, and the stress file also holds a brute force and a random generator. The same files are in the repository under <code>labs/m25/RS28/</code>. Download <code>DeepLine.java</code> from the starter files below. Nothing else is needed: the source launcher compiles each file in memory.</p>`,
    steps: [
      `<p>Check the tool. The command must report version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the stub before writing any code:</p><pre><code class="language-bash">java --source 21 RS28.java</code></pre><p>Four tests pass already, because their answer is the empty list; the RESULT line says <code>4/16</code>.</p>`,
      `<p>Work out two answers by hand first. Test #1 is a triangle 0–1–2 with the line 1–3–4 hanging off station 1: closing 1 cuts 3 and 4 off, and closing 3 cuts 4 off, so the answer is [1, 3]. Test #4 has two separate groups, the line 0–1–2 and the triangle 3–4–5: only 1 is critical. Write down what your search must do so that station 3, where a second search starts, is not wrongly marked.</p>`,
      `<p>Replace the <code>Solution</code> class at the bottom of <code>RS28.java</code> with yours: one search from every undiscovered station; <code>low[u] = min(low[u], disc[v])</code> for an edge to a discovered station, <code>min(low[u], low[v])</code> after a child; a non-root u is critical when a child has <code>low[v] &gt;= disc[u]</code>; a root when it has at least two children; the answer collected in increasing order. Run it again and paste the RESULT line into the "Run it locally" box on the Critical Junctions page.</p>`,
      `<p>Copy the same <code>Solution</code> class over the one at the bottom of <code>StressRS28.java</code>, and run 1 000 random networks against the brute force, which closes each station in turn and counts the groups:</p><pre><code class="language-bash">java --source 21 StressRS28.java 28 1000</code></pre>`,
      `<p>Plant the bug in both files: delete the root rule, and test every station, root or not, with <code>low[v] &gt;= disc[u]</code>. Predict first: which kinds of test will fail, and what is the smallest network that shows it? Run the harness and the stress test again, then undo the change.</p>`,
      `<p>Investigation, prediction first. The harness runs your solution on a thread with a 64 MB stack, which is why test #14, a line of 10⁵ stations, passed. <code>DeepLine.java</code> runs the same search on lines of 1 000 to 1 000 000 stations in three ways. Before running it, write down which runs you expect to fail. Then:</p><pre><code class="language-bash">java --source 21 DeepLine.java</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines, the stress results and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct search:</p>
${term(GOOD_RUN)}
<p>Step 5, the stress test with the correct search:</p>
${term(GOOD_STRESS)}
<p>Step 6, the root treated like every other station: every search root with at least one child is now reported, critical or not, so most tests fail. Test #14 passes only because its stations are numbered in random order, so station 0, where the search starts, lies inside the line and really is critical. The stress test finds a two-station network:</p>
${term(ROOT_RUN)}
${term(ROOT_STRESS)}
<p>Step 7, on the course build machine:</p>
${term(DEEP_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT RS28 s03768o1 16/16 1111111111111111 0sxbj1p</code>; pasting it on the Critical Junctions page records the attempt as "Passed (local run)". The stress test must print <code>STRESS PASS RS28 1000 seed 28</code>. With the planted bug you should see <code>3/16 0000101000000100</code> and a mismatch on trial 30 with <code>n = 2, segments = [[1,0]]</code>. In step 7, every run on the 256 MB thread and every iterative run must report n − 2 critical stations, and the recursive run on the default stack must fail with <code>StackOverflowError</code> at n = 100 000; whether 10 000 already fails depends on your JVM's default stack size (it failed on the course machine).</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21, or java: command not found", fix: "Your java is older than 21 (JDK 17 prints exactly the first message) or not on the PATH. Install JDK 21 or newer as in the module 1 lab, open a new terminal, and check java -version." },
      { problem: "Every test says threw NoSuchMethodException: No method criticalJunctions taking 2 arguments in class Solution, or the file fails to compile with an error near the bottom", fix: "Keep class Solution and the exact signature public List<Integer> criticalJunctions(int n, int[][] segments); helpers such as dfs can be private. Compiler line numbers count from the top of the whole file, so scroll to your class at the bottom." },
      { problem: "Tests #14 to #16 show TLE while every small test passes", fix: "The search does more than O(n + m) work: closing each station and searching again is O(n · (n + m)), about 3 · 10¹⁰ steps here, and List.contains or a sort inside the loop has the same effect. Use one search with disc and low, and collect the answer with one pass over a boolean array." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so <code>RS28.java</code>, <code>StressRS28.java</code> and <code>DeepLine.java</code> leave no class files behind. Keep <code>StressRS28.java</code>: it is the quickest way to check a variant later, such as a search that also reports the bridges.</p>`,
    reflection: "The harness gave your recursive search a 64 MB stack, and DeepLine.java showed what happens without one. Which of your solutions from earlier modules recurse as deep as n, and what would you change before running them on a judge or in a service that uses the default stack?"
  },

  summary: `<p><b>Bridges and articulation points (25.1).</b> One DFS of an undirected graph: disc = discovery time; low = min(disc[u], disc[v] over back edges, low of returning children), skipping only the arrival edge (by index if edges repeat). Tree edge u–v is a bridge iff low[v] &gt; disc[u]. A non-root u is a cut vertex iff some child has low[v] ≥ disc[u]; a root iff it has two or more children. No cross edges in an undirected DFS is what makes this complete. O(V + E); search from every vertex; deep recursion needs a big-stack thread or an explicit stack.</p>
<p><b>Strongly connected components (25.2).</b> Mutual reachability splits a directed graph into components; the condensation is a DAG. Kosaraju: pass 1 records finishing order; pass 2 searches the reversed graph from the latest unassigned finisher, which lies in a source component; labels come out in topological order. Tarjan: one DFS, a stack, onStack, low through on-stack vertices only, pop at low == disc; labels sinks first. Condense, then DP, count sources and sinks (max of the two new edges make it strongly connected), or solve 2-SAT.</p>
<p><b>Euler paths (25.3).</b> Every edge once. Exists iff the degrees fit (undirected: 0 or 2 odd; directed: balanced except a start with out − in = 1 and an end with in − out = 1) and every edge is reachable. Hierholzer: push along unused edges, pop when stuck onto the path, reverse; next[u] pointers; one used flag per undirected edge; a priority queue for the smallest itinerary; check E + 1 vertices. Every vertex once is the Hamiltonian look-alike, NP-hard.</p>
<p><b>Beyond (Go deeper).</b> "At least how many links to separate s and t", "most disjoint routes" and "pair each X with one compatible Y" are max-flow, min-cut and bipartite-matching problems: augmenting paths in the residual graph, Edmonds–Karp O(V · E²), Kuhn O(V · E), Hopcroft–Karp O(E · √V).</p>
<p><b>Traps.</b> ≥ for bridges; skipping the parent vertex with parallel edges; low[v] instead of disc[v] on a back edge for cut vertices; the root rule; one search only in a disconnected graph; pass 2 forwards or in increasing order; Tarjan without onStack; ArrayDeque.contains; a greedy Euler walk; recording on the way in; a TreeSet of destinations; recursion 10⁵ deep on the default stack.</p>`,

  cheatsheet: `<p><b>Choosing the tool</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Tool</th><th>Key test or invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Which link, if removed, disconnects the network?</td><td>Bridges, low-links</td><td>low[v] &gt; disc[u]</td><td>O(V + E)</td></tr>
<tr><td>Which station, if closed, splits the network?</td><td>Articulation points</td><td>low[v] ≥ disc[u]; root: ≥ 2 children</td><td>O(V + E)</td></tr>
<tr><td>One-way edges; who can reach each other; cycles as units</td><td>SCC: Kosaraju or Tarjan</td><td>latest finisher starts a component; pop at low == disc</td><td>O(V + E)</td></tr>
<tr><td>Fewest new edges to make it strongly connected</td><td>Condensation</td><td>max(sources, sinks), 0 if one component</td><td>O(V + E)</td></tr>
<tr><td>Use every edge (ticket, pair) exactly once</td><td>Hierholzer</td><td>pop when stuck, reverse; degree rule</td><td>O(V + E), O(E log E) for lexical order</td></tr>
<tr><td>Visit every vertex exactly once</td><td>Bitmask DP (Hamiltonian)</td><td>dp[mask][last]</td><td>O(2ⁿ · n²)</td></tr>
<tr><td>Fewest links to separate s and t; most disjoint routes; pairing</td><td>Max flow, min cut, matching</td><td>augmenting paths with backward edges</td><td>O(V · E²) Edmonds–Karp</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// Low-links (undirected), skipping the arrival edge by index
disc[u] = low[u] = timer++;
for (edge (v, id) of u) { if (id == parentEdge) continue;
    if (disc[v] == -1) { children++; dfs(v, id); low[u] = Math.min(low[u], low[v]);
        if (low[v] &gt; disc[u]) bridge(u, v);
        if (parentEdge != -1 &amp;&amp; low[v] &gt;= disc[u]) cut[u] = true; }
    else low[u] = Math.min(low[u], disc[v]); }
if (parentEdge == -1 &amp;&amp; children &gt;= 2) cut[u] = true;

// Kosaraju
for (s) if (!seen[s]) finish(s);                // order.add(u) after the loop over adj[u]
for (i = n - 1; i &gt;= 0; i--) if (comp[order[i]] == -1) collect(order[i], k++);   // on radj

// Tarjan
disc[u] = low[u] = timer++; push u; onStack[u] = true;
for (v : adj[u]) if (disc[v] == -1) { visit(v); low[u] = min(low[u], low[v]); }
                 else if (onStack[v]) low[u] = min(low[u], disc[v]);
if (low[u] == disc[u]) pop down to u: one component

// Hierholzer (directed)
stack.push(start);
while (!stack.isEmpty()) { int u = stack.peek();
    if (next[u] &lt; adj.get(u).size()) stack.push(adj.get(u).get(next[u]++));
    else path.add(stack.pop()); }
Collections.reverse(path);                      // check path.size() == E + 1</code></pre>
<p><b>Java</b></p>
<ul>
<li>Deep searches: <code>new Thread(null, task, "dfs", 1L &lt;&lt; 27)</code>, then <code>start()</code> and <code>join()</code>; or an explicit stack with <code>next[u]</code> pointers.</li>
<li><code>int[][]</code> adjacency instead of <code>List&lt;List&lt;Integer&gt;&gt;</code> for 10⁵ vertices; <code>boolean[] onStack</code>, never <code>ArrayDeque.contains</code>.</li>
<li>Euler: a <code>PriorityQueue</code> keeps duplicate edges, a <code>TreeSet</code> does not; never <code>remove(0)</code> on an <code>ArrayList</code> in the loop.</li>
</ul>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapters 17 (strong connectivity), 19 (paths and circuits) and 20 (flows and cuts)", url: "https://cses.fi/book/book.pdf" },
    { title: "CP-Algorithms: Finding bridges in a graph in O(N + M)", url: "https://cp-algorithms.com/graph/bridge-searching.html" },
    { title: "CP-Algorithms: Strongly connected components and the condensation graph", url: "https://cp-algorithms.com/graph/strongly-connected-components.html" },
    { title: "CP-Algorithms: Maximum flow, Ford–Fulkerson and Edmonds–Karp", url: "https://cp-algorithms.com/graph/edmonds_karp.html" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.), section 6.4: Maximum Flow", url: "https://algs4.cs.princeton.edu/64maxflow/" }
  ]
};
