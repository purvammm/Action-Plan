// Lesson 18.1 · Modelling and representation. Outputs were recorded with Java 21.0.13 from the
// files in practice/examples/m18-l1/; the timings come from AdjacencyTiming.java (three runs on the
// course machine, an Intel Xeon Platinum 8488C with 8 vCPUs under Linux).
const ST = [["0", "Ahmedabad", 130, 78], ["1", "Anand", 220, 30], ["2", "Vadodara", 310, 78], ["3", "Bharuch", 400, 78], ["4", "Surat", 490, 78], ["5", "Rajkot", 40, 78]];
const at = i => ST.find(s => s[0] === String(i));
const line = (a, b) => `<path class="ln" d="M ${at(a)[2]} ${at(a)[3]} L ${at(b)[2]} ${at(b)[3]}"/>`;
const node = s => `<circle class="c-box" cx="${s[2]}" cy="${s[3]}" r="17"/><text class="t t-b" x="${s[2]}" y="${s[3] + 5}" text-anchor="middle">${s[0]}</text><text class="t-s" x="${s[2]}" y="${s[3] + 34}" text-anchor="middle">${s[1]}</text>`;
const YARD = ["..#.", ".#..", "...."];
const cell = (r, c) => {
  const x = 60 + c * 64, y = 40 + r * 52, wall = YARD[r][c] === "#", id = r * 4 + c;
  const cls = wall ? "c-mute" : id === 6 ? "c-hl" : id === 7 || id === 10 ? "c-alt" : "c-box";
  return `<rect class="${cls}" x="${x}" y="${y}" width="60" height="48" rx="6"/><text class="t" x="${x + 30}" y="${y + 29}" text-anchor="middle">${wall ? "#" : id}</text>`;
};

