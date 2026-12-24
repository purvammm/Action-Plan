// Lesson 25.1 · Bridges and articulation points: discovery times and low-links, the two tests,
// the root rule, parallel edges and deep recursion, critical connections (1192). Outputs were
// recorded with Java 21.0.13 from the files in practice/examples/m25-l1/. The trace inputs were
// checked with the graph/low-link engine.
const ST = {
  Ahmedabad: [60, 24, "0 · 0"], Vadodara: [60, 114, "1 · 0"], Anand: [190, 114, "2 · 0"],
  Bharuch: [60, 214, "3 · 3"], Surat: [170, 214, "4 · 3"], Navsari: [280, 214, "5 · 3"],
  Valsad: [390, 214, "6 · 6"], Vapi: [500, 214, "7 · 7"], Daman: [590, 214, "8 · 7"]
};
const CUT = new Set(["Vadodara", "Bharuch", "Navsari", "Valsad", "Vapi"]);
const TREE = [["Ahmedabad", "Vadodara", false], ["Vadodara", "Anand", false], ["Vadodara", "Bharuch", true], ["Bharuch", "Surat", false], ["Surat", "Navsari", false], ["Navsari", "Valsad", true], ["Valsad", "Vapi", true], ["Vapi", "Daman", false]];
const box = name => { const [x, y, dl] = ST[name]; return `<rect class="${CUT.has(name) ? "c-alt" : "c-box"}" x="${x - 44}" y="${y}" width="88" height="44" rx="6"/><text class="t-s" x="${x}" y="${y + 18}" text-anchor="middle">${name}</text><text class="t-s" x="${x}" y="${y + 36}" text-anchor="middle">${dl}</text>`; };
const edge = ([a, b, bridge]) => {
  const [x1, y1] = ST[a], [x2, y2] = ST[b];
  return y1 === y2 ? `<path class="${bridge ? "ar" : "ar-muted"}" d="M ${x1 + 44} ${y1 + 22} L ${x2 - 46} ${y2 + 22}"/>` : `<path class="${bridge ? "ar" : "ar-muted"}" d="M ${x1} ${y1 + 44} L ${x2} ${y2 - 2}"/>`;
};
const PANEL = i => 10 + 212 * i;

