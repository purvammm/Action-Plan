// Lesson 18.2 · Depth-first search. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m18-l2/; the stack depths and times quoted in the text come from runs of
// labs/m18/GridDepth.java on the course machine (Intel Xeon Platinum 8488C, Linux).
const P = { 0: [70, 70], 1: [190, 70], 2: [130, 160], 3: [310, 70], 4: [430, 70], 5: [470, 170], 6: [580, 170] };
const STATE = { 0: "grey", 1: "grey", 2: "grey", 3: "white", 4: "white", 5: "white", 6: "white" };
const gnode = i => `<circle class="${STATE[i] === "grey" ? "c-hatch" : "c-box"}" cx="${P[i][0]}" cy="${P[i][1]}" r="18"/><text class="t t-b" x="${P[i][0]}" y="${P[i][1] + 5}" text-anchor="middle">${i}</text><text class="t-s" x="${P[i][0]}" y="${P[i][1] + 34}" text-anchor="middle">${STATE[i]}</text>`;
const gedge = (a, b, cls) => `<path class="${cls || "ln"}" d="M ${P[a][0]} ${P[a][1]} L ${P[b][0]} ${P[b][1]}"/>`;
const SNAKE = [[1, 8, 9, 16], [2, 7, 10, 15], [3, 6, 11, 14], [4, 5, 12, 13]];

