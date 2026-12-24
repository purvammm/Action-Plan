// Lesson 18.4 · Grids and reverse thinking. Outputs were recorded with Java 21.0.13 from the files
// in practice/examples/m18-l4/.
const YARD = ["..#.......", ".###.####.", ".#..#.#..#", ".###..#..#", "......####", "##.#......", "...#.##..."];
const LAB = { "2,2": "a", "2,3": "a", "2,7": "b", "2,8": "b", "3,7": "b", "3,8": "b" };
const ycell = (r, c) => {
  const x = 20 + c * 40, y = 30 + r * 32, ch = YARD[r][c], lab = LAB[r + "," + c];
  const border = r === 0 || r === 6 || c === 0 || c === 9;
  const cls = ch === "#" ? "c-mute" : lab ? "c-alt" : border ? "c-hl" : "c-box";
  return `<rect class="${cls}" x="${x}" y="${y}" width="38" height="30" rx="4"/><text class="t" x="${x + 19}" y="${y + 20}" text-anchor="middle">${ch === "#" ? "#" : lab || (border ? "S" : "·")}</text>`;
};

export default {
  id: "m18-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m18-l3", "m18-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some grid questions ask, for every cell, whether it can reach the edge of the map, an exit or the sea. Asking each cell separately repeats almost the same search thousands of times. Turn the question round: start at the edge (or the exits, or the sea) and search inwards once. Everything you reach can get out; everything you cannot reach is shut in. When moves only work in one direction, the search inwards must also run the rule backwards.</p>`,
  analogy: {
    text: `<p>Checking which platforms of a Rail Saathi station connect to the street. You could walk from every platform until you find an exit. Or you could stand at all the exits together and walk inwards along every corridor: each platform you reach has a way out, and any platform you never reach is sealed off. One walk replaces one walk per platform.</p>`,
    limit: `<p>Corridors work in both directions, so walking in from the exits follows the same corridors a passenger walks out along; on escalators that only go up, you would have to walk the escalators "backwards", and that is exactly the reversed rule this lesson is about.</p>`
  },
  how: `<p><b>Reverse the question.</b> "Which cells can reach the target set T?" Asked forwards, that is one search per cell: O((R·C)²) on an R × C grid. Asked backwards, it is one multi-source search (lesson 18.3) that starts from every cell of T at once and walks the moves in reverse; each cell is handled once, O(R·C). The target set is often the border of the grid, so the method is called <i>boundary-first</i>: seed the queue with every open cell on all four sides, search, and the cells left unmarked are exactly the enclosed ones (first diagram).</p>
<p><b>Symmetric moves.</b> When a move from a to b is allowed exactly when the move from b to a is (open ground, land cells), the reverse search uses the same rule as the forward one. Surrounded Regions (130) seeds the search with the border 'O' cells, marks every 'O' it reaches as safe, and then flips the unmarked ones; flipping during the search, or before the safe cells are marked, captures cells that should survive, so use a separate mark (or a temporary character) and change the grid only at the end. Number of Enclaves (1020) counts the land cells the border search never reaches. Seed from <i>all four</i> sides: seeding the top and bottom rows only treats a pocket that opens onto the left edge as enclosed (the fix-the-bug task).</p>
<p><b>One-way moves.</b> When moves have a direction (water flows only to cells that are not higher, a track is one-way, a key opens one door), "a can reach T" means a forward path from a into T, and a search from T must step from a cell b to a neighbour a whenever the <i>forward</i> rule allows a → b. Reversing where you start without reversing the rule answers a different question: which cells T can reach. <code>OneWayDepot.java</code> shows both on a yard of one-way tracks: the reversed search from the depot finds the six sidings that can send a rake there in 6 polls, matching eight separate searches that needed 30, while the forward search from the depot reports only the three sidings that the depot itself can reach. On a height map the reversed rule turns "flows downhill" into "climbs uphill", and whether equal heights let water through decides whether the comparison is strict: both are classic bugs of this lesson's first problem (P0417#w2 and #w3).</p>
<p><b>Several targets.</b> When a cell must reach two target sets (two oceans, two exits), run one reversed search per target and combine the marks, an intersection for "both" and a union for "either". Two searches of O(R·C) each replace R·C searches.</p>
<p><b>Counting and labelling regions.</b> Labelling gives every region a number: scan the cells, and at each unlabelled land cell start a flood fill that writes the next label into an <code>int[]</code> and counts its cells (second tab of the template). Labels answer many follow-up questions in O(1): "are these two cells in the same region?" compares labels; "how large is this cell's region?" reads <code>sizes[label]</code>; "what if this water cell became land?" adds 1 to the sizes of the <i>distinct</i> labels around it (Making A Large Island, 827, where counting one island twice through two of its sides is the trap). Perimeters count the land sides that face water or the border.</p>
<p><b>Grid conventions.</b> Keep the four offsets in one array, check the bounds before reading a cell, store cells as <code>r * cols + c</code> in <code>int</code> arrays, and say aloud whether you change the input grid. The grid visualiser below runs exactly this boundary-first search: the S cells are the open border cells, and the question at the end, how many open cells were never reached, is the number of enclosed cells.</p>`,
  diagrams: [
    {
      id: "boundary-first", title: "Boundary-first: search inwards from every open border square",
      alt: "The 7 by 10 yard of the worked example. Fences are marked #. Every open square on the four borders is a source, marked S. The search from all sources reaches every open square connected to the border, including the pocket in the middle that opens to the bottom through a gap. Two groups of open squares are never reached: region a, two squares in row 2, and region b, four squares in rows 2 and 3 on the right. Those six squares are enclosed.",
      svg: `<svg viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="20">S: open border square (a source); dot: reached; a, b: never reached, so enclosed</text>
${[0, 1, 2, 3, 4, 5, 6].map(r => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(c => ycell(r, c)).join("")).join("")}
<text class="t-s" x="440" y="80">one search from all</text>
<text class="t-s" x="440" y="98">S squares at once</text>
<text class="t-s" x="440" y="140">a: 2 squares</text>
<text class="t-s" x="440" y="158">b: 4 squares</text>
<text class="t-s" x="440" y="200">cost O(rows × cols),</text>
<text class="t-s" x="440" y="218">not one search</text>
<text class="t-s" x="440" y="236">per square</text>
</svg>`
    },
    {
      id: "reverse-rule", title: "Reversing the search reverses the rule",
      alt: "Two rows of three cells with heights 1, 2, 3. Top row, forward: water on the cell of height 3 flows to 2 and then to 1 and out to the sea on the left: arrows point left, from higher to lower or equal. Bottom row, reversed: the search starts at the sea on the left and steps from 1 to 2 to 3, arrows pointing right, moving only to neighbours at least as high. The forward rule 'to a cell not higher' becomes 'to a cell not lower' in the reverse search.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
<rect class="c-hl" x="20" y="40" width="70" height="44" rx="6"/><text class="t" x="55" y="67" text-anchor="middle">sea</text>
${[1, 2, 3].map((h, i) => `<rect class="c-box" x="${120 + i * 110}" y="40" width="80" height="44" rx="6"/><text class="t" x="${160 + i * 110}" y="67" text-anchor="middle">h = ${h}</text>`).join("")}
<path class="ar" d="M 120 62 L 94 62"/><path class="ar" d="M 230 62 L 204 62"/><path class="ar" d="M 340 62 L 314 62"/>
<text class="t-s" x="440" y="58">forward: water flows</text><text class="t-s" x="440" y="76">to a cell not higher</text>
<rect class="c-hl" x="20" y="130" width="70" height="44" rx="6"/><text class="t" x="55" y="157" text-anchor="middle">sea</text>
${[1, 2, 3].map((h, i) => `<rect class="c-box" x="${120 + i * 110}" y="130" width="80" height="44" rx="6"/><text class="t" x="${160 + i * 110}" y="157" text-anchor="middle">h = ${h}</text>`).join("")}
<path class="ar" d="M 92 152 L 118 152"/><path class="ar" d="M 202 152 L 228 152"/><path class="ar" d="M 312 152 L 338 152"/>
<text class="t-s" x="440" y="148">reverse search: step</text><text class="t-s" x="440" y="166">to a cell not lower</text>
<text class="t-s" x="20" y="208">Same cells, same edges, opposite direction: the comparison flips.</text>
</svg>`
    }
  ],
  example: {
    title: "Enclosed yards, and sidings that can reach the depot",
    tabs: [
      { label: "EnclosedYards.java", file: "practice/examples/m18-l4/EnclosedYards.java",
        output: "22 open border squares seed the search; it reaches 37 squares\n  ..#.......\n  .###.####.\n  .#aa#.#bb#\n  .###..#bb#\n  ......####\n  ##.#......\n  ...#.##...\nenclosed regions [2, 4], 6 squares in all\n" },
      { label: "OneWayDepot.java", file: "practice/examples/m18-l4/OneWayDepot.java",
        output: "one search per siding:  can reach the depot [0, 1, 2, 3, 4, 7], 30 polls\none reversed search:    can reach the depot [0, 1, 2, 3, 4, 7], 6 polls\nforward from the depot: depot can reach     [0, 1, 7] (a different question)\nsame answer: true\n" }
    ],
    note: `<p>Run them with <code>java --source 21 EnclosedYards.java</code> and <code>java --source 21 OneWayDepot.java</code>. The yard has 43 open squares: the 22 on the border start the search, which reaches 37, and the 6 it misses form two enclosed regions, labelled a and b by a flood fill over the unreached squares. The pocket in the middle of row 2 is not enclosed: it reaches the border through the gap at row 4. In the depot example the tracks are one-way, so the program stores each track twice, once in <code>out</code> as given and once in <code>back</code> reversed. One search over <code>back</code> from the depot finds every siding that can reach it, sidings 5 and 6 excepted (they only reach each other); the same search over <code>out</code> answers the opposite question.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A boundary-first search seeds every open border square (.) of this map, # being walls, and walks in four directions. How many open squares does it never reach?</p><pre><code class="language-text">##.###
#..#.#
#.##.#
#.#..#
######</code></pre>`,
      answer: "4", accept: ["4", "four"],
      explain: `<p>The only open border square is (0, 2). From it the search reaches (1, 2), (1, 1), (2, 1) and (3, 1). The group (1, 4), (2, 4), (3, 4), (3, 3) touches no open border square and no reached square, so its 4 squares are enclosed. <code>EnclosedPredict.java</code> prints <code>enclosed: 4</code>.</p>` },
    { type: "choose", q: `<p>Every Rail Saathi station has one-way links to some other stations, and you must list the stations from which a passenger can travel to Pune. V = 10⁵, E = 3·10⁵. What do you do?</p>`,
      options: [
        { t: "Reverse every link and run one BFS from Pune", ok: true, why: "A station can reach Pune exactly when Pune reaches it in the reversed graph, so one O(V + E) search answers for all stations." },
        { t: "Run one BFS from Pune over the links as given", ok: false, why: "That lists the stations Pune can reach, a different set when links are one-way, as OneWayDepot.java shows." },
        { t: "Run a BFS from every station and check whether it reaches Pune", ok: false, why: "Correct but O(V·(V + E)), about 4·10¹⁰ steps." },
        { t: "Treat the links as two-way and run one BFS from Pune", ok: false, why: "It reports stations that can only be reached from Pune, not stations that can reach it." }
      ] },
    { type: "fixbug", q: `<p>This seeding loop for a boundary-first search reports 5 enclosed squares on the map below, but only 2 are enclosed: the pocket at the left opens onto the left edge. Fix the condition.</p><pre><code class="language-text">######
..##.#
#.##.#
######</code></pre>`,
      code: "for (int r = 0; r < rows; r++)\n    for (int c = 0; c < cols; c++)\n        if ((r == 0 || r == rows - 1) && map[r].charAt(c) == '.') {\n            seen[r * cols + c] = true;\n            queue[tail++] = r * cols + c;\n        }",
      answer: "if ((r == 0 || r == rows - 1 || c == 0 || c == cols - 1) && map[r].charAt(c) == '.') {",
      accept: ["if ((r == 0 || r == rows - 1 || c == 0 || c == cols - 1) && map[r].charAt(c) == '.') {", "r == 0 || r == rows - 1 || c == 0 || c == cols - 1", "(r == 0 || r == rows - 1 || c == 0 || c == cols - 1)"],
      explain: `<p>The border has four sides. Here the top and bottom rows are all wall, so nothing is seeded and every open square counts as enclosed. With the left and right columns included, (1, 0) seeds the left pocket and only (1, 4) and (2, 4) remain enclosed. <code>BorderBug.java</code> prints <code>buggy: 5 enclosed, fixed: 2 enclosed</code>. A corner is on two sides; checking <code>seen</code> before seeding, or seeding it twice harmlessly, both work.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m18-l4/EnclosedPredict.java", run: true, output: "enclosed: 4\n" },
    { file: "practice/examples/m18-l4/BorderBug.java", run: true, output: "buggy: 5 enclosed, fixed: 2 enclosed\n" }
  ],
  mistakes: [
    { mistake: `<p>Running a separate search from every cell.</p>`,
      fix: `<p>On a 200 × 200 height map that is about 4·10⁸ cell visits plus a new visited grid per search (P0417#w1). Search once from the target set; with two targets, search twice and combine.</p>` },
    { mistake: `<p>Searching from the target but keeping the forward move rule.</p>`,
      fix: `<p>The search then finds where water from the coast could flow to, not which cells drain to the coast: on <code>[[1, 2], [3, 4]]</code> it marks the low corner and misses (1, 1) (P0417#w2). Write the forward rule as a comment, then flip it for the reverse search.</p>` },
    { mistake: `<p>Getting the equality case wrong when reversing a comparison.</p>`,
      fix: `<p>If water flows to cells that are lower <i>or equal</i>, the reverse search climbs to cells that are higher or equal: <code>&gt;=</code>, not <code>&gt;</code>. On a flat grid the strict version stops at the first step (P0417#w3). Test a grid of equal values.</p>` },
    { mistake: `<p>Seeding only part of the border, or changing cells during the search.</p>`,
      fix: `<p>Seed all four sides. In Surrounded Regions, mark the safe cells first (a separate array or a temporary character) and flip the rest only after the search, or captured cells will cut safe regions apart.</p>` },
    { mistake: `<p>Counting one region twice when combining labels around a cell.</p>`,
      fix: `<p>A water cell can touch the same island on two or three sides. Collect the distinct labels around it (at most four) before adding sizes, as the template's <code>regionsAround</code> does.</p>` }
  ],
  production: `<p>Image processing uses boundary-first searches constantly. MATLAB's <code>imfill</code> defines a hole as a set of background pixels that cannot be reached by filling in the background from the edge of the image, which is this lesson's enclosed region; filling holes in scanned shapes, masks and segmented cells is a border search followed by a flip. Labelling connected regions of an image (OpenCV's <code>connectedComponents</code>) is the labelling of this lesson on pixels. Hydrology tools compute the watershed of a river outlet, all the land whose water drains to it, by following flow directions backwards from the outlet: a reversed search over a height grid, the same shape as this lesson's first problem. Go programs score territory as empty regions enclosed by one player's stones. In Rail Saathi, "which yard sidings can still send a rake to the depot after a track is closed?" is one reversed search, and the stations cut off by a closure are the ones it does not reach.</p>`,
  deeper: `<p><b>A virtual border vertex.</b> Instead of seeding every border cell, imagine one extra vertex outside the grid joined to every border cell, and search from it. This is the same search; the idea matters for union-find (M19), where joining every border cell to one extra element answers "is this cell enclosed?" after each change in near-constant time.</p>
<p><b>Four or eight neighbours, and why it matters.</b> If land connects through corners (eight neighbours), the water between it must connect through sides only (four neighbours), and the other way round. With eight for both, two diagonal land cells and two diagonal water cells would "cross" without either separating the other; image analysis pairs 8-connected foreground with 4-connected background for this reason. Read which rule the problem uses for each kind of cell.</p>
<p><b>Labelling huge grids.</b> When a grid does not fit in memory, label it row by row: give each run of land in the current row a provisional label, union it with the runs it touches in the previous row (union-find, M19), and keep only two rows. A second pass, or a final relabel, turns provisional labels into region numbers. This two-pass method is the classic connected-component labelling of image processing.</p>
<p><b>Directional rules on graphs.</b> The reversed-edge idea works for any directed graph: store <code>back</code> lists next to <code>out</code> lists when you read the input. Kosaraju's algorithm for strongly connected components (M25) runs one DFS on the graph and one on the reversed graph; "which vertices can reach t?" and "which can t reach?" together give t's strongly connected component.</p>
<p><b>Heights with water levels.</b> If the question becomes "how much water does each cell hold after rain?" (Trapping Rain Water II), a plain search is not enough: process border cells from the lowest up with a priority queue, raising the water level as you move inwards. That is a Dijkstra-like boundary-first search, a preview of M20.</p>`,
  interview: {
    answer: `<p>"An 'O' region gets captured only if it can't reach the edge of the board, so the real question is which cells can reach the border. Asking that cell by cell would be one search per cell, quadratic in the area. I'd turn it round: put every 'O' on all four sides of the border into one queue and search inwards, marking every 'O' I reach as safe, with a separate boolean grid so I don't change the board while I'm still searching. When the search ends, every unmarked 'O' is surrounded, and I flip those to 'X' in one last pass. The invariant is that a cell is marked exactly when it has a path of 'O' cells to the border. If the moves had a direction, say water that only flows downhill, I'd also reverse the rule, because I'm walking the paths backwards: the search would step to neighbours that are at least as high. Each cell is queued at most once and checks four neighbours, so it's O(rows times cols) time and space. I'd test a board that's all 'O', a single row, and a region that touches the border only at a corner cell."</p>`,
    followups: [
      { q: "Why do you mark safe cells first instead of flipping during the search?", a: "Flipping while searching changes the board the search is reading, so a region could be cut apart before all of its border connections are found. Marking first keeps the search on the original board; the flip is a separate pass over cells I already know are surrounded." },
      { q: "How would you answer many 'is this cell surrounded?' queries on a fixed board?", a: "Run the border search once and keep the mark array; each query is then one array read, O(1), after O(rows times cols) of precomputation." }
    ]
  },
  recall: {
    line: "\"Which cells can reach the border, an exit or an ocean?\": search once from the target set (all of it, all four sides), reverse the move rule if moves are one-way, and combine one search per target.",
    cards: [
      { front: "Which cue points to a boundary-first or reversed search?", back: "\"Which cells can reach (escape to, drain to, connect to) the border, an exit, an ocean?\" or \"which regions are surrounded?\": asking each cell separately repeats the same search." },
      { front: "Invariant of the reversed search?", back: "A cell is marked exactly when a forward path leads from it into the target set; the search only steps from b back to a when the forward rule allows a → b." },
      { front: "Cost: one reversed search versus one search per cell?", back: "O(R·C) once (or once per target) versus O((R·C)²): about 4·10⁸ cell visits for a 200 × 200 grid (P0417#w1)." },
      { front: "Traps when reversing a comparison such as 'flows to a cell not higher'?", back: "Flip the direction (search climbs: >=) and keep the equality case: > blocks flat ground (P0417#w3); keeping <= answers a different question (P0417#w2)." }
    ]
  },
  references: [
    { title: "USACO Guide: Flood Fill", url: "https://usaco.guide/silver/flood-fill" },
    { title: "CP-Algorithms: Breadth-first search (multi-source and applications)", url: "https://cp-algorithms.com/graph/breadth-first-search.html" },
    { title: "scikit-image API: skimage.morphology.label (labelling connected regions, 1- or 2-connectivity)", url: "https://scikit-image.org/docs/stable/api/skimage.morphology.html" }
  ],
  quick: [
    { type: "single", q: "In Surrounded Regions, which 'O' cells must stay 'O'?",
      options: [
        { t: "Exactly those connected through 'O' cells to an 'O' on the border", ok: true, why: "A border-connected region cannot be surrounded; every other region is surrounded by 'X' and gets captured." },
        { t: "Those with at least one 'O' neighbour", ok: false, why: "A surrounded region of two 'O' cells has neighbours that are 'O', yet it is captured." },
        { t: "Those within one step of the border", ok: false, why: "A long corridor of 'O' cells leading to the border keeps the whole corridor safe, however far it reaches inwards." }
      ] },
    { type: "short", q: "Forward rule: water flows from a cell to a neighbour whose height is less than or equal to its own. Which comparison does the reverse search from the coast use to step from cell b to its neighbour a? Write it with heights[a] and heights[b].",
      answers: ["heights[a] >= heights[b]", "heights[a]>=heights[b]", "heights[b] <= heights[a]", "heights[b]<=heights[a]"], why: "The forward move a → b needs heights[b] ≤ heights[a]; reversed, the search may step back to a when a is at least as high as b, equal heights included." },
    { type: "multi", q: "Which statements about labelling regions are true?",
      options: [
        { t: "After labelling, 'same region?' is one comparison of two labels", ok: true, why: "Each cell stores its region's number, so the question is label[a] == label[b]." },
        { t: "Flipping one water cell to land joins the distinct regions around it, plus the cell itself", ok: true, why: "The new size is 1 plus the sizes of the distinct labels among its (at most four) neighbours; counting a region twice is the trap." },
        { t: "Labelling needs one flood fill per cell, O((R·C)²)", ok: false, why: "One fill per region, and each cell is labelled once: O(R·C) in total." },
        { t: "Labels must be assigned in order of region size", ok: false, why: "Any numbering works; scan order is the usual one." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Which cells can reach the border / an exit / an ocean / both oceans?\"",
      "\"Regions surrounded by X\", \"enclaves\", \"cells that cannot walk off the grid\"",
      "One-way moves (heights, one-way tracks) with a question about reaching a fixed target",
      "Questions about region sizes or merging regions after one change: label first"
    ],
    not: [
      "Not when you need distances from the border, not just reachability: the same seeding, but BFS with dist (lesson 18.3)",
      "Not when the grid changes many times with queries in between: union-find with a virtual border element (M19)",
      "Not when water levels must be computed (how much water each cell holds): a priority-queue search from the lowest border cell (M20 ideas)"
    ]
  },
  idea: "To find every cell that can reach a target set, search once from the whole target set with the move rule reversed, instead of searching once from every cell.",
  invariant: "// a marked cell has a forward path into the target set; the search steps b -> a only if the forward rule allows a -> b",
  correctness: `<p><b>Reversed search</b> (the same argument as lesson 18.1, on the reversed graph). Let G be the directed graph of forward moves and G<sup>R</sup> the graph with every edge reversed. A forward path from a into the target set T is exactly a path in G<sup>R</sup> from some t ∈ T to a, traversed backwards. The search starts at every cell of T and follows the edges of G<sup>R</sup>: it steps from b to a precisely when a → b is a forward move. <i>Every marked cell can reach T:</i> by induction on the order of marking, a cell a is marked from some b already marked with a forward move a → b, and b reaches T, so a does. <i>Every cell that can reach T is marked:</i> take a forward path a = x₀ → x₁ → … → x<sub>k</sub> ∈ T. By induction from the end, x<sub>k</sub> is a seed; if x<sub>j+1</sub> is marked, then when it is polled the search examines its neighbour x<sub>j</sub> and the forward move x<sub>j</sub> → x<sub>j+1</sub>, so x<sub>j</sub> is marked then or earlier.</p>
<p><b>Boundary-first.</b> With symmetric moves G<sup>R</sup> = G, and T is the set of open border cells (stepping off the grid is only possible from them). So the unmarked open cells are exactly those with no path to the border: the enclosed cells. <b>Two targets:</b> a cell reaches both T₁ and T₂ exactly when it is marked by both searches, so the intersection of the marks is the answer.</p>
<p><b>Labelling.</b> Each flood fill starts at an unlabelled land cell and labels exactly its region (lesson 18.2), so labels are in one-to-one correspondence with regions, and the size counted by a fill is its region's size.</p>`,
  cost: `<p><b>Seeding:</b> one pass over the R·C cells to find the border cells, or 2(R + C) − 4 checks if you loop over the border only. <b>Search:</b> each cell is queued at most once and checks four neighbours with four bounds tests, O(R·C) time; the mark array and the <code>int[]</code> queue are O(R·C) space. With t target sets: O(t·R·C). <b>Per-cell searches</b> for comparison: R·C searches of up to R·C cells each, O((R·C)²), plus a fresh visited array per search, which is what makes P0417#w1 run out of time on 200 × 200. <b>Labelling:</b> O(R·C) time, an <code>int[R·C]</code> for labels and an <code>ArrayList&lt;Integer&gt;</code> of sizes; a "flip one cell" query then costs four label reads and a check for duplicates, O(1). <b>Reversed graphs:</b> storing <code>back</code> lists doubles the adjacency memory, O(V + E) more.</p>`,
  template: {
    file: "practice/templates/m18-l4.java",
    varies: `<p>What varies: the <b>target set</b> (the whole border, one coast, the exits, a depot), the <b>forward rule</b> that the search reverses (open to open, not higher, a one-way track), <b>how many searches</b> you combine (one, or one per target with an intersection or union), and <b>what you do with the unmarked cells</b> (count, flip, label, return). For labelling, what varies is what you store per label: sizes, perimeters, or the cells themselves.</p>`
  },
  trace: {
    widget: "graph", engine: "grid-bfs",
    input: { grid: ["#S#####", "S..#..#", "#.##..#", "#...###", "##.#.#S", "#S#####"] },
    intro: `<p>A boundary-first search on a small yard: # is a fence, and every open square on the border has been marked S, so all of them start in the queue. Predict each cell that leaves the queue and each open neighbour it discovers (up, down, left, right). The numbers are distances from the nearest border square, but here only one thing matters: whether a cell is reached at all. At the end, count the open cells the search never reached: they are the enclosed ones.</p>`,
    second: { input: { grid: ["#S###", "#.#.#", "S..#S", "#####"] }, columns: ["r", "c", "queue"],
      intro: `<p>Now trace the boundary-first search by hand on this map, the three S cells starting in the queue in reading order. Write one row each time a cell is polled and each time it discovers a neighbour: the cell (r, c) being processed and the queue afterwards, front first. Then name the one open cell that is enclosed.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks: count the enclosed open cells",
    code: "for (int r = 0; r < rows; r++)\n    for (int c = 0; c < cols; c++)\n        if (([[1]]) && grid[r][c] == '.') {\n            seen[r * cols + c] = true;\n            queue[tail++] = [[2]];\n        }\nwhile (head < tail) {\n    int cell = queue[head++], r = cell / cols, c = cell % cols;\n    for (int[] d : DIRS) {\n        int nr = r + d[0], nc = c + d[1];\n        if ([[3]]) continue;\n        int next = nr * cols + nc;\n        if (!seen[next]) { seen[next] = true; queue[tail++] = next; }\n    }\n}\nint enclosed = 0;\nfor (int id = 0; id < rows * cols; id++)\n    if ([[4]]) enclosed++;",
    blanks: [
      { answer: "r == 0 || r == rows - 1 || c == 0 || c == cols - 1", options: ["r == 0 || r == rows - 1 || c == 0 || c == cols - 1", "r == 0 || r == rows - 1", "r == 0 && c == 0"], why: "The border has four sides; seeding only the top and bottom rows treats a pocket that opens to the left or right as enclosed (BorderBug.java)." },
      { answer: "r * cols + c", options: ["r * cols + c", "r * rows + c", "c * cols + r"], why: "A cell id is the row times the number of columns plus the column, so that cell / cols and cell % cols recover it; the other two collide on non-square grids." },
      { answer: "nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] != '.'", options: ["nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] != '.'", "grid[nr][nc] != '.' || nr < 0 || nr >= rows || nc < 0 || nc >= cols", "nr <= 0 || nr >= rows || nc <= 0 || nc >= cols || grid[nr][nc] != '.'"], why: "Skip neighbours outside the grid and walls, testing the bounds first: reading the cell first throws on the border, and <= 0 wrongly skips row 0 and column 0." },
      { answer: "grid[id / cols][id % cols] == '.' && !seen[id]", options: ["grid[id / cols][id % cols] == '.' && !seen[id]", "!seen[id]", "grid[id / cols][id % cols] == '.' && seen[id]"], why: "Enclosed means open and never reached. Counting every unseen cell also counts the walls, and counting seen open cells counts the escapable ones." }
    ]
  },
  ladder: {
    warmup: ["P1020"],
    core: ["P0417", "P0130"],
    stretch: ["P0827"],
    disguised: ["P1466"],
    deeper: [
      { title: "CSES 1194 Monsters (escape to the border before the monsters)", url: "https://cses.fi/problemset/task/1194" },
      { title: "USACO Guide: Flood Fill problems (Silver)", url: "https://usaco.guide/silver/flood-fill" }
    ]
  },
  bugs: [{ ref: "P0417#w1" }, { ref: "P0417#w2" }, { ref: "P0417#w3" }, { ref: "P0200#w4" }],
  whatIf: [
    { q: "What if diagonal moves are allowed too?", a: "Use eight offsets for the moving cells. Check what the walls do: if land is 8-connected, water usually has to be 4-connected for 'enclosed' to make sense. The cost stays O(R·C), with eight checks per cell." },
    { q: "What if cells change between many 'is this cell enclosed?' queries?", a: "Re-running the border search costs O(R·C) per change. Union-find with one extra element joined to every border cell answers each query in near-constant time when cells only open; closing cells needs the offline reverse trick (M19)." },
    { q: "What if you need each cell's distance to the border, not just whether it reaches it?", a: "Same seeding, but record dist with a BFS (lesson 18.3); the unreached cells keep -1." },
    { q: "What if a cell must reach the ocean in at most k steps of water flow?", a: "The reversed search becomes a BFS with distances, stopping at k layers; the state is still the cell, because the limit is a distance, not something carried along a path." }
  ],
  contrast: {
    pattern: "dp-grid",
    text: `<p><b>Reverse search or grid DP?</b> Both work on grids with a rule between neighbours. DP fills cells in an order where every cell's inputs are finished first, which exists only when the moves form no cycle, for example moves only right and down (Unique Paths, Minimum Path Sum). Water that flows in four directions over equal heights creates cycles, so no such order exists, and a search, which handles cycles with its marks, is the tool. Cue: moves restricted to two directions means DP; moves in all directions, or "can it reach", means a search, reversed when the target is fixed.</p>`
  }
};
