// Lesson 18.6 · Bipartite graphs and cycles. Outputs were recorded with Java 21.0.13 from the files
// in practice/examples/m18-l6/.
const L = { 0: [340, 40], 3: [240, 120], 4: [440, 120], 1: [160, 200], 5: [300, 200], 2: [520, 200] };
const lnode = (i, side) => `<circle class="${side ? "c-hatch" : "c-box"}" cx="${L[i][0]}" cy="${L[i][1]}" r="18"/><text class="t t-b" x="${L[i][0]}" y="${L[i][1] + 5}" text-anchor="middle">${i}</text>`;
const ledge = (a, b, cls) => `<path class="${cls || "ln"}" d="M ${L[a][0]} ${L[a][1]} L ${L[b][0]} ${L[b][1]}"/>`;
const D = { 0: [90, 120], 1: [200, 60], 2: [200, 180], 3: [310, 120] };
const dnode = (i, label) => `<circle class="${label === "grey" ? "c-hatch" : label === "black" ? "c-mute" : "c-box"}" cx="${D[i][0]}" cy="${D[i][1]}" r="18"/><text class="t t-b" x="${D[i][0]}" y="${D[i][1] + 5}" text-anchor="middle">${i}</text><text class="t-s" x="${D[i][0]}" y="${D[i][1] + 34}" text-anchor="middle">${label}</text>`;
const darrow = (a, b, cls) => {
  const [x1, y1] = D[a], [x2, y2] = D[b], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  return `<path class="${cls || "ar"}" d="M ${Math.round(x1 + ux * 20)} ${Math.round(y1 + uy * 20)} L ${Math.round(x2 - ux * 22)} ${Math.round(y2 - uy * 22)}"/>`;
};

