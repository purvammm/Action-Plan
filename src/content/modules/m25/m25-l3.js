// Lesson 25.3 · Euler paths and circuits: existence from degrees, Hierholzer's algorithm with a
// stack, directed and undirected, reconstructing an itinerary (332). Outputs were recorded with
// Java 21.0.13 from the files in practice/examples/m25-l3/. The trace inputs were checked with the
// graph/hierholzer engine.
const P = { Ahmedabad: [110, 70], Vadodara: [330, 70], Anand: [540, 70], Surat: [330, 200], Mumbai: [110, 200] };
const node = name => `<rect class="${name === "Ahmedabad" ? "c-hl" : name === "Mumbai" ? "c-alt" : "c-box"}" x="${P[name][0] - 50}" y="${P[name][1] - 16}" width="100" height="32" rx="6"/><text class="t-s" x="${P[name][0]}" y="${P[name][1] + 5}" text-anchor="middle">${name}</text>`;

export default {
  id: "m25-l3",
  minutes: 60,
  label: "Good to know",
  prereqs: ["m25-l2", "m18-l2", "m20-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>An Euler path runs along every edge of a graph exactly once; stations may be passed many times, but no track twice. Whether one exists depends only on how many edges meet at each station and on all the edges being reachable. Finding one needs no trial and error: walk along unused tracks until you are stuck, then back up, and whenever a station on the way back still has unused tracks, walk them as a detour. Writing down the stations in the order you finish with them, and reversing that list, gives the whole run.</p>`,
  analogy: {
    text: `<p>A track inspector has to ride every one-way segment of a district exactly once. He sets off and keeps riding until he reaches a station with nothing left to ride. That station must be where the whole job ends, so he notes it at the bottom of his report. Then he goes back along his route, and at the first station that still has an unridden segment he rides that loop, which always brings him back to the same station, and fits it into the report at that point.</p>`,
    limit: `<p>A real inspector would have to physically ride back; the algorithm only pops entries off a stack, so the "backing up" costs nothing and every segment is still ridden once in the final report.</p>`
  },
  how: `<p><b>Definitions.</b> An <i>Euler path</i> uses every edge exactly once; an <i>Euler circuit</i> is one that ends where it starts. Vertices may repeat. (Visiting every <i>vertex</i> exactly once is a different problem, the Hamiltonian path, which is NP-hard; lesson 23.5 solves small cases with bitmask DP.)</p>
<p><b>When one exists.</b> Each time a run passes through a station it uses one edge in and one edge out, so only the two ends can be unbalanced.</p>
<table>
<thead><tr><th></th><th>Euler circuit</th><th>Euler path</th></tr></thead>
<tbody>
<tr><td>Undirected</td><td>every degree even</td><td>exactly two odd degrees; the path runs from one to the other</td></tr>
<tr><td>Directed</td><td>in = out at every vertex</td><td>one vertex with out − in = 1 (the start), one with in − out = 1 (the end), the rest balanced</td></tr>
</tbody>
</table>
<p>In both cases all the edges must also be reachable from the start (vertices with no edges do not matter). The degree rule is necessary by the counting above, and Hierholzer's algorithm, which succeeds whenever it holds, proves it is sufficient. An easy check afterwards: the result has exactly E + 1 vertices, or some edges were unreachable.</p>
<p><b>Why a plain walk is not enough.</b> Walking greedily from the start, you can only get stuck at the end vertex: any other vertex you enter still has an unused edge out, because its edges in and out were balanced. But you can get stuck there <i>early</i>, with edges unused elsewhere: in the worked example, taking the smallest next station from Ahmedabad leads straight to Mumbai, the end, after 1 of 6 segments.</p>
<p><b>Hierholzer's algorithm.</b> Keep the walk on a stack. Look at the top u: if u has an unused edge u → v, use it and push v; otherwise pop u and append it to <code>path</code>. The first vertex popped is the end of the whole path. Every unused edge left over belongs to closed detours, because the remaining degrees are balanced, and a detour from a vertex w on the stack always comes back to w, so it is spliced into the path at w. When the stack is empty, reverse <code>path</code>. With a pointer <code>next[u]</code> to each vertex's next unused edge, every edge is pushed once and every vertex copy popped once: O(V + E).</p>
<p><b>Undirected graphs.</b> Each edge is stored at both ends, so taking it from one end must also retire it at the other. Store the edge's index with each adjacency entry and keep one <code>used</code> flag per edge; skip used entries as the pointer advances. Without the flag the run covers every segment twice (12 runs over 6 segments in the worked example). Start at an odd-degree vertex if there is one.</p>
<p><b>The smallest itinerary.</b> If several Euler paths exist and the smallest in lexical order is wanted, take each vertex's unused edges smallest first, from a sorted list or a <code>PriorityQueue</code>. The post-order pops handle the dead ends: a branch that ends the trip is written last even though it was tried first. That is Reconstruct Itinerary (332), where duplicate tickets must survive, so a <code>TreeSet</code> of destinations is wrong.</p>
<p><b>Disguised Euler problems.</b> "Arrange the pairs so that each one starts where the previous ended" is an Euler path over the pairs as edges (2097). "The shortest string that contains every n-digit code" is an Euler circuit in the de Bruijn graph, whose vertices are (n − 1)-digit strings and whose edges are the n-digit codes (753).</p>`,
  diagrams: [
    {
      id: "splice", title: "The worked example: the edges numbered in the order of the final run",
      alt: "Five stations with one-way segments: Ahmedabad to Mumbai, Ahmedabad to Vadodara, Vadodara to Surat, Surat to Ahmedabad, Vadodara to Anand and Anand to Vadodara. Ahmedabad has one more segment out than in, so the run starts there; Mumbai has one more in than out, so it ends there. The greedy walk takes Ahmedabad to Mumbai first and is stuck. Hierholzer's algorithm pops Mumbai first, so that segment becomes the last of the run. The final run uses the segments in this order: 1, Ahmedabad to Vadodara; 2, Vadodara to Anand; 3, Anand to Vadodara; 4, Vadodara to Surat; 5, Surat to Ahmedabad; 6, Ahmedabad to Mumbai. The stations were popped in the order Mumbai, Ahmedabad, Surat, Vadodara, Anand, Vadodara, Ahmedabad, which reversed is the run.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
<path class="ar" d="M 110 88 L 110 182"/><text class="t-s" x="118" y="140">6</text>
<path class="ar" d="M 162 70 L 278 70"/><text class="t-s" x="214" y="62">1</text>
<path class="ar" d="M 330 88 L 330 182"/><text class="t-s" x="338" y="140">4</text>
<path class="ar" d="M 280 190 L 158 88"/><text class="t-s" x="206" y="150">5</text>
<path class="ar" d="M 382 58 C 420 24, 452 24, 488 58"/><text class="t-s" x="430" y="30">2</text>
<path class="ar" d="M 488 84 C 452 118, 420 118, 382 84"/><text class="t-s" x="430" y="124">3</text>
${Object.keys(P).map(node).join("")}
<text class="t-s" x="20" y="250">route: Ahmedabad, Vadodara, Anand, Vadodara, Surat, Ahmedabad, Mumbai</text>
<text class="t-s" x="20" y="270">popped: Mumbai, Ahmedabad, Surat, Vadodara, Anand, Vadodara, Ahmedabad (reversed above)</text>
<text class="t-s" x="20" y="290">the dead end to Mumbai is tried first but written last; the loop via Anand is spliced in at Vadodara</text>
</svg>`
    }
  ],
  example: {
    title: "An inspection car that must ride every segment once, one-way and two-way",
    tabs: [
      { label: "InspectionRun.java", file: "practice/examples/m25-l3/InspectionRun.java",
        output: "out - in per station: [1, -1, 0, 0, 0], so the run starts at Ahmedabad\ngreedy walk: stuck at Mumbai after 1 of 6 segments\nHierholzer moves (+ push, - pop): +Mumbai -Mumbai +Vadodara +Surat +Ahmedabad -Ahmedabad -Surat +Anand +Vadodara -Vadodara -Anand -Vadodara -Ahmedabad\ninspection run: Ahmedabad -> Vadodara -> Anand -> Vadodara -> Surat -> Ahmedabad -> Mumbai (6 segments)\ndegrees [2, 2, 4, 2, 2]: 0 odd, so a closed run exists\nwith a used flag per segment: Vadodara -> Anand -> Nadiad -> Ahmedabad -> Kalol -> Nadiad -> Vadodara (6 runs over 6 segments)\nwithout the used flag:        Vadodara -> Anand -> Vadodara -> Nadiad -> Anand -> Nadiad -> Ahmedabad -> Nadiad -> Kalol -> Ahmedabad -> Kalol -> Nadiad -> Vadodara (12 runs over 6 segments)\n" }
    ],
    note: `<p>Run it with <code>java --source 21 InspectionRun.java</code>. Part 1 checks the balances first: Ahmedabad has one segment more out than in, Mumbai one more in, so the run must go from Ahmedabad to Mumbai. The greedy walk shows why backing up is needed. In the Hierholzer moves, a <code>+</code> is a push along an unused segment and a <code>−</code> a pop onto <code>path</code>: Mumbai is pushed and popped at once, the loop through Surat comes back to Ahmedabad, and the loop through Anand is walked from Vadodara on the way back. Part 2 is undirected: every degree is even, so the car can finish where it started, and one <code>used</code> flag per segment, set from whichever end the segment is taken, keeps the run at 6 segments.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>In the Hierholzer moves of the worked example, which station is popped first, and where does it end up in the final run?</p>`,
      answer: "Mumbai, last", accept: ["Mumbai, last", "mumbai last", "Mumbai, at the end", "Mumbai at the end", "Mumbai"],
      explain: `<p>Mumbai has no segment out, so it is popped as soon as it is pushed. Popped first means written first in <code>path</code>, which is reversed at the end: Mumbai is the last stop, as its balance (in − out = 1) requires. The greedy walk went there first and got stuck; Hierholzer goes there first too, but files it at the end.</p>` },
    { type: "choose", q: `<p>An undirected track network is connected and has exactly 4 stations of odd degree. Can one inspection run cover every segment exactly once?</p>`,
      options: [
        { t: "No: a run can have at most two odd-degree stations, its two ends; at least 2 runs are needed", ok: true, why: "Every station passed through uses its edges in pairs, so all but the two ends must have even degree. With 2k odd stations, k runs are needed and enough." },
        { t: "Yes, if the run starts at one of the odd stations", ok: false, why: "That deals with one odd station and the end deals with another; the other two odd stations would each be left with an edge the run cannot leave by." },
        { t: "Yes, because the network is connected", ok: false, why: "Connectivity is necessary but not sufficient; the degree rule matters too." },
        { t: "Only if the segments are one-way", ok: false, why: "The undirected rule is about even and odd degrees; directing the segments gives a different rule, about in and out." }
      ] },
    { type: "fixbug", q: `<p>This undirected circuit runs every segment twice: InspectionRun prints <code>without the used flag: … (12 runs over 6 segments)</code>. Adjacency entries are <code>{neighbour, segmentId}</code>, and <code>boolean[] taken</code> has one flag per segment. Write the lines that go right after <code>int[] e = ...</code>.</p>`,
      code: "while (!stack.isEmpty()) {\n    int u = stack.peek();\n    if (ptr[u] < g.get(u).size()) {\n        int[] e = g.get(u).get(ptr[u]++);\n        stack.push(e[0]);\n    } else circuit.add(stack.pop());\n}",
      answer: "if (taken[e[1]]) continue; taken[e[1]] = true;",
      accept: ["if (taken[e[1]]) continue; taken[e[1]] = true;", "if (taken[e[1]]) continue;\ntaken[e[1]] = true;", "if(taken[e[1]])continue;taken[e[1]]=true;", "if (taken[e[1]]) continue; taken[e[1]] = true"],
      explain: `<p>Each segment sits in two adjacency lists. Taking it from one end must retire it at the other, so mark it by its index, and skip an entry whose segment is already taken (the <code>continue</code> re-reads the top and tries the next entry). With the flag the run is <code>Vadodara -> Anand -> Nadiad -> Ahmedabad -> Kalol -> Nadiad -> Vadodara</code>, 6 runs over 6 segments.</p>` }
  ],
  mistakes: [
    { mistake: `<p>Walking greedily and returning the walk when it gets stuck.</p>`,
      fix: `<p>The walk can reach the end vertex early with edges unused elsewhere; there is no way to fix that without backing up (P0332#w1 returns only part of the trip). Use the stack: dead ends are popped onto the path, and detours from earlier vertices are spliced in.</p>` },
    { mistake: `<p>Appending a vertex to the answer when it is pushed (pre-order) instead of when it is popped.</p>`,
      fix: `<p>Pre-order writes the dead end where it was found, in the middle of the trip (P0332#w3 lists KUL second). Record a vertex only when it has no unused edges, then reverse.</p>` },
    { mistake: `<p>Storing each airport's destinations in a <code>TreeSet</code>.</p>`,
      fix: `<p>A set drops duplicate tickets, so two identical flights become one and the trip is too short (P0332#w2). Use a sorted list with a pointer, or a <code>PriorityQueue</code>, which keeps duplicates.</p>` },
    { mistake: `<p>In an undirected graph, marking an edge used at one end only.</p>`,
      fix: `<p>The other end still sees it, so every edge is run twice (12 runs over 6 segments in the worked example). Keep the edge index in each entry and one used flag per edge.</p>` },
    { mistake: `<p>Starting anywhere, skipping the existence check, or removing edges with <code>list.remove(0)</code>.</p>`,
      fix: `<p>Start at the vertex with out − in = 1 (or an odd vertex), check the degrees, and check that the result has E + 1 vertices. <code>ArrayList.remove(0)</code> shifts the whole list, O(E) per edge; a pointer <code>next[u]</code> makes each step O(1).</p>` }
  ],
  production: `<p>Euler paths sit at the heart of genome assembly. A sequencer produces millions of short overlapping reads; assemblers in the de Bruijn graph family cut them into k-mers, make each (k − 1)-mer a vertex and each k-mer an edge, and read the genome off an Euler path through that graph, which is how the "Eulerian path approach" of Pevzner, Tang and Waterman (2001) turned a hard covering problem into a linear-time one. Route inspection is the other classic: street sweepers, snow ploughs, meter readers and track inspectors must cover every street or segment, and the Chinese postman problem asks for the cheapest closed route that does, which is an Euler circuit after duplicating the cheapest connections between odd-degree junctions. Test engineers use the same idea to cover every transition of a protocol's state machine in one test sequence. For Rail Saathi, the inspection car of the worked example rides every segment of a district once, and the degree check tells the planner, before any routing, how many separate runs a district needs.</p>`,
  deeper: `<p><b>Chinese postman.</b> If an undirected graph has odd-degree vertices, a closed route that covers every edge must repeat some. Pair up the odd vertices so that the total shortest-path distance between partners is as small as possible (a minimum-weight perfect matching), duplicate those shortest paths, and take an Euler circuit of the result. The matching step is polynomial but beyond interview scope.</p>
<p><b>Fleury's algorithm.</b> An older method walks the graph directly and never crosses a bridge (lesson 25.1) of the remaining edges unless it has no other choice. It is correct but needs a bridge test per step, O(E²) in total; Hierholzer's splicing makes the bridge test unnecessary.</p>
<p><b>Recursive Hierholzer.</b> <code>void visit(u) { while (u has an unused edge to v) visit(v); path.add(u); }</code> is the same algorithm with the call stack as the stack. It is short, but its depth can reach E, so use the iterative form for 10⁵ edges in Java.</p>
<p><b>de Bruijn sequences.</b> For codes of n digits over k symbols, the de Bruijn graph has kⁿ⁻¹ vertices, each with k edges in and k out, so an Euler circuit exists. It has kⁿ edges, and writing the start vertex followed by one digit per edge gives a string of length kⁿ + n − 1 that contains every code exactly once (Cracking the Safe, CSES 1692).</p>
<p><b>Counting Euler circuits.</b> The BEST theorem counts the Euler circuits of a directed graph with a determinant (via the number of spanning arborescences), a nice fact for follow-up questions and never needed in code.</p>`,
  interview: {
    answer: `<p>"Each ticket is a directed edge and the trip must use every edge exactly once, so this is an Euler path from JFK. A greedy walk can get stuck early at the final airport with tickets left, so I'd use Hierholzer's algorithm. I keep the walk on a stack: if the airport on top still has an unused ticket, I take the smallest destination and push it; otherwise I pop the airport and append it to the route. At the end I reverse the route. The invariant is that an airport is popped only when it has no tickets left, so the popped list is a finished tail of the itinerary, backwards, and any detour from an earlier airport is spliced in at the right place. For the lexical order I store destinations in a priority queue per airport, which also keeps duplicate tickets. Each ticket is pushed and popped once, so it's O(E log E) with the queues, O(E) space. If the problem didn't guarantee a valid itinerary, I'd first check the degrees: every airport balanced except a start with one extra out and an end with one extra in, and then check that the route has E plus one stops."</p>`,
    followups: [
      { q: "Why can the greedy walk only get stuck at the final airport?", a: "Every other airport has as many tickets out as in, so whenever the walk arrives there it has used one more incoming ticket than outgoing ones, and at least one outgoing ticket is still unused. Only the end airport has one more in than out." },
      { q: "What changes for an undirected graph?", a: "The rule becomes zero or two vertices of odd degree, and each edge appears in two adjacency lists, so I store the edge index with each entry and keep one used flag per edge, skipping used entries from either end." }
    ]
  },
  recall: {
    line: "Euler path: every edge once. Exists iff degrees fit (undirected: 0 or 2 odd; directed: balanced except start out − in = 1, end in − out = 1) and all edges are reachable. Hierholzer: push along unused edges, pop when stuck onto path, reverse; next[u] pointers; edge ids and used flags if undirected; O(V + E).",
    cards: [
      { front: "Which statement cues point to an Euler path?", back: "\"Use every ticket, domino, pair or edge exactly once\", \"an itinerary using all flights\", \"arrange pairs so that each starts where the last ended\", \"the shortest string containing every code\", \"cover every street once\"." },
      { front: "When does a directed graph have an Euler path?", back: "All vertices balanced (a circuit), or exactly one with out − in = 1 (start) and one with in − out = 1 (end), the rest balanced; and every edge reachable from the start." },
      { front: "Hierholzer's invariant?", back: "The stack is a walk from the start along used edges; a vertex is popped onto path only when it has no unused edges, so path is a finished tail of the answer, backwards. Reverse at the end." },
      { front: "Three Java traps in Euler path code?", back: "A TreeSet drops duplicate edges (use a PriorityQueue or sorted list); list.remove(0) is O(n) per edge (use next[u]); undirected edges need one used flag per edge index, set from either end." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Finding the Eulerian path in O(M)", url: "https://cp-algorithms.com/graph/euler_path.html" },
    { title: "USACO Guide (Advanced): Eulerian Tours", url: "https://usaco.guide/adv/eulerian-tours" },
    { title: "Java SE 21 API: ArrayDeque (push, peek and pop as a stack)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" }
  ],
  quick: [
    { type: "single", q: "A directed graph has out − in = +1 at A, −1 at B, and 0 everywhere else, and every edge is reachable from A. What can you say?",
      options: [
        { t: "An Euler path exists, from A to B", ok: true, why: "That is exactly the directed condition: one start with an extra edge out, one end with an extra edge in." },
        { t: "An Euler circuit exists", ok: false, why: "A circuit needs every vertex balanced." },
        { t: "An Euler path exists, from B to A", ok: false, why: "The extra outgoing edge has to be used at the start, so the path starts at A." },
        { t: "No Euler path exists", ok: false, why: "The degrees and reachability are exactly right." }
      ] },
    { type: "short", q: "Hierholzer's algorithm runs on a graph with 7 edges and succeeds. How many vertices does the reversed path list contain? (a number)",
      answers: ["8", "eight"], why: "A path of E edges has E + 1 vertices, counting repeated visits; anything shorter means some edges were never reached." },
    { type: "single", q: "Why does Hierholzer's algorithm append a vertex to the path when it is popped, not when it is pushed?",
      options: [
        { t: "A vertex with no unused edges left can only be the last stop of whatever remains, so recording it then builds the path from the end", ok: true, why: "Detours walked later from earlier vertices end up before it once the list is reversed." },
        { t: "Pushing is slower than popping", ok: false, why: "Both are O(1) on an ArrayDeque; the reason is correctness." },
        { t: "To use less memory", ok: false, why: "The path holds E + 1 vertices either way." },
        { t: "It makes no difference to the result", ok: false, why: "Recording on the way in writes dead ends in the middle of the trip (P0332#w3)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Use every ticket (edge, domino, pair) exactly once\", \"an itinerary that uses all the flights\"",
      "\"Arrange the pairs so that each one starts where the previous one ended\"",
      "\"The shortest string that contains every code of length n\": a de Bruijn graph",
      "\"Cover every street (segment, corridor) exactly once\", or \"draw the figure without lifting the pen\"",
      "Edges up to about 10⁵: Hierholzer is linear, backtracking over orders is not"
    ],
    not: [
      "Not for \"visit every city exactly once\": that is a Hamiltonian path, NP-hard; bitmask DP for n up to about 20 (23.5)",
      "Not for \"the shortest route between two stations\": BFS or Dijkstra (18.3, 20.3)",
      "Not for \"cover every edge at least once at minimum cost\" when degrees are odd: the Chinese postman problem needs a matching",
      "Not for ordering tasks that depend on each other: topological order (20.1)"
    ]
  },
  idea: "Walk along unused edges until stuck, then back up the walk and record each vertex once all its edges are used; reversing the record splices every detour into one path that uses each edge exactly once.",
  invariant: "// the stack is a walk from the start along used edges, its top is where the walk is now;\n// a vertex moves to path only when all its edges are used, so path is a finished tail, backwards",
  correctness: `<p><b>Necessity of the degree rule.</b> Follow an Euler path: every visit to a vertex that is neither the first nor the last uses one edge in and one out, so such vertices are balanced (even degree if undirected). Only the start can have an extra edge out and only the end an extra edge in, and in a circuit they coincide and balance too. And every edge lies on the path, so all edges are reachable from the start.</p>
<p><b>Sufficiency, by the algorithm</b> (directed case; undirected is the same with degrees). <i>Each edge is used once:</i> <code>next[u]</code> only moves forward, and an edge is used exactly when it pushes a vertex. <i>The first pop is at the end vertex t:</i> when the walk enters a vertex v ≠ t, v has used one more edge in than out, and since out(v) ≥ in(v), an unused edge out remains; the start, if it is not t, has an extra edge out. So the walk can only stop at t. <i>Later walks are closed detours:</i> after that first walk, the unused edges have balanced degrees at every vertex, so a walk started from a vertex w on the stack can only get stuck back at w. Hence when a vertex y is popped, the next vertex popped is a copy of the vertex below y (possibly after a detour that returned to it), and in the reversed path each pair of consecutive vertices is joined by the edge that pushed the later one. <i>Termination:</i> every pushed vertex is eventually popped, so the reversed path has E + 1 vertices and uses each edge exactly once, provided every edge was reachable; otherwise it is shorter, which the final length check detects.</p>`,
  cost: `<p><b>Time.</b> Building adjacency lists is O(V + E). Each edge causes one push and each stack entry one pop, so the loop runs at most 2E + 1 times, O(1) each with <code>next[u]</code> pointers: O(V + E) in all. Sorting the lists for a lexical order adds O(E log E); a <code>PriorityQueue</code> per vertex gives O(log E) per <code>poll</code>, also O(E log E) (Reconstruct Itinerary). <code>Collections.reverse</code> is O(E). <b>Space.</b> The lists, the stack and the path: O(V + E). <b>Undirected</b> graphs store each edge twice and keep one boolean per edge; skipping used entries advances each pointer at most deg(u) times, still O(V + E). <b>Pitfalls in cost:</b> <code>ArrayList.remove(0)</code> to take an edge shifts the list, O(deg) per edge and O(E²) on a hub; the recursive form needs stack depth up to E. Backtracking over the order of edges, the tempting alternative, is exponential in the worst case.</p>`,
  template: {
    file: "practice/templates/m25-l3.java",
    varies: `<p>What varies between problems: <b>directed or undirected</b> (balances or odd degrees; edge ids and used flags for undirected); the <b>start</b> (the out − in = 1 vertex, an odd vertex, a fixed start such as JFK, or anywhere for a circuit); the <b>order</b> of edges (sorted or a <code>PriorityQueue</code> for the lexically smallest result, any order otherwise); the <b>labels</b> (airport codes mapped through a <code>HashMap</code>, digits for de Bruijn strings); and what you <b>return</b> (vertices, the edges themselves, or one character per edge).</p>`
  },
  trace: {
    widget: "graph", engine: "hierholzer",
    input: { n: 5, edges: [[0, 1], [0, 2], [2, 3], [3, 0], [2, 4], [4, 2]], source: 0 },
    intro: `<p>The worked example's one-way segments, numbered 0 Ahmedabad, 1 Mumbai, 2 Vadodara, 3 Surat, 4 Anand. Each vertex takes its smallest unused edge first. Before each step, predict which vertex moves: pushed (the top still has an unused edge) or popped onto the path (it has none). Watch the dead end at 1 and the two loops being spliced in.</p>`,
    second: { input: { n: 4, edges: [[0, 1], [1, 2], [2, 0], [0, 3], [3, 0]], source: 0 },
      columns: ["u", "stack", "path"],
      intro: `<p>Now by hand: one row per move, with the vertex u on top before the move, the stack after it (top first, as <code>ArrayDeque</code> prints it) and the path so far. Check: every vertex is balanced, so this is a circuit; the first vertex popped is 0, and the reversed path is 0, 1, 2, 0, 3, 0.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete Hierholzer's loop",
    code: "Deque<Integer> stack = new ArrayDeque<>();\nList<Integer> path = new ArrayList<>();\nstack.push(start);\nwhile (!stack.isEmpty()) {\n    int u = stack.peek();\n    if (next[u] < adj.get(u).size()) {\n        stack.push([[1]]);\n    } else {\n        path.add([[2]]);\n    }\n}\n[[3]];",
    blanks: [
      { answer: "adj.get(u).get(next[u]++)", options: ["adj.get(u).get(next[u]++)", "adj.get(u).get(next[u])", "adj.get(u).remove(0)"], why: "The pointer must move past the edge it uses, or the same edge is pushed for ever. remove(0) is correct but shifts the whole ArrayList, O(deg) per edge." },
      { answer: "stack.pop()", options: ["stack.pop()", "u", "stack.peek()"], why: "The stuck vertex must leave the stack; adding u or peek() without popping leaves it on top and loops for ever." },
      { answer: "Collections.reverse(path)", options: ["Collections.reverse(path)", "Collections.sort(path)", "path.remove(0)"], why: "Vertices are popped last stop first, so the list is the path backwards. Sorting destroys the route; removing the first element drops the end." }
    ]
  },
  ladder: {
    warmup: ["P0210"],
    core: ["P0332"],
    stretch: ["P2097"],
    disguised: ["P0753"],
    deeper: [
      { title: "CSES 1691 Mail Delivery (an undirected Euler circuit, or IMPOSSIBLE)", url: "https://cses.fi/problemset/task/1691" },
      { title: "CSES 1693 Teleporters Path (a directed Euler path from 1 to n)", url: "https://cses.fi/problemset/task/1693" },
      { title: "CSES 1692 De Bruijn Sequence (an Euler circuit over binary codes)", url: "https://cses.fi/problemset/task/1692" }
    ]
  },
  bugs: [{ ref: "P0332#w1" }, { ref: "P0332#w3" }, { ref: "P0332#w2" }],
  whatIf: [
    { q: "What if every station must be visited exactly once, instead of every segment?", a: "That is a Hamiltonian path: no degree rule decides it and no polynomial algorithm is known. For up to about 20 stations, bitmask DP over (set visited, last station) works in O(2ⁿ · n²) (lesson 23.5)." },
    { q: "What if the segments are two-way?", a: "Use the undirected rule (0 or 2 odd degrees, start at an odd one), store each segment's index at both ends, and keep one used flag per segment so it is not ridden twice." },
    { q: "What if the degrees do not fit, but segments may be ridden more than once at a cost?", a: "Then the cheapest route that covers every segment is the Chinese postman problem: duplicate the cheapest connections between odd-degree stations (a minimum-weight matching), then take an Euler circuit." },
    { q: "What if the smallest itinerary in lexical order is required and tickets repeat?", a: "Take each vertex's edges smallest first from a PriorityQueue (it keeps duplicates); the post-order pops still put any dead end last. A TreeSet would merge repeated tickets." }
  ],
  contrast: {
    pattern: "backtracking",
    text: `<p><b>Backtracking or Hierholzer?</b> Reconstruct Itinerary is often solved with a backtracking DFS: try destinations in order, undo the last ticket when stuck, and stop at the first complete trip. It is correct, but in the worst case it explores exponentially many partial trips. Hierholzer never undoes anything: it records dead ends and splices detours, so it is linear. The deeper look-alike is the Hamiltonian path, "every vertex once", where backtracking or bitmask DP really is needed. Cue: if the statement says every <i>edge</i> (ticket, domino, pair) exactly once, check the degrees and use Hierholzer; if it says every <i>vertex</i> (city, cell) exactly once, it is a search problem.</p>`
  }
};