export default {
  id: "m18-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m18-l1", "m14-l2", "m02-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Depth-first search follows one path as far as it can, then backs up to the most recent place that still has an untried branch, and tries that. It marks every vertex the moment it arrives, so it never walks in circles. Started again from every vertex that is still unmarked, it splits a graph into its connected pieces: islands on a map, rooms in a building, groups of stations joined by lines.</p>`,
  analogy: {
    text: `<p>A Rail Saathi inspector checking every track in a yard. At each junction she chalks a mark as soon as she arrives, then follows one unchecked track to its end. At a dead end, or at a junction that already has chalk, she walks back to the last junction that still has an unchecked track and takes it. When she is back at the gate with nothing left to try, she has seen exactly the tracks connected to the gate.</p>`,
    limit: `<p>The inspector remembers the way back by walking it; a recursive search remembers it in the call stack, which has a fixed size, so on a map of a million squares the program runs out of room long before an inspector would run out of energy.</p>`
  },
  how: `<p><b>The recursive search.</b> <code>dfs(u)</code> marks u, then calls itself on every neighbour of u that is not marked yet. Three colours describe the state of a vertex (first diagram): <i>white</i>, not reached; <i>grey</i>, entered but not finished, so its call is still on the stack; <i>black</i>, finished, every vertex reachable from it through white vertices has been explored. The grey vertices are always exactly the call stack, a path from the start to the current vertex. An edge to a white vertex is a <i>tree edge</i>, the way that vertex was discovered; in an undirected graph an edge to a grey vertex other than the parent closes a cycle (a <i>back edge</i>), which lesson 18.6 uses.</p>
<p><b>When to mark, and why it matters.</b> Mark a vertex <i>on entry</i>, before its neighbours are explored. Marking after the loop, or not at all, lets a cycle bring the search straight back: on the two vertices 1–2, <code>dfs(1)</code> calls <code>dfs(2)</code>, which calls <code>dfs(1)</code> again, until <code>StackOverflowError</code>. Clone Graph shows both versions of this bug: without a map of copies (P0133#w1), and with the copy registered only after its neighbours (P0133#w2). With an explicit stack there are two correct disciplines. <i>Mark when you push:</i> each vertex enters the stack once, so the stack holds at most V entries. <i>Mark when you pop, and skip a popped vertex that is already marked:</i> a vertex can be pushed once per edge into it, about twice as many pushes on a grid. The bug is the mixture: mark when popped but process duplicates anyway. <code>MarkCount.java</code> measures it on a 30 × 30 all-land grid: 900 pushes when marking at push, 1 741 with the skip, and without the skip 1 741 cells counted for an island of 900. (For BFS, late marking is much worse, as lesson 18.3 shows.)</p>
<p><b>Connected pieces and flood fill.</b> Loop over every vertex; each one still unmarked starts a new search, and everything that search marks belongs to the same piece. Give the piece a number (<code>comp[v] = id</code>) or count the vertices the search marks to get its size. On a grid this is a flood fill: scan the cells, and at every unmarked land cell count a new island (200) and fill it, returning its size if you need the largest (695). Mark by overwriting the cell ('1' becomes '0') only if the contract lets you change the input; otherwise keep a <code>boolean[][]</code>. Two details from the first problem's bug list: check the bounds before you read a neighbour (P0200#w3), and compare a <code>char</code> cell with <code>'1'</code>, not with the number 1 (P0200#w2).</p>
<p><b>Graphs of objects.</b> When the vertices are objects that point at each other, as in Clone Graph (133), there are no indices to put into a <code>boolean[]</code>. The visited set becomes a map from each original node to what you built for it, here its copy. The copy must go into the map <i>before</i> the search follows the node's neighbours, because a cycle leads back to it, and the neighbours of a copy must be copies too, never the original nodes (P0133#w3).</p>
<p><b>Recursion depth on large grids.</b> The depth of a recursive search is the longest chain of nested calls, and on a grid it can be the number of cells. With the neighbour order down, up, right, left, a fill of an open map goes down the first column, up the second, down the third, and never returns until every cell is filled (second diagram): <code>DeepFill.java</code> reaches 10⁶ nested calls on a 1000 × 1000 map, and 23 637 on the largest section of a random map with 60% track. The default thread stack is 1 MB here (<code>ThreadStackSize = 1024</code> KB), and in measured runs on the course machine it held between about 6 200 and 11 800 calls of this fill: 6 204 when a fresh JVM started with a small map, up to 11 788 once the JIT had compiled the method into smaller frames. So even a 100 × 100 all-land map (10 000 calls) can overflow. Two fixes, as in lesson 2.6: an <i>explicit stack</i> on the heap, an <code>int[]</code> of size rows × cols holding cells as <code>r * cols + c</code> and marking when pushed, which works on every judge; or a thread created with a larger stack, <code>new Thread(null, task, "solver", 1L &lt;&lt; 29)</code>, where the platform honours the request. Even with enough stack the recursion is slow the first time: with a 64 MB stack the 10⁶-deep fill took 2.0 to 2.8 s on the course machine, against 16 to 23 ms for the explicit stack (the lab measures this, and "Go deeper" explains it).</p>
<p><b>Order.</b> A stack version that marks when pushing visits the vertices in a different order from the recursive one, though both visit the same set. That does not matter for components, sizes or reachability. When the order matters, as for the finishing order behind topological sorting (M20), keep the recursion's structure: an explicit stack of (vertex, index of the next neighbour) frames that are popped only when a vertex is finished.</p>`,
  diagrams: [
    {
      id: "grey-stack", title: "In the middle of a DFS: the grey vertices are the call stack",
      alt: "An undirected graph with seven vertices and edges 0–1, 1–2, 2–0, 1–3, 3–4 and 5–6. DFS started at 0 and is now inside dfs(2): vertices 0, 1 and 2 are grey (hatched) and form the call stack dfs(0), dfs(1), dfs(2). Vertices 3 and 4 are still white, and so are 5 and 6, which no search from 0 will ever reach. The edge from 2 back to 0 is dashed and labelled back edge: 2 sees the grey vertex 0, which is not its parent, so 0, 1, 2 form a cycle.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
${gedge(0, 1)}${gedge(1, 2)}${gedge(2, 0, "ln-dash")}${gedge(1, 3)}${gedge(3, 4)}${gedge(5, 6)}
${[0, 1, 2, 3, 4, 5, 6].map(gnode).join("")}
<text class="t-s" x="16" y="128">back edge</text><text class="t-s" x="16" y="144">2 sees grey 0</text>
<rect class="c-box" x="300" y="128" width="130" height="104" rx="8"/>
<text class="t t-b" x="365" y="148" text-anchor="middle">call stack</text>
<text class="t t-m" x="365" y="170" text-anchor="middle">dfs(2)  top</text>
<text class="t t-m" x="365" y="192" text-anchor="middle">dfs(1)</text>
<text class="t t-m" x="365" y="214" text-anchor="middle">dfs(0)</text>
<text class="t-s" x="470" y="232">5 and 6: another piece,</text>
<text class="t-s" x="470" y="246">needs its own search</text>
</svg>`
    },
    {
      id: "snake-depth", title: "On an open map the recursion never returns until the end",
      alt: "A 4 by 4 open map. Each cell shows the depth of the call that fills it, with the neighbour order down, up, right, left starting at the top-left: the first column reads 1, 2, 3, 4 downwards, the second 5, 6, 7, 8 upwards, the third 9, 10, 11, 12 downwards and the fourth 13, 14, 15, 16 upwards. The last cell is filled 16 calls deep, so the depth equals the number of cells; on a 1000 by 1000 map it is one million.",
      svg: `<svg viewBox="0 0 560 250" xmlns="http://www.w3.org/2000/svg">
${SNAKE.map((row, r) => row.map((d, c) => `<rect class="${d === 16 ? "c-hl" : "c-box"}" x="${40 + c * 58}" y="${20 + r * 52}" width="54" height="48" rx="6"/><text class="t" x="${67 + c * 58}" y="${50 + r * 52}" text-anchor="middle">${d}</text>`).join("")).join("")}
<text class="t-s" x="300" y="50">number = depth of the call</text>
<text class="t-s" x="300" y="70">that fills the cell</text>
<text class="t-s" x="300" y="110">order: down, up, right, left</text>
<text class="t-s" x="300" y="150">depth = rows × cols = 16</text>
<text class="t-s" x="300" y="170">1000 × 1000: 10⁶ calls deep,</text>
<text class="t-s" x="300" y="190">the default stack held</text>
<text class="t-s" x="300" y="210">only about 6 000 to 12 000</text>
</svg>`
    }
  ],
  example: {
    title: "Track sections of a yard and pieces of a network, then how deep the recursion goes",
    tabs: [
      { label: "YardSections.java", file: "practice/examples/m18-l2/YardSections.java",
        output: "recursive:  sections [5, 6, 3, 2, 1]\niterative:  sections [5, 6, 3, 2, 1]\n  aaa..bb.\n  ..a...b.\n  ..a.bbb.\n  c......d\n  cc..e..d\nstations: 4 pieces, comp = [0, 0, 0, 1, 1, 2, 2, 3]\nvisit order: [Mumbai, Thane, Kalyan, Pune, Lonavala, Nagpur, Wardha, Madgaon]\nKalyan and Thane in one piece? true; Pune and Nagpur? false\n" },
      { label: "DeepFill.java", file: "practice/examples/m18-l2/DeepFill.java",
        output: "deepest recursion on all-track maps (thread with a 1 GB stack):\n  10 x 10: 100 nested calls\n  100 x 100: 10000 nested calls\n  1000 x 1000: 1000000 nested calls\nrandom 1000 x 1000 map, 60% track: biggest section 429335 squares, recursion 23637 deep\nmain thread, 1000 x 1000: StackOverflowError\nexplicit int[] stack, 1000 x 1000: 1000000 squares, at most 499501 waiting\n" }
    ],
    note: `<p>Run them with <code>java --source 21 YardSections.java</code> and <code>java --source 21 DeepFill.java</code>. In the yard, the scan meets the five sections in reading order and labels them a to e; the recursive and the iterative fill find the same sizes, because both mark a square before its neighbours are explored. In the network, the outer loop starts a new search at Mumbai, Pune, Nagpur and Madgaon, so the four pieces get the numbers 0 to 3, and "are these two connected?" becomes one comparison of <code>comp</code> values. <code>DeepFill.java</code> runs the deep fills on a thread that asks for a 1 GB stack, because the depth is what it measures; on the main thread the same 1000 × 1000 fill overflows. The explicit stack never holds more than 499 501 squares, a 4 MB <code>int[]</code> on the heap. The second program takes a few seconds, most of it the first deep recursion.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A recursive DFS (mark on entry, then neighbours in list order) runs from 0 on the undirected edges <code>[[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]</code>, each stored at both ends in that order. In what order are the vertices visited?</p>`,
      answer: "0 1 3 2 4", accept: ["0 1 3 2 4", "0, 1, 3, 2, 4", "[0, 1, 3, 2, 4]", "01324"],
      explain: `<p>The lists are 0: [1, 2], 1: [0, 3], 2: [0, 3], 3: [1, 2, 4], 4: [3]. From 0 the search goes to 1, from 1 to 3 (0 is marked), from 3 to 2 (1 is marked); 2's neighbours are both marked, so the search backs up to 3 and takes 4. A BFS would give 0, 1, 2, 3, 4: DFS goes deep before wide. <code>DfsOrderPredict.java</code> prints <code>DFS order [0, 1, 3, 2, 4]</code>.</p>` },
    { type: "choose", q: `<p>Where must a recursive DFS mark the vertex u?</p>`,
      options: [
        { t: "On entry, before the loop over u's neighbours", ok: true, why: "Then any path that leads back to u while its neighbours are being explored finds it marked, so every vertex is entered once." },
        { t: "After the loop, once all of u's neighbours are done", ok: false, why: "While the loop runs, u is unmarked, so a cycle through u calls dfs(u) again and again until StackOverflowError, the bug of P0133#w2." },
        { t: "Nowhere: in an undirected graph it is enough not to go straight back to the parent", ok: false, why: "That stops only the 2-step return. A triangle 0–1–2 still sends the search round 0, 1, 2, 0, 1, … for ever." },
        { t: "Only on vertices with two or more neighbours", ok: false, why: "Any vertex on a cycle can be reached twice, whatever its degree; skipping marks is how searches loop." }
      ] },
    { type: "fixbug", q: `<p>This iterative flood fill marks a cell only when it is popped. On the 2 × 2 island <code>{"11", "11"}</code> it reports an area of 5. Rewrite the neighbour check so that a cell is marked when it is pushed (and assume the start cell is marked before it is pushed).</p>`,
      code: "while (top > 0) {\n    int cell = stack[--top], r = cell / m, c = cell % m;\n    g[r][c] = '0';\n    area++;\n    for (int[] d : DIRS) {\n        int nr = r + d[0], nc = c + d[1];\n        if (nr >= 0 && nr < n && nc >= 0 && nc < m && g[nr][nc] == '1') stack[top++] = nr * m + nc;\n    }\n}",
      answer: "if (nr >= 0 && nr < n && nc >= 0 && nc < m && g[nr][nc] == '1') { g[nr][nc] = '0'; stack[top++] = nr * m + nc; }",
      accept: ["if (nr >= 0 && nr < n && nc >= 0 && nc < m && g[nr][nc] == '1') { g[nr][nc] = '0'; stack[top++] = nr * m + nc; }", "{ g[nr][nc] = '0'; stack[top++] = nr * m + nc; }", "g[nr][nc] = '0'; stack[top++] = nr * m + nc;", "mark when pushed"],
      explain: `<p>Cell (1, 0) is pushed by (0, 0) and, while it waits unmarked, pushed again by (1, 1), so it is popped and counted twice. Marking at the moment of the push makes the second push impossible, and the line <code>g[r][c] = '0'</code> after the pop goes. <code>AreaBug.java</code> prints <code>buggy: 5, fixed: 4</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m18-l2/DfsOrderPredict.java", run: true, output: "DFS order [0, 1, 3, 2, 4]\n" },
    { file: "practice/examples/m18-l2/AreaBug.java", run: true, output: "buggy: 5, fixed: 4\n" },
    { file: "practice/examples/m18-l2/MarkCount.java", run: true, output: "4 x 4 (16 cells): at push 16 pushes; at pop with skip 25 pushes; at pop, no skip 25 cells counted\n30 x 30 (900 cells): at push 900 pushes; at pop with skip 1741 pushes; at pop, no skip 1741 cells counted\n300 x 300 (90000 cells): at push 90000 pushes; at pop with skip 179401 pushes; at pop, no skip 179401 cells counted\n" }
  ],
  mistakes: [
    { mistake: `<p>Marking a vertex after exploring its neighbours, or registering a copy after its neighbours are copied.</p>`,
      fix: `<p>Any cycle then returns to an unmarked vertex and the recursion never ends: <code>StackOverflowError</code> even on the two-node graph <code>[[2], [1]]</code> (P0133#w1, P0133#w2). Mark, or put the copy in the map, as the first action of the call.</p>` },
    { mistake: `<p>A recursive flood fill on a map that can have 10⁵ or 10⁶ cells.</p>`,
      fix: `<p>The depth can equal the number of cells, and the default stack held only about 6 000 to 12 000 calls of the fill. With the course runner's 64 MB stack the recursion survives but took over 2 s on CSES Counting Rooms' open map (CSES1192#w1). Use an <code>int[]</code> stack of cells <code>r * cols + c</code>, marking when pushed.</p>` },
    { mistake: `<p>Marking cells when they are popped without skipping the copies.</p>`,
      fix: `<p>A cell waiting unmarked on the stack is pushed again by its other neighbours and then counted twice: 1 741 cells for a 30 × 30 island. Mark at the push, or skip a popped cell that is already marked.</p>` },
    { mistake: `<p>Reading <code>grid[nr][nc]</code> before checking that (nr, nc) is inside the grid.</p>`,
      fix: `<p><code>&amp;&amp;</code> evaluates left to right, so the bounds must come first; otherwise the first land cell on the border throws <code>ArrayIndexOutOfBoundsException</code> (P0200#w3). Write the four bounds checks, then the cell test.</p>` },
    { mistake: `<p>Running one search from vertex 0 and treating its result as the whole graph.</p>`,
      fix: `<p>A search reaches only its own piece. Counting islands, labelling components or checking every vertex needs the outer loop that starts a new search at every unmarked vertex; the dfs visualiser below leaves vertices 5 and 6 white for exactly this reason.</p>` }
  ],
  production: `<p>Depth-first traversal runs underneath many tools. Java's own <code>Files.walk</code> and <code>Files.walkFileTree</code> traverse a directory tree depth-first, as their Javadoc states, and when asked to follow symbolic links they keep track of the directories on the way so that a link back to an ancestor, a cycle, is reported as a <code>FileSystemLoopException</code> instead of looping: that is the grey-vertex check of this lesson. Garbage collectors mark every object reachable from the roots, which is a graph search over the heap; HotSpot's collectors do it with explicit mark stacks (the <code>-XX:MarkStackSize</code> option sizes one) rather than recursion, for the reason this lesson measures. The "fill" or "paint bucket" tool of image editors is a flood fill, and image-processing libraries label connected regions of a picture, for example OpenCV's <code>connectedComponents</code>, which is the yard example on pixels. Build tools walk dependency graphs depth-first to order and to detect cycles. In Rail Saathi, "which stations can still be reached after this line closes?" is one search, and labelling the pieces of the network is the outer loop.</p>`,
  deeper: `<p><b>Why the first deep recursion was slow.</b> In a fresh JVM the JIT compiles <code>fill</code> while the recursion is still going down, using a profile in which no call has ever returned. The compiled code therefore treats the code after the recursive call as never taken. When a million frames finally unwind, each compiled frame meets that branch, takes an "uncommon trap" and is deoptimised, one frame at a time. The deoptimisation logs of two cold runs (<code>-Xlog:deoptimization=debug</code>) recorded about 43 000 and 63 000 such events, every one at the same branch of <code>fill</code>; after a warm-up on small maps, the same 10⁶-deep fill took about 21 ms. The explicit stack has no such cliff, which is one more reason to prefer it.</p>
<p><b>Edge classification.</b> In a directed graph DFS sorts edges into four kinds: tree edges (to a white vertex), back edges (to a grey ancestor: a cycle), forward edges (to a black descendant) and cross edges (to a black vertex in another branch). In an undirected graph only tree and back edges occur. Recording a discovery time on entry and a finishing time on exit gives the parenthesis property: u is an ancestor of v exactly when u's interval contains v's. Topological sorting, strongly connected components and bridges (M20, M25) are all built on these times.</p>
<p><b>An iterative DFS that behaves like the recursion.</b> Keep a stack of frames (vertex, index of the next neighbour to try). Peek at the top frame: if its vertex has another neighbour, advance the index and, if that neighbour is white, colour it grey and push its frame; otherwise colour the vertex black and pop. This gives the same discovery and finishing order as the recursive version, with the depth limited only by the heap.</p>
<p><b>Mark in place or in a separate array?</b> Overwriting the input ('1' to '0') saves memory and is fast, but it destroys data the caller may need, and it is a contract question in an interview. A <code>boolean[rows][cols]</code> costs one byte per cell (90 KB for 300 × 300); a <code>BitSet</code> one bit. If you change the input, say so.</p>
<p><b>Diagonals.</b> Some grid problems join cells that touch at a corner (eight neighbours). Number of Islands does not (P0200#w4 adds the diagonals and merges two separate islands), while Shortest Path in Binary Matrix (1091) does. Ask which.</p>`,
  interview: {
    answer: `<p>"I'd treat the grid as a graph: each land cell is a vertex, joined to the land cells that share a side. Counting islands is counting connected components. I scan the cells; at each land cell that isn't marked yet I add one to the count and flood the whole island from it, marking every land cell I reach, so the scan never counts that island again. The invariant I keep is that a cell is marked the moment it enters the search, before its neighbours are explored, so each cell enters exactly once. I'd write the flood with an explicit stack of cell ids, r times cols plus c, rather than recursion, because on an all-land 300 by 300 grid the recursion can go 90 000 calls deep, and the default Java stack held only about ten thousand calls of a fill like this when I measured it. I check the bounds before reading a neighbour and compare against the character '1'. Every cell is pushed at most once and looks at four neighbours, so it's O(rows times cols) time, and the stack and the marks are O(rows times cols) space, or I mark in place if I'm allowed to change the grid."</p>`,
    followups: [
      { q: "How would you return the size of the largest island instead?", a: "The same scan, but the fill returns how many cells it marked, and I keep the maximum. With the explicit stack I count one per pop; recursively, the call returns 1 plus the sizes returned by its neighbours." },
      { q: "When is recursion acceptable?", a: "When the depth is bounded well below the stack's capacity: a tree of height 30, a grid of a few hundred cells, or a graph whose longest path is short. If the input can contain a path or a snake of 10⁴ or more cells, I use an explicit stack." }
    ]
  },
  recall: {
    line: "DFS: mark on entry (or when pushed), go deep, back up; grey vertices are the call stack; an outer loop over unmarked vertices gives the components; on big grids use an int[] stack, not recursion.",
    cards: [
      { front: "Which cue points to DFS or flood fill?", back: "Count, label or measure connected groups (islands, rooms, provinces, sections), or check whether one thing can reach another, when the length of the route does not matter." },
      { front: "Invariant of DFS with white, grey and black?", back: "Grey vertices are exactly the call stack, a path from the start to the current vertex; a vertex is marked before its neighbours are explored, so it is entered once; black means everything reachable from it through white vertices is done." },
      { front: "Time and space of DFS, and its worst-case depth?", back: "O(V + E) time with adjacency lists (O(rows·cols) on a grid); O(V) for the marks and the stack. The recursion can be V deep: 10⁶ on a 1000 × 1000 open map." },
      { front: "Java pitfall of a recursive flood fill on a big grid?", back: "StackOverflowError: the default 1 MB stack held only about 6 000 to 12 000 fill calls in measured runs. Use an int[] stack of cells r * cols + c, marking when pushed, or a Thread with a larger stack where allowed." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Depth First Search", url: "https://cp-algorithms.com/graph/depth-first-search.html" },
    { title: "Java SE 21 API: Thread(ThreadGroup, Runnable, String, long), the stack-size constructor", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.html#%3Cinit%3E(java.lang.ThreadGroup,java.lang.Runnable,java.lang.String,long)" },
    { title: "USACO Guide: Flood Fill", url: "https://usaco.guide/silver/flood-fill" }
  ],
  quick: [
    { type: "single", q: "A graph has 7 vertices in three separate pieces. How many times does the outer loop of a component count start a new search?",
      options: [
        { t: "3: once for the first unmarked vertex of each piece", ok: true, why: "Each search marks its whole piece, so later vertices of that piece are skipped by the loop." },
        { t: "7: once for every vertex", ok: false, why: "Only unmarked vertices start a search; after the first search in a piece, its other vertices are already marked." },
        { t: "1: a single DFS from vertex 0 reaches everything", ok: false, why: "A search reaches only the piece it starts in." }
      ] },
    { type: "short", q: "A recursive flood fill with the order down, up, right, left starts at the top-left corner of an open 300 × 300 map. How many calls deep does it go?",
      answers: ["90000", "90 000", "90,000", "9 x 10^4", "300*300"], why: "It snakes down and up the columns without returning until every cell is filled, so the depth is the number of cells, 300 × 300 = 90 000, far beyond what the default stack held in the measured runs." },
    { type: "multi", q: "Which iterative versions of a flood fill are correct?",
      options: [
        { t: "Mark a cell when it is pushed, and push only unmarked cells", ok: true, why: "Each cell enters the stack once; the stack holds at most rows × cols cells." },
        { t: "Push unmarked cells, mark a cell when it is popped, and skip it if it was already marked", ok: true, why: "Duplicates can be pushed, but the skip stops them being processed twice; about twice as many pushes." },
        { t: "Push unmarked cells, mark when popped, never skip", ok: false, why: "A duplicate pushed while its cell waited is processed and counted again: 5 for a 2 × 2 island in AreaBug.java." },
        { t: "Mark nothing, but never push the cell you just came from", ok: false, why: "That only prevents stepping straight back; any 2 × 2 block of land is a cycle, so the fill never ends." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"How many islands, rooms, provinces, groups\": count or label connected pieces",
      "\"Can X reach Y?\" or \"which cells are connected to this one?\" when the length of the route does not matter",
      "Copy, or walk, a structure of objects that point at each other (Clone Graph): the visited set is a map",
      "The size or shape of each region is needed (largest island, region labels)"
    ],
    not: [
      "Not when the question asks for the fewest steps: DFS finds a path, not the shortest one; use BFS (lesson 18.3)",
      "Not when a cell may be used again on a different path, as in Word Search: that is backtracking with un-marking (M17)",
      "Not when links arrive one by one and connectivity is asked in between: union-find (M19)"
    ]
  },
  idea: "Go as deep as you can along unvisited neighbours, back up when stuck, and mark every vertex as you enter it, so each vertex is explored exactly once.",
  invariant: "// grey (marked, unfinished) vertices form the current path; a vertex is marked before its neighbours are explored",
  correctness: `<p><b>Every vertex reachable from the start is visited, and nothing else</b> (induction on path length). <i>Only reachable vertices:</i> a vertex is visited only as a neighbour of a vertex already visited, so by induction on the order of visits each visited vertex has a path from the start. <i>All reachable vertices:</i> suppose some reachable vertex is never visited; take a path from the start to it and the first vertex x on that path that is never visited. Its predecessor p on the path is visited, and <code>dfs(p)</code> (or the pop of p) reads p's whole neighbour list, which contains x. At that moment x is either already marked or is visited then, a contradiction either way.</p>
<p><b>Each vertex is entered once.</b> A vertex is marked as the first action of its call (or at the moment it is pushed), and a call (or a push) happens only for unmarked vertices, so a second entry is impossible; this is the property that late marking breaks.</p>
<p><b>Components.</b> The outer loop starts a search only at an unmarked vertex s. That search marks exactly the vertices reachable from s, which is s's whole piece in an undirected graph, and no vertex of another piece. So each search corresponds to exactly one piece, and the number of searches is the number of pieces.</p>
<p><b>Colours.</b> A vertex turns grey on entry and black on exit, and calls nest, so at any moment the grey vertices are the frames on the call stack, ordered from the start to the current vertex: the invariant the visualiser checks at every step.</p>`,
  cost: `<p><b>Time:</b> each vertex is marked and entered once, O(V); when a vertex is entered its adjacency list is read once, so all lists together cost O(E) in a directed graph and O(2E) in an undirected one: O(V + E). The outer loop for components adds O(V) checks. On a grid each cell has at most four neighbours, so a flood fill is O(rows · cols), with four bounds checks per cell. <b>Space:</b> the marks are O(V) (a <code>boolean[]</code>, or 0 extra if you mark in place). The recursion uses one frame per nested call, up to V frames: on the course machine each frame of the grid fill took roughly 90 to 170 bytes of the 1 MB default stack (1 MB / 6 204 ≈ 169 bytes in a fresh JVM, about 89 after compilation). An explicit <code>int[]</code> stack uses 4 bytes per waiting cell on the heap: at most 499 501 entries, 2 MB of a 4 MB array, for a 1000 × 1000 open map. <code>ArrayDeque.push</code> and <code>pop</code> are amortised O(1) but box each <code>Integer</code>; an <code>int[]</code> stack avoids that.</p>`,
  template: {
    file: "practice/templates/m18-l2.java",
    varies: `<p>What varies: <b>what you record</b> per piece (a count, a size, a label <code>comp[v]</code>, the cells themselves); the <b>neighbour rule</b> (adjacency lists, four or eight grid directions, links between objects); <b>where marks live</b> (a <code>boolean[]</code>, the input itself, a <code>Map</code> from original to copy for objects); and <b>recursive or iterative</b>, decided by the maximum depth the input allows. Marking on entry, or at the push, does not vary.</p>`
  },
  trace: {
    widget: "graph", engine: "dfs",
    input: { n: 7, edges: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [5, 6]], directed: false, source: 0 },
    intro: `<p>A small network in two pieces: the triangle 0–1–2 with the branch 1–3–4, and the separate pair 5–6. DFS starts at 0. Before each step predict which vertex turns grey next, what happens when the running call looks at a neighbour that is already grey or black, and which vertex finishes (turns black) next. Watch the call stack in the panel: it is always exactly the grey vertices. Two things to notice: the edge from 2 back to 0 is a back edge, so the graph has a cycle; and 5 and 6 are still white at the end, which is why counting pieces needs an outer loop.</p>`,
    second: { input: { n: 6, edges: [[0, 2], [0, 1], [2, 3], [1, 3], [3, 4], [4, 5]], directed: false, source: 0 }, columns: ["u", "stack", "order"],
      intro: `<p>Now trace a recursive DFS from 0 on this graph by hand, with each edge stored at both ends in the order listed. Write a row whenever the running call u, the call stack (bottom first) or the visit order changes: when a vertex is entered and when the search backs up into an earlier call. Note where the edge 1–0 closes a cycle, even though no row records it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks: a flood fill with an explicit stack",
    code: "int[] stack = new int[rows * cols];\nint top = 0, size = 0;\ngrid[r][c] = '0';\nstack[top++] = r * cols + c;\nwhile (top > 0) {\n    int cell = [[1]];\n    int cr = cell / cols, cc = [[2]];\n    size++;\n    for (int[] d : DIRS) {\n        int nr = cr + d[0], nc = cc + d[1];\n        if ([[3]] && grid[nr][nc] == '1') {\n            [[4]];\n            stack[top++] = nr * cols + nc;\n        }\n    }\n}",
    blanks: [
      { answer: "stack[--top]", options: ["stack[--top]", "stack[top--]", "stack[top]"], why: "top is the number of cells on the stack, so the last one is at top − 1: decrement first, then read. stack[top--] reads one past the last cell, and stack[top] never removes anything." },
      { answer: "cell % cols", options: ["cell % cols", "cell % rows", "cell / rows"], why: "An id r * cols + c gives the row as id / cols and the column as id % cols; dividing by rows is the classic mix-up on non-square grids." },
      { answer: "nr >= 0 && nr < rows && nc >= 0 && nc < cols", options: ["nr >= 0 && nr < rows && nc >= 0 && nc < cols", "nr >= 0 && nr <= rows && nc >= 0 && nc <= cols", "grid[nr][nc] != '#'"], why: "The bounds must be checked, with <, before the cell is read; <= lets row rows through, and reading first throws on the border (P0200#w3)." },
      { answer: "grid[nr][nc] = '0'", options: ["grid[nr][nc] = '0'", "grid[cr][cc] = '0'", "size++"], why: "Mark the neighbour as it is pushed, so it can never be pushed twice. Marking the current cell again does nothing, and counting here counts cells that are not yet popped." }
    ]
  },
  ladder: {
    warmup: ["P0733"],
    core: ["P0200", "P0695", "P0133", "CSES1192"],
    stretch: ["P0934"],
    disguised: ["P0399"],
    deeper: [
      { title: "CSES 1666 Building Roads (count the pieces, then join them)", url: "https://cses.fi/problemset/task/1666" },
      { title: "CSES 1669 Round Trip (DFS that reports a cycle)", url: "https://cses.fi/problemset/task/1669" }
    ]
  },
  bugs: [{ ref: "P0133#w1" }, { ref: "P0133#w2" }, { ref: "CSES1192#w1" }, { ref: "P0200#w3" }],
  whatIf: [
    { q: "What if cells that touch at a corner also count as connected?", a: "Use eight direction offsets instead of four. Nothing else changes, and the cost is still O(rows · cols) with eight checks per cell; but read the contract, because Number of Islands uses four (P0200#w4)." },
    { q: "What if you must not change the input grid?", a: "Keep a separate boolean[rows][cols] (or a BitSet of rows · cols bits) for the marks, or restore the grid afterwards. Mention it before coding: it is part of the contract." },
    { q: "What if land is added one cell at a time and you must report the number of islands after each addition?", a: "Re-running the flood fill after every addition is O(rows · cols) each time. Union-find (M19) merges the new cell with its land neighbours in near-constant time per addition (Number of Islands II)." },
    { q: "What if the grid is 10⁴ × 10⁴ and does not fit in memory?", a: "Process it row by row: label each row's runs of land and merge them with the runs of the previous row using union-find, keeping only two rows in memory. That is the two-pass labelling used on large images." }
  ],
  contrast: {
    pattern: "backtracking",
    text: `<p><b>Flood fill or backtracking?</b> Both are recursive searches over cells. A flood fill marks a cell <i>permanently</i>: once visited it is never visited again, so the whole search is O(rows · cols). Backtracking (M17) marks a cell only while it is on the current path and un-marks it on the way back, because a different path may use it again; that explores paths, not cells, and can be exponential. Number of Islands is a flood fill; Word Search (79), where one cell may belong to one attempted word path but not another, is backtracking. Cue: "regions, connected, reachable" means permanent marks; "a path or arrangement that may not reuse a cell" means un-marking.</p>`
  }
};
