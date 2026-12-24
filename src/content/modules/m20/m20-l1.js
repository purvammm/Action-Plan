// Lesson 20.1 · Topological order. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m20-l1/. The trace inputs were checked with the graph/dfs engine.
const MOD = [
  ["common", 6, 100], ["stations", 110, 50], ["payments", 110, 160], ["timetable", 214, 20],
  ["fares", 214, 85], ["booking", 318, 110], ["waitlist", 422, 110], ["app", 526, 110]
];
const box = ([name, x, y], cls) => `<rect class="${cls}" x="${x}" y="${y}" width="88" height="30" rx="6"/><text class="t" x="${x + 44}" y="${y + 20}" text-anchor="middle">${name}</text>`;

export default {
  id: "m20-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m18-l6", "m18-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some jobs have to wait for others: a module of a Java project is compiled only after the modules it uses, and a course is taken only after its prerequisites. A topological order lists all the jobs so that every job comes after everything it waits for. Such a list exists exactly when the "waits for" arrows never run round in a loop. You can build it by repeatedly taking a job that no longer waits for anything, or by running a depth-first search, writing each job down when the search has finished with it, and reversing the list.</p>`,
  analogy: {
    text: `<p>Preparing a train in the coaching yard at Mumbai Central. The coaches must be coupled before the brake test, the brake test must pass before the guard gives the signal, and cleaning and water filling can happen in any order. The yard supervisor keeps a tray of tasks that wait for nothing any more. Each time a crew finishes a task, every task whose last requirement it was goes into the tray. Whatever order the crews take tasks from the tray, every "before" is respected.</p>`,
    limit: `<p>In the yard, tasks take time and run side by side; a topological order is only a sequence and says nothing about how long the whole job takes, which needs the DP of lesson 20.2.</p>`
  },
  how: `<p><b>The model.</b> Draw an edge u → v for every rule "u must come before v". A <i>topological order</i> lists all n vertices so that every edge points from left to right. Fix the direction before you write code: in Course Schedule a pair [a, b] says that b comes before a, so it becomes the edge b → a. Reading it the other way round gives the order reversed (P0210#w1). It cannot change whether a cycle exists, because reversing every edge keeps every cycle.</p>
<p><b>When an order exists.</b> Exactly when the graph has no directed cycle, that is, when it is a DAG (directed acyclic graph). If there were a cycle v₁ → v₂ → … → v<sub>k</sub> → v₁, the cycle vertex placed first in the order would have an incoming edge from a vertex placed later. Conversely, Kahn's algorithm below produces an order for every DAG, which proves the other direction.</p>
<p><b>Kahn's algorithm.</b> The <i>in-degree</i> of v is the number of edges into v: how many of v's prerequisites are not yet in the order. Offer every vertex of in-degree 0 to a queue. Then repeatedly poll a vertex u, append it to the order, and remove its out-edges: decrement the in-degree of each out-neighbour v, and when <code>indegree[v]</code> reaches 0, v's last prerequisite has just been placed, so offer v. When the queue runs dry, either all n vertices are in the order, or some are left; then every vertex left still waits for another vertex that is left, and that is only possible on or behind a cycle (the proof is below). Course Schedule (207) is exactly this check: did all n vertices come out?</p>
<p><b>DFS finishing order.</b> Run DFS from every vertex that is still unvisited (an outer loop, because one start may not reach everything), with the colours of lesson 18.6: white for not visited, grey for on the current path, black for finished. When <code>dfs(u)</code> has examined every out-edge of u, colour u black and append it to a list. Reverse the list at the end. An edge to a grey vertex is a back edge: it closes a cycle, and no order exists. The order in which vertices turn grey is <i>not</i> a topological order: in the worked example it puts booking before fares, which booking needs.</p>
<p><b>Which one to write.</b> Both are O(V + E). Kahn's algorithm is iterative, so no recursion depth to worry about; it detects a cycle by counting, gives build rounds almost for free, and lets you choose among the available vertices, for example the smallest label first with a <code>PriorityQueue</code>. The DFS is shorter if you already have a DFS, finds the cycle itself (the grey path from v to u plus the edge u → v), and visits vertices in the order that lesson 20.2's memoised DP needs. Lesson 18.2 measured about 6 000 to 12 000 frames of a recursive search before <code>StackOverflowError</code> on the default 1 MB stack, so on a chain of 10⁵ tasks use Kahn's algorithm or an explicit stack of (vertex, next neighbour) frames, as <code>findCycle</code> in the worked example does.</p>
<p><b>Rounds.</b> If everything whose prerequisites are done may run at the same time (a parallel build, courses in semesters), process the queue level by level: round 1 holds the vertices of in-degree 0, round r the vertices whose last prerequisite was placed in round r − 1. The number of rounds equals the number of vertices on the longest path, which lesson 20.2 computes as a DP. The worked example needs six rounds for its eight modules.</p>
<p><b>Variants.</b> Course Schedule II (210) returns the order itself. Course Schedule IV (1462) asks, for many pairs, whether a must come before b: with at most 100 courses, give every course the set of courses that must precede it, built in topological order from its prerequisites' sets (a <code>boolean[]</code> or <code>BitSet</code> per course), and answer each query with a lookup. Find All Possible Recipes from Given Supplies (2115) has string vertices: map names to ids, start the queue with the supplies, and a recipe becomes available when its last ingredient does; recipes on a cycle never reach in-degree 0. Minimum Number of Vertices to Reach All Nodes (1557) needs no traversal at all: the answer is exactly the vertices of in-degree 0. Nothing can reach them, so each must be a start; and from any other vertex, walking backwards along incoming edges must stop (a DAG has no cycle to walk round) at a vertex of in-degree 0, which therefore reaches it.</p>`,
  diagrams: [
    {
      id: "build-rounds", title: "Rail Saathi's build graph, drawn in Kahn's rounds",
      alt: "Eight modules of the Rail Saathi back end in six columns, one column per round of Kahn's algorithm. Round 1: common. Round 2: stations and payments, which need only common. Round 3: timetable and fares, which need stations. Round 4: booking, which needs timetable, fares and payments. Round 5: waitlist, which needs booking. Round 6: app, which needs booking, waitlist and common. Every arrow points from a module to a module that needs it, and every arrow points into a later column, so reading the columns from left to right gives a valid build order.",
      svg: `<svg viewBox="0 0 640 275" xmlns="http://www.w3.org/2000/svg">
${MOD.map(m => box(m, m[0] === "common" ? "c-hl" : "c-box")).join("\n")}
<path class="ar" d="M 94 108 L 108 70"/><path class="ar" d="M 94 122 L 108 170"/>
<path class="ar" d="M 198 60 L 212 38"/><path class="ar" d="M 198 70 L 212 97"/>
<path class="ar" d="M 198 175 L 316 132"/><path class="ar" d="M 302 42 L 336 108"/><path class="ar" d="M 302 104 L 316 118"/>
<path class="ar" d="M 406 125 L 420 125"/><path class="ar" d="M 510 125 L 524 125"/>
<path class="ar" d="M 362 110 L 362 94 L 570 94 L 570 108"/>
<path class="ar" d="M 50 130 L 50 212 L 570 212 L 570 142"/>
${["round 1", "round 2", "round 3", "round 4", "round 5", "round 6"].map((r, i) => `<text class="t-s" x="${50 + i * 104}" y="240" text-anchor="middle">${r}</text>`).join("")}
<text class="t-s" x="8" y="266">An arrow from u to v means u is built before v; every arrow points into a later column.</text>
</svg>`
    },
    {
      id: "dfs-edge-cases", title: "What DFS finds at the end of an edge out of u",
      alt: "The current DFS path s, a, u is drawn in grey along the top: these are the vertices whose calls are still running. From u, three edges leave. One goes to a white vertex v: DFS calls dfs(v) now, and v turns black before u does. One goes to a black vertex w: w has already finished, so it is already in the finishing list ahead of u. One goes back up to the grey vertex a, which is on the current path: the edge u to a closes the cycle a, u, a, so no topological order exists. In a DAG the third case never happens, so for every edge u to x, x finishes before u, and reversing the finishing order puts u before x.",
      svg: `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
<rect class="c-hl" x="20" y="60" width="100" height="34" rx="6"/><text class="t" x="70" y="82" text-anchor="middle">s (grey)</text>
<rect class="c-hl" x="180" y="60" width="100" height="34" rx="6"/><text class="t" x="230" y="82" text-anchor="middle">a (grey)</text>
<rect class="c-hl" x="340" y="60" width="100" height="34" rx="6"/><text class="t" x="390" y="82" text-anchor="middle">u (grey)</text>
<path class="ar" d="M 120 77 L 178 77"/><path class="ar" d="M 280 77 L 338 77"/>
<path class="ar" d="M 390 60 C 390 22, 230 22, 230 58"/>
<text class="t-s" x="456" y="40">grey: the edge to a closes a cycle</text>
<rect class="c-box" x="180" y="180" width="100" height="34" rx="6"/><text class="t" x="230" y="202" text-anchor="middle">v (white)</text>
<rect class="c-mute" x="500" y="180" width="100" height="34" rx="6"/><text class="t" x="550" y="202" text-anchor="middle">w (black)</text>
<path class="ar" d="M 370 94 L 250 178"/><path class="ar" d="M 410 94 L 530 178"/>
<text class="t-s" x="230" y="234" text-anchor="middle">white: dfs(v) runs now and ends first</text>
<text class="t-s" x="550" y="234" text-anchor="middle">black: w finished already</text>
<text class="t-s" x="20" y="268">In a DAG the grey case never happens, so for every edge from u to x, x finishes before u.</text>
</svg>`
    }
  ],
  example: {
    title: "The build order of Rail Saathi's back end, and a cyclic dependency",
    tabs: [
      { label: "BuildOrder.java", file: "practice/examples/m20-l1/BuildOrder.java",
        output: "Kahn order: common, stations, payments, timetable, fares, booking, waitlist, app\nDFS order:  common, payments, stations, fares, timetable, booking, waitlist, app\nboth respect all 11 dependencies: true, true\nDFS visit order common, stations, timetable, booking, waitlist, app, fares, payments respects them: false\nbuild rounds: [common] [stations, payments] [timetable, fares] [booking] [waitlist] [app]\nafter \"stations needs booking\":\nKahn output 2 of 8 modules: common, payments\nDFS found a cycle: stations -> timetable -> booking -> stations\n" }
    ],
    note: `<p>Run it with <code>java --source 21 BuildOrder.java</code>. The back end has eight modules and eleven dependencies, written like Course Schedule pairs: <code>{module, needs}</code>, which becomes the edge needs → module. Kahn's algorithm and the reversed DFS finishing order give two different orders, and both are valid; the DFS visit order is not. The build rounds show what a parallel build could run at the same time. Then one bad dependency is added, "stations needs booking": Kahn's algorithm stops after common and payments, because every other module waits, directly or indirectly, for a module on the cycle; the iterative DFS reports the cycle itself from its grey path.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Six tasks and the edges <code>{3, 0}, {3, 4}, {1, 4}, {1, 2}, {4, 5}, {0, 5}, {2, 5}</code>, where <code>{u, v}</code> means u before v, added to the adjacency lists in this order. Kahn's algorithm queues the vertices of in-degree 0 in increasing order and uses an <code>ArrayDeque</code>. What does it print, as Java prints a <code>List&lt;Integer&gt;</code>?</p>`,
      answer: "[1, 3, 2, 0, 4, 5]", accept: ["[1, 3, 2, 0, 4, 5]", "1, 3, 2, 0, 4, 5", "1 3 2 0 4 5"],
      explain: `<p>In-degrees: 0 has 1, 1 has 0, 2 has 1, 3 has 0, 4 has 2, 5 has 3, so the queue starts as [1, 3]. Polling 1 lowers 4 to 1 and 2 to 0 (queue [3, 2]); polling 3 lowers 0 to 0 and 4 to 0 (queue [2, 0, 4]); then 2, 0 and 4 each lower 5, which reaches 0 last. <code>KahnPredict.java</code> prints <code>[1, 3, 2, 0, 4, 5]</code>. Another valid order exists, [3, 1, 0, 2, 4, 5] for example; this one is what this queue produces.</p>` },
    { type: "choose", q: `<p>In the worked example, DFS from common visits the modules in the order common, stations, timetable, booking, waitlist, app, fares, payments, and they turn black in the order app, waitlist, booking, timetable, fares, stations, payments, common. Which list is a valid build order?</p>`,
      options: [
        { t: "The visit order: common, stations, timetable, booking, …", ok: false, why: "booking is visited before fares and payments, but it needs both. A vertex is visited as soon as one path reaches it, not when all its prerequisites are done." },
        { t: "The finishing order: app, waitlist, booking, …, common", ok: false, why: "Each module finishes after everything that depends on it, so this list is exactly backwards: it would build app first." },
        { t: "The finishing order reversed: common, payments, stations, fares, timetable, booking, waitlist, app", ok: true, why: "For every edge u → v, v finishes before u, so reversing puts u before v. This is the DFS order the program prints." },
        { t: "None of them: DFS cannot produce a build order", ok: false, why: "It can: the reversed finishing order is one, as long as no back edge to a grey vertex appears." }
      ] },
    { type: "fixbug", q: `<p>This cycle check marks the current path in <code>onPath</code> and remembers finished vertices in <code>done</code>. On the diamond 0 → 1, 0 → 2, 1 → 3, 2 → 3, which has no cycle, it returns <code>true</code>. Add the missing line.</p>`,
      code: "boolean hasCycle(int u) {\n    if (onPath[u]) return true;\n    if (done[u]) return false;\n    onPath[u] = true;\n    for (int v : adj.get(u)) if (hasCycle(v)) return true;\n    done[u] = true;\n    return false;\n}",
      answer: "onPath[u] = false;",
      accept: ["onPath[u] = false;", "onPath[u]=false;", "onPath[u] = false"],
      explain: `<p>When the call on u returns, u leaves the current path, so its mark must be cleared before <code>done[u] = true</code>. Without it, vertex 3 is still "on the path" when DFS reaches it a second time through 2, and the check reports a cycle. <code>DiamondBug.java</code> prints <code>buggy:  cycle = true</code> and, with the line added, <code>fixed:  cycle = false</code>. P0207#w1 is the same mistake with a single visited flag.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m20-l1/KahnPredict.java", run: true, output: "[1, 3, 2, 0, 4, 5]\n" },
    { file: "practice/examples/m20-l1/DiamondBug.java", run: true, output: "buggy:  cycle = true\nfixed:  cycle = false\n" }
  ],
  mistakes: [
    { mistake: `<p>Adding the edge a → b for a pair [a, b] that means "b before a".</p>`,
      fix: `<p>Say the rule aloud, then write the edge from the job that comes first. The wrong direction still answers Course Schedule correctly, because a reversed cycle is still a cycle, so it hides until Course Schedule II returns the order backwards (P0210#w1).</p>` },
    { mistake: `<p>Returning true as soon as Kahn's queue is empty.</p>`,
      fix: `<p>The queue is always empty when the loop ends. The answer is whether the number of vertices taken equals n: with a cycle, the queue empties early and the cycle's vertices are never taken (P0207#w3). For an order, return an empty array rather than the partial one (P0210#w2).</p>` },
    { mistake: `<p>Detecting a cycle with one <code>visited</code> flag: "I reached a visited vertex, so there is a cycle".</p>`,
      fix: `<p>A diamond reaches the same vertex twice without any cycle. Only an edge to a vertex that is still on the current path (grey) closes a cycle; a black vertex is finished and harmless (P0207#w1). Forgetting the black state instead, and re-exploring finished vertices, is correct but exponential on layered graphs (P0207#w2).</p>` },
    { mistake: `<p>Starting the DFS only from vertex 0, or seeding Kahn's queue with vertex 0 only.</p>`,
      fix: `<p>A DAG can have many vertices of in-degree 0 and many parts that are not connected. Seed the queue with every vertex of in-degree 0, and wrap the DFS in a loop over all vertices that are still white.</p>` },
    { mistake: `<p>A recursive DFS on 10⁵ tasks in a chain.</p>`,
      fix: `<p>Each call is a stack frame, and the default stack holds only thousands of frames (lesson 18.2), so the program dies with <code>StackOverflowError</code>. Use Kahn's algorithm, which needs no recursion, or an explicit stack of (vertex, next neighbour index) frames.</p>` }
  ],
  production: `<p>Every build tool is a topological sort. Maven's reactor collects the modules of a multi-module project, sorts them so that each is built after the modules it needs, and falls back to the order of the <code>&lt;modules&gt;</code> element only when no dependency decides; its <code>--also-make</code> and <code>--also-make-dependents</code> options build a module together with everything it reaches backwards or forwards in that graph. Gradle constructs its task graph before running any task, and across all projects the tasks form a directed acyclic graph, so <code>compileJava</code> runs before <code>test</code> because one task's outputs are another's inputs. The Java module system refuses cycles outright: the Java Language Specification makes it a compile-time error for a module to depend on itself directly or indirectly through <code>requires</code>. Workflow schedulers such as Apache Airflow call their pipelines DAGs and start each task after its upstream tasks. In all of these the same two design choices appear: what to do on a cycle (fail fast and name it, as Maven and the JLS do), and which available task to run first when several are ready, which is the queue discipline of Kahn's algorithm. Rail Saathi's own build, in the worked example, would run its six rounds on parallel workers.</p>`,
  deeper: `<p><b>Counting orders.</b> A DAG can have very many topological orders: an edgeless graph on n vertices has n! of them. Counting them exactly is #P-complete in general (Brightwell and Winkler, 1991), so for small n you count with a bitmask DP over the set of vertices already placed (lesson 23.5).</p>
<p><b>A unique order.</b> The order is unique exactly when Kahn's queue never holds two vertices at once; equivalently, when every pair of consecutive vertices in the order is joined by an edge, so the DAG has a path through all its vertices. This is the test behind "can the sequence be reconstructed uniquely?" questions.</p>
<p><b>Smallest order, and earliest positions.</b> Replacing the queue by a <code>PriorityQueue</code> gives the lexicographically smallest order in O((V + E) log V). CSES 1757 asks something different: course 1 as early as possible, then course 2, and so on. The standard answer reverses every edge, takes the largest available vertex with a max-heap, and reverses the result; the smallest-label greedy fails there, and finding the counterexample is a good exercise.</p>
<p><b>Online cycle checks.</b> When dependencies arrive one at a time and a cycle must be refused immediately (adding b → a), check first whether a already reaches b: one DFS, O(V + E) per insertion. Incremental topological ordering algorithms do better on large dependency graphs, and some build and package tools need exactly this.</p>
<p><b>Edge classes.</b> In a directed DFS every edge is a tree edge (to white), a back edge (to grey), or a forward or cross edge (to black). Only back edges matter for cycles; the low-links of lesson 25.1 and the strongly connected components of lesson 25.2 reuse the same DFS and its finishing order.</p>`,
  interview: {
    answer: `<p>"I'd model it as a directed graph: one vertex per course and an edge from each prerequisite to the course that needs it, so for a pair [a, b] the edge goes from b to a. A valid schedule is a topological order, and one exists exactly when there's no directed cycle. I'd use Kahn's algorithm: count every course's in-degree, put the courses with in-degree zero in a queue, and repeatedly take one, add it to the order and decrement its dependents, queueing any that reach zero. The invariant is that a course is in the queue exactly when all its prerequisites are already in the order. If fewer than n courses come out, the rest are on or behind a cycle, so I'd return false, or an empty array if they wanted the order. Each vertex is queued once and each edge decremented once, so it's O(V + E) time and space. The alternative is DFS with three colours, where an edge into a grey vertex is a cycle and the reversed finishing order is the answer, but Kahn avoids deep recursion in Java."</p>`,
    followups: [
      { q: "How would you report one cycle instead of just saying it exists?", a: "Run the three-colour DFS with a parent array. When an edge u → v reaches a grey v, walk the parents from u back to v; that path plus the edge u → v is a cycle. In Kahn's algorithm, the leftover vertices only tell you a cycle exists among them or upstream of them." },
      { q: "What if all courses whose prerequisites are done can be taken in the same semester: how many semesters?", a: "Run Kahn's algorithm level by level and count the levels, O(V + E). The count is the number of courses on the longest prerequisite chain, a longest path in the DAG." }
    ]
  },
  recall: {
    line: "Edge from what comes first; Kahn: queue the in-degree-0 vertices, poll, decrement, queue at 0, all n out or a cycle; DFS: reverse the finishing order, an edge to grey is a cycle; O(V + E).",
    cards: [
      { front: "Which statement cues point to a topological order?", back: "Prerequisites, dependencies, \"must happen before\", a build or install order, \"can every task be finished?\", or a cycle check in a directed graph." },
      { front: "Invariant of Kahn's algorithm?", back: "indegree[v] counts v's prerequisites not yet in the order, and the queue holds exactly the vertices not yet in the order whose count is 0. If fewer than n vertices come out, a cycle exists." },
      { front: "Why is the reversed DFS finishing order topological?", back: "For every edge u → v, v finishes before u: if v is white it is explored and finishes inside dfs(u); if black it already finished; grey would mean a cycle. Reversing puts u before v." },
      { front: "Cost of Kahn's algorithm, and its Java details?", back: "O(V + E) time and space: each vertex is offered and polled once on an ArrayDeque, each edge decremented once. Count in-degrees at the edge's head, and compare the number taken with n." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Topological sorting", url: "https://cp-algorithms.com/graph/topological-sort.html" },
    { title: "USACO Guide: Topological Sort", url: "https://usaco.guide/gold/toposort" },
    { title: "Apache Maven: Guide to Working with Multiple Modules (reactor sorting)", url: "https://maven.apache.org/guides/mini/guide-multiple-modules.html" }
  ],
  quick: [
    { type: "single", q: "Kahn's algorithm on a graph with 7 vertices ends with 5 vertices in the order. What do you know?",
      options: [
        { t: "The graph has a directed cycle, and the 2 vertices left lie on it or wait for a vertex on it", ok: true, why: "Each vertex left has an incoming edge from another vertex left; walking those edges backwards must repeat a vertex, which is a cycle." },
        { t: "The 2 vertices left are unreachable, so the graph is not connected", ok: false, why: "Vertices that nothing reaches have in-degree 0 and are queued at the start; disconnection never stops Kahn's algorithm." },
        { t: "The queue was too small and dropped two vertices", ok: false, why: "An ArrayDeque grows as needed; every vertex that reaches in-degree 0 is offered." },
        { t: "Nothing: a valid order of all 7 vertices may still exist", ok: false, why: "If an order existed, the graph would be a DAG, and on a DAG Kahn's algorithm always outputs every vertex." }
      ] },
    { type: "short", q: "In Kahn's algorithm, how many times is the in-degree of the head of one particular edge decremented because of that edge? (a number)",
      answers: ["1", "one", "once"], why: "Each edge is removed exactly once, when its tail is polled, and every vertex is polled at most once; this is why the total work is O(V + E)." },
    { type: "single", q: "Minimum Number of Vertices to Reach All Nodes (1557) gives a DAG. Which vertices form the smallest set from which every vertex can be reached?",
      options: [
        { t: "Exactly the vertices with in-degree 0", ok: true, why: "Nothing reaches them, so each must be chosen; any other vertex is reached from the in-degree-0 vertex where a backwards walk along incoming edges stops." },
        { t: "The first vertex of a topological order and nothing else", ok: false, why: "A DAG can have several vertices of in-degree 0, and only one of them comes first; the others are reached by nobody." },
        { t: "The vertices with out-degree 0", ok: false, why: "Those are the ends of paths: they reach nothing else." },
        { t: "One vertex per connected component, found by BFS", ok: false, why: "Edges are one-way: in the component 0 → 2 ← 1, vertex 0 cannot reach 1." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Prerequisites\", \"dependencies\", \"must be done before\", \"depends on\", with the question whether everything can be done or in which order",
      "A build, install, compile or evaluation order (modules, packages, spreadsheet cells, recipes from ingredients)",
      "Detect a cycle in a directed graph, or find the vertices that are not on or behind any cycle",
      "\"In rounds\" or \"semesters\": everything whose requirements are done may run together",
      "An order of letters or items that agrees with given pairwise comparisons (an alien alphabet from sorted words)"
    ],
    not: [
      "Not for a cycle in an undirected graph: union-find or a DFS that skips the parent edge (lessons 18.6 and 19.2)",
      "Not when tasks have durations and the question is the earliest finish or the longest chain: that is a DP in topological order (lesson 20.2)",
      "Not when \"order\" means sorting by a key: a comparator sort is enough (module 7)"
    ]
  },
  idea: "Repeatedly place a vertex none of whose prerequisites is still unplaced (Kahn), or list vertices as DFS finishes them and reverse the list; if no order covers every vertex, the graph has a cycle.",
  invariant: "// every vertex in order comes after all of its prerequisites;\n// indegree[v] = number of v's prerequisites not yet in order;\n// the queue holds exactly the vertices not yet in order whose indegree is 0",
  correctness: `<p><b>Kahn's algorithm</b> (loop invariant above). <i>Initialisation:</i> the order is empty, every in-degree counts all of a vertex's prerequisites, and the queue holds exactly the vertices with none. <i>Maintenance:</i> a polled vertex u has in-degree 0, so all its prerequisites are already in the order and appending u keeps the order valid. Removing u's out-edges decrements exactly the counts that u was part of; a vertex is offered at the moment its count reaches 0, and counts only fall, so each vertex is offered at most once and is in the queue exactly while it is unplaced with count 0. <i>Termination:</i> every poll places a new vertex, so the loop ends after at most n polls.</p>
<p><b>Why n vertices come out exactly when there is no cycle.</b> Suppose the queue is empty and a set R of vertices is left. Every vertex of R has count at least 1, and every edge still counted comes from a vertex of R, because edges from placed vertices were removed. Start anywhere in R and keep stepping backwards along a counted incoming edge: you never leave R and never get stuck, so with finitely many vertices you repeat one, and the repeated stretch is a directed cycle. So if the graph is a DAG, R is empty when the loop ends. If the graph has a cycle, no cycle vertex can ever be placed first among its cycle, so R is not empty.</p>
<p><b>DFS finishing order.</b> Claim: in a DAG, for every edge u → v, v turns black before u. When <code>dfs(u)</code> examines the edge, v is white, black or grey. White: <code>dfs(v)</code> is called now and returns before <code>dfs(u)</code> does. Black: v has finished already. Grey: v is on the current path, so a path v → … → u exists, and with u → v it forms a cycle, impossible in a DAG. So the reversed finishing order puts u before v for every edge. Conversely, if a cycle exists, let v be its first vertex to turn grey. At that moment every other cycle vertex is white and reachable from v along the cycle, so all of them turn grey and finish inside <code>dfs(v)</code>; in particular the cycle's predecessor u of v examines u → v while v is still grey, and the back edge is reported.</p>`,
  cost: `<p><b>Building the graph:</b> n <code>ArrayList</code>s and one <code>add</code> per edge, amortised O(1) each: O(V + E) time and memory. Neighbours are stored as boxed <code>Integer</code>s; values from −128 to 127 come from the <code>Integer</code> cache, larger ids are new objects of about 16 bytes, so 10⁵ edges cost a few megabytes. <b>Kahn's algorithm:</b> one pass over the edges for the in-degrees, O(E); each vertex is offered and polled at most once on an <code>ArrayDeque</code>, O(1) each (amortised for <code>offer</code>); each edge is decremented once, when its tail is polled. Total O(V + E) time, O(V) extra for the counts, the queue and the order. With a <code>PriorityQueue</code> for the smallest order, each offer and poll costs O(log V): O((V + E) log V). <b>DFS:</b> every vertex turns grey and black once and every edge is examined once: O(V + E) time, plus recursion depth up to V frames (the explicit stack in the worked example holds two ints per frame instead). <b>Rounds</b> cost the same as plain Kahn: each vertex is in exactly one level.</p>`,
  template: {
    file: "practice/templates/m20-l1.java",
    varies: `<p>What varies between problems: the <b>direction</b> of the edge for each input pair; what the vertices are (integers, or strings mapped to ids as in recipes); the <b>queue discipline</b> (a plain queue for any order, a <code>PriorityQueue</code> for the smallest, levels for rounds); and the <b>answer</b>: a boolean (all n placed?), the order, the number of rounds, the leftover vertices, or values pushed along each edge as it is removed, which is lesson 20.2.</p>`
  },
  trace: {
    widget: "graph", engine: "dfs",
    input: { n: 8, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [3, 5], [4, 5], [2, 5], [5, 6], [5, 7], [6, 7], [0, 7]], directed: true, source: 0 },
    intro: `<p>This is the build graph of the worked example: 0 common, 1 stations, 2 payments, 3 timetable, 4 fares, 5 booking, 6 waitlist, 7 app, with an edge u → v when u must be built before v. DFS starts at common and tries neighbours in the order of the edge list. Predict which vertex turns grey next, what happens at each neighbour that is not white, and which vertex turns black next. On paper, write the vertices in the order they turn black; at the end reverse that list and check that every edge points forwards in it. Note that the visualiser's <code>order</code> is the visit order, not the build order.</p>`,
    second: { input: { n: 6, edges: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 2], [4, 5], [5, 3], [0, 5]], directed: true, source: 0 },
      columns: ["u", "v", "stack"],
      intro: `<p>Now a graph that is not a DAG, traced by hand without the visualiser. Run DFS from 0, trying neighbours in the order of the edge list. Write one row each time the search meets a neighbour v that is not white: the current vertex u, v, and the stack of grey vertices, bottom first. A row whose v is on the stack is a back edge, and each back edge closes a cycle; a row whose v is black is harmless. You should find two back edges among four rows.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put Kahn's cycle check for Course Schedule in order and indent it",
    lines: [
      { code: "int[] indegree = new int[n];", indent: 0 },
      { code: "for (int[] p : prerequisites) indegree[p[0]]++;", indent: 0 },
      { code: "Deque<Integer> queue = new ArrayDeque<>();", indent: 0 },
      { code: "for (int v = 0; v < n; v++) if (indegree[v] == 0) queue.offer(v);", indent: 0 },
      { code: "int taken = 0;", indent: 0 },
      { code: "while (!queue.isEmpty()) {", indent: 0 },
      { code: "int u = queue.poll();", indent: 1 },
      { code: "taken++;", indent: 1 },
      { code: "for (int v : adj.get(u)) {", indent: 1 },
      { code: "if (--indegree[v] == 0) queue.offer(v);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return taken == n;", indent: 0 }
    ],
    distractors: [
      { code: "for (int[] p : prerequisites) indegree[p[1]]++;", indent: 0, defect: "contract", why: "A pair [a, b] is the edge b → a, so the count belongs to a, p[0]. Counting p[1] no longer matches the adjacency lists, and courses are queued before their prerequisites are taken." },
      { code: "return queue.isEmpty();", indent: 0, defect: "edge-case", why: "The queue is always empty after the loop, so this returns true even when a cycle kept some courses out (P0207#w3)." },
      { code: "if (indegree[v]-- == 0) queue.offer(v);", indent: 2, defect: "off-by-one", why: "The post-decrement compares the old count with 0. When the last prerequisite is removed the old count is 1, so v is never queued." }
    ]
  },
  ladder: {
    warmup: ["P1557"],
    core: ["P0207", "P0210"],
    stretch: ["P1462", "P0802"],
    disguised: ["P2115"],
    deeper: [
      { title: "CSES 1679 Course Schedule (print an order or IMPOSSIBLE, judge-style)", url: "https://cses.fi/problemset/task/1679" },
      { title: "CSES 1757 Course Schedule II (each course as early as possible: reverse the graph)", url: "https://cses.fi/problemset/task/1757" },
      { title: "Codeforces 510C Fox And Names (an alphabet order from sorted names)", url: "https://codeforces.com/problemset/problem/510/C" }
    ]
  },
  bugs: [{ ref: "P0207#w1" }, { ref: "P0207#w3" }, { ref: "P0210#w1" }, { ref: "P0210#w2" }],
  whatIf: [
    { q: "What if the order must be the lexicographically smallest one?", a: "Replace the queue with a PriorityQueue<Integer>, so the smallest available vertex is always taken: O((V + E) log V). A DFS cannot do this directly." },
    { q: "What if a course can be taken once any one of its prerequisites is done (OR instead of AND)?", a: "In-degree counting no longer applies: a course becomes available at its first finished prerequisite. It turns into reachability, a BFS from the courses with no prerequisites, and cycles no longer block anything that is reachable." },
    { q: "What if the dependencies are undirected, like \"these two tasks conflict\"?", a: "An order makes no sense for symmetric pairs. Cycle questions on undirected graphs use union-find or a DFS that ignores the edge back to the parent (lessons 18.6 and 19.2); conflicts that must go to different slots are colouring." },
    { q: "What if n is 10⁶ and the input is one long chain?", a: "A recursive DFS overflows the stack (lesson 18.2 measured thousands of frames, not millions). Kahn's algorithm is iterative and runs in O(V + E) with arrays; read the input with a fast reader (lesson 2.6)." }
  ],
  contrast: {
    pattern: "union-find",
    text: `<p><b>Kahn and colours, or union-find?</b> Both appear in "is there a cycle?" questions, and the cue that separates them is the direction of the edges. Union-find answers "do these two vertices already belong to one group?", which detects a cycle in an <i>undirected</i> graph: an edge whose ends share a root closes one (lesson 19.2). In a <i>directed</i> graph that test is wrong: the diamond 0 → 1, 0 → 2, 1 → 3, 2 → 3 joins 1 and 2 through 3 into one group, yet it has no directed cycle. "Prerequisites", "before", "depends on" are directed: use Kahn's algorithm or three-colour DFS. "Connected", "redundant cable", "same group" are undirected: use union-find.</p>`
  }
};
