// Lesson 22.7 · Grid DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m22-l7/.
const ROUTES = [[1, 1, 1, 1], [1, 2, 0, 1], [0, 2, 2, 3]];
const CLOSED = [[0, 0, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]];
const ux = c => 40 + c * 82, uy = r => 30 + r * 70;
const FUEL = [[0, -1, 5], [5, -3, -6]];
const NEED = [[3, 3, 2], [5, 10, 7]];
const fx = c => 330 + c * 92, fy = r => 54 + r * 74;

export default {
  id: "m22-l7",
  minutes: 60,
  label: "Core",
  prereqs: ["m22-l1", "m04-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>In a grid where you may only move right or down, the number of paths into a cell, or the cheapest one, depends only on the cell above and the cell to the left. Fill the grid row by row and every cell's inputs are ready when you reach it; one row of memory is enough. Some questions are about what you must have <i>when you start</i>, such as the least fuel or health, and those depend on the rest of the path, so you fill the grid backwards from the goal.</p>`,
  analogy: {
    text: `<p>A district of one-way streets that all run east or south. To count the routes to a junction you add the routes arriving from the junction to its west and from the one to its north, and those two were counted before, because you walk the district row by row from the north-west corner.</p>`,
    limit: `<p>The order exists only because no street leads back west or north; once moves can return, junctions depend on each other in circles and you need BFS or Dijkstra over the grid (M18, M20) instead of a table.</p>`
  },
  how: `<p><b>The forward state.</b> <code>dp[r][c]</code> = the number of right/down paths from the top-left cell to (r, c), or the cheapest path sum to it. The last step into (r, c) comes from above, (r − 1, c), or from the left, (r, c − 1). Counting adds them (Unique Paths 62; a blocked cell holds 0 in 63); the cheapest sum is <code>grid[r][c] + min(above, left)</code> (Minimum Path Sum 64). Base cases: the start cell, the top row (only from the left) and the left column (only from above). A cell outside the grid is not a free 0: it is impossible, and treating it as 0 lets a path start from nowhere (P0064#w2). Order: row by row, left to right, because both arrows point into the cell from cells already filled. Answer: the bottom-right cell.</p>
<p><b>One row.</b> Row r reads row r − 1 (above) and itself (left). With one array filled left to right, when cell c is updated, <code>row[c]</code> still holds row r − 1, the value above, and <code>row[c − 1]</code> already holds row r, the value to the left: exactly the two inputs. Filling right to left would read the old row on the left (P0064#w4). If the grid is long and thin, make the shorter side the row.</p>
<p><b>Reading the path back.</b> From the corner, step to whichever neighbour produced the cell's value (for the cheapest sum, the smaller of above and left; for a count, any neighbour with a non-zero count) until you reach the start. That needs the full table, not the single row.</p>
<p><b>Other moves, same method.</b> <i>Triangle</i> (120): each row is one longer and a step goes down or down-right. Filling from the bottom row up, <code>dp[j] = t[r][j] + min(dp[j], dp[j + 1])</code>, needs no edge cases at all and leaves the answer in <code>dp[0]</code>, so choosing the direction is part of the design. <i>Falling paths</i> (931): any start in the top row and three moves down; a cell reads three cells above, and the answer is the minimum of the last row. <i>Maximal square</i> (221): <code>side[r][c]</code> = the side of the largest all-1 square whose bottom-right corner is (r, c), which is <code>1 + min(above, left, diagonal)</code> for a 1, because a square of side k fits there exactly when squares of side k − 1 fit at all three neighbours. The answer is the largest side, squared.</p>
<p><b>Why the dungeon game runs backwards</b> (174). A knight walks right or down through rooms that change his health and must never drop to 0; find the least starting health. A forward state such as "the best health so far" is not enough: one route may have needed less at the start so far but have little health left, another needed more but carries plenty, and which is better depends on the rooms still ahead. One number cannot rank them. So make the state about the future: <code>need[r][c]</code> = the least health on entering (r, c) that is enough to reach the princess. From (r, c) the knight goes right or down, so <code>need[r][c] = max(1, min(need[r + 1][c], need[r][c + 1]) − dungeon[r][c])</code>, and in the princess's room <code>max(1, 1 − dungeon[m − 1][n − 1])</code>. The order is backwards, from the bottom-right corner, and the answer is <code>need[0][0]</code>. The <code>max(1, …)</code> applies at every cell: a large potion later cannot pay for a deficit earlier, because the knight must survive every room on the way (P0174#w2).</p>
<p><b>The rule behind the direction.</b> If a cell's value is determined by what happened before it (a count, a sum so far), use a prefix state and fill forwards. If it is determined by what must hold for the rest of the path (a threshold, a requirement), use a suffix state and fill backwards. In the worked example a fuel version of the dungeon gives 3 backwards, while the forward rule that keeps "the route that has needed the least so far" answers 5 (second diagram).</p>`,
  diagrams: [
    {
      id: "grid-routes", title: "Routes through the yard: each section adds the routes from above and from the left",
      alt: "A yard of 3 rows and 4 columns. Sections (1, 2) and (2, 0) are closed. The route counts are: row 0: 1, 1, 1, 1; row 1: 1, 2, 0 (closed), 1; row 2: 0 (closed), 2, 2, 3. Arrows into the bottom-right section from the section above (1) and the section to its left (2) show 1 + 2 = 3 routes. The table is filled row by row from the top-left.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
${ROUTES.map((row, r) => row.map((v, c) => `<rect class="${CLOSED[r][c] ? "c-mute" : r === 2 && c === 3 ? "c-hl" : "c-box"}" x="${ux(c)}" y="${uy(r)}" width="56" height="40" rx="6"/><text class="t" x="${ux(c) + 28}" y="${uy(r) + 25}" text-anchor="middle">${CLOSED[r][c] ? "closed" : v}</text>`).join("")).join("")}
<path class="ar" d="M ${ux(3) + 28} ${uy(1) + 42} L ${ux(3) + 28} ${uy(2) - 4}"/>
<path class="ar" d="M ${ux(2) + 58} ${uy(2) + 20} L ${ux(3) - 4} ${uy(2) + 20}"/>
<text class="t-s" x="390" y="56">dp[r][c] = above + left</text>
<text class="t-s" x="390" y="78">closed section: 0</text>
<text class="t-s" x="390" y="100">order: row by row,</text>
<text class="t-s" x="390" y="118">left to right</text>
<text class="t t-b" x="390" y="200">dp[2][3] = 1 + 2 = 3</text>
</svg>`
    },
    {
      id: "fuel-backwards", title: "The fuel table runs backwards: need[r][c] is the least fuel on entering a section",
      alt: "Left, the fuel change of each section in a 2 by 3 grid: row 0: 0, −1, +5; row 1: +5, −3, −6. Right, the least fuel needed on entering each section, filled from the bottom-right: row 1: 5, 10, 7; row 0: 3, 3, 2. For example need(0, 1) = max(1, min(10, 2) + 1) = 3, and the answer need(0, 0) = 3 uses the route right, right, down. The forward rule that keeps the route needing the least fuel so far goes down first, where the +5 makes the start cheap, and ends needing 5.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="30">fuel change</text>
${FUEL.map((row, r) => row.map((v, c) => `<rect class="c-box" x="${20 + c * 84}" y="${fy(r)}" width="72" height="44" rx="6"/><text class="t" x="${56 + c * 84}" y="${fy(r) + 28}" text-anchor="middle">${v > 0 ? "+" + v : v}</text>`).join("")).join("")}
<text class="t t-b" x="${fx(0)}" y="30">need on entering</text>
${NEED.map((row, r) => row.map((v, c) => `<rect class="${(r === 0) || (r === 1 && c === 2) ? "c-hl" : "c-box"}" x="${fx(c)}" y="${fy(r)}" width="72" height="44" rx="6"/><text class="t" x="${fx(c) + 36}" y="${fy(r) + 28}" text-anchor="middle">${v}</text>`).join("")).join("")}
<path class="ar" d="M ${fx(2) - 4} ${fy(0) + 22} L ${fx(1) + 76} ${fy(0) + 22}"/>
<path class="ar" d="M ${fx(1) + 36} ${fy(1) - 4} L ${fx(1) + 36} ${fy(0) + 48}"/>
<text class="t-s" x="20" y="214">need(0, 1) = max(1, min(10, 2) − (−1)) = 3; the arrows point from the cells a value reads</text>
</svg>`
    }
  ],
  example: {
    title: "A freight yard: routes, the cheapest route, free land, and the fuel to start with",
    tabs: [
      { label: "YardRoutes.java", file: "practice/examples/m22-l7/YardRoutes.java",
        output: "routes per section: [[1, 1, 1, 1], [1, 2, 0, 1], [0, 2, 2, 3]]\ncheapest route 11 via (0,0) (1,0) (1,1) (1,2) (2,2) (2,3)\nlargest free square: side 3\nstart fuel, backwards: 3; forward guess: 5\n" }
    ],
    note: `<p>Run it with <code>java --source 21 YardRoutes.java</code>. The route counts match the first diagram. The cheapest route is read back from the full table and then checked against the one-row version, which must agree (the program throws if it does not). The free-land square uses the three-neighbour rule. The last line is the reason for backwards tables: on the fuel grid <code>[[0, -1, 5], [5, -3, -6]]</code>, the forward rule prefers going down first, where the +5 makes the start look cheap, but then two consuming sections follow; going right twice and down needs only 3.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A 3 × 3 yard with only the centre section (1, 1) closed. How many right/down routes lead from (0, 0) to (2, 2)?</p>`,
      answer: "2", accept: ["2", "two"],
      explain: `<p>Row 0 is 1, 1, 1; row 1 is 1, 0, 1 (the closed centre holds 0); row 2 is 1, 1, 2. Only the two routes along the edges survive: right, right, down, down and down, down, right, right. Without the closed section the count would be 6. <code>ClampCheck.java</code> prints <code>3 x 3 yard, centre closed: 2 routes; open: 6 routes</code>.</p>` },
    { type: "choose", q: `<p>Why does the dungeon game's table start at the princess's room and run backwards?</p>`,
      options: [
        { t: "The least health needed on entering a room depends only on the rooms after it, so the state is about the rest of the path", ok: true, why: "need[r][c] reads the two rooms the knight can go to next; those are filled first when the order is backwards." },
        { t: "Because the princess's room is the answer", ok: false, why: "The answer is need[0][0], the top-left room; the princess's room is the base case." },
        { t: "A forward table is also right, as long as it keeps the largest health so far", ok: false, why: "One forward number cannot rank routes that needed different amounts and carry different amounts; YardRoutes.java shows the forward rule answering 5 where 3 is enough (P0174#w1)." },
        { t: "It is only faster; the forward table gives the same answer", ok: false, why: "Both directions visit every cell once; the forward version simply has no correct one-number state." }
      ] },
    { type: "fixbug", q: `<p>This fuel table clamps only at the end, and returns 1 for <code>fuel = [[-2, 4]]</code>, although starting with 1 runs dry in the first section. Fix the line inside the loops.</p>`,
      code: "need[r][c] = after - fuel[r][c];\n// ... after the loops:\nreturn Math.max(1, need[0][0]);",
      answer: "need[r][c] = Math.max(1, after - fuel[r][c]);",
      accept: ["need[r][c] = Math.max(1, after - fuel[r][c]);", "need[r][c]=Math.max(1,after-fuel[r][c]);", "need[r][c] = Math.max(after - fuel[r][c], 1);"],
      explain: `<p>The fuel must stay at least 1 in every section, so the requirement is clamped at every cell: the +4 at the end cannot pay for the −2 before it. Without the clamp the second section's requirement becomes −3, the first's −1, and the final clamp hides the deficit. <code>ClampCheck.java</code> prints <code>clamp at every section 3, clamp only at the end 1</code> (the same bug as P0174#w2).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m22-l7/ClampCheck.java", run: true, output: "fuel [[-2, 4]]: clamp at every section 3, clamp only at the end 1\n3 x 3 yard, centre closed: 2 routes; open: 6 routes\n" }
  ],
  mistakes: [
    { mistake: `<p>Stepping to the cheaper neighbour at every cell.</p>`, fix: `<p>A cheap step can lead into an expensive region: on <code>[[1, 2, 1], [1, 9, 1]]</code> the greedy steps down to the 1 and then must cross the 9 (P0064#w1). The table compares whole paths, not single steps.</p>` },
    { mistake: `<p>Treating cells outside the grid as cost 0.</p>`, fix: `<p>A path cannot come from outside, so the first row reads only the left and the first column only above. With zeros above the top row, a 1 × n grid can "enter" each cell from nowhere and the sum comes out too small (P0064#w2).</p>` },
    { mistake: `<p>Filling the single row from right to left.</p>`, fix: `<p>The left neighbour must already belong to the current row, so the columns run left to right; right to left reads the old row on the left (P0064#w4). Backward tables, by contrast, run right to left and bottom to top.</p>` },
    { mistake: `<p>Writing the dungeon DP forwards.</p>`, fix: `<p>"The least needed at the start" depends on the rest of the path, which a forward state cannot see (P0174#w1). Define the state as the need on entering a cell and fill from the goal.</p>` },
    { mistake: `<p>Clamping the requirement at 1 only at the end, or treating 0 as alive.</p>`, fix: `<p>Clamp with <code>max(1, …)</code> in every cell (P0174#w2), and remember that health 0 means dead, so the goal needs at least 1 after its own room (P0174#w3).</p>` }
  ],
  production: `<p>Grid DPs run in image and signal processing. Seam carving, the content-aware image resizing in several photo editors, removes the vertical seam of least "energy" with exactly the falling-path DP: each pixel reads the three pixels above it. Dynamic time warping, used to compare speech samples, gestures and sensor series that run at different speeds, fills a grid over the two sequences with right, down and diagonal moves. Sequence alignment in bioinformatics and diff tools is the same grid over two strings, which module 23 builds on. In the Rail Saathi capstone, the freight-yard planner counts the routes through the yard when sections are closed for maintenance, finds the cheapest route by toll, and sizes a new depot with the largest-free-square table; the fuel planner for diesel shunters on long shunting runs is this lesson's backwards table.</p>`,
  deeper: `<p><b>Counting without a table.</b> In an m × n grid with no obstacles, a path is a sequence of m − 1 downs and n − 1 rights, so the count is C(m + n − 2, m − 1). Compute it multiplicatively in <code>long</code>, dividing at each step (the partial products are binomials and divide exactly); doing it in <code>int</code> overflows long before the answer does (P0062#w4).</p>
<p><b>Huge grids with few walls.</b> With 10⁵ × 10⁵ cells and a few thousand walls, count all paths with binomials and subtract the paths through walls by inclusion–exclusion over the walls sorted by position, with factorials modulo 10⁹ + 7 (AtCoder DP Contest Y, Grid 2).</p>
<p><b>Two walkers at once.</b> Collecting from two paths that may share cells (Cherry Pickup, LeetCode 741) needs both walkers in the state: after k steps they are at rows r1 and r2, so the state is (k, r1, r2), O(n³), and a shared cell is counted once.</p>
<p><b>The cheapest route, step by step.</b> After the warm-up, step through the worked example's toll grid in the <a href="#/dev/widgets?e=dp/min-path-sum&amp;input={grid:[[2,9,1,1],[1,4,1,8],[7,1,1,2]]}">minimum path sum visualiser</a>: it fills the table, walks back along the cheapest route and ends with the one-row version.</p>
<p><b>The dungeon by binary search.</b> Feasibility is monotone in the starting health (more health never hurts), so you can binary-search the answer with a forward check that keeps the best health so far and treats a cell below 1 as unreachable: O(m · n · log H). The backward table is simpler and faster, but the binary search is a good second answer when an interviewer asks for one.</p>`,
  interview: {
    answer: `<p>"The knight's requirement depends on what comes after each room, so I'd make the state about the future. need of r, c is the least health he must have when he enters room r, c to reach the princess alive. From there he goes right or down, so he needs enough for the cheaper of those two, after this room changes his health: need of r, c is the max of 1 and the smaller of need below and need to the right, minus the room's value. In the princess's room it's the max of 1 and 1 minus her room's value. I fill from the bottom-right corner, rows upwards and each row right to left, because each cell reads the row below and the cell to its right, and the answer is need of 0, 0. The max with 1 has to be in every cell, because a potion later can't pay for a deficit earlier. A forward DP doesn't work: a route that needed less so far may have little health left, so one number can't rank routes. It's O(m · n) time, and O(n) space with one row."</p>`,
    followups: [
      { q: "Why not run it forwards and track the best health so far?", a: "Two quantities matter for a partial route, the start health it needed and the health it has now, and neither dominates. A forward table keeping one of them picks the wrong route on small grids; the backward state needs only one number because the future is fixed by the cell." },
      { q: "How would you do it with a forward pass if you had to?", a: "Binary-search the starting health: feasibility is monotone, and a forward pass keeping the best health per cell (with cells below 1 unreachable) checks one candidate in O(m · n). Total O(m · n · log H)." }
    ]
  },
  recall: {
    line: "Grid DP: forward states read above and left, fill row by row left to right, one row suffices; states about what is still needed (dungeon) read below and right and fill backwards; clamp requirements at every cell.",
    cards: [
      { front: "Which cues point to grid DP?", back: "A grid with moves only right and down (or down-left, down, down-right), and a count of paths, a cheapest or best path, the largest square, or the least starting value." },
      { front: "The invariant of the one-row grid DP filled left to right?", back: "When row[c] is updated for row r, row[0..c) already holds row r (the left neighbour) and row[c..n) still holds row r − 1 (the cell above)." },
      { front: "Why does the dungeon game run backwards, and what is its recurrence?", back: "The least health on entering a room depends on the rooms after it. need[r][c] = max(1, min(need below, need right) − d[r][c]), filled from the bottom-right; the answer is need[0][0]." },
      { front: "Cost of a grid DP?", back: "O(m · n) time; O(n) memory with one row (O(min(m, n)) by choosing the shorter side); the full table is needed only to read the path back." },
      { front: "Java pitfall in grid DPs?", back: "Path counts overflow int quickly (the binomial C(m + n − 2, m − 1)); use long, and never treat cells outside the grid as 0 in a minimum." }
    ]
  },
  references: [
    { title: "USACO Guide: Paths on Grids", url: "https://usaco.guide/gold/paths-grids" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 7 (paths in a grid)", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "In the one-row minimum path sum, why must the columns run from left to right?",
      options: [
        { t: "best[c − 1] must already hold the current row (the left neighbour) while best[c] still holds the row above", ok: true, why: "Those are exactly the two inputs of cell c." },
        { t: "Because the answer is in the last column", ok: false, why: "The answer's position does not decide the inner order; the dependencies do." },
        { t: "Either direction works with one row", ok: false, why: "Right to left reads the old row on the left (P0064#w4)." }
      ] },
    { type: "short", q: "How many right/down paths cross a 3 × 3 grid with no blocked cells, from the top-left to the bottom-right cell?",
      answers: ["6", "six"], why: "Two downs and two rights in any order: C(4, 2) = 6, which the table gives as 1, 3, 6 along its last row." },
    { type: "single", q: "Which question needs a backwards grid table?",
      options: [
        { t: "The least starting health so that it never drops to 0 on the way to the goal", ok: true, why: "The requirement at a cell depends on the rest of the path, so the state is a suffix." },
        { t: "The number of paths from the top-left to the bottom-right", ok: false, why: "Counts depend on what came before; forwards is natural (backwards also works, but is not needed)." },
        { t: "The cheapest path sum", ok: false, why: "A sum so far is a prefix quantity; forwards is the natural order." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A grid (or a triangle) with moves only right and down, or only downwards to three neighbours",
      "\"How many paths\", \"the minimum path sum\", \"the largest square of 1s\", \"the least starting health or fuel\"",
      "Obstacles that block cells, costs or values on cells",
      "m · n up to about 10⁶ to 10⁷, so O(m · n) with one row of memory"
    ],
    not: [
      "Not when moves go in all four directions: cells can be revisited, so use BFS (unit cost) or Dijkstra (weights) over the grid (M18, M20)",
      "Not when a path may not reuse cells and moves freely: backtracking (17.3)",
      "Not when the grid is huge with few obstacles: binomials with inclusion–exclusion (Go deeper)"
    ]
  },
  idea: "A cell's answer depends only on the cells its moves come from (or go to), so fill the grid in an order where those are final: row by row for states about the path so far, backwards from the goal for states about what the rest of the path needs.",
  invariant: "// when cell (r, c) is filled: every cell above it and to its left is final; in one row, row[0..c) holds row r and row[c..n) still holds row r - 1",
  correctness: `<p><b>Forward tables</b> (induction in row-major order). <i>Claim:</i> when (r, c) is filled, <code>dp[r][c]</code> is the number of paths (or the cheapest sum) from the start to (r, c). <i>Base:</i> the start cell has one path, the empty one, with sum <code>grid[0][0]</code>; a blocked cell has none. <i>Step:</i> every path to (r, c) other than the start has a last step, from (r − 1, c) or from (r, c − 1), and these two groups do not overlap; each is in one-to-one correspondence with the paths to that neighbour, which were counted earlier in the order. So the count is the sum. For the cheapest sum, the prefix of a cheapest path up to its second-to-last cell is a cheapest path to that cell (otherwise replace it), so the minimum of the two neighbours plus the cell's cost is optimal. <i>Termination:</i> the corner is filled last.</p>
<p><b>Maximal square.</b> If a square of side k has its bottom-right corner at (r, c), then squares of side k − 1 end at (r − 1, c), (r, c − 1) and (r − 1, c − 1); conversely, if all three hold squares of side at least k − 1 and the cell is 1, their union with the cell covers a square of side k. So the side is 1 + the minimum of the three.</p>
<p><b>The backward table</b> (induction in reverse row-major order). <i>Claim:</i> <code>need[r][c]</code> is the least health h such that entering (r, c) with h, some path to the goal keeps the health at least 1 in every room. <i>Base:</i> in the goal room, after its value the health must be at least 1, so h ≥ 1 − d, and h ≥ 1 on entry: <code>max(1, 1 − d)</code>. <i>Step:</i> entering (r, c) with h, the health after this room is h + d, which must be at least 1 and at least the requirement of the next room on the chosen path; choosing the cheaper next room, the least h is <code>max(1, min(need below, need right) − d)</code>, because both next requirements are already final. Any smaller h fails in this room or in every continuation. <i>Termination:</i> <code>need[0][0]</code> is the answer.</p>`,
  cost: `<p><b>Time:</b> every cell once, O(1) work: O(m · n) for paths, sums, squares and the dungeon; falling paths read three cells, still O(m · n). <b>Memory:</b> the full <code>int[m][n]</code> table if the path must be read back; otherwise one row, O(n) (choose the shorter side as the row for O(min(m, n))). Maximal square in one row keeps one extra variable for the diagonal. Falling paths allocate a fresh row per row, O(n) live memory, or swap two arrays. <b>Java:</b> <code>new int[m][n]</code> allocates m row arrays (a 2-D array is an array of arrays, lesson 2.3), so one row is also kinder to the garbage collector. Path counts grow like binomials: a 17 × 17 grid already has C(32, 16) = 601 080 390 paths and an 18 × 18 grid has C(34, 17) = 2 333 606 220, more than 2³¹ − 1, so use <code>long</code> unless the statement promises a bound.</p>`,
  template: {
    file: "practice/templates/m22-l7.java",
    varies: `<p>What varies: the <b>moves</b> (right and down; three moves down; down and down-right in a triangle), the <b>combine</b> (+ for counts, min or max for sums, 1 + min of three for squares), the <b>blocked cells</b> (0, or a sentinel for minimums), the <b>direction</b> (forwards for "so far" states, backwards for "still needed" states, bottom-up for triangles), and whether you need the <b>path</b> (keep the full table) or only the value (one row).</p>`
  },
  trace: {
    widget: "dp", engine: "unique-paths",
    input: { grid: [[0, 0, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]] },
    intro: `<p>The worked example's freight yard, with sections (1, 2) and (2, 0) closed. Predict every cell, the sum of the routes from above and from the left (0 for a closed section), then walk back along one route from the corner, and finally say which row the one-row version ends with.</p>`,
    second: { input: { grid: [[0, 0, 0], [0, 1, 0]] }, columns: ["r", "c", "dp"],
      intro: `<p>Fill the table for a 2 × 3 yard with section (1, 1) closed, without the visualiser: one row per cell in row-major order with the whole <code>dp</code> array after it, then the walk back from the corner (r and c as the walk moves). Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the backward fuel (dungeon) table in order and indent it, using one row",
    lines: [
      { code: "int[] need = new int[n + 1];", indent: 0 },
      { code: "Arrays.fill(need, Integer.MAX_VALUE);", indent: 0 },
      { code: "need[n - 1] = 1;", indent: 0 },
      { code: "for (int r = m - 1; r >= 0; r--) {", indent: 0 },
      { code: "for (int c = n - 1; c >= 0; c--) {", indent: 1 },
      { code: "int next = Math.min(need[c], need[c + 1]);", indent: 2 },
      { code: "need[c] = Math.max(1, next - d[r][c]);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return need[0];", indent: 0 }
    ],
    distractors: [
      { code: "for (int c = 0; c < n; c++) {", indent: 1, defect: "update-order", why: "need[c + 1] must already hold this row's value, the room to the right, so the columns run right to left." },
      { code: "need[c] = next - d[r][c];", indent: 2, defect: "invariant", why: "Without max(1, …) a potion later makes the requirement negative and hides a deficit earlier (P0174#w2)." },
      { code: "need[n - 1] = 0;", indent: 0, defect: "contract", why: "Health 0 is dead, so the knight must leave the last room with at least 1 (P0174#w3)." }
    ]
  },
  ladder: {
    warmup: ["P0062"],
    core: ["P0064", "P0063", "P0120", "ATDPH"],
    stretch: ["P0174", "P0931"],
    disguised: ["P0221"],
    deeper: [
      { title: "CSES 1638 Grid Paths I (traps, modulo 10⁹ + 7)", url: "https://cses.fi/problemset/task/1638" },
      { title: "CSES 3359 Minimal Grid Path (the smallest string along a path)", url: "https://cses.fi/problemset/task/3359" },
      { title: "AtCoder Educational DP Contest Y Grid 2 (a huge grid with few walls)", url: "https://atcoder.jp/contests/dp/tasks/dp_y" }
    ]
  },
  bugs: [{ ref: "P0064#w1" }, { ref: "P0064#w2" }, { ref: "P0174#w1" }, { ref: "P0174#w2" }],
  whatIf: [
    { q: "What if the wagon could move in all four directions, with non-negative tolls?", a: "Cells can be revisited, so there is no evaluation order. Run Dijkstra on the grid (each cell a vertex, each move an edge weighted by the toll of the cell entered), O(m · n log(m · n)), lesson 20.3." },
    { q: "What if two wagons crossed the yard at the same time and a shared section paid out once?", a: "Put both in the state: after k steps they are at rows r1 and r2 (the columns follow), so dp[k][r1][r2], O(n³), counting a shared cell once." },
    { q: "What if the grid were 10⁵ × 10⁵ with 3 000 closed sections?", a: "A table is impossible. Count all paths with a binomial, then subtract the paths through closed sections by inclusion–exclusion over the sections sorted by position, with factorials modulo 10⁹ + 7 (AtCoder DP Y)." },
    { q: "What if you also had to print the cheapest route?", a: "Keep the full table and walk back from the corner, stepping to whichever neighbour produced the value; one row is not enough unless you also store a choice per cell." }
  ],
  contrast: {
    pattern: "graph-traversal",
    text: `<p><b>Grid DP or grid BFS?</b> Both work on grids. If every move goes right or down (or always to the next row), the cells have a fixed order and a table fills each once: DP. If moves go in all four directions, a cell can be reached again after leaving it, there is no order, and the shortest route needs BFS for unit steps or Dijkstra for weighted ones (M18, M20). Read the allowed moves first: "only right or down" is the cue for this lesson.</p>`
  }
};
