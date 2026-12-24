// Lesson 25.2 · Strongly connected components: Kosaraju's and Tarjan's algorithms, condensation
// into a DAG, CSES Planets and Kingdoms. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m25-l2/. The trace inputs were checked with the graph/scc engine.
const G = [
  { id: "G0", x: 20, y: 24, w: 170, lines: ["G0: Palanpur", "size 1"] },
  { id: "G1", x: 20, y: 150, w: 170, lines: ["G1: Kandla, Mundra,", "Rajkot · size 3"] },
  { id: "G2", x: 240, y: 86, w: 170, lines: ["G2: Ahmedabad,", "Vatva · size 2"] },
  { id: "G3", x: 460, y: 86, w: 170, lines: ["G3: Vadodara,", "Ankleshwar, Hazira · 3"] }
];
const GB = Object.fromEntries(G.map(g => [g.id, g]));
const gEdge = (a, b, dy) => { const A = GB[a], B = GB[b]; const x1 = A.x + A.w, y1 = A.y + 26, x2 = B.x - 2, y2 = B.y + 26 + (dy || 0); return `<path class="ar" d="M ${x1} ${y1} L ${x2} ${y2}"/>`; };

export default {
  id: "m25-l2",
  minutes: 60,
  label: "Good to know",
  prereqs: ["m25-l1", "m20-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>On one-way tracks, two yards belong together when each can reach the other. Such groups are called strongly connected components, and every directed graph splits into them. Once each group is shrunk to a single point, the tracks between groups can never form a loop, so the network becomes a DAG that ordering and DP can work on. Two searches find the groups: one records the order in which yards finish, the other walks the tracks backwards, starting from the yard that finished last.</p>`,
  analogy: {
    text: `<p>Gossip groups in a large office where messages only go one way along each line of contact. Within a group, any rumour started by anyone reaches everyone. Between groups, news can flow from one group to another but never back, or the two would be one group. Draw each group as a single circle and the office becomes a set of one-way channels with no loops.</p>`,
    limit: `<p>Real gossip fades and changes as it travels; reachability in a graph is all or nothing, which is what makes the groups well defined and the channels between them loop-free.</p>`
  },
  how: `<p><b>Definitions.</b> In a directed graph, u and v are <i>strongly connected</i> when there is a path from u to v and one from v to u. This relation is reflexive, symmetric and transitive, so it splits the vertices into classes: the <i>strongly connected components</i> (SCCs). A vertex on no cycle is a component on its own.</p>
<p><b>The condensation is a DAG.</b> Shrink each component to one vertex and keep an edge X → Y whenever some edge goes from X to Y. If this graph had a cycle X → … → Y → … → X, every vertex of X could reach every vertex of Y and back, so X and Y would be one component. So the condensation has no cycles, and everything from module 20 applies to it: topological order, DP on a DAG, sources and sinks.</p>
<p><b>Kosaraju's algorithm: two passes.</b> Pass 1 runs a DFS over the whole graph and appends each vertex to <code>order</code> when it <i>finishes</i>, after everything it can reach has finished. Pass 2 builds the reversed graph (every edge turned round) and walks <code>order</code> from the end: each vertex that has no component yet starts a new one, and a search on the reversed edges, restricted to unassigned vertices, collects its members. Why the latest finisher? If an edge goes from component X to component Y, some vertex of X finishes after every vertex of Y (the proof is below). So the latest finisher lies in a component that no other component enters, a <i>source</i> of the condensation. Reversed, that source becomes a sink: the backward search from it cannot leave it, and it reaches all of it. Remove it and repeat. Kosaraju's components come out in a topological order of the condensation.</p>
<p><b>Tarjan's algorithm: one pass.</b> Run a DFS with discovery times and low-links, as in lesson 25.1, and push every vertex on a stack when it is discovered. <code>low[u]</code> takes <code>disc[v]</code> only for neighbours v that are <i>still on the stack</i>; a visited vertex that has left the stack belongs to a finished component and must be ignored. When u finishes with <code>low[u] == disc[u]</code>, u is the first vertex of its component: pop the stack down to u, and those vertices are the component. Tarjan's components come out in reverse topological order (sinks first), and the search needs a <code>boolean[] onStack</code>; checking membership with <code>ArrayDeque.contains</code> is O(n) per check.</p>
<p><b>Using the condensation.</b> Many problems are "solve it on a DAG" in disguise once cycles are shrunk. Give each component the sum of its vertices' values and run a longest-path DP (Coin Collector, CSES 1686, and the "most yards on one run" in the worked example). The fewest new edges that make the whole graph strongly connected is the larger of the number of sources and the number of sinks of the condensation, or 0 if there is only one component. Reachability questions between components become DAG questions.</p>
<p><b>In Java.</b> Both algorithms are recursive by nature and can go n levels deep: a ring of 10⁵ planets is one long path for the search. Either run them on a thread with a large stack, or use the iterative pass with <code>next[u]</code> pointers from the template; Planets and Kingdoms (CSES 1683), the lesson's first problem, has exactly these sizes. Store adjacency as <code>int[][]</code> rather than <code>List&lt;List&lt;Integer&gt;&gt;</code> when m is 2·10⁵: it avoids hundreds of thousands of boxed integers, in both the graph and its reverse.</p>`,
  diagrams: [
    {
      id: "condensation", title: "The worked example's condensation: groups become vertices of a DAG",
      alt: "Four groups of freight yards found by the algorithm. G0 is Palanpur alone. G1 is Kandla, Mundra and Rajkot, which form a one-way loop. G2 is Ahmedabad and Vatva, joined both ways. G3 is Vadodara, Ankleshwar and Hazira, another loop. Between groups the tracks only go one way: Palanpur to Ahmedabad joins G0 to G2, Rajkot to Ahmedabad joins G1 to G2, Mundra to Vadodara joins G1 to G3, and Vatva to Vadodara joins G2 to G3. There is no cycle among the groups. G0 and G1 are sources and G3 is the only sink, so two new tracks make the whole network strongly connected. The longest run, G1 then G2 then G3, visits 3 plus 2 plus 3, which is 8 yards.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${G.map(g => `<rect class="${g.id === "G3" ? "c-alt" : g.id === "G0" || g.id === "G1" ? "c-hl" : "c-box"}" x="${g.x}" y="${g.y}" width="${g.w}" height="52" rx="10"/><text class="t-s" x="${g.x + 10}" y="${g.y + 22}">${g.lines[0]}</text><text class="t-s" x="${g.x + 10}" y="${g.y + 40}">${g.lines[1]}</text>`).join("")}
${gEdge("G0", "G2", -8)}
${gEdge("G1", "G2", 10)}
${gEdge("G2", "G3", 0)}
<path class="ar" d="M ${GB.G1.x + GB.G1.w} ${GB.G1.y + 40} C 340 214, 470 210, ${GB.G3.x + 40} ${GB.G3.y + 54}"/>
<text class="t-s" x="20" y="238">tracks between groups: Palanpur -&gt; Ahmedabad (G0 to G2), Rajkot -&gt; Ahmedabad (G1 to G2),</text>
<text class="t-s" x="20" y="256">Mundra -&gt; Vadodara (G1 to G3), Vatva -&gt; Vadodara (G2 to G3)</text>
<text class="t-s" x="20" y="274">shaded: sources, with no track in from another group; amber: the only sink</text>
<text class="t-s" x="20" y="292">longest run: G1, then G2, then G3 = 3 + 2 + 3 = 8 yards</text>
</svg>`
    },
    {
      id: "why-reverse", title: "Why pass 2 searches the reversed graph from the latest finisher",
      alt: "Two components: X with vertices a and b on a cycle, and Y with vertices c and d on a cycle, and one edge from b in X to c in Y. In pass 1 the search starts at a, goes to b, then to c and d, which finish first, then b and then a finish: a finishes last, and it lies in X, the component that the edge leaves. In the reversed graph the edge points from c to b, into X, so a backward search from a reaches only a and b: exactly X. The next unassigned vertex in finishing order is c, whose backward search reaches c and d; the edge to b leads to a vertex already assigned and is ignored.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="22">pass 1 on the graph</text>
<rect class="c-mute" x="14" y="36" width="140" height="150" rx="12"/><text class="t-s" x="24" y="56">X</text>
<rect class="c-mute" x="174" y="36" width="140" height="150" rx="12"/><text class="t-s" x="184" y="56">Y</text>
<rect class="c-hl" x="44" y="70" width="80" height="30" rx="6"/><text class="t-s" x="84" y="90" text-anchor="middle">a · fin 4</text>
<rect class="c-box" x="44" y="140" width="80" height="30" rx="6"/><text class="t-s" x="84" y="160" text-anchor="middle">b · fin 3</text>
<rect class="c-box" x="204" y="140" width="80" height="30" rx="6"/><text class="t-s" x="244" y="160" text-anchor="middle">c · fin 2</text>
<rect class="c-box" x="204" y="70" width="80" height="30" rx="6"/><text class="t-s" x="244" y="90" text-anchor="middle">d · fin 1</text>
<path class="ar" d="M 70 102 L 70 138"/><path class="ar" d="M 98 138 L 98 102"/>
<path class="ar" d="M 230 138 L 230 102"/><path class="ar" d="M 258 102 L 258 138"/>
<path class="ar" d="M 126 155 L 202 155"/>
<text class="t t-b" x="340" y="22">pass 2 on the reversed graph</text>
<rect class="c-hl" x="334" y="36" width="140" height="150" rx="12"/><text class="t-s" x="344" y="56">X: found first</text>
<rect class="c-mute" x="494" y="36" width="140" height="150" rx="12"/><text class="t-s" x="504" y="56">Y: found next</text>
<rect class="c-box" x="364" y="70" width="80" height="30" rx="6"/><text class="t-s" x="404" y="90" text-anchor="middle">a</text>
<rect class="c-box" x="364" y="140" width="80" height="30" rx="6"/><text class="t-s" x="404" y="160" text-anchor="middle">b</text>
<rect class="c-box" x="524" y="140" width="80" height="30" rx="6"/><text class="t-s" x="564" y="160" text-anchor="middle">c</text>
<rect class="c-box" x="524" y="70" width="80" height="30" rx="6"/><text class="t-s" x="564" y="90" text-anchor="middle">d</text>
<path class="ar" d="M 390 102 L 390 138"/><path class="ar" d="M 418 138 L 418 102"/>
<path class="ar" d="M 550 138 L 550 102"/><path class="ar" d="M 578 102 L 578 138"/>
<path class="ar" d="M 522 155 L 446 155"/>
<text class="t-s" x="20" y="210">a finishes last, so its component has no edge coming in. Reversed, no edge leaves X:</text>
<text class="t-s" x="20" y="226">the search from a collects exactly X. The edge c -&gt; b then leads to a vertex already assigned.</text>
</svg>`
    }
  ],
  example: {
    title: "One-way freight tracks in Gujarat: groups, the condensation and a DP over it",
    tabs: [
      { label: "OneWayLoops.java", file: "practice/examples/m25-l2/OneWayLoops.java",
        output: "finishing order: Hazira, Ankleshwar, Vadodara, Vatva, Ahmedabad, Rajkot, Mundra, Kandla, Palanpur\nKosaraju group 0: {Palanpur}\nKosaraju group 1: {Kandla, Mundra, Rajkot}\nKosaraju group 2: {Ahmedabad, Vatva}\nKosaraju group 3: {Vadodara, Ankleshwar, Hazira}\nTarjan group 0: {Vadodara, Ankleshwar, Hazira}\nTarjan group 1: {Ahmedabad, Vatva}\nTarjan group 2: {Kandla, Mundra, Rajkot}\nTarjan group 3: {Palanpur}\ncondensation edges: [[2], [2, 3], [3], []]\nsources 2, sinks 1: new one-way tracks needed so every yard reaches every other: 2\nmost yards one freight run can visit (each counted once): 8\n" }
    ],
    note: `<p>Run it with <code>java --source 21 OneWayLoops.java</code>. Pass 1 starts at Kandla and goes round its loop to Ahmedabad and on to the Vadodara loop, so Hazira finishes first; Palanpur, searched last because nothing else reaches it, finishes last and starts pass 2. Both algorithms find the same four groups, numbered in opposite orders: Kosaraju's in a topological order of the condensation (every edge goes from a smaller group number to a larger one), Tarjan's sinks first. The condensation is printed as one set of successors per group. Because Kosaraju's numbering is topological, the DP for "the most yards on one run" fills <code>best</code> from the last group back: best[3] = 3, best[2] = 2 + 3, best[1] = 3 + max(5, 3) = 8.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>In OneWayLoops, which yard finishes last in pass 1, and therefore starts the first group of pass 2?</p>`,
      answer: "Palanpur", accept: ["Palanpur", "palanpur", "8", "yard 8"],
      explain: `<p>Pass 1 starts at Kandla (vertex 0) and reaches every yard except Palanpur, whose only track leads out of it. The outer loop then starts a new search at Palanpur, which finishes last. Its group, {Palanpur}, is a source of the condensation, so the backward search from it finds only itself.</p>` },
    { type: "choose", q: `<p>Why does Kosaraju's second pass search the <i>reversed</i> graph?</p>`,
      options: [
        { t: "The latest finisher lies in a source component; in the reversed graph that component has no edge leaving it, so the search collects exactly its members", ok: true, why: "Edges that entered the component now leave other components towards it, and those were already assigned or are not reachable backwards from it." },
        { t: "Reversing the edges makes the graph acyclic", ok: false, why: "Reversal keeps every cycle, just turned round; only the condensation is acyclic." },
        { t: "So that each vertex is visited a second time with fresh timestamps", ok: false, why: "Pass 2 uses no timestamps; it only marks components." },
        { t: "It does not matter: the original graph gives the same components", ok: false, why: "On the original graph the search from a source component flows into the components below it and merges them (CSES1683#w2)." }
      ] },
    { type: "fixbug", q: `<p>This Tarjan search merges vertices that are not strongly connected: on the edges 0 → 1, 0 → 2, 2 → 1 (no cycle at all), <code>TarjanBug.java</code> prints <code>without the onStack check: [[1], [0, 2]]</code>. Fix the line for an already discovered neighbour.</p>`,
      code: "for (int v : adj.get(u)) {\n    if (disc[v] == -1) { dfs(v); low[u] = Math.min(low[u], low[v]); }\n    else low[u] = Math.min(low[u], disc[v]);\n}",
      answer: "else if (onStack[v]) low[u] = Math.min(low[u], disc[v]);",
      accept: ["else if (onStack[v]) low[u] = Math.min(low[u], disc[v]);", "else if (onStack[v]) low[u] = Math.min(low[u], disc[v])", "if (onStack[v])", "else if (onStack[v])"],
      explain: `<p>Vertex 1 finished first and was popped as its own component. When 2 later looks at 1, that edge leads into a <i>finished</i> component, which can never be in the same component as 2. Without the check, low[2] drops to disc[1], 2 is not recognised as the start of its own component, and it is popped together with 0. With <code>onStack[v]</code> the program prints <code>[[1], [2], [0]]</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m25-l2/TarjanBug.java", run: true, output: "without the onStack check: [[1], [0, 2]]\nwith the onStack check:    [[1], [2], [0]]\n" }
  ],
  mistakes: [
    { mistake: `<p>Running pass 2 in increasing finishing order.</p>`,
      fix: `<p>The earliest finisher lies in a sink of the condensation; a backward search from it spreads into every component that leads to it and merges them. Walk <code>order</code> from the end (CSES1683#w1).</p>` },
    { mistake: `<p>Running pass 2 on the original edges.</p>`,
      fix: `<p>Forwards, the search from the latest finisher flows out of its source component into everything downstream. Pass 2 must follow the edges backwards (CSES1683#w2).</p>` },
    { mistake: `<p>In Tarjan's algorithm, lowering <code>low[u]</code> from a discovered vertex that is no longer on the stack.</p>`,
      fix: `<p>That vertex belongs to a finished component, and the edge to it is a one-way exit. Keep a <code>boolean[] onStack</code> and use <code>disc[v]</code> only when <code>onStack[v]</code> (<code>TarjanBug.java</code>).</p>` },
    { mistake: `<p>Checking "is v on the stack?" with <code>ArrayDeque.contains</code>.</p>`,
      fix: `<p>contains scans the whole deque, O(n) per check, so the search becomes O(n · m) on large inputs (CSES1683#w3). A boolean array makes it O(1).</p>` },
    { mistake: `<p>Recursing on 10⁵ vertices with the default stack, or forgetting vertices with no edges.</p>`,
      fix: `<p>A long path or ring makes the search n levels deep: use an explicit stack or a big-stack thread. Start a search from every unvisited vertex; an isolated vertex is a component of size 1 and must still get a label.</p>` }
  ],
  production: `<p>Compilers meet strongly connected components in call graphs: a group of mutually recursive functions is an SCC, and LLVM, for example, organises its inter-procedural passes as "CGSCC" passes that visit the call graph's components bottom-up, so that callees are optimised before their callers and a recursive group is handled as a unit. Package managers and build tools report dependency cycles by finding components with more than one member. Model checkers search a system's state graph for components that a run can loop in for ever, which is how they find executions that never make progress. Inside the SCC machinery itself, 2-SAT solvers decide whether a set of "a or b" constraints can all hold, which appears in scheduling and configuration checks. For Rail Saathi's freight network, the components answer "which yards can exchange wagons in both directions?", and the condensation answers "how many one-way links would close every gap?" The trade-off between the two algorithms is small: Kosaraju needs the reversed graph and two passes; Tarjan needs one pass and an extra stack, and is slightly harder to get right.</p>`,
  deeper: `<p><b>2-SAT.</b> Each boolean variable x has two vertices, x and ¬x. A clause "a or b" becomes the edges ¬a → b and ¬b → a ("if a is false, b must be true"). The constraints can all be satisfied exactly when no variable shares a component with its negation, and an assignment comes from the components' topological order: set x true when x's component comes after ¬x's (CSES 1684 Giant Pizza). It runs in O(variables + clauses).</p>
<p><b>Making a graph strongly connected.</b> With k &gt; 1 components, at least max(sources, sinks) new edges are needed, because every source needs an edge in and every sink an edge out; Eswaran and Tarjan (1976) showed that this many always suffice, by pairing sinks with sources (CSES 1685 New Flight Routes asks for the edges themselves).</p>
<p><b>Path-based algorithms.</b> Gabow's algorithm keeps a second stack of candidate roots instead of low-links, with the same O(V + E) bound. All three algorithms are linear; the choice is about constant factors and how the output is needed.</p>
<p><b>Why the finishing-time lemma uses the white-path theorem.</b> If the first vertex x discovered in X ∪ Y lies in X, then at that moment every vertex of X ∪ Y is unvisited and reachable from x by unvisited vertices, so all of them become descendants of x and finish before x does. That is the step the correctness proof below relies on.</p>
<p><b>Undirected graphs.</b> There, "strongly connected" is just "connected", and BFS, DFS or union-find (module 19) find the components; bridges and articulation points (25.1) are the undirected questions about fragility.</p>`,
  interview: {
    answer: `<p>"I'd find the strongly connected components with Kosaraju's algorithm. Pass one runs a depth-first search over every vertex and records each vertex when it finishes, after everything it reaches. Pass two walks that finishing order from the end, and from each vertex that has no component yet it searches the reversed graph, labelling everything unlabelled it reaches. The key fact is that if an edge goes from component X to component Y, some vertex in X finishes after all of Y, so the latest finisher sits in a component nothing else enters. Reversed, nothing leaves that component, so the backward search collects exactly it. Both passes are O(V plus E), and the reversed graph costs another O(V plus E) memory. For a hundred thousand vertices I'd write the searches with an explicit stack, because a long path would overflow Java's default stack. If the problem then asks something about paths, I'd shrink each component to one vertex: the result is a DAG, so I can run a DP in topological order, which Kosaraju's numbering already gives me."</p>`,
    followups: [
      { q: "How does Tarjan's algorithm differ?", a: "It needs one search: discovery times, low-links and a stack of open vertices. low only uses vertices still on the stack, and when low[u] equals disc[u], u is the first vertex of its component, so I pop down to u. Components come out sinks first." },
      { q: "What is the fewest number of edges to add so that every vertex reaches every other?", a: "Zero if there is one component. Otherwise condense and count sources and sinks of the DAG; the answer is the larger of the two, because each source needs an incoming edge and each sink an outgoing one, and that many can always be paired up." }
    ]
  },
  recall: {
    line: "SCC: mutual reachability; condensation is a DAG. Kosaraju: finish order on G, then reversed-graph searches from the latest finisher, components in topological order. Tarjan: one DFS, onStack, low via on-stack vertices only, pop at low == disc. O(V + E); iterative for 10⁵.",
    cards: [
      { front: "Which cues point to strongly connected components?", back: "Directed edges and \"can reach each other\", \"groups where everyone reaches everyone\", \"is every city reachable from every other\", cycles treated as units, collecting values with revisits allowed, or 2-SAT clauses." },
      { front: "Kosaraju's invariant in pass 2?", back: "The unassigned vertex that finished last lies in a component no other unassigned component can enter; a search on the reversed graph over unassigned vertices collects exactly that component." },
      { front: "Tarjan's rule for low and for popping?", back: "low[u] = min over tree children's low and disc of neighbours still on the stack (ignore finished components). When low[u] == disc[u], pop the stack down to u: that is u's component." },
      { front: "Costs and Java traps for SCCs?", back: "O(V + E) time; Kosaraju also stores the reversed graph. Recursion can be V deep (use an explicit stack or a big-stack thread); onStack as boolean[], never ArrayDeque.contains." },
      { front: "What does the condensation give you?", back: "A DAG: run DP in topological order (Kosaraju's labels), count sources and sinks (fewest new edges to strongly connect = max of the two), or answer reachability between components." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Finding strongly connected components, building the condensation graph", url: "https://cp-algorithms.com/graph/strongly-connected-components.html" },
    { title: "Sedgewick and Wayne, Algorithms (4th ed.), section 4.2: Directed Graphs (Kosaraju–Sharir)", url: "https://algs4.cs.princeton.edu/42digraph/" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 17: Strong connectivity and 2SAT", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "Edges: 0 → 1, 1 → 2, 2 → 0, 2 → 3, 3 → 4. How many strongly connected components are there?",
      options: [
        { t: "3: {0, 1, 2}, {3}, {4}", ok: true, why: "0, 1 and 2 form a cycle; 3 and 4 lie on no cycle, so each is a component on its own." },
        { t: "1, because the graph is connected", ok: false, why: "Connected ignoring directions is not enough: 4 cannot reach 0." },
        { t: "2: {0, 1, 2} and {3, 4}", ok: false, why: "3 reaches 4, but 4 does not reach 3." },
        { t: "5: every vertex alone", ok: false, why: "0, 1 and 2 reach each other round the cycle." }
      ] },
    { type: "short", q: "A condensation has 5 components: 2 sources and 3 sinks. What is the fewest number of new edges that makes the whole graph strongly connected? (a number)",
      answers: ["3", "three"], why: "Every sink needs an outgoing edge and every source an incoming one; max(2, 3) = 3 edges, pairing sinks with sources, always suffice." },
    { type: "single", q: "In which order does Kosaraju's second pass consider the vertices?",
      options: [
        { t: "Decreasing finishing time from pass 1", ok: true, why: "The latest finisher lies in a source component, which a backward search can collect without leaking into others." },
        { t: "Increasing finishing time", ok: false, why: "The earliest finisher lies in a sink, and a backward search from it reaches every component that leads to it (CSES1683#w1)." },
        { t: "Increasing vertex number", ok: false, why: "Vertex numbers say nothing about the component structure." },
        { t: "Any order, as long as the reversed graph is used", ok: false, why: "From a vertex in a non-source component, the backward search reaches other unassigned components too." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Directed edges (one-way tracks, teleporters, dependencies) and \"each can reach the other\", or \"groups in which everyone reaches everyone\"",
      "\"Can every city reach every other?\" or \"the fewest one-way links to add so that it can\"",
      "Cycles must be treated as single units before ordering or DP: collect coins with revisits allowed, longest route through groups",
      "Boolean constraints of the form \"a or b\" over many variables: 2-SAT on the implication graph",
      "n up to 10⁵ and m up to 2·10⁵, so reachability from every vertex (n · (n + m)) is too slow"
    ],
    not: [
      "Not for undirected graphs: there, components are plain connected components (BFS, DFS, union-find)",
      "Not when the graph is guaranteed to be a DAG: topological order directly (20.1)",
      "Not for reachability from one source only: one BFS or DFS",
      "Not for edges or stations whose removal disconnects an undirected network: low-links for bridges (25.1)"
    ]
  },
  idea: "The vertex that finishes last in a depth-first search lies in a component that nothing else can enter, so a search backwards from it collects exactly that component; repeating with the next latest finisher peels off the components in topological order.",
  invariant: "// pass 2, walking order from the end: the next unassigned vertex lies in a component that no\n// other unassigned component can enter, so a search on the reversed edges over unassigned\n// vertices collects exactly that component",
  correctness: `<p><b>Lemma.</b> Let X ≠ Y be components with an edge from X to Y, and let f(Z) be the latest finishing time of a vertex in Z. Then f(X) &gt; f(Y). <i>Case 1:</i> the first vertex x discovered in X ∪ Y is in X. At that moment every vertex of X ∪ Y is unvisited and reachable from x through unvisited vertices (inside X, then over the edge, then inside Y), so all of them become descendants of x and finish before x: f(X) ≥ finish(x) &gt; f(Y). <i>Case 2:</i> it is a vertex y of Y. Y cannot reach X, or X and Y would be one component, so the search from y finishes all of Y without discovering any vertex of X; every vertex of X finishes later, so f(X) &gt; f(Y).</p>
<p><b>Pass 2</b> (induction on the number of components found). Suppose the components found so far are exactly the first components peeled off. Let s be the unassigned vertex with the latest finishing time, in component X. No unassigned component Y has an edge into X, because then f(Y) &gt; f(X) by the lemma, contradicting the choice of s. In the reversed graph, the edges leaving X are the original edges entering X, which come only from assigned components or from X itself. So the backward search from s over unassigned vertices stays inside X, and it reaches all of X because X is strongly connected in the reversed graph too. The search labels exactly X.</p>
<p><b>Termination and order.</b> Each round labels one whole component, so after k rounds every vertex has a label. Each component found is a source among the remaining ones, so the labels follow a topological order of the condensation.</p>`,
  cost: `<p><b>Kosaraju.</b> Building the adjacency lists and their reverse: O(V + E) time and 2(V + E) space. Pass 1 visits each vertex once and scans each edge once: O(V + E). Pass 2 does the same on the reversed graph. Total O(V + E): about 3·10⁵ vertex and edge visits per pass for 10⁵ vertices and 2·10⁵ edges. <b>Tarjan.</b> One search, O(V + E), plus the stack and the <code>onStack</code> array, O(V); no reversed graph. <b>Condensation.</b> One pass over the edges with a set per component to remove duplicate edges, O(V + E) expected with <code>HashSet</code>. <b>Java details.</b> <code>int[][]</code> adjacency avoids up to 4·10⁵ boxed <code>Integer</code> objects for the graph and its reverse; iterative searches avoid a recursion as deep as V. The brute force, a reachability search from every vertex, is O(V · (V + E)), about 3·10¹⁰ steps, plus V² bits to store the answers.</p>`,
  template: {
    file: "practice/templates/m25-l2.java",
    varies: `<p>What varies between problems: the <b>labels</b> (planets 1..n, so allocate n + 1 or shift); <b>what you report</b> (the number of components and a label per vertex, the members of each, or only whether there is one component); what you do with the <b>condensation</b> (count sources and sinks, sum values per component and run a DP in Kosaraju's label order, or answer reachability); and <b>which algorithm</b>: iterative Kosaraju for very deep graphs, recursive Tarjan on a big-stack thread when one pass and no reversed graph matter.</p>`
  },
  trace: {
    widget: "graph", engine: "scc",
    input: { n: 7, edges: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 5], [5, 3], [2, 6], [6, 4]] },
    intro: `<p>Three groups hide here: the loop 0 → 1 → 2, the loop 3 → 4 → 5, and vertex 6 between them. In pass 1, predict which vertex the search visits next and which one finishes next; notice that the loop 3–4–5 is reached through 6 and finishes first. In pass 2, predict which vertex starts each component and which vertices a backward search pulls in.</p>`,
    second: { input: { n: 5, edges: [[0, 1], [1, 0], [1, 2], [2, 3], [3, 2], [3, 4]] },
      columns: ["pass", "u", "order"],
      intro: `<p>Now by hand: one row each time a vertex is visited or finishes, with the pass, the vertex u and the finishing order so far (in pass 2 the order no longer changes). Check: the finishing order is 4, 3, 2, 1, 0, and pass 2 finds three components, {0, 1}, {2, 3} and {4}, in that order.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put Kosaraju's two passes in order",
    lines: [
      { code: "static void finish(int u) {", indent: 0 },
      { code: "seen[u] = true;", indent: 1 },
      { code: "for (int v : adj.get(u)) if (!seen[v]) finish(v);", indent: 1 },
      { code: "order.add(u);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "static void collect(int u, int c) {", indent: 0 },
      { code: "comp[u] = c;", indent: 1 },
      { code: "for (int v : radj.get(u)) if (comp[v] == -1) collect(v, c);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "static void label() {", indent: 0 },
      { code: "for (int i = n - 1; i >= 0; i--)", indent: 1 },
      { code: "if (comp[order.get(i)] == -1) collect(order.get(i), k++);", indent: 2 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "for (int v : adj.get(u)) if (comp[v] == -1) collect(v, c);", indent: 1, defect: "wrong-technique", why: "Pass 2 must follow the edges backwards; forwards, the search leaves its source component and merges everything downstream (CSES1683#w2)." },
      { code: "for (int i = 0; i < n; i++)", indent: 1, defect: "invariant", why: "Increasing finishing order starts from a sink, whose backward search reaches every component that leads to it (CSES1683#w1)." },
      { code: "seen[u] = true; order.add(u);", indent: 1, defect: "update-order", why: "Recording a vertex when it is discovered gives the visit order, not the finishing order, and the lemma about the latest finisher no longer holds." }
    ]
  },
  ladder: {
    warmup: ["CSES1682"],
    core: ["CSES1683", "P0802"],
    stretch: ["P1857"],
    disguised: ["P1557"],
    deeper: [
      { title: "CSES 1686 Coin Collector (condense, then a longest-path DP over the DAG)", url: "https://cses.fi/problemset/task/1686" },
      { title: "CSES 1684 Giant Pizza (2-SAT with strongly connected components)", url: "https://cses.fi/problemset/task/1684" },
      { title: "CSES 1685 New Flight Routes (the fewest new edges to make a graph strongly connected)", url: "https://cses.fi/problemset/task/1685" }
    ]
  },
  bugs: [{ ref: "CSES1683#w1" }, { ref: "CSES1683#w2" }, { ref: "CSES1683#w3" }],
  whatIf: [
    { q: "What if the graph is undirected?", a: "Then each edge goes both ways, and the components are the ordinary connected components: one BFS or DFS per component, or union-find. The two-pass machinery is unnecessary." },
    { q: "What if you must add the fewest one-way tracks so that every yard reaches every other?", a: "Condense, then count the sources and sinks of the DAG; the answer is max(sources, sinks), or 0 if there is only one component (2 for the worked example)." },
    { q: "What if every yard holds wagons and a train may revisit yards, collecting as many wagons as possible?", a: "Inside a component the train can collect everything, so give each component the sum of its wagons and run a longest-path DP over the condensation in topological order (Coin Collector, CSES 1686)." },
    { q: "What if the input is a list of constraints \"a or b\" over 10⁵ yes-or-no choices?", a: "Build the implication graph (¬a → b, ¬b → a) and find its components: the choices are consistent exactly when no variable shares a component with its negation (2-SAT)." }
  ],
  contrast: {
    pattern: "topo-sort",
    text: `<p><b>Topological order or SCCs?</b> Both order a directed graph. A topological order exists only when there are no cycles: on a graph with a cycle Kahn's algorithm stops with vertices left over, and a DFS meets an edge to a grey vertex. Strongly connected components are what you need when cycles are allowed and matter: the question is about mutual reachability, or a whole cycle should count as one unit. Cue: "no cycles" or a guaranteed DAG means topological order; "one-way", "can each reach the other", "loops are allowed" means SCCs first, and then a topological order of the condensation.</p>`
  }
};