export default {
  id: "m18-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m11-l6", "m02-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A graph is a set of things, called vertices, and links between pairs of them, called edges. Interview problems rarely say "graph": they talk about cities and roads, rooms and keys, words that differ by one letter, or cells of a map. The hard part is seeing the graph in the story. Once you can say what a vertex is and when two vertices are linked, you store each vertex's neighbours in a list, and every search in this module runs on those lists.</p>`,
  analogy: {
    text: `<p>The Rail Saathi route map on a station wall. Each station is a dot and each direct train is a line between two dots. To plan a journey you never care where a dot is painted, only which dots it is joined to. A timetable clerk keeps the same information as a card per station listing its direct trains: those cards are adjacency lists.</p>`,
    limit: `<p>A wall map shows every station at once, but many interview graphs are never drawn or stored at all: the neighbours of a word or of a lock combination are computed only when the search reaches it.</p>`
  },
  how: `<p><b>See the graph before choosing an algorithm.</b> Answer three questions in writing. What is a vertex? What is an edge, and is it one-way (directed) or two-way (undirected), with or without a weight? What does the question ask about the graph: can you get from A to B, how many separate pieces are there, what is the fewest number of steps, is there a cycle, can the vertices be split into two sides? Most graph problems in interviews are one of these questions about a graph that the statement describes in its own words:</p>
<table>
<thead><tr><th>The statement talks about</th><th>Vertex</th><th>Edge</th><th>The question becomes</th></tr></thead>
<tbody>
<tr><td>n cities and the roads between pairs</td><td>city</td><td>road, undirected</td><td>reachability, components (1971, 547)</td></tr>
<tr><td>room i contains the keys to some other rooms</td><td>room</td><td>i → j if room i holds key j, directed</td><td>can room 0 reach every room? (841)</td></tr>
<tr><td>equations such as a / b = 2.0</td><td>variable</td><td>a → b with weight 2, b → a with weight ½</td><td>the product of the weights along a path (399)</td></tr>
<tr><td>a map of land and water</td><td>land cell</td><td>shared side, undirected, implicit</td><td>components (200), distances (994)</td></tr>
<tr><td>change one letter at a time, every word must be in a list</td><td>word</td><td>differ in exactly one letter, implicit</td><td>fewest steps (127)</td></tr>
<tr><td>a lock with four wheels and forbidden combinations</td><td>combination</td><td>one wheel turned by one, implicit</td><td>fewest moves (752)</td></tr>
<tr><td>pupils who are friends must be in different teams</td><td>pupil</td><td>friendship, undirected</td><td>two-colouring (CSES 1668, lesson 18.6)</td></tr>
<tr><td>courses and their prerequisites</td><td>course</td><td>prerequisite → course, directed</td><td>a cycle, or an order (M20)</td></tr>
</tbody>
</table>
<p>The clarifying questions follow from the model: are edges one-way or two-way? Can there be repeated edges or an edge from a vertex to itself? Are vertices numbered from 0 or from 1? Is the graph connected, or can it fall into several pieces? A wrong answer to any of them is a contract bug before you write a line.</p>
<p><b>Four ways to store a graph</b> with V vertices and E edges (first diagram). An <i>edge list</i>, the <code>int[][] edges</code> that inputs usually give you, is fine for algorithms that read every edge in turn (Kruskal and Bellman–Ford in M20), but finding the neighbours of one vertex means scanning all E edges. An <i>adjacency matrix</i>, <code>boolean[V][V]</code>, answers "is there an edge u–v?" in O(1) but needs V² cells and O(V) time to list a vertex's neighbours: for V = 10⁵ that is 10¹⁰ cells, about 10 GB as <code>boolean</code>, so it suits only dense graphs with V up to a few thousand. <i>Adjacency lists</i> keep, for every vertex, a list of its neighbours: O(V + E) memory, and the neighbours of u cost O(deg(u)) to visit. <i>Flat arrays</i> store the same lists without objects: one exact-size <code>int[]</code> per vertex, or two arrays in compressed sparse row form (CSR), where the neighbours of v sit in <code>to[start[v]]</code> to <code>to[start[v + 1] − 1]</code>.</p>
<p><b>Adjacency lists in Java.</b> The interview default is <code>List&lt;List&lt;Integer&gt;&gt;</code>: add one <code>new ArrayList&lt;&gt;()</code> per vertex in a loop, then for every undirected edge add v to u's list <i>and</i> u to v's list. For weighted edges keep a <code>List&lt;List&lt;int[]&gt;&gt;</code> whose entries are <code>{to, weight}</code> (a <code>record Edge(int to, int w)</code> reads better and costs the same, one object per entry). The order of each list is the order in which the edges were added, and that order decides which neighbour a search tries first. Two Java traps: <code>Collections.nCopies(n, new ArrayList&lt;&gt;())</code> fills the outer list with n references to <i>one</i> list, and <code>List&lt;Integer&gt;[] adj = new ArrayList[n]</code> only compiles with an unchecked warning, because Java cannot create generic arrays.</p>
<p><b>Measured: what the lists cost.</b> <code>AdjacencyTiming.java</code> stores one random graph with V = 200 000 and E = 1 000 000 (two million neighbour entries) in four layouts and runs the same BFS over each, on Java 21.0.13 (three runs, best of five rounds each):</p>
<table>
<thead><tr><th>Layout</th><th>Build</th><th>BFS over the whole graph</th><th>Memory per neighbour entry</th></tr></thead>
<tbody>
<tr><td><code>List&lt;List&lt;Integer&gt;&gt;</code></td><td>83–89 ms</td><td>37–45 ms</td><td>24.7 bytes</td></tr>
<tr><td><code>List&lt;List&lt;int[]&gt;&gt;</code> with weights</td><td>60–67 ms</td><td>57–66 ms</td><td>34.1 bytes</td></tr>
<tr><td><code>int[][]</code> sized from the degrees</td><td>26–27 ms</td><td>11–20 ms</td><td>6.2 bytes</td></tr>
<tr><td>CSR, <code>start[]</code> and <code>to[]</code></td><td>23–24 ms</td><td>13 ms</td><td>4.6 bytes</td></tr>
</tbody>
</table>
<p>A boxed list entry costs a 4-byte reference plus a 16-byte <code>Integer</code> (only −128 to 127 come from the cache) plus the spare room that <code>ArrayList</code> keeps for growth; an <code>int[] {to, w}</code> entry costs a 24-byte array object plus its reference. The flat layouts store 4 bytes per entry and walk memory in order. So: at 10⁵ edges any layout runs in a few milliseconds and the list of lists is the clearest code; at 10⁶ edges and more, or with a tight memory limit, the arrays are about three times faster and four to five times smaller.</p>
<p><b>Implicit graphs.</b> When the vertices are states that can be enumerated by a rule, do not build the graph at all: write a function that returns a vertex's neighbours and let the search call it (second diagram). A grid cell (r, c) gets the id <code>r * cols + c</code>, so a <code>boolean[]</code> or <code>int[]</code> can be indexed by it, and its neighbours come from four direction offsets plus a bounds check. A word's neighbours are its L × 25 one-letter changes, kept if a <code>HashSet</code> of allowed words contains them. A lock combination has 8 neighbours, one per wheel and direction. The search then stores only what it has seen, which can be far less than the whole graph.</p>
<p><b>Building from judge input.</b> CSES and many OA problems give "n m", then m lines "a b", with vertices numbered from 1: subtract 1 as you read, or allocate n + 1 lists and ignore list 0. Read with <code>BufferedReader</code> and <code>StringTokenizer</code> (lesson 2.6). Check which number is which: in Counting Rooms the first number is the height, and swapping it with the width breaks every map that is not square (CSES1192#w2).</p>`,
  diagrams: [
    {
      id: "three-stores", title: "One network, three ways to store it",
      alt: "Six Rail Saathi stations drawn as numbered circles: 5 Rajkot, 0 Ahmedabad, 1 Anand, 2 Vadodara, 3 Bharuch and 4 Surat, joined by the six edges 0–1, 1–2, 2–3, 4–3, 0–5 and 0–2. Below them three panels. The edge list holds the six pairs in input order; finding one station's neighbours means reading all six. The adjacency matrix has six rows of six 0s and 1s, for example row 1 is 1 0 1 0 0 0; any pair is one lookup, but it needs V squared cells. The adjacency lists are 0: 1, 5, 2; 1: 0, 2; 2: 1, 3, 0; 3: 2, 4; 4: 3; 5: 0; a station's neighbours cost one step each and the lists hold 2E entries in all.",
      svg: `<svg viewBox="0 0 620 360" xmlns="http://www.w3.org/2000/svg">
${line(5, 0)}${line(0, 1)}${line(1, 2)}${line(0, 2)}${line(2, 3)}${line(3, 4)}
${ST.map(node).join("")}
<rect class="c-box" x="10" y="140" width="180" height="210" rx="10"/>
<text class="t t-b" x="100" y="164" text-anchor="middle">edge list</text>
${[[0, 1], [1, 2], [2, 3], [4, 3], [0, 5], [0, 2]].map((e, i) => `<text class="t t-m" x="100" y="${192 + i * 20}" text-anchor="middle">[${e[0]}, ${e[1]}]</text>`).join("")}
<text class="t-s" x="100" y="330" text-anchor="middle">neighbours of v: read all E</text>
<rect class="c-box" x="220" y="140" width="180" height="210" rx="10"/>
<text class="t t-b" x="310" y="164" text-anchor="middle">adjacency matrix</text>
${["011001", "101000", "110100", "001010", "000100", "100000"].map((r, i) => `<text class="t t-m" x="310" y="${192 + i * 20}" text-anchor="middle">${i}: ${r.split("").join(" ")}</text>`).join("")}
<text class="t-s" x="310" y="330" text-anchor="middle">edge test O(1), V² cells</text>
<rect class="c-hl" x="430" y="140" width="180" height="210" rx="10"/>
<text class="t t-b" x="520" y="164" text-anchor="middle">adjacency lists</text>
${["0: 1, 5, 2", "1: 0, 2", "2: 1, 3, 0", "3: 2, 4", "4: 3", "5: 0"].map((r, i) => `<text class="t t-m" x="520" y="${192 + i * 20}" text-anchor="middle">${r}</text>`).join("")}
<text class="t-s" x="520" y="330" text-anchor="middle">neighbours O(deg), V + 2E</text>
</svg>`
    },
    {
      id: "grid-graph", title: "A grid is a graph you never store",
      alt: "A yard map of 3 rows and 4 columns. Walls are at (0, 2) and (1, 1); every open cell shows its id r times 4 plus c: row 0 holds 0, 1 and 3, row 1 holds 4, 6 and 7, row 2 holds 8, 9, 10 and 11. Cell 6, at row 1 and column 2, is highlighted. Its neighbours are computed when needed: up is the wall at (0, 2), left is the wall at (1, 1), so only down, cell 10, and right, cell 7, are edges.",
      svg: `<svg viewBox="0 0 560 250" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="60" y="26">id = r × cols + c, with cols = 4</text>
${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => cell(r, c)).join("")).join("")}
<path class="ar" d="M 218 127 L 218 141"/><path class="ar" d="M 230 116 L 249 116"/>
<text class="t-s" x="330" y="66">from cell 6 = (1, 2):</text>
<text class="t-s" x="330" y="86">up (0, 2) is a wall</text>
<text class="t-s" x="330" y="106">down (2, 2) is cell 10</text>
<text class="t-s" x="330" y="126">left (1, 1) is a wall</text>
<text class="t-s" x="330" y="146">right (1, 3) is cell 7</text>
<text class="t-s" x="60" y="222">Neighbours come from four offsets and a bounds check;</text>
<text class="t-s" x="60" y="240">only the visited marks need memory.</text>
</svg>`
    }
  ],
  example: {
    title: "One network stored five ways, and three graphs that are never stored",
    tabs: [
      { label: "StationGraph.java", file: "practice/examples/m18-l1/StationGraph.java",
        output: "edge list: [[0, 1, 55], [1, 2, 30], [2, 3, 60], [4, 3, 55], [0, 5, 210], [0, 2, 95]]\nmatrix row of Anand: 101000\ndirect Anand-Surat? false, direct Anand-Vadodara? true\nadjacency lists: [[1, 5, 2], [0, 2], [1, 3, 0], [2, 4], [3], [0]]\nfrom Vadodara: Anand 30 min, Bharuch 60 min, Ahmedabad 95 min\nCSR start = [0, 3, 5, 8, 10, 11, 12]\nCSR to    = [1, 5, 2, 0, 2, 1, 3, 0, 2, 4, 3, 0]\nneighbours of Vadodara from CSR: Anand Bharuch Ahmedabad\ndegrees [3, 2, 3, 2, 1, 1], sum 12 = 2 x 6 edges\nSurat's neighbours from the edge list: [Bharuch] after reading 6 edges\n" },
      { label: "ImplicitGraphs.java", file: "practice/examples/m18-l1/ImplicitGraphs.java",
        output: "yard: 10 open cells, 20 neighbour entries, so 10 edges\ncell 6 is (1, 2), neighbours [10, 7]\ncell 0 is (0, 0), neighbours [4, 1]\nrail -> [fail, mail, sail, tail, raid, rain] after 100 candidates\nsaid -> [raid, sail] after 100 candidates\n0000 -> [1000, 9000, 0100, 0900, 0010, 0090, 0001, 0009]\nlock states: 10^4 = 10000, each with 8 neighbours\n" }
    ],
    note: `<p>Run them with <code>java --source 21 StationGraph.java</code> and <code>java --source 21 ImplicitGraphs.java</code>. The first reads the network in the CSES format, stations numbered from 1, and subtracts 1 as it reads. The line "5 4 55" is written Surat first, yet Bharuch's list contains Surat, because every edge is stored at both ends. The CSR arrays hold the same lists as the list of lists, in the same order, in two <code>int</code> arrays; the degrees add up to twice the number of edges, as they must. The second program stores nothing but the yard map and the word list: cell 6's neighbours, the six words one letter away from "rail" and the eight lock combinations next to 0000 are all computed on demand. The timing comparison in "How it works" comes from <code>AdjacencyTiming.java</code> in the same folder; its numbers change between machines and runs, so run it yourself and compare the ratios.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The undirected edges <code>[[0, 1], [1, 2], [2, 0], [2, 3]]</code> are added in this order to a <code>List&lt;List&lt;Integer&gt;&gt;</code> with four empty lists, each edge at both ends. What does <code>adj.get(2)</code> print?</p>`,
      answer: "[1, 0, 3]", accept: ["[1, 0, 3]", "1, 0, 3", "1 0 3", "[1,0,3]"],
      explain: `<p>Edge [1, 2] puts 1 into list 2, edge [2, 0] puts 0 there, and edge [2, 3] adds 3: <code>[1, 0, 3]</code>. A list's order is the order of the edges, so a search from 2 tries 1 before 0. <code>AdjOrder.java</code> prints <code>adj.get(2) = [1, 0, 3], adj = [[1, 2], [0, 2], [1, 0, 3], [2]]</code>.</p>` },
    { type: "choose", q: `<p>A delivery network has V = 10⁵ hubs and E = 2·10⁵ two-way routes, and you must count its separate pieces. Which representation do you build?</p>`,
      options: [
        { t: "Adjacency lists, each route stored at both ends", ok: true, why: "O(V + E) memory, and a search visits each hub's neighbours in O(degree), so the whole count is O(V + E)." },
        { t: "An adjacency matrix boolean[V][V]", ok: false, why: "10¹⁰ cells, about 10 GB, and listing one hub's neighbours costs O(V). A matrix only pays off for dense graphs with a few thousand vertices." },
        { t: "The edge list as given, scanned for each hub's neighbours", ok: false, why: "Each hub then costs O(E), so a full search is O(V·E) = 2·10¹⁰ edge reads (P1971#w1)." },
        { t: "A HashMap from each pair (u, v) to true", ok: false, why: "It answers 'is u–v an edge?' in O(1), but it cannot list u's neighbours without scanning every pair." }
      ] },
    { type: "fixbug", q: `<p>This builder reads CSES-style input, where vertices are numbered from 1 to n. On the last vertex it throws <code>IndexOutOfBoundsException: Index 5 out of bounds for length 5</code> (n = 5). Fix the two lines that store the edge.</p>`,
      code: "List<List<Integer>> adj = new ArrayList<>();\nfor (int v = 0; v < n; v++) adj.add(new ArrayList<>());\nfor (int i = 0; i < m; i++) {\n    st = new StringTokenizer(in.readLine());\n    int a = Integer.parseInt(st.nextToken()), b = Integer.parseInt(st.nextToken());\n    adj.get(a).add(b);\n    adj.get(b).add(a);\n}",
      answer: "adj.get(a - 1).add(b - 1); adj.get(b - 1).add(a - 1);",
      accept: ["adj.get(a - 1).add(b - 1); adj.get(b - 1).add(a - 1);", "adj.get(a-1).add(b-1); adj.get(b-1).add(a-1);", "a - 1", "subtract 1", "int a = Integer.parseInt(st.nextToken()) - 1, b = Integer.parseInt(st.nextToken()) - 1;"],
      explain: `<p>The lists are numbered 0 to n − 1, but the input uses 1 to n, so vertex n has no list. Subtract 1 from both ends as you read (and add 1 back if you print vertex numbers), or allocate n + 1 lists and never use list 0. <code>OneBased.java</code> prints <code>without - 1: Index 5 out of bounds for length 5</code> for the edge 4–5, and <code>with - 1: [[1], [0], [], [4], [3]]</code>. Mixing the two conventions is how off-by-one errors enter graph code.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m18-l1/OneBased.java", run: true, output: "without - 1: Index 5 out of bounds for length 5\nwith - 1: [[1], [0], [], [4], [3]]\n" },
    { file: "practice/examples/m18-l1/AdjOrder.java", run: true, output: "adj.get(2) = [1, 0, 3], adj = [[1, 2], [0, 2], [1, 0, 3], [2]]\n" },
    { file: "practice/examples/m18-l1/SharedList.java", run: true, output: "nCopies: [[1, 0], [1, 0], [1, 0]], same list? true\nloop:    [[1], [0], []]\n" },
    { file: "practice/examples/m18-l1/AdjacencyTiming.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Storing an undirected edge in one direction only.</p>`,
      fix: `<p>With <code>[0, 1]</code> stored as 0 → 1 only, a search from 1 never reaches 0 (P1971#w2). Tests whose edges happen to be listed in walking order hide the bug, so always add both <code>adj.get(u).add(v)</code> and <code>adj.get(v).add(u)</code> unless the statement says the links are one-way.</p>` },
    { mistake: `<p>Scanning the edge list to find a vertex's neighbours.</p>`,
      fix: `<p>That is O(E) per vertex and O(V·E) per search: 4·10¹⁰ edge reads on a path of 2·10⁵ vertices (P1971#w1). Build adjacency lists once in O(V + E); every later neighbour costs O(1).</p>` },
    { mistake: `<p>Filling the outer list with <code>Collections.nCopies(n, new ArrayList&lt;&gt;())</code>, or <code>Arrays.fill(lists, new ArrayList&lt;&gt;())</code>.</p>`,
      fix: `<p>Both repeat one reference, so every vertex shares a single list and every edge lands in all of them: <code>SharedList.java</code> prints <code>[[1, 0], [1, 0], [1, 0]]</code> for the one edge 0–1. Create the lists in a loop with <code>new ArrayList&lt;&gt;()</code> each time.</p>` },
    { mistake: `<p>Choosing an adjacency matrix because it is quick to write.</p>`,
      fix: `<p>A <code>boolean[V][V]</code> for V = 10⁵ is 10¹⁰ bytes and throws <code>OutOfMemoryError</code> long before the search starts. Read V and E from the constraints first: lists for sparse graphs, a matrix only when V is at most a few thousand or the input itself is a matrix (547).</p>` },
    { mistake: `<p>Mixing the input's 1-based vertex numbers with 0-based lists, or swapping rows and columns when reading a map.</p>`,
      fix: `<p>Convert at the moment you read (<code>- 1</code>) and write the convention as a comment. For maps, name the variables after the statement ("n is the height, m the width") before the loops: CSES1192#w2 swaps them and crashes on the 2 × 3 map.</p>` }
  ],
  production: `<p>The representation decisions in this lesson are the ones graph software makes. JGraphT, a widely used Java graph library, offers object-based graphs that you can change freely and, for large inputs, sparse graphs stored in compressed sparse row form, the <code>start</code> and <code>to</code> arrays of the worked example; its documentation calls that layout a classic format for write-once, read-many use. Numerical libraries store sparse matrices in the same CSR layout. Python's NetworkX goes the other way and keeps a dictionary of neighbours per vertex, which is flexible and much larger. Build tools are graph software too: Maven and Gradle model modules and their dependencies as a directed graph, and Git stores commits as a directed graph from each commit to its parents. Implicit graphs are everywhere state can be enumerated: a model checker explores the states of a protocol without ever writing the whole graph down. In Rail Saathi, the network of stations and direct trains is the graph behind fewest-changes queries (BFS), fares (Dijkstra, M20) and line closures (union-find, M19); it is read once into adjacency arrays and queried many times.</p>`,
  deeper: `<p><b>How many edges can there be?</b> A simple undirected graph has at most V(V − 1) / 2 edges, a directed one V(V − 1). "Sparse" means E is close to V (road networks, grids, trees: E ≈ V − 1 for a tree, at most about 2V for a grid); "dense" means E is close to V². The matrix only pays off when the graph is dense or V is small.</p>
<p><b>Bitset adjacency.</b> For dense graphs with V up to a few thousand, a <code>long[]</code> row per vertex (or <code>java.util.BitSet</code>) stores 64 edges per word, and "common neighbours of u and v" becomes a word-by-word <code>&amp;</code>: 64 times fewer operations than a <code>boolean</code> matrix. Triangle counting and some clique searches use this.</p>
<p><b>Names to indices.</b> When vertices are strings (stations, accounts, words), give each new name the next index with <code>ids.computeIfAbsent(name, k -&gt; ids.size())</code>, store the names in a list for printing, and run the search on <code>int</code> ids. When ids are huge numbers that are only sparsely used (up to 10⁹ but at most 10⁵ distinct), the same map compresses them.</p>
<p><b>Why CSR scans fast.</b> The neighbours of v are contiguous in one array, and consecutive vertices' lists are next to each other, so a BFS that polls vertices in order reads memory in order, which the processor's caches and prefetcher handle well. A list of lists scatters the same entries over millions of small objects. The same layout is the CSR format of sparse matrices, and the reason graph-processing systems favour it.</p>
<p><b>Multigraphs and loops.</b> Some inputs allow two edges between the same pair or an edge from a vertex to itself. Adjacency lists store them without complaint, and BFS and DFS still work, but cycle detection with a parent check (lesson 18.6) and degree-based arguments must account for them. Ask.</p>`,
  interview: {
    answer: `<p>"Before picking an algorithm I'd name the graph. Here the vertices are the n points and each pair in edges is a two-way link, so it's an undirected, unweighted graph, and the question 'is there a path from source to destination' is reachability. The input is an edge list, which is the wrong shape for a search, because finding one vertex's neighbours would mean scanning every edge, so O(V times E) overall. I'd build adjacency lists once: a list per vertex, and each edge added at both ends, since it's undirected. That's O(V + E) time and memory. A matrix would give O(1) edge tests, but with 2 times 10 to the 5 vertices it would need 4 times 10 to the 10 cells, so it's out. Then I'd run a BFS or an iterative DFS from source with a visited array, marking a vertex when I first reach it, and answer true when destination is marked. Each vertex is handled once and each list is read once, so it's O(V + E). If this were a judge problem with 10 to the 6 edges I'd switch to int arrays sized from the degrees, which I measured at about a quarter of the memory and three times the speed of boxed lists."</p>`,
    followups: [
      { q: "What if the vertices were station names instead of numbers?", a: "I'd map each name to an index with a HashMap, assigning the next free index to every new name, keep a list of names for printing, and run the same search on int ids. That keeps the visited array and the lists cheap." },
      { q: "When would you use an adjacency matrix?", a: "When the graph is dense or small, say V up to a couple of thousand, and I need many 'is there an edge u–v?' checks, or when the input is already a matrix, as in Number of Provinces. Otherwise the V squared memory and the O(V) neighbour scan rule it out." }
    ]
  },
  recall: {
    line: "Name the vertex, the edge (one-way or two-way, weighted or not) and the question first; store neighbours in lists built once, both directions for undirected edges; compute neighbours on demand for implicit graphs.",
    cards: [
      { front: "Which statement cues tell you a problem is a graph problem?", back: "Pairs of linked things (roads, friendships, keys, prerequisites, equations), a map of cells with moves to neighbours, or states changed by small moves (one letter, one wheel turn), plus a question about reaching, grouping, fewest steps, cycles or two sides." },
      { front: "Invariant of an adjacency-list build for an undirected graph?", back: "After the loop, adj.get(u) holds every v with an edge u–v, once per edge, and v's list holds u: each edge is stored at both ends, 2E entries in all." },
      { front: "Costs of an edge list, a matrix and adjacency lists?", back: "Edge list: O(E) to find one vertex's neighbours. Matrix: O(1) edge test, O(V) neighbours, O(V²) memory. Lists: O(deg) neighbours, O(V + E) memory and build time." },
      { front: "Java traps when building adjacency lists?", back: "Collections.nCopies or Arrays.fill share one list among all vertices; List<Integer>[] needs an unchecked cast; boxing costs about 25 bytes per entry against 4 to 6 in int arrays; 1-based input needs - 1." },
      { front: "How do you store a grid cell or a word as a vertex?", back: "Grid: id = r * cols + c, neighbours from four offsets with a bounds check. Word: generate its L × 25 one-letter changes and keep those in a HashSet of allowed words." }
    ]
  },
  references: [
    { title: "USACO Guide: Graph Traversal (representations and searches)", url: "https://usaco.guide/silver/graph-traversal" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 11 (basics of graphs)", url: "https://cses.fi/book/book.pdf" },
    { title: "Java SE 21 API: ArrayList", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayList.html" }
  ],
  quick: [
    { type: "single", q: "Keys and Rooms: room i holds keys to some other rooms, and you start in room 0. What is the graph?",
      options: [
        { t: "Vertices are rooms; a directed edge i → j when room i holds the key to room j", ok: true, why: "A key lets you go from the room where you find it to the room it opens, not back, so the edges are one-way and the question is whether room 0 reaches every room." },
        { t: "Vertices are keys; an edge joins two keys found in the same room", ok: false, why: "Keys found together say nothing about which rooms you can enter next." },
        { t: "Vertices are rooms; an undirected edge between i and j when either holds the other's key", ok: false, why: "That lets you walk back through a door you have no key for, so it can report rooms as reachable when they are not." }
      ] },
    { type: "short", q: "A simple undirected graph has 6 vertices and 9 edges, stored as adjacency lists. How many entries do the lists hold in total?",
      answers: ["18", "eighteen"], why: "Each undirected edge is stored at both ends, so the lists hold 2E = 18 entries, and the degrees add up to 18." },
    { type: "match", q: "Match each representation with its cost.",
      pairs: [
        ["Edge list int[][]", "O(E) to list one vertex's neighbours"],
        ["Adjacency matrix boolean[V][V]", "O(V²) memory, O(1) edge test"],
        ["List<List<Integer>>", "O(V + E) memory, about 25 bytes per entry in Java"],
        ["CSR start[] and to[]", "O(V + E) memory, about 4 bytes per entry"]
      ],
      why: "The edge list must be scanned, the matrix pays V² for O(1) tests, and the two list layouts store the same 2E entries, boxed or flat, as AdjacencyTiming.java measured." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Pairs of things that are linked (roads, cables, friendships, keys, prerequisites, equations) and a question about reaching, grouping, fewest steps or cycles",
      "A map or grid with moves to neighbouring cells",
      "States that change by one small move (a letter, a wheel, a jump) and a fewest-moves question: an implicit graph",
      "An edge list in the input with V and E up to 10⁵ or 10⁶: build adjacency lists or arrays once"
    ],
    not: [
      "Not when the structure is a tree given as nodes with children: tree recursion (M14) needs no visited set",
      "Not when edges only ever arrive and the question is 'are these two connected yet?' between arrivals: union-find (M19)",
      "Not when every cell depends only on cells above and to the left: that is a DAG in disguise, use grid DP (M22)"
    ]
  },
  idea: "Name the vertices and the edges first, then store each vertex's neighbours so that a search can reach them in O(degree), or compute them on demand when the graph is too large to store.",
  invariant: "// after the build: adj.get(u) holds every v with an edge u-v, once per edge; undirected edges at both ends",
  correctness: `<p><b>The build</b> (loop invariant). <i>Claim:</i> after processing <code>edges[0..i)</code>, list u holds exactly the other ends of the edges among them that touch u, in input order. <i>Initialisation:</i> before any edge every list is empty, and so is the set of processed edges. <i>Maintenance:</i> processing edge {u, v} appends v to list u and u to list v, and touches no other list, so the claim holds for <code>edges[0..i + 1)</code>. <i>Termination:</i> after all E edges each list holds exactly the vertex's neighbours, and the lists hold 2E entries, one per end of each edge (the degrees sum to 2E).</p>
<p><b>Why a search on the lists finds exactly the reachable vertices.</b> Suppose a search marks the start, and whenever it handles a marked vertex it marks every neighbour in that vertex's list. <i>Everything marked is reachable:</i> by induction on the order of marking, each marked vertex is a neighbour of an earlier marked one, so a path leads to it from the start. <i>Everything reachable is marked:</i> take a path start = x₀, x₁, …, xₖ. By induction on j, x_j is marked: x₀ is, and when the marked x_j is handled its whole list is read, and x_{j+1} is in it because the edge x_j–x_{j+1} was stored at both ends. That last step is exactly where one-way storage breaks the proof (P1971#w2).</p>`,
  cost: `<p><b>Building lists:</b> V calls to <code>new ArrayList&lt;&gt;()</code> and 2E calls to <code>add</code>, each amortised O(1) because <code>ArrayList</code> grows its array by half when it is full: O(V + E) time. Memory: one <code>ArrayList</code> object and backing array per vertex, plus per entry a 4-byte reference and a 16-byte <code>Integer</code> for values outside −128..127, about 25 bytes per entry measured, so 2E = 2·10⁶ entries take about 50 MB. <b>Arrays:</b> two passes over the edges (count, then fill) plus one over the vertices, O(V + E), 4 bytes per entry plus about 16 bytes of array header per vertex for <code>int[][]</code>, 4 bytes per vertex for CSR. <b>Matrix:</b> O(V²) time to allocate and clear, O(1) per edge. <b>Edge-list scanning:</b> O(E) per neighbour query, O(V·E) for a whole search. <b>Implicit grid:</b> O(1) per neighbour (four offsets), no storage beyond the visited marks; a word's neighbours cost L × 25 candidates, each built and hashed in O(L), so O(25·L²) per word.</p>`,
  template: {
    file: "practice/templates/m18-l1.java",
    varies: `<p>What varies between problems: <b>what a vertex is</b> (an index, a cell id <code>r * cols + c</code>, a word, an encoded state, a name mapped to an index), whether edges are <b>directed</b> or <b>weighted</b> (<code>{to, w}</code> entries), whether labels start at <b>0 or 1</b>, and whether you <b>store</b> the lists or <b>compute</b> neighbours on demand. The search that runs on the result is the subject of the next lessons.</p>`
  },
  trace: {
    widget: "graph", engine: "bfs",
    input: { n: 6, edges: [[0, 1], [1, 2], [2, 3], [4, 3], [0, 5], [0, 2]], directed: false, source: 4 },
    intro: `<p>This is the worked example's network with the edges in input order: 0 Ahmedabad, 1 Anand, 2 Vadodara, 3 Bharuch, 4 Surat, 5 Rajkot. The visualiser builds the same adjacency lists and runs a breadth-first search from Surat (4), the lesson 11.6 search you will use for this lesson's first problem. Before each step, predict which vertex leaves the queue and, for each neighbour, whether it is discovered or skipped. Watch the adjacency table: Bharuch's list contains Surat only because the edge <code>[4, 3]</code> was stored at both ends, and the express edge <code>[0, 2]</code> is why Ahmedabad is three trains from Surat, not four.</p>`,
    second: { input: { n: 5, edges: [[3, 0], [0, 1], [1, 3], [2, 4], [1, 2]], directed: false, source: 0 }, columns: ["u", "v", "dist"],
      intro: `<p>Now build the adjacency lists of this graph by hand, in the order the edges are listed and with each edge at both ends, then run the same search from 0 without the visualiser. Write one row for every neighbour check: the vertex u being processed, the neighbour v it looks at, and the <code>dist</code> array after the check (−1 for undiscovered). If your v column comes out in a different order, recheck your lists first.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks: adjacency arrays sized from the degrees",
    code: "int[] deg = new int[n];\nfor (int[] e : edges) { deg[e[0]]++; deg[e[1]]++; }\nint[][] adj = new int[n][];\nfor (int v = 0; v < n; v++) adj[v] = [[1]];\nint[] fill = new int[n];\nfor (int[] e : edges) {\n    [[2]] = e[1];\n    adj[e[1]][fill[e[1]]++] = [[3]];\n}",
    blanks: [
      { answer: "new int[deg[v]]", options: ["new int[deg[v]]", "new int[n]", "new int[deg[v] + 1]"], why: "Each row needs exactly deg[v] slots. new int[n] turns the lists into a V × V block of memory, and an extra slot leaves a 0 at the end that a search would read as an edge to vertex 0." },
      { answer: "adj[e[0]][fill[e[0]]++]", options: ["adj[e[0]][fill[e[0]]++]", "adj[e[0]][++fill[e[0]]]", "adj[e[0]][deg[e[0]]--]"], why: "fill[v] is the next free slot of row v, so use it and then increase it. Pre-increment skips slot 0 and runs off the end; deg[e[0]]-- starts at index deg, one past the last slot, and throws ArrayIndexOutOfBoundsException." },
      { answer: "e[0]", options: ["e[0]", "e[1]", "e[2]"], why: "The second half of an undirected edge stores u in v's row. Writing e[1] makes v its own neighbour and loses the edge back to u, the one-way bug of P1971#w2 in array form." }
    ]
  },
  ladder: {
    warmup: ["P1971"],
    core: ["P0841", "P1466"],
    stretch: ["P0909"],
    disguised: ["P2385"],
    deeper: [
      { title: "CSES 1666 Building Roads (components from judge input)", url: "https://cses.fi/problemset/task/1666" },
      { title: "CSES 1667 Message Route (build the graph, then a shortest route)", url: "https://cses.fi/problemset/task/1667" }
    ]
  },
  bugs: [{ ref: "P1971#w1" }, { ref: "P1971#w2" }, { ref: "P1971#w3" }, { ref: "CSES1192#w2" }],
  whatIf: [
    { q: "What if the vertex labels go up to 10⁹ but only 10⁵ of them appear in the edges?", a: "Arrays indexed by label are impossible. Compress the labels: a HashMap from label to the next free index, then build int-indexed lists as usual; or keep a HashMap<Integer, List<Integer>> if the code must stay short." },
    { q: "What if the graph is dense, V = 2 000 with most pairs connected?", a: "E is near 2·10⁶, so lists cost as much as a matrix and the matrix gives O(1) edge tests: a boolean[2000][2000] is 4 MB. With V up to about 10⁴, a long[] bitset per row keeps it at 12.5 MB." },
    { q: "What if edges are added and removed between queries?", a: "Lists make removal O(degree). Use a HashSet per vertex for O(1) expected add and remove; if only additions happen and the question is connectivity, union-find (M19) answers each query in near-constant time without any search." },
    { q: "What if the graph has 10¹² possible states, such as all arrangements of a puzzle?", a: "Never build it. Generate each state's neighbours on demand, encode states compactly (a long or a short string), and keep only a visited set and the frontier, as BFS over states does in lesson 18.5." }
  ],
  contrast: {
    pattern: "union-find",
    text: `<p><b>Build a graph and search it, or use union-find?</b> Both answer "are these two connected?". A search on adjacency lists also gives you paths, distances, the order of discovery and the vertices of each piece, so it is the default when the graph is given in full. Union-find (M19) shines when edges arrive one at a time and connectivity is asked between arrivals, or when edges are processed in sorted order (Kruskal): it never stores the lists at all. Cue: "after each new link, are A and B connected?" means union-find; "how far", "which route" or "list the group" means lists and a search.</p>`
  }
};