export default {
  id: "m18-l6",
  minutes: 60,
  label: "Core",
  prereqs: ["m18-l2", "m18-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some graphs can be split into two sides so that every edge goes across: two teams where friends are always apart, two shifts where crew members who clash never meet. A search decides it: give the first vertex one colour and every neighbour the other. It fails exactly when an edge joins two vertices of the same colour, and that happens exactly when the graph has a cycle of odd length. Cycles matter in directed graphs too: a chain of dependencies that leads back to its start can never be satisfied, and depth-first search finds it as an edge back to a vertex that is still on the current path.</p>`,
  analogy: {
    text: `<p>Rail Saathi splits its crew into a day shift and a night shift, and some pairs must not share a shift. Put one member on days; everyone who clashes with her goes to nights; everyone who clashes with them goes to days, and so on. Nothing is ever chosen except the very first member of each group. If three people all clash with each other, the second and third are both forced onto nights, next to each other, and no roster can work.</p>`,
    limit: `<p>A real roster can add a third shift. With three colours the question changes completely: deciding whether a graph can be three-coloured is NP-complete, and no search like this one settles it in linear time.</p>`
  },
  how: `<p><b>Two-colouring.</b> A graph is <i>bipartite</i> when its vertices can be split into two sides with every edge going across. Colour it with BFS (or DFS): for every vertex that has no colour yet, give it colour 0 and search; an uncoloured neighbour of u gets <code>1 - colour[u]</code>; a neighbour that already has u's colour proves that no split exists. Two things are easy to forget. The outer loop: a search from vertex 0 colours only 0's component, and an odd cycle elsewhere is never examined (P0785#w1, CSES1668#w1). And the check itself: colouring neighbours is only half the invariant, the other half is that every edge ends up between two colours (P0785#w2).</p>
<p><b>Why it works: bipartite exactly when there is no odd cycle.</b> If a graph is bipartite, every cycle alternates between the sides, so it has even length. Conversely, in a BFS each vertex's colour is the parity of its layer, because a neighbour discovered from layer d lands in layer d + 1. Suppose the search finds an edge u–v whose ends have the same colour, so their layers have the same parity. Follow the BFS parents from u and from v up to the first vertex w they share. The two tree paths and the edge u–v form a cycle of length (d(u) − d(w)) + (d(v) − d(w)) + 1, which is odd, because d(u) + d(v) is even (first diagram). So the search reports "not bipartite" only when an odd cycle really exists, and if it finishes without a conflict, every edge joins two colours by construction. <code>CrewShifts.java</code> builds exactly that cycle from the parents, so the planner sees why the roster cannot work.</p>
<p><b>DFS colouring and its return value.</b> A recursive colouring works too, but the call must report failure only: <code>if (colour[v] == -1 &amp;&amp; !paint(v, 1 - c)) return false;</code>. Writing <code>return paint(v, ...)</code> returns the first neighbour's result and abandons the rest of u's list (P0785#w3).</p>
<p><b>Cycles in undirected graphs.</b> Run DFS or BFS remembering the vertex each vertex was reached from. Every edge to an already visited vertex closes a cycle, except the edge back to that parent, which is the tree edge seen from the other end; without the parent check every tree looks cyclic, as <code>CycleChecks.java</code> shows. Union-find (M19) answers the same question as edges arrive: an edge whose two ends are already in the same set closes a cycle. A counting fact helps too: a forest with V vertices and c components has exactly V − c edges, so a graph with V or more edges always has a cycle.</p>
<p><b>Cycles in directed graphs need three colours.</b> In a directed graph, reaching an already visited vertex proves nothing: in the diamond 0 → 1, 0 → 2, 1 → 3, 2 → 3, DFS reaches 3 a second time from 2, yet there is no cycle (second diagram). What matters is whether the vertex is still <i>on the current path</i>. White: not visited. Grey: its call is running, so it is an ancestor of the current vertex. Black: finished, everything reachable from it explored. An edge to a grey vertex is a back edge and closes a cycle; an edge to a black vertex is harmless. One visited flag merges grey and black and reports the diamond as cyclic (the fix-the-bug task). Lesson 18.2's visualiser runs this DFS on directed graphs too: edit its input to <code>directed: true</code> and it counts back edges. For deep graphs use the iterative version in the template, which keeps (vertex, next edge) frames on the heap and handled a chain of 10⁶ vertices without trouble. Kahn's algorithm (M20) detects directed cycles from the other side, by peeling off vertices with no incoming edges.</p>
<p><b>Eventual safe states (802).</b> A vertex is safe when every path from it ends at a dead end, that is, when no path reaches a cycle. The three colours answer it directly: run the DFS, and a vertex that finishes black is safe; a vertex that is still grey when a cycle is found stays grey and is unsafe, and so is anything that reaches it. In <code>CycleChecks.java</code> the cycle 0 → 1 → 3 → 0 makes 0, 1 and 3 unsafe, and 2, 4, 5 and 6 are safe.</p>`,
  diagrams: [
    {
      id: "odd-cycle", title: "BFS layers give the colours; an edge inside a layer closes an odd cycle",
      alt: "The second trace input drawn by BFS layers from vertex 0. Layer 0 holds 0. Layer 1 holds 3 and 4, the other colour. Layer 2 holds 1, 5 and 2, the colour of layer 0. Tree edges: 0–3, 0–4, 3–1, 3–5, 4–2. The edge 1–2 joins two vertices of layer 2, so both ends have the same colour. Following parents from 1 and 2 up to vertex 0 gives the cycle 1, 3, 0, 4, 2 and back to 1, of length 5: odd, so the graph is not bipartite.",
      svg: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
${ledge(0, 3)}${ledge(0, 4)}${ledge(3, 1)}${ledge(3, 5)}${ledge(4, 2)}<path class="ln-dash" d="M 160 200 C 240 250 440 250 520 200"/>
${lnode(0, false)}${lnode(3, true)}${lnode(4, true)}${lnode(1, false)}${lnode(5, false)}${lnode(2, false)}
<text class="t-s" x="20" y="44">layer 0: colour 0</text>
<text class="t-s" x="20" y="124">layer 1: colour 1</text>
<text class="t-s" x="480" y="124">(hatched)</text>
<text class="t-s" x="20" y="204">layer 2: colour 0</text>
<text class="t-s" x="250" y="258">edge 1–2 inside layer 2: same colour</text>
<text class="t-s" x="380" y="44">cycle 1–3–0–4–2–1: length 5, odd</text>
</svg>`
    },
    {
      id: "three-colours", title: "Directed graphs: only an edge to a grey vertex is a cycle",
      alt: "Left: the diamond 0 to 1, 0 to 2, 1 to 3, 2 to 3, in the middle of a DFS from 0. Vertex 0 and vertex 2 are grey, on the current path; vertices 1 and 3 are black, finished. The edge from 2 to 3 reaches a black vertex: no cycle, although 3 has been visited before. With a single visited flag this edge would be reported as a cycle. Right: if an edge 3 to 0 is added, then while 3 is grey the edge from 3 reaches 0, which is grey: a back edge, so there is a cycle 0, 1, 3, 0.",
      svg: `<svg viewBox="0 0 640 240" xmlns="http://www.w3.org/2000/svg">
${darrow(0, 1)}${darrow(0, 2)}${darrow(1, 3)}${darrow(2, 3, "ar-muted")}
${dnode(0, "grey")}${dnode(1, "black")}${dnode(2, "grey")}${dnode(3, "black")}
<text class="t-s" x="20" y="30">dfs(0) has called dfs(2)</text>
<text class="t-s" x="170" y="228">edge 2 to 3: 3 is black, finished: no cycle</text>
<text class="t t-b" x="400" y="60">add the edge 3 to 0:</text>
<text class="t-s" x="400" y="84">while dfs(3) runs, 0 is grey</text>
<text class="t-s" x="400" y="102">(on the path 0, 1, 3),</text>
<text class="t-s" x="400" y="120">so the edge 3 to 0 is a back edge:</text>
<text class="t-s" x="400" y="138">the cycle 0, 1, 3, 0</text>
<text class="t-s" x="400" y="180">one visited flag cannot tell</text>
<text class="t-s" x="400" y="198">grey from black</text>
</svg>`
    }
  ],
  example: {
    title: "Crew shifts with an odd cycle as proof, and three kinds of cycle check",
    tabs: [
      { label: "CrewShifts.java", file: "practice/examples/m18-l6/CrewShifts.java",
        output: "8 crew, 7 clashes: shifts [0, 1, 0, 1, 0, 1, 0, 1]\nwith clash 4-6 added: impossible, odd cycle 5 - 4 - 6 - 5 (3 members)\na 5-member ring: impossible, odd cycle 2 - 1 - 0 - 4 - 3 - 2 (5 members)\n" },
      { label: "CycleChecks.java", file: "practice/examples/m18-l6/CycleChecks.java",
        output: "undirected: tree false, triangle true; without the parent check the tree true\ndirected diamond: three colours false, one flag true\ndiamond plus 3 -> 0: three colours true\neventual safe states [2, 4, 5, 6]\n" }
    ],
    note: `<p>Run them with <code>java --source 21 CrewShifts.java</code> and <code>java --source 21 CycleChecks.java</code>. The first roster has two groups, a ring of four and a chain of four, and the outer loop starts a second search at member 4. Adding the clash 4–6 makes 4, 5 and 6 a triangle: 5 and 6 are both forced onto shift 1, and walking their BFS parents up to 4 prints the triangle. The five-member ring is an odd cycle all by itself. In the second program the undirected check ignores the edge back to the parent, the directed check reports only edges to grey vertices, and the safe-state search leaves 0, 1 and 3 grey because they lie on the cycle 0 → 1 → 3 → 0.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>BFS two-colouring starts at vertex 0 with colour 0, on the undirected edges <code>[[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]</code> stored at both ends in that order. What is the colour array at the end?</p>`,
      answer: "[0, 1, 1, 0, 1]", accept: ["[0, 1, 1, 0, 1]", "0 1 1 0 1", "0, 1, 1, 0, 1", "[0,1,1,0,1]"],
      explain: `<p>0 gets 0; its neighbours 1 and 2 get 1; 1's neighbour 3 gets 0, and when 2 looks at 3 the colours differ, as they should; 3's neighbour 4 gets 1. The cycle 0–1–3–2 has length 4, so the graph is bipartite. Adding the edge 1–2 creates the triangle 0–1–2 and the check fails. <code>ColourPredict.java</code> prints <code>colour [0, 1, 1, 0, 1], bipartite true</code> and, with 1–2, <code>bipartite false</code>.</p>` },
    { type: "choose", q: `<p>Each timetable update in Rail Saathi lists the updates it depends on, which must be applied first. You must decide whether some order of applying all updates exists. What do you check?</p>`,
      options: [
        { t: "Whether the directed dependency graph has a cycle: DFS with white, grey and black", ok: true, why: "An order exists exactly when there is no directed cycle; an edge to a grey vertex is a dependency chain that leads back to itself." },
        { t: "Whether the graph is bipartite", ok: false, why: "Two-colouring answers a different question, whether the updates split into two sides: the chain A → B → C is bipartite and has an order, and the pair A → B → A is bipartite too but has none." },
        { t: "An undirected cycle check with a parent", ok: false, why: "Ignoring directions reports the diamond A → B, A → C, B → D, C → D as cyclic, although applying A, B, C, D in that order works." },
        { t: "A DFS with one visited flag that reports any edge to a visited update", ok: false, why: "It cannot tell an update on the current path (a cycle) from one finished earlier (fine), so it rejects valid diamonds." }
      ] },
    { type: "fixbug", q: `<p>This directed cycle check uses one <code>visited</code> flag and reports a cycle on the diamond 0 → 1, 0 → 2, 1 → 3, 2 → 3. With a second array <code>onPath</code>, rewrite the method so that only an edge to a vertex on the current path counts.</p>`,
      code: "static boolean dfs(int u) {\n    visited[u] = true;\n    for (int v : out.get(u)) {\n        if (visited[v]) return true;\n        if (dfs(v)) return true;\n    }\n    return false;\n}",
      answer: "static boolean dfs(int u) { visited[u] = true; onPath[u] = true; for (int v : out.get(u)) { if (onPath[v]) return true; if (!visited[v] && dfs(v)) return true; } onPath[u] = false; return false; }",
      accept: ["onPath[u] = false;", "if (onPath[v]) return true;", "if (onPath[v]) return true; if (!visited[v] && dfs(v)) return true;"],
      explain: `<p>Set <code>onPath[u]</code> on entry and clear it on exit, so it is true exactly for grey vertices. An edge to an <code>onPath</code> vertex is a back edge; an edge to a visited vertex that is no longer on the path leads into finished work and is skipped. <code>TwoStateBug.java</code> prints <code>one flag: cycle true</code> and <code>on-path flag: cycle false</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m18-l6/ColourPredict.java", run: true, output: "colour [0, 1, 1, 0, 1], bipartite true\nwith 1-2 added: colour [0, 1, 1, 0, -1], bipartite false\n" },
    { file: "practice/examples/m18-l6/TwoStateBug.java", run: true, output: "one flag: cycle true\non-path flag: cycle false\n" }
  ],
  mistakes: [
    { mistake: `<p>Colouring only from vertex 0 (or pupil 1).</p>`,
      fix: `<p>A disconnected graph has several components, and the odd cycle may sit in one that the first search never touches (P0785#w1); in Building Teams the untouched pupils keep team 0 and the output is invalid (CSES1668#w1). Loop over every vertex and start a search at each uncoloured one.</p>` },
    { mistake: `<p>Giving uncoloured neighbours the other colour but never checking neighbours that already have one.</p>`,
      fix: `<p>Then every graph "succeeds", the triangle included (P0785#w2, CSES1668#w2). For each edge u–v, either colour v or confirm <code>colour[v] != colour[u]</code>.</p>` },
    { mistake: `<p>Returning the result of the first recursive call in a DFS colouring.</p>`,
      fix: `<p><code>return paint(v, …)</code> stops after the first neighbour, leaves the rest uncoloured, and a later restart gives them a colour that clashes: a bipartite path reported as false (P0785#w3). Return early only on failure.</p>` },
    { mistake: `<p>Storing a friendship, a clash or a dislike in one direction only.</p>`,
      fix: `<p>The relation is symmetric but the input lists it once. With "2 1" stored only as 2 → 1, pupil 1 sees no friends and both pupils end up in team 1: IMPOSSIBLE for a class that is easy to split (CSES1668#w3).</p>` },
    { mistake: `<p>Detecting directed cycles with one visited flag, or undirected cycles without the parent check.</p>`,
      fix: `<p>Directed: keep grey (on the path) separate from black (finished); only grey closes a cycle. Undirected: skip the edge back to the vertex you came from, or every tree edge looks like a cycle.</p>` }
  ],
  production: `<p>Cycle detection is how software finds deadlocks and impossible orders. Java's own <code>ThreadMXBean.findDeadlockedThreads()</code> finds cycles of threads in the relation "is waiting for a lock owned by": the Javadoc describes a deadlock exactly as a cycle in that graph. Database lock managers do the same with transactions waiting for each other's locks; PostgreSQL detects such deadlocks automatically and aborts one of the transactions involved. Build tools refuse a dependency cycle between modules, because no build order can satisfy it, and package managers must detect or tolerate cycles when they resolve versions. Bipartite graphs model two kinds of things joined only across: candidates and jobs, crew and duties, buyers and ads; assigning one to the other is bipartite matching, a flow problem (M25). Two-colouring itself appears whenever conflicts must be split two ways, such as two shifts, two exam sessions or two platforms. In Rail Saathi, a cycle among timetable updates blocks publishing, and the crew planner uses the odd cycle that the search returns as the explanation it shows.</p>`,
  deeper: `<p><b>Why the BFS proof needs layers.</b> The odd-cycle argument uses BFS's property that every edge joins two layers whose numbers differ by at most 1 (lesson 18.3). With a DFS colouring the conclusion still holds: an edge between two vertices of equal colour, together with the tree path between them, forms a cycle whose length is the difference of their depths plus 1, which is odd when the depths have the same parity.</p>
<p><b>Edge kinds in a directed DFS.</b> An edge u → v to a white vertex is a tree edge; to a grey vertex, a back edge (a cycle); to a black vertex discovered after u, a forward edge; to a black vertex discovered before u, a cross edge. Only back edges indicate cycles, which is why black must be distinguished from grey. Reverse finishing order is a topological order when there is no back edge (M20).</p>
<p><b>Finding the cycle itself.</b> Keep a parent for every vertex; when the back edge u → v is found, walk parents from u up to v and reverse: that is the cycle (CSES 1678 Round Trip II prints it). In an undirected graph, the edge u–v plus the tree path from u to v does the same (CSES 1669 Round Trip).</p>
<p><b>Parallel edges.</b> A full DFS still detects two parallel edges between u and v as a cycle, because the second copy is examined from u's side after the search has come back from v. The parent trick fails in another algorithm: when finding bridges (M25), a doubled edge must not be mistaken for the tree edge, so those searches skip the parent <i>edge</i>, by its index, not the parent vertex.</p>
<p><b>Odd cycles and other problems.</b> Bipartite graphs are exactly the graphs without odd cycles, and many questions become easy on them: maximum matching (Kőnig's theorem relates it to minimum vertex cover), and two-colouring is linear. Three-colouring is NP-complete, and 2-SAT, which looks like a colouring problem, is solved with strongly connected components (M25).</p>`,
  interview: {
    answer: `<p>"I'd read 'split into two groups so that every conflicting pair is apart' as asking whether the conflict graph is bipartite. I build adjacency lists with every conflict stored at both ends, then loop over all vertices, because the graph can be in several pieces. For each uncoloured vertex I give it colour 0 and run a BFS: an uncoloured neighbour gets the opposite colour and joins the queue, and a neighbour that already has my colour means two conflicting vertices are forced together, so I return false. The invariant is that every coloured vertex has the opposite colour to the vertex that reached it. It's correct because the colours are the parity of the BFS layers, so a same-colour edge closes a cycle of odd length, and a graph with an odd cycle can't be split; if no such edge appears, the colouring itself is the split. Every vertex is coloured once and every edge checked from both ends, so it's O(V + E) time and O(V) space. For directed dependency cycles I'd switch to a DFS with three colours, where only an edge to a grey vertex counts."</p>`,
    followups: [
      { q: "How would you show the interviewer why no split exists?", a: "When I find the same-colour edge u–v, I walk BFS parents from u and v up to their first common ancestor; the two paths plus the edge form a cycle, and its length is odd because u and v have the same layer parity. That cycle is the proof." },
      { q: "Why does a directed cycle check need three colours when an undirected one doesn't?", a: "In a directed graph you can reach a finished vertex again along a different path without any cycle, like the two arms of a diamond. Only an edge back to a vertex that is still on the current path closes a cycle, so I need grey for 'on the path' and black for 'finished'. In an undirected graph any second way back to a visited vertex, other than the parent edge, is a cycle." }
    ]
  },
  recall: {
    line: "Bipartite = no odd cycle: BFS from every uncoloured vertex, neighbours get 1 - colour, a same-colour edge fails. Undirected cycle: an edge to a visited vertex other than the parent. Directed cycle: an edge to a grey vertex.",
    cards: [
      { front: "Which statement cues point to two-colouring?", back: "Split people or items into two groups (teams, shifts, sides) so that given pairs (friends, clashes, dislikes) end up apart; or \"is the graph bipartite?\"." },
      { front: "Invariant and correctness argument of BFS two-colouring?", back: "Every coloured vertex has the opposite colour to the vertex that reached it (its colour is its layer's parity). A same-colour edge plus the two tree paths to their common ancestor is an odd cycle, so failure is always justified." },
      { front: "Cost of two-colouring and of cycle detection?", back: "O(V + E) time with adjacency lists, O(V) space for colours and the queue or stack; the iterative three-colour DFS keeps frames on the heap, so a 10⁶-vertex chain is fine." },
      { front: "Why does one visited flag fail for directed cycles?", back: "It cannot tell grey (on the current path: a back edge, a cycle) from black (finished: a forward or cross edge, no cycle), so the diamond 0→1, 0→2, 1→3, 2→3 looks cyclic." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Check whether a graph is bipartite", url: "https://cp-algorithms.com/graph/bipartite-check.html" },
    { title: "CP-Algorithms: Checking a graph for acyclicity and finding a cycle", url: "https://cp-algorithms.com/graph/finding-cycle.html" },
    { title: "Java SE 21 API: ThreadMXBean.findDeadlockedThreads (deadlocks as cycles)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.management/java/lang/management/ThreadMXBean.html" }
  ],
  quick: [
    { type: "single", q: "Which of these graphs is bipartite?",
      options: [
        { t: "A cycle of 6 vertices", ok: true, why: "Its length is even, so alternating colours around it works." },
        { t: "A cycle of 5 vertices", ok: false, why: "An odd cycle: going round, the colours alternate and the last vertex clashes with the first." },
        { t: "A square 0–1–2–3–0 plus the diagonal 0–2", ok: false, why: "The diagonal makes the triangle 0–1–2, an odd cycle." }
      ] },
    { type: "short", q: "A connected undirected graph has 10 vertices and 10 edges. How many cycles must it contain at least?",
      answers: ["1", "one", "at least 1", "at least one"], why: "A connected graph without a cycle is a tree with exactly V − 1 = 9 edges; a tenth edge joins two vertices already connected, closing at least one cycle." },
    { type: "match", q: "Match each situation in a directed DFS with what it means.",
      pairs: [
        ["Edge to a white vertex", "tree edge: go deeper"],
        ["Edge to a grey vertex", "back edge: a cycle"],
        ["Edge to a black vertex", "finished work: no cycle"],
        ["Vertex turns black", "everything reachable from it is explored"]
      ],
      why: "Grey vertices are the current path, so only an edge to one of them leads back to an ancestor; black vertices are done and cannot lead back to the path, or the search would have found it." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Split into two groups\" so that given pairs (friends, clashes, dislikes) are apart; \"is the graph bipartite?\"",
      "\"Can all courses / tasks / updates be finished?\" with dependencies: a directed cycle check",
      "\"Does this network contain a loop?\" or \"which edge creates a cycle?\" in an undirected graph",
      "\"Which nodes always end at a terminal / never reach a cycle?\": safe states with three colours"
    ],
    not: [
      "Not when there are three or more groups: k-colouring for k ≥ 3 is NP-complete; look for structure or backtracking (M17)",
      "Not when you need the order itself: topological sort (Kahn or DFS finishing order, M20)",
      "Not when edges arrive one by one and you must report the first that closes a cycle: union-find (M19, 684)"
    ]
  },
  idea: "Colour every vertex the opposite of the vertex that reached it and check every edge; for cycles, an edge to a visited vertex other than the parent (undirected) or to a vertex still on the current path (directed) closes one.",
  invariant: "// colour[v] == 1 - colour[parent[v]] for every coloured v; grey vertices are exactly the current DFS path",
  correctness: `<p><b>Two-colouring</b> (both directions of "bipartite ⇔ no odd cycle"). <i>If the search reports false</i>, it found an edge u–v with <code>colour[u] == colour[v]</code>. In BFS, colour equals layer parity, so d(u) ≡ d(v) (mod 2). Let w be the deepest common ancestor of u and v in the BFS tree; the tree paths w → u and w → v share only w, and with the edge u–v they form a cycle of length d(u) + d(v) − 2d(w) + 1, which is odd. A graph with an odd cycle cannot be two-coloured (colours alternate along any cycle, so a cycle must have even length). <i>If the search reports true</i>, every edge was checked when one of its ends was polled (each component was searched, thanks to the outer loop), and each check confirmed different colours, so the colouring is a valid split.</p>
<p><b>Undirected cycles.</b> If the search meets an edge u–v with v visited and v not u's parent, then v is connected to u through the search tree by a path that does not use the edge u–v, and the edge closes a cycle. Conversely, if the graph has a cycle, take the cycle's vertex x that is visited last; when x is processed, both of its cycle neighbours are already visited and at most one is its parent, so the other edge is reported.</p>
<p><b>Directed cycles</b> (white-path argument). <i>A back edge is a cycle:</i> an edge u → v with v grey means v is an ancestor of u on the current path, so v ⇝ u → v is a cycle. <i>A cycle yields a back edge:</i> let v be the first vertex of the cycle to turn grey. At that moment every other vertex of the cycle is white and reachable from v through white vertices, so all of them are discovered and finished while v is still grey; in particular the cycle's vertex u with edge u → v examines v while v is grey. Black vertices are finished, so an edge to one cannot return to the current path.</p>`,
  cost: `<p><b>Two-colouring:</b> every vertex is coloured and polled once, O(V), and every adjacency list is read once, so each undirected edge is examined twice, O(E): O(V + E) time with an <code>int[]</code> of colours and an <code>int[]</code> queue, O(V) extra space. The outer loop adds V checks. <b>Undirected cycle check:</b> the same O(V + E), and it can stop at the first cycle; the edge count alone (E ≥ V means a cycle) is O(1). <b>Directed three-colour DFS:</b> each vertex turns grey and black once and each edge is examined once, O(V + E); the recursion can be V deep, so the template's iterative version keeps two <code>int[V]</code> arrays of frames (vertex, next edge index) on the heap instead. <b>Safe states:</b> one DFS over all vertices, O(V + E), because every vertex is coloured once and never revisited. Reconstructing an odd cycle or a directed cycle walks parent pointers, O(V) at most.</p>`,
  template: {
    file: "practice/templates/m18-l6.java",
    varies: `<p>What varies: what the <b>two sides</b> mean (teams, shifts, groups) and how the answer is <b>printed</b> (true or false, colours 0 and 1, teams 1 and 2, IMPOSSIBLE); whether you need the <b>witness</b> (an odd cycle, a directed cycle) from parent pointers; <b>BFS or DFS</b> for the colouring; and for cycles, whether the graph is <b>directed</b> (three colours) or not (parent check), and whether edges arrive over time (union-find, M19). Checking every edge, and searching every component, never varies.</p>`
  },
  trace: {
    widget: "graph", engine: "bipartite",
    input: { n: 7, edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 4]] },
    intro: `<p>A graph in two pieces: the square 0–1–2–3 and the triangle 4–5–6. Before each step, predict which vertex starts the next component, which vertex leaves the queue, and for each neighbour whether it gets the other colour, already has it, or clashes. The square should colour cleanly, because its cycle has even length; watch what happens in the triangle, and notice that only the outer loop over all vertices ever reaches it.</p>`,
    second: { input: { n: 6, edges: [[0, 3], [0, 4], [1, 3], [2, 4], [1, 2], [3, 5]] }, columns: ["u", "v", "queue", "ok"],
      intro: `<p>Now colour this graph by hand with the same BFS, each edge stored at both ends in the order listed. Write one row for every neighbour check: the vertex u being processed, its neighbour v, the queue after the check, and <code>ok</code>. Keep the colours beside your table as you go (they are not one of the checked columns), and when <code>ok</code> turns false, write down the odd cycle that the clashing edge closes.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the two-colouring in order and indent it",
    lines: [
      { code: "int[] colour = new int[n];", indent: 0 },
      { code: "Arrays.fill(colour, -1);", indent: 0 },
      { code: "ArrayDeque<Integer> queue = new ArrayDeque<>();", indent: 0 },
      { code: "for (int s = 0; s < n; s++) {", indent: 0 },
      { code: "if (colour[s] != -1) continue;", indent: 1 },
      { code: "colour[s] = 0;", indent: 1 },
      { code: "queue.offer(s);", indent: 1 },
      { code: "while (!queue.isEmpty()) {", indent: 1 },
      { code: "int u = queue.poll();", indent: 2 },
      { code: "for (int v : adj.get(u)) {", indent: 2 },
      { code: "if (colour[v] == -1) { colour[v] = 1 - colour[u]; queue.offer(v); }", indent: 3 },
      { code: "else if (colour[v] == colour[u]) return false;", indent: 3 },
      { code: "}", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return true;", indent: 0 }
    ],
    distractors: [
      { code: "for (int s = 0; s < 1; s++) {", indent: 0, defect: "edge-case", why: "Searching from vertex 0 only leaves every other component unchecked, so an odd cycle elsewhere is missed (P0785#w1)." },
      { code: "if (colour[v] == -1) colour[v] = colour[u];", indent: 3, defect: "invariant", why: "A neighbour must get the opposite colour; copying u's colour makes every edge a clash." },
      { code: "return colour[v] != colour[u];", indent: 3, defect: "recursion", why: "Returning inside the loop decides the whole answer from the first neighbour checked and skips every other edge." }
    ]
  },
  ladder: {
    warmup: ["P0785"],
    core: ["CSES1668", "P0886"],
    stretch: ["P0802"],
    disguised: ["P0207"],
    deeper: [
      { title: "CSES 1669 Round Trip (print a cycle in an undirected graph)", url: "https://cses.fi/problemset/task/1669" },
      { title: "CSES 1678 Round Trip II (print a cycle in a directed graph)", url: "https://cses.fi/problemset/task/1678" }
    ]
  },
  bugs: [{ ref: "P0785#w1" }, { ref: "P0785#w2" }, { ref: "P0785#w3" }, { ref: "CSES1668#w3" }],
  whatIf: [
    { q: "What if you need three groups instead of two?", a: "Deciding three-colourability is NP-complete, so no linear search works in general. For small graphs (n ≤ 20) backtracking or bitmask DP over subsets works; otherwise look for structure the problem guarantees." },
    { q: "What if conflicts arrive one at a time and you must report the first one that makes a split impossible?", a: "Re-colouring after every edge is O(V + E) each time. Union-find with parity (each element stores whether it is on the same side as its parent) answers each new edge in near-constant time (M19)." },
    { q: "What if you must also say which edge to remove to break a cycle in an undirected graph?", a: "Process edges in input order with union-find: the first edge whose ends are already connected closes a cycle, and for a graph that is a tree plus one edge it is the answer to Redundant Connection (684, M19)." },
    { q: "What if the directed graph has 10⁶ vertices in a long chain?", a: "A recursive three-colour DFS would be 10⁶ calls deep and overflow the stack; use the iterative version with (vertex, next edge) frames on the heap, or Kahn's algorithm (M20), which needs no recursion." }
  ],
  contrast: {
    pattern: "topo-sort",
    text: `<p><b>Three-colour DFS or topological sort?</b> Both detect directed cycles. The colour DFS answers "is there a cycle, and where?" and gives safe states directly. Kahn's algorithm (M20) repeatedly removes vertices with no incoming edges; if it cannot remove them all, a cycle remains, and when it can, the removal order is a valid order of the tasks. Cue: "is it possible?" or "which nodes are safe?" fits the colours; "return an order" or "the minimum number of semesters" points to topological sort.</p>`
  }
};