export default {
  id: "m25-l1",
  minutes: 60,
  label: "Good to know",
  prereqs: ["m18-l2", "m20-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some tracks and some stations are single points of failure: close them and part of the network is cut off. A <i>bridge</i> is such a track, and an <i>articulation point</i> (cut vertex) is such a station. Checking each one by removing it and searching again is slow. One depth-first search finds them all: it numbers the stations in the order it reaches them, and for every part of the search tree it records how far back up that part can climb by some other track. A part that cannot climb above its entry point hangs on a single link.</p>`,
  analogy: {
    text: `<p>A trekking group explores a mountain region, naming each new village with the next number as they reach it. At every village they note the oldest village number anyone in the group could get back to from the villages beyond it, using a path that does not go through the trail they came in on. If the villages beyond a trail can only get back by that trail, a landslide on it would strand them: the trail is a bridge.</p>`,
    limit: `<p>Real trekkers would walk back to check; the search never walks anything twice: the "oldest village reachable" number flows up the search tree as each part finishes, which is why the whole network costs one pass.</p>`
  },
  how: `<p><b>The DFS tree of an undirected graph.</b> Run a depth-first search. Every edge it follows to a new vertex is a <i>tree edge</i>; every other edge is a <i>back edge</i>, and in an undirected search a back edge always joins a vertex to one of its ancestors or descendants, never across to another branch. (If v had been finished before u was even discovered, the search at v would have taken the edge to u.) So the only ways out of a subtree are the tree edge into it and back edges climbing to its ancestors.</p>
<p><b>Discovery times and low-links.</b> <code>disc[u]</code> is the time the search first reaches u (0, 1, 2, … in this lesson and in the visualiser). <code>low[u]</code> is the smallest discovery time reachable from u's subtree by going down tree edges and then up at most one back edge; the tree edge to u's parent does not count. It is computed in the same search: start with <code>low[u] = disc[u]</code>; for a back edge to an already discovered v, take <code>disc[v]</code>; when a child v returns, take <code>low[v]</code>.</p>
<p><b>The bridge test.</b> A tree edge u–v (v the child) is a bridge exactly when <code>low[v] &gt; disc[u]</code>: nothing in v's subtree reaches u or anything above it except through this edge. If <code>low[v] == disc[u]</code>, some back edge from below climbs to u itself, which is a second route between the subtree and u, so the edge is not a bridge. Back edges are never bridges: each lies on a cycle with tree edges. Critical Connections in a Network (1192), the lesson's first problem, asks for exactly these edges.</p>
<p><b>The articulation test.</b> A vertex u that is not a search root is a cut vertex exactly when some child v has <code>low[v] &gt;= disc[u]</code>. Here equality counts: a back edge that climbs only to u does not help once u is closed. A root has nothing above it, so that test would mark every root; instead, a root is a cut vertex exactly when it has at least two children in the search tree, because two subtrees of a root are joined only through the root.</p>
<p><b>Parallel edges and the edge you came in by.</b> The search must ignore the edge it arrived by, or low[v] would always reach disc[u] and no bridge would ever be found. Skip that edge by its <i>index</i>, not by the parent's vertex number: when two tracks join the same stations, the second one is a real way back. Skipping the parent vertex wrongly reports the doubled Vapi–Daman track as a bridge in the worked example. For cut vertices the parent-vertex skip is harmless, because a second track to the parent cannot get around the parent once it is closed.</p>
<p><b>Disconnected graphs and deep searches.</b> Start a search from every vertex not yet discovered; each search is one component, and each has its own root. The recursion goes as deep as the longest path in the search tree, up to n levels on a line of stations; Java's default stack holds only some thousands of such frames, so for n near 10⁵ run the search on a <code>Thread</code> created with a large stack size, or use the iterative version in the template (the module lab measures where the default stack gives out).</p>`,
  diagrams: [
    {
      id: "dfs-tree", title: "The search tree of the worked example, with disc · low in each station",
      alt: "The search starts at Ahmedabad, time 0, then Vadodara, time 1, then Anand, time 2. Anand has a back edge to Ahmedabad, so Anand, Vadodara and Ahmedabad all get low 0. From Vadodara the search also goes to Bharuch, time 3, then along a chain: Surat 4, Navsari 5, Valsad 6, Vapi 7 and Daman 8. Navsari has a back edge to Bharuch, so Surat and Navsari get low 3. Daman has a second, parallel segment back to Vapi, so its low is 7. Three tree edges are bridges because the child's low is greater than the parent's disc: Vadodara to Bharuch (low 3 against disc 1), Navsari to Valsad (6 against 5) and Valsad to Vapi (7 against 6). The cut vertices are Vadodara, Bharuch, Navsari, Valsad and Vapi.",
      svg: `<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg">
${TREE.map(edge).join("")}
<path class="ln-dash" d="M ${ST.Anand[0]} ${ST.Anand[1]} C ${ST.Anand[0]} 52, 150 44, ${ST.Ahmedabad[0] + 44} ${ST.Ahmedabad[1] + 22}"/>
<path class="ln-dash" d="M ${ST.Navsari[0]} ${ST.Navsari[1]} C 260 174, 90 174, ${ST.Bharuch[0] + 20} ${ST.Bharuch[1]}"/>
<path class="ln-dash" d="M ${ST.Vapi[0]} ${ST.Vapi[1] + 44} C 515 300, 575 300, ${ST.Daman[0]} ${ST.Daman[1] + 44}"/>
${Object.keys(ST).map(box).join("")}
<text class="t-s" x="250" y="40">solid arrow: tree edge; accent arrow: bridge;</text>
<text class="t-s" x="250" y="58">dashed: back edge; shaded: cut vertex</text>
<text class="t-s" x="250" y="76">in each station: its name, then disc · low</text>
</svg>`
    },
    {
      id: "two-tests", title: "The two tests: where can v's subtree climb back to?",
      alt: "Three panels, each with a parent p above u, u above its child v, and v's subtree below. In the first panel a back edge from v's subtree climbs to p, above u: low of v is less than disc of u, so u-v is not a bridge and the subtree does not make u a cut vertex. In the second panel the back edge climbs only to u: low of v equals disc of u, so u-v is not a bridge, but closing u still cuts the subtree off, so u is a cut vertex. In the third panel there is no back edge: low of v is greater than disc of u, so u-v is a bridge and u is a cut vertex.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${[0, 1, 2].map(i => { const x = PANEL(i); return `<rect class="c-box" x="${x + 40}" y="14" width="56" height="28" rx="6"/><text class="t-s" x="${x + 68}" y="33" text-anchor="middle">p</text>
<rect class="c-hl" x="${x + 40}" y="70" width="56" height="28" rx="6"/><text class="t-s" x="${x + 68}" y="89" text-anchor="middle">u</text>
<rect class="c-box" x="${x + 40}" y="126" width="56" height="28" rx="6"/><text class="t-s" x="${x + 68}" y="145" text-anchor="middle">v</text>
<path class="ar-muted" d="M ${x + 68} 42 L ${x + 68} 68"/><path class="ar-muted" d="M ${x + 68} 98 L ${x + 68} 124"/>
<path class="c-mute" d="M ${x + 68} 158 L ${x + 18} 214 L ${x + 118} 214 Z"/><text class="t-s" x="${x + 68}" y="204" text-anchor="middle">subtree</text>
${i === 0 ? `<path class="ln-dash" d="M ${x + 104} 196 C ${x + 175} 160, ${x + 175} 40, ${x + 98} 28"/>` : i === 1 ? `<path class="ln-dash" d="M ${x + 104} 196 C ${x + 170} 170, ${x + 170} 96, ${x + 98} 84"/>` : ""}`; }).join("")}
<text class="t-s" x="${PANEL(0) + 8}" y="240">low[v] &lt; disc[u]</text><text class="t-s" x="${PANEL(0) + 8}" y="258">u-v not a bridge;</text><text class="t-s" x="${PANEL(0) + 8}" y="276">v does not make u a cut</text>
<text class="t-s" x="${PANEL(1) + 8}" y="240">low[v] == disc[u]</text><text class="t-s" x="${PANEL(1) + 8}" y="258">u-v not a bridge;</text><text class="t-s" x="${PANEL(1) + 8}" y="276">u is a cut vertex</text>
<text class="t-s" x="${PANEL(2) + 8}" y="240">low[v] &gt; disc[u]</text><text class="t-s" x="${PANEL(2) + 8}" y="258">u-v is a bridge;</text><text class="t-s" x="${PANEL(2) + 8}" y="276">u is a cut vertex</text>
</svg>`
    }
  ],
  example: {
    title: "Single points of failure on a Gujarat line, and the doubled track that is not one",
    tabs: [
      { label: "CriticalTracks.java", file: "practice/examples/m25-l1/CriticalTracks.java",
        output: "station    disc  low\nAhmedabad     0    0\nVadodara      1    0\nAnand         2    0\nBharuch       3    3\nSurat         4    3\nNavsari       5    3\nValsad        6    6\nVapi          7    7\nDaman         8    7\ncritical segments (bridges): Valsad-Vapi, Navsari-Valsad, Vadodara-Bharuch\ncritical junctions (cut vertices): Vadodara, Bharuch, Navsari, Valsad, Vapi\nskipping the parent station instead of the arrival segment also reports: Vapi-Daman\n" }
    ],
    note: `<p>Run it with <code>java --source 21 CriticalTracks.java</code>. Each adjacency entry holds the neighbour and the segment's index, so the search skips exactly the segment it arrived by. Bridges are reported as their child finishes, deepest first. Daman's second segment to Vapi is a back edge that gives Daman low 7, equal to Vapi's disc, so Vapi–Daman is not a bridge, although Vapi is still a cut vertex (closing Vapi strands Daman whichever track is used). The last line reruns the search skipping the parent <i>station</i>: the second Vapi–Daman segment is then ignored too, and the doubled track is wrongly reported as critical. Vadodara is a cut vertex as a non-root (Bharuch's low 3 ≥ Vadodara's disc 1); Ahmedabad, the root, has one child in the search tree, so it is not.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>In CriticalTracks, suppose the network had only one Vapi–Daman segment. What would <code>low</code> of Daman be, and would Vapi–Daman be a bridge? Answer as <code>low, yes/no</code>.</p>`,
      answer: "8, yes", accept: ["8, yes", "8 yes", "8,yes", "low 8, yes", "8, bridge"],
      explain: `<p>Daman would have no edge except the one it arrived by, which does not count, so <code>low[Daman] = disc[Daman] = 8</code>. Then <code>low[Daman] = 8 &gt; disc[Vapi] = 7</code>: the segment is a bridge. The doubled track is what lowers Daman's low to 7 and saves the segment.</p>` },
    { type: "choose", q: `<p>A search starts at station R, and R ends with three children in the search tree. Every child's subtree has a back edge to R, and none climbs higher (R is the root). Is R an articulation point?</p>`,
      options: [
        { t: "Yes: a root with two or more children is a cut vertex, whatever the back edges do", ok: true, why: "A back edge always joins a vertex to its ancestor or descendant, so no edge joins two different subtrees of R; closing R separates them." },
        { t: "No: every subtree has a back edge, so each can get around R", ok: false, why: "Their back edges go to R itself, which is closed; they cannot reach the other subtrees." },
        { t: "It depends on whether low[v] > disc[R] for some child", ok: false, why: "That is the bridge test. The usual articulation test, low[v] ≥ disc[R], holds for every child of a root, which is why roots get their own rule." },
        { t: "Only if R has a parallel edge to one of its children", ok: false, why: "Parallel edges matter for bridges, not for whether closing R splits the network." }
      ] },
    { type: "fixbug", q: `<p>This search reports a doubled track as a bridge: CriticalTracks prints <code>skipping the parent station instead of the arrival segment also reports: Vapi-Daman</code>. The adjacency entries are <code>{v, id}</code> and the method is <code>dfs(int u, int parentStation, int parentSegment)</code>. Fix the line.</p>`,
      code: "for (int[] e : adj.get(u)) {\n    int v = e[0], id = e[1];\n    if (v == parentStation) continue;\n    ...",
      answer: "if (id == parentSegment) continue;", accept: ["if (id == parentSegment) continue;", "if (id == parentSegment) continue", "id == parentSegment"],
      explain: `<p>Only the segment the search arrived by is "the way back". A second segment between the same two stations is a different way back and must lower <code>low</code>; skipping by the parent's station number skips both copies. With the segment index, the run reports only the three real bridges.</p>` }
  ],
  mistakes: [
    { mistake: `<p>Using <code>low[v] &gt;= disc[u]</code> for bridges.</p>`,
      fix: `<p>Equality means a back edge from below reaches u itself, a second route, so the edge is not a bridge; the strict test is right for bridges and the non-strict one for cut vertices (P1192#w1 reports the edge 0–1 of a triangle, which lies on a cycle).</p>` },
    { mistake: `<p>Not skipping the edge you arrived by.</p>`,
      fix: `<p>Then the edge back to the parent looks like a back edge, <code>low[v]</code> becomes at most <code>disc[u]</code>, and no bridge is ever found (P1192#w2 misses the only edge of a two-station network). Skip it, by its index when edges can repeat.</p>` },
    { mistake: `<p>Forgetting to take <code>low[u] = min(low[u], low[v])</code> after a child returns.</p>`,
      fix: `<p>Then low only sees u's own back edges, and a route that climbs from deep in the subtree is lost, so edges on long cycles are reported as bridges (P1192#w3 on a ring of four).</p>` },
    { mistake: `<p>Giving the root the same articulation test as everyone else.</p>`,
      fix: `<p><code>low[v] &gt;= disc[root]</code> holds for every child of a root, so every root would be marked. A root is a cut vertex only with two or more search-tree children.</p>` },
    { mistake: `<p>Taking <code>low[v]</code> instead of <code>disc[v]</code> on a back edge, or recursing 10⁵ deep on the default stack.</p>`,
      fix: `<p>A back edge reaches v itself, not wherever v can reach; using <code>low[v]</code> can carry a route past a cut vertex and hide it (for bridges alone it happens to give the same answers). On long chains, run the search on a thread with a large stack or iteratively.</p>` }
  ],
  production: `<p>Finding single points of failure is everyday work for anyone who runs a network. A link whose failure partitions a data-centre or telecom topology is a bridge of the topology graph, and a router or switch whose failure does the same is an articulation point; planning tools flag them so that a second link or device can be added where it matters. Power and water utilities run the same analysis on their grids. In software, a dependency graph's articulation points are the libraries through which every path between two groups of services runs, a useful list before an upgrade. Rail Saathi's network team asks exactly the practice session's question: which junctions, if closed for maintenance, would split the network into more groups? The trade-off between the simple and the clever method is stark: removing each station and searching again costs n searches, about 10¹⁰ steps for 10⁵ stations, while one search with low-links costs one pass.</p>`,
  deeper: `<p><b>Two-edge-connected components and the bridge tree.</b> Delete every bridge: the pieces that remain are the 2-edge-connected components, in which every pair of vertices is joined by two edge-disjoint paths. Shrinking each piece to a point turns the graph into a tree whose edges are exactly the bridges. Questions such as "how many bridges lie between a and b?" become path questions on that tree.</p>
<p><b>Biconnected components.</b> For vertices, push each edge on a stack as the search uses it. When a child v returns with <code>low[v] &gt;= disc[u]</code>, pop edges down to u–v: they form one biconnected component, a part that survives the closure of any single vertex. A cut vertex belongs to several such components.</p>
<p><b>Directed graphs.</b> Bridges and cut vertices are about undirected connectivity. The directed analogue of "everything must pass through this vertex" is the dominator tree, which compilers build for control-flow graphs; mutual reachability in directed graphs is lesson 25.2.</p>
<p><b>When one link is not enough.</b> "Which single segment disconnects the network?" is a bridge question. "How many segments must close, at least, to separate Ahmedabad from Mumbai?" is a minimum cut, and by Menger's theorem it equals the largest number of segment-disjoint routes between them, which maximum flow computes. That is beyond interview scope; the <a href="#/learn/m25?at=intro">module page's "Go deeper" reading</a> outlines it and how to recognise it.</p>
<p><b>History.</b> The low-link technique comes from Robert Tarjan's 1972 paper on depth-first search, and the same idea drives his algorithm for strongly connected components in the next lesson.</p>`,
  interview: {
    answer: `<p>"Removing each connection and checking connectivity would be O(E times V plus E), so instead I'd do one depth-first search with discovery times and low-links. disc of u is when the search first reaches u. low of u is the smallest discovery time that u's subtree can reach by going down tree edges and then up one back edge, not counting the edge u came in by. I compute it on the way back: low starts as disc, a back edge to a visited v gives disc of v, and a returning child gives its low. A tree edge u to v is a bridge exactly when low of v is greater than disc of u, because nothing under v can get back to u or above except through that edge. In an undirected search there are no cross edges, so that's the only way out of the subtree. It's O(V plus E) time and space. I'd skip the arrival edge by index if edges can repeat, and for a hundred thousand servers I'd run the recursion on a thread with a big stack or make it iterative. For critical servers instead of connections, the test becomes low of v at least disc of u, with a special rule for the root: it needs two children."</p>`,
    followups: [
      { q: "Why does an undirected DFS have no cross edges?", a: "If u and v are joined and v was finished before u was discovered, the search at v would have tried the edge to u and visited u inside v's subtree. So any non-tree edge goes between an ancestor and a descendant, which is what makes low a complete description of the ways out of a subtree." },
      { q: "How would you also find the articulation points?", a: "In the same search: a non-root u is one when some child v has low[v] ≥ disc[u], and the root is one when it has at least two children in the search tree. Equality counts for vertices because a back edge to u itself doesn't help once u is removed." }
    ]
  },
  recall: {
    line: "One DFS: disc = discovery time; low = min(disc[u], disc of back-edge targets, low of children), skipping the arrival edge by index; bridge iff low[v] > disc[u]; cut vertex iff low[v] ≥ disc[u] (non-root) or ≥ 2 children (root); O(V + E); big stack or iterative for 10⁵.",
    cards: [
      { front: "Which statement cues point to low-links?", back: "\"Critical connections\", \"single points of failure\", \"which link or station, if removed, disconnects the network\", with up to about 10⁵ vertices and edges: one DFS instead of removing each item." },
      { front: "What is low[u], and how is it computed?", back: "The smallest discovery time reachable from u's subtree by tree edges down and one back edge up, not using the arrival edge. low[u] = disc[u], then min with disc[v] for back edges and low[v] for returning children." },
      { front: "The bridge test and the cut-vertex test?", back: "Tree edge u–v is a bridge iff low[v] > disc[u]. A non-root u is a cut vertex iff some child has low[v] ≥ disc[u]; a root iff it has at least two search-tree children." },
      { front: "Two Java traps in a low-link search?", back: "Skip the arrival edge by its index, not by the parent vertex, when edges can repeat. Recursion n levels deep overflows the default stack: use new Thread(null, task, \"dfs\", 1L << 27) or an explicit stack." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Finding bridges in a graph in O(N + M)", url: "https://cp-algorithms.com/graph/bridge-searching.html" },
    { title: "CP-Algorithms: Finding articulation points in a graph in O(N + M)", url: "https://cp-algorithms.com/graph/cutpoints.html" },
    { title: "Java SE 21 API: Thread(ThreadGroup, Runnable, String, long), a thread with a chosen stack size", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.html#%3Cinit%3E(java.lang.ThreadGroup,java.lang.Runnable,java.lang.String,long)" }
  ],
  quick: [
    { type: "single", q: "After a child v returns to u, low[v] = 4 and disc[u] = 4. What can you conclude?",
      options: [
        { t: "u–v is not a bridge, and if u is not the root it is a cut vertex", ok: true, why: "A back edge from v's subtree reaches u itself: a second route, but one that disappears when u is closed." },
        { t: "u–v is a bridge", ok: false, why: "A bridge needs low[v] > disc[u]; equality means the subtree can climb back to u." },
        { t: "u is certainly not a cut vertex", ok: false, why: "low[v] ≥ disc[u] is exactly the cut-vertex test for a non-root." },
        { t: "The values are inconsistent: low[v] must be below disc[u]", ok: false, why: "low[v] can be anything from the top of the tree down to disc[v]." }
      ] },
    { type: "short", q: "A connected graph with 10 vertices and 9 edges (a tree). How many bridges does it have? (a number)",
      answers: ["9", "nine"], why: "A tree has no cycles, so removing any edge disconnects it: every one of its 9 edges is a bridge." },
    { type: "single", q: "Why must the search skip the arrival edge by its index when parallel edges are allowed?",
      options: [
        { t: "A second edge between the same two vertices is a real way back and must lower low", ok: true, why: "Skipping by the parent vertex would skip both copies and report a doubled track as a bridge." },
        { t: "Because indices are faster to compare than vertex numbers", ok: false, why: "Both are int comparisons; the reason is correctness." },
        { t: "So that each edge is visited only once overall", ok: false, why: "Each edge is still seen from both ends; only the arrival edge is skipped, and only from the child." },
        { t: "Because back edges must be ignored", ok: false, why: "Back edges are exactly what lower low; they must not be ignored." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Critical connections\", \"critical routers\", \"single point of failure\": an edge or vertex whose removal disconnects the network",
      "\"Which stations, if closed, split the network into more groups?\" (articulation points)",
      "Up to about 10⁵ vertices and edges, so removing each item and searching again (V · (V + E)) is too slow",
      "\"Edges that lie on no cycle\", or \"pairs joined by two edge-disjoint routes\": bridges and 2-edge-connected components"
    ],
    not: [
      "Not for directed graphs and mutual reachability: strongly connected components (25.2)",
      "Not when the question is only whether two vertices are connected, possibly with edges added over time: union-find (module 19)",
      "Not for \"the fewest edges whose removal separates s from t\" when more than one may be needed: a minimum cut, found with maximum flow (Go deeper)",
      "Not when edges are removed one by one and connectivity is asked after each: process in reverse with union-find (RS17)"
    ]
  },
  idea: "In one depth-first search, record for every vertex how far back up the search tree its subtree can climb without the edge it hangs from; a subtree that cannot climb above its entry point hangs on a bridge, and a vertex whose child cannot climb above it is a cut vertex.",
  invariant: "// when dfs(u) returns: low[u] == the smallest disc reachable from u's subtree by tree edges down\n// and at most one back edge up (not the edge u arrived by);\n// tree edge u-v is a bridge iff low[v] > disc[u]",
  correctness: `<p><b>No cross edges.</b> Let u–v be an edge, and suppose v is discovered first. While the search is inside v, the edge v–u is tried, so u is discovered inside v's subtree unless it already was. Hence every edge joins a vertex to an ancestor or a descendant. The ways out of the subtree T(v) are therefore the tree edge from its parent u and back edges from inside T(v) to proper ancestors of v.</p>
<p><b>What low means</b> (induction on the order in which calls finish). When dfs(v) returns, low[v] is the minimum of disc[v], disc[w] over back edges from v (other than the arrival edge), and low[c] over v's children c, which by the hypothesis already summarise their subtrees. So low[v] is the smallest discovery time reachable from T(v) by tree edges down and one back edge up.</p>
<p><b>Bridges.</b> Removing the tree edge u–v disconnects T(v) from the rest exactly when no back edge leaves T(v) for a vertex outside it. Every vertex outside T(v) that a back edge from T(v) can reach is an ancestor of v, that is u or above, with disc at most disc[u]. So u–v is a bridge exactly when low[v] &gt; disc[u]. A back edge lies on a cycle with tree edges, so it is never a bridge.</p>
<p><b>Cut vertices.</b> For a non-root u, closing u leaves T(v) attached to the rest exactly when some back edge from T(v) reaches a proper ancestor of u, whose disc is below disc[u]; so u is a cut vertex exactly when some child v has low[v] ≥ disc[u]. For a root, its subtrees can meet only through it (no cross edges), so it is a cut vertex exactly when it has two or more children.</p>`,
  cost: `<p><b>Time.</b> Building the adjacency lists is O(V + E). The search discovers each vertex once and scans each adjacency entry once, 2E entries for E undirected edges, with O(1) work per entry; the outer loop over start vertices is O(V). Total O(V + E): about 5·10⁵ steps for 10⁵ vertices and 2·10⁵ edges. <b>Space.</b> disc, low, the cut flags and the adjacency lists: O(V + E); with <code>List&lt;List&lt;Integer&gt;&gt;</code> that is 2E boxed integers, so <code>int[][]</code> lists are lighter for large inputs. <b>Stack.</b> The recursion depth equals the depth of the search tree, up to V: a line of 10⁵ stations needs 10⁵ frames, more than the default thread stack holds, so use a thread with a large stack (the course harness runs your code with 64 MB) or the iterative version. <b>Against the brute force:</b> removing each of E edges and searching again is O(E · (V + E)), about 6·10¹⁰ steps at these sizes.</p>`,
  template: {
    file: "practice/templates/m25-l1.java",
    varies: `<p>What varies between problems: what you <b>report</b> (bridges as pairs in any order, cut vertices sorted, or both); whether <b>edges can repeat</b> (then the arrival edge is skipped by index, as in the template); whether the graph is <b>connected</b> (one search, or one per undiscovered vertex); the <b>labels</b> (0- or 1-based, servers or stations); and the <b>size</b> (recursive on a big-stack thread, or the iterative version, for 10⁵ vertices).</p>`
  },
  trace: {
    widget: "graph", engine: "low-link",
    input: { n: 7, edges: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 5], [5, 3], [5, 6]] },
    intro: `<p>A triangle 0–1–2, a second triangle 3–4–5 hanging off 1, and a spur to 6. Before each step, predict which vertex is discovered next (neighbours are tried in edge order), what <code>low[u]</code> becomes after a back edge, and, when a child returns, whether its edge is a bridge. The visualiser numbers discovery times from 0, as the template does.</p>`,
    second: { input: { n: 5, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4]] },
      columns: ["u", "v", "low"],
      intro: `<p>Now by hand: one row each time u looks at a discovered neighbour v (a back edge) or a child v returns to u, with the whole <code>low</code> array after that step. Vertices not yet discovered still show their starting value, 0. Check: the bridges are 3–4 and 2–3, and the cut vertices are 2 and 3.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the bridge-finding search in order",
    lines: [
      { code: "void dfs(int u, int parentEdge) {", indent: 0 },
      { code: "disc[u] = low[u] = timer++;", indent: 1 },
      { code: "for (int[] e : adj.get(u)) {", indent: 1 },
      { code: "if (e[1] == parentEdge) continue;", indent: 2 },
      { code: "int v = e[0];", indent: 2 },
      { code: "if (disc[v] == -1) {", indent: 2 },
      { code: "dfs(v, e[1]);", indent: 3 },
      { code: "low[u] = Math.min(low[u], low[v]);", indent: 3 },
      { code: "if (low[v] > disc[u]) bridges.add(List.of(u, v));", indent: 3 },
      { code: "} else low[u] = Math.min(low[u], disc[v]);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (low[v] >= disc[u]) bridges.add(List.of(u, v));", indent: 3, defect: "off-by-one", why: "Equality means a back edge from below climbs to u itself, a second route: on a triangle the edge 0–1 would be reported (P1192#w1)." },
      { code: "dfs(v, parentEdge);", indent: 3, defect: "visited", why: "The child must skip the edge it arrived by, e[1]. Given the parent's arrival edge instead, it treats the edge back to u as a back edge, so low[v] ≤ disc[u] and no bridge is ever found." },
      { code: "disc[u] = timer++;", indent: 1, defect: "edge-case", why: "low[u] must start at disc[u]; left at 0 it claims every vertex reaches the root, and no bridge is ever found." }
    ]
  },
  ladder: {
    warmup: ["P1192"],
    core: ["CSES2076"],
    stretch: ["P1489"],
    disguised: ["P0684"],
    deeper: [
      { title: "CSES 2077 Necessary Cities (articulation points, judge-style)", url: "https://cses.fi/problemset/task/2077" },
      { title: "CSES 1703 Critical Cities (cut vertices on every route from 1 to n)", url: "https://cses.fi/problemset/task/1703" },
      { title: "CSES 2177 Strongly Connected Edges (orient every edge; possible exactly when there is no bridge)", url: "https://cses.fi/problemset/task/2177" }
    ]
  },
  bugs: [{ ref: "P1192#w1" }, { ref: "P1192#w2" }, { ref: "P1192#w3" }],
  whatIf: [
    { q: "What if the network can have several tracks between the same two stations?", a: "Store the edge index in each adjacency entry and skip only the arrival edge by index. A doubled track then counts as a way back and is never reported as a bridge (CriticalTracks.java)." },
    { q: "What if the graph is directed and the question is which stations everyone must pass through?", a: "Bridges and cut vertices describe undirected connectivity. For mutual reachability use strongly connected components (25.2); for \"every route from s passes through x\" compilers use dominator trees, a different algorithm." },
    { q: "What if the question asks for the fewest tracks whose closure separates two given stations?", a: "That is a minimum s–t cut, which may need several edges; by Menger's theorem it equals the largest number of edge-disjoint routes, and maximum flow finds it (the module's Go deeper reading)." },
    { q: "What if tracks are closed one at a time and you must report the number of groups after each closure?", a: "Low-links answer one static graph. Reverse time instead: start from the final network and add the tracks back with union-find, counting groups as they merge (RS17, lesson 19.3)." }
  ],
  contrast: {
    pattern: "union-find",
    text: `<p><b>Low-links or union-find?</b> Both are about connectivity. Union-find answers "are these two stations connected?" as edges are added, and finds the edge that closes a cycle (Redundant Connection). It cannot say which existing edge is critical without removing it and rebuilding. One DFS with low-links classifies every edge and every vertex of a fixed graph at once, but it does not handle edges arriving over time. Cue: a fixed network and "which single item, if removed" means low-links; edges arriving (or, reversed, being removed) and "connected yet?" means union-find. Redundant Connection, the disguised rung, can be solved either way: the answer is the last input edge that is not a bridge.</p>`
  }
};
