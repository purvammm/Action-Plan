// Lesson 20.2 · DP on DAGs. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m20-l2/. The trace inputs were checked with the graph/kahn engine.
const TASKS = [
  ["lift", 0, 6, 95, true], ["bogies off", 2, 122, 30, true], ["repaint", 2, 122, 95, false], ["rewire", 2, 122, 160, false],
  ["wheels", 5, 238, 30, true], ["bogies on", 10, 354, 62, true], ["interiors", 8, 354, 160, false],
  ["brake test", 13, 470, 62, true], ["inspection", 15, 470, 160, true]
];
const HEIGHTS = [[9, 8, 3, 2], [6, 7, 4, 1], [5, 5, 6, 0]];
const ROUTES = [[1, 1, 2, 2], [2, 1, 1, 3], [2, 1, 0, 3]];

export default {
  id: "m20-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m20-l1", "m04-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>When the arrows of a graph never run in a loop, you can work out a value for every vertex in a topological order: by the time you reach a vertex, everything that leads into it is already worked out. One pass then gives the longest chain of tasks, the earliest moment each task can start, or the number of different routes from a start. Many problems hide such a graph. If every move must go to a strictly higher value, or forward in time, you can never come back, so the moves form a DAG even though nobody drew one.</p>`,
  analogy: {
    text: `<p>The planner at the Lallaguda coach workshop in Secunderabad writes each overhaul task's earliest start on a whiteboard. A task can start when the last of the tasks it waits for has finished, so its start is the latest of their finishing times. If she fills the board in a topological order, every number she needs is already on the board when she reaches a task, and she never has to rub a number out.</p>`,
    limit: `<p>A real workshop also has a limited number of crews and bays; once tasks compete for resources, the earliest start is no longer this simple DP, and scheduling becomes a much harder problem.</p>`
  },
  how: `<p><b>DP on a DAG.</b> Use the DP method of module 22 with a graph as its skeleton. The state is a vertex, and its value is something about the paths that end at it (or start at it). The transition combines the values of its neighbours along the edges. The base case is the start vertex, or every vertex of in-degree 0. The evaluation order is a topological order, which exists because the graph is acyclic. The answer is the target's value or the best over all vertices. Every value a vertex needs comes from a vertex earlier in the order, so it is final when it is read.</p>
<p><b>Two ways to run it.</b> <i>Push</i> in Kahn's order: when u leaves the queue, its value is final, so push it into each out-neighbour, <code>best[v] = max(best[v], best[u] + w)</code>, then decrement v's in-degree as usual. <i>Pull</i> with a memoised DFS: f(u) combines f(v) over u's out-edges, and the memo makes each f(u) computed once; values are completed in DFS finishing order, which is a reverse topological order, so the DFS finds the order by itself. Both are O(V + E).</p>
<p><b>What the combine step can be.</b> <i>Longest path</i>, with max and +: the critical path of a project, the most cities on a route (CSES 1680), the length of a longest chain. <i>Shortest path</i>, with min and +: in a DAG this works with negative weights too, in O(V + E), where Dijkstra would be wrong and Bellman–Ford slow. <i>Counting</i>, with + only: <code>ways[v]</code> is the sum of <code>ways[u]</code> over the edges u → v, because each route to v ends with exactly one such edge; counts grow exponentially (a ladder of n diamonds has 2ⁿ routes), so count modulo 10⁹ + 7 when asked, or in a <code>long</code> otherwise. <i>Earliest starts</i>, with max: <code>start[v] = max(start[u] + hours[u])</code> over the tasks u that v waits for, and the project takes <code>max(start[v] + hours[v])</code>.</p>
<p><b>Unreachable vertices.</b> For "from s" questions, give every vertex a sentinel that means "no route yet" (<code>Long.MIN_VALUE</code> for longest paths) and never extend from a sentinel. Starting every vertex at 0 instead makes routes appear from vertices that s cannot reach. To print the route, record <code>parent[v] = u</code> whenever <code>best[v]</code> improves and walk the parents back from the answer vertex.</p>
<p><b>Why only on DAGs.</b> On a graph with a cycle a vertex's value would depend on itself, and no evaluation order exists. Longest <i>simple</i> paths in general graphs are NP-hard (a longest path through all n vertices is a Hamiltonian path), so when a problem asks for a longest route, the first question is whether its graph can have cycles.</p>
<p><b>DAGs in disguise.</b> A graph is acyclic whenever some number strictly improves along every edge. <i>Strict values on a grid:</i> a move only to a strictly higher (or lower) neighbour can never return, so the cells form a DAG with up to four edges per cell; build nothing, generate the moves, and either sort the cells by value, which is a topological order, or let a memoised DFS find the order. Equal neighbours get no edge at all; allowing them creates two-cell cycles (P0329#w2). <i>Time:</i> services that run forward in time, sorted by departure. <i>Index:</i> "j after i and a[j] &gt; a[i]" makes the longest increasing subsequence a longest path over indices (lesson 22.5). <i>Any DP:</i> its states and transitions form a DAG, and a tabulation order is a topological order of it (lesson 22.1).</p>`,
  diagrams: [
    {
      id: "critical-path", title: "Earliest starts and the critical path of a coach overhaul",
      alt: "Nine overhaul tasks with their earliest start in hours. Lift starts at 0. Bogies off, repaint and rewire start at 2, after the lift. Wheels starts at 5, after bogies off. Bogies on starts at 10, after wheels and repaint. Interiors starts at 8, after repaint and rewire. Brake test starts at 13, after bogies on. Inspection starts at 15, after brake test and interiors, and takes 1 hour, so the overhaul takes 16 hours. The highlighted tasks lift, bogies off, wheels, bogies on, brake test and inspection form the critical path: they have no slack, and delaying any of them delays the whole overhaul.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
${TASKS.map(([n, s, x, y, crit]) => `<rect class="${crit ? "c-hl" : "c-box"}" x="${x}" y="${y}" width="104" height="40" rx="6"/><text class="t" x="${x + 52}" y="${y + 17}" text-anchor="middle">${n}</text><text class="t-s" x="${x + 52}" y="${y + 33}" text-anchor="middle">start ${s}</text>`).join("\n")}
<path class="ar" d="M 110 108 L 120 54"/><path class="ar" d="M 110 115 L 120 115"/><path class="ar" d="M 110 122 L 120 176"/>
<path class="ar" d="M 226 50 L 236 50"/><path class="ar" d="M 342 50 L 352 78"/><path class="ar" d="M 226 108 L 352 86"/>
<path class="ar" d="M 226 122 L 352 172"/><path class="ar" d="M 226 180 L 352 180"/>
<path class="ar" d="M 458 82 L 468 82"/><path class="ar" d="M 522 102 L 522 158"/><path class="ar" d="M 458 180 L 468 180"/>
<text class="t-s" x="6" y="236">Highlighted: the critical path, 2 + 3 + 5 + 3 + 2 + 1 = 16 hours. Repaint has 2 h of slack.</text>
</svg>`
    },
    {
      id: "downhill-grid", title: "A DAG hidden in a grid: routes that only go downhill",
      alt: "A grid of three rows and four columns of heights: 9, 8, 3, 2; 6, 7, 4, 1; 5, 5, 6, 0. A trolley may move up, down, left or right only to a strictly lower cell, so no route can return to a cell and the moves form a DAG. Under each height is the number of downhill routes from the summit, the 9 in the top-left corner: 1, 1, 2, 2; 2, 1, 1, 3; 2, 1, 0, 3. The yard, the 0 in the bottom-right corner, is reached by 3 routes. The cell of height 6 in the bottom row has 0 routes: all its neighbours are lower, so nothing can roll into it. The two cells of height 5 in the bottom row are neighbours but have no edge between them, because neither is strictly lower.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
${HEIGHTS.map((row, r) => row.map((h, c) => `<rect class="${r === 0 && c === 0 ? "c-hl" : r === 2 && c === 3 ? "c-hl" : r === 2 && c === 2 ? "c-mute" : "c-box"}" x="${20 + c * 110}" y="${14 + r * 70}" width="100" height="60" rx="6"/><text class="t t-b" x="${70 + c * 110}" y="${40 + r * 70}" text-anchor="middle">${h}</text><text class="t-s" x="${70 + c * 110}" y="${62 + r * 70}" text-anchor="middle">${ROUTES[r][c]} route${ROUTES[r][c] === 1 ? "" : "s"}</text>`).join("")).join("\n")}
<text class="t-s" x="470" y="40">summit: height 9</text>
<text class="t-s" x="470" y="58">top left</text>
<text class="t-s" x="470" y="182">yard: height 0</text>
<text class="t-s" x="470" y="200">3 routes</text>
<text class="t-s" x="20" y="236">A move goes to a strictly lower neighbour. The two 5s share no edge; the 6 below has no way in.</text>
</svg>`
    }
  ],
  example: {
    title: "A coach overhaul plan, and downhill routes on a hill section",
    tabs: [
      { label: "CriticalPath.java", file: "practice/examples/m20-l2/CriticalPath.java",
        output: "order: lift, bogies off, repaint, rewire, wheels, interiors, bogies on, brake test, inspection\ntask         start  slack\nlift             0      0\nbogies off       2      0\nrepaint          2      2\nrewire           2      6\nwheels           5      0\ninteriors        8      4\nbogies on       10      0\nbrake test      13      0\ninspection      15      0\noverhaul takes 16 h; critical path: lift -> bogies off -> wheels -> bogies on -> brake test -> inspection\ntask chains from lift to inspection: 4\n" },
      { label: "DownhillRoutes.java", file: "practice/examples/m20-l2/DownhillRoutes.java",
        output: "routes from the summit to each cell:\n[1, 1, 2, 2]\n[2, 1, 1, 3]\n[2, 1, 0, 3]\nroutes to the yard at (2, 3): 3\nmemoised DFS agrees on all 12 cells: true\n" }
    ],
    note: `<p>Run each with <code>java --source 21 CriticalPath.java</code>. <b>CriticalPath</b> takes the nine tasks of a periodic overhaul of a coach, with durations in hours and an edge u → v when v cannot start before u has finished. In Kahn's order it pushes earliest starts forward, then makes a backward pass in the reverse order for the latest start that does not delay the whole job; slack is the difference, and the tasks with no slack form the critical path, which the parent array rebuilds. A third pass counts the task chains from the lift to the inspection. <b>DownhillRoutes</b> counts the routes of a maintenance trolley that may only roll to a strictly lower neighbour. It sorts the twelve cells from high to low, which is a topological order of the hidden DAG, pushes route counts down, and checks the answer against a memoised DFS that pulls counts from higher neighbours. Notice the cell of height 6 in the bottom row: nothing can roll into it, so its count stays 0.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A DAG on vertices 0 to 5 has the edges <code>{0, 1}, {0, 2}, {1, 2}, {1, 3}, {2, 3}, {2, 4}, {3, 5}, {4, 5}, {1, 4}</code>. Count the routes from 0 to every vertex in Kahn's order, with <code>ways[0] = 1</code>. What does <code>Arrays.toString(ways)</code> print?</p>`,
      answer: "[1, 1, 2, 3, 3, 6]", accept: ["[1, 1, 2, 3, 3, 6]", "1, 1, 2, 3, 3, 6", "1 1 2 3 3 6", "ways = [1, 1, 2, 3, 3, 6]"],
      explain: `<p>ways[1] = ways[0] = 1; ways[2] = ways[0] + ways[1] = 2; ways[3] = ways[1] + ways[2] = 3; ways[4] = ways[2] + ways[1] = 3; ways[5] = ways[3] + ways[4] = 6. Each value is complete when its vertex leaves the queue, because all edges into it come from vertices that left earlier. <code>CountPredict.java</code> prints <code>ways = [1, 1, 2, 3, 3, 6]</code>.</p>` },
    { type: "fixbug", q: `<p>This DFS should count the routes from u to target in a DAG, and <code>memo</code> starts filled with −1. On the edges 0 → 1, 0 → 2, 1 → 2, 2 → 3 it returns 1 route from 0 to 3, but there are 2. Replace the two lines that use <code>visited</code> with one correct line.</p>`,
      code: "long routes(int u, int target) {\n    if (u == target) return 1;\n    if (visited[u]) return 0;\n    visited[u] = true;\n    long total = 0;\n    for (int v : out.get(u)) total += routes(v, target);\n    return memo[u] = total;\n}",
      answer: "if (memo[u] >= 0) return memo[u];",
      accept: ["if (memo[u] >= 0) return memo[u];", "if (memo[u] != -1) return memo[u];", "if (memo[u] > -1) return memo[u];"],
      explain: `<p>A visited flag answers "have I been here?", which is right for flood fill and wrong for DP: the second route into vertex 2 (through 1) found it visited and counted nothing. A memo answers "what is the value here?", so the second arrival reuses 1 instead of 0. <code>MemoBug.java</code> prints <code>visited flag: 1</code> and <code>memo:         2</code>; P0329#w3 is the same bug in a grid.</p>` },
    { type: "choose", q: `<p>A Rail Saathi freight network of one-way segments has no cycles, and some segments carry a rebate, so their cost is negative. What is the best way to get the cheapest cost from the depot to every yard?</p>`,
      options: [
        { t: "Dijkstra with a PriorityQueue", ok: false, why: "Negative edges break Dijkstra's greedy choice (lesson 20.3), even without cycles." },
        { t: "Bellman–Ford", ok: false, why: "It is correct, but it costs O(V · E) where the absence of cycles allows O(V + E)." },
        { t: "A DP with min and + in topological order", ok: true, why: "Each yard's best cost depends only on vertices earlier in the order, whatever the signs, so one pass of O(V + E) is exact." },
        { t: "BFS from the depot", ok: false, why: "BFS counts segments, not costs." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m20-l2/CountPredict.java", run: true, output: "ways = [1, 1, 2, 3, 3, 6]\n" },
    { file: "practice/examples/m20-l2/MemoBug.java", run: true, output: "visited flag: 1\nmemo:         2\n" }
  ],
  mistakes: [
    { mistake: `<p>Using a visited flag, as in flood fill, where the DP needs a memo of values.</p>`,
      fix: `<p>A second path into a vertex must reuse its value, not count 0 for it (P0329#w3). Store the value, with a sentinel such as −1 or 0 for "not computed" that no real value can take.</p>` },
    { mistake: `<p>Letting a move go to an equal value when the statement says "strictly".</p>`,
      fix: `<p>Two equal neighbours then point at each other, the graph has cycles, and a memoised DFS recurses between them until the stack overflows, or returns lengths that are too long (P0329#w2). The strict comparison is what makes the graph a DAG.</p>` },
    { mistake: `<p>Searching every path without a memo.</p>`,
      fix: `<p>The number of paths grows exponentially: a 200 × 200 grid with value i + j has more than C(398, 199) increasing paths from the corner (P0329#w1). With a memo each vertex is computed once.</p>` },
    { mistake: `<p>Starting every vertex at 0 in a longest-path DP from a source s.</p>`,
      fix: `<p>Vertices that s cannot reach then look reachable with length 0, and paths seem to start there. Use a sentinel for "unreachable", skip it when pushing, and report "impossible" when the target keeps it.</p>` },
    { mistake: `<p>Running the DP in input order or vertex-number order.</p>`,
      fix: `<p>An edge from vertex 7 to vertex 3 would be pushed after 3 was already used. Process vertices in a topological order, or let a memoised DFS pull values on demand.</p>` }
  ],
  production: `<p>The forward and backward passes of the worked example are the critical path method used in project scheduling: the earliest starts, the latest starts and the slack come from exactly those two passes over the task DAG, and project-planning tools draw the zero-slack chain as the critical path. Data pipelines have the same shape: Apache Spark plans each job as a DAG of stages and shows it in its web UI, and the shortest possible running time of a pipeline whose stages run in parallel is the longest path of stage durations. Instruction schedulers in compilers order machine instructions on a dependency DAG, and a common priority is each instruction's longest latency path to the end of the block. Version control is a DAG too: Git's commit graph never has a cycle, and <code>git log --topo-order</code> prints no parent before all of its children. In Rail Saathi, the minimum time to roll out a timetable change across depots, and the number of distinct connection chains a planner must check, are a longest path and a path count on such a graph.</p>`,
  deeper: `<p><b>Counting through a vertex or an edge.</b> Run the counting DP twice: <code>from[v]</code>, the routes from s to v in the forward order, and <code>to[v]</code>, the routes from v to t in the reverse order. Then <code>from[u] · to[v]</code> counts the routes from s to t that use the edge u → v. Combined with Dijkstra this answers "which flights lie on every shortest route?" (CSES 1202).</p>
<p><b>The shortest-path DAG.</b> After Dijkstra with positive weights, the edges with <code>dist[u] + w == dist[v]</code> form a DAG, and DP on it counts shortest routes (Number of Ways to Arrive at Destination, 1976) or routes that keep getting closer to the target (Number of Restricted Paths, 1786). Processing the vertices in increasing distance is a topological order of that DAG.</p>
<p><b>Longest paths with cycles.</b> If positive cycles are reachable, the "longest path" is unbounded; CSES 1673 High Score negates the weights and runs Bellman–Ford, then checks whether a vertex on a negative cycle (in the negated graph) can still reach the target. Strongly connected components (lesson 25.2) collapse cycles into single vertices; the condensation is always a DAG, so DP on it answers questions such as "the most coins collected on any walk" (CSES 1686 Coin Collector).</p>
<p><b>Iterative or recursive.</b> A memoised DFS goes as deep as the longest path. The course's comb-maze test for 329 has a path of 20 100 cells, so the recursion is about 20 100 calls deep; the course harness runs each call on a thread with a large stack, but lesson 18.2 measured only 6 000 to 12 000 frames of a search on the default 1 MB stack. On a judge with a small stack, sort the states by the value that strictly improves, or run Kahn's algorithm on the implicit graph.</p>`,
  interview: {
    answer: `<p>"The first thing I check is whether the graph can have cycles. Here every move goes to a strictly larger value, so you can never come back, and the cells form a DAG, which means a longest path is a DP. I'd define longest(u) as the number of cells on the longest increasing path that starts at u: one plus the best over u's strictly larger neighbours, or one if there are none. Because the graph is acyclic, those neighbours never depend back on u, so a memoised DFS computes each cell once; the memo stores values, not just a visited flag. Each cell has at most four edges, so it's O(V + E), here O(mn) time and O(mn) memory. Recursion can go as deep as the longest path, so on a judge with a small stack I'd process the cells in sorted order of value instead, which is a topological order, and push values forward. The same pattern gives earliest start times and critical paths with max, shortest paths in a DAG with negative weights with min, and route counts with a sum, modulo 10⁹ + 7 if they get big."</p>`,
    followups: [
      { q: "What if equal neighbours were allowed as steps?", a: "Then two equal cells point at each other, the graph has cycles and the DP has no order; the memoised recursion would loop. With revisits allowed the path could be infinite, and the longest simple path in a general graph is NP-hard, so the strict rule is what makes the problem easy." },
      { q: "How would you return the path itself, not just its length?", a: "Store, for every cell, the neighbour that gave its best value (a next pointer, or a parent pointer in the push version). Start from the cell with the largest value and follow the pointers; it adds O(mn) memory and O(length) time." }
    ]
  },
  recall: {
    line: "DAG = a DP order for free: process in topological order (push in Kahn's order, or pull with a memoised DFS); max for longest, min for shortest (negatives allowed), + for counts; sentinel for unreachable; strictness is what makes hidden graphs acyclic.",
    cards: [
      { front: "Which cue says a longest-path or counting problem is easy?", back: "The graph is a DAG: dependencies, time that only moves forward, or moves that must strictly increase (or decrease) a value. Then a DP in topological order solves it in O(V + E)." },
      { front: "Invariant of the push DP in Kahn's order?", back: "When u leaves the queue, every edge into u has already been pushed, so best[u] is final; then push best[u] along u's out-edges." },
      { front: "Cost of a memoised DFS on an m × n grid with strictly increasing moves?", back: "O(mn) time and memory: each cell is computed once and looks at four neighbours. Recursion depth can reach the longest path, up to mn frames." },
      { front: "Java pitfall in DAG DP from a source?", back: "Starting every value at 0: unreachable vertices look reachable. Use Long.MIN_VALUE (or −1) as \"no route\", never extend from it, and count with a long modulo 10⁹ + 7." }
    ]
  },
  references: [
    { title: "USACO Guide: Topological Sort, the dynamic programming section (longest path in a DAG)", url: "https://usaco.guide/gold/toposort#dynamic-programming" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 16 (directed graphs: dynamic programming)", url: "https://cses.fi/book/book.pdf" },
    { title: "AtCoder Educational DP Contest G: Longest Path", url: "https://atcoder.jp/contests/dp/tasks/dp_g" }
  ],
  quick: [
    { type: "single", q: "In a DAG with weights of any sign, what is the cheapest way to compute the shortest distances from one source?",
      options: [
        { t: "Relax the out-edges of each vertex in topological order: O(V + E)", ok: true, why: "Every path into v ends with an edge from a vertex earlier in the order, so v's distance is final before v is processed." },
        { t: "Dijkstra, because there are no cycles", ok: false, why: "No cycles does not save Dijkstra: a negative edge can still improve a vertex after it was settled." },
        { t: "Bellman–Ford with V − 1 rounds", ok: false, why: "Correct, but O(V · E); the topological order removes the need for repeated rounds." },
        { t: "It cannot be done: negative weights need Floyd–Warshall", ok: false, why: "Floyd–Warshall computes all pairs in O(V³); a single source in a DAG needs one linear pass." }
      ] },
    { type: "short", q: "The worked example's overhaul: repaint starts at hour 2 and takes 6 hours, and bogies on must start by hour 10. How many hours of slack does repaint have? (a number)",
      answers: ["2", "two"], why: "Its latest start is 10 − 6 = 4 (it must finish before bogies on, and also before interiors, whose latest start is 12, giving 6), so the slack is 4 − 2 = 2, as the program prints." },
    { type: "single", q: "Which change turns Longest Increasing Path in a Matrix into a problem that memoisation can no longer solve directly?",
      options: [
        { t: "Allowing a step to a neighbour with an equal value", ok: true, why: "Equal neighbours point at each other, so the graph has cycles and a value would depend on itself." },
        { t: "Allowing diagonal steps as well", ok: false, why: "More edges per cell, but every edge still goes strictly up, so the graph is still a DAG." },
        { t: "Asking for the longest decreasing path instead", ok: false, why: "Strictly decreasing is the same DAG with every edge reversed." },
        { t: "Values up to 2³¹ − 1", ok: false, why: "Only comparisons are used, so the size of the values does not matter." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Longest chain / path / sequence\" or \"critical path\" over dependencies that cannot loop",
      "\"Earliest time each task can start\", \"minimum time to finish all tasks\" with durations and prerequisites",
      "\"Number of ways / routes\" from a start to a target, often modulo 10⁹ + 7, on a graph without cycles",
      "Moves that strictly increase or decrease a value (grid heights, times, indices): a DAG in disguise",
      "Shortest paths with negative weights, when the graph is known to be acyclic"
    ],
    not: [
      "Not when the graph can have cycles and weights are non-negative: Dijkstra (lesson 20.3)",
      "Not for the fewest edges in an unweighted graph: BFS (lesson 18.3)",
      "Not for a longest simple path in a general graph: no polynomial method is known; look for a small n and bitmask DP (lesson 23.5)"
    ]
  },
  idea: "Process the vertices in a topological order, so that each vertex's value is final when you reach it, and push it along its out-edges (or pull it from memoised successors).",
  invariant: "// when u leaves the queue, every edge into u has been pushed, so best[u] is final;\n// best[v] for later v = best over the paths into v whose earlier vertices are already processed",
  correctness: `<p><b>Push version</b> (induction on the position in the topological order). Claim: when vertex v is processed, <code>best[v]</code> equals the best value over all paths from the source that end at v (or the sentinel if there is none). <i>Base:</i> the source is processed with its base value, and no edge can lead into it from an earlier vertex on a path from the source, because the order is topological and the source's ancestors cannot be reached from it. <i>Step:</i> every path ending at v consists of a path ending at some u plus the edge u → v. Because u → v is an edge, u comes before v in the order, so by the induction hypothesis <code>best[u]</code> was already final when u was processed, and at that moment u pushed <code>best[u] + w(u, v)</code> into v. So <code>best[v]</code> is at least as good as every such path; and every value it ever took came from a real path, so it is exactly the best. Vertices the source cannot reach keep the sentinel because the sentinel is never extended.</p>
<p><b>Pull version</b> (well-founded induction). Define f(u) from f of u's successors. Along every edge the recursion moves to a vertex later in the topological order, so it can only go deeper a finite number of times, and every call terminates; by induction on the length of the longest path leaving u, f(u) is correct once its successors are. The memo is safe because f(u) does not depend on how u was reached, only on the paths that leave it.</p>
<p><b>Counting.</b> Every route from s to v (v ≠ s) has a unique last edge u → v, so the routes to v split into disjoint groups, one per in-edge, of sizes <code>ways[u]</code>; summing them counts each route exactly once.</p>`,
  cost: `<p><b>Topological order:</b> O(V + E) with Kahn's algorithm (lesson 20.1). <b>Push DP:</b> each edge is pushed once, with one comparison and one addition: O(E), so O(V + E) in total, plus O(V) for the value array and the parents. <b>Memoised DFS:</b> each vertex's value is computed once, and each computation scans the vertex's out-edges once, so O(V + E); the recursion stack can reach the length of the longest path, up to V frames. <b>Grids:</b> V = mn and E ≤ 4mn, so O(mn) time and memory; sorting the cells by value instead costs O(mn log(mn)) for the sort, with <code>List.sort</code> on <code>int[]</code> pairs (TimSort, a stable merge sort), and needs no recursion. <b>Counting:</b> reduce modulo 10⁹ + 7 after every addition. Two residues sum to at most 2 000 000 012, which still fits in an <code>int</code>, but a product of two residues does not, so keep counts in a <code>long</code> and the habit costs nothing.</p>`,
  template: {
    file: "practice/templates/m20-l2.java",
    varies: `<p>What varies between problems: the <b>combine</b> (max for longest, min for shortest, + for counts, max of start + duration for schedules); the <b>base</b> (one source, or every vertex of in-degree 0, or every cell as a possible start); whether you <b>push</b> in Kahn's order or <b>pull</b> with a memo; how the <b>order</b> is found (Kahn, a sort by the value that strictly improves, or the DFS itself); and what to return: one value, the best over all vertices, or a path rebuilt from parents.</p>`
  },
  trace: {
    widget: "graph", engine: "kahn",
    input: { n: 9, edges: [[0, 1], [0, 2], [0, 3], [1, 4], [4, 5], [2, 5], [2, 6], [3, 6], [5, 7], [7, 8], [6, 8]] },
    intro: `<p>This is the overhaul graph of the worked example: 0 lift (2 h), 1 bogies off (3 h), 2 repaint (6 h), 3 rewire (4 h), 4 wheels (5 h), 5 bogies on (3 h), 6 interiors (3 h), 7 brake test (2 h), 8 inspection (1 h). Predict every queue operation and in-degree. Beside the visualiser, keep a row of earliest starts on paper, all 0 at first. Each time a vertex u is output, its start is final: push <code>start[u] + hours[u]</code> into each out-neighbour and keep the larger value. At the end your row must match the program's start column.</p>`,
    second: { input: { n: 6, edges: [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [3, 5]] },
      columns: ["u", "indegree", "queue"],
      intro: `<p>Now a second DAG by hand, without the visualiser: one row each time a vertex is output or one of its edges is removed, with the in-degree array and the queue after the step. Then use your rows to compute the longest route (counted in edges) that ends at each vertex: when a vertex is output its value is final, so push value + 1 along its edges. You should find that the longest routes end at vertex 5 with 3 edges, and that three different routes reach that length.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the longest-path DP in Kahn's order",
    code: "long[] best = new long[n];\nArrays.fill(best, [[1]]);\nbest[s] = 0;\nwhile (!queue.isEmpty()) {\n    int u = queue.poll();\n    for (int[] e : out.get(u)) {\n        int v = e[0];\n        if ([[2]]) best[v] = Math.max(best[v], [[3]]);\n        if ([[4]] == 0) queue.offer(v);\n    }\n}",
    blanks: [
      { answer: "Long.MIN_VALUE", options: ["Long.MIN_VALUE", "0", "Long.MAX_VALUE", "-1"], why: "The sentinel must mean \"no route yet\" and lose every max; 0 would make unreachable vertices look like starts, and Long.MAX_VALUE would win every max." },
      { answer: "best[u] != Long.MIN_VALUE", options: ["best[u] != Long.MIN_VALUE", "best[u] > 0", "best[v] == Long.MIN_VALUE", "true"], why: "Only a vertex that the source reaches may extend a route; best[u] > 0 would also wrongly block the source itself, whose value is 0." },
      { answer: "best[u] + e[1]", options: ["best[u] + e[1]", "best[v] + e[1]", "best[u] + 1", "e[1]"], why: "The route to v extends the best route to u by the edge's weight; adding 1 counts edges, which is only right when every weight is 1." },
      { answer: "--indegree[v]", options: ["--indegree[v]", "indegree[v]--", "indegree[v]", "++indegree[v]"], why: "Decrement first, then test: v joins the queue when its last incoming edge is removed. The post-decrement tests the old value and never queues v." }
    ]
  },
  ladder: {
    warmup: ["CSES1681"],
    core: ["P0329", "CSES1680"],
    stretch: ["P1857", "ATDPG"],
    disguised: ["P1786"],
    deeper: [
      { title: "CSES 1202 Investigation (count, shortest and longest flight counts on shortest routes)", url: "https://cses.fi/problemset/task/1202" },
      { title: "CSES 1673 High Score (longest path with cycles: when is it unbounded?)", url: "https://cses.fi/problemset/task/1673" },
      { title: "AtCoder Educational DP Contest G: Longest Path (the DAG DP, judge-style)", url: "https://atcoder.jp/contests/dp/tasks/dp_g" }
    ]
  },
  bugs: [{ ref: "P0329#w1" }, { ref: "P0329#w2" }, { ref: "P0329#w3" }],
  whatIf: [
    { q: "What if the graph might contain a cycle?", a: "Run Kahn's algorithm first: if not every vertex comes out, there is no DP order. For longest walks a reachable positive cycle makes the answer unbounded (CSES 1673); otherwise collapse strongly connected components into single vertices (lesson 25.2) and run the DP on the condensation, which is always a DAG." },
    { q: "What if the weights can be negative and you need the shortest path from s?", a: "Nothing changes in a DAG: use min and + in topological order, O(V + E). Only graphs with cycles need Bellman–Ford for negative weights." },
    { q: "What if the grid is 2 000 × 2 000 and the judge has a small stack?", a: "The longest path may be millions of cells, far beyond a recursion's depth. Sort the cells by value (or bucket them if values are small) and push in that order, or run Kahn's algorithm on the implicit graph with in-degrees counted from smaller neighbours." },
    { q: "What if the number of routes is astronomically large?", a: "Count modulo the given prime after every addition, in a long. Without a modulus, use BigInteger, and expect counts with about V/2 bits: a chain of diamonds doubles the count at each diamond." }
  ],
  contrast: {
    pattern: "dijkstra",
    text: `<p><b>DAG DP or Dijkstra?</b> Both compute best paths from a source by relaxing edges, and both process each vertex when its value is final. The difference is how they know a value is final. A DAG DP knows it from the structure: every edge into v comes from a vertex earlier in the topological order, so it works with any weights and any objective (max, min, counts) in O(V + E). Dijkstra knows it from the weights: with no negative edges, the closest unsettled vertex cannot be improved, so it works on graphs with cycles but needs non-negative weights and a heap. Cue: "no cycles" (dependencies, strictly increasing moves, forward in time) means DAG DP; cycles with non-negative costs mean Dijkstra.</p>`
  }
};
